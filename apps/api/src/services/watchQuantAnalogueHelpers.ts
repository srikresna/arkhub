import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "@phark/db"
import type { PitArchivePoint, RegimeAnalogueMatch } from "@phark/shared"
import { extractSqlRows } from "./watchSql"

export function normalizeAnalogueFwdRecord(raw: unknown): Record<string, number | null> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
  const out: Record<string, number | null> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const sym = k.trim().toUpperCase().replace(/^PRICE:/, "")
    if (!sym) continue
    out[sym] = typeof v === "number" && Number.isFinite(v) ? v : null
  }
  return out
}

function isoDayDiff(a: string, b: string): number {
  const ta = Date.parse(`${a.slice(0, 10)}T00:00:00Z`)
  const tb = Date.parse(`${b.slice(0, 10)}T00:00:00Z`)
  return Number.isFinite(ta) && Number.isFinite(tb) ? (tb - ta) / 86_400_000 : 999999
}

function findAnaloguePriceIdx(pts: readonly (readonly [string, number])[], targetIso: string): number {
  let lo = 0
  let hi = pts.length - 1
  let best = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (pts[mid]![0] <= targetIso) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (best >= 0 && isoDayDiff(pts[best]![0], targetIso) <= 7) return best
  const next = best + 1
  if (next < pts.length && isoDayDiff(targetIso, pts[next]![0]) <= 5) return next
  return -1
}

function computeForwardReturnPct(
  pts: readonly (readonly [string, number])[],
  idx0: number,
  horizon: number
): number | null {
  const idxH = idx0 + horizon
  if (idx0 < 0 || idxH >= pts.length) return null
  const p0 = pts[idx0]![1]
  const pH = pts[idxH]![1]
  if (Math.abs(p0) <= 1e-12 || !Number.isFinite(pH)) return null
  if (isoDayDiff(pts[idx0]![0], pts[idxH]![0]) > horizon * 2.5 + 15) return null
  return Math.round(((pH - p0) / Math.abs(p0)) * 100_000) / 1000
}

export function backfillAnalogueForwardReturns(
  archive: readonly PitArchivePoint[],
  analogues: readonly RegimeAnalogueMatch[],
  assets: readonly string[]
) {
  return Effect.gen(function* () {
    if (analogues.length === 0) return null
    const missingAssets = assets.filter((sym) =>
      analogues.some(
        (m) =>
          typeof m.fwd5[sym] !== "number" ||
          typeof m.fwd20[sym] !== "number" ||
          typeof m.fwd60[sym] !== "number"
      )
    )
    if (missingAssets.length === 0) return null

    const dbService = yield* DbService
    const earliestIso = analogues.map((m) => m.ts.slice(0, 10)).sort()[0]!
    const minMs = Date.parse(`${earliestIso}T00:00:00Z`) - 10 * 86_400_000
    const minDate = Number.isFinite(minMs) ? new Date(minMs).toISOString().slice(0, 10) : "1970-01-01"
    const idParams = missingAssets.map((sym) => sql`${`PRICE:${sym}`}`)

    const rawPrices = yield* dbService.query(
      (db) =>
        db.execute(sql`
          SELECT series_id, ts, value
          FROM watch_series_history
          WHERE vintage_ts = 'realtime'
            AND series_id IN (${sql.join(idParams, sql`, `)})
            AND ts >= ${minDate}
          ORDER BY series_id ASC, ts ASC
        `),
      "loadQuantAnalogueForwardPrices"
    )
    const priceRows = extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(rawPrices)
    if (priceRows.length === 0) return null

    const priceMap = new Map<string, [string, number][]>()
    for (const r of priceRows) {
      const val = Number(r.value)
      if (!Number.isFinite(val)) continue
      const sym = String(r.series_id).toUpperCase().replace(/^PRICE:/, "")
      const day = String(r.ts).slice(0, 10)
      let arr = priceMap.get(sym)
      if (!arr) {
        arr = []
        priceMap.set(sym, arr)
      }
      if (arr.length > 0 && arr[arr.length - 1]![0] === day) {
        arr[arr.length - 1] = [day, val]
      } else {
        arr.push([day, val])
      }
    }

    const selectedTs = new Set(analogues.map((m) => m.ts))
    return archive.map((pt) => {
      if (!selectedTs.has(pt.ts)) return pt
      const d0 = pt.ts.slice(0, 10)
      const fwd5: Record<string, number | null> = { ...(pt.fwd5 ?? {}) }
      const fwd20: Record<string, number | null> = { ...(pt.fwd20 ?? {}) }
      const fwd60: Record<string, number | null> = { ...(pt.fwd60 ?? {}) }
      for (const sym of missingAssets) {
        const series = priceMap.get(sym)
        if (!series || series.length < 6) continue
        const idx0 = findAnaloguePriceIdx(series, d0)
        if (idx0 < 0) continue
        if (typeof fwd5[sym] !== "number") fwd5[sym] = computeForwardReturnPct(series, idx0, 5)
        if (typeof fwd20[sym] !== "number") fwd20[sym] = computeForwardReturnPct(series, idx0, 20)
        if (typeof fwd60[sym] !== "number") fwd60[sym] = computeForwardReturnPct(series, idx0, 60)
      }
      return { ...pt, fwd5, fwd20, fwd60 }
    })
  })
}
