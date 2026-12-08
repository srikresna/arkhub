import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, eq, gte, inArray, sql } from "drizzle-orm"
import { DbService, watchAlertHistory } from "@phark/db"
import type {
  WatchAlertChannel,
  WatchAlertDirection,
  WatchAlertRuleConfig,
  WatchAlertSeverity
} from "@phark/shared"
import type { DeliverWatchAlertOptions } from "./watchAlertDelivery"
import { dispatchAlertSafely } from "./watchAlertsEvaluator"
import { extractSqlRows } from "./watchSql"

export interface SeriesThresholdRuleLike {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly ruleType: string
  readonly symbol: string | null
  readonly direction: WatchAlertDirection
  readonly threshold: number | null
  readonly channel: WatchAlertChannel
  readonly enabled: boolean
  readonly configJson?: WatchAlertRuleConfig | null
}

export interface SeriesHistoryPoint {
  readonly ts: string
  readonly value: number
}

export interface PendingSeriesAlert {
  readonly ruleId: string
  readonly userId: string
  readonly seriesId: string
  readonly latestTs: string
  readonly direction: WatchAlertDirection
  readonly threshold: number
  readonly severity: WatchAlertSeverity
  readonly channel: WatchAlertChannel
  readonly title: string
  readonly detail: string
  readonly dedupKey: string
  readonly cooldownHours: number
}

export interface RecentSeriesAlertRow {
  readonly userId: string | null
  readonly symbol: string | null
  readonly dedupKey?: string | null
  readonly ruleId?: string | null
  readonly createdAt: Date
}

const DEFAULT_Z_WINDOW = 252
const MIN_Z_WINDOW = 10
const MAX_Z_WINDOW = 1000

export function clampSeriesZWindow(window: number): number {
  const numeric = Number.isFinite(window) ? Math.floor(window) : DEFAULT_Z_WINDOW
  return Math.max(MIN_Z_WINDOW, Math.min(MAX_Z_WINDOW, numeric))
}

export function buildSeriesThresholdDedupKey(
  ruleId: string,
  seriesId: string,
  latestTs: string,
  direction: string,
  threshold: number
): string {
  return `series_threshold:${ruleId}:${seriesId}:${latestTs}:${direction}:${threshold}`
}

export function extractRuleIdFromSeriesDedupKey(
  dedupKey: string | null | undefined
): string | null {
  if (!dedupKey || !dedupKey.startsWith("series_threshold:")) return null
  const rest = dedupKey.slice("series_threshold:".length)
  const sep = rest.indexOf(":")
  if (sep <= 0) return null
  return rest.slice(0, sep)
}

export function computeCausalZScoreAt(
  points: readonly SeriesHistoryPoint[],
  endIdx: number,
  window: number
): number | null {
  if (endIdx < 0 || endIdx >= points.length) return null
  const clampedWin = clampSeriesZWindow(window)
  const startIdx = Math.max(0, endIdx - clampedWin + 1)
  const count = endIdx - startIdx + 1
  const minRequired = Math.max(MIN_Z_WINDOW, Math.min(clampedWin, Math.ceil(clampedWin * 0.5)))
  if (count < minRequired) return null

  let sum = 0
  for (let i = startIdx; i <= endIdx; i += 1) {
    sum += points[i]!.value
  }
  const mean = sum / count
  let sqSum = 0
  for (let i = startIdx; i <= endIdx; i += 1) {
    const diff = points[i]!.value - mean
    sqSum += diff * diff
  }
  const std = Math.sqrt(sqSum / Math.max(1, count - 1))
  if (!Number.isFinite(std) || std <= 1e-12) return null
  const z = (points[endIdx]!.value - mean) / std
  return Number.isFinite(z) ? Math.round(z * 1000) / 1000 : null
}

function computePctChangeAt(
  points: readonly SeriesHistoryPoint[],
  endIdx: number,
  lookback: number
): number | null {
  const step = Math.max(1, Math.min(252, Math.floor(lookback)))
  const baseIdx = endIdx - step
  if (baseIdx < 0 || endIdx >= points.length) return null
  const base = points[baseIdx]!.value
  const curr = points[endIdx]!.value
  if (!Number.isFinite(base) || !Number.isFinite(curr) || Math.abs(base) <= 1e-12) return null
  const pct = ((curr - base) / Math.abs(base)) * 100
  return Number.isFinite(pct) ? Math.round(pct * 1000) / 1000 : null
}

function normalizeSeriesDirection(direction: WatchAlertDirection): WatchAlertDirection {
  if (direction === "above") return "gt"
  if (direction === "below") return "lt"
  return direction
}

function formatNum(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "N/A"
  if (Math.abs(v) >= 1000) return v.toFixed(1)
  if (Math.abs(v) >= 10) return v.toFixed(2)
  return v.toFixed(3)
}

export function evaluateSeriesThresholdRules(input: {
  readonly rules: readonly SeriesThresholdRuleLike[]
  readonly historyBySeries: ReadonlyMap<string, readonly SeriesHistoryPoint[]>
  readonly recentHistory?: readonly RecentSeriesAlertRow[]
  readonly nowMs?: number
}): PendingSeriesAlert[] {
  const nowMs = input.nowMs ?? Date.now()
  const out: PendingSeriesAlert[] = []

  for (const rule of input.rules) {
    if (!rule.enabled || rule.ruleType !== "SERIES_THRESHOLD") continue
    const seriesId = rule.symbol?.trim() ?? ""
    if (!seriesId || rule.threshold === null || !Number.isFinite(rule.threshold)) continue
    const rawPts = input.historyBySeries.get(seriesId)
    if (!rawPts || rawPts.length < 2) continue

    const pts = [...rawPts]
      .filter((p) => Number.isFinite(p.value) && p.ts.length > 0)
      .sort((a, b) => a.ts.localeCompare(b.ts))
    if (pts.length < 2) continue

    const cfg = rule.configJson ?? null
    const cooldownHours =
      typeof cfg?.cooldownHours === "number" && Number.isFinite(cfg.cooldownHours) && cfg.cooldownHours > 0
        ? cfg.cooldownHours
        : 0

    if (cooldownHours > 0 && input.recentHistory && input.recentHistory.length > 0) {
      const cutoff = nowMs - cooldownHours * 3_600_000
      const inCooldown = input.recentHistory.some((h) => {
        if (h.userId !== rule.userId || h.symbol !== seriesId) return false
        if (h.createdAt.getTime() < cutoff) return false
        const histRuleId = h.ruleId ?? extractRuleIdFromSeriesDedupKey(h.dedupKey)
        return histRuleId === rule.id
      })
      if (inCooldown) continue
    }

    const dir = normalizeSeriesDirection(rule.direction)
    const threshold = rule.threshold
    const currIdx = pts.length - 1
    const prevIdx = pts.length - 2
    const currPt = pts[currIdx]!
    const prevPt = pts[prevIdx]!
    const severity: WatchAlertSeverity = cfg?.severity ?? "warn"

    let triggered = false
    let metricDesc = ""

    if (dir === "gt") {
      triggered = prevPt.value <= threshold && currPt.value > threshold
      metricDesc = `Value crossed > ${threshold} (prev: ${formatNum(prevPt.value)}, now: ${formatNum(currPt.value)})`
    } else if (dir === "lt") {
      triggered = prevPt.value >= threshold && currPt.value < threshold
      metricDesc = `Value crossed < ${threshold} (prev: ${formatNum(prevPt.value)}, now: ${formatNum(currPt.value)})`
    } else if (dir === "z_gt" || dir === "z_lt") {
      const rawWin = typeof cfg?.window === "number" && Number.isFinite(cfg.window) ? cfg.window : DEFAULT_Z_WINDOW
      const win = clampSeriesZWindow(rawWin)
      const currZ = computeCausalZScoreAt(pts, currIdx, win)
      const prevZ = computeCausalZScoreAt(pts, prevIdx, win)
      if (currZ !== null) {
        if (dir === "z_gt") {
          triggered = prevZ !== null ? prevZ <= threshold && currZ > threshold : currZ > threshold
          metricDesc = `Causal ${win}-obs Z-score crossed > ${threshold} (prev Z: ${formatNum(prevZ)}, now Z: ${formatNum(currZ)}, val: ${formatNum(currPt.value)})`
        } else {
          triggered = prevZ !== null ? prevZ >= threshold && currZ < threshold : currZ < threshold
          metricDesc = `Causal ${win}-obs Z-score crossed < ${threshold} (prev Z: ${formatNum(prevZ)}, now Z: ${formatNum(currZ)}, val: ${formatNum(currPt.value)})`
        }
      }
    } else if (dir === "pct_change_gt") {
      const lookback =
        typeof cfg?.lookback === "number" && Number.isFinite(cfg.lookback) ? cfg.lookback : 1
      const currPct = computePctChangeAt(pts, currIdx, lookback)
      const prevPct = computePctChangeAt(pts, prevIdx, lookback)
      if (currPct !== null) {
        triggered = prevPct !== null ? prevPct <= threshold && currPct > threshold : currPct > threshold
        metricDesc = `${Math.floor(lookback)}-obs % change crossed > ${threshold}% (prev: ${formatNum(prevPct)}%, now: ${formatNum(currPct)}%, val: ${formatNum(currPt.value)})`
      }
    }

    if (!triggered) continue

    const dedupKey = buildSeriesThresholdDedupKey(rule.id, seriesId, currPt.ts, dir, threshold)
    out.push({
      ruleId: rule.id,
      userId: rule.userId,
      seriesId,
      latestTs: currPt.ts,
      direction: dir,
      threshold,
      severity,
      channel: rule.channel,
      title: `${rule.name} (${seriesId}: ${formatNum(currPt.value)})`,
      detail: `${seriesId} [${currPt.ts}]: ${metricDesc}.`,
      dedupKey,
      cooldownHours
    })
  }

  return out
}

export function evaluateAndLogSeriesThresholdAlerts(
  input: {
    readonly activeRules: readonly SeriesThresholdRuleLike[]
    readonly touchedSeriesIds: readonly string[]
    readonly nowMs?: number
  },
  deliveryOptions?: DeliverWatchAlertOptions
) {
  return Effect.gen(function* () {
    const seriesRules = input.activeRules.filter(
      (r) => r.enabled && r.ruleType === "SERIES_THRESHOLD" && Boolean(r.symbol)
    )
    if (seriesRules.length === 0 || input.touchedSeriesIds.length === 0) return 0

    const touchedSet = new Set(input.touchedSeriesIds.map((s) => s.trim()).filter(Boolean))
    const relevantRules = seriesRules.filter((r) => r.symbol && touchedSet.has(r.symbol.trim()))
    if (relevantRules.length === 0) return 0

    const targetIds = Array.from(new Set(relevantRules.map((r) => r.symbol!.trim())))
    let maxWin = DEFAULT_Z_WINDOW
    let maxCooldownHours = 0
    for (const r of relevantRules) {
      const w = r.configJson?.window
      if (typeof w === "number" && Number.isFinite(w) && w > maxWin) maxWin = w
      const lb = r.configJson?.lookback
      if (typeof lb === "number" && Number.isFinite(lb) && lb + 5 > maxWin) maxWin = lb + 5
      const cd = r.configJson?.cooldownHours
      if (typeof cd === "number" && Number.isFinite(cd) && cd > maxCooldownHours) maxCooldownHours = cd
    }
    const fetchLimit = Math.min(MAX_Z_WINDOW + 5, Math.max(30, Math.floor(maxWin) + 5))
    const nowMs = input.nowMs ?? Date.now()
    const dbService = yield* DbService
    const idParams = targetIds.map((id) => sql`${id}`)

    const [rawHistory, recentRows] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db.execute(sql`
              WITH ranked AS (
                SELECT
                  series_id,
                  ts,
                  value,
                  ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE vintage_ts = 'realtime'
                  AND series_id IN (${sql.join(idParams, sql`, `)})
              )
              SELECT series_id, ts, value
              FROM ranked
              WHERE rn <= ${fetchLimit}
              ORDER BY series_id ASC, ts ASC
            `),
          "loadSeriesHistoryForThresholdAlerts"
        ),
        maxCooldownHours > 0
          ? dbService.query(
              (db) =>
                db
                  .select({
                    userId: watchAlertHistory.userId,
                    symbol: watchAlertHistory.symbol,
                    dedupKey: watchAlertHistory.dedupKey,
                    createdAt: watchAlertHistory.createdAt
                  })
                  .from(watchAlertHistory)
                  .where(
                    and(
                      eq(watchAlertHistory.eventType, "SERIES_THRESHOLD"),
                      inArray(watchAlertHistory.symbol, targetIds),
                      gte(
                        watchAlertHistory.createdAt,
                        new Date(nowMs - maxCooldownHours * 3_600_000)
                      )
                    )
                  ),
              "loadRecentSeriesThresholdAlertHistory"
            )
          : Effect.succeed([] as readonly RecentSeriesAlertRow[])
      ],
      { concurrency: "unbounded" }
    )

    const historyBySeries = new Map<string, SeriesHistoryPoint[]>()
    for (const row of extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(rawHistory)) {
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const sid = String(row.series_id)
      let arr = historyBySeries.get(sid)
      if (!arr) {
        arr = []
        historyBySeries.set(sid, arr)
      }
      arr.push({ ts: String(row.ts), value: val })
    }

    const pending = evaluateSeriesThresholdRules({
      rules: relevantRules,
      historyBySeries,
      recentHistory: recentRows,
      nowMs
    })
    if (pending.length === 0) return 0

    const now = new Date(nowMs)
    const deliveredFlags = yield* Effect.forEach(
      pending,
      (item) =>
        Effect.gen(function* () {
          const claimed = yield* dbService.query(
            (db) =>
              db
                .insert(watchAlertHistory)
                .values({
                  id: randomUUID(),
                  userId: item.userId,
                  eventType: "SERIES_THRESHOLD",
                  severity: item.severity,
                  symbol: item.seriesId,
                  title: item.title,
                  detail: item.detail,
                  deliveredChannels: ["in_app"],
                  dedupKey: item.dedupKey,
                  readAt: null,
                  createdAt: now
                })
                .onConflictDoNothing({ target: watchAlertHistory.dedupKey })
                .returning({ id: watchAlertHistory.id }),
            "claimSeriesThresholdAlertHistory"
          )

          const claimedRow = claimed[0]
          if (!claimedRow) return false

          const delivery = yield* dispatchAlertSafely(
            {
              channel: item.channel,
              title: item.title,
              detail: item.detail,
              severity: item.severity,
              symbol: item.seriesId,
              eventType: "SERIES_THRESHOLD"
            },
            deliveryOptions
          )

          if (
            delivery.deliveredChannels.length > 1 ||
            delivery.deliveredChannels[0] !== "in_app"
          ) {
            yield* dbService.query(
              (db) =>
                db
                  .update(watchAlertHistory)
                  .set({ deliveredChannels: [...delivery.deliveredChannels] })
                  .where(eq(watchAlertHistory.id, claimedRow.id)),
              "updateSeriesThresholdDeliveredChannels"
            )
          }
          return true
        }),
      { concurrency: 5 }
    )

    return deliveredFlags.filter(Boolean).length
  }).pipe(Effect.withSpan("watch.alerts.evaluateSeriesThreshold"))
}
