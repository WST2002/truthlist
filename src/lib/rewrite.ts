import { z } from "zod";
import { generateJson } from "./gemini";

export const rewriteSchema = z.object({ listing: z.string().describe("The full updated listing text") });

export function buildRewritePrompt(listing: string, fix: string): string {
  return `A small online seller accepted this fix for their product listing.
Current listing: """${listing}"""
Accepted fix: """${fix}"""
Rewrite the listing applying ONLY this fix. Keep every other sentence, fact and the tone as they are, keep it short,
and never add fabric, size, price or quality claims that are not already in the listing or the fix.
Return JSON only, matching the schema.`;
}

/** Applies one accepted fix to the listing text. */
export async function applyFix(listing: string, fix: string): Promise<string> {
  const { data } = await generateJson([{ text: buildRewritePrompt(listing, fix) }], rewriteSchema, z.toJSONSchema(rewriteSchema));
  return data.listing.trim();
}
