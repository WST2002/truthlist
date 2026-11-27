import { GoogleGenAI } from "@google/genai";
import { checkResultJsonSchema, checkResultSchema, type CheckResult } from "./check-schema";
import { buildCheckPrompt, type ListingInput } from "./prompts";

// Strongest first. Busy models often hang instead of failing, so each gets a time limit.
export const MODEL_CHAIN = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"] as const;
export const MODEL_TIMEOUT_MS: Record<string, number> = { "gemini-3.8-flash": 25_000, "gemini-3.7-flash": 25_000 };
export const DEFAULT_TIMEOUT_MS = 45_000;

export type ImageInput = { mimeType: string; data: string };

export type CheckOutcome = { result: CheckResult; model: string };

function client(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set: add it to .env.local or the Vercel project");
  return new GoogleGenAI({ apiKey });
}

function isRetryable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /high demand|overloaded|unavailable|503|429|rate|quota|resource_exhausted|deadline|timeout|abort/i.test(msg);
}

export async function runCheck(
  real: ImageInput,
  ai: ImageInput,
  listing: ListingInput,
  models: readonly string[] = MODEL_CHAIN,
): Promise<CheckOutcome> {
  const gen = client();
  let lastError: unknown;
  for (const model of models) {
    try {
      const response = await gen.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { text: "Image 1: the seller's REAL product photo." },
              { inlineData: real },
              { text: "Image 2: the AI-edited store image." },
              { inlineData: ai },
              { text: buildCheckPrompt(listing) },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: checkResultJsonSchema,
          temperature: 0.2,
          abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS[model] ?? DEFAULT_TIMEOUT_MS),
        },
      });
      const result = checkResultSchema.parse(JSON.parse(response.text ?? ""));
      return { result, model };
    } catch (err) {
      lastError = err;
      const badOutput = err instanceof SyntaxError || (err instanceof Error && err.name === "ZodError");
      if (!badOutput && !isRetryable(err)) break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
