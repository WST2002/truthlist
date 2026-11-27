// Runs the full check (Gemini + shade check) on our hand-labelled test set and saves the results.
// Run: LIVE=1 EVAL=1 npx vitest run src/eval.live.test.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { it } from "vitest";
import { compareColour, type Box } from "./lib/colour";
import { runCheck } from "./lib/gemini";
import { buildIssues } from "./lib/report";

const T = "../code-to-cart/test-set";
const CHANGED = new Set(["FD85azMooDE", "O0cIyQ-h4rE", "dYMt4ug7Vxs", "j1-jgAUUjQk", "PEP0o4sQgOs", "PM34RhkANow", "JGl6nH5XhMU", "jvstmY16R80"]);
const PAIRS: [string, string, string][] = [
  ...["FD85azMooDE", "O0cIyQ-h4rE", "dYMt4ug7Vxs", "e_Ha_TxDlG0", "iHOZTi2niV4", "j1-jgAUUjQk"].map((id) => ["real", "ai", id] as [string, string, string]),
  ...["8hXy5t0xyRo", "JGl6nH5XhMU", "Nddrrg2_GhI", "PEP0o4sQgOs", "PM34RhkANow", "RqYTuWkTdEs", "XJJRjzkYTiY", "Yci8aYzkjpk", "hg9FnRuBArg", "jvstmY16R80", "kN3tHdXDDrs"].map((id) => ["real2", "ai2", id] as [string, string, string]),
];
const OUT = "../code-to-cart/eval-results.json";

async function prep(file: string) {
  const buf = await sharp(file).rotate().resize({ width: 1024, height: 1024, fit: "inside" }).jpeg({ quality: 82 }).toBuffer();
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { image: { mimeType: "image/jpeg", data: buf.toString("base64") }, pixels: { data, width: info.width, height: info.height } };
}

it.runIf(process.env.LIVE === "1" && process.env.EVAL === "1")("evaluate the test set", async () => {
  const done: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  for (const [rd, ad, id] of PAIRS) {
    if (done[id]) continue;
    const real = await prep(`${T}/${rd}/${id}.jpg`);
    const ai = await prep(`${T}/${ad}/${id}-0.png`);
    try {
      const { result, model } = await runCheck(real.image, ai.image, { caption: "Product listing photo.", sellerFacts: "" });
      const colour = compareColour(real.pixels, result.product_box_real as Box, ai.pixels, result.product_box_ai as Box);
      const imageIssues = buildIssues(result, colour).filter((i) => i.source === "image" || i.source === "colour");
      done[id] = {
        changed: CHANGED.has(id), model, deltaE: colour.deltaE,
        visionFlag: result.findings.some((f) => f.confidence !== "low"),
        shadeFlag: colour.flagged,
        flagged: imageIssues.length > 0,
        findings: result.findings.map((f) => `${f.area}/${f.status}/${f.confidence}: ${f.ai_image}`),
      };
    } catch (e) {
      console.log(id, "failed", String(e).slice(0, 120));
      continue;
    }
    writeFileSync(OUT, JSON.stringify(done, null, 2));
    console.log(id, JSON.stringify(done[id]).slice(0, 160));
  }
}, 3_600_000);
