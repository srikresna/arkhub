import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { formatEventCountdown } from "./deskModel"
import type { DeskRailItem } from "./deskEvents"

export interface DailyDeskEventRailProps {
  readonly isId: boolean
  readonly items: readonly DeskRailItem[]
  readonly nowMs: number
  readonly hasMarketEvents: boolean
  readonly marketEventsError: boolean
  readonly onOpenCalendar: () => void
}

function actualToneClass(status: "better" | "worse" | "inline" | null): string {
  if (status === "better") return "text-[var(--semantic-profit)]"
  if (status === "worse") return "text-[var(--semantic-loss)]"
  return "text-[var(--ink-secondary)]"
}

export function DailyDeskEventRail({
  isId,
  items,
  hasMarketEvents,
  marketEventsError,
  onOpenCalendar
}: DailyDeskEventRailProps) {
  return (
    <section
      aria-label={isId ? "Rel event hari ini" : "Today's event rail"}
      className="rounded-[6px] border border-border bg-card px-3 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
          {isId ? "Event hari ini" : "Today's events"}
        </h2>
        <button
          type="button"
          onClick={onOpenCalendar}
          className="font-mono-num cursor-pointer text-[10px] text-[var(--accent-phi)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
        >
          {isId ? "Kalender lengkap →" : "Full calendar →"}
        </button>
      </div>

      {items.length === 0 ? (
        <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
          {marketEventsError
            ? isId
              ? "Event gagal dimuat dari server."
              : "Failed to load events from the server."
            : hasMarketEvents
              ? isId
                ? "Tidak ada event High/Medium untuk instrumen di layar ini."
                : "No High/Medium events for the instruments on this screen."
              : isId
                ? "Belum ada event dari /api/market/news."
                : "No events from /api/market/news yet."}
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1.5">
          {items.map((item) => {
            if (item.kind === "forced") {
              return (
                <li
                  key={`forced-${item.id}`}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-[4px] border border-border/70 px-2 py-1.5 text-[11px]",
                    item.isPast && "opacity-55"
                  )}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {item.timeWib} WIB
                    </span>
                    <Badge variant="secondary" className="text-[9px]">
                      {isId ? "forced-flow" : "forced flow"}
                    </Badge>
                    <span className="font-medium text-[var(--ink-primary)]">{item.label}</span>
                    <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      {formatEventCountdown(item.minutesUntil, isId)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {item.deskIds.slice(0, 4).map((deskId) => (
                      <span
                        key={deskId}
                        className="font-mono-num rounded-[2px] border border-border px-1 py-0.5 text-[9px] text-[var(--ink-secondary)]"
                      >
                        {deskId}
                      </span>
                    ))}
                    {item.deskIds.length > 4 ? (
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        +{item.deskIds.length - 4}
                      </span>
                    ) : null}
                  </div>
                </li>
              )
            }
            return (
              <li key={`event-${item.id}-${item.timestampMs}`} className={cn(item.isPast && "opacity-55")}>
                <button
                  type="button"
                  onClick={onOpenCalendar}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-[4px] border border-border/70 px-2 py-1.5 text-left text-[11px] hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {item.timeWib} WIB
                    </span>
                    <Badge variant={item.impact === "High" ? "loss" : "warn"} className="text-[9px]">
                      {item.impact === "High" ? "High" : isId ? "Sedang" : "Medium"}
                    </Badge>
                    <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-secondary)]">
                      {item.country}
                    </span>
                    <span className="font-medium text-[var(--ink-primary)]">{item.title}</span>
                    <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      {formatEventCountdown(item.minutesUntil, isId)}
                    </span>
                    {item.isFallback ? (
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        {isId ? `berikutnya · ${item.dateWib}` : `next · ${item.dateWib}`}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      F {item.forecast ?? "—"} · P {item.previous ?? "—"} · A{" "}
                      <span className={actualToneClass(item.actualStatus)}>{item.actual ?? "—"}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {item.deskIds.slice(0, 4).map((deskId) => (
                        <span
                          key={deskId}
                          className="font-mono-num rounded-[2px] border border-border px-1 py-0.5 text-[9px] text-[var(--ink-secondary)]"
                        >
                          {deskId}
                        </span>
                      ))}
                      {item.deskIds.length > 4 ? (
                        <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                          +{item.deskIds.length - 4}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
