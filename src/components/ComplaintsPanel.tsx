"use client";

import { useState } from "react";
import type { ComplaintGroup } from "@/lib/complaints";
import { whatsappLink } from "@/lib/report";
import { useLang } from "./LangContext";
import { friendlyError } from "@/lib/errors";

type Grouped = { groups: ComplaintGroup[]; lines: string[]; cached: boolean };

const LISTING_ISSUE = new Set(["fit", "colour", "fabric", "print", "size", "quality"]);

export function ComplaintsPanel({ listing, sampleId, sampleMessages }: { listing: string; sampleId?: string; sampleMessages?: string[] }) {
  const { t } = useLang();
  const [text, setText] = useState((sampleMessages ?? []).join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Grouped | null>(null);
  const [accepted, setAccepted] = useState<Record<number, boolean>>({});

  async function run() {
    const messages = text.split("\n").map((m) => m.trim()).filter(Boolean);
    if (!messages.length) { setError(t("needMessages")); return; }
    if (messages.length > 50) { setError(t("tooManyMessages")); return; }
    setBusy(true); setError(""); setData(null); setAccepted({});
    try {
      const usingSample = sampleId && sampleMessages && messages.join("\n") === sampleMessages.join("\n");
      if (usingSample) {
        const cached = await fetch(`/samples/results/${sampleId}-complaints.json`);
        if (cached.ok) { const j = await cached.json(); setData({ groups: j.result.groups, lines: j.lines, cached: true }); return; }
      }
      const res = await fetch("/api/complaints", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listing, messages }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Something went wrong.");
      setData({ groups: j.result.groups, lines: j.lines, cached: false });
    } catch (e) {
      setError(friendlyError(e, t("offline")));
    } finally {
      setBusy(false);
    }
  }

  const groups = data ? [...data.groups].sort((a, b) => Number(LISTING_ISSUE.has(b.category)) - Number(LISTING_ISSUE.has(a.category)) || b.count - a.count) : [];
  const total = data ? data.groups.reduce((n, g) => n + g.count, 0) : 0;

  return (
    <section aria-labelledby="after-sale" className="rounded-2xl border border-line bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-accent">{t("afterSale")}</p>
      <h2 id="after-sale" className="mt-1 text-lg font-semibold">{t("customersTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("customersText")}</p>
      <textarea
        aria-label={t("messagesLabel")}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        className="mt-3 w-full rounded-xl border border-line bg-paper p-3 text-sm outline-none focus:border-accent"
        placeholder={"bahut tight hai\nrang photo jaisa nahi"}
      />
      {sampleMessages && <p className="mt-1 text-xs text-muted">{t("sampleMessagesNote")}</p>}
      <button type="button" onClick={run} disabled={busy} className="mt-3 rounded-xl bg-accent px-5 py-2.5 font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60">
        {busy ? t("grouping") : t("groupButton")}
      </button>
      {error && <p role="alert" className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">{error}</p>}

      {data && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-muted">{t("groupsSummary", { total, groups: data.groups.length })}{data.cached ? t("savedSample") : t("groupedLive")}</p>
          {groups.map((g, i) => {
            const line = g.linked_line ? data.lines[g.linked_line - 1] : null;
            const listingIssue = LISTING_ISSUE.has(g.category) && g.suggested_fix;
            return (
              <article key={i} className={`rounded-xl border p-4 ${listingIssue ? "border-warn/40 bg-warn-soft/40" : "border-line"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{g.issue}</h3>
                  <span className="text-sm font-medium text-muted">{t("ofMessages", { n: g.count, total })}</span>
                </div>
                <p className="mt-1 text-sm italic text-ink/80">&ldquo;{g.quote}&rdquo;</p>
                {line && <p className="mt-2 text-sm">{t("linkedLine")} <mark className="rounded bg-amber-100 px-1">{line}</mark></p>}
                {g.customer_reply && (
                  <div className="mt-3 rounded-lg border border-line bg-card p-3 text-sm">
                    <p className="font-medium">{t("replyTitle")}</p>
                    <p className="mt-1 rounded-lg bg-[#e7f9ee] p-2">{g.customer_reply}</p>
                    <a
                      href={whatsappLink(g.customer_reply)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#1a7f43] px-3 py-1.5 font-semibold text-white transition hover:bg-[#156a37]"
                    >
                      <WhatsAppIcon /> {t("replyWhatsApp")}
                    </a>
                  </div>
                )}
                {listingIssue && (
                  <div className="mt-3 rounded-lg bg-card p-3 text-sm">
                    <p><span className="font-medium">{t("suggestedFix")}</span> {g.suggested_fix}</p>
                    <button
                      type="button"
                      onClick={() => setAccepted((p) => ({ ...p, [i]: !p[i] }))}
                      aria-pressed={!!accepted[i]}
                      className={`mt-2 rounded-lg border px-3 py-1.5 font-medium transition ${accepted[i] ? "border-accent bg-accent text-white" : "border-line hover:border-accent"}`}
                    >
                      {accepted[i] ? t("fixAdded") : t("acceptFix")}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function WhatsAppIcon() {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z" />
    </svg>
  );
}
