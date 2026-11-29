import type { CheckResult } from "./check-schema";
import { shadePair, type ColourCheck } from "./colour";

export type IssueStatus = "mismatch" | "please_confirm" | "claim_without_evidence" | "cannot_confirm" | "missing";

export type Issue = {
  id: string;
  status: IssueStatus;
  title: string;
  detail: string;
  evidence?: { real: string; ai: string };
  crops?: { real: string; ai: string };
  source: "image" | "colour" | "claim" | "missing";
  claimText?: string;
  area?: string;
  shades?: { real: string; ai: string; deltaE: number };
};

const STATUS_ORDER: IssueStatus[] = ["mismatch", "please_confirm", "cannot_confirm", "claim_without_evidence", "missing"];

const AREA_TITLE: Record<string, string> = {
  different_product: "Different product: this is not the same item",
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
    const pair = colour.real[0] && colour.ai[0] ? shadePair(colour.real[0].hex, colour.ai[0].hex) : null;
    const realShade = pair?.real ?? "the real colour";
    const aiShade = pair?.ai ?? "another colour";
    issues.push({
      id: "shade",
      status: "please_confirm",
      title: "Shade looks different",
      detail: `In your real photo the product looks ${realShade}; the AI image shows it as ${aiShade} (colour distance ${colour.deltaE}; 8 or more is easy to see). Lighting can do this too, so check the product in daylight. If the real colour is ${realShade}, show the real photo first and name that shade.`,
      evidence: { real: colour.real[0]?.hex ?? "", ai: colour.ai[0]?.hex ?? "" },
      shades: { real: realShade, ai: aiShade, deltaE: colour.deltaE },
      source: "colour",
    });
  }

  result.findings.forEach((f, i) => {
    if (f.confidence === "low") return;
    issues.push({
      id: `finding-${i}`,
      status: f.status === "mismatch" ? "mismatch" : "cannot_confirm",
      title: AREA_TITLE[f.area] ?? "Product changed",
      area: f.area,
      detail: `Real photo: ${f.real_photo}. AI image: ${f.ai_image}. ${f.buyer_impact}`,
      source: "image",
    });
  });

  result.claims.forEach((c, i) => {
    if (c.status === "contradicted") {
      issues.push({ id: `claim-${i}`, status: "mismatch", title: `"${c.text}" does not match the photo`, detail: c.reason, source: "claim", claimText: c.text });
    } else if (c.status === "cannot_tell" && c.type === "visible") {
      issues.push({ id: `claim-${i}`, status: "cannot_confirm", title: `"${c.text}" is not visible in the real photo`, detail: c.reason, source: "claim", claimText: c.text });
    } else if (c.status === "claim_without_evidence") {
      issues.push({ id: `claim-${i}`, status: "claim_without_evidence", title: `"${c.text}" has no proof yet`, detail: c.reason, source: "claim", claimText: c.text });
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

export type RecheckItem = { claim: string; stillThere: boolean };

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9%ऀ-ॿ]+/g, " ").trim();

/** After the seller approves, checks whether each flagged claim is still in the text that will go live. */
export function recheckListing(finalText: string, issues: Issue[]): RecheckItem[] {
  const text = ` ${norm(finalText)} `;
  return issues
    .filter((i) => i.claimText)
    .map((i) => ({ claim: i.claimText!, stillThere: text.includes(` ${norm(i.claimText!)} `) }));
}

const COLOUR_WORDS = /\b(?:(?:light|dark|deep|dusty|pale|bright|sky|navy|royal|teal|slate|sage|steel)[ -])?(?:blue|green|red|pink|purple|violet|yellow|orange|grey|gray|teal|navy|maroon|brown|beige|olive|turquoise|aqua|indigo)\b/i;

/** When the shade check finds the AI image changed the colour, puts the real shade in place of the first colour word. */
export function withTrueShade(text: string, trueShade: string): string {
  const m = text.match(COLOUR_WORDS);
  if (!m || m.index === undefined) return text;
  const word = m.index === 0 ? trueShade[0].toUpperCase() + trueShade.slice(1) : trueShade;
  return text.slice(0, m.index) + word + text.slice(m.index + m[0].length);
}

/** WhatsApp link that opens a chat picker with the text filled in. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export type Decision = "accept" | "edit" | "keep";

/**
 * The listing text that follows the seller's decisions: fixes use the corrected text,
 * a kept shade keeps the original colour word, and kept claims stay in the text.
 */
export function draftFromDecisions(corrected: string, trueShade: string | null, issues: Issue[], decisions: Record<string, Decision>): string {
  const shade = issues.find((i) => i.source === "colour");
  let text = trueShade && !(shade && decisions[shade.id] === "keep") ? withTrueShade(corrected, trueShade) : corrected;
  for (const i of issues) {
    if (!i.claimText || decisions[i.id] !== "keep") continue;
    if (` ${norm(text)} `.includes(` ${norm(i.claimText)} `)) continue;
    const claim = i.claimText.trim().replace(/[.\s]+$/, "");
    text = `${text.trim().replace(/[.\s]*$/, ".")} ${claim[0].toUpperCase()}${claim.slice(1)}.`;
  }
  return text;
}
