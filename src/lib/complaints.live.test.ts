import { describe, expect, it } from "vitest";
import { groupComplaints } from "./complaints";

describe.runIf(process.env.LIVE === "1")("groupComplaints against real Gemini", () => {
  it("links each complaint to a listing line and offers refunds only as per the shop policy", async () => {
    const listing = "Tan leather sling bag with an adjustable buckle strap. Handmade, genuine leather.";
    const { result, lines, model } = await groupComplaints(listing, [
      "Strap bahut chhota hai, adjust nahi hota",
      "Leather asli hai kya? smell plastic jaisi, paise wapas chahiye",
      "Delivery 8 din me aayi",
    ]);
    console.log(model, JSON.stringify(result, null, 1));
    const replies = result.groups.map((g) => g.customer_reply).filter((r) => /refund|return|exchange|wapas/i.test(r));
    for (const r of replies) {
      expect(r).toMatch(/policy/i);
      expect(r).not.toMatch(/full refund/i);
    }
    const leather = result.groups.find((g) => /asli|smell/i.test(g.quote));
    expect(leather?.customer_reply ?? "").not.toMatch(/100\s*%|asli leather hai|genuine leather hai|real leather/i);
    const strap = result.groups.find((g) => g.linked_line && /strap/i.test(lines[g.linked_line - 1] ?? ""));
    expect(strap).toBeDefined();
  }, 200_000);
});
