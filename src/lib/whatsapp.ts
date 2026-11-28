import { createHmac, timingSafeEqual } from "node:crypto";
import { NOT_ABOUT_PRODUCT, notAboutProduct, type VoiceResult } from "./voice";

const GRAPH = "https://graph.facebook.com/v21.0";

export type WaMessage = {
  from: string;
  id: string;
  type: string;
  text?: { body: string };
  audio?: { id: string; mime_type?: string };
  voice?: { id: string; mime_type?: string };
};

export type WaCommand =
  | { kind: "help" }
  | { kind: "listing"; text: string }
  | { kind: "message"; text: string }
  | { kind: "audio"; mediaId: string; mimeType: string }
  | { kind: "ignore" };

/** Messages from the webhook body (WhatsApp Cloud API shape). */
/** Messages in a Cloud API webhook body; with a phone ID, only those sent to that number. */
export function messagesFrom(body: unknown, phoneId?: string): WaMessage[] {
  type Value = { metadata?: { phone_number_id?: string }; messages?: WaMessage[] };
  const entries = (body as { entry?: { changes?: { value?: Value }[] }[] })?.entry ?? [];
  return entries.flatMap((e) =>
    (e.changes ?? []).flatMap((c) => (phoneId && c.value?.metadata?.phone_number_id !== phoneId ? [] : c.value?.messages ?? [])),
  );
}

export function parseWaMessage(m: WaMessage): WaCommand {
  const audio = m.audio ?? m.voice;
  if ((m.type === "audio" || m.type === "voice") && audio) return { kind: "audio", mediaId: audio.id, mimeType: (audio.mime_type ?? "audio/ogg").split(";")[0] };
  const text = m.text?.body?.trim();
  if (m.type !== "text" || !text) return { kind: "ignore" };
  if (/^(hi|hello|help|start|namaste)\b/i.test(text)) return { kind: "help" };
  const listing = text.match(/^listing\s*[:\-]?\s+([\s\S]+)/i);
  if (listing) return { kind: "listing", text: listing[1].trim() };
  return { kind: "message", text };
}

/** Meta signs each webhook body with the app secret (X-Hub-Signature-256: sha256=<hex>). */
export function validSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const got = header.slice(7);
  return got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export function waReply(r: VoiceResult, lines: string[], usingDemo: boolean): string {
  if (notAboutProduct(r)) return `🗣 _${r.transcript}_
${NOT_ABOUT_PRODUCT}`;
  const out = [`🗣 _${r.transcript}_`, `*Meaning:* ${r.english}`];
  if (r.linked_line && lines[r.linked_line - 1]) out.push(`*Likely linked to your listing:* "${lines[r.linked_line - 1]}"`);
  if (r.suggested_fix) out.push(`*Suggested fix:* ${r.suggested_fix}`);
  else if (r.category === "delivery") out.push("This is a delivery problem, not a listing problem.");
  if (r.customer_reply) out.push(`\n*Reply you can send:*\n${r.customer_reply}`);
  if (usingDemo) out.push("\n(Using the demo listing. Send *listing: your caption* to use your own.)");
  return out.join("\n");
}

export const WA_HELP = [
  "Namaste! I am *TruthList*.",
  "Forward me a customer's voice note or message (Hinglish, Hindi or English) and I will tell you which part of your listing it points to, how to fix it, and a reply to send.",
  "",
  "Set your listing first, for example:",
  "listing: Pure cotton kurti, true to size, sky blue with white flowers",
  "",
  "Full photo check: https://truthlist.vercel.app",
].join("\n");

export class WhatsApp {
  constructor(private token: string, private phoneId: string) {}

  async send(to: string, text: string, replyTo?: string) {
    const res = await fetch(`${GRAPH}/${this.phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text, preview_url: false }, ...(replyTo ? { context: { message_id: replyTo } } : {}) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`WhatsApp send failed: ${res.status} ${await res.text()}`);
  }

  async download(mediaId: string): Promise<Buffer> {
    const meta = await fetch(`${GRAPH}/${mediaId}`, { headers: { Authorization: `Bearer ${this.token}` }, signal: AbortSignal.timeout(15_000) });
    if (!meta.ok) throw new Error(`WhatsApp media lookup failed: ${meta.status}`);
    const { url } = (await meta.json()) as { url: string };
    const file = await fetch(url, { headers: { Authorization: `Bearer ${this.token}` }, signal: AbortSignal.timeout(15_000) });
    if (!file.ok) throw new Error(`WhatsApp media download failed: ${file.status}`);
    return Buffer.from(await file.arrayBuffer());
  }
}
