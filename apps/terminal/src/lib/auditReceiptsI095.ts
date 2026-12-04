import type {
  I095BasisMomentumRow,
  I095DeribitSurfaceRow,
  I095FxXccyTermStructure,
  I095OptionsRnskRow
} from "@/lib/apiI095Types"
import {
  buildPythonVerifyScript,
  fmtNum,
  fmtSignedNum,
  type CalculationReceiptData,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

export function buildRnskReceipt(input: {
  readonly asOf: string
  readonly rows: readonly I095OptionsRnskRow[]
}): CalculationReceiptData {
  const active = input.rows.filter((r) => typeof r.rnsk === "number" && Number.isFinite(r.rnsk))
  const formula =
    "RNSK = (e^{rT} * W_3 - 3 * mu * e^{rT} * W_2 + 2 * mu^3) / (e^{rT} * W_2 - mu^2)^{3/2}; Skew25d = IV(25d Call) - IV(25d Put)"
  const steps: CalculationReceiptStep[] = input.rows.map((r) => ({
    label: `${r.symbol} (${r.curve_regime ?? r.status ?? "CME"})`,
    rawValue: `ATM IV ${fmtNum(r.iv_atm, 1, "%")} · Skew25d ${fmtSignedNum(r.skew_25d, 2, "pp")}`,
    transformed: r.curve_regime ?? r.status ?? "—",
    weight: "2d-wing truncated",
    contribution: `RNSK ${fmtSignedNum(r.rnsk, 3)}`,
    asOf: r.ts ?? input.asOf
  }))
  const lead = active[0]
  const headline = lead
    ? `${lead.symbol} RNSK ${fmtSignedNum(lead.rnsk, 3)} (${active.length}/${input.rows.length} active)`
    : `${input.rows.length} contracts awaiting surface`
  return {
    id: "i095-cme-options-rnsk",
    title: "CME Options Risk-Neutral Skewness (RNSK) & 25d Skew",
    subtitle: "Bakshi–Kapadia–Madan model-free skewness with 2-delta cabinet-tick truncation",
    headlineValue: headline,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Contracts", value: String(input.rows.length) },
      { label: "Active", value: String(active.length) },
      { label: "Wing Filter", value: "2-Delta Truncation" }
    ],
    steps,
    notes: [
      "Positive RNSK / positive 25d skew signals upside call tail pricing (squeeze or physical shortage risk).",
      "Negative RNSK / negative 25d skew signals downside put crash-protection demand."
    ],
    pythonSnippet: buildPythonVerifyScript({
      title: "CME Options RNSK & 25d Skew",
      formula,
      seriesIds: ["FRED:GVZCLS", "FRED:VIXCLS"]
    })
  }
}

export function buildMetalsBasisMomReceipt(input: {
  readonly asOf: string
  readonly rows: readonly I095BasisMomentumRow[]
}): CalculationReceiptData {
  const active = input.rows.filter(
    (r) => typeof r.ann_basis_pct === "number" && Number.isFinite(r.ann_basis_pct)
  )
  const formula =
    "AnnBasis = (F1 / F2 - 1) * (365 / dt); BasisMom_k = AnnBasis(t) - AnnBasis(t - k)  [Boons & Prado 2018]"
  const steps: CalculationReceiptStep[] = input.rows.map((r) => ({
    label: `${r.symbol} (${r.regime ?? r.status ?? "STRIP"})`,
    rawValue: `F1 ${fmtNum(r.front_price, 2)} / F2 ${fmtNum(r.next_price, 2)}`,
    transformed: `Basis ${fmtSignedNum(r.ann_basis_pct, 2, "%")} · Slope ${fmtSignedNum(r.slope_pct, 2, "%")}`,
    weight: "20D / 60D",
    contribution: `BM20 ${fmtSignedNum(r.basis_mom_20d, 2, "pp")} · BM60 ${fmtSignedNum(r.basis_mom_60d, 2, "pp")}`,
    asOf: r.ts ?? input.asOf
  }))
  const lead = active[0]
  const headline = lead
    ? `${lead.symbol} ${fmtSignedNum(lead.ann_basis_pct, 2, "%")} (${lead.regime ?? "ACTIVE"})`
    : `${input.rows.length} metals awaiting strip`
  return {
    id: "i095-metals-basis-momentum",
    title: "Metals Futures Basis & Basis-Momentum (20D / 60D)",
    subtitle: "Front-vs-next futures carry curve and Boons–Prado basis-momentum across HG, SI, GC, PL",
    headlineValue: headline,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Metals", value: input.rows.map((r) => r.symbol).join(", ") || "—" },
      { label: "Active", value: `${active.length}/${input.rows.length}` },
      { label: "Lookbacks", value: "20D / 60D PIT" }
    ],
    steps,
    notes: [
      "Positive annualized basis (F1 > F2) reflects backwardation / physical tightness; negative reflects contango.",
      "Positive 20D/60D basis-momentum captures accelerating curve tightening across front vs back tenors."
    ],
    pythonSnippet: buildPythonVerifyScript({
      title: "Metals Futures Basis-Momentum",
      formula,
      seriesIds: ["LME:CA_STOCKS"]
    })
  }
}

export function buildMultiFxXccyReceipt(
  term: I095FxXccyTermStructure | null | undefined,
  fallbackAsOf = "—"
): CalculationReceiptData {
  const pairs = term?.pairs ?? []
  const active = pairs.filter(
    (p) => typeof p.front_3m_bp === "number" && Number.isFinite(p.front_3m_bp)
  )
  const asOf = term?.as_of ?? fallbackAsOf
  const formula =
    "CIP_Basis(T) = [r_USD(T) - ((F(T)/S) * (1 + r_FX(T)) - 1)] * 10000 bp; Slope = Basis(1Y) - Basis(3M)"
  const steps: CalculationReceiptStep[] = pairs.map((p) => ({
    label: `${p.pair} (${p.state ?? p.status})`,
    rawValue: `3M ${fmtSignedNum(p.front_3m_bp, 1, " bp")} · 1Y ${fmtSignedNum(p.tenor_1y_bp, 1, " bp")}`,
    transformed: p.rate_source ?? p.status,
    weight: "IMM 3M / 1Y",
    contribution: `Slope ${fmtSignedNum(p.slope_1y_3m_bp, 1, " bp")}`,
    asOf
  }))
  const eur = active.find((p) => p.pair === "EURUSD") ?? active[0]
  const headline = eur
    ? `${eur.pair} 3M ${fmtSignedNum(eur.front_3m_bp, 1, " bp")} · 1Y ${fmtSignedNum(eur.tenor_1y_bp, 1, " bp")}`
    : `${pairs.length} FX pairs awaiting strips`
  const exportSeriesIds = [
    "FRED:SOFR",
    "ECB:ESTR",
    "GLOBAL:SONIA",
    "MOF_BOJ:BOJ_CALL_RATE"
  ]
  return {
    id: "i095-multi-fx-xccy",
    title: "Multi-FX Cross-Currency Basis Term Structure (3M vs 1Y)",
    subtitle: "CME IMM FX futures implied CIP basis against SOFR (SR3) & foreign OIS/2Y curves",
    headlineValue: headline,
    asOf,
    formula,
    params: [
      { label: "Pairs", value: pairs.map((p) => p.pair).join(", ") || "EURUSD, USDJPY, GBPUSD, AUDUSD" },
      { label: "Active Pairs", value: `${active.length}/${pairs.length}` },
      { label: "Tenors", value: "Front 3M vs 1Y" }
    ],
    steps,
    notes: [
      "Deeply negative CIP basis signals offshore USD funding scarcity / heavy foreign hedging demand.",
      "Slope (1Y − 3M) separates transient quarter-end turn squeezes from structural multi-quarter USD stress."
    ],
    ledgerKind: "xccy",
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "Multi-FX XCCY Basis Term Structure",
      formula,
      ledgerKind: "xccy",
      seriesIds: exportSeriesIds
    })
  }
}

export function buildDeribitSurfaceReceipt(input: {
  readonly asOf: string
  readonly rows: readonly I095DeribitSurfaceRow[]
}): CalculationReceiptData {
  const active = input.rows.filter(
    (r) =>
      (typeof r.dvol_close === "number" && Number.isFinite(r.dvol_close)) ||
      (typeof r.atm_iv_30d === "number" && Number.isFinite(r.atm_iv_30d))
  )
  const formula =
    "RR25(T) = IV_25dCall(T) - IV_25dPut(T); TermSlope_30_7 = ATM_IV_30d - ATM_IV_7d; VRP_30d = ATM_IV_30d - RV_30d"
  const steps: CalculationReceiptStep[] = input.rows.map((r) => ({
    label: `${r.currency} Options Surface (${r.status ?? "DERIBIT"})`,
    rawValue: `DVOL ${fmtNum(r.dvol_close, 1)} · ATM 7D/30D/90D ${fmtNum(r.atm_iv_7d, 1)}/${fmtNum(r.atm_iv_30d, 1)}/${fmtNum(r.atm_iv_90d, 1)}%`,
    transformed: `RR25(30D) ${fmtSignedNum(r.rr25_30d, 2, "pp")} · Slope30-7 ${fmtSignedNum(r.iv_term_slope_30_7, 2, "pp")}`,
    weight: `P/C OI ${fmtNum(r.put_call_oi_ratio, 2)}`,
    contribution: `VRP30 ${fmtSignedNum(r.vrp_30d, 2, "pp")}`,
    asOf: r.ts ?? input.asOf
  }))
  const lead = active[0]
  const headline = lead
    ? `${lead.currency} DVOL ${fmtNum(lead.dvol_close, 1)} · RR25 ${fmtSignedNum(lead.rr25_30d, 2, "pp")}`
    : `${input.rows.length} surfaces awaiting Deribit feed`
  return {
    id: "i095-deribit-surface",
    title: "Deribit BTC & ETH Options Surface (DVOL, 25d Skew, VRP)",
    subtitle: "Black-76 constant-maturity implied volatility, 25-delta risk reversal & 30D variance risk premium",
    headlineValue: headline,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Currencies", value: input.rows.map((r) => r.currency).join(", ") || "BTC, ETH" },
      { label: "Active", value: `${active.length}/${input.rows.length}` },
      { label: "Model", value: "Black-76 Constant Maturity" }
    ],
    steps,
    notes: [
      "Positive VRP (ATM IV 30D > Realized Vol 30D) indicates option sellers demand risk compensation above realized moves.",
      "Inverted term slope (ATM 7D > ATM 30D) signals near-term event panic or liquidation stress."
    ],
    pythonSnippet: buildPythonVerifyScript({
      title: "Deribit Options Surface & VRP",
      formula,
      seriesIds: ["FRED:VIXCLS", "CBOE:VVIX"]
    })
  }
}
