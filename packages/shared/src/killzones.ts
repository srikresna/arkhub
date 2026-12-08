export type KillzoneSessionId = "asian" | "london" | "ny_am" | "ny_pm"

export type KillzoneEventCategory = "session" | "open" | "sb" | "macro" | "window"

export interface KillzoneEventDefinition {
  id: string
  session: KillzoneSessionId
  category: KillzoneEventCategory
  title: string
  startMin: number
  endMin: number | null
  noteId?: string
  noteEn?: string
}

export interface KillzoneLiveEvent extends KillzoneEventDefinition {
  nyRangeLabel: string
  wibRangeLabel: string
  status: "active" | "upcoming" | "passed"
  minutesUntilStart: number
  minutesRemaining: number
}

export interface KillzoneSnapshot {
  nyDateLabel: string
  nyTimeLabel: string
  nyTzShort: string
  wibTimeLabel: string
  nyMinutesOfDay: number
  nyOffsetToWibMinutes: number
  isWeekendClosed: boolean
  activeSession: KillzoneSessionId
  activeSessionLabel: string
  activeEvents: KillzoneLiveEvent[]
  nextKeyEvent: KillzoneLiveEvent | null
  nextMacroOrSb: KillzoneLiveEvent | null
  events: KillzoneLiveEvent[]
}

const hm = (h: number, m: number) => h * 60 + m

export const KILLZONE_EVENTS: readonly KillzoneEventDefinition[] = [
  {
    id: "asian_session",
    session: "asian",
    category: "session",
    title: "Asian Session",
    startMin: hm(20, 0),
    endMin: hm(24, 0)
  },
  {
    id: "london_session",
    session: "london",
    category: "session",
    title: "London Session",
    startMin: hm(2, 0),
    endMin: hm(5, 0)
  },
  {
    id: "london_sb",
    session: "london",
    category: "sb",
    title: "London SB (Silver Bullet)",
    startMin: hm(3, 0),
    endMin: hm(4, 0)
  },
  {
    id: "am_premarket_sb",
    session: "ny_am",
    category: "sb",
    title: "Pre-Market SB",
    startMin: hm(7, 0),
    endMin: hm(8, 30)
  },
  {
    id: "am_macro_750",
    session: "ny_am",
    category: "macro",
    title: "AM Macro",
    startMin: hm(7, 50),
    endMin: hm(8, 10)
  },
  {
    id: "am_hydra_820",
    session: "ny_am",
    category: "macro",
    title: "AM Hydra Macro",
    startMin: hm(8, 20),
    endMin: hm(8, 40)
  },
  {
    id: "am_session",
    session: "ny_am",
    category: "session",
    title: "AM Session",
    startMin: hm(8, 30),
    endMin: hm(12, 0)
  },
  {
    id: "am_macro_850",
    session: "ny_am",
    category: "macro",
    title: "AM Macro",
    startMin: hm(8, 50),
    endMin: hm(9, 10)
  },
  {
    id: "am_hydra_920",
    session: "ny_am",
    category: "macro",
    title: "AM Hydra Macro",
    startMin: hm(9, 20),
    endMin: hm(9, 40)
  },
  {
    id: "am_equity_open",
    session: "ny_am",
    category: "open",
    title: "Equity Open & Opening Range Gap",
    startMin: hm(9, 30),
    endMin: null
  },
  {
    id: "am_macro_950",
    session: "ny_am",
    category: "macro",
    title: "AM Macro",
    startMin: hm(9, 50),
    endMin: hm(10, 10)
  },
  {
    id: "am_sb",
    session: "ny_am",
    category: "sb",
    title: "AM SB (Silver Bullet)",
    startMin: hm(10, 0),
    endMin: hm(11, 0)
  },
  {
    id: "am_hydra_1020",
    session: "ny_am",
    category: "macro",
    title: "AM Hydra Macro",
    startMin: hm(10, 20),
    endMin: hm(10, 40)
  },
  {
    id: "am_macro_1050",
    session: "ny_am",
    category: "macro",
    title: "AM Macro",
    startMin: hm(10, 50),
    endMin: hm(11, 10)
  },
  {
    id: "am_hydra_1120",
    session: "ny_am",
    category: "macro",
    title: "AM Hydra Macro",
    startMin: hm(11, 20),
    endMin: hm(11, 40)
  },
  {
    id: "pm_hydra_1220",
    session: "ny_pm",
    category: "macro",
    title: "PM Hydra Macro",
    startMin: hm(12, 20),
    endMin: hm(12, 40)
  },
  {
    id: "pm_macro_1250",
    session: "ny_pm",
    category: "macro",
    title: "PM Macro",
    startMin: hm(12, 50),
    endMin: hm(13, 10)
  },
  {
    id: "pm_hydra_1320",
    session: "ny_pm",
    category: "macro",
    title: "PM Hydra Macro",
    startMin: hm(13, 20),
    endMin: hm(13, 40)
  },
  {
    id: "pm_macro_1350",
    session: "ny_pm",
    category: "macro",
    title: "PM Macro",
    startMin: hm(13, 50),
    endMin: hm(14, 10)
  },
  {
    id: "pm_session",
    session: "ny_pm",
    category: "session",
    title: "PM Session",
    startMin: hm(14, 0),
    endMin: hm(16, 30)
  },
  {
    id: "pm_sb",
    session: "ny_pm",
    category: "sb",
    title: "PM SB (Silver Bullet)",
    startMin: hm(14, 0),
    endMin: hm(15, 0)
  },
  {
    id: "pm_hydra_1420",
    session: "ny_pm",
    category: "macro",
    title: "PM Hydra Macro",
    startMin: hm(14, 20),
    endMin: hm(14, 40)
  },
  {
    id: "pm_macro_1450",
    session: "ny_pm",
    category: "macro",
    title: "PM Macro",
    startMin: hm(14, 50),
    endMin: hm(15, 10)
  },
  {
    id: "pm_moc_bcr",
    session: "ny_pm",
    category: "window",
    title: "Last Hour (MOC) & Bonds Closing Range (BCR)",
    startMin: hm(15, 0),
    endMin: hm(16, 0)
  },
  {
    id: "pm_moc_macro",
    session: "ny_pm",
    category: "macro",
    title: "Market on Close Macro",
    startMin: hm(15, 15),
    endMin: hm(15, 45)
  },
  {
    id: "pm_set_macro",
    session: "ny_pm",
    category: "macro",
    title: "SET Macro",
    startMin: hm(15, 50),
    endMin: hm(16, 0)
  }
] as const

export const KILLZONE_SESSIONS: readonly {
  id: KillzoneSessionId
  label: string
  nySpan: string
  descId: string
  descEn: string
}[] = [
  {
    id: "asian",
    label: "Asian",
    nySpan: "20:00 – 00:00 NY",
    descId: "Sesi Asia untuk pembukaan dan akumulasi awal harian.",
    descEn: "Asian Session for opening liquidity and early daily accumulation."
  },
  {
    id: "london",
    label: "London",
    nySpan: "02:00 – 05:00 NY",
    descId: "London Session dan jendela London Silver Bullet.",
    descEn: "London Session and the London Silver Bullet window."
  },
  {
    id: "ny_am",
    label: "AM Session",
    nySpan: "07:00 – 12:00 NY",
    descId: "Pre-Market SB, Equity Open 09:30, AM Session, AM Silver Bullet, dan AM Macros.",
    descEn: "Pre-Market SB, 09:30 Equity Open, AM Session, AM Silver Bullet, and AM Macros."
  },
  {
    id: "ny_pm",
    label: "PM Session",
    nySpan: "12:00 – 16:30 NY",
    descId: "PM Session, PM Silver Bullet, Last Hour (MOC), dan PM Macros.",
    descEn: "PM Session, PM Silver Bullet, Last Hour (MOC), and PM Macros."
  }
] as const

function formatHm(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440
  const h = Math.floor(norm / 60)
  const m = norm % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

const timezonePartsFormatters = new Map<string, Intl.DateTimeFormat>()

function getCachedTimeZoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = timezonePartsFormatters.get(timeZone)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "short"
    })
    timezonePartsFormatters.set(timeZone, fmt)
  }
  return fmt
}

function resolveActiveSession(nyMinutesOfDay: number): KillzoneSessionId {
  if (nyMinutesOfDay >= hm(0, 0) && nyMinutesOfDay < hm(7, 0)) {
    return "london"
  }
  if (nyMinutesOfDay >= hm(7, 0) && nyMinutesOfDay < hm(12, 0)) {
    return "ny_am"
  }
  if (nyMinutesOfDay >= hm(12, 0) && nyMinutesOfDay < hm(16, 30)) {
    return "ny_pm"
  }
  return "asian"
}

function getTimeZoneParts(date: Date, timeZone: string) {
  const parts = getCachedTimeZoneFormatter(timeZone).formatToParts(date)
  let year = 1970
  let month = 1
  let day = 1
  let weekday = ""
  let hourRaw = 0
  let minute = 0
  let second = 0
  let tzShort = ""

  for (const p of parts) {
    switch (p.type) {
      case "year":
        year = Number(p.value)
        break
      case "month":
        month = Number(p.value)
        break
      case "day":
        day = Number(p.value)
        break
      case "weekday":
        weekday = p.value
        break
      case "hour":
        hourRaw = Number(p.value)
        break
      case "minute":
        minute = Number(p.value)
        break
      case "second":
        second = Number(p.value)
        break
      case "timeZoneName":
        tzShort = p.value
        break
    }
  }

  const hour = hourRaw === 24 ? 0 : hourRaw
  return {
    year,
    month,
    day,
    weekday,
    hour,
    minute,
    second,
    tzShort
  }
}

export function getKillzoneSessionAndWeekday(date: Date): {
  activeSession: KillzoneSessionId
  nyWeekday: string
} {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  const ny = getTimeZoneParts(safeDate, "America/New_York")
  const nyMinutesOfDay = ny.hour * 60 + ny.minute
  return {
    activeSession: resolveActiveSession(nyMinutesOfDay),
    nyWeekday: ny.weekday
  }
}

export function getKillzoneSnapshot(now: Date = new Date()): KillzoneSnapshot {
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now
  const ny = getTimeZoneParts(safeNow, "America/New_York")
  const wib = getTimeZoneParts(safeNow, "Asia/Jakarta")

  const nyMinutesOfDay = ny.hour * 60 + ny.minute
  const wibMinutesOfDay = wib.hour * 60 + wib.minute
  const rawDiff = wibMinutesOfDay - nyMinutesOfDay
  const nyOffsetToWibMinutes = ((rawDiff % 1440) + 1440) % 1440

  const isWeekendClosed =
    ny.weekday === "Sat" ||
    (ny.weekday === "Fri" && nyMinutesOfDay >= hm(17, 0)) ||
    (ny.weekday === "Sun" && nyMinutesOfDay < hm(18, 0))

  const activeSession = resolveActiveSession(nyMinutesOfDay)

  const events: KillzoneLiveEvent[] = KILLZONE_EVENTS.map((ev) => {
    const endNorm = ev.endMin === null ? ev.startMin + 5 : ev.endMin
    const nyRangeLabel =
      ev.endMin === null
        ? formatHm(ev.startMin)
        : `${formatHm(ev.startMin)} – ${ev.endMin === 1440 ? "00:00" : formatHm(ev.endMin)}`
    const wibStart = ev.startMin + nyOffsetToWibMinutes
    const wibRangeLabel =
      ev.endMin === null
        ? formatHm(wibStart)
        : `${formatHm(wibStart)} – ${formatHm(ev.endMin + nyOffsetToWibMinutes)}`

    const isActive =
      !isWeekendClosed && nyMinutesOfDay >= ev.startMin && nyMinutesOfDay < endNorm

    let minutesUntilStart = ev.startMin - nyMinutesOfDay
    if (minutesUntilStart < 0) minutesUntilStart += 1440

    const minutesRemaining = isActive ? Math.max(1, endNorm - nyMinutesOfDay) : 0
    const status: "active" | "upcoming" | "passed" = isActive
      ? "active"
      : ev.startMin > nyMinutesOfDay
        ? "upcoming"
        : "passed"

    return {
      ...ev,
      nyRangeLabel,
      wibRangeLabel,
      status,
      minutesUntilStart,
      minutesRemaining
    }
  })

  const activeEvents = events
    .filter((e) => e.status === "active")
    .sort((a, b) => a.minutesRemaining - b.minutesRemaining)

  const upcomingSorted = [...events]
    .filter((e) => e.status !== "active")
    .sort((a, b) => a.minutesUntilStart - b.minutesUntilStart)

  const nextKeyEvent = upcomingSorted[0] ?? null
  const nextMacroOrSb =
    upcomingSorted.find((e) => e.category === "macro" || e.category === "sb" || e.category === "open") ??
    nextKeyEvent

  const activeSessionLabel =
    KILLZONE_SESSIONS.find((s) => s.id === activeSession)?.label ?? "Asian"

  return {
    nyDateLabel: `${ny.weekday}, ${String(ny.day).padStart(2, "0")}/${String(ny.month).padStart(2, "0")}/${ny.year}`,
    nyTimeLabel: `${String(ny.hour).padStart(2, "0")}:${String(ny.minute).padStart(2, "0")}:${String(ny.second).padStart(2, "0")}`,
    nyTzShort: ny.tzShort || "ET",
    wibTimeLabel: `${String(wib.hour).padStart(2, "0")}:${String(wib.minute).padStart(2, "0")}:${String(wib.second).padStart(2, "0")}`,
    nyMinutesOfDay,
    nyOffsetToWibMinutes,
    isWeekendClosed,
    activeSession,
    activeSessionLabel,
    activeEvents,
    nextKeyEvent,
    nextMacroOrSb,
    events
  }
}

export function formatMinutesDuration(totalMinutes: number, locale: "id" | "en" = "id"): string {
  const m = Number.isFinite(totalMinutes) ? Math.max(0, Math.round(totalMinutes)) : 0
  const hours = Math.floor(m / 60)
  const mins = m % 60
  if (hours === 0) return locale === "id" ? `${mins}m` : `${mins}m`
  if (mins === 0) return locale === "id" ? `${hours}j` : `${hours}h`
  return locale === "id" ? `${hours}j ${mins}m` : `${hours}h ${mins}m`
}
