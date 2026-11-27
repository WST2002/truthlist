"use client";

import { useState } from "react";
import type { ComplaintGroup } from "@/lib/complaints";

type Grouped = { groups: ComplaintGroup[]; lines: string[]; cached: boolean };

const LISTING_ISSUE = new Set(["fit", "colour", "fabric", "print", "size", "quality"]);

export function ComplaintsPanel({ listing, sampleId, sampleMessages }: { listing: string; sampleId?: string; sampleMessages?: string[] }) {
  const [text, setText] = useState((sampleMessages ?? []).join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Grouped | null>(null);
  const [accepted, setAccepted] = useState<Record<number, boolean>>({});

  async function run() {
    const messages = text.split("\n").map((m) => m.trim()).filter(Boolean);
    if (!messages.length) { setError("Paste at least one customer message, one per line."); return; }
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
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const groups = data ? [...data.groups].sort((a, b) => Number(LISTING_ISSUE.has(b.category)) - Number(LISTING_ISSUE.has(a.category)) || b.count - a.count) : [];
  const total = data ? data.groups.reduce((n, g) => n + g.count, 0) : 0;

  return (
    <section aria-labelledby="after-sale" className="rounded-2xl border border-line bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-accent">After the sale</p>
      <h2 id="after-sale" className="mt-1 text-lg font-semibold">What are customers telling you?</h2>
      <p className="mt-1 text-sm text-muted">Paste DMs or WhatsApp messages, one per line, in any language. TruthList groups them and shows which listing line they point to.</p>
      <textarea
        aria-label="Customer messages, one per line"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        className="mt-3 w-full rounded-xl border border-line bg-paper p-3 text-sm outline-none focus:border-accent"
        placeholder={"bahut tight hai\nrang photo jaisa nahi"}
      />
      {sampleMessages && <p className="mt-1 text-xs text-muted">Sample messages written for this demo.</p>}
      <button type="button" onClick={run} disabled={busy} className="mt-3 rounded-xl bg-accent px-5 py-2.5 font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60">
        {busy ? "Reading the messages…" : "Group the messages"}
      </button>
      {error && <p role="alert" className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">{error}</p>}

      {data && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-muted">{total} messages in {data.groups.length} groups{data.cached ? " · saved result of a real check (sample)" : " · grouped live just now"}</p>
          {groups.map((g, i) => {
            const line = g.linked_line ? data.lines[g.linked_line - 1] : null;
            const listingIssue = LISTING_ISSUE.has(g.category) && g.suggested_fix;
            return (
              <article key={i} className={`rounded-xl border p-4 ${listingIssue ? "border-warn/40 bg-warn-soft/40" : "border-line"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{g.issue}</h3>
                  <span className="text-sm font-medium text-muted">{g.count} of {total} messages</span>
                </div>
                <p className="mt-1 text-sm italic text-ink/80">&ldquo;{g.quote}&rdquo;</p>
                {line && <p className="mt-2 text-sm">Likely linked to your line: <mark className="rounded bg-amber-100 px-1">{line}</mark></p>}
                {listingIssue && (
                  <div className="mt-3 rounded-lg bg-card p-3 text-sm">
                    <p><span className="font-medium">Suggested fix:</span> {g.suggested_fix}</p>
                    <button
                      type="button"
                      onClick={() => setAccepted((p) => ({ ...p, [i]: !p[i] }))}
                      aria-pressed={!!accepted[i]}
                      className={`mt-2 rounded-lg border px-3 py-1.5 font-medium transition ${accepted[i] ? "border-accent bg-accent text-white" : "border-line hover:border-accent"}`}
                    >
                      {accepted[i] ? "Added to next listing update" : "Accept this fix"}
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
