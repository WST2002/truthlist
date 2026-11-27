"use client";

import { useState } from "react";
import type { HistoryEntry } from "@/lib/history";
import { useLang } from "./LangContext";

export function RecentChecks({ entries, onClear }: { entries: HistoryEntry[]; onClear: () => void }) {
  const { t } = useLang();
  const [copied, setCopied] = useState<string | null>(null);
  if (!entries.length) return null;

  async function copy(e: HistoryEntry) {
    if (!e.approvedText) return;
    try {
      await navigator.clipboard.writeText(e.approvedText);
      setCopied(e.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  return (
    <section aria-labelledby="recent" className="rounded-2xl border border-line bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="recent" className="text-sm font-semibold uppercase tracking-wide text-muted">{t("recentTitle")}</h2>
        <button type="button" onClick={onClear} className="text-xs text-muted underline hover:text-ink">{t("clear")}</button>
      </div>
      <p className="mt-1 text-xs text-muted">{t("recentNote")}</p>
      <ul className="mt-3 divide-y divide-line">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-3">
            {e.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.thumb} alt="" className="h-12 w-12 flex-none rounded-lg object-cover" />
            ) : (
              <span className="h-12 w-12 flex-none rounded-lg bg-paper" aria-hidden />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{e.title}</p>
              <p className="text-xs text-muted">
                {new Date(e.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} ·{" "}
                {e.approvedText ? t("statusApproved") : e.verdict === "matches" ? t("statusMatches") : t("statusToCheck", { n: e.toCheck })}
              </p>
            </div>
            {e.approvedText && (
              <button type="button" onClick={() => copy(e)} className="flex-none rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:border-accent">
                {copied === e.id ? t("copied") : t("copyText")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
