"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CheckResult } from "@/lib/check-schema";
import { compareColour, shadeName, type Box, type ColourCheck } from "@/lib/colour";
import { newEntryId, parseHistory, readHistoryRaw, saveHistory, subscribeHistory, titleFromCaption, upsertEntry, type HistoryEntry } from "@/lib/history";
import { cropBox, prepareFromUrl, prepareImage, thumbnail, type PreparedImage } from "@/lib/image-client";
import { buildIssues, draftFromDecisions, overallVerdict, recheckListing, type Issue } from "@/lib/report";
import { SAMPLES, sampleImage } from "@/lib/samples";
import { ComplaintsPanel } from "./ComplaintsPanel";
import { ImpactCalc } from "./ImpactCalc";
import { IssueCard, type Decision } from "./IssueCard";
import { ListingCard } from "./ListingCard";
import { useLang } from "./LangContext";
import { RecentChecks } from "./RecentChecks";
import { VoiceNote } from "./VoiceNote";
import { friendlyError } from "@/lib/errors";

type Report = { id: string; result: CheckResult; colour: ColourCheck | null; issues: Issue[]; model: string; cached: boolean };

async function fetchCheck(real: PreparedImage, ai: PreparedImage, caption: string, sellerFacts: string, sampleId?: string) {
  if (sampleId) {
    const cached = await fetch(`/samples/results/${sampleId}.json`);
    if (cached.ok) return { ...(await cached.json()), cached: true } as { result: CheckResult; model: string; cached: boolean };
  }
  const res = await fetch("/api/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      real: { mimeType: real.mimeType, data: real.data },
      ai: { mimeType: ai.mimeType, data: ai.data },
      caption,
      sellerFacts,
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Something went wrong. Please try again.");
  return { ...json, cached: false } as { result: CheckResult; model: string; cached: boolean };
}

export function Checker() {
  const { t } = useLang();
  const [real, setReal] = useState<PreparedImage | null>(null);
  const [ai, setAi] = useState<PreparedImage | null>(null);
  const [caption, setCaption] = useState("");
  const [facts, setFacts] = useState("");
  const [sampleId, setSampleId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [finalText, setFinalText] = useState<string | null>(null);
  const [draftOverride, setDraftOverride] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const historyRaw = useSyncExternalStore(subscribeHistory, readHistoryRaw, () => null);
  const history = useMemo(() => parseHistory(historyRaw), [historyRaw]);

  function remember(entry: HistoryEntry) {
    saveHistory(upsertEntry(parseHistory(readHistoryRaw()), entry));
  }
  const resultRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!report) return;
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // Move keyboard and screen-reader focus to the verdict, so the next Tab continues inside the result.
    document.getElementById("result")?.focus({ preventScroll: true });
    // Give the result its own history entry, so the phone or browser Back button returns to the samples.
    if (window.location.hash !== "#result") window.history.pushState(null, "", "#result");
  }, [report]);

  useEffect(() => {
    const onBack = () => {
      if (window.location.hash !== "#result") scrollToSamples();
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  useEffect(() => {
    if (busy) progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [busy]);

  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => { clearInterval(timer); setElapsed(0); };
  }, [busy]);

  function reset() {
    setReport(null);
    setDecisions({});
    setFinalText(null);
    setDraftOverride(null);
    setError("");
  }

  async function pick(kind: "real" | "ai", file: File | undefined) {
    if (!file) return;
    reset();
    setSampleId(undefined);
    // A file that is not a photo (a PDF, a video) cannot be decoded, so the seller gets a plain message instead of a browser error.
    if (!file.type.startsWith("image/")) return setError(t("notAnImage"));
    try {
      const img = await prepareImage(file);
      if (kind === "real") setReal(img); else setAi(img);
    } catch {
      setError(t("notAnImage"));
    }
  }

  async function loadSample(id: string) {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return;
    reset();
    setBusy(true);
    try {
      const [r, a] = await Promise.all([prepareFromUrl(sampleImage(id, "real")), prepareFromUrl(sampleImage(id, "ai"))]);
      setReal(r);
      setAi(a);
      setCaption(s.caption);
      setFacts(s.sellerFacts);
      setSampleId(id);
      await run(r, a, s.caption, s.sellerFacts, id);
    } catch (e) {
      setError(friendlyError(e, t("offline")));
    } finally {
      setBusy(false);
    }
  }

  async function run(r: PreparedImage, a: PreparedImage, cap: string, fa: string, sid?: string) {
    const { result, model, cached } = await fetchCheck(r, a, cap, fa, sid);
    const colour = compareColour(r.pixels, result.product_box_real as Box, a.pixels, result.product_box_ai as Box);
    const issues = buildIssues(result, colour).map((i) =>
      i.source === "colour"
        ? { ...i, crops: { real: cropBox(r, result.product_box_real as Box), ai: cropBox(a, result.product_box_ai as Box) } }
        : i,
    );
    const id = newEntryId();
    setReport({ id, result, colour, issues, model, cached });
    remember({
      id,
      at: new Date().toISOString(),
      title: titleFromCaption(cap),
      verdict: overallVerdict(issues),
      toCheck: issues.filter((i) => i.status !== "missing").length,
      thumb: thumbnail(a),
    });
  }

  async function check() {
    if (!real || !ai || caption.trim().length < 3) {
      setError(t("needInputs"));
      return;
    }
    reset();
    setBusy(true);
    try {
      await run(real, ai, caption, facts, sampleId);
    } catch (e) {
      setError(friendlyError(e, t("offline")));
    } finally {
      setBusy(false);
    }
  }

  const verdict = report ? overallVerdict(report.issues) : null;
  const trueShade = report?.colour?.flagged && report.colour.real[0] ? shadeName(report.colour.real[0].hex) : null;
  const draft = draftOverride ?? (report ? draftFromDecisions(report.result.corrected_text, trueShade, report.issues, decisions) : "");
  const missing = report ? report.issues.filter((i) => i.status === "missing") : [];
  const sampleTitle = SAMPLES.find((x) => x.id === sampleId)?.title;
  const decided = report ? report.issues.filter((i) => i.status !== "missing").every((i) => decisions[i.id]) : false;

  return (
    <div className="space-y-8">
      <section id="samples-section" aria-labelledby="samples" className="scroll-mt-4 rounded-2xl border border-line bg-card p-5">
        <h2 id="samples" className="text-sm font-semibold uppercase tracking-wide text-muted">{t("samplesTitle")}</h2>
        <p className="mt-1 text-sm text-muted">{t("samplesText")}</p>
        <p className="mt-1 text-sm font-medium text-accent-dark">{t("sampleTap")}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => loadSample(s.id)}
              disabled={busy}
              className={`group overflow-hidden rounded-xl border text-left transition hover:border-accent disabled:opacity-60 ${sampleId === s.id ? "border-accent ring-2 ring-accent/30" : "border-line"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sampleImage(s.id, "ai")} alt="" className="h-28 w-full object-cover object-top" />
              <span className="block px-3 py-2 text-sm font-medium">{s.title}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="own-section" aria-labelledby="own" className="scroll-mt-4 rounded-2xl border border-line bg-card p-5">
        <h2 id="own" className="text-sm font-semibold uppercase tracking-wide text-muted">{t("ownTitle")}</h2>
        {sampleTitle && <p className="mt-2 rounded-lg bg-paper p-3 text-sm text-muted">{t("sampleInForm", { title: sampleTitle })}</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <PhotoInput label={t("realLabel")} hint={t("realHint")} image={real} onPick={(f) => pick("real", f)} />
          <PhotoInput label={t("aiLabel")} hint={t("aiHint")} image={ai} onPick={(f) => pick("ai", f)} />
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="caption">{t("captionLabel")}</label>
        <textarea
          id="caption"
          value={caption}
          onChange={(e) => { setCaption(e.target.value); setReport(null); }}
          rows={3}
          maxLength={CAPTION_MAX}
          aria-describedby="caption-count"
          placeholder={t("captionPlaceholder")}
          className="mt-1 w-full rounded-xl border border-line bg-paper p-3 text-base outline-none focus:border-accent"
        />
        <p id="caption-count" className={`text-right text-xs ${caption.length >= CAPTION_MAX ? "text-warn font-semibold" : "text-muted"}`}>{caption.length}/{CAPTION_MAX}</p>
        <label className="mt-3 block text-sm font-medium" htmlFor="facts">{t("factsLabel")} <span className="font-normal text-muted">{t("factsOptional")}</span></label>
        <p id="facts-hint" className="text-xs text-muted">{t("factsHint")}</p>
        <textarea
          id="facts"
          value={facts}
          onChange={(e) => { setFacts(e.target.value); setReport(null); }}
          rows={2}
          maxLength={FACTS_MAX}
          placeholder={t("factsPlaceholder")}
          aria-describedby="facts-hint"
          className="mt-1 w-full rounded-xl border border-line bg-paper p-3 text-base outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={check}
          disabled={busy}
          className="mt-5 w-full rounded-xl bg-accent px-5 py-3 text-base font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60 sm:w-auto"
        >
          {busy ? t("checking") : t("checkButton")}
        </button>
        {error && <p role="alert" className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">{error}</p>}
      </section>

      {busy && !report && (
        <div ref={progressRef} className="rounded-2xl border border-line bg-card p-5 text-center" aria-live="polite">
          <p className="animate-pulse font-medium">{t("progress")}</p>
          <p className="mt-1 text-sm text-muted">{t("progressTime", { s: elapsed })}</p>
        </div>
      )}

      {report && real && ai && (
        <section ref={resultRef} aria-labelledby="result" className="scroll-mt-4 space-y-5">
          <button type="button" onClick={scrollToSamples} className="text-sm font-semibold text-accent-dark hover:underline">
            {t("backToSamples")}
          </button>
          <div className={`rounded-2xl p-5 ${verdict === "matches" ? "bg-ok-soft" : "bg-warn-soft"}`}>
            <h2 id="result" tabIndex={-1} className="text-xl font-semibold outline-none">
              {verdict === "matches" ? t("verdictOk") : t("verdictReview")}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {(() => {
                const n = report.issues.filter((i) => i.status !== "missing").length;
                return t(n === 1 ? "summaryOne" : "summary", { n, d: report.colour?.deltaE ?? "n/a" });
              })()}
              {report.cached ? t("savedSample") : t("liveNow")}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Figure src={real.url} label={t("realPhoto")} />
            <Figure src={ai.url} label={t("aiImage")} />
          </div>

          <p className="rounded-xl border border-line bg-card p-3 text-sm text-muted">{t("decideLegend")}</p>
          <ol className="space-y-3">
            {report.issues.filter((i) => i.status !== "missing").map((issue) => (
              <IssueCard
                key={issue.id}
                issue={issue}
                decision={decisions[issue.id]}
                onDecide={(d) => setDecisions((prev) => ({ ...prev, [issue.id]: d }))}
              />
            ))}
          </ol>

          {missing.length > 0 && (
            <section aria-labelledby="missing" className="rounded-xl border border-line bg-card p-4">
              <h3 id="missing" className="font-semibold">{t("missingTitle")}</h3>
              <p className="mt-1 text-sm text-muted">{t("missingText")}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {missing.map((m) => <li key={m.id}>{m.detail}</li>)}
              </ul>
            </section>
          )}

          <ListingCard
            before={caption}
            draft={draft}
            onDraft={setDraftOverride}
            trueShade={trueShade}
            shadeHex={report.colour?.flagged ? report.colour.real[0]?.hex ?? null : null}
            realPhoto={real}
            finalText={finalText}
            recheck={finalText === null ? [] : recheckListing(finalText, report.issues)}
            ready={decided}
            onApprove={(text) => {
              setFinalText(text);
              const entry = history.find((h) => h.id === report.id);
              if (entry) remember({ ...entry, approvedText: text });
            }}
          />

          <ComplaintsPanel
            key={sampleId ?? "own"}
            listing={caption}
            sampleId={sampleId}
            sampleMessages={SAMPLES.find((x) => x.id === sampleId)?.complaints}
          />

          <VoiceNote key={`voice-${sampleId ?? "own"}`} listing={caption} sampleId={SAMPLES.find((x) => x.id === sampleId)?.complaints ? sampleId : undefined} />

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={scrollToSamples} className="rounded-xl border border-line bg-card px-4 py-2 text-sm font-semibold transition hover:border-accent">
              {t("backToSamples")}
            </button>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="rounded-xl border border-line bg-card px-4 py-2 text-sm font-semibold transition hover:border-accent">
              {t("backToTop")}
            </button>
          </div>
        </section>
      )}
      <ImpactCalc />
      <RecentChecks entries={history} onClear={() => saveHistory([])} />
    </div>
  );
}

/** Same limits as the check API, so a seller can never type more than the server accepts. */
const CAPTION_MAX = 2000;
const FACTS_MAX = 1000;

function scrollToSamples() {
  document.getElementById("samples-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function PhotoInput({ label, hint, image, onPick }: { label: string; hint: string; image: PreparedImage | null; onPick: (f: File | undefined) => void }) {
  const { t } = useLang();
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-paper p-4 text-center transition hover:border-accent">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt={label} className="h-32 w-full rounded-lg object-contain sm:h-40" />
      ) : (
        <span className="flex h-24 flex-col items-center justify-center gap-1 text-accent sm:h-36" aria-hidden>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
        </span>
      )}
      <span className="text-sm font-medium">{label}</span>
      <span className="text-xs text-muted">{hint}</span>
      <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent-dark">{image ? t("tapToChange") : t("tapToAdd")}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onPick(e.target.files?.[0])} />
    </label>
  );
}

function Figure({ src, label }: { src: string; label: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} className="h-64 w-full object-contain sm:h-80" />
      <figcaption className="border-t border-line px-3 py-2 text-sm font-medium">{label}</figcaption>
    </figure>
  );
}
