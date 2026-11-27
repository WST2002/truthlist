import { describe, expect, it } from "vitest";
import { buildComplaintsPrompt, listingLines } from "./complaints";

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
