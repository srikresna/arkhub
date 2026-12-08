import { normalizeCrmSymbolWithSign } from "./watchCanonicalSizing"
import { meanOf, quantileSorted, roundTo } from "./watchQuantMatrix"

export interface CroUpcomingEventInput {
  readonly id?: string
  readonly title: string
  readonly eventType?: string
  readonly scheduledAtUtc?: string | null
  readonly hoursUntil: number
  readonly impact?: string | null
  readonly sigmaJByAssetPct: Readonly<Record<string, number>>
}

export interface CroHorizonVarMetrics {
  readonly horizonDays: 5 | 20
  readonly historicalMethod: "rolling_window" | "sqrt_h_scaled"
  readonly historicalVar95Pct: number | null
  readonly historicalVar99Pct: number | null
  readonly historicalEs95Pct: number | null
  readonly historicalEs99Pct: number | null
  readonly historicalVar95Usd: number | null
  readonly historicalVar99Usd: number | null
  readonly historicalEs95Usd: number | null
  readonly historicalEs99Usd: number | null
  readonly parametricVar95Pct: number
  readonly parametricVar99Pct: number
  readonly parametricEs95Pct: number
  readonly parametricEs99Pct: number
  readonly parametricVar95Usd: number
  readonly parametricVar99Usd: number
  readonly parametricEs95Usd: number
  readonly parametricEs99Usd: number
}

export interface CroEventShockItem {
  readonly id: string
  readonly title: string
  readonly eventType: string
  readonly scheduledAtUtc: string | null
  readonly hoursUntil: number
  readonly corrAdjustedRiskPct: number
  readonly corrAdjustedRiskUsd: number
  readonly worstCaseRiskPct: number
  readonly worstCaseRiskUsd: number
  readonly assetShocks: readonly {
    readonly symbol: string
    readonly sigmaJPct: number
    readonly equityShockPct: number
    readonly shockUsd: number
  }[]
}

export interface CroPortfolioEventVar {
  readonly windowHours: number
  readonly eventCount: number
  readonly totalEventVarPct: number
  readonly totalEventVarUsd: number
  readonly worstCaseEventVarPct: number
  readonly worstCaseEventVarUsd: number
  readonly events: readonly CroEventShockItem[]
}

export const CRO_Z_95 = 1.6448536
export const CRO_Z_99 = 2.3263479
export const CRO_ES_95 = 2.0627128
export const CRO_ES_99 = 2.6652142
const DJKS_ABS_MOVE_FACTOR = Math.sqrt(2 / Math.PI)

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function asFiniteNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

function parseUtcTimestampMs(raw: string): number {
  const trimmed = raw.trim()
  if (!trimmed) return Number.NaN
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(trimmed)) {
    return Date.parse(`${trimmed.replace(" ", "T")}Z`)
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(trimmed)) {
    return Date.parse(`${trimmed}Z`)
  }
  return Date.parse(trimmed)
}

function extractSigmaJPctFromRecord(obj: Record<string, unknown> | null): number | null {
  if (!obj) return null
  const directPct = asFiniteNum(obj.sigmaJPct ?? obj.sigma_j_pct)
  if (directPct !== null && directPct > 0) return directPct
  const decimalSigmaJ = asFiniteNum(obj.sigmaJ ?? obj.sigma_j)
  if (decimalSigmaJ !== null && decimalSigmaJ > 0) return decimalSigmaJ * 100
  const expectedAbsPct = asFiniteNum(obj.expectedAbsMovePct ?? obj.expected_abs_move_pct)
  if (expectedAbsPct !== null && expectedAbsPct > 0) return expectedAbsPct / DJKS_ABS_MOVE_FACTOR
  const legacyPct = asFiniteNum(
    obj.impliedMovePct ?? obj.implied_move_pct ?? obj.eventMovePct ?? obj.move_pct ?? obj.expectedMovePct
  )
  return legacyPct !== null && legacyPct > 0 ? legacyPct : null
}

const SPOT_MAX_LOSS_PCT = 99.9

function isUnleveredLongOnlySpot(weights: readonly number[]): boolean {
  if (weights.length === 0) return false
  let sum = 0
  for (const w of weights) {
    if (!Number.isFinite(w) || w < -1e-9) return false
    sum += w
  }
  return sum > 0 && sum <= 1 + 1e-9
}

function capLossPct(lossPct: number, unleveredSpot: boolean): number {
  const nonNeg = Math.max(0, lossPct)
  return roundTo(unleveredSpot ? Math.min(SPOT_MAX_LOSS_PCT, nonNeg) : nonNeg, 3)
}

export function computeCroHorizonVar(input: {
  readonly horizonDays: 5 | 20
  readonly equityWeights: readonly number[]
  readonly panel: readonly (readonly number[])[]
  readonly dailyPortfolioVol: number
  readonly accountEquityUsd: number
}): CroHorizonVarMetrics {
  const h = input.horizonDays
  const sqrtH = Math.sqrt(h)
  const hVol = input.dailyPortfolioVol * sqrtH
  const hVolPct = hVol * 100
  const eq = input.accountEquityUsd
  const unleveredSpot = isUnleveredLongOnlySpot(input.equityWeights)

  const parametricVar95Pct = capLossPct(
    unleveredSpot ? -Math.expm1(-CRO_Z_95 * hVol) * 100 : CRO_Z_95 * hVolPct,
    unleveredSpot
  )
  const parametricVar99Pct = capLossPct(
    unleveredSpot ? -Math.expm1(-CRO_Z_99 * hVol) * 100 : CRO_Z_99 * hVolPct,
    unleveredSpot
  )
  const parametricEs95Pct = capLossPct(
    unleveredSpot ? -Math.expm1(-CRO_ES_95 * hVol) * 100 : CRO_ES_95 * hVolPct,
    unleveredSpot
  )
  const parametricEs99Pct = capLossPct(
    unleveredSpot ? -Math.expm1(-CRO_ES_99 * hVol) * 100 : CRO_ES_99 * hVolPct,
    unleveredSpot
  )

  const wLen = input.panel.length
  const n = input.equityWeights.length
  const histReturnsPct: number[] = []
  let historicalMethod: "rolling_window" | "sqrt_h_scaled" = "rolling_window"

  if (wLen >= h + 15 && n > 0) {
    for (let end = h - 1; end < wLen; end += 1) {
      let portRet = 0
      for (let i = 0; i < n; i += 1) {
        let logSum = 0
        for (let k = end - h + 1; k <= end; k += 1) {
          logSum += input.panel[k]![i]!
        }
        const simpleAssetRet = Math.expm1(logSum)
        portRet += input.equityWeights[i]! * simpleAssetRet
      }
      histReturnsPct.push(portRet * 100)
    }
  } else if (wLen >= 10 && n > 0) {
    historicalMethod = "sqrt_h_scaled"
    for (let t = 0; t < wLen; t += 1) {
      let scaledRet = 0
      for (let i = 0; i < n; i += 1) {
        scaledRet += input.equityWeights[i]! * Math.expm1(input.panel[t]![i]! * sqrtH)
      }
      histReturnsPct.push(scaledRet * 100)
    }
  }

  let historicalVar95Pct: number | null = null
  let historicalVar99Pct: number | null = null
  let historicalEs95Pct: number | null = null
  let historicalEs99Pct: number | null = null

  if (histReturnsPct.length >= 10) {
    const sorted = [...histReturnsPct].sort((a, b) => a - b)
    const q05 = quantileSorted(sorted, 0.05)
    const q01 = quantileSorted(sorted, 0.01)
    historicalVar95Pct = q05 !== null ? capLossPct(-q05, unleveredSpot) : null
    historicalVar99Pct = q01 !== null ? capLossPct(-q01, unleveredSpot) : null
    const tail95 = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.05)))
    const tail99 = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.01)))
    historicalEs95Pct = capLossPct(-meanOf(tail95), unleveredSpot)
    historicalEs99Pct = capLossPct(-meanOf(tail99), unleveredSpot)
  }

  return {
    horizonDays: h,
    historicalMethod,
    historicalVar95Pct,
    historicalVar99Pct,
    historicalEs95Pct,
    historicalEs99Pct,
    historicalVar95Usd:
      historicalVar95Pct !== null ? roundTo((historicalVar95Pct / 100) * eq, 2) : null,
    historicalVar99Usd:
      historicalVar99Pct !== null ? roundTo((historicalVar99Pct / 100) * eq, 2) : null,
    historicalEs95Usd:
      historicalEs95Pct !== null ? roundTo((historicalEs95Pct / 100) * eq, 2) : null,
    historicalEs99Usd:
      historicalEs99Pct !== null ? roundTo((historicalEs99Pct / 100) * eq, 2) : null,
    parametricVar95Pct,
    parametricVar99Pct,
    parametricEs95Pct,
    parametricEs99Pct,
    parametricVar95Usd: roundTo((parametricVar95Pct / 100) * eq, 2),
    parametricVar99Usd: roundTo((parametricVar99Pct / 100) * eq, 2),
    parametricEs95Usd: roundTo((parametricEs95Pct / 100) * eq, 2),
    parametricEs99Usd: roundTo((parametricEs99Pct / 100) * eq, 2)
  }
}

export function extractUpcoming72hEvents(
  eventIntelligence: Record<string, unknown> | null | undefined,
  nowMs: number,
  windowHours = 72
): CroUpcomingEventInput[] {
  const rec = asRecord(eventIntelligence)
  if (!rec) return []

  const impliedMap: Record<string, number> = {}
  const rawImplied = rec.impliedEventMoves ?? rec.implied_event_moves
  if (Array.isArray(rawImplied)) {
    for (const item of rawImplied) {
      const r = asRecord(item)
      if (!r) continue
      const sym = String(r.symbol ?? r.asset ?? "").trim().toUpperCase()
      const move = extractSigmaJPctFromRecord(r)
      if (sym && move !== null && move > 0) {
        impliedMap[normalizeCrmSymbolWithSign(sym).asset] = move
      }
    }
  } else {
    const impliedRec = asRecord(rawImplied)
    const nestedAssets = asRecord(impliedRec?.assets)
    const impliedSource = nestedAssets ?? impliedRec
    if (impliedSource) {
      for (const [k, val] of Object.entries(impliedSource)) {
        const sym = normalizeCrmSymbolWithSign(k).asset
        const direct = asFiniteNum(val)
        if (direct !== null && direct > 0) {
          impliedMap[sym] = direct
        } else {
          const move = extractSigmaJPctFromRecord(asRecord(val))
          if (move !== null && move > 0) impliedMap[sym] = move
        }
      }
    }
  }

  const rawUpcoming =
    rec.upcomingNowcasts ?? rec.upcoming_nowcasts ?? rec.upcomingEvents ?? rec.upcoming_events
  if (!Array.isArray(rawUpcoming)) return []

  const out: CroUpcomingEventInput[] = []
  for (let idx = 0; idx < rawUpcoming.length; idx += 1) {
    const ev = asRecord(rawUpcoming[idx])
    if (!ev) continue
    const scheduledRaw = String(
      ev.scheduledUtc ??
        ev.scheduled_utc ??
        ev.scheduledAtUtc ??
        ev.scheduled_at_utc ??
        ev.releaseTsUtc ??
        ev.release_ts_utc ??
        ev.date ??
        ""
    ).trim()
    let hoursUntil = asFiniteNum(ev.hoursUntil ?? ev.hours_until)
    if (hoursUntil === null && scheduledRaw) {
      const ms = parseUtcTimestampMs(scheduledRaw)
      if (Number.isFinite(ms)) {
        hoursUntil = (ms - nowMs) / 3_600_000
      }
    }
    if (hoursUntil === null || hoursUntil < -1 || hoursUntil > windowHours) continue

    const eventType = String(
      ev.eventType ?? ev.event_type ?? ev.family ?? ev.code ?? "MACRO_EVENT"
    ).trim()
    const title = String(ev.title ?? ev.name ?? ev.eventName ?? eventType).trim()
    const perAsset: Record<string, number> = { ...impliedMap }

    const evAssetMoves = asRecord(
      ev.sigmaJByAssetPct ?? ev.sigma_j_by_asset_pct ?? ev.assetMoves ?? ev.asset_moves
    )
    if (evAssetMoves) {
      for (const [k, v] of Object.entries(evAssetMoves)) {
        const directNum = asFiniteNum(v)
        const num = directNum !== null && directNum > 0 ? directNum : extractSigmaJPctFromRecord(asRecord(v))
        if (num !== null && num > 0) {
          perAsset[normalizeCrmSymbolWithSign(k).asset] = num
        }
      }
    }
    const evSingleSigma = extractSigmaJPctFromRecord(ev)
    if (evSingleSigma !== null && evSingleSigma > 0 && Object.keys(perAsset).length === 0) {
      perAsset["*"] = evSingleSigma
    }

    if (Object.keys(perAsset).length === 0) continue
    out.push({
      id: String(ev.id ?? `${eventType}:${scheduledRaw || idx}`),
      title,
      eventType,
      scheduledAtUtc: scheduledRaw || null,
      hoursUntil: roundTo(Math.max(0, hoursUntil), 2),
      impact: typeof ev.impact === "string" ? ev.impact : "high",
      sigmaJByAssetPct: perAsset
    })
  }
  return out.sort((a, b) => a.hoursUntil - b.hoursUntil)
}

export function computeCroPortfolioEventVar(input: {
  readonly symbols: readonly string[]
  readonly equityWeights: readonly number[]
  readonly correlationMatrix: readonly (readonly number[])[]
  readonly accountEquityUsd: number
  readonly events: readonly CroUpcomingEventInput[]
  readonly windowHours?: number
}): CroPortfolioEventVar {
  const windowHours = input.windowHours ?? 72
  const n = input.symbols.length
  const eq = input.accountEquityUsd

  const items: CroEventShockItem[] = []
  let sumSqCorrPct = 0
  let sumWorstPct = 0

  for (let eIdx = 0; eIdx < input.events.length; eIdx += 1) {
    const ev = input.events[eIdx]!
    if (ev.hoursUntil < -1 || ev.hoursUntil > windowHours) continue

    const signedShockVec = new Array<number>(n).fill(0)
    const assetShocks: {
      readonly symbol: string
      readonly sigmaJPct: number
      readonly equityShockPct: number
      readonly shockUsd: number
    }[] = []
    let worstPct = 0

    for (let i = 0; i < n; i += 1) {
      const sym = input.symbols[i]!
      const sigma = ev.sigmaJByAssetPct[sym] ?? ev.sigmaJByAssetPct["*"] ?? 0
      if (!Number.isFinite(sigma) || sigma <= 0) continue
      const w = input.equityWeights[i]!
      const shock1SigmaPct = w * sigma
      const absShockVar95Pct = Math.abs(shock1SigmaPct) * CRO_Z_95
      signedShockVec[i] = shock1SigmaPct
      worstPct += absShockVar95Pct
      assetShocks.push({
        symbol: sym,
        sigmaJPct: roundTo(sigma, 3),
        equityShockPct: roundTo(absShockVar95Pct, 3),
        shockUsd: roundTo((absShockVar95Pct / 100) * eq, 2)
      })
    }

    if (assetShocks.length === 0) continue

    let quad = 0
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const rij = input.correlationMatrix[i]?.[j] ?? (i === j ? 1 : 0)
        quad += signedShockVec[i]! * rij * signedShockVec[j]!
      }
    }
    const corrAdjVar95Pct = Math.sqrt(Math.max(0, quad)) * CRO_Z_95
    sumSqCorrPct += corrAdjVar95Pct * corrAdjVar95Pct
    sumWorstPct += worstPct

    items.push({
      id: ev.id ?? `${ev.eventType ?? "EVENT"}:${eIdx}`,
      title: ev.title,
      eventType: ev.eventType ?? "MACRO_EVENT",
      scheduledAtUtc: ev.scheduledAtUtc ?? null,
      hoursUntil: roundTo(Math.max(0, ev.hoursUntil), 2),
      corrAdjustedRiskPct: roundTo(corrAdjVar95Pct, 3),
      corrAdjustedRiskUsd: roundTo((corrAdjVar95Pct / 100) * eq, 2),
      worstCaseRiskPct: roundTo(worstPct, 3),
      worstCaseRiskUsd: roundTo((worstPct / 100) * eq, 2),
      assetShocks
    })
  }

  const totalEventVarPct = roundTo(Math.sqrt(Math.max(0, sumSqCorrPct)), 3)
  const worstCaseEventVarPct = roundTo(sumWorstPct, 3)

  return {
    windowHours,
    eventCount: items.length,
    totalEventVarPct,
    totalEventVarUsd: roundTo((totalEventVarPct / 100) * eq, 2),
    worstCaseEventVarPct,
    worstCaseEventVarUsd: roundTo((worstCaseEventVarPct / 100) * eq, 2),
    events: items
  }
}
