import type {
  ActiveDriversNow,
  AssetImpactItem,
  FastDailyBias,
  QuantLiquidityCycleBundle
} from "@/lib/api"
import {
  buildPythonVerifyScript,
  fmtNum,
  fmtSignedNum,
  type CalculationReceiptData,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

export {
  buildAuditLedgerUrl,
  buildPythonVerifyScript,
  csvEscapeCell,
  downloadTextFile,
  fmtNum,
  fmtSignedNum,
  receiptToCsv,
  receiptToMarkdown,
  rowsToCsv,
  type AuditLedgerKind,
  type CalculationReceiptData,
  type CalculationReceiptParam,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

export {
  buildDiagnostics2025Receipt,
  buildDivergenceReceipt,
  buildEventStudyReceipt,
  buildLeadLagReceipt,
  buildSeasonalityReceipt,
  buildSystemicRiskReceipt,
  buildWalkForwardReceipt,
  buildWhatIfShockReceipt
} from "./auditReceiptsQuant"

export {
  buildDeribitSurfaceReceipt,
  buildMetalsBasisMomReceipt,
  buildMultiFxXccyReceipt,
  buildRnskReceipt
} from "./auditReceiptsI095"

export {
  buildChinaCreditImpulseReceipt,
  buildCroMeucciPcaReceipt,
  buildCtaVolControlReceipt,
  buildG7CbMatrixReceipt,
  buildGexReceipt,
  buildMacroFairValueReceipt,
  type I101CbBankRow,
  type I101ChinaCreditHistoryRow,
  type I101ChinaCreditImpulseReceiptInput,
  type I101ChinaCreditLatest,
  type I101CroReceiptInput,
  type I101CtaVolControlReceiptInput,
  type I101CtaVolControlRow,
  type I101FairValueModelRow,
  type I101G7CbMatrixReceiptInput,
  type I101GexProductRow,
  type I101GexReceiptInput,
  type I101MacroFairValueReceiptInput
} from "./auditReceiptsI101"

export {
  buildFxCarryCrashRegimeShiftReceipt,
  buildG8HeatmapCorrReceipt,
  buildG8ImpliedRatePathReceipt,
  buildSnbSightDepositsReceipt
} from "./auditReceiptsFxG8"

export function buildRegimeScoreReceipt(input: {
  readonly asOf: string
  readonly score: number | null
  readonly quadrant: string
  readonly pillars: readonly {
    readonly code: string
    readonly label: string
    readonly z: number | null
    readonly state: string
    readonly weight: number
    readonly seriesId?: string
  }[]
  readonly notes?: readonly string[]
}): CalculationReceiptData {
  const totalW = input.pillars.reduce((acc, p) => acc + (p.z !== null ? p.weight : 0), 0)
  const steps: CalculationReceiptStep[] = input.pillars.map((p) => {
    const normW = totalW > 0 && p.z !== null ? p.weight / totalW : 0
    const contrib = p.z !== null ? p.z * normW : null
    const prefix = `Pillar ${p.code}`
    const trimmedLabel = p.label.trim()
    const cleanLabel =
      trimmedLabel.toLowerCase() === prefix.toLowerCase() ||
      trimmedLabel.toLowerCase() === `pilar ${p.code}`.toLowerCase()
        ? prefix
        : trimmedLabel.toLowerCase().startsWith(`${prefix.toLowerCase()} `) ||
            trimmedLabel.toLowerCase().startsWith(`${prefix.toLowerCase()}·`)
          ? trimmedLabel
          : trimmedLabel.toLowerCase().startsWith(`pilar ${p.code}`.toLowerCase())
            ? `${prefix}${trimmedLabel.slice(`pilar ${p.code}`.length)}`
            : `${prefix} · ${trimmedLabel}`
    return {
      label: cleanLabel,
      seriesId: p.seriesId,
      rawValue: p.state,
      transformed: `z = ${fmtSignedNum(p.z, 3)}`,
      weight: `${(p.weight * 100).toFixed(0)}%`,
      contribution: fmtSignedNum(contrib, 3, "σ"),
      asOf: input.asOf
    }
  })
  const exportSeriesIds = input.pillars.map((p) => p.seriesId).filter((s): s is string => Boolean(s))
  const formula = "RegimeScore = sum(w_i * z_i) / sum(w_i)  (each z_i clipped to ±3.0σ)"
  return {
    id: "master-regime-score",
    title: "Master Macro Regime Score (6-Pillar A–F)",
    subtitle: `Weighted composite across 6 macro pillars · Quadrant: ${input.quadrant}`,
    headlineValue: `${fmtSignedNum(input.score, 2)}σ`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "Pillars", value: String(input.pillars.length) },
      { label: "Z Clip", value: "±3.0σ" },
      { label: "Quadrant", value: input.quadrant }
    ],
    steps,
    notes: input.notes,
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "Master Macro Regime Score",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildDalioQuadrantReceipt(input: {
  readonly asOf: string
  readonly quadrant: string
  readonly growthZ: number | null
  readonly inflationZ: number | null
}): CalculationReceiptData {
  const formula =
    "Quadrant = (X = Pillar_D_Growth_Z >= 0 ? GrowthUp : GrowthDown, Y = -Pillar_C_Inflation_Z >= 0 ? InflUp : InflDown)"
  return {
    id: "dalio-quadrant",
    title: "Dalio 4-Quadrant Macro Map",
    subtitle: "Orthogonal growth (X) vs inflation (Y) regime classification",
    headlineValue: input.quadrant,
    asOf: input.asOf,
    formula,
    params: [
      { label: "X (Growth Z)", value: fmtSignedNum(input.growthZ, 3) },
      { label: "Y (Inflation Z)", value: fmtSignedNum(input.inflationZ, 3) }
    ],
    steps: [
      {
        label: "X-Axis · Growth Impulse (Pillar D)",
        seriesId: "FRED:CFNAIMA3",
        rawValue: `z = ${fmtSignedNum(input.growthZ, 3)}`,
        transformed: input.growthZ !== null && input.growthZ >= 0 ? "Expanding (>= 0)" : "Slowing (< 0)",
        weight: "100% X",
        contribution: fmtSignedNum(input.growthZ, 3),
        asOf: input.asOf
      },
      {
        label: "Y-Axis · Inflation Impulse (−Pillar C)",
        seriesId: "FRED:PCEPILFE",
        rawValue: `z = ${fmtSignedNum(input.inflationZ, 3)}`,
        transformed: input.inflationZ !== null && input.inflationZ >= 0 ? "Rising (>= 0)" : "Cooling (< 0)",
        weight: "100% Y",
        contribution: fmtSignedNum(input.inflationZ, 3),
        asOf: input.asOf
      }
    ],
    exportSeriesIds: ["FRED:CFNAIMA3", "FRED:ICSA", "FRED:PCEPILFE", "FRED:T10YIE"],
    pythonSnippet: buildPythonVerifyScript({
      title: "Dalio 4-Quadrant Macro Map",
      formula,
      seriesIds: ["FRED:CFNAIMA3", "FRED:ICSA", "FRED:PCEPILFE", "FRED:T10YIE"]
    })
  }
}

export function buildAssetImpactReceipt(asset: AssetImpactItem, asOf: string): CalculationReceiptData {
  const drivers = asset.drivers ?? []
  const totalWeight = drivers.reduce((sum, d) => sum + (d.weight ?? 0), 0)
  const formula = "IMPACT = round((sum(impact_i * weight_i) / sum(weight_i)) * 100)"
  const steps: CalculationReceiptStep[] = drivers.map((d) => {
    const contrib = totalWeight > 0 ? ((d.impact * d.weight) / totalWeight) * 100 : 0
    return {
      label: `[${d.domain}] ${d.label}`,
      seriesId: d.link_series ?? undefined,
      rawValue: d.reading,
      transformed: `impact = ${d.impact > 0 ? "+1" : d.impact < 0 ? "-1" : "0"}`,
      weight: String(d.weight),
      contribution: fmtSignedNum(contrib, 1, " pts"),
      asOf
    }
  })
  const exportSeriesIds = drivers
    .map((d) => d.link_series)
    .filter((s): s is string => typeof s === "string" && s.length > 0)
  return {
    id: `impact-${asset.symbol.toLowerCase()}`,
    title: `${asset.symbol} IMPACT Score Breakdown`,
    subtitle: `${asset.name} (${asset.group}) · Verdict: ${asset.verdict}`,
    headlineValue: `${fmtSignedNum(asset.score, 0)} / 100`,
    asOf,
    formula,
    params: [
      { label: "Drivers", value: String(drivers.length) },
      { label: "Total Weight", value: String(totalWeight) },
      { label: "Tailwind / Headwind", value: `${asset.tailwind_count} / ${asset.headwind_count}` }
    ],
    steps,
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: `${asset.symbol} IMPACT Drivers`,
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildShapleyBiasReceipt(input: {
  readonly symbol: string
  readonly asOf: string
  readonly activeDrivers?: ActiveDriversNow | null
  readonly fastBias?: FastDailyBias | null
}): CalculationReceiptData {
  const steps: CalculationReceiptStep[] = []
  for (const f of input.activeDrivers?.factors ?? []) {
    steps.push({
      label: `[Shapley] ${f.label}`,
      rawValue: `β = ${fmtSignedNum(f.ewma_beta, 3)} · ρ = ${fmtSignedNum(f.ewma_corr, 2)}`,
      transformed: `Share ${fmtNum(f.share_pct, 1, "%")} (${f.rank})`,
      weight: `${input.activeDrivers?.window_days ?? 60}D HL${input.activeDrivers?.half_life_days ?? 20}`,
      contribution: `R² = ${fmtNum(f.shapley_r2_pct, 1, "%")}`,
      asOf: input.activeDrivers?.as_of ?? input.asOf
    })
  }
  const fastTotalW = (input.fastBias?.drivers ?? []).reduce((acc, d) => acc + d.weight, 0)
  for (const d of input.fastBias?.drivers ?? []) {
    const contrib = fastTotalW > 0 ? ((d.impact * d.weight) / fastTotalW) * 100 : 0
    steps.push({
      label: `[Fast 1–5D] ${d.label}`,
      rawValue: d.value,
      transformed: `impact = ${d.impact > 0 ? "+1" : d.impact < 0 ? "-1" : "0"}`,
      weight: String(d.weight),
      contribution: fmtSignedNum(contrib, 1, " pts"),
      asOf: input.asOf
    })
  }
  const formula =
    "Shapley R²_j = sum_{S subset N\\{j}} (|S|!(p-|S|-1)!/p!) * (R²(S U {j}) - R²(S)); FastBias = round(sum(imp_i * w_i)/sum(w_i) * 100)"
  return {
    id: `shapley-fast-${input.symbol.toLowerCase()}`,
    title: `${input.symbol} Exact Shapley R² & Fast 1–5D Bias`,
    subtitle: "EWMA exact Shapley variance attribution + short-horizon 1–5D trigger stack",
    headlineValue: `R² ${fmtNum(input.activeDrivers?.total_r2_pct, 1, "%")} · Fast ${fmtSignedNum(input.fastBias?.score, 0)}`,
    asOf: input.activeDrivers?.as_of ?? input.asOf,
    formula,
    params: [
      { label: "Total R²", value: fmtNum(input.activeDrivers?.total_r2_pct, 1, "%") },
      { label: "Window / HL", value: `${input.activeDrivers?.window_days ?? "—"}D / ${input.activeDrivers?.half_life_days ?? "—"}D` },
      { label: "Fast Verdict", value: input.fastBias?.verdict ?? "—" }
    ],
    steps,
    notes: input.activeDrivers?.excluded_own_vol?.length
      ? [`Excluded own-vol factors: ${input.activeDrivers.excluded_own_vol.join(", ")}`]
      : undefined
  }
}

export function buildDailyPulseReceipt(input: {
  readonly asOf: string
  readonly status: string
  readonly jkRegime: string
  readonly dgs2Chg1dBp: number | null
  readonly dgs2Chg5dBp: number | null
  readonly dgs2Pct: number | null
  readonly acmtp02Pct: number | null
  readonly pure2yPct: number | null
  readonly par1yPct: number | null
  readonly par3mPct: number | null
  readonly frontEndSpreadBp?: number | null
  readonly iorbPct: number | null
  readonly dvpPct: number | null
  readonly dvpIorbBp: number | null
  readonly sofrIorbBp?: number | null
  readonly tgaDrainB: number | null
  readonly upcomingSettlementsCount: number
  readonly upcomingSettlementsTotalB: number | null
}): CalculationReceiptData {
  const hasDvpSpread = input.dvpIorbBp !== null
  const repoSpreadLabel = hasDvpSpread ? "DVP−IORB" : "SOFR−IORB"
  const repoSpreadBp = input.dvpIorbBp ?? input.sofrIorbBp ?? null
  const frontEndBp =
    input.frontEndSpreadBp ??
    (input.par1yPct !== null && input.par3mPct !== null
      ? (input.par1yPct - input.par3mPct) * 100
      : null)
  const formula =
    "Pure2Y = DGS2 - ACMTP02; FrontEnd = (PAR_1Y - PAR_3M) * 100 bp; DVP_Spread = (OFR_DVP - IORB) * 100 bp; CashDrain = sum(upcoming Treasury settlements)"
  const exportSeriesIds = ["FRED:DGS2", "NYFED:ACMTP02", "FRED:SOFR", "FRED:DFF", "FISCAL:TGA_DAILY"]
  return {
    id: "layer-1b-daily-pulse",
    title: "Layer 1B Daily Pulse (JK, Pure 2Y, DVP, Cash-Drain)",
    subtitle: "Daily monetary shock decomposition & money-market plumbing audit",
    headlineValue: `${input.status} · Pure 2Y ${fmtNum(input.pure2yPct, 2, "%")}`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "JK Regime", value: input.jkRegime },
      { label: repoSpreadLabel, value: fmtSignedNum(repoSpreadBp, 1, " bp") },
      { label: "Settlements", value: `${input.upcomingSettlementsCount} ($${fmtNum(input.upcomingSettlementsTotalB, 1)}B)` }
    ],
    steps: [
      { label: "US 2Y Nominal Yield (DGS2)", seriesId: "FRED:DGS2", rawValue: fmtNum(input.dgs2Pct, 3, "%"), transformed: "Pure 2Y input", contribution: fmtNum(input.dgs2Pct, 3, "%"), asOf: input.asOf },
      { label: "ACM 2Y Term Premium (ACMTP02)", seriesId: "NYFED:ACMTP02", rawValue: fmtNum(input.acmtp02Pct, 3, "%"), transformed: "Subtracted from DGS2", contribution: fmtSignedNum(input.acmtp02Pct !== null ? -input.acmtp02Pct : null, 3, "%"), asOf: input.asOf },
      { label: "Pure 2Y Expected Policy Path", rawValue: fmtNum(input.pure2yPct, 3, "%"), transformed: "DGS2 − ACMTP02", contribution: fmtNum(input.pure2yPct, 3, "%"), asOf: input.asOf },
      { label: "US Front-End Path (1Y − 3M Par)", seriesId: "FRED:DFF", rawValue: `1Y ${fmtNum(input.par1yPct, 2, "%")} · 3M ${fmtNum(input.par3mPct, 2, "%")}`, transformed: fmtSignedNum(frontEndBp, 0, " bp"), contribution: `JK ${input.jkRegime}`, asOf: input.asOf },
      { label: "DGS2 Move (JK 1D / 5D)", rawValue: `Δ1D ${fmtSignedNum(input.dgs2Chg1dBp, 1, " bp")} · Δ5D ${fmtSignedNum(input.dgs2Chg5dBp, 1, " bp")}`, transformed: input.jkRegime, contribution: fmtSignedNum(input.dgs2Chg1dBp, 1, " bp"), asOf: input.asOf },
      { label: hasDvpSpread ? "OFR DVP Repo vs IORB" : "SOFR vs IORB Spread", seriesId: "FRED:SOFR", rawValue: hasDvpSpread ? `DVP ${fmtNum(input.dvpPct, 3, "%")} · IORB ${fmtNum(input.iorbPct, 3, "%")}` : `SOFR−IORB ${fmtSignedNum(input.sofrIorbBp ?? null, 1, " bp")}`, transformed: "Repo funding spread", contribution: fmtSignedNum(repoSpreadBp, 1, " bp"), asOf: input.asOf },
      { label: "Treasury Settlement Cash-Drain", seriesId: "FISCAL:TGA_DAILY", rawValue: `${input.upcomingSettlementsCount} upcoming settlements`, transformed: `Total $${fmtNum(input.upcomingSettlementsTotalB, 1)}B`, contribution: fmtSignedNum(input.tgaDrainB, 1, "B"), asOf: input.asOf }
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "Layer 1B Daily Pulse",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildLiquidityCycleReceipt(bundle: QuantLiquidityCycleBundle): CalculationReceiptData {
  const wCb = bundle.weights?.cbBalanceSheet ?? 0.45
  const wPlumb = bundle.weights?.repoPlumbing ?? 0.3
  const wCred = bundle.weights?.privateCredit ?? 0.25
  const cb = bundle.subPillars?.cbBalanceSheet ?? null
  const plumb = bundle.subPillars?.repoPlumbing ?? null
  const cred = bundle.subPillars?.privateCredit ?? null
  const formula = `GLI = ${wCb.toFixed(2)} * CB_BalanceSheet + ${wPlumb.toFixed(2)} * Repo_Plumbing + ${wCred.toFixed(2)} * Private_Credit`
  const exportSeriesIds = ["FRED:WALCL", "FISCAL:TGA_DAILY", "FRED:RRPONTSYD", "FRED:WRESBAL", "FRED:BAMLH0A0HYM2"]
  return {
    id: "global-liquidity-cycle",
    title: "Global Liquidity Cycle Index (GLI 0–100)",
    subtitle: `Phase: ${bundle.phase} · 13W Momentum: ${fmtSignedNum(bundle.momentum13w, 1)}`,
    headlineValue: `${fmtNum(bundle.index, 1)} / 100`,
    asOf: bundle.asOf ?? "—",
    formula,
    params: [
      { label: "Phase", value: bundle.phase },
      { label: "13W Momentum", value: fmtSignedNum(bundle.momentum13w, 1) },
      { label: "History Points", value: String(bundle.history?.length ?? 0) }
    ],
    steps: [
      { label: "Central Bank Balance Sheet Sub-Pillar", seriesId: "FRED:WALCL", rawValue: fmtNum(cb, 1, " / 100"), transformed: "5Y Percentile Rank", weight: `${(wCb * 100).toFixed(0)}%`, contribution: fmtNum(cb !== null ? cb * wCb : null, 2), asOf: bundle.asOf ?? "—" },
      { label: "Repo & Reserve Plumbing Sub-Pillar", seriesId: "FRED:WRESBAL", rawValue: fmtNum(plumb, 1, " / 100"), transformed: "5Y Percentile Rank", weight: `${(wPlumb * 100).toFixed(0)}%`, contribution: fmtNum(plumb !== null ? plumb * wPlumb : null, 2), asOf: bundle.asOf ?? "—" },
      { label: "Private Credit & Collateral Sub-Pillar", seriesId: "FRED:BAMLH0A0HYM2", rawValue: fmtNum(cred, 1, " / 100"), transformed: "5Y Percentile Rank (inverted OAS)", weight: `${(wCred * 100).toFixed(0)}%`, contribution: fmtNum(cred !== null ? cred * wCred : null, 2), asOf: bundle.asOf ?? "—" }
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "Global Liquidity Cycle (GLI)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}
