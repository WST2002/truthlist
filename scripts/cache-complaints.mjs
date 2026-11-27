// Runs the real complaint grouping for the shirt dress sample through a running app and saves it.
// usage: node scripts/cache-complaints.mjs http://localhost:3000
import { readFile, writeFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const src = await readFile("src/lib/samples.ts", "utf8");
const messages = [...src.match(/DRESS_COMPLAINTS = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const listing = src.match(/id: "FD85azMooDE",\s*title: "[^"]+",\s*caption: "([^"]+)"/)[1];
const res = await fetch(`${base}/api/complaints`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listing, messages }) });
const json = await res.json();
if (!res.ok) throw new Error(json.error);
await writeFile("public/samples/results/FD85azMooDE-complaints.json", JSON.stringify(json, null, 2) + "\n");
for (const g of json.result.groups) console.log(g.count, g.category, g.issue, "-> line", g.linked_line, "|", g.suggested_fix);

// Sample customer voice note (synthetic voice) for the same listing.
const audio = (await readFile("public/samples/voice-note.mp3")).toString("base64");
const vres = await fetch(`${base}/api/voice`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listing, audio: { mimeType: "audio/mpeg", data: audio } }) });
const vjson = await vres.json();
if (!vres.ok) throw new Error(vjson.error);
await writeFile("public/samples/results/FD85azMooDE-voice.json", JSON.stringify(vjson, null, 2) + "\n");
console.log("voice:", vjson.model, vjson.result.transcript, "-> line", vjson.result.linked_line, "|", vjson.result.customer_reply);
