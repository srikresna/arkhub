import type { WatchTimezone } from "@phark/shared"

const TZ_MAP: Record<WatchTimezone, string> = {
  WIB: "Asia/Jakarta",
  ET: "America/New_York",
  UTC: "UTC"
}

export function formatTimestamp(iso: string | null | undefined, tz: WatchTimezone): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ_MAP[tz],
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(d)
  return `${formatted} ${tz}`
}

export function formatAgeShort(iso: string | null | undefined): string {
  if (!iso) return "N/A"
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return "now"
  const sec = Math.floor(ms / 1000)
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  if (hr < 48) return `${hr}h`
  return `${Math.floor(hr / 24)}d`
}

export function formatNumber(val: unknown, digits = 2): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  return val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
}

export function formatSigned(val: unknown, digits = 2): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const prefix = val > 0 ? "+" : ""
  return `${prefix}${val.toFixed(digits)}`
}

export function formatPrice(val: unknown, reference?: number): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const ref = Math.abs(reference ?? val)
  const digits = ref < 20 ? 5 : ref < 500 ? 3 : 2
  return val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
}

export function getActiveSessionLabel(now: Date = new Date()): string {
  const etHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "2-digit",
      hour12: false
    }).format(now)
  )
  if (etHour >= 18 || etHour < 3) return "Q1 · ASIA"
  if (etHour >= 3 && etHour < 9) return "Q2 · LONDON"
  if (etHour >= 9 && etHour < 16) return "Q3 · NY RTH"
  return "Q4 · NY CLOSE"
}
