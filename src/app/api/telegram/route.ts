import { after } from "next/server";
import { applyFix } from "@/lib/rewrite";
import { APPLY_FIX, APPLY_KEYBOARD, DEMO_LISTING, fixFromReply, LISTING_PREFIX, listingFromPinned, parseMessage, START_TEXT, Telegram, formatReply, type TgCallback, type TgMessage, type TgUpdate } from "@/lib/telegram";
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
    await tg.send(chatId, formatReply(result, lines, !saved), m.message_id, result.suggested_fix ? APPLY_KEYBOARD : undefined);
  } catch (err) {
    console.error("telegram message failed", err);
    await tg.send(chatId, "Sorry, I could not process that right now. Please try again in a minute.", m.message_id);
  }
}

async function handleApply(tg: Telegram, cb: TgCallback) {
  const msg = cb.message;
  const fix = fixFromReply(msg?.text);
  if (!msg || cb.data !== APPLY_FIX || !fix) {
    await tg.answerCallback(cb.id, "Nothing to apply here.");
    return;
  }
  await tg.answerCallback(cb.id, "Updating your listing…");
  const chatId = msg.chat.id;
  try {
    const current = listingFromPinned(await tg.pinnedText(chatId).catch(() => undefined)) ?? DEMO_LISTING;
    const updated = await applyFix(current, fix);
    await tg.clearKeyboard(chatId, msg.message_id).catch(() => undefined);
    const sent = await tg.send(chatId, `${LISTING_PREFIX}${updated}`);
    await tg.pin(chatId, sent.message_id).catch(() => undefined);
    await tg.send(chatId, `✅ Fix applied. Your updated listing is pinned above.\n\nBefore: ${current}\nAfter: ${updated}`);
  } catch (err) {
    console.error("telegram apply failed", err);
    await tg.send(chatId, "Sorry, I could not update the listing right now. Please try again in a minute.");
  }
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) return new Response("Telegram bot is not configured", { status: 503 });
  if (request.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response("Forbidden", { status: 403 });

  const update = (await request.json().catch(() => null)) as TgUpdate | null;
  const message = update?.message;
  const callback = update?.callback_query;
  // Answer Telegram at once (so it does not retry) and do the slow AI work after the response.
  if (message) after(() => handle(new Telegram(token), message));
  if (callback) after(() => handleApply(new Telegram(token), callback));
  return Response.json({ ok: true });
}
