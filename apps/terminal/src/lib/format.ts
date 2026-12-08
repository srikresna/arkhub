import type { WatchTimezone } from "@phark/shared"
import { normalizeSeriesDisplayValue, stripNegativeZero } from "./seriesPolarity"

const TZ_MAP: Record<WatchTimezone, string> = {
  WIB: "Asia/Jakarta",
  ET: "America/New_York",
  UTC: "UTC"
}

const KNOWN_STATUS_TOKENS: Readonly<Record<string, string>> = {
  BULLISH_1_5D: "Bullish (1–5D)",
  BEARISH_1_5D: "Bearish (1–5D)",
  NEUTRAL_1_5D: "Neutral (1–5D)",
  DEFENSIVE_HEADWIND: "Defensive Headwind",
  CONSTRUCTIVE_TAILWIND: "Constructive Tailwind",
  CAUTIOUS_MIXED: "Cautious Mixed",
  VETO_ACTIVE: "Veto Active",
  GATE_CLEAR: "Gate Clear",
  MONETARY_HAWKISH: "Monetary Hawkish",
  DOVISH_EASING: "Dovish Easing",
  GROWTH_UP: "Growth Up",
  INFLATION_SUPPLY: "Inflation Supply",
  RISK_OFF_FLIGHT: "Risk-Off Flight",
  ACUTE_SCARCITY: "Acute Scarcity",
  CASH_DRAIN: "Cash Drain",
  HIGH_CONVICTION_ALIGNED: "High Conviction Aligned",
  PULLBACK_WINDOW: "Pullback Window",
  REVERSAL_WARNING: "Reversal Warning",
  NEW_LONGS: "New Longs",
  NEW_SHORTS: "New Shorts",
  LONG_LIQUIDATION: "Long Liquidation",
  SHORT_COVERING: "Short Covering",
  CROWDED_LONG: "Crowded Long",
  CROWDED_SHORT: "Crowded Short",
  HEAVY_OUTFLOW: "Heavy Outflow",
  HEAVY_INFLOW: "Heavy Inflow",
  HEAVY_HEDGING: "Heavy Hedging",
  MACRO_RAW: "Macro Raw",
  TAILWIND: "Tailwind",
  HEADWIND: "Headwind",
  MIXED: "Mixed",
  NEUTRAL: "Neutral"
}

const UPPERCASE_ACRONYMS = new Set([
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "FX",
  "CPI",
  "PCE",
  "GDP",
  "NFP",
  "ISM",
  "FOMC",
  "OIS",
  "CIP",
  "XCCY",
  "SOFR",
  "IORB",
  "DVP",
  "OFR",
  "COT",
  "CME",
  "CFTC",
  "ETF",
  "BTC",
  "ETH",
  "DXY",
  "VIX",
  "VVIX",
  "MOVE",
  "OAS",
  "HY",
  "IG",
  "EBP",
  "PIT",
  "EOD",
  "WIB",
  "ET",
  "UTC",
  "US",
  "UK",
  "EU",
  "JP",
  "CN",
  "QE",
  "QT",
  "20D",
  "60D",
  "5D",
  "1D",
  "1M",
  "3M",
  "52W"
])

export function humanizeStatusToken(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return "—"
  const upper = trimmed.toUpperCase()
  const exact = KNOWN_STATUS_TOKENS[upper]
  if (exact) return exact
  if (!trimmed.includes("_") && trimmed !== upper) return trimmed
  return trimmed
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => {
      const up = part.toUpperCase()
      if (UPPERCASE_ACRONYMS.has(up)) return up
      return `${up.charAt(0)}${up.slice(1).toLowerCase()}`
    })
    .join(" ")
}

const INTEGER_SERIES_RE = /(?:^|:)(ICSA|CCSA|PAYEMS|USPRIV|JTSJOL|HOUST|PERMIT|ALTSALES|FAILS_COUNT)$/i
const INTEGER_UNIT_RE = /\b(claims?|persons?|people|contracts?|count|notices?|filings?|articles?|events?|jobs|thousands?\s+of\s+persons)\b/i

export function isIntegerSeries(seriesId?: string, unit?: string): boolean {
  if (seriesId && INTEGER_SERIES_RE.test(seriesId.trim())) return true
  if (unit && INTEGER_UNIT_RE.test(unit.trim())) return true
  return false
}

type CurrencyUnitScale = "none" | "raw" | "thousands" | "millions" | "billions" | "trillions"

const MILLION_USD_SERIES_RE = /(?:^|:)(WALCL|WRESBAL|TGA_DAILY|WDTGAL|WTREGEN|TREAST|WSHOMCB|RESPPANWW)$/i

function isPctUnit(unit?: string): boolean {
  const low = (unit ?? "").trim().toLowerCase()
  return low === "%" || low === "pct" || low === "percent"
}

function isFractionCdsUnit(unit?: string, seriesId?: string): boolean {
  const low = (unit ?? "").trim().toLowerCase()
  if (!low.startsWith("fraction")) return false
  if (!seriesId) return true
  return /CDS|SPREAD/i.test(seriesId)
}

function detectCurrencyScale(unit?: string, seriesId?: string): CurrencyUnitScale {
  const u = (unit ?? "").trim()
  const low = u.toLowerCase()
  if (
    low === "$t" ||
    low === "usd_t" ||
    low === "t_usd" ||
    low === "usd_tn" ||
    low === "tn_usd" ||
    /\btrillions?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\btrillions?\b/i.test(u)
  ) {
    return "trillions"
  }
  if (
    low === "$b" ||
    low === "usd_b" ||
    low === "b_usd" ||
    low === "usd_bn" ||
    low === "bn_usd" ||
    low === "usd bn" ||
    low === "bn usd" ||
    low === "usd b" ||
    low === "b usd" ||
    /\bbillions?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\bbillions?\b/i.test(u)
  ) {
    return "billions"
  }
  if (
    low === "$m" ||
    low === "usd_m" ||
    low === "m_usd" ||
    low === "usd_mn" ||
    low === "mn_usd" ||
    low === "usd m" ||
    low === "m usd" ||
    /\bmillions?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\bmillions?\b/i.test(u)
  ) {
    return "millions"
  }
  if (
    low === "$k" ||
    low === "usd_k" ||
    low === "k_usd" ||
    /\bthousands?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\bthousands?\b/i.test(u)
  ) {
    return "thousands"
  }
  if (seriesId && MILLION_USD_SERIES_RE.test(seriesId.trim()) && (!u || low === "millions" || low === "m" || low === "usd" || low === "$")) {
    return "millions"
  }
  if (
    low === "$" ||
    low === "usd" ||
    low === "usd (raw)" ||
    low === "usd_raw" ||
    low === "raw_usd" ||
    low === "us$" ||
    low === "dollars" ||
    low === "dollar" ||
    low === "us dollars"
  ) {
    return "raw"
  }
  return "none"
}

function currencyMultiplier(scale: CurrencyUnitScale): number {
  if (scale === "trillions") return 1e12
  if (scale === "billions") return 1e9
  if (scale === "millions") return 1e6
  if (scale === "thousands") return 1e3
  return 1
}

function formatScaledCompact(absVal: number, sign: string, prefix: string, compactDecimals = 2): string {
  const trimZero = (n: number, d: number) => n.toFixed(d).replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1")
  if (absVal >= 1e12) return `${sign}${prefix}${trimZero(absVal / 1e12, compactDecimals)}T`
  if (absVal >= 1e9) return `${sign}${prefix}${trimZero(absVal / 1e9, compactDecimals)}B`
  if (absVal >= 1e6) return `${sign}${prefix}${trimZero(absVal / 1e6, absVal >= 1e7 ? 1 : compactDecimals)}M`
  if (absVal >= 1e3) return `${sign}${prefix}${trimZero(absVal / 1e3, absVal >= 1e4 ? 0 : 1)}K`
  return `${sign}${prefix}${trimZero(absVal, absVal < 10 ? 2 : 1)}`
}

export function formatCompactTick(val: number, unit?: string, seriesId?: string): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return ""
  const rawScaled = normalizeSeriesDisplayValue(seriesId, val, unit)
  if (isFractionCdsUnit(unit, seriesId)) {
    const bpsVal = stripNegativeZero(rawScaled * 10_000, 2)
    const sign = bpsVal < 0 ? "-" : ""
    const absBps = Math.abs(bpsVal)
    const bpDecimals = absBps < 10 ? 2 : absBps < 100 ? 1 : 0
    const bpText = absBps.toFixed(bpDecimals).replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1")
    return `${sign}${bpText} bps`
  }
  const currScale = detectCurrencyScale(unit, seriesId)
  if (currScale !== "none") {
    const dollars = Math.abs(rawScaled) * currencyMultiplier(currScale)
    const sign = rawScaled < 0 && dollars > 0 ? "-" : ""
    if (dollars >= 1e3) return formatScaledCompact(dollars, sign, "$", 2)
    const digits = dollars < 10 ? 2 : dollars < 100 ? 1 : 0
    return `${sign}$${dollars.toFixed(digits).replace(/\.0+$/, "")}`
  }
  const scaledVal = stripNegativeZero(rawScaled, 3)
  const sign = scaledVal < 0 ? "-" : ""
  const absVal = Math.abs(scaledVal)
  if (absVal >= 1e3) {
    return formatScaledCompact(absVal, sign, "", 2)
  }
  const isInt = isIntegerSeries(seriesId, unit)
  if (isInt || (Number.isInteger(scaledVal) && absVal >= 10)) {
    const intText = `${sign}${Math.round(absVal).toLocaleString("en-US")}`
    return isPctUnit(unit) ? `${intText}%` : intText
  }
  const decimals = absVal < 1 ? 3 : absVal < 100 ? 2 : 1
  const numText = absVal.toFixed(decimals).replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1")
  if (isPctUnit(unit)) return `${sign}${numText}%`
  return `${sign}${numText}`
}

export function formatMetricValue(
  val: number | null | undefined,
  opts?: {
    readonly unit?: string
    readonly decimals?: number
    readonly seriesId?: string
    readonly compactLarge?: boolean
  }
): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const unit = (opts?.unit ?? "").trim()
  const seriesId = opts?.seriesId
  const compactLarge = opts?.compactLarge ?? true
  const rawScaled = normalizeSeriesDisplayValue(seriesId, val, unit)

  if (isFractionCdsUnit(unit, seriesId)) {
    const digits = opts?.decimals ?? 1
    const bps = stripNegativeZero(rawScaled * 10_000, digits)
    const formattedBps = bps.toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })
    return `${formattedBps} bps`
  }

  const currScale = detectCurrencyScale(unit, seriesId)

  if (currScale !== "none") {
    const dollars = Math.abs(rawScaled) * currencyMultiplier(currScale)
    const sign = rawScaled < 0 && dollars > 0 ? "-" : ""
    if (compactLarge && dollars >= 1e6) {
      return formatScaledCompact(dollars, sign, "$", 2)
    }
    const digits = opts?.decimals ?? (dollars >= 1000 ? 0 : 2)
    return `${sign}$${dollars.toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })}`
  }

  const isInt = isIntegerSeries(seriesId, unit)
  if (isInt) {
    const rounded = Math.round(stripNegativeZero(rawScaled, 0)).toLocaleString("en-US")
    if (!unit || /^(claims?|persons?|count|level|units?)$/i.test(unit)) return rounded
    return `${rounded} ${unit}`
  }

  if (compactLarge && Math.abs(rawScaled) >= 1e9) {
    const sign = rawScaled < 0 ? "-" : ""
    const compact = formatScaledCompact(Math.abs(rawScaled), sign, "", 2)
    return unit ? `${compact} ${unit}` : compact
  }

  const digits = opts?.decimals ?? 2
  const cleanVal = stripNegativeZero(rawScaled, digits)
  const formatted = cleanVal.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
  if (!unit) return formatted
  if (isPctUnit(unit)) return `${formatted}%`
  if (unit.toLowerCase() === "bp" || unit.toLowerCase() === "bps") return `${formatted} ${unit.toLowerCase()}`
  return `${formatted} ${unit}`
}

export function formatMetricDelta(
  val: number | null | undefined,
  opts?: {
    readonly unit?: string
    readonly decimals?: number
    readonly seriesId?: string
  }
): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const rawUnit = (opts?.unit ?? "").trim()
  const lowUnit = rawUnit.toLowerCase()
  const rawScaled = normalizeSeriesDisplayValue(opts?.seriesId, val, rawUnit)

  if (isFractionCdsUnit(rawUnit, opts?.seriesId)) {
    const digits = opts?.decimals ?? 1
    const bpsVal = stripNegativeZero(rawScaled * 10_000, digits)
    const sign = bpsVal > 0 ? "+" : bpsVal < 0 ? "-" : ""
    return `${sign}${Math.abs(bpsVal).toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })} bps`
  }

  const currScale = detectCurrencyScale(rawUnit, opts?.seriesId)
  if (currScale !== "none") {
    const dollars = Math.abs(rawScaled) * currencyMultiplier(currScale)
    const sign = rawScaled > 0 ? "+" : rawScaled < 0 ? "-" : ""
    if (dollars >= 1e6) return formatScaledCompact(dollars, sign, "$", 2)
    const digits = opts?.decimals ?? (dollars >= 1000 ? 0 : 2)
    return `${sign}$${dollars.toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })}`
  }
  const digits = opts?.decimals ?? 2
  const cleanVal = stripNegativeZero(rawScaled, digits)
  const sign = cleanVal > 0 ? "+" : cleanVal < 0 ? "-" : ""
  const absVal = Math.abs(cleanVal)
  if (isIntegerSeries(opts?.seriesId, rawUnit)) {
    return `${sign}${Math.round(absVal).toLocaleString("en-US")}`
  }
  if (absVal >= 1e6) {
    return formatScaledCompact(absVal, sign, "", 2)
  }
  const formatted = `${sign}${absVal.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })}`
  if (isPctUnit(rawUnit)) return `${formatted}%`
  if (lowUnit === "pp") return `${formatted} pp`
  if (lowUnit === "bp" || lowUnit === "bps") return `${formatted} ${lowUnit}`
  return formatted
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
  const clean = stripNegativeZero(val, digits)
  return clean.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
}

export function formatSigned(val: unknown, digits = 2): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const clean = stripNegativeZero(val, digits)
  const prefix = clean > 0 ? "+" : ""
  return `${prefix}${clean.toFixed(digits)}`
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

export function formatDomainAgeLabel(
  ageDays: number | null | undefined,
  expectedMaxAgeDays: number,
  isId: boolean
): string {
  if (typeof ageDays !== "number" || !Number.isFinite(ageDays)) {
    return `— / ${expectedMaxAgeDays}d`
  }
  if (ageDays < 0) {
    return isId
      ? `0d (Terjadwal) / ${expectedMaxAgeDays}d`
      : `0d (Scheduled) / ${expectedMaxAgeDays}d`
  }
  return `${Math.round(ageDays)}d / ${expectedMaxAgeDays}d`
}

export function localizeHealthDetail(detail: string | null | undefined, isId: boolean): string {
  if (!detail) return ""
  if (isId) return detail
  return detail
    .replace(/\bRadar sentimen berita lintas aset\b/gi, "Cross-asset news sentiment radar")
    .replace(/\bsentimen berita\b/gi, "news sentiment")
    .replace(/\blintas tenor\b/gi, "across tenors")
    .replace(/\blintas aset\b/gi, "cross-asset")
    .replace(/\bpenerbit\b/gi, "issuers")
    .replace(/\bkontrak aktif\b/gi, "active contracts")
    .replace(/\bseri aktif\b/gi, "active series")
    .replace(/\baset aktif\b/gi, "active assets")
    .replace(/\bbaris aktif\b/gi, "active rows")
    .replace(/\bbaris\b/gi, "rows")
    .replace(/\bcatatan\b/gi, "records")
    .replace(/\bhari\b/gi, "days")
    .replace(/\bpekan\b/gi, "weeks")
    .replace(/\bterbaru\b/gi, "latest")
    .replace(/\bterjadwal\b/gi, "scheduled")
}

export function localizeMaterialChangeMetric(
  metric: string | null | undefined,
  isId: boolean,
  metricEn?: string | null,
  metricId?: string | null
): string {
  const preferred = isId ? (metricId ?? metric) : (metricEn ?? metric)
  if (!preferred) return ""
  if (isId) return preferred
  return preferred.replace(/\bdari\b/gi, "from")
}

export function normalizeSignedCurrencyText(raw: string): string {
  return raw.replace(
    /\$([+-])(\d[\d,]*(?:\.\d+)?)([KMBT]?)\b/g,
    (_match, sign: string, numPart: string, suffix: string) => {
      const cleaned = numPart.replace(/,/g, "")
      const parsed = Number(cleaned)
      if (!Number.isFinite(parsed)) return `${sign}$${numPart}${suffix}`
      const decimals = cleaned.includes(".") ? cleaned.split(".")[1].length : 0
      const formatted = parsed.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      })
      return `${sign}$${formatted}${suffix}`
    }
  )
}
