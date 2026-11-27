import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { DEFAULT_TIMEOUT_MS, MODEL_CHAIN, MODEL_TIMEOUT_MS } from "./gemini";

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

export async function groupComplaints(listing: string, messages: string[], models: readonly string[] = MODEL_CHAIN): Promise<{ result: ComplaintsResult; lines: string[]; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set: add it to .env.local or the Vercel project");
  const gen = new GoogleGenAI({ apiKey });
  const lines = listingLines(listing);
  let lastError: unknown;
  for (const model of models) {
    try {
      const response = await gen.models.generateContent({
        model,
        contents: buildComplaintsPrompt(lines, messages),
        config: { responseMimeType: "application/json", responseJsonSchema: z.toJSONSchema(complaintsResultSchema), temperature: 0.2, abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS[model] ?? DEFAULT_TIMEOUT_MS) },
      });
      return { result: complaintsResultSchema.parse(JSON.parse(response.text ?? "")), lines, model };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
