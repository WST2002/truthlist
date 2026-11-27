"use client";

import { useState } from "react";
import { whatsappLink, type RecheckItem } from "@/lib/report";
import type { PreparedImage } from "@/lib/image-client";
import { WhatsAppIcon } from "./ComplaintsPanel";
import { InstaKit } from "./InstaKit";
import { useLang } from "./LangContext";

export function ListingCard({
  before,
  draft,
  onDraft,
  trueShade,
  shadeHex,
  realPhoto,
  finalText,
  recheck,
  ready,
  onApprove,
}: {
  before: string;
  draft: string;
  onDraft: (text: string) => void;
  trueShade: string | null;
  shadeHex: string | null;
  realPhoto: PreparedImage;
  finalText: string | null;
  recheck: RecheckItem[];
  ready: boolean;
  onApprove: (text: string) => void;
}) {
  const { t } = useLang();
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
      <h2 id="listing" className="text-lg font-semibold">{t("listingTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("listingText")}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("before")}</p>
          <p className="mt-1 rounded-xl bg-paper p-3 text-sm">{before}</p>
        </div>
        <div>
          <label htmlFor="draft" className="text-xs font-semibold uppercase tracking-wide text-muted">{t("after")}</label>
          <textarea
            id="draft"
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-xl border border-line bg-paper p-3 text-sm outline-none focus:border-accent"
          />
          {shadeLine && trueShade && !draft.toLowerCase().includes(trueShade.toLowerCase()) && (
            <button
              type="button"
              onClick={() => onDraft(`${draft.trim()} ${shadeLine}`.trim())}
              className="mt-2 rounded-lg border border-line px-3 py-1.5 text-sm font-medium transition hover:border-accent"
            >
              {t("addShade", { shade: trueShade })}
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
        {t("approve")}
      </button>
      {!ready && <p className="mt-2 text-xs text-muted">{t("decideFirst")}</p>}

      {finalText !== null && (
        <div role="status" className="mt-4 space-y-3 rounded-xl bg-ok-soft p-4 text-sm">
          <p className="font-semibold">{t("approved")}</p>
          <p className="rounded-lg bg-card p-3">{finalText}</p>
          {recheck.length > 0 && (
            <div>
              <p className="font-medium">{t("recheckTitle")}</p>
              <ul className="mt-1 space-y-1">
                {recheck.map((r) => (
                  <li key={r.claim} className={r.stillThere ? "text-warn" : "text-accent-dark"}>
                    {r.stillThere ? "⚠" : "✓"} &ldquo;{r.claim}&rdquo; {r.stillThere ? t("stillThere") : t("gone")}
                  </li>
                ))}
              </ul>
              <p className="mt-2 font-medium">
                {kept.length === 0 ? t("allFixed") : t("keptN", { n: kept.length })}
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-lg bg-accent px-4 py-2 font-semibold text-white transition hover:bg-accent-dark">
              {copied ? t("copied") : t("copy")}
            </button>
            <a
              href={whatsappLink(finalText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#1a7f43] px-4 py-2 font-semibold text-white transition hover:bg-[#156a37]"
            >
              <WhatsAppIcon /> {t("shareWhatsApp")}
            </a>
          </div>
          <InstaKit text={finalText} photo={realPhoto} shade={trueShade && shadeHex ? { name: trueShade, hex: shadeHex } : null} />
        </div>
      )}
    </section>
  );
}
