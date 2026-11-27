import { describe, expect, it } from "vitest";
import { buildInstaPrompt, hashtagsLine } from "./insta";

describe("hashtagsLine", () => {
  it("normalises hashtags into one line", () => {
    expect(hashtagsLine(["#ShirtDress", "grey green", "##Ethnic", ""])).toBe("#ShirtDress #greygreen #Ethnic");
  });
});

describe("buildInstaPrompt", () => {
  it("forbids new claims and picks the language", () => {
    expect(buildInstaPrompt("Grey-green shirt dress.", "hi")).toContain("Hinglish");
    expect(buildInstaPrompt("Grey-green shirt dress.", "en")).toContain("use ONLY facts in the approved listing");
  });
});
