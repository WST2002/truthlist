import { after } from "next/server";
import { DEMO_LISTING } from "@/lib/telegram";
import { understandMessage } from "@/lib/voice";
import { messagesFrom, parseWaMessage, validSignature, WA_HELP, waReply, WhatsApp, type WaMessage } from "@/lib/whatsapp";

export const maxDuration = 240;

// The WhatsApp Cloud API has no pinned message to keep state in, so the last listing per sender
// lives in memory for this server instance; without one the demo listing is used.
const listings = new Map<string, string>();

function config() {
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET } = process.env;
  return WHATSAPP_TOKEN && WHATSAPP_PHONE_ID && WHATSAPP_VERIFY_TOKEN
    ? // Values pasted into a dashboard can carry a stray newline, which would make every phone ID comparison fail.
      { token: WHATSAPP_TOKEN.trim(), phoneId: WHATSAPP_PHONE_ID.trim(), verify: WHATSAPP_VERIFY_TOKEN.trim(), secret: WHATSAPP_APP_SECRET?.trim() }
    : null;
}

/** Meta's one-time webhook check. */
export async function GET(request: Request) {
  const cfg = config();
  const p = new URL(request.url).searchParams;
  if (!cfg) return new Response("WhatsApp bot is not configured", { status: 503 });
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === cfg.verify) return new Response(p.get("hub.challenge") ?? "");
  return new Response("Forbidden", { status: 403 });
}

async function handle(wa: WhatsApp, m: WaMessage) {
  const cmd = parseWaMessage(m);
  if (cmd.kind === "ignore") return;
  if (cmd.kind === "help") return wa.send(m.from, WA_HELP);
  if (cmd.kind === "listing") {
    listings.set(m.from, cmd.text);
    return wa.send(m.from, `Saved your listing:\n${cmd.text}\n\nNow forward me a customer's voice note or message about this product.`);
  }
  const saved = listings.get(m.from);
  try {
    const message = cmd.kind === "audio"
      ? { audio: { mimeType: cmd.mimeType, data: (await wa.download(cmd.mediaId)).toString("base64") } }
      : { text: cmd.text };
    const { result, lines } = await understandMessage(saved ?? DEMO_LISTING, message);
    await wa.send(m.from, waReply(result, lines, !saved), m.id);
  } catch (err) {
    console.error("whatsapp message failed", err);
    await wa.send(m.from, "Sorry, I could not process that right now. Please try again in a minute.", m.id).catch(() => undefined);
  }
}

export async function POST(request: Request) {
  const cfg = config();
  if (!cfg) return new Response("WhatsApp bot is not configured", { status: 503 });
  const raw = await request.text();
  // With the app secret set, Meta's signature is checked; messages must always be addressed to our own number.
  if (cfg.secret && !validSignature(raw, request.headers.get("x-hub-signature-256"), cfg.secret)) return new Response("Forbidden", { status: 403 });
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const wa = new WhatsApp(cfg.token, cfg.phoneId);
  const msgs = messagesFrom(body, cfg.phoneId);
  // Answer Meta at once and do the AI work after the response.
  // A send that fails (help text, saved listing) is logged instead of disappearing inside after().
  if (msgs.length) after(() => Promise.all(msgs.map((m) => handle(wa, m).catch((err) => console.error("whatsapp reply failed", err)))));
  return Response.json({ ok: true });
}
