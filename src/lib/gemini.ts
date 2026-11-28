import { GoogleGenAI, type Part } from "@google/genai";
import type { z } from "zod";
import { checkResultJsonSchema, checkResultSchema, type CheckResult } from "./check-schema";
import { buildCheckPrompt, type ListingInput } from "./prompts";

// Strongest first. Busy models often hang instead of failing, so each gets a time limit.
export const MODEL_CHAIN = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"] as const;
/** Short text jobs (a caption, a one-fix rewrite) do not need the strongest model; a fast chain keeps them to seconds. */
export const FAST_CHAIN = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"] as const;
export const MODEL_TIMEOUT_MS: Record<string, number> = { "gemini-3.8-flash": 25_000, "gemini-3.7-flash": 25_000 };
export const DEFAULT_TIMEOUT_MS = 45_000;
const QUOTA_COOLDOWN_MS = 15 * 60_000;

export type ImageInput = { mimeType: string; data: string };
export type CheckOutcome = { result: CheckResult; model: string };

/** API keys from GEMINI_API_KEYS (comma separated) or GEMINI_API_KEY. Each key's project has its own free quota. */
export function apiKeys(env: Record<string, string | undefined> = process.env): string[] {
  const keys = (env.GEMINI_API_KEYS ?? env.GEMINI_API_KEY ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  if (!keys.length) throw new Error("GEMINI_API_KEY is not set: add it to .env.local or the Vercel project");
  return keys;
}

export function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /exceeded your current quota|resource_exhausted|"code":\s*429|\b429\b/i.test(msg);
}

function isRetryable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /high demand|overloaded|unavailable|503|429|rate|quota|resource_exhausted|deadline|timeout|abort/i.test(msg);
}

/** Remembers which key + model ran out of quota, so later requests skip it for a while instead of waiting. */
export class Cooldown {
  private until = new Map<string, number>();
  constructor(private now: () => number = Date.now) {}
  isCooling(key: string, model: string) {
    return (this.until.get(`${key}|${model}`) ?? 0) > this.now();
  }
  cool(key: string, model: string, ms = QUOTA_COOLDOWN_MS) {
    this.until.set(`${key}|${model}`, this.now() + ms);
  }
}

const cooldown = new Cooldown();

/** Rejects with a timeout error when the call takes longer than ms, even if the SDK ignores its abort signal. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`timeout after ${ms} ms`)), ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/** Tries every model (strongest first) on every key until one returns JSON that matches the schema. */
export async function generateJson<T>(parts: Part[], schema: z.ZodType<T>, jsonSchema: unknown, chain: readonly string[] = MODEL_CHAIN): Promise<{ data: T; model: string }> {
  const keys = apiKeys();
  let lastError: unknown = new Error("All Gemini models are cooling down after hitting their quota");
  for (const model of chain) {
    for (const key of keys) {
      if (cooldown.isCooling(key, model)) continue;
      try {
        const ms = MODEL_TIMEOUT_MS[model] ?? DEFAULT_TIMEOUT_MS;
        const response = await withTimeout(new GoogleGenAI({ apiKey: key }).models.generateContent({
          model,
          contents: [{ role: "user", parts }],
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            temperature: 0.2,
            abortSignal: AbortSignal.timeout(ms),
          },
        }), ms);
        return { data: schema.parse(JSON.parse(response.text ?? "")), model };
      } catch (err) {
        lastError = err;
        if (isQuotaError(err)) { cooldown.cool(key, model); continue; }
        const badOutput = err instanceof SyntaxError || (err instanceof Error && err.name === "ZodError");
        if (!badOutput && !isRetryable(err)) throw err;
        break; // busy or bad output: this model is struggling, move to the next model
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function runCheck(real: ImageInput, ai: ImageInput, listing: ListingInput): Promise<CheckOutcome> {
  const { data, model } = await generateJson(
    [
      { text: "Image 1: the seller's REAL product photo." },
      { inlineData: real },
      { text: "Image 2: the AI-edited store image." },
      { inlineData: ai },
      { text: buildCheckPrompt(listing) },
    ],
    checkResultSchema,
    checkResultJsonSchema,
  );
  return { result: data, model };
}
