import { describe, expect, it } from "vitest";
import { hashtagsLine, makeInstaPost } from "./insta";

const APPROVED = "Grey-green shirt dress with a band collar, front buttons, long sleeves, and a high-low hem.";

describe.runIf(process.env.LIVE === "1")("makeInstaPost against real Gemini", () => {
  for (const lang of ["en", "hi"] as const) {
    it(`writes a ${lang} caption with clean hashtags and no new claims`, async () => {
      const { post, model } = await makeInstaPost(APPROVED, lang);
      const text = JSON.stringify(post);
      console.log(model, text);
      expect(text).not.toMatch(/cotton|linen|silk|price|₹|offer|discount|true to size/i);
      for (const tag of hashtagsLine(post.hashtags).split(" ")) expect(tag).not.toMatch(/(\w{4,})\1/);
      if (lang === "hi") expect(post.caption).toMatch(/\b(hai|hain|aur|ke|ki|ye|yeh|karein|kijiye|liye|saath|sath)\b/i);
    }, 200_000);
  }
});
