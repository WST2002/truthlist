"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CheckResult } from "@/lib/check-schema";
import { compareColour, shadeName, type Box, type ColourCheck } from "@/lib/colour";
import { newEntryId, parseHistory, readHistoryRaw, saveHistory, subscribeHistory, titleFromCaption, upsertEntry, type HistoryEntry } from "@/lib/history";
import { cropBox, prepareFromUrl, prepareImage, thumbnail, type PreparedImage } from "@/lib/image-client";
import { buildIssues, overallVerdict, recheckListing, withTrueShade, type Issue } from "@/lib/report";
import { SAMPLES, sampleImage } from "@/lib/samples";
import { ComplaintsPanel } from "./ComplaintsPanel";
import { IssueCard, type Decision } from "./IssueCard";
import { ListingCard } from "./ListingCard";
import { RecentChecks } from "./RecentChecks";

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
  const [elapsed, setElapsed] = useState(0);
  const historyRaw = useSyncExternalStore(subscribeHistory, readHistoryRaw, () => null);
  const history = useMemo(() => parseHistory(historyRaw), [historyRaw]);

  function remember(entry: HistoryEntry) {
    saveHistory(upsertEntry(parseHistory(readHistoryRaw()), entry));
  }
  const resultRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (report) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [report]);

  useEffect(() => {
    if (busy) progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [busy]);

  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const t = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => { clearInterval(t); setElapsed(0); };
  }, [busy]);

  function reset() {
    setReport(null);
    setDecisions({});
    setFinalText(null);
    setError("");
  }

  async function pick(kind: "real" | "ai", file: File | undefined) {
    if (!file) return;
    reset();
    setSampleId(undefined);
    try {
      const img = await prepareImage(file);
      if (kind === "real") setReal(img); else setAi(img);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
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
      setError(e instanceof Error ? e.message : String(e));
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
      setError("Add the real photo, the AI image and the listing caption first.");
      return;
    }
    reset();
    setBusy(true);
    try {
      await run(real, ai, caption, facts, sampleId);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const verdict = report ? overallVerdict(report.issues) : null;
  const trueShade = report?.colour?.flagged && report.colour.real[0] ? shadeName(report.colour.real[0].hex) : null;
  const suggested = report ? (trueShade ? withTrueShade(report.result.corrected_text, trueShade) : report.result.corrected_text) : "";
  const decided = report ? report.issues.filter((i) => i.status !== "missing").every((i) => decisions[i.id]) : false;

  return (
    <div className="space-y-8">
      <RecentChecks entries={history} onClear={() => saveHistory([])} />
      <section aria-labelledby="samples" className="rounded-2xl border border-line bg-card p-5">
        <h2 id="samples" className="text-sm font-semibold uppercase tracking-wide text-muted">Try a sample listing</h2>
        <p className="mt-1 text-sm text-muted">Real product photos and the AI store images made from them. Samples open a saved result of a real check, so they load instantly; your own listing below is checked live.</p>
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

      <section aria-labelledby="own" className="rounded-2xl border border-line bg-card p-5">
        <h2 id="own" className="text-sm font-semibold uppercase tracking-wide text-muted">Or check your own listing</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <PhotoInput label="Real photo of the product" hint="Taken with your phone, not edited" image={real} onPick={(f) => pick("real", f)} />
          <PhotoInput label="AI store image" hint="The image buyers will see" image={ai} onPick={(f) => pick("ai", f)} />
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="caption">Listing caption</label>
        <textarea
          id="caption"
          value={caption}
          onChange={(e) => { setCaption(e.target.value); setReport(null); }}
          rows={3}
          placeholder="Pure cotton kurti, true to size, sky blue with white flowers"
          className="mt-1 w-full rounded-xl border border-line bg-paper p-3 text-base outline-none focus:border-accent"
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="facts">Facts you can prove <span className="font-normal text-muted">(optional: fabric, size chart, care)</span></label>
        <p id="facts-hint" className="text-xs text-muted">Claims like &ldquo;pure cotton&rdquo; or &ldquo;true to size&rdquo; count as proven only when you add them here, for example from the fabric label or your size chart.</p>
        <input
          id="facts"
          value={facts}
          onChange={(e) => { setFacts(e.target.value); setReport(null); }}
          placeholder="Fabric: 100% cotton (label). Size M: chest 38 in"
          aria-describedby="facts-hint"
          className="mt-1 w-full rounded-xl border border-line bg-paper p-3 text-base outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={check}
          disabled={busy}
          className="mt-5 w-full rounded-xl bg-accent px-5 py-3 text-base font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60 sm:w-auto"
        >
          {busy ? "Checking the listing…" : "Check this listing"}
        </button>
        {error && <p role="alert" className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">{error}</p>}
      </section>

      {busy && !report && (
        <div ref={progressRef} className="rounded-2xl border border-line bg-card p-5 text-center" aria-live="polite">
          <p className="animate-pulse font-medium">Comparing the real photo with the AI image and reading the caption…</p>
          <p className="mt-1 text-sm text-muted">{elapsed}s · a close look can take up to a minute</p>
        </div>
      )}

      {report && real && ai && (
        <section ref={resultRef} aria-labelledby="result" className="scroll-mt-4 space-y-5">
          <div className={`rounded-2xl p-5 ${verdict === "matches" ? "bg-ok-soft" : "bg-warn-soft"}`}>
            <h2 id="result" className="text-xl font-semibold">
              {verdict === "matches" ? "The AI image matches the real product" : "This listing needs a look before it goes live"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {report.issues.filter((i) => i.status !== "missing").length} things to check · shade distance {report.colour?.deltaE ?? "n/a"}
              {report.cached ? " · saved result of a real check (sample)" : " · checked live just now"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Figure src={real.url} label="Real photo" />
            <Figure src={ai.url} label="AI store image" />
          </div>

          <ol className="space-y-3">
            {report.issues.map((issue) => (
              <IssueCard
                key={issue.id}
                issue={issue}
                decision={decisions[issue.id]}
                onDecide={(d) => setDecisions((prev) => ({ ...prev, [issue.id]: d }))}
              />
            ))}
          </ol>

          <ListingCard
            key={suggested}
            before={caption}
            suggested={suggested}
            trueShade={trueShade}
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
        </section>
      )}
    </div>
  );
}

function PhotoInput({ label, hint, image, onPick }: { label: string; hint: string; image: PreparedImage | null; onPick: (f: File | undefined) => void }) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-paper p-4 text-center transition hover:border-accent">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt={label} className="h-40 w-full rounded-lg object-contain" />
      ) : (
        <span className="flex h-40 items-center text-4xl text-muted" aria-hidden>＋</span>
      )}
      <span className="text-sm font-medium">{label}</span>
      <span className="text-xs text-muted">{hint}</span>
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
