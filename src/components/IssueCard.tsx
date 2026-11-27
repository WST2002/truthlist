"use client";

import type { Key } from "@/lib/i18n";
import { issueText } from "@/lib/issue-text";
import type { Decision, Issue, IssueStatus } from "@/lib/report";
import { useLang } from "./LangContext";

export type { Decision };

const BADGE: Record<IssueStatus, { label: Key; className: string }> = {
  mismatch: { label: "badgeMismatch", className: "bg-warn text-white" },
  please_confirm: { label: "badgeConfirm", className: "bg-amber-700 text-white" },
  cannot_confirm: { label: "badgeNotInReal", className: "bg-amber-800 text-white" },
  claim_without_evidence: { label: "badgeNoProof", className: "bg-slate-600 text-white" },
  missing: { label: "badgeMissing", className: "bg-slate-200 text-slate-800" },
};

const DECISION_TEXT: Record<Decision, Key> = { accept: "decidedAccept", edit: "decidedEdit", keep: "decidedKeep" };
const DECISION_LABEL: Record<Decision, Key> = { accept: "decideFix", edit: "decideEditBtn", keep: "decideKeepBtn" };

export function IssueCard({ issue, decision, onDecide }: { issue: Issue; decision?: Decision; onDecide: (d: Decision) => void }) {
  const { lang, t } = useLang();
  const badge = BADGE[issue.status];
  const { title, detail } = issueText(issue, lang);
  const actionable = issue.status !== "missing";
  return (
    <li className="rounded-xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>{t(badge.label)}</span>
        <h3 className="font-semibold">{title}</h3>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink/80">{detail}</p>
      {issue.crops && (
        <div className="mt-3 grid max-w-sm grid-cols-2 gap-2">
          {(["real", "ai"] as const).map((k) => (
            <figure key={k} className="overflow-hidden rounded-lg border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={issue.crops![k]} alt={k === "real" ? t("fabricReal") : t("fabricAi")} className="aspect-square w-full object-cover" />
              <figcaption className="px-2 py-1 text-xs text-muted">{k === "real" ? t("realPhoto") : t("ai")}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {issue.evidence && (
        <div className="mt-3 flex items-center gap-3 text-xs text-muted">
          <Swatch hex={issue.evidence.real} label={t("real")} />
          <span aria-hidden>→</span>
          <Swatch hex={issue.evidence.ai} label={t("ai")} />
        </div>
      )}
      {actionable && (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={`Decision for ${issue.title}`}>
          {(["accept", "edit", "keep"] as Decision[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                onDecide(d);
                if (d === "edit") {
                  const box = document.getElementById("draft");
                  box?.scrollIntoView({ behavior: "smooth", block: "center" });
                  box?.focus({ preventScroll: true });
                }
              }}
              aria-pressed={decision === d}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${decision === d ? "border-accent bg-accent text-white" : "border-line hover:border-accent"}`}
            >
              {t(DECISION_LABEL[d])}
            </button>
          ))}
          {decision && <span className="text-xs text-muted">{t(DECISION_TEXT[decision])}</span>}
        </div>
      )}
    </li>
  );
}

function Swatch({ hex, label }: { hex: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-6 w-6 rounded-md border border-line" style={{ background: hex }} />
      {label}
    </span>
  );
}
