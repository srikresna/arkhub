import {
  computeAutoFxNotionalUsd,
  QUANT_CORE_ASSETS,
  resolveCanonicalContractMultiplier,
  type PillarId,
  type WhatIfShockVector
} from "@phark/shared"
import type { CrmTradeJournalItem, WatchMacroResponse } from "@/lib/api"

export interface CrmSymbolAlias {
  readonly asset: string
  readonly sign: 1 | -1
}

export const CRM_SYMBOL_ALIASES: Readonly<Record<string, CrmSymbolAlias>> = {
  "GC1!": { asset: "XAUUSD", sign: 1 },
  GC1: { asset: "XAUUSD", sign: 1 },
  "MGC1!": { asset: "XAUUSD", sign: 1 },
  GOLD: { asset: "XAUUSD", sign: 1 },
  XAU: { asset: "XAUUSD", sign: 1 },
  "SI1!": { asset: "XAGUSD", sign: 1 },
  SI1: { asset: "XAGUSD", sign: 1 },
  SILVER: { asset: "XAGUSD", sign: 1 },
  "HG1!": { asset: "HG1", sign: 1 },
  COPPER: { asset: "HG1", sign: 1 },
  "CL1!": { asset: "CL1", sign: 1 },
  WTI: { asset: "CL1", sign: 1 },
  USOIL: { asset: "CL1", sign: 1 },
  "BZ1!": { asset: "BZ1", sign: 1 },
  BRENT: { asset: "BZ1", sign: 1 },
  UKOIL: { asset: "BZ1", sign: 1 },
  "ES1!": { asset: "ES1", sign: 1 },
  "MES1!": { asset: "ES1", sign: 1 },
  SPX: { asset: "ES1", sign: 1 },
  SPY: { asset: "ES1", sign: 1 },
  US500: { asset: "ES1", sign: 1 },
  "NQ1!": { asset: "NQ1", sign: 1 },
  "MNQ1!": { asset: "NQ1", sign: 1 },
  NAS100: { asset: "NQ1", sign: 1 },
  NDX: { asset: "NQ1", sign: 1 },
  QQQ: { asset: "NQ1", sign: 1 },
  "YM1!": { asset: "YM1", sign: 1 },
  "MYM1!": { asset: "YM1", sign: 1 },
  US30: { asset: "YM1", sign: 1 },
  DJIA: { asset: "YM1", sign: 1 },
  "DX1!": { asset: "DXY", sign: 1 },
  DX1: { asset: "DXY", sign: 1 },
  "6E1!": { asset: "EURUSD", sign: 1 },
  "6E1": { asset: "EURUSD", sign: 1 },
  "6B1!": { asset: "GBPUSD", sign: 1 },
  "6B1": { asset: "GBPUSD", sign: 1 },
  "6A1!": { asset: "AUDUSD", sign: 1 },
  "6A1": { asset: "AUDUSD", sign: 1 },
  "6J1!": { asset: "USDJPY", sign: -1 },
  "6J1": { asset: "USDJPY", sign: -1 },
  JPYUSD: { asset: "USDJPY", sign: -1 },
  "6C1!": { asset: "USDCAD", sign: -1 },
  "6C1": { asset: "USDCAD", sign: -1 },
  CADUSD: { asset: "USDCAD", sign: -1 },
  "6S1!": { asset: "USDCHF", sign: -1 },
  "6S1": { asset: "USDCHF", sign: -1 },
  CHFUSD: { asset: "USDCHF", sign: -1 },
  "BTCUSDT.P": { asset: "BTCUSD", sign: 1 },
  BTCUSDT: { asset: "BTCUSD", sign: 1 },
  "BTC/USDT": { asset: "BTCUSD", sign: 1 },
  "BTCUSD.P": { asset: "BTCUSD", sign: 1 },
  "BTC1!": { asset: "BTCUSD", sign: 1 },
  "MBT1!": { asset: "BTCUSD", sign: 1 },
  "ETHUSDT.P": { asset: "ETHUSD", sign: 1 },
  ETHUSDT: { asset: "ETHUSD", sign: 1 },
  "ETH/USDT": { asset: "ETHUSD", sign: 1 },
  "ETHUSD.P": { asset: "ETHUSD", sign: 1 },
  "ETH1!": { asset: "ETHUSD", sign: 1 },
  "MET1!": { asset: "ETHUSD", sign: 1 }
}

const CORE_SET = new Set<string>(QUANT_CORE_ASSETS)

export function resolveCrmSymbolMapping(raw: string): CrmSymbolAlias {
  const upper = raw.trim().toUpperCase()
  const mapped = CRM_SYMBOL_ALIASES[upper]
  if (mapped) return mapped
  return { asset: upper, sign: 1 }
}

export function normalizeCoreSymbolWithSign(raw: string): CrmSymbolAlias | null {
  const upper = raw.trim().toUpperCase()
  if (CORE_SET.has(upper)) return { asset: upper, sign: 1 }
  const mapped = CRM_SYMBOL_ALIASES[upper]
  return mapped && CORE_SET.has(mapped.asset) ? mapped : null
}

export function normalizeCoreSymbol(raw: string): string | null {
  return normalizeCoreSymbolWithSign(raw)?.asset ?? null
}

export interface CrmWeightResolution {
  readonly weights: Readonly<Record<string, number>>
  readonly mode: "none" | "notional" | "risk" | "equal_1r"
  readonly matchedCount: number
  readonly totalOpenCount: number
  readonly fallbackCount: number
  readonly droppedCount: number
}

function medianPositive(values: readonly number[]): number | null {
  const sorted = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  if (sorted.length === 0) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function resolveWeightsFromCrmTrades(
  openTrades: readonly CrmTradeJournalItem[],
  spotPriceMap?: Readonly<Record<string, number>> | null
): CrmWeightResolution {
  const matched = openTrades
    .map((tr) => {
      const mapping = normalizeCoreSymbolWithSign(tr.symbol)
      if (!mapping) return null
      const tradeDirSign: 1 | -1 = tr.direction === "short" ? -1 : 1
      const effectiveSign: 1 | -1 = (tradeDirSign * mapping.sign) as 1 | -1
      return { tr, sym: mapping.asset, sign: effectiveSign, symbolSign: mapping.sign }
    })
    .filter(
      (
        item
      ): item is {
        readonly tr: CrmTradeJournalItem
        readonly sym: string
        readonly sign: 1 | -1
        readonly symbolSign: 1 | -1
      } => item !== null
    )

  if (matched.length === 0) {
    return {
      weights: {},
      mode: "none",
      matchedCount: 0,
      totalOpenCount: openTrades.length,
      fallbackCount: 0,
      droppedCount: 0
    }
  }

  const rows = matched.map(({ tr, sym, sign, symbolSign }) => {
    const explicit =
      typeof tr.notionalValue === "number" && Number.isFinite(tr.notionalValue) && tr.notionalValue > 0
        ? tr.notionalValue
        : null
    const mult = resolveCanonicalContractMultiplier(tr.symbol, tr.contractMultiplier)
    const derived =
      explicit ??
      (typeof tr.entryPrice === "number" &&
      Number.isFinite(tr.entryPrice) &&
      tr.entryPrice > 0 &&
      typeof tr.positionSize === "number" &&
      Number.isFinite(tr.positionSize) &&
      tr.positionSize > 0
        ? symbolSign === -1
          ? tr.entryPrice * tr.positionSize * mult
          : computeAutoFxNotionalUsd(tr.symbol, tr.entryPrice, tr.positionSize, mult, null, spotPriceMap)
        : null)
    const risk =
      typeof tr.riskAmount === "number" && Number.isFinite(tr.riskAmount) && tr.riskAmount > 0
        ? tr.riskAmount
        : null
    return { sym, sign, notional: derived, risk }
  })

  const knownNotionals = rows
    .map((r) => r.notional)
    .filter((v): v is number => v !== null)

  if (knownNotionals.length > 0) {
    const ratios = rows
      .filter((r): r is typeof r & { readonly notional: number; readonly risk: number } =>
        r.notional !== null && r.risk !== null
      )
      .map((r) => r.notional / r.risk)
    const medianNotionalPerRisk = medianPositive(ratios)
    const fallbackNotionalUnit = medianPositive(knownNotionals) ?? knownNotionals[0]
    let fallbackCount = 0
    let droppedCount = 0

    const resolved = rows.map((r) => {
      if (r.notional !== null) return { ...r, val: r.notional }
      if (r.risk !== null && medianNotionalPerRisk !== null) {
        fallbackCount += 1
        return { ...r, val: r.risk * medianNotionalPerRisk }
      }
      if (fallbackNotionalUnit > 0) {
        fallbackCount += 1
        return { ...r, val: fallbackNotionalUnit }
      }
      droppedCount += 1
      return { ...r, val: null as number | null }
    })

    const gross = resolved.reduce((acc, r) => acc + (r.val ?? 0), 0)
    if (gross > 0) {
      const weights: Record<string, number> = {}
      for (const r of resolved) {
        if (r.val === null) continue
        weights[r.sym] = Number(((weights[r.sym] ?? 0) + (r.sign * r.val) / gross).toFixed(4))
      }
      return {
        weights,
        mode: "notional",
        matchedCount: matched.length,
        totalOpenCount: openTrades.length,
        fallbackCount,
        droppedCount
      }
    }
  }

  const knownRisks = rows.map((r) => r.risk).filter((v): v is number => v !== null)
  if (knownRisks.length > 0) {
    const fallbackRiskUnit = medianPositive(knownRisks) ?? knownRisks[0]
    let fallbackCount = 0
    let droppedCount = 0

    const resolved = rows.map((r) => {
      if (r.risk !== null) return { ...r, val: r.risk }
      if (fallbackRiskUnit > 0) {
        fallbackCount += 1
        return { ...r, val: fallbackRiskUnit }
      }
      droppedCount += 1
      return { ...r, val: null as number | null }
    })

    const grossRisk = resolved.reduce((acc, r) => acc + (r.val ?? 0), 0)
    if (grossRisk > 0) {
      const weights: Record<string, number> = {}
      for (const r of resolved) {
        if (r.val === null) continue
        weights[r.sym] = Number(((weights[r.sym] ?? 0) + (r.sign * r.val) / grossRisk).toFixed(4))
      }
      return {
        weights,
        mode: "risk",
        matchedCount: matched.length,
        totalOpenCount: openTrades.length,
        fallbackCount,
        droppedCount
      }
    }
  }

  const unit = 1 / matched.length
  const weights: Record<string, number> = {}
  for (const { sym, sign } of matched) {
    weights[sym] = Number(((weights[sym] ?? 0) + sign * unit).toFixed(4))
  }
  return {
    weights,
    mode: "equal_1r",
    matchedCount: matched.length,
    totalOpenCount: openTrades.length,
    fallbackCount: matched.length,
    droppedCount: 0
  }
}

export function extractBaselinePillars(
  regime: Record<string, unknown> | null | undefined
): Partial<Record<PillarId, number>> {
  const out: Partial<Record<PillarId, number>> = {}
  if (!regime) return out
  const rawPillars = (regime.pillars ??
    (regime.regime as Record<string, unknown> | undefined)?.pillars) as unknown
  if (Array.isArray(rawPillars)) {
    for (const p of rawPillars) {
      if (!p || typeof p !== "object") continue
      const rec = p as Record<string, unknown>
      const id = String(rec.id ?? rec.block ?? "")
        .replace(/^PILLAR_/i, "")
        .toUpperCase() as PillarId
      const val =
        typeof rec.z === "number" ? rec.z : typeof rec.value === "number" ? rec.value : null
      if (val !== null && Number.isFinite(val)) out[id] = val
    }
  } else if (rawPillars && typeof rawPillars === "object") {
    for (const id of ["A", "B", "C", "D", "E", "F"] as const) {
      const entry = (rawPillars as Record<string, unknown>)[id]
      if (typeof entry === "number" && Number.isFinite(entry)) out[id] = entry
      else if (entry && typeof entry === "object") {
        const rec = entry as Record<string, unknown>
        const val =
          typeof rec.z === "number" ? rec.z : typeof rec.value === "number" ? rec.value : null
        if (val !== null && Number.isFinite(val)) out[id] = val
      }
    }
  }
  return out
}

export function extractLivePillarCHeatZ(
  regime: Record<string, unknown> | null | undefined
): number | null {
  if (!regime) return null
  const quad = regime.quadrant as Record<string, unknown> | undefined
  if (quad) {
    if (typeof quad.heat_z === "number" && Number.isFinite(quad.heat_z)) return quad.heat_z
    if (typeof quad.inflation_heat === "number" && Number.isFinite(quad.inflation_heat)) {
      return quad.inflation_heat
    }
  }
  const rawPillars = (regime.pillars ??
    (regime.regime as Record<string, unknown> | undefined)?.pillars) as unknown
  if (Array.isArray(rawPillars)) {
    const pC = rawPillars.find((p) => {
      if (!p || typeof p !== "object") return false
      const rec = p as Record<string, unknown>
      const id = String(rec.id ?? rec.block ?? "")
        .replace(/^PILLAR_/i, "")
        .toUpperCase()
      return id === "C"
    }) as Record<string, unknown> | undefined
    if (pC) {
      if (typeof pC.heat_z === "number" && Number.isFinite(pC.heat_z)) return pC.heat_z
      const inp = pC.inputs as Record<string, unknown> | undefined
      if (typeof inp?.heat_z === "number" && Number.isFinite(inp.heat_z)) return inp.heat_z
    }
  } else if (rawPillars && typeof rawPillars === "object") {
    const pC = (rawPillars as Record<string, unknown>).C as Record<string, unknown> | undefined
    if (pC && typeof pC === "object") {
      if (typeof pC.heat_z === "number" && Number.isFinite(pC.heat_z)) return pC.heat_z
      const inp = pC.inputs as Record<string, unknown> | undefined
      if (typeof inp?.heat_z === "number" && Number.isFinite(inp.heat_z)) return inp.heat_z
    }
  }
  const pillars = extractBaselinePillars(regime)
  if (typeof pillars.C === "number" && Number.isFinite(pillars.C)) {
    return Number((-pillars.C).toFixed(4))
  }
  return null
}

export function extractLiveNetLiqLevelB(
  macroData: WatchMacroResponse | null | undefined
): number | null {
  const normalizeB = (v: unknown): number | null => {
    if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return null
    return v >= 1e5 ? v / 1000 : v
  }
  const liq = (macroData?.liquidity ?? null) as {
    readonly latest?: { readonly net_liquidity_b?: number | null; readonly net_liquidity?: number | null } | null
    readonly net_liquidity_b?: number | null
    readonly net_liquidity?: number | null
    readonly history?: readonly {
      readonly net_liquidity_b?: number | null
      readonly net_liquidity?: number | null
    }[]
  } | null

  const fromLatest = normalizeB(liq?.latest?.net_liquidity_b ?? liq?.latest?.net_liquidity)
  if (fromLatest !== null) return fromLatest

  const hist = liq?.history ?? []
  for (let i = hist.length - 1; i >= 0; i -= 1) {
    const val = normalizeB(hist[i]?.net_liquidity_b ?? hist[i]?.net_liquidity)
    if (val !== null) return val
  }

  const fromRoot = normalizeB(liq?.net_liquidity_b ?? liq?.net_liquidity)
  if (fromRoot !== null) return fromRoot

  const walclPts = macroData?.seriesBundles?.["FRED:WALCL"]?.points ?? []
  for (let i = walclPts.length - 1; i >= 0; i -= 1) {
    const val = normalizeB(walclPts[i]?.[1])
    if (val !== null) return val
  }
  return null
}

export interface WhatIfSliderSpec {
  readonly key: keyof WhatIfShockVector
  readonly label: string
  readonly unit: string
  readonly min: number
  readonly max: number
  readonly step: number
}

export const WHAT_IF_SLIDER_SPECS: readonly WhatIfSliderSpec[] = [
  { key: "dfii10Bp", label: "DFII10 Real Yield", unit: "bp", min: -100, max: 150, step: 5 },
  { key: "hyOasBp", label: "HY Credit OAS", unit: "bp", min: -150, max: 400, step: 10 },
  { key: "dxyPct", label: "DXY US Dollar", unit: "%", min: -6, max: 8, step: 0.5 },
  { key: "oilPct", label: "Oil / CL1 Crude", unit: "%", min: -25, max: 35, step: 1 },
  { key: "vixPts", label: "VIX Volatility", unit: "pts", min: -10, max: 35, step: 1 },
  { key: "netLiqB", label: "Net Liquidity", unit: "$B", min: -600, max: 600, step: 25 }
]
