import { z } from "zod";
import { FAST_CHAIN, generateJson } from "./gemini";

export const instaSchema = z.object({
  caption: z.string().describe("Instagram caption: short lines, 2-4 emojis, only facts from the approved listing"),
  hashtags: z.array(z.string()).describe("5 to 8 relevant hashtags without spaces, each starting with #"),
});
export type InstaPost = z.infer<typeof instaSchema>;

export function buildInstaPrompt(approved: string, lang: "en" | "hi"): string {
  return `Turn this approved product listing into an Instagram post caption for a small Indian seller.
Approved listing: """${approved}"""
Rules: use ONLY facts in the approved listing; never add fabric, size, price, offers or quality claims that are not in it.
Write ${lang === "hi" ? "in Hinglish: every line in Hindi written in Roman letters (for example \"Ye grey-green shirt dress hai\", \"order ke liye DM karein\"), even though the listing is in English; keep product words like shirt dress or high-low hem in English" : "in simple English"}, 3 to 5 short lines, 2 to 4 fitting emojis,
end with one line saying the first photo is the real, unedited product photo, and a call to DM to order.
Give 5 to 8 relevant hashtags (product type, colour, style, Indian fashion) that real shoppers search for: lowercase,
real words joined without spaces (for example #shirtdress, #greygreen, #kurtilove), never a repeated or broken word.
Return JSON only, matching the schema.`;
}

export function hashtagsLine(tags: string[]): string {
  const clean = tags.map((t) => `#${t.replace(/^#+/, "").replace(/[\s-]+/g, "").toLowerCase()}`).filter((t) => t.length > 1);
  return [...new Set(clean)].join(" ");
}

export async function makeInstaPost(approved: string, lang: "en" | "hi"): Promise<{ post: InstaPost; model: string }> {
  const { data, model } = await generateJson([{ text: buildInstaPrompt(approved, lang) }], instaSchema, z.toJSONSchema(instaSchema), FAST_CHAIN);
  return { post: data, model };
}
