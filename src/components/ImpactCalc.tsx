"use client";

import { useState } from "react";
import { DEFAULT_IMPACT, estimateImpact, type ImpactInput } from "@/lib/impact";
import { useLang } from "./LangContext";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function ImpactCalc() {
  const { t } = useLang();
  const [v, setV] = useState<ImpactInput>(DEFAULT_IMPACT);
  const r = estimateImpact(v);
  const field = (key: keyof ImpactInput, label: string, suffix: string, step = 1) => (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <span className="mt-1 flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={step}
          value={v[key]}
          onChange={(e) => setV((p) => ({ ...p, [key]: Number(e.target.value) }))}
          className="w-28 rounded-lg border border-line bg-paper p-2 text-base outline-none focus:border-accent"
        />
        <span className="text-muted">{suffix}</span>
      </span>
    </label>
  );

  return (
    <section aria-labelledby="impact" className="rounded-2xl border border-line bg-card p-5">
      <h2 id="impact" className="text-sm font-semibold uppercase tracking-wide text-muted">{t("impactTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("impactText")}</p>
      <div className="mt-4 grid items-end gap-4 sm:grid-cols-4">
        {field("orders", t("impactOrders"), t("impactPerMonth"))}
        {field("returnRate", t("impactReturnRate"), "%")}
        {field("preventedShare", t("impactPrevented"), "%")}
        {field("costPerReturn", t("impactCost"), "₹")}
      </div>
      <p className="mt-4 rounded-xl bg-ok-soft p-4 text-base" aria-live="polite">
        {t("impactResult", { returns: r.returns, prevented: r.prevented, month: inr(r.savedPerMonth), year: inr(r.savedPerYear) })}
      </p>
      <p className="mt-2 text-xs text-muted">{t("impactNote")}</p>
    </section>
  );
}
