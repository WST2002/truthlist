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
Say "likely linked", never "caused by". Delivery or courier problems and praise are not listing problems:
give them linked_line null and an empty suggested_fix. Every message belongs to exactly one group.
Return JSON only, matching the schema.`;
}

export async function groupComplaints(listing: string, messages: string[]): Promise<{ result: ComplaintsResult; lines: string[]; model: string }> {
  const lines = listingLines(listing);
  const { data, model } = await generateJson([{ text: buildComplaintsPrompt(lines, messages) }], complaintsResultSchema, z.toJSONSchema(complaintsResultSchema));
  return { result: data, lines, model };
}
