// Copies sample pairs from the local test set into public/samples, resized for the web.
// usage: node scripts/make-samples.mjs <test-set-dir>
import sharp from "sharp";
import path from "node:path";

const SAMPLES = ["FD85azMooDE", "dYMt4ug7Vxs", "e_Ha_TxDlG0", "O0cIyQ-h4rE"];
const src = process.argv[2];
if (!src) throw new Error("Missing test-set dir: node scripts/make-samples.mjs ../code-to-cart/test-set");

for (const id of SAMPLES) {
  for (const [kind, file] of [["real", `real/${id}.jpg`], ["ai", `ai/${id}-0.png`]]) {
    const out = path.join("public/samples", `${id}-${kind}.jpg`);
    await sharp(path.join(src, file)).rotate().resize({ width: 1024, height: 1024, fit: "inside" }).jpeg({ quality: 82 }).toFile(out);
    console.log("wrote", out);
  }
}
