import { describe, expect, it } from "vitest";
import { t } from "./i18n";
import { issueText } from "./issue-text";
import type { Issue } from "./report";

const shade: Issue = { id: "shade", status: "please_confirm", title: "Shade looks different", detail: "english", source: "colour", shades: { real: "grey-green", ai: "dusty blue", deltaE: 16.2 } };
const claim: Issue = { id: "c", status: "claim_without_evidence", title: "x", detail: "No fabric facts given.", source: "claim", claimText: "Pure cotton" };

describe("issueText", () => {
  it("keeps English as built", () => {
    expect(issueText(shade, "en")).toEqual({ title: "Shade looks different", detail: "english" });
  });

  it("writes the shade finding and claim titles in Hinglish", () => {
    expect(issueText(shade, "hi").title).toBe("Rang alag dikh raha hai");
    expect(issueText(shade, "hi").detail).toContain("grey-green dikhta hai; AI photo me wo dusty blue hai");
    expect(issueText(claim, "hi")).toEqual({ title: "“Pure cotton” ka abhi saboot nahi", detail: "No fabric facts given." });
  });
});

describe("t", () => {
  it("fills placeholders", () => {
    expect(t("en", "ofMessages", { n: 5, total: 15 })).toBe("5 of 15 messages");
    expect(t("hi", "ofMessages", { n: 5, total: 15 })).toBe("15 me se 5 messages");
  });
});
