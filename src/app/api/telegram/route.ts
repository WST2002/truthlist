import { after } from "next/server";
import { DEMO_LISTING, LISTING_PREFIX, listingFromPinned, parseMessage, START_TEXT, Telegram, formatReply, type TgMessage, type TgUpdate } from "@/lib/telegram";
import { understandMessage } from "@/lib/voice";

export const maxDuration = 240;

const MAX_VOICE_BYTES = 10 * 1024 * 1024;

async function handle(tg: Telegram, m: TgMessage) {
  const chatId = m.chat.id;
  const cmd = parseMessage(m);
  if (cmd.kind === "ignore") return;
  if (cmd.kind === "start") {
    await tg.send(chatId, START_TEXT);
    return;
  }
  if (cmd.kind === "listing") {
    const sent = await tg.send(chatId, `${LISTING_PREFIX}${cmd.text}`);
    await tg.pin(chatId, sent.message_id).catch(() => undefined);
    await tg.send(chatId, "Saved. Now forward me a customer's voice note or message about this product.");
    return;
  }

  const saved = listingFromPinned(await tg.pinnedText(chatId).catch(() => undefined));
  const listing = saved ?? DEMO_LISTING;
  await tg.send(chatId, cmd.kind === "voice" ? "Listening to the voice note…" : "Reading the message…", m.message_id);

  try {
    let message: { audio?: { mimeType: string; data: string }; text?: string };
    if (cmd.kind === "voice") {
      const file = m.voice ?? m.audio!;
      if ((file.file_size ?? 0) > MAX_VOICE_BYTES) {
        await tg.send(chatId, "This voice note is too long. Please send one under 10 MB.", m.message_id);
        return;
      }
      const bytes = await tg.download(file.file_id);
      message = { audio: { mimeType: file.mime_type ?? "audio/ogg", data: bytes.toString("base64") } };
    } else {
      message = { text: cmd.text };
    }
    const { result, lines } = await understandMessage(listing, message);
    await tg.send(chatId, formatReply(result, lines, !saved), m.message_id);
  } catch (err) {
    console.error("telegram message failed", err);
    await tg.send(chatId, "Sorry, I could not process that right now. Please try again in a minute.", m.message_id);
  }
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) return new Response("Telegram bot is not configured", { status: 503 });
  if (request.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response("Forbidden", { status: 403 });

  const update = (await request.json().catch(() => null)) as TgUpdate | null;
  const message = update?.message;
  // Answer Telegram at once (so it does not retry) and do the slow AI work after the response.
  if (message) after(() => handle(new Telegram(token), message));
  return Response.json({ ok: true });
}
