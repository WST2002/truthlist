import type { CheckResult } from "./check-schema";
import type { ColourCheck } from "./colour";

export type IssueStatus = "mismatch" | "please_confirm" | "claim_without_evidence" | "cannot_confirm" | "missing";

export type Issue = {
  id: string;
  status: IssueStatus;
  title: string;
  detail: string;
  evidence?: { real: string; ai: string };
  crops?: { real: string; ai: string };
  source: "image" | "colour" | "claim" | "missing";
};

const STATUS_ORDER: IssueStatus[] = ["mismatch", "please_confirm", "cannot_confirm", "claim_without_evidence", "missing"];

const AREA_TITLE: Record<string, string> = {
  colour: "Colour changed",
  print: "Print redrawn",
  shape: "Shape changed",
  part: "Part not in the real photo",
  texture: "Texture changed",
};

/** Joins the AI image findings, the shade check and the claim check into one list for the seller. */
export function buildIssues(result: CheckResult, colour: ColourCheck | null): Issue[] {
  const issues: Issue[] = [];

  if (colour?.flagged && !result.findings.some((f) => f.area === "colour" && f.status === "mismatch")) {
    issues.push({
      id: "shade",
      status: "please_confirm",
      title: "Shade looks different",
      detail: `The main colours of the product differ by ${colour.deltaE} (colour distance; 8 or more is easy to see). Show the real photo first and name the true shade.`,
      evidence: { real: colour.real[0]?.hex ?? "", ai: colour.ai[0]?.hex ?? "" },
      source: "colour",
    });
  }

  result.findings.forEach((f, i) => {
    if (f.confidence === "low") return;
    issues.push({
      id: `finding-${i}`,
      status: f.status === "mismatch" ? "mismatch" : "cannot_confirm",
      title: AREA_TITLE[f.area] ?? "Product changed",
      detail: `Real photo: ${f.real_photo}. AI image: ${f.ai_image}. ${f.buyer_impact}`,
      source: "image",
    });
  });

  result.claims.forEach((c, i) => {
    if (c.status === "contradicted") {
      issues.push({ id: `claim-${i}`, status: "mismatch", title: `"${c.text}" does not match the photo`, detail: c.reason, source: "claim" });
    } else if (c.status === "cannot_tell" && c.type === "visible") {
      issues.push({ id: `claim-${i}`, status: "cannot_confirm", title: `"${c.text}" is not visible in the real photo`, detail: c.reason, source: "claim" });
    } else if (c.status === "claim_without_evidence") {
      issues.push({ id: `claim-${i}`, status: "claim_without_evidence", title: `"${c.text}" has no proof yet`, detail: c.reason, source: "claim" });
    }
  });

  result.missing.forEach((m, i) => {
    issues.push({ id: `missing-${i}`, status: "missing", title: "Missing detail", detail: m, source: "missing" });
  });

  return issues.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
}

export function overallVerdict(issues: Issue[]): "matches" | "review_needed" {
  return issues.some((i) => i.status === "mismatch" || i.status === "please_confirm" || i.status === "cannot_confirm")
    ? "review_needed"
    : "matches";
}
