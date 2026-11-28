import { z } from "zod";
import { FAST_CHAIN, generateJson } from "./gemini";

export const rewriteSchema = z.object({ listing: z.string().describe("The full updated listing text") });

export function buildRewritePrompt(listing: string, fix: string): string {
  return `A small online seller accepted this fix for their product listing.
Current listing: """${listing}"""
Accepted fix: """${fix}"""
Rewrite the listing applying ONLY this fix. Keep every other sentence, fact and the tone as they are, keep it short,
and never add fabric, size, price or quality claims that are not already in the listing or the fix.
Never invent numbers, measurements, sizes or other facts. When the fix asks for a detail that neither the listing nor the
fix gives (for example a strap length or chest size), write a short placeholder in square brackets for the seller to fill,
like [add strap length], instead of a value.
Return JSON only, matching the schema.`;
}

/** Applies one accepted fix to the listing text. */
export async function applyFix(listing: string, fix: string): Promise<string> {
  const { data } = await generateJson([{ text: buildRewritePrompt(listing, fix) }], rewriteSchema, z.toJSONSchema(rewriteSchema), FAST_CHAIN);
  return data.listing.trim();
}
