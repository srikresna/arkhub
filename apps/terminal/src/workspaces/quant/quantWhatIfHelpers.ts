import {
  QUANT_CORE_ASSETS,
  type PillarId,
  type WhatIfShockVector
} from "@phark/shared"
import type { CrmTradeJournalItem } from "@/lib/api"

const CRM_SYMBOL_ALIASES: Readonly<Record<string, string>> = {
  "GC1!": "XAUUSD",
  GC1: "XAUUSD",
  GOLD: "XAUUSD",
  "SI1!": "XAGUSD",
  SI1: "XAGUSD",
  SILVER: "XAGUSD",
  "HG1!": "HG1",
  "CL1!": "CL1",
  "BZ1!": "BZ1",
  "ES1!": "ES1",
  "NQ1!": "NQ1",
  NAS100: "NQ1",
  "YM1!": "YM1",
  "6E1!": "EURUSD",
  "6B1!": "GBPUSD",
  "6J1!": "USDJPY",
  "BTCUSDT.P": "BTCUSD",
  BTCUSDT: "BTCUSD",
  "ETHUSDT.P": "ETHUSD",
  ETHUSDT: "ETHUSD"
}

const CORE_SET = new Set<string>(QUANT_CORE_ASSETS)

export function normalizeCoreSymbol(raw: string): string | null {
  const upper = raw.trim().toUpperCase()
  if (CORE_SET.has(upper)) return upper
  const mapped = CRM_SYMBOL_ALIASES[upper]
  return mapped && CORE_SET.has(mapped) ? mapped : null
}

export interface CrmWeightResolution {
  readonly weights: Readonly<Record<string, number>>
  readonly mode: "none" | "notional" | "risk" | "equal_1r"
  readonly matchedCount: number
  readonly totalOpenCount: number
}

export function resolveWeightsFromCrmTrades(
  openTrades: readonly CrmTradeJournalItem[]
): CrmWeightResolution {
  const matched = openTrades
    .map((tr) => ({ tr, sym: normalizeCoreSymbol(tr.symbol) }))
    .filter(
      (item): item is { readonly tr: CrmTradeJournalItem; readonly sym: string } =>
        item.sym !== null
    )

  if (matched.length === 0) {
    return { weights: {}, mode: "none", matchedCount: 0, totalOpenCount: openTrades.length }
  }

  const notionals = matched.map(({ tr, sym }) => {
    const sign = tr.direction === "short" ? -1 : 1
    const explicit =
      typeof tr.notionalValue === "number" && tr.notionalValue > 0 ? tr.notionalValue : null
    const derived =
      explicit ??
      (typeof tr.entryPrice === "number" &&
      tr.entryPrice > 0 &&
      typeof tr.positionSize === "number" &&
      tr.positionSize > 0
        ? tr.entryPrice *
          tr.positionSize *
          (tr.contractMultiplier && tr.contractMultiplier > 0 ? tr.contractMultiplier : 1)
        : null)
    return { sym, sign, val: derived }
  })

  if (notionals.some((n) => n.val !== null)) {
    const gross = notionals.reduce((acc, n) => acc + (n.val ?? 0), 0)
    if (gross > 0) {
      const weights: Record<string, number> = {}
      for (const n of notionals) {
        if (n.val === null) continue
        weights[n.sym] = Number(((weights[n.sym] ?? 0) + (n.sign * n.val) / gross).toFixed(4))
      }
      return {
        weights,
        mode: "notional",
        matchedCount: matched.length,
        totalOpenCount: openTrades.length
      }
    }
  }

  const risks = matched.map(({ tr, sym }) => ({
    sym,
    sign: tr.direction === "short" ? -1 : 1,
    val: typeof tr.riskAmount === "number" && tr.riskAmount > 0 ? tr.riskAmount : null
  }))

  if (risks.some((r) => r.val !== null)) {
    const grossRisk = risks.reduce((acc, r) => acc + (r.val ?? 0), 0)
    if (grossRisk > 0) {
      const weights: Record<string, number> = {}
      for (const r of risks) {
        if (r.val === null) continue
        weights[r.sym] = Number(((weights[r.sym] ?? 0) + (r.sign * r.val) / grossRisk).toFixed(4))
      }
      return {
        weights,
        mode: "risk",
        matchedCount: matched.length,
        totalOpenCount: openTrades.length
      }
    }
  }

  const unit = 1 / matched.length
  const weights: Record<string, number> = {}
  for (const { tr, sym } of matched) {
    const sign = tr.direction === "short" ? -1 : 1
    weights[sym] = Number(((weights[sym] ?? 0) + sign * unit).toFixed(4))
  }
  return {
    weights,
    mode: "equal_1r",
    matchedCount: matched.length,
    totalOpenCount: openTrades.length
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
