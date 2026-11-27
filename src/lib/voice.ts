import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { listingLines } from "./complaints";
import { DEFAULT_TIMEOUT_MS, MODEL_CHAIN, MODEL_TIMEOUT_MS } from "./gemini";

export const voiceResultSchema = z.object({
  transcript: z.string().describe("What the customer said, in the original language"),
  english: z.string().describe("Short English meaning"),
  category: z.enum(["fit", "colour", "fabric", "print", "size", "quality", "delivery", "praise", "other"]),
  linked_line: z.number().int().min(1).nullable(),
  suggested_fix: z.string().describe("A listing change the seller can approve; empty for delivery or praise"),
});
export type VoiceResult = z.infer<typeof voiceResultSchema>;

export function buildVoicePrompt(lines: string[]): string {
  return `A small online seller forwarded a customer's message about one product (it may be a voice note in Hinglish, Hindi or English).
Listing lines:
${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Write the transcript in the original language, a short English meaning, the issue category, the listing line it most likely
points to (or null), and a suggested listing fix the seller can approve. Say "likely linked", never "caused by".
Delivery problems and praise get linked_line null and an empty suggested_fix. Return JSON only, matching the schema.`;
}

/** Understands one customer message (audio or text) against the seller's listing. */
export async function understandMessage(
  listing: string,
  message: { audio?: { mimeType: string; data: string }; text?: string },
): Promise<{ result: VoiceResult; lines: string[]; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set: add it to .env.local or the Vercel project");
  const gen = new GoogleGenAI({ apiKey });
  const lines = listingLines(listing);
  const parts = [
    ...(message.audio ? [{ inlineData: message.audio }] : []),
    ...(message.text ? [{ text: `Customer message: ${message.text}` }] : []),
    { text: buildVoicePrompt(lines) },
  ];
  let lastError: unknown;
  for (const model of MODEL_CHAIN) {
    try {
      const response = await gen.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(voiceResultSchema),
          temperature: 0.2,
          abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS[model] ?? DEFAULT_TIMEOUT_MS),
        },
      });
      return { result: voiceResultSchema.parse(JSON.parse(response.text ?? "")), lines, model };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
