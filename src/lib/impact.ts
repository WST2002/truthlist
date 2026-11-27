export type ImpactInput = { orders: number; returnRate: number; preventedShare: number; costPerReturn: number };
export type ImpactResult = { returns: number; prevented: number; savedPerMonth: number; savedPerYear: number };

/** Worked example: returns avoided when listings show the real product. All inputs are the seller's own numbers or labelled assumptions. */
export function estimateImpact({ orders, returnRate, preventedShare, costPerReturn }: ImpactInput): ImpactResult {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
  const o = clamp(orders, 0, 1_000_000);
  const returns = o * clamp(returnRate, 0, 100) / 100;
  const prevented = returns * clamp(preventedShare, 0, 100) / 100;
  const savedPerMonth = Math.round(prevented * clamp(costPerReturn, 0, 100_000));
  return { returns: Math.round(returns * 10) / 10, prevented: Math.round(prevented * 10) / 10, savedPerMonth, savedPerYear: savedPerMonth * 12 };
}

export const DEFAULT_IMPACT: ImpactInput = { orders: 100, returnRate: 30, preventedShare: 10, costPerReturn: 561 };
