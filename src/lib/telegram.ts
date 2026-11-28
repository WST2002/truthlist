import { NOT_ABOUT_PRODUCT, notAboutProduct, type VoiceResult } from "./voice";

const API = "https://api.telegram.org";

export type TgMessage = {
  message_id: number;
  chat: { id: number };
  text?: string;
  voice?: { file_id: string; mime_type?: string; file_size?: number; duration?: number };
  audio?: { file_id: string; mime_type?: string; file_size?: number };
};
export type TgCallback = { id: string; data?: string; message?: { message_id: number; chat: { id: number }; text?: string } };
export type TgUpdate = { update_id: number; message?: TgMessage; callback_query?: TgCallback };

export const APPLY_FIX = "apply_fix";
export const APPLY_KEYBOARD = { inline_keyboard: [[{ text: "✅ Apply this fix to my listing", callback_data: APPLY_FIX }]] };

/** The fix line of one of the bot's own answers, so the button needs no stored state. */
export function fixFromReply(text: string | undefined): string | null {
  const m = text?.match(/^Suggested fix: (.+)$/m);
  return m ? m[1].trim() : null;
}

export type Command =
  | { kind: "start" }
  | { kind: "listing"; text: string }
  | { kind: "message"; text: string }
  | { kind: "voice" }
  | { kind: "ignore" };

export const DEMO_LISTING = "Pure cotton shirt dress with a band collar and a high-low hem. True to size, perfect for summer.";

export function parseMessage(m: TgMessage): Command {
  if (m.voice || m.audio) return { kind: "voice" };
  const text = m.text?.trim();
  if (!text) return { kind: "ignore" };
  if (/^\/(start|help)\b/.test(text)) return { kind: "start" };
  const listing = text.match(/^\/listing(?:@\w+)?\s+([\s\S]+)/);
  if (listing) return { kind: "listing", text: listing[1].trim() };
  if (text.startsWith("/")) return { kind: "start" };
  return { kind: "message", text };
}

/** The current listing lives in the bot's pinned message, so the bot needs no database. */
export const LISTING_PREFIX = "Current listing:\n";

export function listingFromPinned(pinnedText: string | undefined): string | null {
  return pinnedText?.startsWith(LISTING_PREFIX) ? pinnedText.slice(LISTING_PREFIX.length).trim() : null;
}

const CATEGORY_LABEL: Record<VoiceResult["category"], string> = {
  fit: "Fit",
  colour: "Colour",
  fabric: "Fabric",
  print: "Print",
  size: "Size",
  quality: "Quality",
  delivery: "Delivery",
  praise: "Praise",
  other: "Other",
};

/** The message after a fix is applied; asks the seller to fill any [placeholder] we could not know. */
export function fixAppliedText(before: string, after: string): string {
  const fill = /\[[^\]]+\]/.test(after) ? "\n\nFill in the part in [brackets] with your real details before you post." : "";
  return `✅ Fix applied. Your updated listing is pinned above.\n\nBefore: ${before}\nAfter: ${after}${fill}`;
}

export function formatReply(r: VoiceResult, lines: string[], usingDemo: boolean): string {
  if (notAboutProduct(r)) return `🗣 "${r.transcript}"
${NOT_ABOUT_PRODUCT}`;
  const out = [`🗣 "${r.transcript}"`, `Meaning: ${r.english}`, `Issue: ${CATEGORY_LABEL[r.category]}`];
  if (r.linked_line && lines[r.linked_line - 1]) out.push(`Likely linked to your line: "${lines[r.linked_line - 1]}"`);
  if (r.suggested_fix) out.push(`Suggested fix: ${r.suggested_fix}`);
  else if (r.category === "delivery") out.push("This is a delivery problem, not a listing problem.");
  if (r.customer_reply) out.push(`\nReply you can send:\n${r.customer_reply}`);
  if (usingDemo) out.push("\n(Using the demo listing. Send /listing followed by your caption to use your own.)");
  return out.join("\n");
}

export const START_TEXT = [
  "Namaste! Main TruthList hoon. Customer ka voice note ya message mujhe forward karo, main bataunga listing ki kaun si baat se shikayat aayi, kya sudhaarna hai, aur customer ko kya jawab dena hai.",
  "",
  "Hi! I am TruthList.",
  "Forward me a customer's voice note or message (Hinglish, Hindi or English) and I will tell you which line of your listing it points to and how to fix it.",
  "",
  "Pehle apni listing set karo / Set your listing first:",
  "/listing Pure cotton kurti, true to size, sky blue with white flowers",
  "",
  "Full check of photos and captions: https://truthlist.vercel.app",
].join("\n");

export class Telegram {
  constructor(private token: string) {}

  async call<T>(method: string, body: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${API}/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json()) as { ok: boolean; result: T; description?: string };
    if (!json.ok) throw new Error(`Telegram ${method} failed: ${json.description}`);
    return json.result;
  }

  send(chatId: number, text: string, replyTo?: number, keyboard?: object) {
    return this.call<{ message_id: number }>("sendMessage", {
      chat_id: chatId,
      text,
      link_preview_options: { is_disabled: true },
      ...(keyboard ? { reply_markup: keyboard } : {}),
      ...(replyTo ? { reply_parameters: { message_id: replyTo } } : {}),
    });
  }

  answerCallback(id: string, text?: string) {
    return this.call("answerCallbackQuery", { callback_query_id: id, ...(text ? { text } : {}) });
  }

  clearKeyboard(chatId: number, messageId: number) {
    return this.call("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } });
  }

  async pinnedText(chatId: number): Promise<string | undefined> {
    const chat = await this.call<{ pinned_message?: { text?: string } }>("getChat", { chat_id: chatId });
    return chat.pinned_message?.text;
  }

  pin(chatId: number, messageId: number) {
    return this.call("pinChatMessage", { chat_id: chatId, message_id: messageId, disable_notification: true });
  }

  async download(fileId: string): Promise<Buffer> {
    const file = await this.call<{ file_path: string }>("getFile", { file_id: fileId });
    const res = await fetch(`${API}/file/bot${this.token}/${file.file_path}`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Telegram download failed: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
}
