import {
  DAILY_DESK_IDS,
  deskTradingDayStartUtc,
  resolveEventDeskIds,
  toDeskSwingView,
  type DailyActionSheetItem,
  type DeskSwingView,
  type EconomicActualStatus,
  type WatchDeskContext,
  type WatchDeskContextInstrument,
  type WatchDeskGroup,
  type WatchIntradayDailyState
} from "@phark/shared"
import type { NormalizedActionSheetRow } from "../dailyActionSheetHelpers"
import { formatWibDate, formatWibTime, type DeskCardNextEvent } from "./deskModel"

type ForcedFlowInput = NonNullable<WatchIntradayDailyState["forcedFlows"]>[number]

export interface DeskRailEventSource {
  readonly id: string
  readonly title: string
  readonly country: string
  readonly timestampMs: number
  readonly impact: "High" | "Medium" | "Low" | "Holiday"
  readonly actual: string | null
  readonly actualStatus: EconomicActualStatus | null
  readonly forecast: string | null
  readonly previous: string | null
}

export interface DeskRailEventItem {
  readonly kind: "event"
  readonly id: string
  readonly title: string
  readonly country: string
  readonly impact: "High" | "Medium"
  readonly timestampMs: number
  readonly timeWib: string
  readonly dateWib: string
  readonly minutesUntil: number
  readonly isPast: boolean
  readonly forecast: string | null
  readonly previous: string | null
  readonly actual: string | null
  readonly actualStatus: EconomicActualStatus | null
  readonly deskIds: readonly string[]
  readonly isFallback: boolean
}

export interface DeskRailForcedFlowItem {
  readonly kind: "forced"
  readonly id: string
  readonly label: string
  readonly timestampMs: number
  readonly timeWib: string
  readonly dateWib: string
  readonly minutesUntil: number
  readonly isPast: boolean
  readonly assetScope: string
  readonly deskIds: readonly string[]
  readonly isFallback: false
}

export type DeskRailItem = DeskRailEventItem | DeskRailForcedFlowItem

export interface BuildDeskEventRailInput {
  readonly events: readonly DeskRailEventSource[]
  readonly forcedFlows: readonly ForcedFlowInput[]
  readonly visibleDeskIds: ReadonlySet<string>
  readonly now: Date
  readonly deskGroupById?: Readonly<Record<string, WatchDeskGroup>>
  readonly includeNextFallback?: boolean
}

export function mergeDeskMarketEvents<T extends DeskRailEventSource>(
  primary: readonly T[],
  secondary: readonly T[]
): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const event of [...primary, ...secondary]) {
    const key = event.id
      ? `${event.id}|${event.timestampMs}`
      : `${event.country}|${event.title}|${event.timestampMs}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(event)
  }
  return out
}

function resolveForcedFlowDeskIds(
  assetScope: string,
  visibleDeskIds: ReadonlySet<string>,
  deskGroupById: Readonly<Record<string, WatchDeskGroup>> | undefined
): string[] {
  const tokens = assetScope
    .toUpperCase()
    .split(/[\s,;/|]+/)
    .map((token) => token.trim())
    .filter(Boolean)
  const out = new Set<string>()
  const known = visibleDeskIds.size > 0 ? Array.from(visibleDeskIds) : [...DAILY_DESK_IDS]
  for (const token of tokens) {
    if (token === "ALL" || token === "SEMUA") {
      for (const id of known) out.add(id)
      continue
    }
    if (deskGroupById) {
      const groupMatch =
        token === "LOGAM"
          ? "METALS"
          : token === "KRIPTO"
            ? "CRYPTO"
            : token === "INDEKS"
              ? "INDICES"
              : token
      for (const [deskId, group] of Object.entries(deskGroupById)) {
        if (group === groupMatch) out.add(deskId)
      }
    }
    if (DAILY_DESK_IDS.includes(token as (typeof DAILY_DESK_IDS)[number]) || known.includes(token)) {
      out.add(token)
    }
  }
  return Array.from(out)
}

export function buildDeskEventRail(input: BuildDeskEventRailInput): DeskRailItem[] {
  const { events, forcedFlows, visibleDeskIds, now, deskGroupById } = input
  const nowMs = now.getTime()
  const dayStartMs = deskTradingDayStartUtc("NY17", now).getTime()
  const dayEndMs = dayStartMs + 86_400_000
  const uniqueEvents = mergeDeskMarketEvents(events, [])
  const resolved = uniqueEvents
    .map((event) => {
      const resolvedIds = resolveEventDeskIds(event.country, event.title)
      const deskIds = resolvedIds.filter((id) => visibleDeskIds.has(id))
      return { event, deskIds }
    })
    .filter((entry) => entry.deskIds.length > 0)
    .filter((entry) => entry.event.impact === "High" || entry.event.impact === "Medium")
  const todayEvents = resolved.filter(
    (entry) => entry.event.timestampMs >= dayStartMs && entry.event.timestampMs < dayEndMs
  )
  const fallbackEvents =
    todayEvents.length === 0 && input.includeNextFallback !== false
      ? resolved
          .filter((entry) => entry.event.timestampMs >= dayEndMs)
          .sort((a, b) => a.event.timestampMs - b.event.timestampMs)
          .slice(0, 8)
      : []
  const chosenEvents = todayEvents.length > 0 ? todayEvents : fallbackEvents
  const eventItems: DeskRailEventItem[] = chosenEvents.map(({ event, deskIds }) => ({
    kind: "event",
    id: event.id,
    title: event.title,
    country: event.country,
    impact: event.impact as "High" | "Medium",
    timestampMs: event.timestampMs,
    timeWib: formatWibTime(event.timestampMs),
    dateWib: formatWibDate(event.timestampMs),
    minutesUntil: Math.round((event.timestampMs - nowMs) / 60_000),
    isPast: event.timestampMs < nowMs,
    forecast: event.forecast,
    previous: event.previous,
    actual: event.actual,
    actualStatus: event.actualStatus,
    deskIds,
    isFallback: event.timestampMs >= dayEndMs || event.timestampMs < dayStartMs
  }))
  const forcedItems: DeskRailForcedFlowItem[] = forcedFlows.map((flow) => {
    const parsed = Date.parse(flow.windowUtc)
    const timestampMs = Number.isFinite(parsed) ? parsed : nowMs + flow.minutesAway * 60_000
    return {
      kind: "forced",
      id: flow.id,
      label: flow.label,
      timestampMs,
      timeWib: flow.windowWib ? flow.windowWib.replace(/\s*WIB$/, "") : formatWibTime(timestampMs),
      dateWib: formatWibDate(timestampMs),
      minutesUntil: Math.round((timestampMs - nowMs) / 60_000),
      isPast: timestampMs < nowMs,
      assetScope: flow.assetScope,
      deskIds: resolveForcedFlowDeskIds(flow.assetScope, visibleDeskIds, deskGroupById),
      isFallback: false
    }
  })
  return [...eventItems, ...forcedItems].sort((a, b) => {
    if (a.timestampMs !== b.timestampMs) return a.timestampMs - b.timestampMs
    if (a.kind !== b.kind) return a.kind === "event" ? -1 : 1
    return a.id.localeCompare(b.id)
  })
}

export function findNextDeskEvent(
  railItems: readonly DeskRailItem[],
  deskId: string,
  nowMs: number
): DeskCardNextEvent | null {
  const target = deskId.trim().toUpperCase()
  const candidates = railItems
    .filter((item): item is DeskRailEventItem => item.kind === "event")
    .filter((item) => item.deskIds.includes(target))
    .filter((item) => item.timestampMs >= nowMs - 15 * 60_000)
    .sort((a, b) => a.timestampMs - b.timestampMs)
  const next = candidates[0]
  if (!next) return null
  return {
    title: next.title,
    impact: next.impact,
    minutesUntil: Math.round((next.timestampMs - nowMs) / 60_000)
  }
}

export function toDeskSheetItem(row: NormalizedActionSheetRow): DailyActionSheetItem {
  return {
    symbol: row.symbol,
    name: row.name,
    group: row.group,
    bucket: row.bucket,
    direction: row.direction,
    score20d: row.score20d,
    verdict20d: row.verdict20d,
    scoreFast1_5d: row.scoreFast1_5d,
    verdictFast1_5d: row.verdictFast1_5d,
    maxRiskScalar: row.maxRiskScalar,
    ruleFired: row.ruleFired,
    horizon: row.horizon,
    entryTrigger: row.entryTrigger,
    invalidationLevel: row.invalidationLevel,
    invalidationReason: row.invalidationReason,
    fairValueZ: row.fairValueZ,
    stretch20Atr: row.stretch20Atr,
    impliedEventMovePct: row.impliedEventMovePct,
    walkforwardStatus: row.walkforwardStatus,
    vetoActive: row.vetoActive
  }
}

export function findDeskSwingView(
  items: readonly DailyActionSheetItem[],
  swingSymbol: string | null
): DeskSwingView | null {
  if (!swingSymbol) return null
  const target = swingSymbol.trim().toUpperCase()
  const row = items.find((item) => item.symbol.trim().toUpperCase() === target)
  return row ? toDeskSwingView(row) : null
}

export function orderDeskContextInstruments(
  context: WatchDeskContext | null
): WatchDeskContextInstrument[] {
  if (!context) return []
  const order = new Map<string, number>(DAILY_DESK_IDS.map((id, index) => [id, index]))
  return Object.values(context.instruments).sort((a, b) => {
    const ai = order.get(a.deskId) ?? 999
    const bi = order.get(b.deskId) ?? 999
    return ai - bi || a.deskId.localeCompare(b.deskId)
  })
}
