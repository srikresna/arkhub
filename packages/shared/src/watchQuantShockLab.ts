import type { PillarId } from "./watchPresets"
import type { QuantCoreAsset, QuantMacroFactor } from "./watchQuantMatrix"
import type { MultivariateMacroBetasResult } from "./watchQuantRidge"

export {
  computeMultivariateRidgeMacroBetas,
  solveLinearSystem,
  type MultivariateMacroBetasResult
} from "./watchQuantRidge"

export interface WhatIfShockVector {
  readonly dfii10Bp: number
  readonly hyOasBp: number
  readonly dxyPct: number
  readonly oilPct: number
  readonly vixPts: number
  readonly netLiqB: number
  readonly dgs2Bp?: number
  readonly t10yieBp?: number
}

export const ZERO_WHAT_IF_SHOCKS: WhatIfShockVector = {
  dfii10Bp: 0,
  hyOasBp: 0,
  dxyPct: 0,
  oilPct: 0,
  vixPts: 0,
  netLiqB: 0,
  dgs2Bp: 0,
  t10yieBp: 0
}

export interface WhatIfShockPreset {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly descId: string
  readonly descEn: string
  readonly shocks: WhatIfShockVector
}

export const WHAT_IF_SHOCK_PRESETS: readonly WhatIfShockPreset[] = [
  {
    id: "hot_cpi_hawkish",
    labelId: "Hot CPI Hawkish",
    labelEn: "Hot CPI Hawkish",
    descId: "Imbal hasil riil +45bp, DXY +2.5%, OAS +35bp, likuiditas -$75B.",
    descEn: "Real yields +45bp, DXY +2.5%, HY OAS +35bp, Net Liquidity -$75B.",
    shocks: {
      dfii10Bp: 45,
      hyOasBp: 35,
      dxyPct: 2.5,
      oilPct: 4,
      vixPts: 5,
      netLiqB: -75
    }
  },
  {
    id: "credit_crunch_dash_for_cash",
    labelId: "Credit Crunch / Dash-for-Cash",
    labelEn: "Credit Crunch / Dash-for-Cash",
    descId: "HY OAS +220bp, VIX +22 pts, DXY +4%, Minyak +6%, Net Liq -$350B.",
    descEn: "HY OAS +220bp, VIX +22 pts, DXY +4%, Oil +6%, Net Liquidity -$350B.",
    shocks: {
      dfii10Bp: -25,
      hyOasBp: 220,
      dxyPct: 4.0,
      oilPct: 6,
      vixPts: 22,
      netLiqB: -350
    }
  },
  {
    id: "oil_stagflation",
    labelId: "Oil Stagflation",
    labelEn: "Oil Stagflation",
    descId: "Minyak +18%, DFII10 +30bp, HY OAS +130bp, VIX +12 pts, Net Liq -$125B.",
    descEn: "Oil +18%, DFII10 +30bp, HY OAS +130bp, VIX +12 pts, Net Liquidity -$125B.",
    shocks: {
      dfii10Bp: 30,
      hyOasBp: 130,
      dxyPct: 1.5,
      oilPct: 18,
      vixPts: 12,
      netLiqB: -125
    }
  },
  {
    id: "liquidity_pivot",
    labelId: "Liquidity Pivot",
    labelEn: "Liquidity Pivot",
    descId: "Net Liq +$350B, DFII10 -50bp, HY OAS -60bp, DXY -3.5%, VIX -6 pts.",
    descEn: "Net Liquidity +$350B, DFII10 -50bp, HY OAS -60bp, DXY -3.5%, VIX -6 pts.",
    shocks: {
      dfii10Bp: -50,
      hyOasBp: -60,
      dxyPct: -3.5,
      oilPct: -3,
      vixPts: -6,
      netLiqB: 350
    }
  }
]

export type WhatIfVerdict = "TAILWIND" | "MIXED" | "HEADWIND"
export type WhatIfQuadrantCode = "REFLATION" | "DISINFLATION" | "STAGFLATION" | "DEFLATION"
export type WhatIfMappingKind = "direct" | "proxy"

export interface WhatIfAssetBaseline {
  readonly score: number
  readonly verdict: WhatIfVerdict
  readonly group?: string
}

export interface WhatIfBaselineContext {
  readonly pillars: Readonly<Partial<Record<PillarId, number | null>>>
  readonly pillarCHeatZ?: number | null
  readonly quadrant?: string | null
  readonly hyOasLevel?: number | null
  readonly ebpLevel?: number | null
  readonly g3Delta13wB?: number | null
  readonly netLiqLevelB?: number | null
  readonly assetBaselines?: Readonly<Record<string, WhatIfAssetBaseline>>
}

export interface WhatIfPillarDelta {
  readonly id: PillarId
  readonly label: string
  readonly mappingKind: WhatIfMappingKind
  readonly mappedFactors: readonly QuantMacroFactor[]
  readonly baselineZ: number
  readonly deltaZ: number
  readonly simulatedZ: number
}

export interface WhatIfVetoSwitchState {
  readonly id: "RQ-03" | "RQ-02" | "BIS-1380"
  readonly active: boolean
  readonly labelId: string
  readonly labelEn: string
  readonly conditionDetail: string
  readonly affectedSymbols: readonly QuantCoreAsset[]
}

export type WhatIfBetaAdjustmentReason = "sign_guardrail" | "ridge_shrinkage" | "magnitude_cap"

export interface WhatIfBetaAdjustment {
  readonly factor: QuantMacroFactor
  readonly rawBeta: number
  readonly effectiveBeta: number
  readonly reason: WhatIfBetaAdjustmentReason
  readonly noteId: string
  readonly noteEn: string
}

export interface WhatIfAssetSimulationRow {
  readonly symbol: string
  readonly group: string
  readonly simulatedReturnPct: number
  readonly factorContributions: Readonly<Record<string, number>>
  readonly betaAdjustments: readonly WhatIfBetaAdjustment[]
  readonly r2: number | null
  readonly n: number
  readonly baselineScore: number
  readonly simulatedScore: number
  readonly baselineVerdict: WhatIfVerdict
  readonly simulatedVerdict: WhatIfVerdict
  readonly verdictFlipped: boolean
  readonly activeVetoes: readonly ("RQ-03" | "RQ-02" | "BIS-1380")[]
  readonly portfolioWeight: number
  readonly portfolioContributionPct: number
}

export interface WhatIfShockSimulationResult {
  readonly shocks: WhatIfShockVector
  readonly factorDeltas: Readonly<Record<QuantMacroFactor, number>>
  readonly pillars: readonly WhatIfPillarDelta[]
  readonly baselineQuadrantCode: WhatIfQuadrantCode
  readonly simulatedQuadrantCode: WhatIfQuadrantCode
  readonly baselineQuadrantLabel: string
  readonly simulatedQuadrantLabel: string
  readonly quadrantShifted: boolean
  readonly vetoes: {
    readonly rq03CryptoVeto: WhatIfVetoSwitchState
    readonly rq02MetalsDefensiveOverlay: WhatIfVetoSwitchState
    readonly bis1380GoldDashForCashVeto: WhatIfVetoSwitchState
  }
  readonly simulatedMetrics: {
    readonly pillarF: number
    readonly g3Delta13wB: number
    readonly ebpLevel: number
    readonly hyOasLevel: number
    readonly oilShockPct: number
  }
  readonly assets: readonly WhatIfAssetSimulationRow[]
  readonly portfolioSimulatedPnlPct: number
  readonly grossPortfolioWeight: number
  readonly flippedCount: number
  readonly betaGuardrailCount: number
}

const DEFAULT_ASSET_GROUPS: Readonly<Record<string, string>> = {
  XAUUSD: "METALS",
  XAGUSD: "METALS",
  HG1: "METALS",
  CL1: "ENERGY",
  BZ1: "ENERGY",
  ES1: "INDICES",
  NQ1: "INDICES",
  YM1: "INDICES",
  DXY: "FX",
  EURUSD: "FX",
  GBPUSD: "FX",
  USDJPY: "FX",
  BTCUSD: "CRYPTO",
  ETHUSD: "CRYPTO"
}

const ECONOMIC_SIGN_GUARDRAILS: Readonly<
  Record<string, Readonly<Partial<Record<QuantMacroFactor, -1 | 1>>>>
> = {
  XAUUSD: { DFII10: -1, DXY: -1 },
  XAGUSD: { DFII10: -1, DXY: -1 },
  EURUSD: { DXY: -1, DFII10: -1, DGS2: -1 },
  GBPUSD: { DXY: -1, DFII10: -1, DGS2: -1 },
  USDJPY: { DXY: 1, DFII10: 1, DGS2: 1 },
  DXY: { DXY: 1, DFII10: 1, DGS2: 1 },
  ES1: { HY_OAS: -1, VIX: -1, DFII10: -1 },
  NQ1: { HY_OAS: -1, VIX: -1, DFII10: -1 },
  YM1: { HY_OAS: -1, VIX: -1 },
  BTCUSD: { HY_OAS: -1, VIX: -1, DXY: -1, NET_LIQ: 1 },
  ETHUSD: { HY_OAS: -1, VIX: -1, DXY: -1, NET_LIQ: 1 },
  CL1: { CL1: 1 },
  BZ1: { CL1: 1 }
}

const MAX_ABS_BETA_BY_FACTOR: Readonly<Record<QuantMacroFactor, number>> = {
  DXY: 3.0,
  DFII10: 6.0,
  DGS2: 6.0,
  T10YIE: 6.0,
  HY_OAS: 6.0,
  CL1: 3.0,
  VIX: 1.5,
  NET_LIQ: 3.0
}

function applyEconomicBetaGuardrail(
  sym: string,
  factor: QuantMacroFactor,
  rawBeta: number | null | undefined,
  r2: number | null,
  n: number
): { readonly effectiveBeta: number; readonly adjustment: WhatIfBetaAdjustment | null } {
  if (typeof rawBeta !== "number" || !Number.isFinite(rawBeta)) {
    return { effectiveBeta: 0, adjustment: null }
  }

  const expectedSign = ECONOMIC_SIGN_GUARDRAILS[sym]?.[factor]
  if (expectedSign !== undefined && rawBeta * expectedSign < 0) {
    const dirLabel = expectedSign > 0 ? "+" : "-"
    return {
      effectiveBeta: 0,
      adjustment: {
        factor,
        rawBeta: roundVal(rawBeta, 4),
        effectiveBeta: 0,
        reason: "sign_guardrail",
        noteId: `Beta mentah ${sym} terhadap ${factor} (${rawBeta.toFixed(2)}) berlawanan arah ekonomi (${dirLabel}), dibatasi ke 0.00.`,
        noteEn: `${sym} raw beta to ${factor} (${rawBeta.toFixed(2)}) conflicts with structural sign (${dirLabel}), clamped to 0.00.`
      }
    }
  }

  const sampleShrink = n > 0 && n < 40 ? n / (n + 20) : 1
  const r2Shrink = r2 !== null && Number.isFinite(r2) && r2 < 0.15 ? Math.max(0.25, r2 / 0.15) : 1
  const shrinkFactor = sampleShrink * r2Shrink
  let effectiveBeta = rawBeta * shrinkFactor
  let reason: WhatIfBetaAdjustmentReason | null =
    shrinkFactor < 0.999 && Math.abs(rawBeta) > 1e-6 ? "ridge_shrinkage" : null

  const cap = MAX_ABS_BETA_BY_FACTOR[factor] ?? 6.0
  if (Math.abs(effectiveBeta) > cap) {
    effectiveBeta = Math.sign(effectiveBeta) * cap
    reason = "magnitude_cap"
  }

  const roundedEff = roundVal(effectiveBeta, 4)
  if (reason !== null && Math.abs(roundedEff - rawBeta) > 1e-6) {
    const noteId =
      reason === "magnitude_cap"
        ? `Beta ${sym} terhadap ${factor} (${rawBeta.toFixed(2)}) melampaui batas wajar, dibatasi ke ${roundedEff.toFixed(2)}.`
        : `Beta ${sym} terhadap ${factor} (${rawBeta.toFixed(2)}) disusutkan Ridge (n=${n}) menjadi ${roundedEff.toFixed(2)}.`
    const noteEn =
      reason === "magnitude_cap"
        ? `${sym} beta to ${factor} (${rawBeta.toFixed(2)}) exceeded bound, capped at ${roundedEff.toFixed(2)}.`
        : `${sym} beta to ${factor} (${rawBeta.toFixed(2)}) Ridge-shrunk (n=${n}) to ${roundedEff.toFixed(2)}.`
    return {
      effectiveBeta: roundedEff,
      adjustment: {
        factor,
        rawBeta: roundVal(rawBeta, 4),
        effectiveBeta: roundedEff,
        reason,
        noteId,
        noteEn
      }
    }
  }

  return { effectiveBeta: rawBeta, adjustment: null }
}

function roundVal(v: number, digits = 4): number {
  if (!Number.isFinite(v)) return 0
  const f = 10 ** digits
  const r = Math.round(v * f) / f
  return Object.is(r, -0) ? 0 : r
}

function clampVal(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function classifyQuadrantCode(growthZ: number, heatZ: number): WhatIfQuadrantCode {
  if (growthZ >= 0 && heatZ > 0) return "REFLATION"
  if (growthZ >= 0 && heatZ <= 0) return "DISINFLATION"
  if (growthZ < 0 && heatZ > 0) return "STAGFLATION"
  return "DEFLATION"
}

function parseQuadrantCodeFromString(raw: string | null | undefined): WhatIfQuadrantCode | null {
  if (!raw) return null
  const upper = raw.toUpperCase()
  if (upper.includes("STAGFLATION")) return "STAGFLATION"
  if (upper.includes("DEFLATION")) return "DEFLATION"
  if (upper.includes("DISINFLATION")) return "DISINFLATION"
  if (upper.includes("REFLATION")) return "REFLATION"
  return null
}

function formatQuadrantLabel(code: WhatIfQuadrantCode): string {
  if (code === "REFLATION") return "Reflation (growth↑ inflation↑)"
  if (code === "DISINFLATION") return "Disinflationary Growth (growth↑ inflation↓)"
  if (code === "STAGFLATION") return "Stagflation (growth↓ inflation↑)"
  return "Deflationary Contraction (growth↓ inflation↓)"
}

function scoreToVerdict(score: number): WhatIfVerdict {
  if (score >= 20) return "TAILWIND"
  if (score <= -20) return "HEADWIND"
  return "MIXED"
}

export function simulateWhatIfMacroShock(input: {
  readonly shocks: WhatIfShockVector
  readonly multivariateMacroBetas: MultivariateMacroBetasResult
  readonly baseline?: WhatIfBaselineContext
  readonly portfolioWeights?: Readonly<Record<string, number>>
}): WhatIfShockSimulationResult {
  const { shocks, multivariateMacroBetas, baseline, portfolioWeights } = input
  const netLiqBaseB =
    baseline?.netLiqLevelB && Number.isFinite(baseline.netLiqLevelB) && baseline.netLiqLevelB > 100
      ? baseline.netLiqLevelB
      : 6000

  const dgs2Bp = typeof shocks.dgs2Bp === "number" && Number.isFinite(shocks.dgs2Bp) ? shocks.dgs2Bp : 0
  const t10yieBp =
    typeof shocks.t10yieBp === "number" && Number.isFinite(shocks.t10yieBp) ? shocks.t10yieBp : 0

  const factorDeltas: Record<QuantMacroFactor, number> = {
    DXY: roundVal(shocks.dxyPct, 4),
    DFII10: roundVal(shocks.dfii10Bp / 100, 4),
    DGS2: roundVal(dgs2Bp / 100, 4),
    T10YIE: roundVal(t10yieBp / 100, 4),
    HY_OAS: roundVal(shocks.hyOasBp / 100, 4),
    CL1: roundVal(shocks.oilPct, 4),
    VIX: roundVal(shocks.vixPts, 4),
    NET_LIQ: roundVal((shocks.netLiqB / netLiqBaseB) * 100, 4)
  }

  const basePillar = (id: PillarId): number => {
    const raw = baseline?.pillars?.[id]
    return typeof raw === "number" && Number.isFinite(raw) ? raw : 0
  }

  const rawDeltas: Record<PillarId, number> = {
    A: -(dgs2Bp / 50) * 0.75 - (shocks.dfii10Bp / 100) * 0.6,
    B: -(shocks.dfii10Bp / 50) * 0.8,
    C:
      -(Math.abs(shocks.oilPct) / 20) * 0.55 -
      (Math.max(0, shocks.oilPct) / 30) * 0.35 -
      (t10yieBp / 40) * 0.75,
    D:
      -(shocks.hyOasBp / 150) * 0.65 -
      Math.max(0, shocks.vixPts) / 20 * 0.3 -
      Math.max(0, shocks.oilPct) / 25 * 0.25 +
      (shocks.netLiqB / 500) * 0.15,
    E: (shocks.netLiqB / 200) * 0.85,
    F: -(shocks.hyOasBp / 100) * 0.75 - (shocks.vixPts / 15) * 0.45
  }

  const pillarMeta: readonly {
    readonly id: PillarId
    readonly label: string
    readonly mappingKind: WhatIfMappingKind
    readonly mappedFactors: readonly QuantMacroFactor[]
  }[] = [
    { id: "A", label: "Policy", mappingKind: "proxy", mappedFactors: ["DGS2", "DFII10"] },
    { id: "B", label: "RealYield", mappingKind: "direct", mappedFactors: ["DFII10"] },
    { id: "C", label: "Inflation", mappingKind: "proxy", mappedFactors: ["T10YIE", "CL1"] },
    { id: "D", label: "Growth", mappingKind: "proxy", mappedFactors: ["HY_OAS", "VIX", "CL1"] },
    { id: "E", label: "Liquidity", mappingKind: "direct", mappedFactors: ["NET_LIQ"] },
    { id: "F", label: "Stress", mappingKind: "direct", mappedFactors: ["HY_OAS", "VIX"] }
  ]

  const pillars: WhatIfPillarDelta[] = pillarMeta.map((m) => {
    const bZ = roundVal(basePillar(m.id), 3)
    const sZ = roundVal(clampVal(bZ + rawDeltas[m.id], -2.5, 2.5), 3)
    const dZ = roundVal(sZ - bZ, 3)
    return {
      id: m.id,
      label: m.label,
      mappingKind: m.mappingKind,
      mappedFactors: m.mappedFactors,
      baselineZ: bZ,
      deltaZ: dZ,
      simulatedZ: sZ
    }
  })

  const pillarMap = Object.fromEntries(pillars.map((p) => [p.id, p])) as Record<
    PillarId,
    WhatIfPillarDelta
  >

  const baseHeatZ =
    typeof baseline?.pillarCHeatZ === "number" && Number.isFinite(baseline.pillarCHeatZ)
      ? baseline.pillarCHeatZ
      : parseQuadrantCodeFromString(baseline?.quadrant) === "REFLATION" ||
          parseQuadrantCodeFromString(baseline?.quadrant) === "STAGFLATION"
        ? 0.35
        : -0.2
  const heatDelta =
    (shocks.oilPct / 15) * 0.85 + (t10yieBp / 35) * 0.75 - (shocks.hyOasBp / 250) * 0.4
  const simHeatZ = clampVal(baseHeatZ + heatDelta, -2.5, 2.5)

  const baselineQuadrantCode =
    parseQuadrantCodeFromString(baseline?.quadrant) ??
    classifyQuadrantCode(pillarMap.D.baselineZ, baseHeatZ)
  const simulatedQuadrantCode = classifyQuadrantCode(pillarMap.D.simulatedZ, simHeatZ)
  const quadrantShifted = simulatedQuadrantCode !== baselineQuadrantCode

  const simulatedPillarF = pillarMap.F.simulatedZ
  const baseG3 =
    typeof baseline?.g3Delta13wB === "number" && Number.isFinite(baseline.g3Delta13wB)
      ? baseline.g3Delta13wB
      : 0
  const simulatedG3Delta13wB = roundVal(baseG3 + shocks.netLiqB, 1)

  const baseEbp =
    typeof baseline?.ebpLevel === "number" && Number.isFinite(baseline.ebpLevel)
      ? baseline.ebpLevel
      : 0
  const simulatedEbp = roundVal(baseEbp + (shocks.hyOasBp / 100) * 0.45, 3)

  const baseHyOas =
    typeof baseline?.hyOasLevel === "number" && Number.isFinite(baseline.hyOasLevel)
      ? baseline.hyOasLevel
      : 3.3
  const simulatedHyOas = roundVal(Math.max(0.5, baseHyOas + shocks.hyOasBp / 100), 3)

  const rq03Active = simulatedPillarF <= -0.5 || simulatedG3Delta13wB < -150
  const rq02Active = simulatedQuadrantCode === "DEFLATION" || simulatedEbp >= 0.5
  const bis1380Active = shocks.oilPct >= 3 && simulatedHyOas >= 4.5

  const rq03CryptoVeto: WhatIfVetoSwitchState = {
    id: "RQ-03",
    active: rq03Active,
    labelId: "RQ-03 Crypto Veto",
    labelEn: "RQ-03 Crypto Veto",
    conditionDetail: `Pillar F ${simulatedPillarF.toFixed(2)} (≤ -0.50) | G3 Δ13w ${simulatedG3Delta13wB.toFixed(0)}B (< -150B)`,
    affectedSymbols: ["BTCUSD", "ETHUSD"]
  }

  const rq02MetalsDefensiveOverlay: WhatIfVetoSwitchState = {
    id: "RQ-02",
    active: rq02Active,
    labelId: "RQ-02 Metals Defensive Overlay",
    labelEn: "RQ-02 Metals Defensive Overlay",
    conditionDetail: `Quadrant ${simulatedQuadrantCode} | EBP ${simulatedEbp.toFixed(2)}pp (≥ 0.50)`,
    affectedSymbols: ["XAUUSD", "XAGUSD"]
  }

  const bis1380GoldDashForCashVeto: WhatIfVetoSwitchState = {
    id: "BIS-1380",
    active: bis1380Active,
    labelId: "BIS-1380 Gold Dash-for-Cash Veto",
    labelEn: "BIS-1380 Gold Dash-for-Cash Veto",
    conditionDetail: `Oil ${shocks.oilPct >= 0 ? "+" : ""}${shocks.oilPct.toFixed(1)}% (≥ 3%) & HY OAS ${simulatedHyOas.toFixed(2)}% (≥ 4.5%)`,
    affectedSymbols: ["XAUUSD", "XAGUSD"]
  }

  const factorList = multivariateMacroBetas.factors
  let portfolioSimulatedPnlPct = 0
  let grossPortfolioWeight = 0
  let flippedCount = 0
  let betaGuardrailCount = 0

  const assets: WhatIfAssetSimulationRow[] = multivariateMacroBetas.assets.map((sym, rowIdx) => {
    const betaRow = multivariateMacroBetas.matrix[rowIdx] ?? []
    const r2Val = multivariateMacroBetas.r2ByAsset[sym] ?? null
    const nVal = multivariateMacroBetas.nByAsset[sym] ?? 0
    const factorContributions: Record<string, number> = {}
    const betaAdjustments: WhatIfBetaAdjustment[] = []
    let simRet = 0

    for (let fIdx = 0; fIdx < factorList.length; fIdx += 1) {
      const fName = factorList[fIdx] as QuantMacroFactor
      const rawBeta = betaRow[fIdx]
      const guarded = applyEconomicBetaGuardrail(sym, fName, rawBeta, r2Val, nVal)
      if (guarded.adjustment) {
        betaAdjustments.push(guarded.adjustment)
        betaGuardrailCount += 1
      }
      const delta = factorDeltas[fName] ?? 0
      const contrib = guarded.effectiveBeta * delta
      factorContributions[fName] = roundVal(contrib, 4)
      simRet += contrib
    }

    const simulatedReturnPct = roundVal(simRet, 3)
    const baseAsset = baseline?.assetBaselines?.[sym]
    const baselineScore = baseAsset?.score ?? 0
    const baselineVerdict: WhatIfVerdict = baseAsset?.verdict ?? scoreToVerdict(baselineScore)
    const group = baseAsset?.group ?? DEFAULT_ASSET_GROUPS[sym] ?? "OTHER"

    const activeVetoes: ("RQ-03" | "RQ-02" | "BIS-1380")[] = []
    let simulatedScore = roundVal(clampVal(baselineScore + simulatedReturnPct * 12, -100, 100), 1)

    if ((sym === "BTCUSD" || sym === "ETHUSD") && rq03Active) {
      activeVetoes.push("RQ-03")
      simulatedScore = Math.min(simulatedScore, -35)
    }
    if ((sym === "XAUUSD" || sym === "XAGUSD") && rq02Active) {
      activeVetoes.push("RQ-02")
      if (!bis1380Active) {
        simulatedScore = Math.max(simulatedScore, 22)
      }
    }
    if ((sym === "XAUUSD" || sym === "XAGUSD") && bis1380Active) {
      activeVetoes.push("BIS-1380")
      simulatedScore = Math.min(simulatedScore, -15)
    }

    const simulatedVerdict = scoreToVerdict(simulatedScore)
    const verdictFlipped = simulatedVerdict !== baselineVerdict
    if (verdictFlipped) flippedCount += 1

    const weightRaw = portfolioWeights?.[sym] ?? 0
    const portfolioWeight = Number.isFinite(weightRaw) ? roundVal(weightRaw, 4) : 0
    const portfolioContributionPct = roundVal(portfolioWeight * simulatedReturnPct, 3)
    portfolioSimulatedPnlPct += portfolioContributionPct
    grossPortfolioWeight += Math.abs(portfolioWeight)

    return {
      symbol: sym,
      group,
      simulatedReturnPct,
      factorContributions,
      betaAdjustments,
      r2: r2Val,
      n: nVal,
      baselineScore,
      simulatedScore,
      baselineVerdict,
      simulatedVerdict,
      verdictFlipped,
      activeVetoes,
      portfolioWeight,
      portfolioContributionPct
    }
  })

  return {
    shocks,
    factorDeltas,
    pillars,
    baselineQuadrantCode,
    simulatedQuadrantCode,
    baselineQuadrantLabel: baseline?.quadrant || formatQuadrantLabel(baselineQuadrantCode),
    simulatedQuadrantLabel: formatQuadrantLabel(simulatedQuadrantCode),
    quadrantShifted,
    vetoes: {
      rq03CryptoVeto,
      rq02MetalsDefensiveOverlay,
      bis1380GoldDashForCashVeto
    },
    simulatedMetrics: {
      pillarF: simulatedPillarF,
      g3Delta13wB: simulatedG3Delta13wB,
      ebpLevel: simulatedEbp,
      hyOasLevel: simulatedHyOas,
      oilShockPct: shocks.oilPct
    },
    assets,
    portfolioSimulatedPnlPct: roundVal(portfolioSimulatedPnlPct, 3),
    grossPortfolioWeight: roundVal(grossPortfolioWeight, 4),
    flippedCount,
    betaGuardrailCount
  }
}
