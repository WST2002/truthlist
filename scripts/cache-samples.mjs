// Runs the real check on every sample through a running app and saves the model output,
// so the "Try a sample" buttons work even when Gemini is busy.
// usage: node scripts/cache-samples.mjs http://localhost:3000 [sampleId ...]
import { readFile, writeFile, mkdir } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const only = process.argv.slice(3);
const src = await readFile("src/lib/samples.ts", "utf8");
const samples = [...src.matchAll(/id: "([^"]+)",\s*title: "[^"]+",\s*caption: "([^"]+)",\s*sellerFacts: "([^"]*)"/g)].map((m) => ({ id: m[1], caption: m[2], sellerFacts: m[3] }));
await mkdir("public/samples/results", { recursive: true });

for (const s of samples.filter((x) => !only.length || only.includes(x.id))) {
  const img = async (kind) => ({ mimeType: "image/jpeg", data: (await readFile(`public/samples/${s.id}-${kind}.jpg`)).toString("base64") });
  const res = await fetch(`${base}/api/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ real: await img("real"), ai: await img("ai"), caption: s.caption, sellerFacts: s.sellerFacts }),
  });
  const json = await res.json();
  if (!res.ok) { console.log(s.id, "FAILED", json.error); continue; }
  await writeFile(`public/samples/results/${s.id}.json`, JSON.stringify(json, null, 2) + "\n");
  console.log(s.id, json.model, json.result.verdict, json.result.findings.length, "findings");
}
