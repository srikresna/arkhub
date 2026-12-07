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
    "F_pcp = K + e^{rT}(C - P); RNSK = (e^{rT} * W - 3 * mu * e^{rT} * V + 2 * mu^3) / (e^{rT} * V - mu^2)^{3/2}; Skew25d = IV(25d Call) - IV(25d Put)"
  const steps: CalculationReceiptStep[] = input.rows.map((r) => ({
    label: `${r.symbol} (${r.curve_regime ?? r.status ?? "CME"})`,
    rawValue: `ATM IV ${fmtNum(r.iv_atm, 1, "%")} · Skew25d ${fmtSignedNum(r.skew_25d, 2, "pp")}`,
    transformed: r.curve_regime ?? r.status ?? "—",
    weight: "2d-wing · F_pcp",
    contribution: `RNSK ${fmtSignedNum(r.rnsk, 3)}`,
    asOf: r.ts ?? input.asOf
  }))
  const lead = active[0]
  const headline = lead
    ? `${lead.symbol} RNSK ${fmtSignedNum(lead.rnsk, 3)} (${active.length}/${input.rows.length} active)`
    : `${input.rows.length} contracts awaiting surface`
  const exportSeriesIds =
    input.rows.length > 0
      ? Array.from(new Set(input.rows.map((r) => `CME:RNSK_${r.symbol.trim().toUpperCase()}`)))
      : ["CME:RNSK_OG", "CME:RNSK_SO", "CME:RNSK_HXE"]
  const pythonSnippet = buildPythonVerifyScript({
    title: "CME Options RNSK & 25d Skew (cme_options_settlements)",
    formula,
    seriesIds: exportSeriesIds
  })
  return {
    id: "i095-cme-options-rnsk",
    title: "CME Options Risk-Neutral Skewness (RNSK) & 25d Skew",
    subtitle: "Bakshi–Kapadia–Madan (2003) model-free skewness with ATM Put-Call Parity forward & product-specific CME expiry DTE",
    headlineValue: headline,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Contracts", value: String(input.rows.length) },
      { label: "Active", value: String(active.length) },
      { label: "Forward Anchor", value: "ATM Put-Call Parity F_pcp = K + e^{rT}(C - P)" },
      { label: "Expiry Schedule", value: "Product-specific CME DTE (OG/SO/HXE, PO, BTC, ES/NQ)" },
      { label: "Wing Filter", value: "2-Delta Truncation" }
    ],
    steps,
    notes: [
      "Underlying forward is anchored to ATM Put-Call Parity F_pcp = K + e^{rT}(C - P) with product-specific CME expiry rules so serial COMEX options align with their active futures contract.",
      "Positive RNSK / positive 25d skew signals upside call tail pricing (squeeze or physical shortage risk).",
      "Negative RNSK / negative 25d skew signals downside put crash-protection demand.",
      "Verify programmatically with a Quant API Bearer token (scopes: quant:read, quant:export) via /api/quant/v1/export, or inspect deepBundles.i095_metals_energy on /api/watch/macro with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet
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
    "AnnBasis = (F1 / F2 - 1) * (365 / dt); BasisMom_w = (Prod(1 + r_front, w) - Prod(1 + r_back, w)) * 100 pp  [Boons & Prado 2019 JF, w in {20, 60}]"
  const steps: CalculationReceiptStep[] = input.rows.map((r) => {
    const dp = r.symbol === "HG" ? 4 : 2
    return {
      label: `${r.symbol} (${r.regime ?? r.status ?? "STRIP"})`,
      rawValue: `F1 ${fmtNum(r.front_price, dp)} / F2 ${fmtNum(r.next_price, dp)}`,
      transformed: `Basis ${fmtSignedNum(r.ann_basis_pct, 2, "%")} · Slope ${fmtSignedNum(r.slope_pct, 2, "%")}`,
      weight: "20D / 60D · OI≥500",
      contribution: `BM20 ${fmtSignedNum(r.basis_mom_20d, 2, "pp")} · BM60 ${fmtSignedNum(r.basis_mom_60d, 2, "pp")}`,
      asOf: r.ts ?? input.asOf
    }
  })
  const lead = active[0]
  const headline = lead
    ? `${lead.symbol} ${fmtSignedNum(lead.ann_basis_pct, 2, "%")} (${lead.regime ?? "ACTIVE"})`
    : `${input.rows.length} metals awaiting strip`
  const exportSeriesIds =
    input.rows.length > 0
      ? Array.from(new Set(input.rows.map((r) => `CME:BM20_${r.symbol.trim().toUpperCase()}`)))
      : ["CME:BM20_GC", "CME:BM20_SI", "CME:BM20_HG"]
  const pythonSnippet = buildPythonVerifyScript({
    title: "Metals Futures Basis-Momentum (cme_settlements)",
    formula,
    seriesIds: exportSeriesIds
  })
  return {
    id: "i095-metals-basis-momentum",
    title: "Metals Futures Basis & Basis-Momentum (20D / 60D)",
    subtitle: "Liquid CME front-vs-back carry curve and Boons & Prado (2019 JF) compound-return basis-momentum across HG, SI, GC, PL",
    headlineValue: headline,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Metals", value: input.rows.map((r) => r.symbol).join(", ") || "—" },
      { label: "Active", value: `${active.length}/${input.rows.length}` },
      { label: "Liquidity Filter", value: "OI >= 500, vol >= 50, dte >= 10 (cme_settlements)" },
      { label: "Lookbacks", value: "20D / 60D Compound Return Diff" }
    ],
    steps,
    notes: [
      "Follows Boons & Prado (2019, Journal of Finance): BasisMom_w compounds daily front vs back contract returns over trailing 20D/60D windows on liquid contracts (OI >= 500, vol >= 50, dte >= 10), excluding post-FND illiquid delivery months.",
      "Positive annualized basis (F1 > F2) reflects backwardation / physical tightness; negative reflects contango.",
      "EIA weekly energy inventory series (WCESTUS1, Cushing, SPR WCSSTUS1, Gasoline, Distillates) convert MBBL / 1000 to Million Barrels (M bbl) and compare against 5-year same-week seasonal bands (P25–P75 & median) aligned to Wednesday release dates.",
      "Verify programmatically with a Quant API Bearer token (scopes: quant:read, quant:export) via /api/quant/v1/export, or inspect deepBundles.i095_metals_energy on /api/watch/macro with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet
  }
}

const XCCY_RATE_SOURCE_LABELS: Readonly<Record<string, string>> = {
  snb_saron_curve: "SNB SARON Curve",
  rba_aonia_bab_curve: "RBA AONIA/BAB",
  rbnz_bkbm_swap_curve: "RBNZ BKBM/Swap",
  jsda_trr_gc_repo: "JSDA GC Repo",
  boe_sonia_ois: "BoE SONIA OIS",
  cme_ois_strip: "CME OIS Strip",
  policy_2y_interp: "Policy 2Y Interp"
}

function resolveXccyQualityTag(
  quality: string | null | undefined,
  rateSource: string | null | undefined,
  pair: string
): string | null {
  const q = (quality ?? "").trim().toLowerCase()
  const src = (rateSource ?? "").trim().toLowerCase()
  const pairUp = pair.trim().toUpperCase()
  if (q === "ois_exact") return "OIS Exact"
  if (q === "money_market_curve") {
    if (src.includes("rbnz") || src.includes("bkbm") || pairUp.includes("NZD")) return "BKBM / Swap Curve"
    if (src.includes("rba") || src.includes("aonia") || src.includes("bab") || pairUp.includes("AUD")) return "OIS / BAB Curve"
    return "OIS / BAB Curve"
  }
  if (q === "secured_repo_curve") {
    if (src.includes("snb") || src.includes("saron") || pairUp.includes("CHF")) return "SNB SARON Curve"
    if (src.includes("jsda") || src.includes("jpy") || pairUp.includes("JPY")) return "JSDA GC Repo"
    return "Secured Repo Curve"
  }
  if (q === "sovereign_proxy") return "Sovereign Proxy"
  return null
}

function humanizeXccyRateSource(raw: string | null | undefined): string | null {
  if (!raw) return null
  const key = raw.trim().toLowerCase()
  return XCCY_RATE_SOURCE_LABELS[key] ?? raw.trim()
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
    "b_CIP = ((((1 + r_US * tau) * F_front / F_far) - 1) / tau - r_FX) * 10000 bp; r_GBP = (exp(z2*t2 - z1*t1) - 1) / tau_fx [BoE SONIA OIS continuous]; r_JPY = (DF(t1)/DF(t2) - 1) / tau_fx [JSDA Tokyo GC Repo]; Slope = b_CIP(1Y) - b_CIP(3M)"
  const steps: CalculationReceiptStep[] = pairs.map((p) => {
    const qualityTag = resolveXccyQualityTag(p.rate_quality, p.rate_source, p.pair)
    const humanSource = humanizeXccyRateSource(p.rate_source ?? p.status)
    const parts = [humanSource, qualityTag].filter(
      (x, idx, arr): x is string => Boolean(x) && arr.indexOf(x) === idx
    )
    const sourceLabel = parts.join(" · ")
    return {
      label: `${p.pair} (${p.state ?? p.status})`,
      rawValue: `3M ${fmtSignedNum(p.front_3m_bp, 1, " bp")} · 1Y ${fmtSignedNum(p.tenor_1y_bp, 1, " bp")}`,
      transformed: sourceLabel,
      weight: "IMM 3M / 1Y",
      contribution: `Slope ${fmtSignedNum(p.slope_1y_3m_bp, 1, " bp")}`,
      asOf
    }
  })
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
    subtitle: "Forward-to-Forward CME IMM FX futures CIP basis against SR3 & foreign OIS/2Y curves",
    headlineValue: headline,
    asOf,
    formula,
    params: [
      { label: "Pairs", value: pairs.map((p) => p.pair).join(", ") || "EURUSD, USDJPY, GBPUSD, AUDUSD" },
      { label: "Active Pairs", value: `${active.length}/${pairs.length}` },
      { label: "Method", value: "Forward-to-Forward IMM CIP (3rd Wednesday)" },
      { label: "Day Count", value: "ACT/360 (USD/EUR) · ACT/365 (GBP/AUD/JPY)" },
      { label: "Tenors", value: "Front 3M vs 1Y" }
    ],
    steps,
    notes: [
      "Forward-to-Forward IMM CIP anchors F_front and F_far to the same CME 14:00 CT settlement timestamp (3rd Wednesday IMM delivery), eliminating NY-close vs CME spot timestamp drift.",
      "GBPUSD uses the Bank of England SONIA OIS continuously compounded spot curve (exp(z2*t2 - z1*t1) - 1)/tau_fx (rate_quality = ois_exact); USDJPY uses JSDA Tokyo GC Repo ACT/365 simple discount-factor forwards spliced to MoF JGB 1Y/2Y (rate_quality = secured_repo_curve); AUDUSD and fallback paths carry rate_quality = sovereign_proxy with wider ±30bp deadband.",
      "IMF IRFCL central bank gold shares are normalized using same-month peer-median MTM pricing so historical-cost reporters (SG HIST_COST) and India's 90% valuation rule (IN RBI_90PCT) are clearly distinguished from pure MTM.",
      "The downloadable CSV ledger (/api/quant/v1/ledger?kind=xccy) exports the EURUSD IMM forward strip ledger; Multi-FX pairs share the same CME SR3 & IMM convention.",
      "Deeply negative CIP basis signals offshore USD funding scarcity / heavy foreign hedging demand; Slope (1Y − 3M) separates transient turn squeezes from structural stress."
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
    "RR25(T) = IV_25dCall(T) - IV_25dPut(T); TermSlope_30_7 = ATM_IV_30d - ATM_IV_7d; TermSlope_90_30 = ATM_IV_90d - ATM_IV_30d; VRP_30d = (DVOL ?? ATM_IV_30d) - RV_30d_cal365  [linear vol pp]"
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
  const currencies =
    input.rows.length > 0
      ? Array.from(new Set(input.rows.map((r) => r.currency.trim().toUpperCase())))
      : ["BTC", "ETH"]
  const exportSeriesIds = currencies.flatMap((c) => [
    `DERIBIT:${c}_DVOL`,
    `DERIBIT:${c}_VRP30`,
    `DERIBIT:${c}_RR25_30D`
  ])
  const pythonSnippet = buildPythonVerifyScript({
    title: "Deribit Options Surface & Linear 30D VRP",
    formula,
    seriesIds: exportSeriesIds
  })
  return {
    id: "i095-deribit-surface",
    title: "Deribit BTC & ETH Options Surface (DVOL, 25d Skew, VRP)",
    subtitle: "Black-76 constant-maturity implied volatility, 25-delta risk reversal & linear 30D Volatility/Variance Risk Premium",
    headlineValue: headline,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Currencies", value: input.rows.map((r) => r.currency).join(", ") || "BTC, ETH" },
      { label: "Active", value: `${active.length}/${input.rows.length}` },
      { label: "VRP Basis", value: "Linear vol pp: (DVOL ?? ATM_IV_30d) - RV_30d_cal365" },
      { label: "Model", value: "Black-76 Constant Maturity" }
    ],
    steps,
    notes: [
      "VRP_30d is computed in linear annualized volatility percentage points: (DVOL ?? ATM_IV_30d) minus 30-day calendar-365 spot log-return realized volatility (priority EODHD > FMP > Yahoo).",
      "Positive VRP indicates option sellers demand risk compensation above realized moves; inverted term slope (ATM 7D > ATM 30D) signals near-term event panic or liquidation stress.",
      "Verify programmatically with a Quant API Bearer token (scopes: quant:read, quant:export) via /api/quant/v1/export, or inspect deepBundles.i095_crypto_inst on /api/watch/macro with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet
  }
}
