"use client";

import { useState } from "react";

export function ListingCard({
  before,
  suggested,
  finalText,
  ready,
  onApprove,
}: {
  before: string;
  suggested: string;
  finalText: string | null;
  ready: boolean;
  onApprove: (text: string) => void;
}) {
  const [draft, setDraft] = useState(suggested);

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
        </div>
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => onApprove(draft)}
        className="mt-4 rounded-xl bg-accent px-5 py-2.5 font-semibold text-white transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        Approve listing
      </button>
      {!ready && <p className="mt-2 text-xs text-muted">Decide on each item above first (Accept, Edit or Keep).</p>}
      {finalText !== null && (
        <p role="status" className="mt-3 rounded-lg bg-ok-soft p-3 text-sm">
          Approved by you. Ready to publish: <strong>{finalText}</strong>
        </p>
      )}
    </section>
  );
}
