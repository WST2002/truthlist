"use client";

import { useState } from "react";
import type { RecheckItem } from "@/lib/report";

export function ListingCard({
  before,
  suggested,
  trueShade,
  finalText,
  recheck,
  ready,
  onApprove,
}: {
  before: string;
  suggested: string;
  trueShade: string | null;
  finalText: string | null;
  recheck: RecheckItem[];
  ready: boolean;
  onApprove: (text: string) => void;
}) {
  const [draft, setDraft] = useState(suggested);
  const [copied, setCopied] = useState(false);
  const shadeLine = trueShade ? `Colour: ${trueShade}, as in the real photo.` : null;
  const kept = recheck.filter((r) => r.stillThere);

  async function copy() {
    if (finalText === null) return;
    try {
      await navigator.clipboard.writeText(finalText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="listing" className="rounded-2xl border border-line bg-card p-5">
      <h2 id="listing" className="text-lg font-semibold">Corrected listing text</h2>
      <p className="mt-1 text-sm text-muted">Built only from what the real photo shows and the facts you gave. You decide what goes live.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Before</p>
          <p className="mt-1 rounded-xl bg-paper p-3 text-sm">{before}</p>
        </div>
        <div>
          <label htmlFor="draft" className="text-xs font-semibold uppercase tracking-wide text-muted">After (you can edit)</label>
          <textarea
            id="draft"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-xl border border-line bg-paper p-3 text-sm outline-none focus:border-accent"
          />
          {shadeLine && trueShade && !draft.toLowerCase().includes(trueShade.toLowerCase()) && (
            <button
              type="button"
              onClick={() => setDraft((d) => `${d.trim()} ${shadeLine}`.trim())}
              className="mt-2 rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:border-accent"
            >
              Add the true shade ({trueShade})
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => onApprove(draft.trim())}
        className="mt-4 rounded-xl bg-accent px-5 py-2.5 font-semibold text-white transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        Approve listing
      </button>
      {!ready && <p className="mt-2 text-xs text-muted">Decide on each item above first (Accept, Edit or Keep).</p>}

      {finalText !== null && (
        <div role="status" className="mt-4 space-y-3 rounded-xl bg-ok-soft p-4 text-sm">
          <p className="font-semibold">Approved by you. Ready to publish:</p>
          <p className="rounded-lg bg-card p-3">{finalText}</p>
          {recheck.length > 0 && (
            <div>
              <p className="font-medium">Re-check of the claims we flagged:</p>
              <ul className="mt-1 space-y-1">
                {recheck.map((r) => (
                  <li key={r.claim} className={r.stillThere ? "text-warn" : "text-accent-dark"}>
                    {r.stillThere ? "⚠" : "✓"} &ldquo;{r.claim}&rdquo; {r.stillThere ? "is still in your listing without proof" : "is no longer in your listing"}
                  </li>
                ))}
              </ul>
              <p className="mt-2 font-medium">
                {kept.length === 0 ? "Every flagged claim is fixed. This listing says only what you can show." : `${kept.length} flagged claim${kept.length > 1 ? "s" : ""} kept by your choice.`}
              </p>
            </div>
          )}
          <button type="button" onClick={copy} className="rounded-lg bg-accent px-4 py-2 font-semibold text-white transition hover:bg-accent-dark">
            {copied ? "Copied" : "Copy for Instagram / WhatsApp"}
          </button>
        </div>
      )}
    </section>
  );
}
