import { useEffect, useMemo, useState } from "react"
import {
  Alarm,
  ArrowCounterClockwise,
  CaretDown,
  CaretRight,
  CheckSquare,
  Square,
  WarningCircle
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { MorningDigestCalendarEvent } from "@/lib/api"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

export interface NextHighImpactInfo {
  readonly eventUid: string
  readonly name: string
  readonly timeWib: string
  readonly tsUtc: string
  readonly msUntil: number
  readonly countdownId: string
  readonly countdownEn: string
  readonly affectedSymbols: readonly string[]
}

export function inferAffectedSymbolsForEvent(eventName: string): readonly string[] {
  const low = eventName.toLowerCase()
  if (low.includes("cpi") || low.includes("pce") || low.includes("inflation") || low.includes("ppi")) {
    return ["XAUUSD", "DXY", "NQ1", "BTCUSD"]
  }
  if (low.includes("fomc") || low.includes("fed") || low.includes("powell") || low.includes("rate")) {
    return ["XAUUSD", "DXY", "NQ1", "ES1", "BTCUSD"]
  }
  if (low.includes("payroll") || low.includes("nfp") || low.includes("employment") || low.includes("jobless")) {
    return ["DXY", "XAUUSD", "ES1", "NQ1", "USDJPY"]
  }
  if (low.includes("oil") || low.includes("crude") || low.includes("eia") || low.includes("inventory")) {
    return ["CL1", "BZ1"]
  }
  if (low.includes("gdp") || low.includes("ism") || low.includes("pmi") || low.includes("retail")) {
    return ["ES1", "NQ1", "HG1", "DXY"]
  }
  return ["DXY", "ES1", "XAUUSD"]
}

export function getNextHighImpactEvent(
  events: readonly MorningDigestCalendarEvent[],
  nowMs: number = Date.now()
): NextHighImpactInfo | null {
  const candidates = events
    .filter((ev) => {
      const imp = String(ev.importance ?? "").toUpperCase()
      const country = String(ev.country ?? "").toUpperCase()
      return imp === "HIGH" && (country === "US" || country === "USD" || country === "")
    })
    .map((ev) => {
      const tsMs = Date.parse(ev.ts_utc)
      return { ev, tsMs }
    })
    .filter((row) => Number.isFinite(row.tsMs) && row.tsMs >= nowMs - 15 * 60_000)
    .sort((a, b) => a.tsMs - b.tsMs)

  const next = candidates[0]
  if (!next) return null

  const diffMs = Math.max(0, next.tsMs - nowMs)
  const totalMin = Math.floor(diffMs / 60_000)
  const days = Math.floor(totalMin / 1440)
  const hours = Math.floor((totalMin % 1440) / 60)
  const mins = totalMin % 60

  const pad = (n: number) => String(n).padStart(2, "0")
  const countdownId =
    diffMs === 0
      ? "SEDANG RILIS"
      : days > 0
        ? `${days}h ${pad(hours)}j ${pad(mins)}m`
        : `${pad(hours)}j ${pad(mins)}m`
  const countdownEn =
    diffMs === 0
      ? "RELEASING NOW"
      : days > 0
        ? `${days}d ${pad(hours)}h ${pad(mins)}m`
        : `${pad(hours)}h ${pad(mins)}m`

  return {
    eventUid: next.ev.event_uid,
    name: next.ev.name,
    timeWib: next.ev.time_wib,
    tsUtc: next.ev.ts_utc,
    msUntil: diffMs,
    countdownId,
    countdownEn,
    affectedSymbols: inferAffectedSymbolsForEvent(next.ev.name)
  }
}

const SWING_STEPS: readonly {
  readonly id: string
  readonly titleId: string
  readonly titleEn: string
  readonly descId: string
  readonly descEn: string
}[] = [
  {
    id: "step_1_regime",
    titleId: "1. Cek Kondisi Makro & Kuadran Dalio",
    titleEn: "1. Check Macro Conditions & Dalio Quadrant",
    descId: "Pastikan arah Regime Score, Lapis 1B Pulse (JK Shock + Plumbing), dan rezim Kuadran Dalio aktif.",
    descEn: "Confirm Regime Score direction, Layer 1B Pulse (JK Shock + Plumbing), and active Dalio Quadrant."
  },
  {
    id: "step_2_vetoes",
    titleId: "2. Verifikasi Semua Risk Veto (Proteksi Kripto / EBP / Cash-Drain)",
    titleEn: "2. Verify All Risk Vetoes (Crypto Guardrail / EBP / Cash-Drain)",
    descId: "Jangan buka posisi agresif jika Veto Kripto atau Cash-Drain aktif.",
    descEn: "Avoid aggressive sizing whenever Crypto Veto or Cash-Drain guards are triggered."
  },
  {
    id: "step_3_align",
    titleId: "3. Filter Watchlist pada Matriks 20D vs 1–5D",
    titleEn: "3. Filter Watchlist on 20D vs 1–5D Matrix",
    descId: "Prioritaskan aset berstatus Selaras atau Area Pullback.",
    descEn: "Prioritize instruments marked Aligned or Pullback Window."
  },
  {
    id: "step_4_event_levels",
    titleId: "4. Cek Countdown HIGH-Impact WIB & Level Kunci (SMA / CME Walls)",
    titleEn: "4. Check HIGH-Impact WIB Countdown & Key Levels (SMA / CME Walls)",
    descId: "Hindari entry baru tepat sebelum rilis CPI/NFP/FOMC dan petakan support/resisten utama.",
    descEn: "Avoid fresh entries right ahead of CPI/NFP/FOMC and mark structural support/resistance."
  },
  {
    id: "step_5_sizing_crm",
    titleId: "5. Hitung Ukuran Vol-Adjusted & Teruskan ke ΦARK Hub",
    titleEn: "5. Calculate Vol-Adjusted Size & Send to ΦARK Hub",
    descId: "Terapkan pengali volatilitas 20D/ATR(14) dan kunci Weekly Plan di desk sebelum eksekusi.",
    descEn: "Apply the 20D vol / ATR(14) size multiplier and lock your Weekly Plan on the desk before execution."
  }
]

export function SwingChecklistAndCountdown({
  events
}: {
  readonly events: readonly MorningDigestCalendarEvent[]
}) {
  const { locale, swingChecklist, toggleSwingChecklistItem, resetSwingChecklist, setPage, openAssetDeepDive } =
    useTerminal()
  const isId = locale === "id"
  const [open, setOpen] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const nextHigh = useMemo(() => getNextHighImpactEvent(events, nowMs), [events, nowMs])
  const completedCount = SWING_STEPS.filter((s) => Boolean(swingChecklist[s.id])).length

  return (
    <Card className="overflow-hidden border-border">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {nextHigh ? (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-[5px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/35 px-2.5 py-1 text-left transition-colors hover:border-[var(--semantic-loss)]">
              <button
                type="button"
                onClick={() => setPage("events_calendar")}
                className="inline-flex cursor-pointer flex-wrap items-center gap-1.5 text-left hover:underline focus-visible:rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
              >
                <Alarm size={13} weight="fill" className="shrink-0 text-[var(--semantic-loss)]" />
                <span className="font-semibold text-foreground">{nextHigh.name}</span>
                <span className="font-mono-num font-semibold text-[var(--semantic-loss)]">
                  · {isId ? nextHigh.countdownId : nextHigh.countdownEn}
                </span>
                <span className="hidden text-[10px] text-[var(--ink-secondary)] sm:inline">
                  ({nextHigh.timeWib} WIB)
                </span>
              </button>
              <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                · {isId ? "Aset Terdampak:" : "Exposed:"}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1">
                {nextHigh.affectedSymbols.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => openAssetDeepDive(sym)}
                    className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--semantic-loss)]/35 bg-card/85 px-1.5 py-0.5 text-[9px] font-semibold text-foreground transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                  >
                    {sym}
                  </button>
                ))}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-[5px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] text-[var(--ink-secondary)]">
              <Alarm size={13} className="text-[var(--ink-muted)]" />
              <span>
                {isId
                  ? "Tidak ada rilis HIGH-Impact AS dalam 24 jam ke depan"
                  : "No HIGH-impact US releases scheduled in the next 24h"}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-border bg-secondary/50 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-[var(--accent-phi)]"
        >
          {open ? <CaretDown size={12} /> : <CaretRight size={12} />}
          <span>{isId ? "Checklist Swing 5-Langkah" : "5-Step Swing Checklist"}</span>
          <Badge variant={completedCount === SWING_STEPS.length ? "profit" : "phi"} className="text-[9px]">
            {completedCount}/{SWING_STEPS.length}
          </Badge>
        </button>
      </div>

      {open && (
        <div className="space-y-2 border-t border-border bg-secondary/20 px-3.5 py-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Rutinitas Harian / Mingguan Swing Trader" : "Daily / Weekly Swing Trader Routine"}
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={resetSwingChecklist}
                className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--ink-muted)] hover:text-foreground"
              >
                <ArrowCounterClockwise size={11} />
                <span>Reset</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1.5 md:grid-cols-5">
            {SWING_STEPS.map((step) => {
              const checked = Boolean(swingChecklist[step.id])
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggleSwingChecklistItem(step.id)}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-[5px] border p-2.5 text-left transition-colors",
                    checked
                      ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/30"
                      : "border-border bg-card hover:border-[var(--border-strong)]"
                  )}
                >
                  {checked ? (
                    <CheckSquare size={15} weight="fill" className="mt-0.5 shrink-0 text-[var(--semantic-profit)]" />
                  ) : (
                    <Square size={15} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={cn(
                        "text-[11px] font-semibold",
                        checked ? "line-through text-[var(--ink-secondary)]" : "text-foreground"
                      )}
                    >
                      {isId ? step.titleId : step.titleEn}
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-[var(--ink-muted)]">
                      {isId ? step.descId : step.descEn}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}

export function PreEventExposureBadge({
  symbol,
  nextEvent
}: {
  readonly symbol: string
  readonly nextEvent: NextHighImpactInfo | null
}) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  if (!nextEvent || !nextEvent.affectedSymbols.includes(symbol.toUpperCase())) return null
  return (
    <Badge variant="loss" className="gap-1 text-[9px]">
      <WarningCircle size={10} weight="fill" />
      <span>
        {nextEvent.name.slice(0, 18)} · {isId ? nextEvent.countdownId : nextEvent.countdownEn}
      </span>
    </Badge>
  )
}
