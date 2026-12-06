import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, asc, eq, gte, lte, ne, notLike, sql } from "drizzle-orm"
import {
  DbService,
  watchAlertHistory,
  watchAlertRules,
  watchDomainRaw
} from "@phark/db"
import type { WatchAlertChannel, WatchAlertSeverity } from "@phark/shared"
import type { DeliverWatchAlertOptions } from "./watchAlertDelivery"
import { asAlertRecord, dispatchAlertSafely } from "./watchAlertsEvaluator"

export interface CalendarDomainRowLike {
  readonly entityKey: string
  readonly recordTs: string
  readonly subKey: string
  readonly payloadJson: Record<string, unknown>
}

export interface CountdownHistoryRowLike {
  readonly userId: string | null
  readonly eventType: string
  readonly detail: string
  readonly createdAt: Date
}

export interface PendingCountdownAlert {
  readonly userId: string
  readonly eventKey: string
  readonly eventName: string
  readonly eventTsUtc: string
  readonly hoursUntil: number
  readonly symbol: string | null
  readonly channel: WatchAlertChannel
  readonly title: string
  readonly detail: string
  readonly severity: WatchAlertSeverity
}

const COUNTDOWN_DEDUP_WINDOW_MS = 18 * 3_600_000

const SUPPORTED_G8_COUNTRIES = new Set([
  "US", "EU", "DE", "GB", "JP", "AU", "CA", "CH", "NZ", "CN"
])

const COUNTRY_TOKEN_MAP: Readonly<Record<string, readonly string[]>> = {
  US: ["US"],
  USD: ["US"],
  USA: ["US"],
  EU: ["EU", "DE"],
  EUR: ["EU", "DE"],
  XM: ["EU", "DE"],
  EZ: ["EU", "DE"],
  EMU: ["EU", "DE"],
  EUROZONE: ["EU", "DE"],
  DE: ["DE"],
  GER: ["DE"],
  GB: ["GB"],
  GBP: ["GB"],
  UK: ["GB"],
  JP: ["JP"],
  JPY: ["JP"],
  AU: ["AU"],
  AUD: ["AU"],
  CA: ["CA"],
  CAD: ["CA"],
  CH: ["CH"],
  CHF: ["CH"],
  NZ: ["NZ"],
  NZD: ["NZ"],
  CN: ["CN"],
  CNY: ["CN"],
  CNH: ["CN"]
}

function normalizeCountdownCountry(raw: unknown): string | null {
  const token = String(raw ?? "").trim().toUpperCase()
  if (!token) return "US"
  const mapped = COUNTRY_TOKEN_MAP[token]
  if (mapped && mapped.length > 0) return mapped[0]!
  return SUPPORTED_G8_COUNTRIES.has(token) ? token : null
}

export function resolveCountdownAllowedCountries(ruleSymbol: string | null | undefined): Set<string> {
  const trimmed = (ruleSymbol ?? "").trim().toUpperCase()
  if (!trimmed) return new Set(["US"])
  if (trimmed === "G8" || trimmed === "ALL" || trimmed === "GLOBAL") {
    return new Set(SUPPORTED_G8_COUNTRIES)
  }
  const out = new Set<string>()
  for (const part of trimmed.split(/[\s,/]+/).filter(Boolean)) {
    const direct = COUNTRY_TOKEN_MAP[part]
    if (direct) {
      for (const cc of direct) out.add(cc)
      continue
    }
    if (/^[A-Z]{6}$/.test(part)) {
      const base = COUNTRY_TOKEN_MAP[part.slice(0, 3)]
      const quote = COUNTRY_TOKEN_MAP[part.slice(3, 6)]
      if (base) for (const cc of base) out.add(cc)
      if (quote) for (const cc of quote) out.add(cc)
    }
  }
  return out.size > 0 ? out : new Set(["US"])
}

export function buildCountdownDedupKey(
  userId: string,
  eventKey: string,
  dayBucket: string
): string {
  return `event_countdown:${userId}:${eventKey}:${dayBucket}`
}

function parseUpcomingHighImpactEvent(row: CalendarDomainRowLike): {
  readonly eventKey: string
  readonly name: string
  readonly country: string
  readonly tsUtc: string
  readonly tsMs: number
  readonly consensus: string | null
  readonly previous: string | null
} | null {
  const payload = asAlertRecord(row.payloadJson)
  if (!payload) return null

  const subKeyLower = row.subKey.trim().toLowerCase()
  const kindLower = String(payload.kind ?? "").trim().toLowerCase()
  if (
    subKeyLower === "earnings_calendar" ||
    subKeyLower.startsWith("earnings_calendar:") ||
    kindLower === "earnings"
  ) {
    return null
  }

  const impRaw = String(payload.importance ?? payload.impact ?? "").trim().toUpperCase()
  if (impRaw !== "HIGH" && impRaw !== "3") return null

  const country = normalizeCountdownCountry(payload.country)
  if (!country) return null

  const tsCandidate =
    typeof payload.ts_utc === "string" && payload.ts_utc.trim()
      ? payload.ts_utc.trim()
      : typeof payload.release_ts === "string" && payload.release_ts.trim()
        ? payload.release_ts.trim()
        : typeof payload.event_ts === "string" && payload.event_ts.trim()
          ? payload.event_ts.trim()
          : row.recordTs.trim()

  const tsMs = Date.parse(tsCandidate)
  if (!Number.isFinite(tsMs)) return null

  const nameRaw = payload.name ?? payload.title ?? payload.indicator_key ?? row.entityKey
  const name = typeof nameRaw === "string" && nameRaw.trim() ? nameRaw.trim() : row.entityKey
  const uidRaw = payload.event_uid
  const eventKey =
    typeof uidRaw === "string" && uidRaw.trim()
      ? uidRaw.trim()
      : `${row.entityKey}|${tsCandidate}|${row.subKey}`

  const consensusRaw = payload.consensus ?? payload.forecast
  const previousRaw = payload.previous
  const consensus =
    consensusRaw !== null && consensusRaw !== undefined && String(consensusRaw).trim()
      ? String(consensusRaw).trim()
      : null
  const previous =
    previousRaw !== null && previousRaw !== undefined && String(previousRaw).trim()
      ? String(previousRaw).trim()
      : null

  return {
    eventKey,
    name,
    country,
    tsUtc: new Date(tsMs).toISOString(),
    tsMs,
    consensus,
    previous
  }
}

export interface CountdownRuleLike {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly ruleType: string
  readonly symbol: string | null
  readonly direction: string
  readonly threshold: number | null
  readonly channel: WatchAlertChannel
  readonly enabled: boolean
  readonly createdAt?: Date
  readonly updatedAt?: Date
}

export function selectCountdownAlertsToFire(input: {
  readonly calendarRows: readonly CalendarDomainRowLike[]
  readonly rules: readonly CountdownRuleLike[]
  readonly recentHistory: readonly CountdownHistoryRowLike[]
  readonly nowMs?: number
}): PendingCountdownAlert[] {
  const nowMs = input.nowMs ?? Date.now()
  const cutoffMs = nowMs - COUNTDOWN_DEDUP_WINDOW_MS

  const dedupedEvents = new Map<
    string,
    NonNullable<ReturnType<typeof parseUpcomingHighImpactEvent>>
  >()
  for (const row of input.calendarRows) {
    const parsed = parseUpcomingHighImpactEvent(row)
    if (!parsed) continue
    if (parsed.tsMs <= nowMs) continue
    if (!dedupedEvents.has(parsed.eventKey)) {
      dedupedEvents.set(parsed.eventKey, parsed)
    }
  }

  const upcomingEvents = Array.from(dedupedEvents.values()).sort((a, b) => a.tsMs - b.tsMs)
  if (upcomingEvents.length === 0) return []

  const recentByUser = new Map<string, string[]>()
  for (const h of input.recentHistory) {
    if (h.eventType !== "EVENT_COUNTDOWN" || !h.userId) continue
    if (h.createdAt.getTime() < cutoffMs) continue
    const arr = recentByUser.get(h.userId) ?? []
    arr.push(h.detail)
    recentByUser.set(h.userId, arr)
  }

  const out: PendingCountdownAlert[] = []
  const batchSeen = new Set<string>()

  for (const rule of input.rules) {
    if (!rule.enabled || rule.ruleType !== "EVENT_COUNTDOWN") continue
    const thresholdHours =
      typeof rule.threshold === "number" && Number.isFinite(rule.threshold) && rule.threshold > 0
        ? rule.threshold
        : 2
    const windowMs = thresholdHours * 3_600_000
    const userHistoryDetails = recentByUser.get(rule.userId) ?? []
    const allowedCountries = resolveCountdownAllowedCountries(rule.symbol)

    for (const ev of upcomingEvents) {
      if (!allowedCountries.has(ev.country)) continue
      const msUntil = ev.tsMs - nowMs
      if (msUntil <= 0 || msUntil > windowMs) continue

      const dedupToken = `[event:${ev.eventKey}]`
      const pairKey = `${rule.userId}::${ev.eventKey}`
      if (batchSeen.has(pairKey)) continue
      if (userHistoryDetails.some((d) => d.includes(dedupToken) || d.includes(ev.eventKey))) {
        continue
      }

      batchSeen.add(pairKey)
      const minsUntil = Math.max(1, Math.round(msUntil / 60_000))
      const hoursPart = Math.floor(minsUntil / 60)
      const remMins = minsUntil % 60
      const etaLabel = hoursPart > 0 ? `${hoursPart}h ${remMins}m` : `${remMins}m`
      const extraStats: string[] = []
      if (ev.consensus) extraStats.push(`Consensus: ${ev.consensus}`)
      if (ev.previous) extraStats.push(`Prev: ${ev.previous}`)
      const statsSuffix = extraStats.length > 0 ? ` (${extraStats.join(", ")})` : ""

      out.push({
        userId: rule.userId,
        eventKey: ev.eventKey,
        eventName: ev.name,
        eventTsUtc: ev.tsUtc,
        hoursUntil: Math.round((msUntil / 3_600_000) * 100) / 100,
        symbol: rule.symbol ?? null,
        channel: rule.channel,
        severity: msUntil <= 3_600_000 ? "critical" : "warn",
        title: `${rule.name}: ${ev.name} in ${etaLabel}`,
        detail: `Upcoming HIGH-impact ${ev.country} event "${ev.name}" scheduled at ${ev.tsUtc}${statsSuffix}. ${dedupToken}`
      })
    }
  }

  return out
}

export function evaluateUpcomingEventCountdownAlerts(
  options: { readonly nowMs?: number; readonly deliveryOptions?: DeliverWatchAlertOptions } = {}
) {
  return Effect.gen(function* () {
    const nowMs = options.nowMs ?? Date.now()
    const dbService = yield* DbService

    const rules = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchAlertRules)
          .where(
            and(eq(watchAlertRules.enabled, true), eq(watchAlertRules.ruleType, "EVENT_COUNTDOWN"))
          ),
      "loadCountdownWatchAlertRules"
    )
    if (rules.length === 0) return 0

    const calendarFloorIso = new Date(nowMs - 24 * 3_600_000).toISOString().slice(0, 10)
    const calendarCeilIso = `${new Date(nowMs + 7 * 86_400_000).toISOString().slice(0, 10)}T23:59:59Z`
    const dedupFloorDate = new Date(nowMs - COUNTDOWN_DEDUP_WINDOW_MS)

    const [calendarRows, recentHistory] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({
                entityKey: watchDomainRaw.entityKey,
                recordTs: watchDomainRaw.recordTs,
                subKey: watchDomainRaw.subKey,
                payloadJson: watchDomainRaw.payloadJson
              })
              .from(watchDomainRaw)
              .where(
                and(
                  eq(watchDomainRaw.domain, "calendar"),
                  ne(watchDomainRaw.subKey, "earnings_calendar"),
                  notLike(watchDomainRaw.subKey, "earnings_calendar:%"),
                  ne(watchDomainRaw.source, "earnings_calendar"),
                  sql`COALESCE(${watchDomainRaw.payloadJson}->>'kind', '') <> 'earnings'`,
                  gte(watchDomainRaw.recordTs, calendarFloorIso),
                  lte(watchDomainRaw.recordTs, calendarCeilIso)
                )
              )
              .orderBy(asc(watchDomainRaw.recordTs)),
          "loadUpcomingCalendarDomainRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                userId: watchAlertHistory.userId,
                eventType: watchAlertHistory.eventType,
                detail: watchAlertHistory.detail,
                createdAt: watchAlertHistory.createdAt
              })
              .from(watchAlertHistory)
              .where(
                and(
                  eq(watchAlertHistory.eventType, "EVENT_COUNTDOWN"),
                  gte(watchAlertHistory.createdAt, dedupFloorDate)
                )
              ),
          "loadRecentCountdownAlertHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const toFire = selectCountdownAlertsToFire({
      calendarRows,
      rules,
      recentHistory,
      nowMs
    })
    if (toFire.length === 0) return 0

    const now = new Date(nowMs)
    const results = yield* Effect.forEach(
      toFire,
      (item) =>
        Effect.gen(function* () {
          const dayBucket = item.eventTsUtc.slice(0, 10)
          const dedupKey = buildCountdownDedupKey(item.userId, item.eventKey, dayBucket)
          const claimed = yield* dbService.query(
            (db) =>
              db
                .insert(watchAlertHistory)
                .values({
                  id: randomUUID(),
                  userId: item.userId,
                  eventType: "EVENT_COUNTDOWN",
                  severity: item.severity,
                  symbol: item.symbol,
                  title: item.title,
                  detail: item.detail,
                  deliveredChannels: ["in_app"],
                  dedupKey,
                  readAt: null,
                  createdAt: now
                })
                .onConflictDoNothing({ target: watchAlertHistory.dedupKey })
                .returning({ id: watchAlertHistory.id }),
            "claimCountdownWatchAlertHistory"
          )

          const claimedRow = claimed[0]
          if (!claimedRow) {
            return false
          }

          const delivery = yield* dispatchAlertSafely(
            {
              channel: item.channel,
              title: item.title,
              detail: item.detail,
              severity: item.severity,
              symbol: item.symbol,
              eventType: "EVENT_COUNTDOWN"
            },
            options.deliveryOptions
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
              "updateCountdownDeliveredChannels"
            )
          }

          return true
        }),
      { concurrency: 5 }
    )

    return results.filter(Boolean).length
  }).pipe(Effect.withSpan("watch.alerts.evaluateEventCountdown"))
}
