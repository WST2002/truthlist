import { z } from "zod";
import { listingLines } from "./complaints";
import { generateJson } from "./gemini";

export const voiceResultSchema = z.object({
  transcript: z.string().describe("What the customer said, in the original language"),
  english: z.string().describe("Short English meaning"),
  category: z.enum(["fit", "colour", "fabric", "print", "size", "quality", "delivery", "praise", "other"]),
  linked_line: z.number().int().min(1).nullable(),
  suggested_fix: z.string().describe("A listing change the seller can approve; empty for delivery or praise"),
  customer_reply: z.string().describe("Short, warm reply to this customer in the language they used"),
});
export type VoiceResult = z.infer<typeof voiceResultSchema>;

export const NOT_ABOUT_PRODUCT = "This does not look like a customer message about this product. Forward a customer's voice note or message and I will check it against your listing.";

/** True when the message gave nothing to act on (noise, a test, unrelated text). */
export function notAboutProduct(r: VoiceResult): boolean {
  return r.category === "other" && !r.linked_line && !r.suggested_fix && !r.customer_reply;
}

export function buildVoicePrompt(lines: string[]): string {
  return `A small online seller forwarded a customer's message about one product (it may be a voice note in Hinglish, Hindi or English).
Listing lines:
${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Write the transcript in the original language, a short English meaning, the issue category, the listing line it most likely
points to (or null), and a suggested listing fix the seller can approve. Say "likely linked", never "caused by". Write suggested_fix as one instruction that starts with a verb (Change, Add, Remove, Show) and quotes the listing words to change; do not repeat the "likely linked" note and never mention line numbers.
For colour or shade complaints, the fix is to show one real, unedited daylight photo first and name the true shade in the caption; never suggest a "colours may vary" disclaimer.
Delivery problems and praise get linked_line null and an empty suggested_fix.
Use only what the customer actually said; never invent or guess a complaint. If the message is empty, noise, or not about
this product (a file path, a test, a greeting, an unrelated question), set category "other", linked_line null, and leave
suggested_fix and customer_reply empty.
Also write customer_reply: a short, warm reply (max 2 sentences) in the same language and script the customer used
(Hinglish in Roman letters for Hinglish), with a practical next step (exchange for the right size, a real daylight photo,
refund) offered as per the shop policy, never as a sure promise; never promise what the listing does not say.
Never confirm a fact the seller has not proven (for example "real leather", "pure cotton", "100%"); if the customer asks about
material or quality, say the seller will share the label or a real photo.
Whenever the reply mentions an exchange, return or refund, say in the reply that it is as per the shop policy
(Hinglish: "shop policy ke hisaab se"), and never say "full refund".
Return JSON only, matching the schema.`;
}

/** Understands one customer message (audio or text) against the seller's listing. */
export async function understandMessage(
  listing: string,
  message: { audio?: { mimeType: string; data: string }; text?: string },
): Promise<{ result: VoiceResult; lines: string[]; model: string }> {
  const lines = listingLines(listing);
  const parts = [
    ...(message.audio ? [{ inlineData: message.audio }] : []),
    ...(message.text ? [{ text: `Customer message: ${message.text}` }] : []),
    { text: buildVoicePrompt(lines) },
  ];
  const { data, model } = await generateJson(parts, voiceResultSchema, z.toJSONSchema(voiceResultSchema));
  // A typed message is its own transcript, so the seller always sees exactly what the customer wrote.
  const result = message.text ? { ...data, transcript: message.text } : data;
  return { result, lines, model };
}
