import { describe, expect, it } from "vitest";
import type { CheckResult } from "./check-schema";
import type { ColourCheck } from "./colour";
import { buildIssues, overallVerdict, recheckListing, withTrueShade } from "./report";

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
