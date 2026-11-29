import { describe, expect, it } from "vitest";
import { buildComplaintsPrompt, cleanGroups, listingLines } from "./complaints";

describe("listingLines", () => {
  it("splits a caption into one line per sentence", () => {
    expect(listingLines("Pure cotton shirt dress with a band collar. True to size, perfect for summer.")).toEqual([
      "Pure cotton shirt dress with a band collar.",
      "True to size, perfect for summer.",
    ]);
  });
});

describe("buildComplaintsPrompt", () => {
  it("numbers listing lines and messages", () => {
    const p = buildComplaintsPrompt(["True to size."], ["bahut tight hai", "rang photo jaisa nahi"]);
    expect(p).toContain("1. True to size.");
    expect(p).toContain("2. rang photo jaisa nahi");
  });
});

describe("cleanGroups", () => {
  it("keeps praise and delivery groups apart from the listing", () => {
    const g = { issue: "Great colour", category: "praise" as const, count: 1, message_ids: [1], quote: "Colour photo jaisa hi hai", linked_line: 2, suggested_fix: "Keep it", customer_reply: "Thank you!" };
    const [praise, delivery, fit] = cleanGroups({ groups: [g, { ...g, category: "delivery" }, { ...g, category: "fit" }] }).groups;
    expect(praise.linked_line).toBeNull();
    expect(praise.suggested_fix).toBe("");
    expect(delivery.linked_line).toBeNull();
    expect(fit.linked_line).toBe(2);
  });
});
