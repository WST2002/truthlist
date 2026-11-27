import { describe, expect, it } from "vitest";
import type { CheckResult } from "./check-schema";
import type { ColourCheck } from "./colour";
import { buildIssues, draftFromDecisions, overallVerdict, recheckListing, whatsappLink, withTrueShade } from "./report";

const base: CheckResult = {
  real_description: "", ai_description: "",
  product_box_real: [0, 0, 1000, 1000], product_box_ai: [0, 0, 1000, 1000],
  findings: [], claims: [], missing: [], corrected_text: "", verdict: "matches",
};
const colour = (deltaE: number): ColourCheck => ({
  deltaE, flagged: deltaE >= 8,
  real: [{ l: 50, a: 0, b: 0, weight: 1, hex: "#6a6e68" }],
  ai: [{ l: 55, a: -5, b: -20, weight: 1, hex: "#6e93ac" }],
});

describe("buildIssues", () => {
  it("adds a please-confirm shade issue when the colour check flags and vision did not", () => {
    const issues = buildIssues(base, colour(16));
    expect(issues[0]).toMatchObject({ status: "please_confirm", source: "colour", evidence: { real: "#6a6e68", ai: "#6e93ac" } });
    expect(issues[0].detail).toContain("looks grey-green; the AI image shows it as dusty blue");
    expect(issues[0].detail).toContain("check the product in daylight");
    expect(overallVerdict(issues)).toBe("review_needed");
  });

  it("does not add a shade issue below the threshold", () => {
    expect(buildIssues(base, colour(4.5))).toHaveLength(0);
  });

  it("drops low-confidence findings and orders mismatches before claims and missing details", () => {
    const issues = buildIssues({
      ...base,
      findings: [
        { area: "print", status: "mismatch", real_photo: "a", ai_image: "b", buyer_impact: "c", confidence: "high" },
        { area: "texture", status: "mismatch", real_photo: "a", ai_image: "b", buyer_impact: "c", confidence: "low" },
      ],
      claims: [
        { text: "Pure cotton", type: "needs_proof", status: "claim_without_evidence", reason: "no facts" },
        { text: "short sleeves", type: "visible", status: "contradicted", reason: "three-quarter" },
        { text: "Yellow", type: "visible", status: "supported", reason: "ok" },
      ],
      missing: ["Size chart"],
    }, null);
    expect(issues.map((i) => i.status)).toEqual(["mismatch", "mismatch", "claim_without_evidence", "missing"]);
  });

  it("turns a visible claim the real photo cannot show into a cannot-confirm issue", () => {
    const issues = buildIssues({ ...base, claims: [{ text: "border at the hem", type: "visible", status: "cannot_tell", reason: "hem is cropped" }] }, null);
    expect(issues[0]).toMatchObject({ status: "cannot_confirm", source: "claim" });
  });

  it("calls a listing with only unproven claims a match on the images", () => {
    const issues = buildIssues({ ...base, claims: [{ text: "True to size", type: "needs_proof", status: "claim_without_evidence", reason: "" }] }, null);
    expect(overallVerdict(issues)).toBe("matches");
  });
});

describe("different product", () => {
  it("titles a different-product finding plainly", () => {
    const issues = buildIssues({ ...base, findings: [{ area: "different_product", status: "mismatch", real_photo: "shirt dress", ai_image: "cushion", buyer_impact: "wrong item", confidence: "high" }] }, null);
    expect(issues[0].title).toBe("Different product: this is not the same item");
  });
});

describe("recheckListing", () => {
  const issues = buildIssues({
    ...base,
    claims: [
      { text: "Pure cotton", type: "needs_proof", status: "claim_without_evidence", reason: "" },
      { text: "True to size", type: "needs_proof", status: "claim_without_evidence", reason: "" },
      { text: "band collar", type: "visible", status: "supported", reason: "" },
    ],
  }, null);

  it("reports which flagged claims were removed and which are still in the final text", () => {
    expect(recheckListing("Grey-green shirt dress with a band collar. True to size.", issues)).toEqual([
      { claim: "Pure cotton", stillThere: false },
      { claim: "True to size", stillThere: true },
    ]);
  });

  it("ignores case and punctuation", () => {
    expect(recheckListing("PURE-COTTON dress", issues)[0]).toEqual({ claim: "Pure cotton", stillThere: true });
  });
});

describe("withTrueShade", () => {
  it("replaces the first colour word with the real shade", () => {
    expect(withTrueShade("Blue shirt dress with a band collar.", "grey-green")).toBe("Grey-green shirt dress with a band collar.");
    expect(withTrueShade("Shirt dress in dusty blue, high-low hem.", "grey-green")).toBe("Shirt dress in grey-green, high-low hem.");
  });

  it("leaves text without a colour word alone", () => {
    expect(withTrueShade("Shirt dress with a band collar.", "grey-green")).toBe("Shirt dress with a band collar.");
  });
});

describe("draftFromDecisions", () => {
  const issues = buildIssues({
    ...base,
    claims: [
      { text: "Pure cotton", type: "needs_proof", status: "claim_without_evidence", reason: "" },
      { text: "true to size", type: "needs_proof", status: "claim_without_evidence", reason: "" },
    ],
  }, colour(16));
  const shadeId = issues.find((i) => i.source === "colour")!.id;
  const ids = issues.filter((i) => i.claimText).map((i) => i.id);

  it("uses the corrected text with the true shade when every point is fixed", () => {
    const d = { [shadeId]: "accept", [ids[0]]: "accept", [ids[1]]: "accept" } as const;
    expect(draftFromDecisions("Blue shirt dress with a band collar.", "grey-green", issues, d)).toBe("Grey-green shirt dress with a band collar.");
  });

  it("keeps the claims and the original colour the seller chose to keep", () => {
    const d = { [shadeId]: "keep", [ids[0]]: "keep", [ids[1]]: "accept" } as const;
    expect(draftFromDecisions("Blue shirt dress with a band collar", "grey-green", issues, d)).toBe("Blue shirt dress with a band collar. Pure cotton.");
  });

  it("does not add a kept claim twice", () => {
    const d = { [ids[1]]: "keep" } as const;
    expect(draftFromDecisions("Dress. True to size.", null, issues, d)).toBe("Dress. True to size.");
  });
});

describe("whatsappLink", () => {
  it("encodes the text into a wa.me link", () => {
    expect(whatsappLink("Sorry didi, exchange kar dete hain!")).toBe("https://wa.me/?text=Sorry%20didi%2C%20exchange%20kar%20dete%20hain!");
  });
});
