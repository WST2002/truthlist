import { describe, expect, it } from "vitest";
import { DEFAULT_IMPACT, estimateImpact } from "./impact";

describe("estimateImpact", () => {
  it("matches the deck's worked example (100 orders, 30% returns, 1 in 10 prevented, Rs 561 each)", () => {
    expect(estimateImpact(DEFAULT_IMPACT)).toEqual({ returns: 30, prevented: 3, savedPerMonth: 1683, savedPerYear: 20196 });
  });

  it("clamps impossible inputs", () => {
    expect(estimateImpact({ orders: -5, returnRate: 150, preventedShare: 10, costPerReturn: 561 }).savedPerMonth).toBe(0);
    expect(estimateImpact({ orders: 100, returnRate: 150, preventedShare: 10, costPerReturn: 561 }).returns).toBe(100);
    expect(estimateImpact({ orders: Number.NaN, returnRate: 30, preventedShare: 10, costPerReturn: 561 }).savedPerMonth).toBe(0);
  });
});
