import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { ArrowRight, WarningCircle } from "@phosphor-icons/react"
import {
  KILLZONE_SESSIONS,
  formatMinutesDuration,
  getKillzoneSnapshot,
  type KillzoneLiveEvent,
  type KillzoneSessionId
} from "@phark/shared"
import type { EconomicNewsEvent } from "../lib/api"
import { SegmentedTabs } from "./ui/Primitives"
import { cn } from "../lib/cn"

type TzViewMode = "both" | "wib" | "ny"

interface NewsDialPin {
  id: string
  title: string
  country: string
  nyMin: number
  wibTime: string
  nyTime: string
  actual: string | null
  actualStatus: "better" | "worse" | "inline" | null
  forecast: string | null
  previous: string | null
}

const SESSION_META: Record<
  KillzoneSessionId,
  {
    roman: string
    shortLabel: string
    startMin: number
    endMin: number
    ribbonStart: number
    ribbonEnd: number
  }
> = {
  asian: {
    roman: "I",
    shortLabel: "Asian",
    startMin: 20 * 60,
    endMin: 24 * 60,
    ribbonStart: 20 * 60,
    ribbonEnd: 24 * 60
  },
  london: {
    roman: "II",
    shortLabel: "London",
    startMin: 2 * 60,
    endMin: 5 * 60,
    ribbonStart: 2 * 60,
    ribbonEnd: 5 * 60
  },
  ny_am: {
    roman: "III",
    shortLabel: "NY AM",
    startMin: 7 * 60,
    endMin: 12 * 60,
    ribbonStart: 7 * 60,
    ribbonEnd: 12 * 60
  },
  ny_pm: {
    roman: "IV",
    shortLabel: "NY PM",
    startMin: 12 * 60,
    endMin: 16 * 60 + 30,
    ribbonStart: 12 * 60,
    ribbonEnd: 16 * 60 + 30
  }
}

const SESSION_ORDER: KillzoneSessionId[] = ["asian", "london", "ny_am", "ny_pm"]

const ROMAN_12_HOURS: { hour: number; label: string; major: boolean }[] = [
  { hour: 0, label: "XII", major: true },
  { hour: 1, label: "I", major: false },
  { hour: 2, label: "II", major: false },
  { hour: 3, label: "III", major: true },
  { hour: 4, label: "IV", major: false },
  { hour: 5, label: "V", major: false },
  { hour: 6, label: "VI", major: true },
  { hour: 7, label: "VII", major: false },
  { hour: 8, label: "VIII", major: false },
  { hour: 9, label: "IX", major: true },
  { hour: 10, label: "X", major: false },
  { hour: 11, label: "XI", major: false }
]

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  }
}

function clipIntervalToHalf(
  nyStartMin: number,
  nyEndMin: number,
  offsetMin: number,
  half: "am" | "pm"
): [number, number][] {
  const span = nyEndMin <= nyStartMin ? nyEndMin + 1440 - nyStartMin : nyEndMin - nyStartMin
  const startDisp = (((nyStartMin + offsetMin) % 1440) + 1440) % 1440
  const rawSegs: [number, number][] =
    startDisp + span <= 1440
      ? [[startDisp, startDisp + span]]
      : [
          [startDisp, 1440],
          [0, startDisp + span - 1440]
        ]
  const halfStart = half === "am" ? 0 : 720
  const halfEnd = half === "am" ? 720 : 1440
  const clipped: [number, number][] = []
  for (const [s, e] of rawSegs) {
    const cs = Math.max(s, halfStart)
    const ce = Math.min(e, halfEnd)
    if (ce - cs > 0.5) {
      clipped.push([cs - halfStart, ce - halfStart])
    }
  }
  return clipped
}

function describeArc12h(
  cx: number,
  cy: number,
  r: number,
  startIn12h: number,
  endIn12h: number
): string {
  const span = Math.max(2, Math.min(719, endIn12h - startIn12h))
  const startAngle = (startIn12h / 720) * 360
  const endAngle = ((startIn12h + span) / 720) * 360
  const start = polarToCartesian(cx, cy, r, startAngle)
  const end = polarToCartesian(cx, cy, r, endAngle)
  const largeArc = span > 360 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

function describeAnnularSector12h(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startIn12h: number,
  endIn12h: number,
  gapDeg = 1.6
): string {
  const span = Math.max(4, Math.min(718, endIn12h - startIn12h))
  const startAngle = (startIn12h / 720) * 360 + gapDeg / 2
  const endAngle = ((startIn12h + span) / 720) * 360 - gapDeg / 2
  const spanDeg = Math.max(2, endAngle - startAngle)
  const largeArc = spanDeg > 180 ? 1 : 0
  const oStart = polarToCartesian(cx, cy, rOuter, startAngle)
  const oEnd = polarToCartesian(cx, cy, rOuter, endAngle)
  const iEnd = polarToCartesian(cx, cy, rInner, endAngle)
  const iStart = polarToCartesian(cx, cy, rInner, startAngle)
  return [
    `M ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${oEnd.x.toFixed(2)} ${oEnd.y.toFixed(2)}`,
    `L ${iEnd.x.toFixed(2)} ${iEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${iStart.x.toFixed(2)} ${iStart.y.toFixed(2)}`,
    "Z"
  ].join(" ")
}

function pointAngleInHalf(
  nyMin: number,
  offsetMin: number,
  half: "am" | "pm"
): number | null {
  const disp = (((nyMin + offsetMin) % 1440) + 1440) % 1440
  const halfStart = half === "am" ? 0 : 720
  const halfEnd = half === "am" ? 720 : 1440
  if (disp < halfStart || disp >= halfEnd) return null
  return ((disp - halfStart) / 720) * 360
}

function cleanTitle(raw: string): string {
  return raw.replace(/\s*—\s*/g, ": ")
}

function formatHourMin(mins: number): string {
  const norm = ((Math.round(mins) % 1440) + 1440) % 1440
  const h = Math.floor(norm / 60)
  const m = norm % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

const DIAL_CX = 230
const DIAL_CY = 230

const NY_HM_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const WIB_HM_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const NY_HMS_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
})

const WIB_HMS_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
})

function formatClockPartsHms(fmt: Intl.DateTimeFormat, date: Date): string {
  const raw = fmt.format(date)
  return raw.startsWith("24:") ? `00:${raw.slice(3)}` : raw
}

function getNyMinutesFromIso(iso: string): number {
  const parts = NY_HM_FMT.formatToParts(new Date(iso))
  const hRaw = Number(parts.find((p) => p.type === "hour")?.value ?? 0)
  const h = hRaw === 24 ? 0 : hRaw
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0)
  return h * 60 + m
}

function formatClockInTz(iso: string, timeZone: "Asia/Jakarta" | "America/New_York"): string {
  const fmt = timeZone === "America/New_York" ? NY_HM_FMT : WIB_HM_FMT
  const raw = fmt.format(new Date(iso))
  return raw.startsWith("24:") ? `00:${raw.slice(3)}` : raw
}

const OUTER_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angle = (idx / 60) * 360
  const isCardinal = idx % 15 === 0
  const isHour = idx % 5 === 0
  const p1 = polarToCartesian(
    DIAL_CX,
    DIAL_CY,
    isCardinal ? 189 : isHour ? 193 : 196.5,
    angle
  )
  const p2 = polarToCartesian(DIAL_CX, DIAL_CY, 200.5, angle)
  return { idx, isCardinal, isHour, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
})

const ROMAN_POSITIONS = ROMAN_12_HOURS.map((item) => {
  const angle = (item.hour / 12) * 360
  const pos = polarToCartesian(DIAL_CX, DIAL_CY, 220, angle)
  return { ...item, x: pos.x, y: pos.y }
})

const SECOND_DOTS = Array.from({ length: 60 }, (_, sec) => {
  const angle = (sec / 60) * 360
  const pt = polarToCartesian(DIAL_CX, DIAL_CY, 98, angle)
  return { sec, x: pt.x, y: pt.y, isQuarter: sec % 15 === 0 }
})

const DialLiveHandsAndReadout = memo(function DialLiveHandsAndReadout({
  tzMode,
  dialOffsetMin,
  dialHalf,
  nyTzShort,
  isWeekendClosed,
  activeSectorHeader,
  activeEventsCount
}: {
  tzMode: TzViewMode
  dialOffsetMin: number
  dialHalf: "am" | "pm"
  nyTzShort: string
  isWeekendClosed: boolean
  activeSectorHeader: string
  activeEventsCount: number
}) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const nyLabel = formatClockPartsHms(NY_HMS_FMT, now)
  const wibLabel = formatClockPartsHms(WIB_HMS_FMT, now)
  const nyParts = nyLabel.split(":")
  const nyH = Number(nyParts[0]) || 0
  const nyM = Number(nyParts[1]) || 0
  const currentSeconds = Number(nyParts[2]) || 0
  const exactNyMin = nyH * 60 + nyM + currentSeconds / 60
  const currentDispMin = (((exactNyMin + dialOffsetMin) % 1440) + 1440) % 1440
  const currentHalf: "am" | "pm" = currentDispMin < 720 ? "am" : "pm"
  const showLiveHands = !isWeekendClosed && dialHalf === currentHalf
  const hourHandAngle = ((currentDispMin % 720) / 720) * 360
  const minuteHandAngle = ((currentDispMin % 60) / 60) * 360

  const hourTail = polarToCartesian(DIAL_CX, DIAL_CY, 94, hourHandAngle)
  const hourPomme = polarToCartesian(DIAL_CX, DIAL_CY, 162, hourHandAngle)
  const hourTip = polarToCartesian(DIAL_CX, DIAL_CY, 185, hourHandAngle)
  const minTail = polarToCartesian(DIAL_CX, DIAL_CY, 94, minuteHandAngle)
  const minTip = polarToCartesian(DIAL_CX, DIAL_CY, 198, minuteHandAngle)

  return (
    <g>
      {SECOND_DOTS.map((dot) => {
        const isCurrentSec = showLiveHands && dot.sec === currentSeconds
        return (
          <circle
            key={dot.sec}
            cx={dot.x}
            cy={dot.y}
            r={isCurrentSec ? 2.1 : dot.isQuarter ? 1.15 : 0.65}
            fill={isCurrentSec ? "var(--accent-phi)" : "var(--ink-muted)"}
            fillOpacity={isCurrentSec ? 1 : dot.isQuarter ? 0.5 : 0.25}
          />
        )
      })}

      {showLiveHands ? (
        <g>
          <line
            x1={minTail.x}
            y1={minTail.y}
            x2={minTip.x}
            y2={minTip.y}
            stroke="var(--ink-primary)"
            strokeOpacity="0.55"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <circle cx={minTip.x} cy={minTip.y} r="1.8" fill="var(--ink-primary)" fillOpacity="0.6" />
          <line
            x1={hourTail.x}
            y1={hourTail.y}
            x2={hourTip.x}
            y2={hourTip.y}
            stroke="var(--accent-phi)"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle
            cx={hourPomme.x}
            cy={hourPomme.y}
            r="4"
            fill="var(--bg-surface)"
            stroke="var(--accent-phi)"
            strokeWidth="1.6"
          />
          <circle cx={hourTail.x} cy={hourTail.y} r="2.6" fill="var(--accent-phi)" />
        </g>
      ) : null}

      <circle
        cx={DIAL_CX}
        cy={DIAL_CY}
        r={90}
        fill="var(--bg-surface)"
        stroke="var(--border-subtle)"
        strokeWidth="1"
      />
      <circle
        cx={DIAL_CX}
        cy={DIAL_CY}
        r={85.5}
        fill="none"
        stroke="var(--border-subtle)"
        strokeOpacity="0.6"
        strokeWidth="0.6"
      />

      <text
        x={DIAL_CX}
        y={DIAL_CY + 24}
        textAnchor="middle"
        className="pointer-events-none select-none fill-[var(--ink-primary)] opacity-[0.04]"
        style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontSize: 92 }}
      >
        Φ
      </text>

      <text
        x={DIAL_CX}
        y={DIAL_CY - 41}
        textAnchor="middle"
        className="font-mono-num fill-[var(--accent-phi)] text-[9.5px] font-medium tracking-[0.22em]"
      >
        {activeSectorHeader}
      </text>

      <text
        x={DIAL_CX}
        y={DIAL_CY - 6}
        textAnchor="middle"
        className="font-mono-num fill-[var(--ink-primary)] text-[25px] font-medium tracking-tight"
      >
        {tzMode === "ny" ? nyLabel : wibLabel}
      </text>

      <text
        x={DIAL_CX}
        y={DIAL_CY + 15}
        textAnchor="middle"
        className="font-mono-num fill-[var(--ink-muted)] text-[9.5px] tracking-[0.08em]"
      >
        {tzMode === "ny"
          ? `NEW YORK · ${nyTzShort}`
          : tzMode === "wib"
            ? "JAKARTA · WIB"
            : `WIB · NY ${nyLabel.slice(0, 5)} ${nyTzShort}`}
      </text>

      <line
        x1={DIAL_CX - 28}
        y1={DIAL_CY + 29}
        x2={DIAL_CX + 28}
        y2={DIAL_CY + 29}
        stroke="var(--border-subtle)"
        strokeWidth="0.9"
      />

      <text
        x={DIAL_CX}
        y={DIAL_CY + 45}
        textAnchor="middle"
        className={cn(
          "font-mono-num text-[9px] font-semibold tracking-[0.18em]",
          isWeekendClosed ? "fill-[var(--ink-muted)]" : "fill-[var(--accent-phi)]"
        )}
      >
        {isWeekendClosed ? "CLOSED" : activeEventsCount > 0 ? `${activeEventsCount} ACTIVE` : "STANDBY"}
      </text>
    </g>
  )
})

function getCategoryLabel(category: KillzoneLiveEvent["category"]): string {
  if (category === "sb") return "SILVER BULLET"
  if (category === "macro") return "MACRO"
  if (category === "open") return "KEY OPEN"
  if (category === "session") return "SESSION"
  return "WINDOW"
}

function getCategoryShortTag(category: KillzoneLiveEvent["category"]): string {
  if (category === "sb") return "SB"
  if (category === "macro") return "MACRO"
  if (category === "open") return "OPEN"
  if (category === "session") return "SESI"
  return "RANGE"
}

export const KillzoneChronometer = memo(function KillzoneChronometer({
  tzMode,
  isId,
  locale,
  highImpactToday,
  onOpenNewsTab
}: {
  tzMode: TzViewMode
  isId: boolean
  locale: "id" | "en"
  highImpactToday: EconomicNewsEvent[]
  onOpenNewsTab: () => void
}) {
  const [minuteKey, setMinuteKey] = useState(() => Math.floor(Date.now() / 60_000))

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMinuteKey(Math.floor(Date.now() / 60_000))
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const snap = useMemo(() => getKillzoneSnapshot(new Date(minuteKey * 60_000)), [minuteKey])

  const [selectedSession, setSelectedSession] = useState<KillzoneSessionId>(snap.activeSession)
  const [inspectedEventId, setInspectedEventId] = useState<string | null>(null)
  const [inspectedNewsId, setInspectedNewsId] = useState<string | null>(null)
  const [manualHalf, setManualHalf] = useState<"am" | "pm" | null>(null)

  const exactNyMin = snap.nyMinutesOfDay
  const dialOffsetMin = tzMode === "ny" ? 0 : snap.nyOffsetToWibMinutes
  const currentDispMin = (((exactNyMin + dialOffsetMin) % 1440) + 1440) % 1440
  const currentHalf: "am" | "pm" = currentDispMin < 720 ? "am" : "pm"
  const dialHalf: "am" | "pm" = manualHalf ?? currentHalf

  const focusSessionOnDial = useCallback(
    (sid: KillzoneSessionId) => {
      setSelectedSession(sid)
      setInspectedNewsId(null)
      const meta = SESSION_META[sid]
      const amSegs = clipIntervalToHalf(meta.startMin, meta.endMin, dialOffsetMin, "am")
      const pmSegs = clipIntervalToHalf(meta.startMin, meta.endMin, dialOffsetMin, "pm")
      const amSpan = amSegs.reduce((acc, [s, e]) => acc + (e - s), 0)
      const pmSpan = pmSegs.reduce((acc, [s, e]) => acc + (e - s), 0)
      if (amSpan > pmSpan) {
        setManualHalf(currentHalf === "am" ? null : "am")
      } else if (pmSpan > amSpan) {
        setManualHalf(currentHalf === "pm" ? null : "pm")
      }
    },
    [dialOffsetMin, currentHalf]
  )

  const newsPins = useMemo<NewsDialPin[]>(
    () =>
      highImpactToday.map((ev) => ({
        id: ev.id,
        title: ev.title,
        country: ev.country,
        nyMin: getNyMinutesFromIso(ev.dateIso),
        wibTime: formatClockInTz(ev.dateIso, "Asia/Jakarta"),
        nyTime: formatClockInTz(ev.dateIso, "America/New_York"),
        actual: ev.actual,
        actualStatus: ev.actualStatus,
        forecast: ev.forecast,
        previous: ev.previous
      })),
    [highImpactToday]
  )

  const inspectedEvent = useMemo(() => {
    if (inspectedEventId) {
      return snap.events.find((e) => e.id === inspectedEventId) ?? null
    }
    return snap.activeEvents[0] ?? snap.nextMacroOrSb ?? snap.nextKeyEvent
  }, [inspectedEventId, snap])

  const inspectedNews = useMemo(
    () => (inspectedNewsId ? newsPins.find((n) => n.id === inspectedNewsId) ?? null : null),
    [inspectedNewsId, newsPins]
  )

  const primaryActive = snap.activeEvents[0] ?? null
  const primaryActivePct = useMemo(() => {
    if (!primaryActive || primaryActive.endMin === null) return 100
    const duration = Math.max(1, primaryActive.endMin - primaryActive.startMin)
    const elapsed = Math.max(0, exactNyMin - primaryActive.startMin)
    return Math.max(2, Math.min(100, Math.round((elapsed / duration) * 100)))
  }, [primaryActive, exactNyMin])

  const macroAndSbEvents = useMemo(
    () => snap.events.filter((e) => e.category === "sb" || e.category === "macro"),
    [snap.events]
  )

  const openPinEvents = useMemo(
    () => snap.events.filter((e) => e.category === "open"),
    [snap.events]
  )

  const selectedSessionDef =
    KILLZONE_SESSIONS.find((s) => s.id === selectedSession) ?? KILLZONE_SESSIONS[0]
  const selectedSessionMeta = SESSION_META[selectedSession]

  const sessionEvents = useMemo(
    () =>
      snap.events
        .filter((e) => e.session === selectedSession)
        .slice()
        .sort((a, b) => {
          if (a.startMin !== b.startMin) return a.startMin - b.startMin
          const weight = (c: KillzoneLiveEvent["category"]) =>
            c === "session" ? 0 : c === "window" ? 1 : c === "sb" ? 2 : c === "macro" ? 3 : 4
          return weight(a.category) - weight(b.category)
        }),
    [snap.events, selectedSession]
  )

  const ribbonSpan = selectedSessionMeta.ribbonEnd - selectedSessionMeta.ribbonStart
  const ribbonTicks = useMemo(() => {
    const out: number[] = []
    for (let m = selectedSessionMeta.ribbonStart; m <= selectedSessionMeta.ribbonEnd; m += 60) {
      out.push(m)
    }
    return out
  }, [selectedSessionMeta])

  const playheadPct = useMemo(() => {
    if (snap.isWeekendClosed) return null
    if (
      exactNyMin < selectedSessionMeta.ribbonStart ||
      exactNyMin > selectedSessionMeta.ribbonEnd
    ) {
      return null
    }
    return ((exactNyMin - selectedSessionMeta.ribbonStart) / ribbonSpan) * 100
  }, [exactNyMin, selectedSessionMeta, ribbonSpan, snap.isWeekendClosed])

  const cx = DIAL_CX
  const cy = DIAL_CY
  const activeSectorMeta = SESSION_META[snap.activeSession]
  const activeSectorHeader = snap.isWeekendClosed
    ? "WEEKEND"
    : `${activeSectorMeta.roman} · ${activeSectorMeta.shortLabel.toUpperCase()}`
  const nextTriggerAngle = snap.nextMacroOrSb
    ? pointAngleInHalf(snap.nextMacroOrSb.startMin, dialOffsetMin, dialHalf)
    : null

  return (
    <div className="min-w-0 space-y-6">
      <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="grid min-w-0 lg:grid-cols-12 lg:divide-x lg:divide-[var(--border-subtle)]">
          <div className="flex min-w-0 flex-col items-center justify-between gap-4 p-4 sm:p-8 lg:col-span-6">
            <div className="flex w-full max-w-[420px] items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-medium tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                {tzMode === "ny" ? `DIAL · NY (${snap.nyTzShort})` : "DIAL · WIB"}
              </span>
              <div className="inline-flex rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 font-mono-num text-[10px]">
                <button
                  type="button"
                  onClick={() => setManualHalf(currentHalf === "am" ? null : "am")}
                  className={cn(
                    "cursor-pointer rounded-[2px] px-2 py-0.5 font-medium transition-colors",
                    dialHalf === "am"
                      ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  AM 00-12{currentHalf === "am" ? " ·" : ""}
                </button>
                <button
                  type="button"
                  onClick={() => setManualHalf(currentHalf === "pm" ? null : "pm")}
                  className={cn(
                    "cursor-pointer rounded-[2px] px-2 py-0.5 font-medium transition-colors",
                    dialHalf === "pm"
                      ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  PM 12-24{currentHalf === "pm" ? " ·" : ""}
                </button>
              </div>
            </div>

            <div className="w-full max-w-[420px]">
              <svg
                viewBox="-8 -8 476 476"
                className="h-auto w-full select-none"
                role="img"
                aria-label="ΦARK 12-Hour Classical Roman Horological Chronometer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={205}
                  fill="var(--bg-canvas)"
                  stroke="var(--border-strong)"
                  strokeOpacity="0.6"
                  strokeWidth="1"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={201}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="0.75"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={160}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="0.75"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={127}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="0.75"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={112}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeOpacity="0.65"
                  strokeWidth="0.5"
                />

                {OUTER_TICKS.map((tick) => (
                  <line
                    key={tick.idx}
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    stroke={tick.isCardinal ? "var(--ink-primary)" : "var(--ink-muted)"}
                    strokeOpacity={tick.isCardinal ? 0.9 : tick.isHour ? 0.6 : 0.25}
                    strokeWidth={tick.isCardinal ? 1.6 : tick.isHour ? 1 : 0.55}
                  />
                ))}

                {ROMAN_POSITIONS.map((item) => (
                  <text
                    key={item.hour}
                    x={item.x}
                    y={item.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={cn(
                      "font-editorial",
                      item.major
                        ? "fill-[var(--ink-primary)] text-[14px] font-semibold"
                        : "fill-[var(--ink-muted)] text-[11.5px] font-medium"
                    )}
                  >
                    {item.label}
                  </text>
                ))}

                {SESSION_ORDER.map((sid) => {
                  const meta = SESSION_META[sid]
                  const isSelected = selectedSession === sid
                  const isLive = !snap.isWeekendClosed && snap.activeSession === sid
                  const segments = clipIntervalToHalf(
                    meta.startMin,
                    meta.endMin,
                    dialOffsetMin,
                    dialHalf
                  )
                  if (segments.length === 0) return null
                  return (
                    <g
                      key={sid}
                      role="button"
                      tabIndex={0}
                      aria-label={`${meta.roman} ${meta.shortLabel}`}
                      className="cursor-pointer outline-none"
                      onClick={() => {
                        setSelectedSession(sid)
                        setInspectedNewsId(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          setSelectedSession(sid)
                          setInspectedNewsId(null)
                        }
                      }}
                    >
                      {segments.map(([segS, segE], segIdx) => {
                        const sectorPath = describeAnnularSector12h(
                          cx,
                          cy,
                          162,
                          185,
                          segS,
                          segE,
                          1.6
                        )
                        const midAngle = (((segS + segE) / 2) / 720) * 360
                        const labelPos = polarToCartesian(cx, cy, 173.5, midAngle)
                        return (
                          <g key={`${sid}-${segIdx}`}>
                            <path
                              d={sectorPath}
                              fill={isLive ? "var(--accent-phi)" : "var(--bg-subtle)"}
                              fillOpacity={isLive ? 0.14 : isSelected ? 0.95 : 0.55}
                              stroke={
                                isLive
                                  ? "var(--accent-phi)"
                                  : isSelected
                                    ? "var(--ink-primary)"
                                    : "var(--border-subtle)"
                              }
                              strokeOpacity={isLive ? 0.65 : isSelected ? 0.65 : 0.9}
                              strokeWidth={isSelected || isLive ? 1.15 : 0.75}
                              className="transition-colors duration-200"
                            />
                            {isLive && segE - segS >= 10 ? (
                              <path
                                d={describeArc12h(cx, cy, 185, segS + 3, segE - 3)}
                                fill="none"
                                stroke="var(--accent-phi)"
                                strokeWidth="2.2"
                                strokeLinecap="butt"
                              />
                            ) : null}
                            {segE - segS >= 45 ? (
                              <text
                                x={labelPos.x}
                                y={labelPos.y}
                                textAnchor="middle"
                                dominantBaseline="central"
                                className={cn(
                                  "font-editorial pointer-events-none text-[11.5px] font-semibold",
                                  isLive
                                    ? "fill-[var(--accent-phi)]"
                                    : isSelected
                                      ? "fill-[var(--ink-primary)]"
                                      : "fill-[var(--ink-muted)]"
                                )}
                              >
                                {meta.roman}
                              </text>
                            ) : null}
                          </g>
                        )
                      })}
                    </g>
                  )
                })}

                {macroAndSbEvents.flatMap((ev) => {
                  const endM = ev.endMin ?? ev.startMin + 15
                  const isSb = ev.category === "sb"
                  const radius = isSb ? 148 : 136
                  const isActive = ev.status === "active"
                  const isInspected = inspectedEvent?.id === ev.id && !inspectedNews
                  const segs = clipIntervalToHalf(ev.startMin, endM, dialOffsetMin, dialHalf)
                  return segs.map(([segS, segE], segIdx) => {
                    const d = describeArc12h(cx, cy, radius, segS, segE)
                    return (
                      <path
                        key={`${ev.id}-${segIdx}`}
                        d={d}
                        fill="none"
                        stroke={
                          isActive || isInspected || isSb
                            ? "var(--accent-phi)"
                            : "var(--ink-primary)"
                        }
                        strokeWidth={isActive || isInspected ? 6 : isSb ? 4 : 3.2}
                        strokeOpacity={
                          isActive || isInspected ? 1 : isSb ? 0.55 : 0.34
                        }
                        strokeLinecap="butt"
                        className="cursor-pointer transition-opacity duration-200 hover:stroke-opacity-100"
                        onMouseEnter={() => {
                          setInspectedNewsId(null)
                          setInspectedEventId(ev.id)
                        }}
                        onClick={() => {
                          setSelectedSession(ev.session)
                          setInspectedNewsId(null)
                          setInspectedEventId(ev.id)
                        }}
                      />
                    )
                  })
                })}

                {openPinEvents.map((ev) => {
                  const angle = pointAngleInHalf(ev.startMin, dialOffsetMin, dialHalf)
                  if (angle === null) return null
                  const pt = polarToCartesian(cx, cy, 119.5, angle)
                  const isActive = ev.status === "active"
                  const isInspected = inspectedEvent?.id === ev.id && !inspectedNews
                  const size = isInspected || isActive ? 7.5 : 5.5
                  return (
                    <g
                      key={ev.id}
                      transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(45)`}
                      className="cursor-pointer"
                      onMouseEnter={() => {
                        setInspectedNewsId(null)
                        setInspectedEventId(ev.id)
                      }}
                      onClick={() => {
                        setSelectedSession(ev.session)
                        setInspectedNewsId(null)
                        setInspectedEventId(ev.id)
                      }}
                    >
                      <rect
                        x={-size / 2}
                        y={-size / 2}
                        width={size}
                        height={size}
                        fill={
                          isActive || isInspected ? "var(--accent-phi)" : "var(--bg-surface)"
                        }
                        stroke={
                          isActive || isInspected ? "var(--accent-phi)" : "var(--ink-secondary)"
                        }
                        strokeWidth="1.2"
                      />
                    </g>
                  )
                })}

                {nextTriggerAngle !== null && !snap.isWeekendClosed ? (
                  <g
                    transform={`translate(${polarToCartesian(cx, cy, 193, nextTriggerAngle).x.toFixed(1)}, ${polarToCartesian(cx, cy, 193, nextTriggerAngle).y.toFixed(1)}) rotate(${nextTriggerAngle.toFixed(1)})`}
                  >
                    <polygon points="0,4 -3.2,-2.5 3.2,-2.5" fill="var(--ink-primary)" />
                  </g>
                ) : null}

                {newsPins.map((pin) => {
                  const angle = pointAngleInHalf(pin.nyMin, dialOffsetMin, dialHalf)
                  if (angle === null) return null
                  const pt = polarToCartesian(cx, cy, 205, angle)
                  const isInspected = inspectedNews?.id === pin.id
                  return (
                    <g
                      key={pin.id}
                      transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${angle.toFixed(1)})`}
                      className="cursor-pointer"
                      onMouseEnter={() => setInspectedNewsId(pin.id)}
                      onClick={() => setInspectedNewsId(pin.id)}
                    >
                      <polygon
                        points={isInspected ? "0,7 -5,-4 5,-4" : "0,5.5 -3.8,-3 3.8,-3"}
                        fill="var(--semantic-loss)"
                        stroke="var(--bg-surface)"
                        strokeWidth="1"
                      />
                    </g>
                  )
                })}

                <DialLiveHandsAndReadout
                  tzMode={tzMode}
                  dialOffsetMin={dialOffsetMin}
                  dialHalf={dialHalf}
                  nyTzShort={snap.nyTzShort}
                  isWeekendClosed={snap.isWeekendClosed}
                  activeSectorHeader={activeSectorHeader}
                  activeEventsCount={snap.activeEvents.length}
                />
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 border-t border-[var(--border-subtle)] pt-3.5 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[3px] w-3.5 bg-[var(--accent-phi)]" />
                {isId ? "Aktif / Silver Bullet" : "Active / Silver Bullet"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[3px] w-3.5 bg-[var(--ink-primary)] opacity-45" />
                Macros
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rotate-45 border border-[var(--ink-secondary)] bg-[var(--bg-surface)]" />
                Key Opens
              </span>
              {newsPins.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 bg-[var(--semantic-loss)]" />
                  Red News
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-col divide-y divide-[var(--border-subtle)] lg:col-span-6">
            <div className="space-y-4 p-4 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono-num font-medium tracking-[0.18em] text-[var(--accent-phi)] uppercase">
                  {snap.isWeekendClosed
                    ? isId
                      ? "HOROLOGIUM · TUTUP"
                      : "HOROLOGIUM · CLOSED"
                    : `WATCH ${activeSectorMeta.roman} · ${snap.activeSessionLabel.toUpperCase()}`}
                </span>
                <span className="font-mono-num text-[var(--ink-muted)]">
                  {snap.nyDateLabel} · +{Math.round(snap.nyOffsetToWibMinutes / 60)}h WIB
                </span>
              </div>

              {primaryActive ? (
                <div className="space-y-4">
                  <div>
                    <p className="font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                      {isId ? "Rentang Waktu Saat Ini" : "Current Time Range"}
                    </p>
                    <h2 className="font-editorial mt-1 text-3xl font-normal tracking-tight text-[var(--ink-primary)] sm:text-[34px]">
                      {cleanTitle(primaryActive.title)}
                    </h2>
                    <p className="font-mono-num mt-1.5 text-xs text-[var(--ink-secondary)]">
                      {primaryActive.wibRangeLabel} WIB · {primaryActive.nyRangeLabel} NY ({snap.nyTzShort})
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="h-[2px] w-full overflow-hidden bg-[var(--border-subtle)]">
                      <div
                        className="h-full bg-[var(--accent-phi)] transition-all duration-700"
                        style={{ width: `${primaryActivePct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono-num text-[11px]">
                      <span className="text-[var(--ink-muted)]">
                        {primaryActivePct}% {isId ? "berjalan" : "elapsed"}
                      </span>
                      <span className="font-medium text-[var(--ink-primary)]">
                        {isId ? "Sisa" : "Remaining"}{" "}
                        {formatMinutesDuration(primaryActive.minutesRemaining, locale)}
                      </span>
                    </div>
                  </div>

                  {snap.activeEvents.length > 1 ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {snap.activeEvents.slice(1, 5).map((ev) => {
                        const isSelected = inspectedEvent?.id === ev.id && !inspectedNews
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              setInspectedNewsId(null)
                              setInspectedEventId(ev.id)
                              setSelectedSession(ev.session)
                            }}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] transition-colors",
                              isSelected
                                ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                            )}
                          >
                            <span>{cleanTitle(ev.title)}</span>
                            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              {formatMinutesDuration(ev.minutesRemaining, locale)}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                    {isId ? "Status Pasar" : "Market Status"}
                  </p>
                  <h2 className="font-editorial text-3xl font-normal text-[var(--ink-primary)]">
                    {snap.isWeekendClosed
                      ? isId
                        ? "Pasar Tutup Akhir Pekan"
                        : "Weekend Market Closed"
                      : isId
                        ? "Jeda Antar Sesi Aktif"
                        : "Inter-Session Standby"}
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    {snap.isWeekendClosed
                      ? isId
                        ? "Pasar Futures dan Forex tutup. Jendela evaluasi jurnal dan penyusunan Weekly Plan."
                        : "Futures and Forex markets closed. Window for journal review and Weekly Plan prep."
                      : isId
                        ? "Menunggu pembukaan macro atau Silver Bullet berikutnya."
                        : "Awaiting the next macro or Silver Bullet window."}
                  </p>
                </div>
              )}
            </div>

            <div className="grid divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-6 sm:px-8 sm:py-5">
                <p className="font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                  {isId ? "Trigger Berikutnya" : "Next Trigger"}
                </p>
                {snap.nextMacroOrSb ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSession(snap.nextMacroOrSb!.session)
                      setInspectedNewsId(null)
                      setInspectedEventId(snap.nextMacroOrSb!.id)
                    }}
                    className="mt-2 block w-full cursor-pointer text-left transition-opacity hover:opacity-80"
                  >
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      {cleanTitle(snap.nextMacroOrSb.title)}
                    </p>
                    <p className="font-mono-num mt-1 text-xs font-medium text-[var(--accent-phi)]">
                      {isId ? "Dalam" : "In"}{" "}
                      {formatMinutesDuration(snap.nextMacroOrSb.minutesUntilStart, locale)}
                    </p>
                    <p className="font-mono-num mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[var(--ink-muted)]">
                      <span className="whitespace-nowrap">{snap.nextMacroOrSb.wibRangeLabel} WIB</span>
                      <span className="whitespace-nowrap">{snap.nextMacroOrSb.nyRangeLabel} NY</span>
                    </p>
                  </button>
                ) : (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">-</p>
                )}
              </div>

              <div className="p-6 sm:px-8 sm:py-5">
                <p className="font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                  {inspectedNews
                    ? isId
                      ? "Inspeksi News"
                      : "News Pin"
                    : isId
                      ? "Inspeksi Dial"
                      : "Dial Inspector"}
                </p>
                {inspectedNews ? (
                  <div className="mt-2 space-y-1">
                    <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                      {inspectedNews.country} · {inspectedNews.title}
                    </p>
                    <p className="font-mono-num text-xs font-medium text-[var(--semantic-loss)]">
                      {inspectedNews.wibTime} WIB · {inspectedNews.nyTime} NY
                    </p>
                    <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {inspectedNews.actual ? (
                        <span
                          className={cn(
                            "mr-1.5 font-semibold",
                            inspectedNews.actualStatus === "better"
                              ? "text-[var(--semantic-profit)]"
                              : inspectedNews.actualStatus === "worse"
                                ? "text-[var(--semantic-loss)]"
                                : "text-[var(--ink-primary)]"
                          )}
                        >
                          Act {inspectedNews.actual} ·
                        </span>
                      ) : null}
                      {inspectedNews.forecast ? `Fcst ${inspectedNews.forecast}` : "High Impact"}
                      {inspectedNews.previous ? ` · Prev ${inspectedNews.previous}` : ""}
                    </p>
                  </div>
                ) : inspectedEvent ? (
                  <div className="mt-2 space-y-1">
                    <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                      {cleanTitle(inspectedEvent.title)}
                    </p>
                    <p className="font-mono-num flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                      <span className="whitespace-nowrap">{inspectedEvent.wibRangeLabel} WIB</span>
                      <span className="whitespace-nowrap">{inspectedEvent.nyRangeLabel} NY</span>
                    </p>
                    <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {getCategoryLabel(inspectedEvent.category)} ·{" "}
                      {inspectedEvent.status === "active"
                        ? isId
                          ? `Aktif (${formatMinutesDuration(inspectedEvent.minutesRemaining, locale)})`
                          : `Active (${formatMinutesDuration(inspectedEvent.minutesRemaining, locale)})`
                        : isId
                          ? `Dalam ${formatMinutesDuration(inspectedEvent.minutesUntilStart, locale)}`
                          : `In ${formatMinutesDuration(inspectedEvent.minutesUntilStart, locale)}`}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-[var(--border-subtle)] sm:grid-cols-4 sm:divide-y-0">
              {SESSION_ORDER.map((sid) => {
                const meta = SESSION_META[sid]
                const isLive = !snap.isWeekendClosed && snap.activeSession === sid
                const isSelected = selectedSession === sid
                const wibStart = formatHourMin(meta.startMin + snap.nyOffsetToWibMinutes)
                const wibEnd = formatHourMin(meta.endMin + snap.nyOffsetToWibMinutes)
                const nyStart = formatHourMin(meta.startMin)
                const nyEnd = formatHourMin(meta.endMin)
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => focusSessionOnDial(sid)}
                    className={cn(
                      "relative cursor-pointer px-4 py-3.5 text-left transition-colors",
                      isSelected
                        ? "bg-[var(--bg-canvas)]"
                        : "bg-[var(--bg-surface)] hover:bg-[var(--bg-canvas)]/60"
                    )}
                  >
                    {isLive ? (
                      <span className="absolute inset-x-0 top-0 h-[2px] bg-[var(--accent-phi)]" />
                    ) : isSelected ? (
                      <span className="absolute inset-x-0 top-0 h-[2px] bg-[var(--ink-primary)]" />
                    ) : null}
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          "inline-flex items-baseline gap-1.5 text-xs font-medium tracking-tight",
                          isLive
                            ? "text-[var(--accent-phi)]"
                            : isSelected
                              ? "text-[var(--ink-primary)]"
                              : "text-[var(--ink-secondary)]"
                        )}
                      >
                        <span className="font-editorial text-sm font-semibold">{meta.roman}</span>
                        <span>{meta.shortLabel}</span>
                      </span>
                      {isLive ? (
                        <span className="font-mono-num text-[9px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                          NOW
                        </span>
                      ) : null}
                    </div>
                    <p className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
                      {tzMode === "ny" ? `${nyStart}-${nyEnd} NY` : `${wibStart}-${wibEnd} WIB`}
                    </p>
                  </button>
                )
              })}
            </div>

            {highImpactToday.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 sm:px-8">
                <div className="flex items-center gap-2.5 border-l-2 border-[var(--semantic-loss)] pl-3 text-xs">
                  <WarningCircle className="h-4 w-4 shrink-0 text-[var(--semantic-loss)]" />
                  <span className="font-medium text-[var(--ink-primary)]">
                    {highImpactToday.length} Red News {isId ? "Hari Ini" : "Today"}
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {highImpactToday
                      .slice(0, 2)
                      .map(
                        (e) =>
                          `${e.country} ${formatClockInTz(e.dateIso, "Asia/Jakarta")} WIB`
                      )
                      .join(" · ")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenNewsTab}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  <span>{isId ? "Buka Kalender" : "Open Calendar"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="min-w-0 overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex min-w-0 flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] px-4 py-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-num text-[10px] font-medium tracking-[0.18em] text-[var(--accent-phi)] uppercase">
                CHRONOGRAM · WATCH {selectedSessionMeta.roman}
              </span>
              {!snap.isWeekendClosed && snap.activeSession === selectedSession ? (
                <span className="font-mono-num text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                  · LIVE
                </span>
              ) : null}
            </div>
            <h2 className="font-editorial text-2xl font-normal text-[var(--ink-primary)]">
              {selectedSessionDef.label}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              {isId ? selectedSessionDef.descId : selectedSessionDef.descEn}
            </p>
          </div>

          <SegmentedTabs<KillzoneSessionId>
            compact
            value={selectedSession}
            onChange={(val) => focusSessionOnDial(val)}
            ariaLabel="Select Killzone Watch"
            options={[
              { value: "asian", label: "I · Asian" },
              { value: "london", label: "II · London" },
              { value: "ny_am", label: "III · NY AM" },
              { value: "ny_pm", label: "IV · NY PM" }
            ]}
          />
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[740px]">
            <div className="grid grid-cols-[276px_1fr] items-end border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-5 py-3 sm:px-6">
              <div className="pr-4 font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                {isId ? "Jendela & Waktu" : "Window & Time"}
              </div>
              <div className="relative h-8">
                {ribbonTicks.map((m, idx) => {
                  const pct = ((m - selectedSessionMeta.ribbonStart) / ribbonSpan) * 100
                  const wibStr = formatHourMin(m + snap.nyOffsetToWibMinutes)
                  const nyStr = formatHourMin(m)
                  const alignClass =
                    idx === 0
                      ? "translate-x-0 text-left"
                      : idx === ribbonTicks.length - 1
                        ? "-translate-x-full text-right"
                        : "-translate-x-1/2 text-center"
                  return (
                    <div
                      key={m}
                      className={cn("absolute bottom-0 whitespace-nowrap", alignClass)}
                      style={{ left: `${pct}%` }}
                    >
                      <p className="font-mono-num text-[10px] font-medium text-[var(--ink-primary)]">
                        {tzMode === "ny" ? nyStr : wibStr}
                      </p>
                      {tzMode === "both" ? (
                        <p className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                          {nyStr} NY
                        </p>
                      ) : null}
                    </div>
                  )
                })}
                {playheadPct !== null ? (
                  <span
                    className="font-mono-num absolute -bottom-3 z-20 -translate-x-1/2 bg-[var(--accent-phi)] px-1.5 py-[1px] text-[8.5px] font-semibold tracking-wider text-[var(--bg-surface)] uppercase"
                    style={{ left: `${playheadPct}%` }}
                  >
                    NOW
                  </span>
                ) : null}
              </div>
            </div>

            <div className="relative divide-y divide-[var(--border-subtle)]/75">
              {sessionEvents.map((ev) => {
                const isOpen = ev.category === "open"
                const isSb = ev.category === "sb"
                const isMacro = ev.category === "macro"
                const isActive = ev.status === "active"
                const isSelected = inspectedEvent?.id === ev.id && !inspectedNews

                const clampedStart = Math.max(selectedSessionMeta.ribbonStart, ev.startMin)
                const clampedEnd = Math.min(
                  selectedSessionMeta.ribbonEnd,
                  ev.endMin ?? ev.startMin
                )
                const leftPct =
                  ((clampedStart - selectedSessionMeta.ribbonStart) / ribbonSpan) * 100
                const widthPct = isOpen
                  ? 0
                  : Math.max(1.6, ((clampedEnd - clampedStart) / ribbonSpan) * 100)

                return (
                  <button
                    key={ev.id}
                    type="button"
                    onMouseEnter={() => {
                      setInspectedNewsId(null)
                      setInspectedEventId(ev.id)
                    }}
                    onClick={() => {
                      setInspectedNewsId(null)
                      setInspectedEventId(ev.id)
                    }}
                    className={cn(
                      "grid w-full cursor-pointer grid-cols-[276px_1fr] items-center px-5 py-2.5 text-left transition-colors sm:px-6",
                      isSelected
                        ? "bg-[var(--bg-canvas)]"
                        : "hover:bg-[var(--bg-canvas)]/55"
                    )}
                  >
                    <div className="min-w-0 pr-5">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "truncate text-xs font-medium",
                            isActive
                              ? "text-[var(--accent-phi)]"
                              : "text-[var(--ink-primary)]"
                          )}
                        >
                          {cleanTitle(ev.title)}
                        </span>
                        <span className="font-mono-num shrink-0 text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
                          {getCategoryShortTag(ev.category)}
                        </span>
                      </div>
                      <p className="font-mono-num mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-[var(--ink-muted)]">
                        {tzMode === "ny" ? (
                          <span className="whitespace-nowrap">{ev.nyRangeLabel} NY</span>
                        ) : tzMode === "wib" ? (
                          <span className="whitespace-nowrap">{ev.wibRangeLabel} WIB</span>
                        ) : (
                          <>
                            <span className="whitespace-nowrap">{ev.wibRangeLabel} WIB</span>
                            <span className="whitespace-nowrap">{ev.nyRangeLabel} NY</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="relative h-7">
                      {ribbonTicks.map((m) => {
                        const pct = ((m - selectedSessionMeta.ribbonStart) / ribbonSpan) * 100
                        return (
                          <span
                            key={`g-${m}`}
                            className="pointer-events-none absolute top-[-10px] bottom-[-10px] w-px bg-[var(--border-subtle)]/55"
                            style={{ left: `${pct}%` }}
                          />
                        )
                      })}

                      {playheadPct !== null ? (
                        <span
                          className="pointer-events-none absolute top-[-10px] bottom-[-10px] z-10 w-px bg-[var(--accent-phi)]"
                          style={{ left: `${playheadPct}%` }}
                        />
                      ) : null}

                      {isOpen ? (
                        <span
                          className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
                          style={{ left: `${leftPct}%` }}
                        >
                          <span
                            className={cn(
                              "block h-2.5 w-2.5 rotate-45 border transition-colors",
                              isActive || isSelected
                                ? "border-[var(--accent-phi)] bg-[var(--accent-phi)]"
                                : "border-[var(--ink-secondary)] bg-[var(--bg-surface)]"
                            )}
                          />
                        </span>
                      ) : (
                        <span
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={cn(
                            "absolute top-1/2 -translate-y-1/2 rounded-[2px] border transition-colors",
                            isSb || isMacro ? "h-2.5" : "h-2",
                            isActive
                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi)]"
                              : isSb
                                ? "border-[var(--accent-phi)] bg-[var(--accent-phi)]/30"
                                : isMacro
                                  ? "border-[var(--ink-primary)]/50 bg-[var(--ink-primary)]/20"
                                  : "border-[var(--border-strong)]/70 bg-[var(--bg-subtle)]",
                            isSelected && !isActive && "border-[var(--ink-primary)]"
                          )}
                        />
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 px-5 py-3 text-[11px] text-[var(--ink-muted)] sm:px-6">
          <span>
            {isId
              ? "Pilih baris jendela waktu untuk melihat posisinya pada dial."
              : "Select any time window row to highlight its position on the dial."}
          </span>
          <span className="font-mono-num">
            {sessionEvents.length} {isId ? "penanda sesi" : "session markers"}
          </span>
        </div>
      </section>
    </div>
  )
})
