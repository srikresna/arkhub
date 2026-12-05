import type { AssetClass } from "@phark/shared"

const WIB_TZ = "Asia/Jakarta"

const WIB_DATETIME_FMT = new Intl.DateTimeFormat("id-ID", {
  timeZone: WIB_TZ,
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const WIB_DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  timeZone: WIB_TZ,
  day: "2-digit",
  month: "short"
})

const WIB_TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: WIB_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const WIB_PARTS_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: WIB_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const WD_INDEX_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

export function truncateText(input: string, maxLen: number): string {
  const chars = Array.from(input)
  if (chars.length <= maxLen) return input
  return chars.slice(0, maxLen).join("")
}

export function normalizeSymbol(raw: string): string {
  return truncateText(raw.trim().toUpperCase().replaceAll("/", "").replace(/\s+/g, ""), 32)
}

export function detectAssetClass(symbol: string): AssetClass {
  const s = symbol.toUpperCase()
  if (
    s.includes("XAU") ||
    s.includes("XAG") ||
    s.includes("GOLD") ||
    s.includes("SILVER") ||
    s.startsWith("GC") ||
    s.startsWith("SI") ||
    s.startsWith("CL") ||
    s.startsWith("NG") ||
    s.includes("USOIL") ||
    s.includes("UKOIL") ||
    s.includes("WTI") ||
    s.includes("BRENT")
  ) {
    return "commodities"
  }
  if (
    s.includes("BTC") ||
    s.includes("ETH") ||
    s.includes("SOL") ||
    s.includes("XRP") ||
    s.includes("BNB") ||
    s.includes("DOGE") ||
    s.includes("ADA") ||
    s.includes("SUI") ||
    s.includes("USDT") ||
    s.includes("USDC") ||
    s.endsWith(".P")
  ) {
    return "crypto"
  }
  if (
    s.startsWith("NQ") ||
    s.startsWith("MNQ") ||
    s.startsWith("ES") ||
    s.startsWith("MES") ||
    s.startsWith("YM") ||
    s.startsWith("MYM") ||
    s.startsWith("RTY") ||
    s.includes("NAS100") ||
    s.includes("US100") ||
    s.includes("US30") ||
    s.includes("US500") ||
    s.includes("SPX") ||
    s.includes("DAX") ||
    s.includes("GER40") ||
    s.includes("DXY")
  ) {
    return "indices"
  }
  const fxCodes = ["EUR", "USD", "GBP", "JPY", "AUD", "NZD", "CAD", "CHF"]
  const matchesFx = fxCodes.filter((c) => s.includes(c)).length >= 2
  if (matchesFx || s.startsWith("6E") || s.startsWith("6B") || s.startsWith("6J") || s.startsWith("6A")) {
    return "forex"
  }
  return "indices"
}

export function formatAssetShort(asset: AssetClass): string {
  if (asset === "forex") return "Forex"
  if (asset === "commodities") return "Commodities"
  if (asset === "crypto") return "Crypto"
  return "Indices"
}

export function formatR(r: number): string {
  const fixed = Number(r.toFixed(2))
  const sign = fixed > 0 ? "+" : ""
  return `${sign}${fixed}R`
}

export function formatPnl(pnl: number): string {
  const fixed = Number(pnl.toFixed(2))
  const sign = fixed > 0 ? "+" : fixed < 0 ? "-" : ""
  return `${sign}$${Math.abs(fixed).toLocaleString("en-US", {
    minimumFractionDigits: fixed % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`
}

export function formatWibDateTime(date: Date): string {
  return WIB_DATETIME_FMT.format(date) + " WIB"
}

export function formatWibDate(date: Date): string {
  return WIB_DATE_FMT.format(date)
}

export function formatWibTime(date: Date): string {
  return WIB_TIME_FMT.format(date) + " WIB"
}

export function getWibParts(date: Date = new Date()): {
  year: number
  month: number
  day: number
  weekdayIndex: number
  hour: number
  minute: number
  dayKey: string
} {
  const parts = WIB_PARTS_FMT.formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  const year = Number(get("year"))
  const month = Number(get("month"))
  const day = Number(get("day"))
  const rawHour = Number(get("hour"))
  const hour = rawHour === 24 ? 0 : rawHour
  const minute = Number(get("minute"))
  const weekdayIndex = WD_INDEX_MAP[get("weekday")] ?? 0
  const dayKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
  return { year, month, day, weekdayIndex, hour, minute, dayKey }
}

export function getDayNameId(dayIndex: number): string {
  const names = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
  return names[((dayIndex % 7) + 7) % 7] ?? "Minggu"
}

export function parseWeekdayInput(raw: string): number | null {
  const s = raw.trim().toLowerCase()
  const map: Record<string, number> = {
    "0": 0,
    sun: 0,
    sunday: 0,
    minggu: 0,
    "1": 1,
    mon: 1,
    monday: 1,
    senin: 1,
    "2": 2,
    tue: 2,
    tuesday: 2,
    selasa: 2,
    "3": 3,
    wed: 3,
    wednesday: 3,
    rabu: 3,
    "4": 4,
    thu: 4,
    thursday: 4,
    kamis: 4,
    "5": 5,
    fri: 5,
    friday: 5,
    jumat: 5,
    "6": 6,
    sat: 6,
    saturday: 6,
    sabtu: 6
  }
  return s in map ? map[s] : null
}

export function renderProgressBar(percent: number, width = 14): string {
  const clamped = Math.max(0, Math.min(100, percent))
  const filled = Math.round((clamped / 100) * width)
  return `${"█".repeat(filled)}${"░".repeat(width - filled)}`
}

export function renderSparkline(values: number[]): string {
  if (values.length === 0) return ""
  const pts = [0, ...values].slice(-17)
  let minV = pts[0]
  let maxV = pts[0]
  for (const v of pts) {
    if (v < minV) minV = v
    if (v > maxV) maxV = v
  }
  const bars = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]
  const span = maxV - minV
  const spark = pts
    .map((v) => {
      const idx =
        span > 1e-9
          ? Math.max(0, Math.min(bars.length - 1, Math.floor(((v - minV) / span) * (bars.length - 1))))
          : 3
      return bars[idx]
    })
    .join("")
  return `<code>${spark}</code> (${formatR(values[values.length - 1])})`
}

export function computeMaxDrawdownR(cumulativeR: number[]): number {
  let peak = 0
  let maxDd = 0
  for (const val of cumulativeR) {
    if (val > peak) peak = val
    const dd = peak - val
    if (dd > maxDd) maxDd = dd
  }
  return Number(maxDd.toFixed(2))
}

export function countConsecutiveLossesToday(
  trades: { openedAt: Date; closedAt: Date | null; rMultiple: number | null; netPnl: number | null }[],
  now: Date = new Date()
): number {
  const todayKey = getWibParts(now).dayKey
  const todayClosed = trades
    .filter((t) => {
      const refDate = t.closedAt ?? t.openedAt
      const hasOutcome = t.rMultiple !== null || t.netPnl !== null
      return hasOutcome && getWibParts(refDate).dayKey === todayKey
    })
    .sort((a, b) => (b.closedAt ?? b.openedAt).getTime() - (a.closedAt ?? a.openedAt).getTime())

  let losses = 0
  for (const t of todayClosed) {
    const score = t.rMultiple !== null ? t.rMultiple : (t.netPnl ?? 0)
    if (score < 0) {
      losses += 1
    } else {
      break
    }
  }
  return losses
}

export function getPeriodStartWib(period: "week" | "month", now: Date = new Date()): Date {
  const parts = getWibParts(now)
  const wibMidnightUtcMs =
    Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0) - 7 * 60 * 60 * 1000
  if (period === "month") {
    return new Date(Date.UTC(parts.year, parts.month - 1, 1, 0, 0, 0) - 7 * 60 * 60 * 1000)
  }
  const daysSinceMonday = (parts.weekdayIndex + 6) % 7
  return new Date(wibMidnightUtcMs - daysSinceMonday * 24 * 60 * 60 * 1000)
}

export class SlidingRateLimiter {
  private readonly hits = new Map<number, number[]>()
  private readonly maxEntries: number
  private lastSweepAt = 0

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    maxEntries = 5_000
  ) {
    this.maxEntries = Math.max(100, maxEntries)
  }

  private sweepExpired(cutoff: number): void {
    for (const [uid, arr] of this.hits.entries()) {
      if (arr.length === 0 || arr[arr.length - 1] <= cutoff) {
        this.hits.delete(uid)
      }
    }
  }

  allow(userId: number): boolean {
    const now = Date.now()
    const cutoff = now - this.windowMs
    const existing = this.hits.get(userId)
    const recent = existing ? existing.filter((ts) => ts > cutoff) : []

    if (recent.length >= this.maxRequests) {
      this.hits.delete(userId)
      this.hits.set(userId, recent)
      return false
    }

    recent.push(now)
    this.hits.delete(userId)
    this.hits.set(userId, recent)

    if (this.hits.size > this.maxEntries || (this.hits.size > 500 && now - this.lastSweepAt >= this.windowMs)) {
      this.lastSweepAt = now
      this.sweepExpired(cutoff)
      while (this.hits.size > this.maxEntries) {
        const oldestKey = this.hits.keys().next().value
        if (oldestKey === undefined) break
        this.hits.delete(oldestKey)
      }
    }
    return true
  }
}
