import type { Issue, IssueStatus } from "@/lib/report";

export type Decision = "accept" | "edit" | "keep";

const BADGE: Record<IssueStatus, { label: string; className: string }> = {
  mismatch: { label: "Mismatch", className: "bg-warn text-white" },
  please_confirm: { label: "Please confirm", className: "bg-amber-500 text-white" },
  cannot_confirm: { label: "Not in real photo", className: "bg-amber-600 text-white" },
  claim_without_evidence: { label: "Claim without evidence", className: "bg-slate-600 text-white" },
  missing: { label: "Missing", className: "bg-slate-200 text-slate-800" },
};

const DECISION_TEXT: Record<Decision, string> = {
  accept: "Fix accepted",
  edit: "You will edit it",
  keep: "Kept as is (warning noted)",
};

export function IssueCard({ issue, decision, onDecide }: { issue: Issue; decision?: Decision; onDecide: (d: Decision) => void }) {
  const badge = BADGE[issue.status];
  const actionable = issue.status !== "missing";
  return (
    <li className="rounded-xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.label}</span>
        <h3 className="font-semibold">{issue.title}</h3>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink/80">{issue.detail}</p>
      {issue.crops && (
        <div className="mt-3 grid max-w-sm grid-cols-2 gap-2">
          {(["real", "ai"] as const).map((k) => (
            <figure key={k} className="overflow-hidden rounded-lg border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={issue.crops![k]} alt={k === "real" ? "Fabric in the real photo" : "Fabric in the AI image"} className="aspect-square w-full object-cover" />
              <figcaption className="px-2 py-1 text-xs text-muted">{k === "real" ? "Real photo" : "AI image"}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {issue.evidence && (
        <div className="mt-3 flex items-center gap-3 text-xs text-muted">
          <Swatch hex={issue.evidence.real} label="Real" />
          <span aria-hidden>→</span>
          <Swatch hex={issue.evidence.ai} label="AI image" />
        </div>
      )}
      {actionable && (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={`Decision for ${issue.title}`}>
          {(["accept", "edit", "keep"] as Decision[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onDecide(d)}
              aria-pressed={decision === d}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium capitalize transition ${decision === d ? "border-accent bg-accent text-white" : "border-line hover:border-accent"}`}
            >
              {d}
            </button>
          ))}
          {decision && <span className="text-xs text-muted">{DECISION_TEXT[decision]}</span>}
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
