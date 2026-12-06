import { asNum, asRec, asStr } from "./QuantGexProfileChart"

type Rec = Record<string, unknown>

export const ORDERED_ASSETS: readonly string[] = [
  "ES1",
  "NQ1",
  "YM1",
  "XAUUSD",
  "XAGUSD",
  "HG1",
  "CL1",
  "BZ1",
  "DXY",
  "EURUSD",
  "USDJPY",
  "GBPUSD",
  "AUDUSD",
  "BTCUSD",
  "ETHUSD"
]

export const ASSET_GROUP_MAP: Readonly<Record<string, string>> = {
  ES1: "INDICES",
  NQ1: "INDICES",
  YM1: "INDICES",
  XAUUSD: "METALS",
  XAGUSD: "METALS",
  HG1: "METALS",
  CL1: "ENERGY",
  BZ1: "ENERGY",
  DXY: "FX",
  EURUSD: "FX",
  USDJPY: "FX",
  GBPUSD: "FX",
  AUDUSD: "FX",
  BTCUSD: "CRYPTO",
  ETHUSD: "CRYPTO"
}

export interface NormalizedCtaRow {
  readonly symbol: string
  readonly group: string
  readonly close: number | null
  readonly compositeScore: number | null
  readonly state: string
  readonly h20: number | null
  readonly h50: number | null
  readonly h100: number | null
  readonly h200: number | null
  readonly pivotStrongShort: number | null
  readonly pivotShort: number | null
  readonly pivotFlat: number | null
  readonly pivotLong: number | null
  readonly pivotStrongLong: number | null
  readonly flatDistancePct: number | null
  readonly rv10Pct: number | null
  readonly rv20Pct: number | null
  readonly rv60Pct: number | null
  readonly rvMaxPct: number | null
  readonly targetVolPct: number | null
  readonly dominantWindow: string | null
  readonly leverage: number | null
  readonly maxLeverage: number | null
  readonly alreadyDeleveraging: boolean
  readonly triggerMove1dPct: number | null
  readonly deltaLeverage2Sigma: number | null
  readonly deltaLeverage3Sigma: number | null
}

export interface NormalizedExecRow {
  readonly symbol: string
  readonly group: string
  readonly close: number | null
  readonly atr14: number | null
  readonly atrPct: number | null
  readonly isOhlcTrueRange: boolean
  readonly stretch20Atr: number | null
  readonly stretch50Atr: number | null
  readonly stretch200Atr: number | null
  readonly bbWidth20Pct: number | null
  readonly bbWidth20Pctile: number | null
  readonly rv10To60Ratio: number | null
  readonly squeezeActive: boolean
  readonly pwh: number | null
  readonly pwl: number | null
  readonly pmh: number | null
  readonly pml: number | null
  readonly zeroGammaFlip: number | null
  readonly callWall: number | null
  readonly putWall: number | null
  readonly carryAnnPct: number | null
  readonly carrySource: string | null
  readonly carryToVolSharpe: number | null
}

export interface NormalizedRvRow {
  readonly pairId: string
  readonly label: string
  readonly category: string
  readonly spreadType: string
  readonly status: string
  readonly latestValue: number | null
  readonly volNeutralHedgeRatio: number | null
  readonly zScore252d: number | null
  readonly halfLife60d: number | null
  readonly meanReverting: boolean
  readonly momentum20d: number | null
  readonly momentumUnit: "%" | "bp"
  readonly volAdjCarry: number | null
  readonly signalState: string
  readonly currentFit: string
  readonly longLegA: readonly string[]
  readonly shortLegA: readonly string[]
}

export interface NormalizedRvBundle {
  readonly currentQuadrant: string
  readonly okCount: number
  readonly totalPairs: number
  readonly pairs: readonly NormalizedRvRow[]
}

export function fmtSigned(v: number | null, d = 2, suffix = ""): string {
  if (v === null) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(d)}${suffix}`
}

export function trendBadgeVariant(state: string): "profit" | "loss" | "warn" | "secondary" {
  const up = state.toUpperCase()
  if (up === "STRONG_LONG" || up === "LONG") return "profit"
  if (up === "STRONG_SHORT" || up === "SHORT") return "loss"
  return "secondary"
}

export function humanizeTrendState(state: string, isId: boolean): string {
  const map: Record<string, [string, string]> = {
    STRONG_LONG: ["Strong Long", "Long Kuat"],
    LONG: ["Long", "Long"],
    NEUTRAL: ["Neutral", "Netral"],
    SHORT: ["Short", "Short"],
    STRONG_SHORT: ["Strong Short", "Short Kuat"],
    UNAVAILABLE: ["N/A", "N/A"]
  }
  const hit = map[state.toUpperCase()]
  return hit ? (isId ? hit[1] : hit[0]) : state
}

export function humanizeRvSignal(
  state: string,
  isId: boolean
): { readonly text: string; readonly variant: "profit" | "loss" | "warn" | "secondary" } {
  const up = state.toUpperCase()
  if (up === "RICH_MEAN_REVERT") {
    return { text: isId ? "Mahal · Mean-Rev" : "Rich · Mean-Rev", variant: "loss" }
  }
  if (up === "CHEAP_MEAN_REVERT") {
    return { text: isId ? "Murah · Mean-Rev" : "Cheap · Mean-Rev", variant: "profit" }
  }
  if (up === "TRENDING_RICH") {
    return { text: isId ? "Tren Mahal" : "Trending Rich", variant: "warn" }
  }
  if (up === "TRENDING_CHEAP") {
    return { text: isId ? "Tren Murah" : "Trending Cheap", variant: "warn" }
  }
  return { text: isId ? "Netral" : "Neutral", variant: "secondary" }
}

export function humanizeDalioFit(
  fit: string,
  isId: boolean
): { readonly text: string; readonly variant: "profit" | "loss" | "secondary" } {
  const up = fit.toUpperCase()
  if (up === "LONG_LEG_A_FAVORED") return { text: "Long Leg A", variant: "profit" }
  if (up === "SHORT_LEG_A_FAVORED") return { text: "Short Leg A", variant: "loss" }
  return { text: isId ? "Netral" : "Neutral", variant: "secondary" }
}

export function normalizeCtaRows(
  cta: Rec | null | undefined,
  assets: Rec | null | undefined,
  executionLadder: Rec | null | undefined
): readonly NormalizedCtaRow[] {
  const ctaRec = asRec(cta)
  const assetsRec = asRec(assets)
  const execRec = asRec(executionLadder)
  const keys = new Set<string>([
    ...ORDERED_ASSETS,
    ...Object.keys(ctaRec ?? {}),
    ...Object.keys(assetsRec ?? {})
  ])
  const out: NormalizedCtaRow[] = []
  for (const sym of keys) {
    const aNode = asRec(assetsRec?.[sym])
    const cWrap = asRec(ctaRec?.[sym])
    const cNode = asRec(cWrap?.cta ?? aNode?.cta)
    const vNode = asRec(cWrap?.volControl ?? aNode?.volControl)
    const eNode = asRec(execRec?.[sym] ?? aNode?.execution)
    if (!cNode && !vNode) continue
    const horizons = asRec(cNode?.horizons)
    const piv = asRec(cNode?.pivots ?? cNode?.nextDayPivots)
    out.push({
      symbol: sym,
      group: asStr(aNode?.group) ?? ASSET_GROUP_MAP[sym] ?? "OTHER",
      close: asNum(eNode?.close),
      compositeScore: asNum(cNode?.compositeScore),
      state: asStr(cNode?.state ?? cNode?.trendState) ?? "UNAVAILABLE",
      h20: asNum(horizons?.["20D"]),
      h50: asNum(horizons?.["50D"]),
      h100: asNum(horizons?.["100D"]),
      h200: asNum(horizons?.["200D"]),
      pivotStrongShort: asNum(piv?.fullShort ?? piv?.strongShort),
      pivotShort: asNum(piv?.halfShort ?? piv?.short),
      pivotFlat: asNum(piv?.flat),
      pivotLong: asNum(piv?.halfLong ?? piv?.long),
      pivotStrongLong: asNum(piv?.fullLong ?? piv?.strongLong),
      flatDistancePct: asNum(cNode?.flatDistancePct),
      rv10Pct: asNum(vNode?.rv10Pct),
      rv20Pct: asNum(vNode?.rv20Pct),
      rv60Pct: asNum(vNode?.rv60Pct),
      rvMaxPct: asNum(vNode?.rvMaxPct ?? vNode?.activeRvPct),
      targetVolPct: asNum(vNode?.targetVolPct),
      dominantWindow: asStr(vNode?.dominantWindow),
      leverage: asNum(vNode?.leverage),
      maxLeverage: asNum(vNode?.maxLeverage),
      alreadyDeleveraging: Boolean(vNode?.alreadyDeleveraging),
      triggerMove1dPct: asNum(vNode?.triggerMove1dPct ?? vNode?.deleverTrigger1dAbsPct),
      deltaLeverage2Sigma: asNum(vNode?.deltaLeverage2Sigma),
      deltaLeverage3Sigma: asNum(vNode?.deltaLeverage3Sigma)
    })
  }
  return out
}

export function normalizeExecRows(
  executionLadder: Rec | null | undefined,
  assets: Rec | null | undefined
): readonly NormalizedExecRow[] {
  const execRec = asRec(executionLadder)
  const assetsRec = asRec(assets)
  const keys = new Set<string>([
    ...ORDERED_ASSETS,
    ...Object.keys(execRec ?? {}),
    ...Object.keys(assetsRec ?? {})
  ])
  const out: NormalizedExecRow[] = []
  for (const sym of keys) {
    const aNode = asRec(assetsRec?.[sym])
    const eNode = asRec(execRec?.[sym] ?? aNode?.execution)
    if (!eNode) continue
    const lv = asRec(eNode.levels ?? eNode.structuralLevels)
    out.push({
      symbol: sym,
      group: asStr(aNode?.group) ?? ASSET_GROUP_MAP[sym] ?? "OTHER",
      close: asNum(eNode.close),
      atr14: asNum(eNode.atr14),
      atrPct: asNum(eNode.atrPct),
      isOhlcTrueRange: Boolean(eNode.isOhlcTrueRange ?? eNode.atrUsesOhlc),
      stretch20Atr: asNum(eNode.stretch20Atr),
      stretch50Atr: asNum(eNode.stretch50Atr),
      stretch200Atr: asNum(eNode.stretch200Atr),
      bbWidth20Pct: asNum(eNode.bbWidth20Pct),
      bbWidth20Pctile: asNum(eNode.bbWidth20Pctile),
      rv10To60Ratio: asNum(eNode.rv10To60Ratio),
      squeezeActive: Boolean(eNode.squeezeActive),
      pwh: asNum(lv?.pwh),
      pwl: asNum(lv?.pwl),
      pmh: asNum(lv?.pmh),
      pml: asNum(lv?.pml),
      zeroGammaFlip: asNum(lv?.zeroGammaFlip),
      callWall: asNum(lv?.callWall),
      putWall: asNum(lv?.putWall),
      carryAnnPct: asNum(eNode.carryAnnPct),
      carrySource: asStr(eNode.carrySource),
      carryToVolSharpe: asNum(eNode.carryToVolSharpe)
    })
  }
  return out
}

export function normalizeRvMatrix(rvMatrix: Rec | null | undefined): NormalizedRvBundle {
  const rec = asRec(rvMatrix)
  const rawPairs = Array.isArray(rec?.pairs) ? rec.pairs : []
  const pairs: NormalizedRvRow[] = rawPairs
    .map((item): NormalizedRvRow | null => {
      const p = asRec(item)
      if (!p) return null
      const spreadType = asStr(p.spreadType) ?? "log_ratio"
      const isBp = spreadType === "rate_spread_bp"
      const aff = asRec(p.dalioQuadrantAffinity)
      return {
        pairId: asStr(p.pairId) ?? "PAIR",
        label: asStr(p.label) ?? "",
        category: asStr(p.category) ?? "OTHER",
        spreadType,
        status: asStr(p.status) ?? "unavailable",
        latestValue: asNum(p.latestValue),
        volNeutralHedgeRatio: asNum(p.volNeutralHedgeRatio),
        zScore252d: asNum(p.zScore252d),
        halfLife60d: asNum(p.halfLife60d),
        meanReverting: Boolean(p.meanReverting),
        momentum20d: isBp ? asNum(p.momentum20dBp) : asNum(p.momentum20dPct),
        momentumUnit: (isBp ? "bp" : "%") as "%" | "bp",
        volAdjCarry: asNum(p.volAdjCarry),
        signalState: asStr(p.signalState) ?? "UNAVAILABLE",
        currentFit: asStr(aff?.currentFit) ?? "NEUTRAL",
        longLegA: Array.isArray(aff?.longLegA) ? aff.longLegA.map(String) : [],
        shortLegA: Array.isArray(aff?.shortLegA) ? aff.shortLegA.map(String) : []
      }
    })
    .filter((x): x is NormalizedRvRow => x !== null)
  return {
    currentQuadrant: asStr(rec?.currentQuadrant) ?? "UNKNOWN",
    okCount: asNum(rec?.okCount) ?? pairs.filter((p) => p.status === "ok").length,
    totalPairs: asNum(rec?.totalPairs) ?? pairs.length,
    pairs
  }
}
