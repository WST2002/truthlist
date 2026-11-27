import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCheck } from "./gemini";
import { SAMPLES } from "./samples";

const live = process.env.LIVE === "1";
const img = (id: string, kind: string) => ({
  mimeType: "image/jpeg",
  data: readFileSync(path.join("public/samples", `${id}-${kind}.jpg`)).toString("base64"),
});
const sample = (id: string) => SAMPLES.find((s) => s.id === id)!;

describe.runIf(live)("runCheck against real Gemini", () => {
  // Shade drift under shop lighting is the colour check's job (vision alone misses it); here we check the claims.
  it("marks the shirt dress fabric and fit claims as claims without evidence", async () => {
    const s = sample("FD85azMooDE");
    const { result, model } = await runCheck(img(s.id, "real"), img(s.id, "ai"), s);
    console.log(model, JSON.stringify(result, null, 2));
    expect(result.claims.some((c) => /cotton/i.test(c.text) && c.status === "claim_without_evidence")).toBe(true);
    expect(result.claims.some((c) => /size/i.test(c.text) && c.status === "claim_without_evidence")).toBe(true);
  }, 180_000);

  it("finds no product change on the tiered kurti", async () => {
    const s = sample("e_Ha_TxDlG0");
    const { result, model } = await runCheck(img(s.id, "real"), img(s.id, "ai"), s);
    console.log(model, JSON.stringify(result, null, 2));
    expect(result.findings.filter((f) => f.status === "mismatch" && f.confidence !== "low")).toHaveLength(0);
  }, 180_000);
});
