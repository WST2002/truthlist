import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { CheckResult } from "./check-schema";
import { compareColour, type Box, type Pixels } from "./colour";
import { buildIssues, overallVerdict } from "./report";

async function load(file: string): Promise<Pixels> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function report(id: string) {
  const { result } = JSON.parse(readFileSync(`public/samples/results/${id}.json`, "utf8")) as { result: CheckResult };
  const colour = compareColour(
    await load(`public/samples/${id}-real.jpg`), result.product_box_real as Box,
    await load(`public/samples/${id}-ai.jpg`), result.product_box_ai as Box,
  );
  const issues = buildIssues(result, colour);
  console.log(id, "dE", colour.deltaE, issues.map((i) => `${i.status}:${i.title}`));
  return { colour, issues, verdict: overallVerdict(issues) };
}

// Saved real model outputs for the four samples; ground truth from our hand-labelled test set.
describe("sample listings end to end (saved model output + shade check)", () => {
  it("shirt dress: shade change flagged, fabric and fit claims need proof", async () => {
    const r = await report("FD85azMooDE");
    expect(r.verdict).toBe("review_needed");
    expect(r.issues.some((i) => i.source === "colour")).toBe(true);
    expect(r.issues.filter((i) => i.status === "claim_without_evidence").length).toBeGreaterThanOrEqual(2);
  });

  it("paisley kurti: invented hem cannot be confirmed", async () => {
    const r = await report("dYMt4ug7Vxs");
    expect(r.verdict).toBe("review_needed");
    expect(r.issues.some((i) => i.status === "cannot_confirm")).toBe(true);
  });

  it("tiered kurti: no shade or product change, only the wrong sleeve claim", async () => {
    const r = await report("e_Ha_TxDlG0");
    expect(r.colour.flagged).toBe(false);
    expect(r.issues.filter((i) => i.source === "image" || i.source === "colour")).toHaveLength(0);
  });

  it("batik cushion: violet to navy shift is flagged", async () => {
    const r = await report("O0cIyQ-h4rE");
    expect(r.verdict).toBe("review_needed");
  });
});
