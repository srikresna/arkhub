import { useMemo } from "react"
import { CalendarBlank, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatTimestamp } from "@/lib/format"
import {
  CURRENCY_TO_COUNTRY_CODES,
  CurrencyFlagBadge,
  CurrencyPairFlag,
  splitFxCurrencies,
  type FlagCurrencyCode
} from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { dedupeCalendarEvents, type CalendarEventRow } from "@/workspaces/events/intelHelpers"

export interface PairCurrencyEvent {
  readonly event: CalendarEventRow
  readonly currency: FlagCurrencyCode
  readonly tsUtc: string
  readonly hoursUntil: number | null
  readonly isHigh: boolean
}

function parseEventMs(ev: CalendarEventRow): { readonly tsUtc: string; readonly ms: number } | null {
  const raw = ev.ts_utc ?? ev.release_ts ?? ev.event_ts
  if (!raw) return null
  const ms = Date.parse(raw)
  if (!Number.isFinite(ms)) return null
  return { tsUtc: raw, ms }
}

function matchEventCurrency(
  countryRaw: string | null | undefined,
  allowedCurrencies: readonly FlagCurrencyCode[]
): FlagCurrencyCode | null {
  const country = String(countryRaw ?? "").trim().toUpperCase()
  if (!country) return null
  for (const ccy of allowedCurrencies) {
    const aliases = CURRENCY_TO_COUNTRY_CODES[ccy]
    if (aliases.includes(country)) return ccy
  }
  return null
}

export function filterDualCurrencyEvents(
  symbol: string,
  events: readonly CalendarEventRow[],
  nowMs: number = Date.now(),
  daysAhead = 14
): readonly PairCurrencyEvent[] {
  const split = splitFxCurrencies(symbol)
  if (!split) return []
  const allowed: FlagCurrencyCode[] =
    split[0] === split[1] ? [split[0]] : [split[0], split[1]]
  const windowEndMs = nowMs + daysAhead * 24 * 60 * 60 * 1000
  const floorMs = nowMs - 2 * 60 * 60 * 1000
  const deduped = dedupeCalendarEvents(events)
  const matched: PairCurrencyEvent[] = []

  for (const ev of deduped) {
    const ccy = matchEventCurrency(ev.country, allowed)
    if (!ccy) continue
    const parsed = parseEventMs(ev)
    if (!parsed) continue
    if (parsed.ms < floorMs || parsed.ms > windowEndMs) continue
    const imp = String(ev.importance ?? ev.impact ?? "").toLowerCase()
    const isHigh = imp === "high" || imp === "3"
    const hoursUntil = Math.round(((parsed.ms - nowMs) / 3_600_000) * 10) / 10
    matched.push({
      event: ev,
      currency: ccy,
      tsUtc: parsed.tsUtc,
      hoursUntil,
      isHigh
    })
  }

  matched.sort((a, b) => Date.parse(a.tsUtc) - Date.parse(b.tsUtc))
  return matched
}

function formatCountdown(hoursUntil: number | null, isId: boolean): string {
  if (hoursUntil === null) return "—"
  if (hoursUntil <= 0) return isId ? "Baru dirilis" : "Just released"
  if (hoursUntil < 24) return `${Math.round(hoursUntil)}h`
  const days = Math.floor(hoursUntil / 24)
  const remH = Math.round(hoursUntil % 24)
  return remH > 0 ? `${days}d ${remH}h` : `${days}d`
}

interface PairDualCurrencyEventStripProps {
  readonly symbol: string
  readonly isId: boolean
  readonly events: readonly CalendarEventRow[]
  readonly daysAhead?: number
}

export function PairDualCurrencyEventStrip({
  symbol,
  isId,
  events,
  daysAhead = 14
}: PairDualCurrencyEventStripProps) {
  const { uiMode, timezone } = useTerminal()
  const isBeginner = uiMode === "beginner"
  const split = splitFxCurrencies(symbol)

  const upcoming = useMemo(
    () => filterDualCurrencyEvents(symbol, events, Date.now(), daysAhead),
    [symbol, events, daysAhead]
  )

  if (!split) return null
  const currencies = split[0] === split[1] ? [split[0]] : [split[0], split[1]]
  const highCount = upcoming.filter((u) => u.isHigh).length

  return (
    <Card className="space-y-2.5 border-border/80 bg-card/85 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CurrencyPairFlag symbol={symbol} size="sm" />
          <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-foreground uppercase">
            <CalendarBlank size={13} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? `Agenda 14 Hari Khusus ${currencies.join(" + ")}`
                : `14-Day Dual-Currency Events (${currencies.join(" + ")})`}
            </span>
          </div>
          {highCount > 0 && (
            <Badge variant="warn" className="gap-1 text-[9px]">
              <Warning size={10} />
              {highCount} HIGH
            </Badge>
          )}
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {upcoming.length} {isId ? "rilis terfilter" : "filtered releases"} ({timezone})
        </span>
      </div>

      {isBeginner && highCount > 0 && (
        <div className="rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/25 px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]">
          {isId
            ? `Perhatian pemula: ada ${highCount} rilis berdampak tinggi untuk ${currencies.join(" & ")} dalam 14 hari ke depan. Hindari membuka posisi terlalu besar tepat sebelum rilis agar tidak terkena pelebaran spread.`
            : `Beginner note: ${highCount} high-impact releases for ${currencies.join(" & ")} land within 14 days. Avoid sizing aggressively right into release time to prevent spread spikes.`}
        </div>
      )}

      {upcoming.length === 0 ? (
        <div className="font-mono-num rounded-[4px] border border-border bg-secondary/25 px-2.5 py-2 text-[11px] text-[var(--ink-muted)]">
          {isId
            ? `Tidak ada rilis terjadwal ${currencies.join("/")} dalam ${daysAhead} hari mendatang pada kalender aktif.`
            : `No scheduled ${currencies.join("/")} releases within the next ${daysAhead} days in the active calendar.`}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.slice(0, isBeginner ? 4 : 6).map((item, idx) => {
            const label =
              item.event.name ?? item.event.title ?? item.event.indicator_key ?? "Macro Release"
            return (
              <div
                key={`${item.currency}-${item.tsUtc}-${idx}`}
                className="flex items-start justify-between gap-2 rounded-[4px] border border-border bg-secondary/35 px-2.5 py-2"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <CurrencyFlagBadge currency={item.currency} size="xs" className="mt-0.5" />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground" title={label}>
                      {label}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {formatTimestamp(item.tsUtc, timezone)}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <Badge variant={item.isHigh ? "loss" : "outline"} className="text-[9px]">
                    {formatCountdown(item.hoursUntil, isId)}
                  </Badge>
                  <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                    {item.currency}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
