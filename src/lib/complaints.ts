import { z } from "zod";
import { generateJson } from "./gemini";

export const complaintGroupSchema = z.object({
  issue: z.string().describe("Short English label, e.g. 'Tight fit'"),
  category: z.enum(["fit", "colour", "fabric", "print", "size", "quality", "delivery", "praise", "other"]),
  count: z.number().int().min(1),
  message_ids: z.array(z.number().int().min(1)),
  quote: z.string().describe("One short original customer quote, unchanged"),
  linked_line: z.number().int().min(1).nullable().describe("Number of the listing line it most likely points to, or null"),
  suggested_fix: z.string().describe("A listing change the seller can approve; empty for delivery or praise"),
  customer_reply: z.string().describe("Short, warm reply the seller can send to these customers, in the same language they wrote in"),
});

export const complaintsResultSchema = z.object({ groups: z.array(complaintGroupSchema) });
export type ComplaintGroup = z.infer<typeof complaintGroupSchema>;
export type ComplaintsResult = z.infer<typeof complaintsResultSchema>;

/** Splits listing text into numbered lines (one claim per sentence). */
export function listingLines(text: string): string[] {
  return text.split(/(?<=[.!?])\s+|\n+/).map((l) => l.trim()).filter(Boolean);
}

export function buildComplaintsPrompt(lines: string[], messages: string[]): string {
  return `You help a small online seller understand customer messages about one product.
Listing lines:
${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Customer messages (Hinglish, Hindi or English):
${messages.map((m, i) => `${i + 1}. ${m}`).join("\n")}

Group the messages by the product issue they describe. For each group give: a short English issue label,
category, count, the message numbers, one short original quote (unchanged), the listing line it most likely
points to (or null), and a suggested listing fix the seller can approve.
Say "likely linked", never "caused by". Write suggested_fix as one instruction that starts with a verb (Change, Add, Remove, Show) and quotes the listing words to change; do not repeat the "likely linked" note and never mention line numbers.
For colour or shade complaints, the fix is to show one real, unedited daylight photo first and name the true shade in the caption; never suggest a "colours may vary" disclaimer. Delivery or courier problems and praise are not listing problems (a happy message is category "praise" even when it mentions colour or fit):
give them linked_line null and an empty suggested_fix. Every message belongs to exactly one group.
Also write customer_reply: a short, warm reply (max 2 sentences) the seller can send to these customers, in the same
language and script most of these messages use: if most are Hinglish, reply in Hinglish in Roman letters, not English. Apologise where it fits and offer
a practical next step (exchange for the right size, real daylight photo, refund as per the shop policy). Never promise
anything the listing does not say, and never blame the customer. Never confirm a fact the seller has not proven (for example "real leather", "pure cotton", "100%"); if customers ask about material or quality, say the seller will share the label or a real photo. Whenever the reply mentions an exchange, return or refund,
say in the reply that it is as per the shop policy (Hinglish: "shop policy ke hisaab se"), and never say "full refund".
Return JSON only, matching the schema.`;
}

/** Praise and delivery problems are not listing problems: they never point to a listing line or get a fix. */
export function cleanGroups(result: ComplaintsResult): ComplaintsResult {
  return {
    groups: result.groups.map((g) => (g.category === "praise" || g.category === "delivery" ? { ...g, linked_line: null, suggested_fix: "" } : g)),
  };
}

export async function groupComplaints(listing: string, messages: string[]): Promise<{ result: ComplaintsResult; lines: string[]; model: string }> {
  const lines = listingLines(listing);
  const { data, model } = await generateJson([{ text: buildComplaintsPrompt(lines, messages) }], complaintsResultSchema, z.toJSONSchema(complaintsResultSchema));
  return { result: cleanGroups(data), lines, model };
}
