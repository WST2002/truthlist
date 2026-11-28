import { describe, expect, it } from "vitest";
import { applyFix } from "./rewrite";

describe.runIf(process.env.LIVE === "1")("applyFix against real Gemini", () => {
  it("never invents a measurement the seller did not give", async () => {
    const listing = "Tan leather sling bag with an adjustable buckle strap. Handmade, genuine leather.";
    const updated = await applyFix(listing, 'Add strap length measurements to "adjustable buckle strap".');
    console.log(updated);
    expect(updated).not.toMatch(/\d/);
    expect(updated).toMatch(/\[add [^\]]+\]/i);
    expect(updated).toContain("Handmade, genuine leather.");
  }, 200_000);
});
