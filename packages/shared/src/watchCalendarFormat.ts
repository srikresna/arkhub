export interface CalendarCurrencyMeta {
  readonly code: string
  readonly symbol: string
  readonly isUsd: boolean
}

const COUNTRY_CURRENCY_TABLE: Readonly<Record<string, CalendarCurrencyMeta>> = {
  US: { code: "USD", symbol: "$", isUsd: true },
  USA: { code: "USD", symbol: "$", isUsd: true },
  "UNITED STATES": { code: "USD", symbol: "$", isUsd: true },
  JP: { code: "JPY", symbol: "¥", isUsd: false },
  JPN: { code: "JPY", symbol: "¥", isUsd: false },
  JAPAN: { code: "JPY", symbol: "¥", isUsd: false },
  EU: { code: "EUR", symbol: "€", isUsd: false },
  EA: { code: "EUR", symbol: "€", isUsd: false },
  EZ: { code: "EUR", symbol: "€", isUsd: false },
  EMU: { code: "EUR", symbol: "€", isUsd: false },
  "EURO AREA": { code: "EUR", symbol: "€", isUsd: false },
  EUROZONE: { code: "EUR", symbol: "€", isUsd: false },
  DE: { code: "EUR", symbol: "€", isUsd: false },
  DEU: { code: "EUR", symbol: "€", isUsd: false },
  GERMANY: { code: "EUR", symbol: "€", isUsd: false },
  FR: { code: "EUR", symbol: "€", isUsd: false },
  FRA: { code: "EUR", symbol: "€", isUsd: false },
  FRANCE: { code: "EUR", symbol: "€", isUsd: false },
  IT: { code: "EUR", symbol: "€", isUsd: false },
  ITA: { code: "EUR", symbol: "€", isUsd: false },
  ITALY: { code: "EUR", symbol: "€", isUsd: false },
  ES: { code: "EUR", symbol: "€", isUsd: false },
  ESP: { code: "EUR", symbol: "€", isUsd: false },
  SPAIN: { code: "EUR", symbol: "€", isUsd: false },
  GB: { code: "GBP", symbol: "£", isUsd: false },
  UK: { code: "GBP", symbol: "£", isUsd: false },
  GBR: { code: "GBP", symbol: "£", isUsd: false },
  "UNITED KINGDOM": { code: "GBP", symbol: "£", isUsd: false },
  CH: { code: "CHF", symbol: "CHF ", isUsd: false },
  CHE: { code: "CHF", symbol: "CHF ", isUsd: false },
  SWITZERLAND: { code: "CHF", symbol: "CHF ", isUsd: false },
  CA: { code: "CAD", symbol: "C$", isUsd: false },
  CAN: { code: "CAD", symbol: "C$", isUsd: false },
  CANADA: { code: "CAD", symbol: "C$", isUsd: false },
  AU: { code: "AUD", symbol: "A$", isUsd: false },
  AUS: { code: "AUD", symbol: "A$", isUsd: false },
  AUSTRALIA: { code: "AUD", symbol: "A$", isUsd: false },
  NZ: { code: "NZD", symbol: "NZ$", isUsd: false },
  NZL: { code: "NZD", symbol: "NZ$", isUsd: false },
  "NEW ZEALAND": { code: "NZD", symbol: "NZ$", isUsd: false },
  CN: { code: "CNY", symbol: "¥", isUsd: false },
  CHN: { code: "CNY", symbol: "¥", isUsd: false },
  CHINA: { code: "CNY", symbol: "¥", isUsd: false }
}

const CURRENCY_CODE_TABLE: Readonly<Record<string, CalendarCurrencyMeta>> = {
  USD: { code: "USD", symbol: "$", isUsd: true },
  JPY: { code: "JPY", symbol: "¥", isUsd: false },
  EUR: { code: "EUR", symbol: "€", isUsd: false },
  GBP: { code: "GBP", symbol: "£", isUsd: false },
  CHF: { code: "CHF", symbol: "CHF ", isUsd: false },
  CAD: { code: "CAD", symbol: "C$", isUsd: false },
  AUD: { code: "AUD", symbol: "A$", isUsd: false },
  NZD: { code: "NZD", symbol: "NZ$", isUsd: false },
  CNY: { code: "CNY", symbol: "¥", isUsd: false }
}

const KNOWN_COUNTRY_NAME_PREFIXES: readonly string[] = [
  "United States",
  "United Kingdom",
  "Euro Area",
  "Eurozone",
  "New Zealand",
  "Switzerland",
  "Australia",
  "Germany",
  "Canada",
  "France",
  "Japan",
  "Italy",
  "Spain",
  "China"
]

export interface SignedCurrencyFormatOptions {
  readonly symbol?: string
  readonly suffix?: string
  readonly decimals?: number
  readonly showPlus?: boolean
  readonly locale?: "en" | "id"
}

export function formatGroupedDecimal(
  absValue: number,
  decimals: number,
  locale: "en" | "id" = "en"
): string {
  const safe = Number.isFinite(absValue) ? Math.abs(absValue) : 0
  const fixed = safe.toFixed(decimals)
  const [intPartRaw, fracPart] = fixed.split(".")
  const intPart = intPartRaw ?? "0"
  const sep = locale === "id" ? "." : ","
  const dec = locale === "id" ? "," : "."
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep)
  return fracPart !== undefined ? `${grouped}${dec}${fracPart}` : grouped
}

export function formatSignedCurrency(
  value: number,
  options: SignedCurrencyFormatOptions = {}
): string {
  const decimals = options.decimals ?? 1
  const symbol = options.symbol ?? "$"
  const suffix = options.suffix ?? ""
  const locale = options.locale ?? "en"
  const safe = Number.isFinite(value) ? value : 0
  const roundedZero = Math.abs(Number(safe.toFixed(decimals))) === 0 ? 0 : safe
  const sign = roundedZero < 0 ? "-" : roundedZero > 0 && options.showPlus ? "+" : ""
  const formatted = formatGroupedDecimal(Math.abs(roundedZero), decimals, locale)
  return `${sign}${symbol}${formatted}${suffix}`
}

export function normalizeSignedCurrencyText(text: string): string {
  if (!text) return text
  return text.replace(
    /(\$)\s*([+-])\s*(\d[\d,]*(?:\.\d+)?)([KMBTkmbt]?)/g,
    (_m, sym: string, sign: string, rawNum: string, suffix: string) => {
      const numeric = Number(rawNum.replace(/,/g, ""))
      const dotIdx = rawNum.indexOf(".")
      const decimals = dotIdx >= 0 ? rawNum.length - dotIdx - 1 : 0
      if (!Number.isFinite(numeric)) {
        return `${sign}${sym}${rawNum}${suffix}`
      }
      const grouped = formatGroupedDecimal(numeric, decimals, "en")
      return `${sign}${sym}${grouped}${suffix}`
    }
  )
}

export function resolveCalendarCurrencyByCountry(
  country?: string | null,
  eventTitle?: string | null,
  explicitCurrency?: string | null
): CalendarCurrencyMeta {
  const curRaw = (explicitCurrency ?? "").trim().toUpperCase()
  if (curRaw && CURRENCY_CODE_TABLE[curRaw]) {
    return CURRENCY_CODE_TABLE[curRaw]!
  }
  const cRaw = (country ?? "").trim().toUpperCase()
  if (cRaw && COUNTRY_CURRENCY_TABLE[cRaw]) {
    return COUNTRY_CURRENCY_TABLE[cRaw]!
  }
  const titleUpper = (eventTitle ?? "").trim().toUpperCase()
  const leadCodeMatch = titleUpper.match(/^(US|USA|JP|JPN|EU|EA|EZ|DE|FR|IT|ES|GB|UK|CH|CA|AU|NZ|CN)\b/)
  if (leadCodeMatch && COUNTRY_CURRENCY_TABLE[leadCodeMatch[1]!]) {
    return COUNTRY_CURRENCY_TABLE[leadCodeMatch[1]!]!
  }
  for (const name of KNOWN_COUNTRY_NAME_PREFIXES) {
    if (titleUpper.startsWith(name.toUpperCase())) {
      const hit = COUNTRY_CURRENCY_TABLE[name.toUpperCase()]
      if (hit) return hit
    }
  }
  return { code: "USD", symbol: "$", isUsd: true }
}

function parseMagnitudeSuffix(unit?: string | null): "T" | "B" | "M" | "K" | null {
  const u = (unit ?? "").trim().toLowerCase()
  if (!u) return null
  if (u === "$t" || u === "t" || u === "usd_t" || u === "trillion" || u === "trillions" || u === "tn") {
    return "T"
  }
  if (u === "$b" || u === "b" || u === "usd_b" || u === "bn" || u === "billion" || u === "billions") {
    return "B"
  }
  if (u === "$m" || u === "m" || u === "usd_m" || u === "mn" || u === "million" || u === "millions" || u === "musd") {
    return "M"
  }
  if (u === "$k" || u === "k" || u === "usd_k" || u === "thousand" || u === "thousands") {
    return "K"
  }
  return null
}

export function formatCalendarMetricValue(
  value: number | string | null | undefined,
  opts: {
    readonly country?: string | null
    readonly unit?: string | null
    readonly currency?: string | null
    readonly eventTitle?: string | null
    readonly locale?: "en" | "id"
  } = {}
): string {
  if (value === null || value === undefined || value === "") return "-"
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return "-"
    const normalized = normalizeSignedCurrencyText(trimmed)
    const meta = resolveCalendarCurrencyByCountry(opts.country, opts.eventTitle, opts.currency)
    if (!meta.isUsd && /\$[TBMK]\b/i.test(normalized)) {
      return normalized.replace(/\$([TBMK])\b/gi, `${meta.code} $1`)
    }
    if (!meta.isUsd && /^-?\$/i.test(normalized)) {
      return normalized.replace(/^(-?)\$/i, `$1${meta.symbol}`)
    }
    return normalized
  }
  if (!Number.isFinite(value)) return "-"
  const locale = opts.locale ?? "en"
  const rawUnit = (opts.unit ?? "").trim()
  const lowUnit = rawUnit.toLowerCase()
  const mag = parseMagnitudeSuffix(rawUnit)
  if (lowUnit === "%" || lowUnit === "pct" || lowUnit === "percent") {
    const sign = value < 0 ? "-" : ""
    const digits = Number.isInteger(value) ? 0 : Math.abs(value) < 10 ? 2 : 1
    return `${sign}${formatGroupedDecimal(Math.abs(value), digits, locale)}%`
  }
  if (mag !== null) {
    const meta = resolveCalendarCurrencyByCountry(opts.country, opts.eventTitle, opts.currency)
    const digits = Number.isInteger(value) ? 0 : 1
    if (meta.isUsd) {
      return formatSignedCurrency(value, { symbol: "$", suffix: mag, decimals: digits, locale })
    }
    const sign = value < 0 ? "-" : ""
    return `${sign}${formatGroupedDecimal(Math.abs(value), digits, locale)} ${meta.code} ${mag}`
  }
  const digits = Number.isInteger(value) ? 0 : Math.abs(value) < 10 ? 2 : 1
  const sign = value < 0 ? "-" : ""
  const base = `${sign}${formatGroupedDecimal(Math.abs(value), digits, locale)}`
  return rawUnit ? `${base} ${rawUnit}` : base
}

export function cleanCalendarEventTitle(title: string, country?: string | null): string {
  let out = (title ?? "").trim()
  if (!out) return ""
  out = out.replace(/^([A-Z]{2})\1\s*[:\-]\s*/i, "")
  out = out.replace(/^([A-Z]{2})\s*[:\-]\s*\1\s*[:\-]\s*/i, "")
  const countryNorm = (country ?? "").trim().toUpperCase()
  if (countryNorm && countryNorm.length === 2) {
    const ccRe = new RegExp(`^${countryNorm}\\s*[:\\-]\\s*`, "i")
    out = out.replace(ccRe, "")
  }
  for (const name of KNOWN_COUNTRY_NAME_PREFIXES) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const re = new RegExp(`^${escaped}\\s*[:\\-]\\s*`, "i")
    out = out.replace(re, "")
  }
  return out.replace(/\s+/g, " ").trim()
}
