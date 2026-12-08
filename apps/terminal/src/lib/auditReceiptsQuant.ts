import type { WhatIfShockSimulationResult } from "@phark/shared"
import type {
  QuantBsadfAssetEntry,
  QuantDivergenceAssetEntry,
  QuantEventBucketSlice,
  QuantEventStudyEntry,
  QuantFxHedgeRebalancing,
  QuantSeasonalityAssetEntry,
  QuantSeasonalityWindowKey,
  QuantWalkforwardAssetEntry,
  QuantWalkforwardRegimeEntry,
  WatchQuantCorrelationResponse,
  WatchQuantLeadLagResponse
} from "@/lib/api"
import {
  buildPythonVerifyScript,
  fmtNum,
  fmtSignedNum,
  type CalculationReceiptData,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

export function buildDivergenceReceipt(
  asset: QuantDivergenceAssetEntry
): CalculationReceiptData {
  const formula = "Divergence = Inst_Score - Retail_Leveraged_Score (range -200..+200)"
  const steps: CalculationReceiptStep[] = []
  for (const [k, rec] of Object.entries(asset.components?.institutional ?? {})) {
    steps.push({
      label: `[Inst] ${k}`,
      rawValue: rec.skewZ !== undefined ? `skewZ=${fmtSignedNum(rec.skewZ, 2)}` : fmtSignedNum(rec.score, 1),
      transformed: rec.excludedStale ? "EXCLUDED (STALE)" : "Active institutional input",
      contribution: fmtSignedNum(rec.score, 1),
      asOf: rec.asOf ?? asset.asOf ?? "—"
    })
  }
  for (const [k, rec] of Object.entries(asset.components?.retail ?? {})) {
    steps.push({
      label: `[Retail/Lev] ${k}`,
      rawValue: rec.ageHours !== undefined && rec.ageHours !== null ? `age=${rec.ageHours.toFixed(1)}h` : fmtSignedNum(rec.score, 1),
      transformed: rec.excludedStale ? "EXCLUDED (STALE >48h)" : "Active retail/leveraged input",
      contribution: fmtSignedNum(rec.score, 1),
      asOf: rec.asOf ?? asset.asOf ?? "—"
    })
  }
  return {
    id: `divergence-${asset.symbol.toLowerCase()}`,
    title: `${asset.symbol} Institutional vs Leveraged/Retail Divergence`,
    subtitle: `${asset.name} · Classification: ${asset.classification}`,
    headlineValue: `Div ${fmtSignedNum(asset.divergenceScore, 1)} (Inst ${fmtSignedNum(asset.instScore, 1)} / Ret ${fmtSignedNum(asset.retailScore, 1)})`,
    asOf: asset.asOf ?? "—",
    formula,
    params: [
      { label: "Classification", value: asset.classification },
      { label: "Retail Source", value: asset.retailSource ?? "COT / Flow" }
    ],
    steps,
    notes: asset.dataNotes && asset.dataNotes.length > 0 ? asset.dataNotes : undefined,
    ledgerKind: "divergence",
    ledgerSymbol: asset.symbol,
    pythonSnippet: buildPythonVerifyScript({
      title: `${asset.symbol} Divergence Ledger`,
      formula,
      ledgerKind: "divergence",
      symbol: asset.symbol
    })
  }
}

export function buildSeasonalityReceipt(
  asset: QuantSeasonalityAssetEntry,
  windowKey: QuantSeasonalityWindowKey
): CalculationReceiptData {
  const slice = asset.windows?.[windowKey]
  const formula =
    "MonthlyReturn(y,m) = (Close_end(y,m) / Close_end(y,m-1) - 1) * 100; WinRate = mean(r > 0); Median = P50(r)"
  const steps: CalculationReceiptStep[] = (slice?.months ?? []).map((m) => ({
    label: `${m.label} (${m.nYears}Y sample)`,
    rawValue: `Win ${fmtNum(m.winRatePct, 0, "%")}`,
    transformed: `Mean ${fmtSignedNum(m.meanPct, 2, "%")}`,
    weight: `IQR ${fmtNum(m.p25Pct, 1)}..${fmtNum(m.p75Pct, 1)}%`,
    contribution: `Med ${fmtSignedNum(m.medianPct, 2, "%")}`,
    asOf: asset.asOf
  }))
  const curMonth = slice?.months?.find((m) => m.month === slice.currentMonth)
  return {
    id: `seasonality-${asset.symbol.toLowerCase()}-${windowKey}`,
    title: `${asset.symbol} Market Seasonality (${windowKey})`,
    subtitle: `Calendar return distribution across ${slice?.nYears ?? 0} years (${slice?.yearRange?.[0] ?? "—"}–${slice?.yearRange?.[1] ?? "—"})`,
    headlineValue: curMonth
      ? `${curMonth.label}: Med ${fmtSignedNum(curMonth.medianPct, 2, "%")} · Win ${fmtNum(curMonth.winRatePct, 0, "%")}`
      : `YTD ${fmtSignedNum(slice?.ytdCurrentPct, 2, "%")}`,
    asOf: asset.asOf,
    formula,
    params: [
      { label: "Window", value: windowKey },
      { label: "Sample Years", value: String(slice?.nYears ?? 0) },
      {
        label: "YTD vs Seasonal Med",
        value: `${fmtSignedNum(slice?.ytdCurrentPct, 2, "%")} vs ${fmtSignedNum(slice?.seasonalYtdMedianPct, 2, "%")}`
      }
    ],
    steps
  }
}

export function buildEventStudyReceipt(input: {
  readonly eventType: string
  readonly bucket: string
  readonly symbol: string
  readonly study: QuantEventStudyEntry
  readonly slice: QuantEventBucketSlice | undefined
}): CalculationReceiptData {
  const assetStats = input.slice?.assets?.[input.symbol]
  const formula = "CAR(t) = (Price(t_0 + t) / Price(t_0 - 1) - 1) * 100; Band = [P25, P75]"
  const steps: CalculationReceiptStep[] = (["D0", "D+1", "D+5"] as const).map((h) => {
    const st = assetStats?.[h]
    return {
      label: `Horizon ${h}`,
      rawValue: `n = ${st?.n ?? 0}`,
      transformed: `Hit ${fmtNum(st?.hitRate, 0, "%")} · IQR ${fmtNum(st?.iqr, 2, "%")}`,
      contribution: `Med ${fmtSignedNum(st?.median, 2, "%")}`,
      asOf: input.study.dateRange?.[1] ?? "—"
    }
  })
  return {
    id: `event-study-${input.eventType}-${input.symbol}`.toLowerCase(),
    title: `${input.eventType} Event-Study CAR (${input.symbol} · ${input.bucket})`,
    subtitle: `Cumulative abnormal return window t-5 -> t+10 · Polarity: ${input.study.polarity ?? "STANDARD"}`,
    headlineValue: `D+5 Med ${fmtSignedNum(assetStats?.["D+5"]?.median, 2, "%")} (n=${input.slice?.nEvents ?? 0})`,
    asOf: input.study.dateRange?.[1] ?? "—",
    formula,
    params: [
      { label: "Event Type", value: input.eventType },
      { label: "Surprise Bucket", value: input.bucket },
      { label: "Total Events", value: String(input.study.totalEvents ?? 0) }
    ],
    steps,
    ledgerKind: "events",
    ledgerEventType: input.eventType,
    ledgerSymbol: input.symbol,
    pythonSnippet: buildPythonVerifyScript({
      title: `${input.eventType} Event Study Ledger`,
      formula,
      ledgerKind: "events",
      eventType: input.eventType,
      symbol: input.symbol
    })
  }
}

export function buildDiagnostics2025Receipt(input: {
  readonly asOf: string
  readonly bsadf?: Readonly<Record<string, QuantBsadfAssetEntry>> | null
  readonly fxHedge?: QuantFxHedgeRebalancing | null
}): CalculationReceiptData {
  const formula =
    "BSADF(t) = sup_{r1 in [0, r2-r0]} ADF(r1, r2); GSADF = sup BSADF; XCCY_Basis = F_actual - F_CIP (bps)"
  const steps: CalculationReceiptStep[] = Object.values(input.bsadf ?? {}).map((b) => ({
    label: `[PSY-2015] ${b.symbol} BSADF / GSADF`,
    rawValue: `BSADF ${fmtNum(b.bsadfStat, 2)} (CV95 ${fmtNum(b.criticalValue95, 2)})`,
    transformed: `GSADF ${fmtNum(b.gsadfStat, 2)} (CV95 ${fmtNum(b.gsadfCv95, 2)})`,
    contribution: b.explosive ? "EXPLOSIVE" : "NORMAL",
    asOf: b.asOf ?? input.asOf
  }))
  if (input.fxHedge) {
    steps.push({
      label: "[BIS-105] FX Hedge Rebalancing & EUR/USD XCCY",
      seriesId: "FRED:DTWEXBGS",
      rawValue: `DXY 20D ${fmtSignedNum(input.fxHedge.dxyRet20dPct, 2, "%")} · 2Y Spread ${fmtSignedNum(input.fxHedge.spread2yChg20dBp, 1, " bp")}`,
      transformed: `VIX ${fmtNum(input.fxHedge.vixLevel, 1)} · State ${input.fxHedge.state}`,
      contribution: `XCCY ${fmtSignedNum(input.fxHedge.xccyEurUsdBp, 1, " bp")}`,
      asOf: input.fxHedge.asOf ?? input.asOf
    })
  }
  return {
    id: "diagnostics-2025",
    title: "PSY-2015 BSADF/GSADF, BIS-105 FX & XCCY Basis",
    subtitle: "Right-tailed recursive unit-root bubble test + CIP cross-currency funding audit",
    headlineValue: input.fxHedge
      ? `${input.fxHedge.state} · XCCY ${fmtSignedNum(input.fxHedge.xccyEurUsdBp, 1, " bp")}`
      : "Diagnostics 2025",
    asOf: input.asOf,
    formula,
    params: [
      { label: "Assets Tested", value: String(Object.keys(input.bsadf ?? {}).length) },
      { label: "FX State", value: input.fxHedge?.state ?? "—" }
    ],
    steps,
    ledgerKind: "xccy",
    pythonSnippet: buildPythonVerifyScript({
      title: "XCCY IMM Accrual Audit Ledger",
      formula,
      ledgerKind: "xccy"
    })
  }
}

export function buildLeadLagReceipt(data: WatchQuantLeadLagResponse): CalculationReceiptData {
  const formula = "rho(k) = corr(r_A(t), r_B(t + k)); Crit_Bonf = 1.96_adj / sqrt(N)"
  const best = data.bestLag
  const steps: CalculationReceiptStep[] = (data.lags ?? [])
    .filter((l) => l.k === 0 || (best && l.k === best.k) || l.significant)
    .slice(0, 12)
    .map((l) => ({
      label: `Lag k = ${l.k >= 0 ? `+${l.k}` : l.k}`,
      rawValue: `n = ${l.n}`,
      transformed: `p_bonf = ${fmtNum(l.bonfPValue, 4)}`,
      contribution: `ρ = ${fmtSignedNum(l.corr, 3)}${l.significant ? " *" : ""}`
    }))
  const latestRollingTs = [
    data.rolling60?.[data.rolling60.length - 1]?.[0],
    data.rolling252?.[data.rolling252.length - 1]?.[0]
  ]
    .filter((ts): ts is string => typeof ts === "string" && ts.trim().length > 0)
    .map((ts) => ts.slice(0, 10))
    .sort()
    .pop()
  return {
    id: `lead-lag-${data.resolvedSeriesA}-${data.resolvedSeriesB}`,
    title: `Lead–Lag Cross-Correlation (${data.seriesA} vs ${data.seriesB})`,
    subtitle: `Aligned observations: ${data.alignedObs} · Step unit: ${data.stepUnit ?? "trading_days"}`,
    headlineValue: best
      ? `Best k=${best.k} · ρ=${fmtSignedNum(best.corr, 3)} (${best.leader})`
      : `Sync ρ=${fmtSignedNum(data.syncCorr, 3)}`,
    asOf: latestRollingTs ?? "—",
    formula,
    params: [
      { label: "Series A", value: `${data.resolvedSeriesA} (${data.modeA})` },
      { label: "Series B", value: `${data.resolvedSeriesB} (${data.modeB})` },
      { label: "Max Lag", value: `±${data.maxLag}` }
    ],
    steps,
    exportSeriesIds: [data.resolvedSeriesA, data.resolvedSeriesB],
    pythonSnippet: buildPythonVerifyScript({
      title: `Lead-Lag ${data.seriesA} vs ${data.seriesB}`,
      formula,
      seriesIds: [data.resolvedSeriesA, data.resolvedSeriesB]
    })
  }
}

export function buildSystemicRiskReceipt(
  data: WatchQuantCorrelationResponse
): CalculationReceiptData {
  const ar = data.systemicRisk?.absorptionRatio
  const turb = data.systemicRisk?.turbulence
  const gfevd = data.spillover
  const topHub = gfevd?.topTransmitter?.hub ?? "—"
  const formula =
    "AR = sum(lambda_1..k) / tr(Sigma); Turb = (r_t - mu)' Sigma^-1 (r_t - mu); TCI = Diebold-Yilmaz GFEVD off-diagonal share"
  const steps: CalculationReceiptStep[] = [
    {
      label: "Kritzman Absorption Ratio (AR)",
      rawValue: ar?.current !== null && ar?.current !== undefined ? `${(ar.current * 100).toFixed(1)}%` : "—",
      transformed: `ΔAR Z ${fmtSignedNum(ar?.deltaArZ, 2)}σ · 15D ${ar?.mean15d !== null && ar?.mean15d !== undefined ? `${(ar.mean15d * 100).toFixed(1)}%` : "—"}`,
      contribution: ar?.fragilityAlert ? "FRAGILITY ALERT" : "NORMAL",
      asOf: data.asOf ?? "—"
    },
    {
      label: "Mahalanobis Financial Turbulence",
      rawValue: `d_t ${fmtNum(turb?.normalizedDt, 2)}`,
      transformed: `Pct P${fmtNum(turb?.percentile, 0)} · CorrSurp ${fmtNum(turb?.correlationSurprise, 2)}`,
      contribution: turb?.regimeShiftAlert ? "REGIME SHIFT" : "CONTAINED",
      asOf: data.asOf ?? "—"
    },
    {
      label: "Diebold–Yilmaz GFEVD Total Connectedness (TCI)",
      rawValue: fmtNum(gfevd?.tci, 1, "%"),
      transformed: `Top Net Transmitter: ${topHub}`,
      contribution: fmtNum(gfevd?.tci, 1, "%"),
      asOf: data.asOf ?? "—"
    }
  ]
  return {
    id: "systemic-risk-ar-turb-gfevd",
    title: "Systemic Risk Audit (AR, Turbulence, GFEVD)",
    subtitle: "14-asset cross-market covariance fragility & variance spillover decomposition",
    headlineValue: `AR ${ar?.current !== null && ar?.current !== undefined ? `${(ar.current * 100).toFixed(1)}%` : "—"} · TCI ${fmtNum(gfevd?.tci, 1, "%")}`,
    asOf: data.asOf ?? "—",
    formula,
    params: [
      { label: "Universe", value: `${data.assets?.length ?? 14} assets` },
      {
        label: "Paradox Status",
        value: data.goldSafeHavenParadox?.status ?? data.goldSafeHavenParadox?.severity ?? "—"
      }
    ],
    steps
  }
}

export function buildWalkForwardReceipt(input: {
  readonly asOf: string
  readonly window: "30D" | "90D" | "252D"
  readonly horizon: "5D" | "20D"
  readonly costModel: string
  readonly regime: Readonly<Record<string, QuantWalkforwardRegimeEntry>>
  readonly assets: Readonly<Record<string, QuantWalkforwardAssetEntry>>
}): CalculationReceiptData {
  const formula =
    "NetSharpe = (mean(r_net) / sqrt(LRV_NW_Bartlett(r_net, lag=H-1))) * sqrt(252); EffectiveBets = N / H"
  const steps: CalculationReceiptStep[] = []
  for (const [k, row] of Object.entries(input.regime ?? {})) {
    const m = row?.windows?.[input.window]?.[input.horizon]
    steps.push({
      label: `[Regime] ${k}`,
      rawValue: `n=${m?.nObs ?? 0} · IC=${fmtSignedNum(m?.ic, 3)}`,
      transformed: `Hit ${fmtNum(m?.hitRate, 0, "%")} · Gross ${fmtSignedNum(m?.grossSharpe, 2)}`,
      weight: `EffBets ${fmtNum(m?.effectiveIndependentBets, 1)}`,
      contribution: `Net10bp ${fmtSignedNum(m?.netSharpe10bp, 2)}`,
      asOf: input.asOf
    })
  }
  for (const row of Object.values(input.assets ?? {}).slice(0, 14)) {
    const m = row?.windows?.[input.window]?.[input.horizon]
    steps.push({
      label: `[Asset] ${row.symbol}`,
      rawValue: `n=${m?.nObs ?? 0} · IC=${fmtSignedNum(m?.ic, 3)}`,
      transformed: `Hit ${fmtNum(m?.hitRate, 0, "%")} · Gross ${fmtSignedNum(m?.grossSharpe, 2)}`,
      weight: `EffBets ${fmtNum(m?.effectiveIndependentBets, 1)}`,
      contribution: `Net10bp ${fmtSignedNum(m?.netSharpe10bp, 2)}`,
      asOf: input.asOf
    })
  }
  return {
    id: `walkforward-${input.window}-${input.horizon}`,
    title: `Walk-Forward Signal Audit (${input.window} · ${input.horizon})`,
    subtitle: `HAC Newey-West Sharpe & rank IC audit · Cost model: ${input.costModel}`,
    headlineValue: `${input.window} / ${input.horizon} · ${Object.keys(input.assets ?? {}).length} Assets`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Window", value: input.window },
      { label: "Horizon", value: input.horizon },
      { label: "Cost Model", value: input.costModel }
    ],
    steps,
    ledgerKind: "walkforward",
    pythonSnippet: buildPythonVerifyScript({
      title: `Walk-Forward Audit (${input.window}/${input.horizon})`,
      formula,
      ledgerKind: "walkforward"
    })
  }
}

export function buildWhatIfShockReceipt(input: {
  readonly asOf: string
  readonly windowDays: number
  readonly lambda: number
  readonly weightingMode: string
  readonly sim: WhatIfShockSimulationResult
}): CalculationReceiptData {
  const { sim } = input
  const formula =
    "beta_multi = (X'X + lambda*I_p)^(-1) X'y (unstandardized Ridge OLS, lambda=1e-6); SimRet_i = sum_f(beta_multi[i,f] * delta_f); Veto gates: RQ-03, RQ-02, BIS-1380"
  const steps: CalculationReceiptStep[] = [
    ...sim.pillars.map((p) => ({
      label: `[Pillar ${p.id} · ${p.label}] (${p.mappingKind.toUpperCase()})`,
      rawValue: `Base ${fmtSignedNum(p.baselineZ, 2)}σ`,
      transformed: `Δ ${fmtSignedNum(p.deltaZ, 2)}σ via ${p.mappedFactors.join(", ")}`,
      weight: p.mappingKind.toUpperCase(),
      contribution: `Sim ${fmtSignedNum(p.simulatedZ, 2)}σ`,
      asOf: input.asOf
    })),
    {
      label: "[Veto] RQ-03 Crypto Veto",
      rawValue: sim.vetoes.rq03CryptoVeto.conditionDetail,
      transformed: sim.vetoes.rq03CryptoVeto.affectedSymbols.join(", "),
      contribution: sim.vetoes.rq03CryptoVeto.active ? "TRIGGERED" : "CLEAR",
      asOf: input.asOf
    },
    {
      label: "[Veto] RQ-02 Metals Defensive Overlay",
      rawValue: sim.vetoes.rq02MetalsDefensiveOverlay.conditionDetail,
      transformed: sim.vetoes.rq02MetalsDefensiveOverlay.affectedSymbols.join(", "),
      contribution: sim.vetoes.rq02MetalsDefensiveOverlay.active ? "ACTIVE" : "CLEAR",
      asOf: input.asOf
    },
    {
      label: "[Veto] BIS-1380 Gold Dash-for-Cash",
      rawValue: sim.vetoes.bis1380GoldDashForCashVeto.conditionDetail,
      transformed: sim.vetoes.bis1380GoldDashForCashVeto.affectedSymbols.join(", "),
      contribution: sim.vetoes.bis1380GoldDashForCashVeto.active ? "TRIGGERED" : "CLEAR",
      asOf: input.asOf
    },
    ...sim.assets.slice(0, 14).map((a) => ({
      label: `[Asset] ${a.symbol}`,
      rawValue: `Base ${a.baselineVerdict} (${fmtSignedNum(a.baselineScore, 0)})`,
      transformed: `Sim ${a.simulatedVerdict} (${fmtSignedNum(a.simulatedScore, 0)})${a.activeVetoes.length > 0 ? ` [${a.activeVetoes.join(",")}]` : ""}`,
      weight: a.portfolioWeight !== 0 ? `${(a.portfolioWeight * 100).toFixed(1)}%` : "—",
      contribution: `${fmtSignedNum(a.simulatedReturnPct, 2, "%")}`,
      asOf: input.asOf
    }))
  ]

  return {
    id: "quant-what-if-shock-lab",
    title: "What-If Macro Shock Lab (14×8 Multivariate Ridge OLS)",
    subtitle: `SIMULATION MODE · NOT LIVE PIT · ${sim.baselineQuadrantCode} → ${sim.simulatedQuadrantCode}`,
    headlineValue:
      sim.grossPortfolioWeight > 0
        ? `Sim Portfolio ${fmtSignedNum(sim.portfolioSimulatedPnlPct, 2, "%")} · ${sim.flippedCount} Verdict Flips`
        : `${sim.flippedCount} Verdict Flips · ${sim.simulatedQuadrantCode}`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Estimator", value: `Multivariate Ridge OLS (λ=${input.lambda.toExponential(0)})` },
      { label: "Window", value: `${input.windowDays}D` },
      { label: "Weighting", value: input.weightingMode },
      {
        label: "Shocks",
        value: `DFII10 ${fmtSignedNum(sim.shocks.dfii10Bp, 0)}bp · OAS ${fmtSignedNum(sim.shocks.hyOasBp, 0)}bp · DXY ${fmtSignedNum(sim.shocks.dxyPct, 1)}% · CL1 ${fmtSignedNum(sim.shocks.oilPct, 1)}% · VIX ${fmtSignedNum(sim.shocks.vixPts, 0)} · Liq ${fmtSignedNum(sim.shocks.netLiqB, 0)}B`
      }
    ],
    steps,
    notes: [
      "SIMULATION MODE · NOT LIVE PIT. Local scenario analysis does not mutate global TerminalContext.calcParams or write to ΦARK Hub.",
      "Multivariate Ridge OLS jointly regresses each asset against all 8 macro factors simultaneously to eliminate univariate collinearity double-counting."
    ],
    exportSeriesIds: ["FRED:DFII10", "FRED:BAMLH0A0HYM2", "PRICE:DXY", "PRICE:CL1", "FRED:VIXCLS", "FRED:WALCL"],
    pythonSnippet: buildPythonVerifyScript({
      title: "14x8 Multivariate Ridge OLS Shock Lab",
      formula,
      seriesIds: ["FRED:DFII10", "FRED:BAMLH0A0HYM2", "PRICE:DXY", "PRICE:CL1", "FRED:VIXCLS", "FRED:WALCL"]
    })
  }
}
