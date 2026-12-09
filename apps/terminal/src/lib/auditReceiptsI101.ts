import type { CroPortfolioRiskResult } from "@phark/shared"
import {
  buildPythonVerifyScript,
  fmtNum,
  fmtSignedNum,
  type CalculationReceiptData,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

type NumOpt = number | null | undefined
type StrOpt = string | null | undefined

export interface I101GexProductRow {
  readonly symbol: string
  readonly productCode?: StrOpt
  readonly underlyingCode?: StrOpt
  readonly tradeDate?: StrOpt
  readonly status?: StrOpt
  readonly dteWindowUsed?: string | number | null
  readonly isInverseQuoted?: boolean | null
  readonly multiplier?: NumOpt
  readonly spotPrice?: NumOpt
  readonly nativeFuturesPrice?: NumOpt
  readonly zeroGammaFlip?: NumOpt
  readonly flipDistancePct?: NumOpt
  readonly regime?: StrOpt
  readonly callWall?: NumOpt
  readonly callWallOi?: NumOpt
  readonly putWall?: NumOpt
  readonly putWallOi?: NumOpt
  readonly putCallOiRatio?: NumOpt
  readonly netGexUsd1Pct?: NumOpt
  readonly netVannaUsd1Vol?: NumOpt
  readonly netCharmUsd1Day?: NumOpt
  readonly contractsIncluded?: NumOpt
  readonly proxyDisclaimer?: StrOpt
  readonly signFreeLevels?: {
    readonly totalAbsGammaUsd1Pct?: NumOpt
    readonly gammaConcentrationTop3Pct?: NumOpt
  } | null
  readonly dealerSignDiag?: {
    readonly signMethod?: StrOpt
    readonly signConfidence?: StrOpt
    readonly cotTiltMultiplier?: NumOpt
    readonly strikeFlowCoveragePct?: NumOpt
  } | null
}

export interface I101GexReceiptInput {
  readonly asOf: string
  readonly riskFreeRatePct?: NumOpt
  readonly charmSignConvention?: StrOpt
  readonly proxyDisclaimer?: StrOpt
  readonly selectedSymbol?: StrOpt
  readonly products: readonly I101GexProductRow[] | Readonly<Record<string, I101GexProductRow>>
}

interface I101CtaPivots {
  readonly fullShort?: NumOpt
  readonly strongShort?: NumOpt
  readonly halfShort?: NumOpt
  readonly short?: NumOpt
  readonly flat?: NumOpt
  readonly halfLong?: NumOpt
  readonly long?: NumOpt
  readonly fullLong?: NumOpt
  readonly strongLong?: NumOpt
}

interface I101CtaBlock {
  readonly status?: StrOpt
  readonly compositeScore?: NumOpt
  readonly trendState?: StrOpt
  readonly state?: StrOpt
  readonly annVolPct?: NumOpt
  readonly ewmaAnnVolPct?: NumOpt
  readonly nextDayPivots?: I101CtaPivots | null
  readonly pivots?: (I101CtaPivots & Readonly<Record<string, NumOpt>>) | null
}

interface I101VolControlBlock {
  readonly status?: StrOpt
  readonly rv10Pct?: NumOpt
  readonly rv20Pct?: NumOpt
  readonly rv60Pct?: NumOpt
  readonly rvMaxPct?: NumOpt
  readonly activeRvPct?: NumOpt
  readonly leverage?: NumOpt
  readonly maxLeverage?: NumOpt
  readonly targetVolPct?: NumOpt
  readonly triggerMove1dPct?: NumOpt
  readonly deleverTrigger1dAbsPct?: NumOpt
  readonly deltaLeverage2Sigma?: NumOpt
  readonly deltaLeverage3Sigma?: NumOpt
}

export interface I101CtaVolControlRow extends I101CtaBlock, I101VolControlBlock {
  readonly symbol?: StrOpt
  readonly asOf?: StrOpt
  readonly cta?: I101CtaBlock | null
  readonly volControl?: I101VolControlBlock | null
}

export interface I101CtaVolControlReceiptInput {
  readonly asOf: string
  readonly selectedSymbol?: StrOpt
  readonly targetVolPct?: NumOpt
  readonly maxLeverage?: NumOpt
  readonly rows: readonly I101CtaVolControlRow[] | Readonly<Record<string, I101CtaVolControlRow>>
}

export interface I101CroReceiptInput {
  readonly asOf?: StrOpt
  readonly equitySource?: StrOpt
  readonly sourceMode?: StrOpt
  readonly openTradeCount?: NumOpt
  readonly portfolio: CroPortfolioRiskResult
}

export interface I101FairValueModelRow {
  readonly anchor: string
  readonly alias?: StrOpt
  readonly status?: StrOpt
  readonly asOf?: StrOpt
  readonly actual?: NumOpt
  readonly fairValue?: NumOpt
  readonly mispricingPct?: NumOpt
  readonly mispricingBp?: NumOpt
  readonly fairValueZ?: NumOpt
  readonly valuationState?: StrOpt
  readonly regimeDecoupled?: boolean | null
  readonly activeFactors?: readonly string[] | null
  readonly ecm?: {
    readonly gamma?: NumOpt
    readonly tGamma?: NumOpt
    readonly halfLifeDays?: NumOpt
    readonly r2Oos?: NumOpt
    readonly sampleN?: NumOpt
    readonly regimeDecoupled?: boolean | null
  } | null
}

export interface I101MacroFairValueReceiptInput {
  readonly asOf: string
  readonly selectedAnchor?: StrOpt
  readonly irp10y?: NumOpt
  readonly tipsLiq10yBp?: NumOpt
  readonly models: readonly I101FairValueModelRow[] | Readonly<Record<string, I101FairValueModelRow>>
}

export interface I101CbBankRow {
  readonly bank: string
  readonly currency?: StrOpt
  readonly asOf?: StrOpt
  readonly currentRate?: NumOpt
  readonly method?: StrOpt
  readonly nextMeetingDate?: StrOpt
  readonly nextMeetingImpliedBp?: NumOpt
  readonly pricedBp12m?: NumOpt
  readonly terminalRate?: NumOpt
  readonly terminalDate?: StrOpt
  readonly policyDivergenceVsFedBp?: NumOpt
  readonly methodologyCaveat?: StrOpt
  readonly marketMinusDotPlotBp?: NumOpt
  readonly gcRepoBasisBp?: NumOpt
  readonly gcRepoSpecialnessFlag?: boolean | null
  readonly corraTargetBasisBp?: NumOpt
}

export interface I101G7CbMatrixReceiptInput {
  readonly asOf: string
  readonly banks: readonly I101CbBankRow[] | Readonly<Record<string, I101CbBankRow>>
}

export interface I101ChinaCreditLatest {
  readonly ts?: StrOpt
  readonly value?: NumOpt
  readonly exactImpulsePctGdp?: NumOpt
  readonly ratioProxyPp?: NumOpt
  readonly creditFlow4qPctGdp?: NumOpt
  readonly creditToGdpPct?: NumOpt
  readonly creditStockXdc?: NumOpt
  readonly impliedGdp4qXdc?: NumOpt
  readonly method?: StrOpt
}

export interface I101ChinaCreditHistoryRow {
  readonly ts: string
  readonly value?: NumOpt
  readonly exactImpulsePctGdp?: NumOpt
  readonly ratioProxyPp?: NumOpt
}

export interface I101ChinaCreditImpulseReceiptInput {
  readonly asOf: string
  readonly unit?: StrOpt
  readonly method?: StrOpt
  readonly latest?: I101ChinaCreditLatest | null
  readonly history?: readonly I101ChinaCreditHistoryRow[] | null
}

function fmtUsdCompact(v: NumOpt, signed = true): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—"
  const abs = Math.abs(v)
  const sign = signed ? (v > 0 ? "+" : v < 0 ? "-" : "") : v < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`
  return `${sign}$${abs.toFixed(0)}`
}

function fmtPriceAdaptive(v: NumOpt): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—"
  const mag = Math.abs(v)
  return mag < 10 ? v.toFixed(4) : mag < 500 ? v.toFixed(2) : v.toFixed(1)
}

function toList<T>(items: readonly T[] | Readonly<Record<string, T>>): T[] {
  return Array.isArray(items) ? [...items] : Object.values(items)
}

function prioritizeByKey<T>(list: readonly T[], keyFn: (item: T) => string, selected: StrOpt): T[] {
  if (!selected) return [...list]
  const target = selected.trim().toUpperCase()
  return [...list].sort((a, b) =>
    (keyFn(a).trim().toUpperCase() === target ? 0 : 1) - (keyFn(b).trim().toUpperCase() === target ? 0 : 1)
  )
}

export function buildGexReceipt(input: I101GexReceiptInput): CalculationReceiptData {
  const rows = prioritizeByKey(toList(input.products), (r) => r.symbol, input.selectedSymbol)
  const active = rows.filter((r) => typeof r.netGexUsd1Pct === "number" && Number.isFinite(r.netGexUsd1Pct))
  const formula =
    "GEX_i(F) = s_i * Gamma_B76(F,K_i,T_i,r,sigma_i) * OI_i * M * F^2 * 0.01; Vanna = -e^{-rT}*phi(d1)*d2/sigma; Charm = dDelta/dt per calendar day (no 2rT drift); Zero-Gamma Flip via bisection NetGEX(F_flip) = 0 on [0.75*F0, 1.25*F0]"
  const steps: CalculationReceiptStep[] = rows.map((r) => {
    const confTag = r.dealerSignDiag?.signConfidence ? ` · ${r.dealerSignDiag.signConfidence}` : ""
    const absTag =
      typeof r.signFreeLevels?.totalAbsGammaUsd1Pct === "number" && Number.isFinite(r.signFreeLevels.totalAbsGammaUsd1Pct)
        ? ` · |Γ| ${fmtUsdCompact(r.signFreeLevels.totalAbsGammaUsd1Pct, false)}`
        : ""
    return {
      label: `${r.symbol}${r.productCode ? `/${r.productCode}` : ""} (${r.regime ?? r.status ?? "CME"}${r.isInverseQuoted ? " · INV 1/K" : ""}${confTag})`,
      seriesId: `PRICE:${r.symbol.trim().toUpperCase()}`,
      rawValue: `Spot ${fmtPriceAdaptive(r.spotPrice)} · Flip ${fmtPriceAdaptive(r.zeroGammaFlip)} (${fmtSignedNum(r.flipDistancePct, 2, "%")})`,
      transformed: `CW ${fmtPriceAdaptive(r.callWall)} / PW ${fmtPriceAdaptive(r.putWall)} · PCR ${fmtNum(r.putCallOiRatio, 2)}${absTag}`,
      weight: `Vanna ${fmtUsdCompact(r.netVannaUsd1Vol)} · Charm ${fmtUsdCompact(r.netCharmUsd1Day)}`,
      contribution: `NetGEX ${fmtUsdCompact(r.netGexUsd1Pct)}/1%`,
      asOf: r.tradeDate ?? input.asOf
    }
  })
  const lead = active[0]
  const inverseSyms = rows.filter((r) => r.isInverseQuoted).map((r) => r.symbol)
  const exportSeriesIds = Array.from(
    new Set([...rows.slice(0, 6).map((r) => `PRICE:${r.symbol.trim().toUpperCase()}`), "FRED:DGS3MO", "CME:IVATM_OG"])
  )
  const caveat =
    input.proxyDisclaimer ??
    "Unsigned CME open-interest dealer proxy (+1 Call / -1 Put assumption); NOT customer-tagged OPRA/ISEE dealer inventory. Especially noisy in commodities and FX where producers hedge upside or carry books skew flows."
  return {
    id: "i101-dealer-gex-black76",
    title: "Black-76 Dealer GEX, Vanna, Charm & Zero-Gamma Flip",
    subtitle: "CME futures-options Greek surface across equities, metals, energy, rates, crypto & 6 FX pairs with bisection Zero-Gamma Flip",
    headlineValue: lead
      ? `${lead.symbol} ${lead.regime ?? "GEX"} · Flip ${fmtPriceAdaptive(lead.zeroGammaFlip)} · ${fmtUsdCompact(lead.netGexUsd1Pct)}/1%`
      : `${rows.length} CME option surfaces awaiting GEX solve`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Products", value: `${active.length}/${rows.length} active` },
      { label: "Risk-Free Rate", value: fmtNum(input.riskFreeRatePct, 2, "%") },
      { label: "Charm Sign", value: input.charmSignConvention ?? "dDelta_dt_per_calendar_day" },
      { label: "Flip Solver", value: "400-pt grid + bisection (tol 1e-8 * F0)" },
      { label: "3-Layer Sign Model", value: lead?.dealerSignDiag?.signMethod ? `${lead.dealerSignDiag.signMethod} (${lead.dealerSignDiag.signConfidence ?? "PROXY"})` : "Deribit Taker Flow + CFTC COT Tilt + CME ΔOI×ΔIV_adj" }
    ],
    steps,
    notes: [
      `3-LAYER DEALER SIGN MODEL & UNSIGNED-OI CAVEAT: Layer 1 uses Deribit taker flow (BTC/ETH FLOW_INFERRED), Layer 2 applies CFTC COT Combined-minus-Futures dealer/swap option delta tilt, Layer 3 blends CME rolling ΔOI×ΔIV_adj strike demand pressure; sign-free |Γ|·OI structural levels remain 100% factual without dealer-sign assumptions. ${caveat}`,
      `INVERSE-QUOTED FX NOTE (6J->USDJPY, 6C->USDCAD, 6S->USDCHF${inverseSyms.length > 0 ? `; active: ${inverseSyms.join(", ")}` : ""}): Black-76 Gamma, Vanna, Charm, and Zero-Gamma Flip are computed in native CME futures space and mapped to spot via 1/K with Call/Put wall labels inverted.`,
      "Black-76 futures-option Charm has zero 2rT drift term and is reported in dDelta/dt per calendar day.",
      "Verify series inputs via /api/quant/v1/export (Bearer ARKWATCH_API_TOKEN) or inspect the full live 21-point gamma profile on GET /api/watch/gex-cta with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "Black-76 Dealer GEX & Zero-Gamma Flip", formula, seriesIds: exportSeriesIds })
  }
}

export function buildCtaVolControlReceipt(input: I101CtaVolControlReceiptInput): CalculationReceiptData {
  const entries = Array.isArray(input.rows)
    ? input.rows.map((row, idx) => ({ sym: row.symbol ?? `ASSET_${idx + 1}`, row }))
    : Object.entries(input.rows).map(([sym, row]) => ({ sym: row.symbol ?? sym, row }))
  const ordered = prioritizeByKey(entries, (e) => e.sym, input.selectedSymbol)
  const formula =
    "s_{h,t} = clip(ln(P_t/P_{t-h}) / (sigma_{d,t}*sqrt(h)), -2, +2) for h in {20,50,100,200}; S_t = 0.25*sum(s_{h,t}); Bisection Pivot f(P*(tau)) = tau; VolCtrl L_t = min(L_max, sigma_target / max(RV10,RV20,RV60)); |r*_{t+1}| = sqrt(max(0, (10/A)*sigma_trig^2 - sum_{i=0..8} r_{t-i}^2))"
  const steps: CalculationReceiptStep[] = ordered.map(({ sym, row }) => {
    const c = row.cta ?? row
    const v = row.volControl ?? row
    const piv = c.pivots ?? c.nextDayPivots ?? null
    const flatPx = piv?.flat ?? c.nextDayPivots?.flat ?? c.pivots?.["0"] ?? null
    const longPx = piv?.halfLong ?? piv?.long ?? c.nextDayPivots?.long ?? c.pivots?.["1"] ?? null
    const shortPx = piv?.halfShort ?? piv?.short ?? c.nextDayPivots?.short ?? c.pivots?.["-1"] ?? null
    const rvMax = v.rvMaxPct ?? v.activeRvPct ?? v.rv20Pct ?? null
    const trig1d = v.triggerMove1dPct ?? v.deleverTrigger1dAbsPct ?? null
    return {
      label: `${sym} (${c.trendState ?? c.state ?? c.status ?? "—"})`,
      seriesId: `PRICE:${sym.trim().toUpperCase()}`,
      rawValue: `S_t ${fmtSignedNum(c.compositeScore, 2)} · Flat ${fmtPriceAdaptive(flatPx)} (L ${fmtPriceAdaptive(longPx)} / S ${fmtPriceAdaptive(shortPx)})`,
      transformed: `RV max ${fmtNum(rvMax, 1, "%")} (10/20/60: ${fmtNum(v.rv10Pct, 1)}/${fmtNum(v.rv20Pct, 1)}/${fmtNum(v.rv60Pct, 1)}%)`,
      weight: `Lev ${fmtNum(v.leverage, 2, "x")} / ${fmtNum(v.maxLeverage ?? input.maxLeverage, 1, "x")}`,
      contribution: `|r*| ${fmtNum(trig1d, 2, "%")} · ΔL2σ ${fmtSignedNum(v.deltaLeverage2Sigma, 2, "x")}`,
      asOf: row.asOf ?? input.asOf
    }
  })
  const active = ordered.filter(({ row }) => {
    const sc = (row.cta ?? row).compositeScore
    return typeof sc === "number" && Number.isFinite(sc)
  })
  const lead = active[0]
  const leadVc = lead ? (lead.row.volControl ?? lead.row) : null
  const leadTrig = leadVc ? (leadVc.triggerMove1dPct ?? leadVc.deleverTrigger1dAbsPct) : null
  const exportSeriesIds = Array.from(
    new Set(ordered.length > 0 ? ordered.slice(0, 8).map((e) => `PRICE:${e.sym.trim().toUpperCase()}`) : ["PRICE:ES1", "PRICE:XAUUSD", "PRICE:DXY", "PRICE:BTCUSD"])
  )
  return {
    id: "i101-cta-vol-control-pivots",
    title: "Systematic CTA Trend Pivots & Vol-Control Deleveraging",
    subtitle: "4-horizon (20/50/100/200D) EWMA-60D vol-scaled TSMOM with monotonic bisection next-day pivots and closed-form 1D Vol-Control trigger",
    headlineValue: lead
      ? `${lead.sym} CTA ${fmtSignedNum((lead.row.cta ?? lead.row).compositeScore, 2)} · VolCtrl |r*| ${fmtNum(leadTrig, 2, "%")}`
      : `${ordered.length} assets awaiting CTA & Vol-Control solve`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Assets", value: `${active.length}/${ordered.length} active` },
      { label: "CTA Horizons", value: "20D / 50D / 100D / 200D (EWMA-60D vol)" },
      { label: "Pivot Solver", value: "75-iter bisection for tau in {-2,-1,0,+1,+2}" },
      { label: "Vol-Control Target", value: fmtNum(input.targetVolPct ?? 10, 1, "%") },
      { label: "Annualization", value: "sqrt(252) TradFi / sqrt(365) Crypto" }
    ],
    steps,
    notes: [
      "Follows Moskowitz, Ooi & Pedersen (2012) and Baltas & Kosowski (2013/2020): each horizon log-return is normalized by 60D EWMA daily volatility times sqrt(h) and clipped to [-2, +2].",
      "Holding EOD sigma_{d,t} fixed makes next-day composite S_{t+1}(P) strictly monotonic in log-price, allowing exact bisection solutions for next-day CTA flip levels P*(tau).",
      "Vol-Control leverage uses conservative max(RV10, RV20, RV60) (Moreira & Muir 2017; L_max 1.5x TradFi / 1.0x Crypto) so exposure cuts fast on shocks and re-levers slowly; |r*_{t+1}| solves the exact 1-day return triggering deleveraging.",
      "Verify underlying price histories via /api/quant/v1/export (Bearer ARKWATCH_API_TOKEN) or inspect live CTA pivots & Vol-Control tables on GET /api/watch/gex-cta with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "CTA 4-Horizon Pivots & Vol-Control Deleveraging", formula, seriesIds: exportSeriesIds })
  }
}

export function buildCroMeucciPcaReceipt(input: I101CroReceiptInput): CalculationReceiptData {
  const p = input.portfolio
  const pca = p.pca
  const asOf = input.asOf ?? new Date().toISOString().slice(0, 10)
  const formula =
    "R = D^{-1} Sigma D^{-1} = E Lambda E'; w_vol = D w (w_i = SignedNotional_i / Equity); v_k = (E' w_vol)_k^2 * lambda_k; p_k = v_k / sum(v); N_eff = exp(-sum(p_k ln p_k)); N_eff_HHI = 1 / sum(p_k^2); EventVaR_72h = sqrt(s' R s)"
  const steps: CalculationReceiptStep[] = [
    {
      label: "Equity-Relative Book Exposure & Heat",
      rawValue: `Equity ${fmtUsdCompact(p.accountEquityUsd, false)} · Gross ${fmtNum(p.grossLeverageRatio, 2, "x")} · Net ${fmtSignedNum(p.netLeverageRatio, 2, "x")}`,
      transformed: `Book Heat ${fmtNum(p.totalBookHeatPct, 2, "%")} (${fmtUsdCompact(p.totalBookHeatUsd, false)})`,
      weight: `${p.positionCount} pos · ${p.observationDays}D`,
      contribution: `Port AnnVol ${fmtNum(pca.portfolioAnnualizedVolPct, 1, "%")}`,
      asOf
    },
    {
      label: "Meucci (2009) Effective Independent Bets (N_eff)",
      rawValue: `Shannon ${fmtNum(pca.nEffShannon, 2)} · HHI ${fmtNum(pca.nEffHhi, 2)}`,
      transformed: `Floor ${fmtNum(pca.nEffThreshold, 2)} · PC1 ${fmtNum(pca.pc1RiskSharePct, 1, "%")}`,
      weight: pca.shrinkageApplied ? `LW α=${fmtNum(pca.shrinkageAlpha, 2)}` : "Sample Cov",
      contribution: pca.concentrationAlert ? "CONCENTRATION ALERT" : "DIVERSIFIED",
      asOf
    },
    ...pca.factors.slice(0, 4).map((fac) => ({
      label: `[PCA] ${fac.label}`,
      rawValue: `λ = ${fmtNum(fac.eigenvalue, 3)} (${fmtNum(fac.eigenvalueSharePct, 1, "%")} eig)`,
      transformed: `w_tilde = ${fmtSignedNum(fac.volWeightedExposure, 4)}`,
      weight: `p_k = ${fmtNum(fac.portfolioRiskSharePct, 1, "%")}`,
      contribution: `${fmtNum(fac.portfolioRiskSharePct, 1, "%")} risk share`,
      asOf
    })),
    {
      label: "5D Swing VaR / CVaR (ES 95% & 99%)",
      rawValue: `Param VaR95 ${fmtNum(p.var5d.parametricVar95Pct, 2, "%")} (${fmtUsdCompact(p.var5d.parametricVar95Usd, false)}) · Hist ${fmtNum(p.var5d.historicalVar95Pct, 2, "%")}`,
      transformed: `ES95 ${fmtNum(p.var5d.parametricEs95Pct, 2, "%")} · ES99 ${fmtNum(p.var5d.parametricEs99Pct, 2, "%")}`,
      weight: p.var5d.historicalMethod,
      contribution: `5D CVaR95 ${fmtUsdCompact(p.var5d.parametricEs95Usd, false)}`,
      asOf
    },
    {
      label: "20D Swing VaR / CVaR (ES 95% & 99%)",
      rawValue: `Param VaR95 ${fmtNum(p.var20d.parametricVar95Pct, 2, "%")} (${fmtUsdCompact(p.var20d.parametricVar95Usd, false)}) · Hist ${fmtNum(p.var20d.historicalVar95Pct, 2, "%")}`,
      transformed: `ES95 ${fmtNum(p.var20d.parametricEs95Pct, 2, "%")} · ES99 ${fmtNum(p.var20d.parametricEs99Pct, 2, "%")}`,
      weight: p.var20d.historicalMethod,
      contribution: `20D CVaR95 ${fmtUsdCompact(p.var20d.parametricEs95Usd, false)}`,
      asOf
    },
    {
      label: `72h Portfolio Event-VaR (${p.eventVar.eventCount} upcoming events)`,
      rawValue: `Corr-Adj ${fmtNum(p.eventVar.totalEventVarPct, 2, "%")} (${fmtUsdCompact(p.eventVar.totalEventVarUsd, false)})`,
      transformed: `Worst-Case ${fmtNum(p.eventVar.worstCaseEventVarPct, 2, "%")} (${fmtUsdCompact(p.eventVar.worstCaseEventVarUsd, false)})`,
      weight: `${p.eventVar.windowHours}h window`,
      contribution: `EventVaR ${fmtNum(p.eventVar.totalEventVarPct, 2, "%")}`,
      asOf
    },
    ...p.positions.slice(0, 8).map((pos) => ({
      label: `[Component VaR] ${pos.symbol} (${pos.direction})`,
      seriesId: `PRICE:${pos.symbol.trim().toUpperCase()}`,
      rawValue: `w = ${fmtSignedNum(pos.equityWeight, 3)} · Vol ${fmtNum(pos.standaloneVolAnnPct, 1, "%")}`,
      transformed: `5D ${fmtNum(pos.componentVar95_5dPct, 2, "%")} · 20D ${fmtNum(pos.componentVar95_20dPct, 2, "%")}`,
      weight: `${fmtNum(pos.componentVarPct, 1, "%")} share`,
      contribution: `20D ${fmtUsdCompact(pos.componentVar95_20dUsd, false)}`,
      asOf
    }))
  ]
  const exportSeriesIds = Array.from(
    new Set([...p.positions.slice(0, 6).map((pos) => `PRICE:${pos.symbol.trim().toUpperCase()}`), "PRICE:ES1", "PRICE:DXY", "FRED:DGS10"])
  )
  return {
    id: "i101-cro-meucci-pca",
    title: "CRO Portfolio Risk & Meucci (2009) Correlation PCA",
    subtitle: "Equity-relative Ledoit-Wolf covariance, Correlation PCA N_eff (Shannon & HHI), 5D/20D Euler Component CVaR & 72h Event-VaR",
    headlineValue: `N_eff ${fmtNum(pca.nEffShannon, 2)} (HHI ${fmtNum(pca.nEffHhi, 2)}) · 20D CVaR95 ${fmtNum(p.var20d.parametricEs95Pct, 2, "%")}`,
    asOf,
    formula,
    params: [
      { label: "Equity Source", value: input.equitySource ?? "account_equity" },
      { label: "Window", value: `${p.observationDays}/${pca.windowTargetDays}D` },
      { label: "Ledoit-Wolf", value: pca.shrinkageApplied ? `Applied (α=${fmtNum(pca.shrinkageAlpha, 3)})` : "Not Needed" },
      { label: "Cond Number", value: fmtNum(pca.conditionNumber, 1) },
      { label: "Concentration", value: pca.concentrationAlert ? "ALERT" : "OK" }
    ],
    steps,
    notes: [
      "Weights are strictly equity-relative (w_i = signedNotional_i / accountEquityUsd) and never normalized to 100%, preserving true gross/net leverage and book heat.",
      "Correlation PCA R = D^{-1} Sigma D^{-1} with vol-scaled exposure w_vol = Dw preserves exact portfolio variance while preventing high-volatility crypto positions from mechanically hijacking PC1 (Meucci 2009).",
      "Ledoit-Wolf diagonal shrinkage activates automatically when observation window W < 3N or condition number exceeds 1,000; inverse CME FX futures (6J1!, 6C1!, 6S1!) flip sign to canonical spot direction.",
      ...pca.concentrationReasons,
      "Verify return panels via /api/quant/v1/export (Bearer ARKWATCH_API_TOKEN) or run live book/candidate simulations via POST /api/watch/cro/portfolio-risk with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "CRO Meucci (2009) Correlation PCA & Component CVaR", formula, seriesIds: exportSeriesIds })
  }
}

export function buildMacroFairValueReceipt(input: I101MacroFairValueReceiptInput): CalculationReceiptData {
  const rows = prioritizeByKey(toList(input.models), (m) => m.anchor, input.selectedAnchor)
  const active = rows.filter((m) => typeof m.fairValueZ === "number" && Number.isFinite(m.fairValueZ))
  const decoupled = rows.filter((m) => m.regimeDecoupled || m.ecm?.regimeDecoupled)
  const formula =
    "Strict PIT Rolling Ridge (W=504D, min=126D, lambda=15, unpenalized b0, causal [t-W,t-1] z-scale); e_t = y_t - (b0 + z_t' b_{t-1}); Z_FV = e_t / rms_126(e) [uncentered RMS]; ECM Gate: Delta(e_t) = alpha + gamma * e_{t-1} on [t-252,t-1] (decoupled if HL > 60D or t_gamma > -2.87 [MacKinnon 2010 N=1 OOS DF 5% CV] or R2_OOS <= 0.0)"
  const mapAnchorSeriesId = (anchor: string): string => {
    const norm = anchor.trim().toUpperCase()
    if (norm === "DGS10") return "FRED:DGS10"
    if (norm === "US500") return "PRICE:ES1"
    return `PRICE:${norm}`
  }
  const steps: CalculationReceiptStep[] = rows.map((m) => {
    const isDec = Boolean(m.regimeDecoupled || m.ecm?.regimeDecoupled)
    const misp = typeof m.mispricingBp === "number" && Number.isFinite(m.mispricingBp)
      ? fmtSignedNum(m.mispricingBp, 1, " bp")
      : fmtSignedNum(m.mispricingPct, 2, "%")
    return {
      label: `${m.anchor} (${isDec ? "REGIME DECOUPLED" : m.valuationState ?? m.status ?? "OK"})`,
      seriesId: mapAnchorSeriesId(m.anchor),
      rawValue: `Act ${fmtPriceAdaptive(m.actual)} vs FV ${fmtPriceAdaptive(m.fairValue)} (${misp})`,
      transformed: `γ ${fmtSignedNum(m.ecm?.gamma, 4)} · t ${fmtSignedNum(m.ecm?.tGamma, 2)} · HL ${fmtNum(m.ecm?.halfLifeDays, 0, "D")} · R² ${fmtNum(m.ecm?.r2Oos, 2)}`,
      weight: `${m.activeFactors?.length ?? 0} factors`,
      contribution: `Z_FV ${fmtSignedNum(m.fairValueZ, 2)}σ`,
      asOf: m.asOf ?? input.asOf
    }
  })
  if (typeof input.irp10y === "number" || typeof input.tipsLiq10yBp === "number") {
    steps.push({
      label: "10Y Inflation Risk Premium & TIPS Liquidity",
      seriesId: "CLEVE:IRP_10Y_MODEL",
      rawValue: `IRP10Y ${fmtNum(input.irp10y, 2, "%")}`,
      transformed: `TIPS Liq ${fmtSignedNum(input.tipsLiq10yBp, 1, " bp")}`,
      weight: "Cleveland Fed",
      contribution: `IRP ${fmtNum(input.irp10y, 2, "%")}`,
      asOf: input.asOf
    })
  }
  const lead = active[0]
  const anchorCount = rows.length || 16
  const dynamicSeries = rows.slice(0, 16).map((m) => mapAnchorSeriesId(m.anchor))
  const exportSeriesIds = Array.from(
    new Set([
      ...(dynamicSeries.length > 0 ? dynamicSeries : ["PRICE:DXY", "PRICE:EURUSD", "PRICE:USDJPY", "PRICE:XAUUSD", "PRICE:ES1", "FRED:DGS10"]),
      "FRED:DFII10",
      "FRED:T10YIE",
      "CLEVE:IRP_10Y_MODEL"
    ])
  )
  return {
    id: "i101-macro-fair-value-ridge",
    title: "Cross-Asset Macro Fair-Value Residual Z (PIT Ridge + ECM Gate)",
    subtitle: `${anchorCount}-anchor strict point-in-time 504D Rolling Ridge valuation residuals guarded by 252D ECM cointegration & decoupling tests`,
    headlineValue: lead
      ? `${lead.anchor} Z_FV ${fmtSignedNum(lead.fairValueZ, 2)}σ · ${decoupled.length}/${rows.length} Decoupled`
      : `${rows.length} macro fair-value anchors awaiting solve`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Anchors", value: `${active.length}/${rows.length} active` },
      { label: "Window / Penalty", value: "W = 504D (min 126D) · λ = 15.0" },
      { label: "Residual Z Window", value: "126D strictly OOS" },
      { label: "ECM Gate", value: "HL <= 60D, t_γ <= -2.87 (MacKinnon 2010 N=1 OOS), R²_OOS > 0" },
      { label: "Decoupled", value: String(decoupled.length) }
    ],
    steps,
    notes: [
      "Strict PIT design: predictor means, standard deviations, and Ridge weights beta_{t-1} are fitted exclusively on [t-504, t-1] so e_t is pure out-of-sample with zero look-ahead.",
      "ECM Decoupling Gate: Delta(e_t) = alpha + gamma * e_{t-1} flags REGIME DECOUPLED whenever mean reversion breaks down (half-life > 60D, t_gamma > -2.87 [MacKinnon 2010 N=1 OOS DF 5% CV], or R^2_OOS <= 0.0), preventing false rich/cheap calls during structural breaks such as post-2022 central-bank gold accumulation.",
      "DGS10 ANTI-TAUTOLOGY GUARD: the DGS10 fair-value model strictly forbids pairing FRED:DFII10 and FRED:T10YIE jointly, eliminating circular Fisher-identity tautology (DGS10 ≈ DFII10 + T10YIE).",
      "Verify predictor series via /api/quant/v1/export (Bearer ARKWATCH_API_TOKEN) or inspect full 90D residual histories and factor contributions on GET /api/watch/fair-value with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "Strict PIT Rolling Ridge Macro Fair-Value & ECM Gate", formula, seriesIds: exportSeriesIds })
  }
}

export function buildG7CbMatrixReceipt(input: I101G7CbMatrixReceiptInput): CalculationReceiptData {
  const rows = toList(input.banks)
  const active = rows.filter((b) => typeof b.pricedBp12m === "number" && Number.isFinite(b.pricedBp12m))
  const formula =
    "-ln DF(T_k) = sum_j (n_{k,j}/B) * f_j; PolicyDivVsFed_bp = Priced12M_CB - Priced12M_Fed; BoE continuous log-DF SVD bootstrap; BoJ JSDA TRR ACT/365 + GC-repo basis; RBA F17 cont zero; BoC Valet CORRA/2Y GoC; SNB SARON forward H2..H5 (ex H6..H8); RBNZ OCR/BKBM 3M + NZGB/Swap short-end"
  const steps: CalculationReceiptStep[] = rows.map((b) => {
    const extra: string[] = []
    if (typeof b.marketMinusDotPlotBp === "number" && Number.isFinite(b.marketMinusDotPlotBp)) {
      extra.push(`Mkt-Dot ${fmtSignedNum(b.marketMinusDotPlotBp, 0, " bp")}`)
    }
    if (typeof b.gcRepoBasisBp === "number" && Number.isFinite(b.gcRepoBasisBp)) {
      extra.push(`GC ${fmtSignedNum(b.gcRepoBasisBp, 1, " bp")}${b.gcRepoSpecialnessFlag ? " [SPECIAL]" : ""}`)
    }
    if (typeof b.corraTargetBasisBp === "number" && Number.isFinite(b.corraTargetBasisBp)) {
      extra.push(`CORRA ${fmtSignedNum(b.corraTargetBasisBp, 1, " bp")}`)
    }
    if (b.method) extra.push(b.method)
    return {
      label: `${b.bank} (${b.currency ?? "CB"}) · Next ${b.nextMeetingDate ?? "—"}`,
      seriesId: `CBWATCH:${b.bank.trim().toUpperCase()}_PRICED_12M_BP`,
      rawValue: `Cur ${fmtNum(b.currentRate, 2, "%")} · Next ${fmtSignedNum(b.nextMeetingImpliedBp, 1, " bp")}`,
      transformed: `Term ${fmtNum(b.terminalRate, 2, "%")} (${b.terminalDate ?? "—"})`,
      weight: extra.join(" · ") || "Native OIS/MM",
      contribution: `12M ${fmtSignedNum(b.pricedBp12m, 0, " bp")} · DivFed ${fmtSignedNum(b.policyDivergenceVsFedBp, 0, " bp")}`,
      asOf: b.asOf ?? input.asOf
    }
  })
  const fed = active.find((b) => b.bank.toUpperCase() === "FED") ?? active[0]
  const exportSeriesIds = [
    "CBWATCH:FED_PRICED_12M_BP",
    "CBWATCH:ECB_PRICED_12M_BP",
    "CBWATCH:BOE_PRICED_12M_BP",
    "CBWATCH:RBNZ_PRICED_12M_BP",
    "GLOBAL:OIS_1Y_UK",
    "GLOBAL:JSDA_TRR_3M_JP",
    "RBA:FZCY100D",
    "BOC:CORRA",
    "SNB:SAR3M",
    "RBNZ:OCR",
    "RBNZ:BKBM_90D"
  ]
  return {
    id: "i101-g7-cb-pricing-matrix",
    title: "G8 Central Bank Pricing Matrix & Policy Divergence (8 CBs)",
    subtitle: "Unified native money-market short-end bootstrap across Fed, ECB, BoE, BoJ, RBA, BoC, SNB & RBNZ",
    headlineValue: fed
      ? `FED 12M ${fmtSignedNum(fed.pricedBp12m, 0, " bp")} · Term ${fmtNum(fed.terminalRate, 2, "%")} (${active.length}/${rows.length} CBs)`
      : `${rows.length} central banks awaiting short-end curve`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Central Banks", value: `${active.length}/${rows.length} populated` },
      { label: "BoE Convention", value: "Continuous log-DF SVD (avoids +8-12bp annual trap)" },
      { label: "BoJ Convention", value: "JSDA TRR ACT/365 + GC-repo specialness basis" },
      { label: "SNB Convention", value: "Forward SARON H2..H5 (excludes backward H6..H8)" },
      { label: "Fed Benchmark", value: "CME FedWatch vs FOMC SEP Dot Plot" }
    ],
    steps,
    notes: [
      "BoE SONIA OIS: bootstrapped in continuous log-discount-factor space (-ln DF(T_k)) via minimum-norm SVD, avoiding the +8 to +12 bp annual-effective compounding trap.",
      "BoJ: uses JSDA Tokyo GC Repo (TRR) ACT/365 simple discount factors spliced to JGB short tenors and explicitly flags GC-repo specialness distortions vs BoJ uncollateralized call.",
      "RBA & BoC: RBA uses Statistical Tables F1 cash/BAB and F17 continuous zero-coupon AGS yields (with explicit AGS-OIS swap-spread caveat); BoC uses Valet CORRA, policy target, and 2Y GoC.",
      "SNB & RBNZ: SNB uses H0 overnight plus forward SARON quotes H2..H5 (ACT/360), strictly excluding backward-looking compounded indices H6..H8; RBNZ uses Official Cash Rate (OCR), BKBM 30/60/90D bank bills, and NZGB/NZD swap short-end; Fed pairs CME FedWatch against FOMC SEP Dot Plot (Market - Dot Plot bp).",
      "Verify series inputs via /api/quant/v1/export (Bearer ARKWATCH_API_TOKEN) or inspect meeting-by-meeting probabilities on GET /api/watch/macro-expansion with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "G7+AU/CH Central Bank Short-End Pricing Matrix", formula, seriesIds: exportSeriesIds })
  }
}

export function buildChinaCreditImpulseReceipt(input: I101ChinaCreditImpulseReceiptInput): CalculationReceiptData {
  const lat = input.latest ?? null
  const exactVal = lat?.exactImpulsePctGdp ?? lat?.value ?? null
  const method = lat?.method ?? input.method ?? "exact_biggs_mayer_pick_2010"
  const asOf = lat?.ts ?? input.asOf
  const formula =
    "Y_t = 100 * C_XDC,t / R_770,t; Flow_4Q,t = (C_t - C_{t-4}) / Y_t; CI_4Q,t = Flow_4Q,t - Flow_4Q,t-4 = (C_t - C_{t-4})/Y_t - (C_{t-4} - C_{t-8})/Y_{t-4} (% GDP)  [Biggs, Mayer & Pick 2010, DNB WP 248]"
  const steps: CalculationReceiptStep[] = [
    { label: "BIS China Private Credit Stock (XDC)", seriesId: "GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC", rawValue: fmtNum(lat?.creditStockXdc, 1, " XDC"), transformed: "WS_TC Q.CN.P.A.M.XDC.A", weight: "Numerator C_t", contribution: fmtNum(lat?.creditStockXdc, 1), asOf },
    { label: "BIS China Private Credit-to-GDP Ratio (770)", seriesId: "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP", rawValue: fmtNum(lat?.creditToGdpPct, 1, "% GDP"), transformed: "Stock level (NOT impulse)", weight: "Denominator R_t", contribution: fmtNum(lat?.creditToGdpPct, 1, "%"), asOf },
    { label: "Implied 4Q Nominal GDP (Y_t = 100 * C_t / R_t)", rawValue: fmtNum(lat?.impliedGdp4qXdc, 1, " XDC"), transformed: "Exact nominal GDP recovery", weight: "Scale basis", contribution: fmtNum(lat?.impliedGdp4qXdc, 1), asOf },
    { label: "4Q New Credit Flow (% of 4Q GDP)", rawValue: fmtSignedNum(lat?.creditFlow4qPctGdp, 2, "% GDP"), transformed: "(C_t - C_{t-4}) / Y_t", weight: "1st derivative", contribution: fmtSignedNum(lat?.creditFlow4qPctGdp, 2, "% GDP"), asOf },
    { label: "Exact Biggs–Mayer–Pick China Credit Impulse", seriesId: "DIY:CN_CREDIT_IMPULSE_GDP_PCT", rawValue: fmtSignedNum(exactVal, 2, "% GDP"), transformed: `Method: ${method}`, weight: "2nd derivative", contribution: fmtSignedNum(exactVal, 2, "% GDP"), asOf },
    { label: "Ratio 2nd-Difference Proxy Comparison", rawValue: fmtSignedNum(lat?.ratioProxyPp, 2, " pp"), transformed: "Delta_4(R_t) - Delta_4(R_{t-4})", weight: "Fallback check", contribution: fmtSignedNum(lat?.ratioProxyPp, 2, " pp"), asOf }
  ]
  const hist = input.history ?? []
  if (hist.length >= 2) {
    const prev = hist[hist.length - 2]
    const prevVal = prev?.exactImpulsePctGdp ?? prev?.value ?? null
    const qoqDelta = typeof exactVal === "number" && typeof prevVal === "number" ? exactVal - prevVal : null
    steps.push({
      label: `Trailing Quarterly Impulse Shift (vs ${prev?.ts ?? "prior Q"})`,
      rawValue: `Prior ${fmtSignedNum(prevVal, 2, "% GDP")}`,
      transformed: `Latest ${fmtSignedNum(exactVal, 2, "% GDP")}`,
      weight: `${hist.length}Q history`,
      contribution: `ΔQ ${fmtSignedNum(qoqDelta, 2, " pp")}`,
      asOf
    })
  }
  const exportSeriesIds = ["GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC", "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP", "DIY:CN_CREDIT_IMPULSE_GDP_PCT"]
  return {
    id: "i101-china-credit-impulse-bmp",
    title: "Exact Biggs–Mayer–Pick (2010) China Credit Impulse",
    subtitle: "Second derivative of China private non-financial credit flow scaled by recovered 4Q nominal GDP from BIS XDC & 770 ratio",
    headlineValue: `${fmtSignedNum(exactVal, 2, "% GDP")} (${method === "ratio_proxy_fallback" ? "Ratio Fallback" : "Exact BMP-2010"})`,
    asOf,
    formula,
    params: [
      { label: "Method", value: method },
      { label: "Unit", value: input.unit ?? "% GDP" },
      { label: "PIT Lag", value: "+90D BIS publication lag" },
      { label: "BIS Series", value: "WS_TC XDC + 770 Ratio" }
    ],
    steps,
    notes: [
      "Biggs, Mayer & Pick (2010, DNB WP 248) prove aggregate real demand and industrial commodities track the change in new credit flows (2nd derivative of credit stock), not static debt-to-GDP levels.",
      "Recovering Y_t = 100 * C_XDC,t / R_770,t removes the nominal-GDP growth-wedge distortion present in naive ratio second differences; ratio fallback is used only when XDC stock is unavailable.",
      "Subject to a strict +90-day PIT BIS publication lag; historically leads Copper (HG1), AUDUSD, industrial metals, and EM cyclicals by 6 to 9 months.",
      "Verify via /api/quant/v1/export (Bearer ARKWATCH_API_TOKEN) or inspect the full quarterly history on GET /api/watch/macro-expansion with an authenticated browser cookie session."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "Exact Biggs-Mayer-Pick (2010) China Credit Impulse", formula, seriesIds: exportSeriesIds })
  }
}
