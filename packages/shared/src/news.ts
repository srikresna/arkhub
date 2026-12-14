interface RawForexFactoryEvent {
  title?: string
  country?: string
  date?: string
  impact?: string
  forecast?: string
  previous?: string
}

interface RawTradingViewEvent {
  id?: string
  title?: string
  indicator?: string
  comment?: string | null
  category?: string | null
  period?: string | null
  referencePeriod?: string | null
  source?: string | null
  source_url?: string | null
  country?: string
  currency?: string
  date?: string
  actual?: number | string | null
  forecast?: number | string | null
  previous?: number | string | null
  unit?: string | null
  scale?: string | null
  importance?: number | null
}

export interface HistoricalReleasePoint {
  dateIso: string
  dateLabel: string
  period: string | null
  actual: number | null
  forecast: number | null
  previous: number | null
  actualFormatted: string | null
  forecastFormatted: string | null
  previousFormatted: string | null
  surprise: number | null
  surpriseFormatted: string | null
  status: EconomicActualStatus | null
  isUpcoming: boolean
}

export interface EconomicEventHistoryResult {
  matchedTitle: string | null
  category: string | null
  description: string | null
  source: string | null
  sourceUrl: string | null
  unit: string | null
  scale: string | null
  invertedPolarity: boolean
  impactRuleEn: string
  impactRuleId: string
  stats: {
    releaseCount: number
    beatCount: number
    missCount: number
    inlineCount: number
    avgSurprise: number | null
    avgSurpriseFormatted: string | null
    minActual: number | null
    maxActual: number | null
    minActualFormatted: string | null
    maxActualFormatted: string | null
    latestActualFormatted: string | null
  }
  points: HistoricalReleasePoint[]
}

export type EconomicActualStatus = "better" | "worse" | "inline"

export interface NormalizedEconomicEvent {
  id: string
  title: string
  country: string
  dateIso: string
  timestampMs: number
  impact: "High" | "Medium" | "Low" | "Holiday"
  actual: string | null
  actualStatus: EconomicActualStatus | null
  forecast: string | null
  previous: string | null
}

export interface ActualReleaseCandidate {
  title: string
  indicator?: string | null
  currency?: string | null
  country?: string | null
  timestampMs: number
  actual: string | number | null
  forecast?: string | number | null
  previous?: string | number | null
  unit?: string | null
  scale?: string | null
}

interface FeedCacheEntry {
  events: NormalizedEconomicEvent[]
  fetchedAtMs: number
}

interface ActualCacheEntry {
  candidates: ActualReleaseCandidate[]
  fetchedAtMs: number
}

const FEED_TTL_MS = 15 * 60 * 1000
const FEED_FAILURE_BACKOFF_MS = 3 * 60 * 1000
const ACTUALS_TTL_MS = 2 * 60 * 1000
const ACTUALS_FAILURE_BACKOFF_MS = 2 * 60 * 1000
const HISTORY_TTL_MS = 60 * 60 * 1000
const HISTORY_FAILURE_BACKOFF_MS = 3 * 60 * 1000
const MATCH_MAX_TIME_DIFF_MS = 20 * 60 * 1000
const MATCH_MIN_SCORE = 0.45

const TV_COUNTRIES = "US,EU,GB,JP,AU,CA,CH,NZ,CN,DE,FR,IT,ES"

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  infl: "Inflation & Prices",
  lbr: "Labor Market",
  gdp: "Economic Growth (GDP)",
  mn: "Central Bank & Monetary Policy",
  cns: "Consumer & Retail",
  biz: "Business & PMI",
  hse: "Housing & Construction",
  trd: "Trade & Balance of Payments",
  gov: "Government & Fiscal",
  pr: "Producer Prices",
  mkt: "Markets & Flows"
}

const CURRENCY_TO_TV_COUNTRIES: Readonly<Record<string, readonly string[]>> = {
  USD: ["US"],
  EUR: ["EU", "DE"],
  GBP: ["GB"],
  JPY: ["JP"],
  AUD: ["AU"],
  CAD: ["CA"],
  CHF: ["CH"],
  NZD: ["NZ"],
  CNY: ["CN"]
}

const COUNTRY_TO_CURRENCY: Readonly<Record<string, string>> = {
  US: "USD",
  USA: "USD",
  USD: "USD",
  EU: "EUR",
  EA: "EUR",
  EMU: "EUR",
  EUR: "EUR",
  DE: "EUR",
  FR: "EUR",
  IT: "EUR",
  ES: "EUR",
  GB: "GBP",
  UK: "GBP",
  GBP: "GBP",
  JP: "JPY",
  JPN: "JPY",
  JPY: "JPY",
  AU: "AUD",
  AUS: "AUD",
  AUD: "AUD",
  CA: "CAD",
  CAN: "CAD",
  CAD: "CAD",
  CH: "CHF",
  CHE: "CHF",
  CHF: "CHF",
  NZ: "NZD",
  NZL: "NZD",
  NZD: "NZD",
  CN: "CNY",
  CHN: "CNY",
  CNY: "CNY"
}

const INVERSE_POLARITY_RE =
  /\b(unemployment|jobless|claimant|claims|layoff|layoffs|bankruptcy|delinquency|deficit)\b/i

const STOP_WORDS = new Set([
  "the",
  "of",
  "in",
  "for",
  "and",
  "to",
  "on",
  "at",
  "by",
  "a",
  "an",
  "us",
  "uk",
  "eu",
  "jp",
  "au",
  "ca",
  "ch",
  "nz",
  "cn",
  "index",
  "rate",
  "change",
  "final",
  "prelim",
  "preliminary",
  "flash",
  "revised"
])

const feedCache = new Map<"this" | "next", FeedCacheEntry>()
const failureBackoffUntil = new Map<"this" | "next", number>()
const inFlightFeed = new Map<
  "this" | "next",
  Promise<{
    events: NormalizedEconomicEvent[]
    cachedAt: string
    stale: boolean
  }>
>()

const actualCache = new Map<string, ActualCacheEntry>()
const actualFailureBackoffUntil = new Map<string, number>()
const inFlightActuals = new Map<string, Promise<ActualReleaseCandidate[]>>()

const countryHistoryCache = new Map<string, { rows: RawTradingViewEvent[]; fetchedAtMs: number }>()
const countryHistoryBackoffUntil = new Map<string, number>()
const inFlightCountryHistory = new Map<string, Promise<RawTradingViewEvent[]>>()

function normalizeImpact(raw?: string): "High" | "Medium" | "Low" | "Holiday" {
  const val = (raw ?? "").trim().toLowerCase()
  if (val === "high") return "High"
  if (val === "medium") return "Medium"
  if (val === "holiday") return "Holiday"
  return "Low"
}

export function normalizeCurrencyCode(
  currency?: string | null,
  country?: string | null
): string {
  const ccy = (currency ?? "").trim().toUpperCase()
  if (ccy && COUNTRY_TO_CURRENCY[ccy]) return COUNTRY_TO_CURRENCY[ccy]
  if (ccy.length === 3) return ccy
  const ctry = (country ?? "").trim().toUpperCase()
  if (ctry && COUNTRY_TO_CURRENCY[ctry]) return COUNTRY_TO_CURRENCY[ctry]
  return ctry
}

export function parseEconomicNumericValue(raw?: string | number | null): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null
  if (typeof raw !== "string") return null
  const cleaned = raw.trim().replace(/,/g, "")
  if (!cleaned) return null
  const match = cleaned.match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const value = Number(match[0])
  return Number.isFinite(value) ? value : null
}

function formatNumberCompact(num: number): string {
  if (!Number.isFinite(num)) return ""
  return String(Number(num.toFixed(2)))
}

export function formatActualValue(
  rawActual: string | number | null | undefined,
  unit?: string | null,
  scale?: string | null,
  referenceDisplay?: string | null
): string | null {
  if (rawActual === null || rawActual === undefined) return null
  if (typeof rawActual === "string") {
    const trimmed = rawActual.trim()
    if (!trimmed) return null
    if (/[%KMBT$€£¥]/i.test(trimmed)) return trimmed
    const parsed = parseEconomicNumericValue(trimmed)
    if (parsed === null) return trimmed
    return formatActualValue(parsed, unit, scale, referenceDisplay)
  }
  if (!Number.isFinite(rawActual)) return null

  const cleanUnit = (unit ?? "").trim()
  const cleanScale = (scale ?? "").trim().toUpperCase()
  const numStr = formatNumberCompact(rawActual)

  if (cleanUnit === "%") return `${numStr}%`
  if (cleanUnit === "$" || cleanUnit === "€" || cleanUnit === "£" || cleanUnit === "¥") {
    return `${cleanUnit}${numStr}${cleanScale}`
  }
  if (cleanScale && ["K", "M", "B", "T"].includes(cleanScale)) {
    return `${numStr}${cleanScale}`
  }
  if (cleanUnit && ["K", "M", "B", "T"].includes(cleanUnit.toUpperCase())) {
    return `${numStr}${cleanUnit.toUpperCase()}`
  }

  const ref = (referenceDisplay ?? "").trim()
  if (ref) {
    const prefixMatch = ref.match(/^([$€£¥])/)
    const suffixMatch = ref.match(/(%|[KMBT])$/i)
    const prefix = prefixMatch ? prefixMatch[1] : ""
    const suffix = suffixMatch ? suffixMatch[1].toUpperCase() : ""
    if (prefix || suffix) {
      return `${prefix}${numStr}${suffix}`
    }
  }

  return numStr
}

export function computeActualStatus(
  title: string,
  actualDisplay: string | null | undefined,
  forecastDisplay: string | null | undefined
): EconomicActualStatus | null {
  const actualNum = parseEconomicNumericValue(actualDisplay)
  const forecastNum = parseEconomicNumericValue(forecastDisplay)
  if (actualNum === null || forecastNum === null) return null
  const diff = actualNum - forecastNum
  if (Math.abs(diff) < 1e-9) return "inline"
  const isInverse = INVERSE_POLARITY_RE.test(title)
  if (isInverse) {
    return diff < 0 ? "better" : "worse"
  }
  return diff > 0 ? "better" : "worse"
}

type PeriodTag = "mom" | "yoy" | "qoq" | null

function extractPeriodTag(text: string): PeriodTag {
  const lower = text.toLowerCase()
  if (/\b(?:m\/m|mom|mm|month[- ]over[- ]month|monthly)\b/.test(lower)) return "mom"
  if (/\b(?:y\/y|yoy|yy|year[- ]over[- ]year|annual|yearly)\b/.test(lower)) return "yoy"
  if (/\b(?:q\/q|qoq|qq|quarter[- ]over[- ]quarter|quarterly)\b/.test(lower)) return "qoq"
  return null
}

function isCoreIndicator(text: string): boolean {
  return /\b(?:core|ex[- ]food|ex[- ]energy|excluding food|excluding volatile|ex[- ]autos?|ex[- ]transport)\b/i.test(
    text
  )
}

function expandNormalizedTokens(raw: string): Set<string> {
  let s = raw.toLowerCase()
  s = s.replace(/\bm\/m\b/g, " mom ")
  s = s.replace(/\by\/y\b/g, " yoy ")
  s = s.replace(/\bq\/q\b/g, " qoq ")
  s = s.replace(/\bmm\b/g, " mom ")
  s = s.replace(/\byy\b/g, " yoy ")
  s = s.replace(/\bqq\b/g, " qoq ")
  s = s.replace(/\binflation\b/g, " cpi inflation ")
  s = s.replace(/\bcpi\b/g, " cpi inflation ")
  s = s.replace(/\bproducer price\b/g, " ppi ")
  s = s.replace(/\bnon[- ]?farm\s+(?:employment|payrolls?)\b/g, " nfp nonfarm payrolls employment ")
  s = s.replace(/\binitial\s+jobless\s+claims\b/g, " unemployment jobless claims ")
  s = s.replace(/\bunemployment\s+claims\b/g, " unemployment jobless claims ")
  s = s.replace(/\bbalance\s+of\s+trade\b/g, " trade balance ")
  s = s.replace(/\bcash\s+rate\b/g, " interest rate decision ")
  s = s.replace(/\bofficial\s+bank\s+rate\b/g, " interest rate decision ")
  s = s.replace(/\bfederal\s+funds\s+rate\b/g, " interest rate decision fomc ")
  s = s.replace(/\bmain\s+refinancing\s+rate\b/g, " interest rate decision ecb ")
  s = s.replace(/\bovernight\s+rate\b/g, " interest rate decision boc ")
  s = s.replace(/\bmanufacturing\b/g, " mfg manufacturing ")
  s = s.replace(/\bservices?\b/g, " services ")
  s = s.replace(/\bconsumer\s+confidence\b/g, " consumer confidence sentiment ")
  s = s.replace(/\bconsumer\s+sentiment\b/g, " consumer confidence sentiment ")
  s = s.replace(/[^a-z0-9]+/g, " ")

  const tokens = new Set<string>()
  for (const part of s.split(/\s+/)) {
    if (!part || part.length < 2 || STOP_WORDS.has(part)) continue
    tokens.add(part)
  }
  return tokens
}

function scoreCandidateMatch(
  ev: NormalizedEconomicEvent,
  cand: ActualReleaseCandidate
): number {
  const evCcy = normalizeCurrencyCode(ev.country, ev.country)
  const candCcy = normalizeCurrencyCode(cand.currency, cand.country)
  if (!evCcy || !candCcy || evCcy !== candCcy) return -1

  const timeDiff = Math.abs(ev.timestampMs - cand.timestampMs)
  if (timeDiff > MATCH_MAX_TIME_DIFF_MS) return -1

  const candFullTitle = `${cand.title} ${cand.indicator ?? ""}`.trim()
  const evPeriod = extractPeriodTag(ev.title)
  const candPeriod = extractPeriodTag(candFullTitle)
  if (evPeriod && candPeriod && evPeriod !== candPeriod) return -1

  const evCore = isCoreIndicator(ev.title)
  const candCore = isCoreIndicator(candFullTitle)
  if (evCore !== candCore) return -1

  const evTokens = expandNormalizedTokens(ev.title)
  const candTokens = expandNormalizedTokens(candFullTitle)
  if (evTokens.size === 0 || candTokens.size === 0) return -1

  let shared = 0
  for (const t of evTokens) {
    if (candTokens.has(t)) shared += 1
  }
  const denom = Math.max(1, Math.min(evTokens.size, candTokens.size))
  const tokenOverlap = shared / denom
  const unionSize = evTokens.size + candTokens.size - shared
  const jaccard = unionSize > 0 ? shared / unionSize : 0

  if (shared === 0) return -1

  let score = tokenOverlap * 0.55 + jaccard * 0.25

  if (timeDiff <= 60_000) score += 0.14
  else if (timeDiff <= 5 * 60_000) score += 0.08

  if (evPeriod && candPeriod && evPeriod === candPeriod) score += 0.08

  const evPrev = parseEconomicNumericValue(ev.previous)
  const candPrev = parseEconomicNumericValue(cand.previous)
  if (evPrev !== null && candPrev !== null) {
    const tol = Math.max(0.05, Math.abs(evPrev) * 0.02)
    if (Math.abs(evPrev - candPrev) <= tol) score += 0.18
  }

  const evFcst = parseEconomicNumericValue(ev.forecast)
  const candFcst = parseEconomicNumericValue(cand.forecast)
  if (evFcst !== null && candFcst !== null) {
    const tol = Math.max(0.05, Math.abs(evFcst) * 0.02)
    if (Math.abs(evFcst - candFcst) <= tol) score += 0.18
  }

  return score
}

export function enrichEventsWithActuals(
  events: readonly NormalizedEconomicEvent[],
  candidates: readonly ActualReleaseCandidate[]
): NormalizedEconomicEvent[] {
  const validCandidates = candidates.filter(
    (c) => c.actual !== null && c.actual !== undefined && String(c.actual).trim() !== ""
  )
  if (validCandidates.length === 0) {
    return events.map((ev) => ({ ...ev }))
  }

  const pairs: { eventIdx: number; candIdx: number; score: number }[] = []
  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i]
    if (ev.actual) continue
    for (let j = 0; j < validCandidates.length; j += 1) {
      const score = scoreCandidateMatch(ev, validCandidates[j])
      if (score >= MATCH_MIN_SCORE) {
        pairs.push({ eventIdx: i, candIdx: j, score })
      }
    }
  }

  pairs.sort((a, b) => b.score - a.score)

  const usedEvents = new Set<number>()
  const usedCands = new Set<number>()
  const assigned = new Map<number, ActualReleaseCandidate>()

  for (const pair of pairs) {
    if (usedEvents.has(pair.eventIdx) || usedCands.has(pair.candIdx)) continue
    usedEvents.add(pair.eventIdx)
    usedCands.add(pair.candIdx)
    assigned.set(pair.eventIdx, validCandidates[pair.candIdx])
  }

  return events.map((ev, idx) => {
    const matched = assigned.get(idx)
    if (!matched) return ev
    const formattedActual = formatActualValue(
      matched.actual,
      matched.unit,
      matched.scale,
      ev.forecast ?? ev.previous
    )
    if (!formattedActual) return ev
    const actualStatus = computeActualStatus(ev.title, formattedActual, ev.forecast)
    return {
      ...ev,
      actual: formattedActual,
      actualStatus
    }
  })
}

export async function fetchTradingViewActuals(
  fromMs: number,
  toMs: number
): Promise<ActualReleaseCandidate[]> {
  const bucketFrom = Math.floor(fromMs / (3600 * 1000)) * (3600 * 1000)
  const bucketTo = Math.ceil(toMs / (3600 * 1000)) * (3600 * 1000)
  const cacheKey = `${bucketFrom}:${bucketTo}`
  const nowMs = Date.now()

  const cached = actualCache.get(cacheKey)
  if (cached && nowMs - cached.fetchedAtMs < ACTUALS_TTL_MS) {
    return cached.candidates
  }

  const backoffUntil = actualFailureBackoffUntil.get(cacheKey) ?? 0
  if (nowMs < backoffUntil) {
    return cached?.candidates ?? []
  }

  const existing = inFlightActuals.get(cacheKey)
  if (existing) return existing

  const fromIso = new Date(bucketFrom).toISOString()
  const toIso = new Date(bucketTo).toISOString()
  const url = `https://economic-calendar.tradingview.com/events?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}&countries=${TV_COUNTRIES}`

  const requestPromise = (async (): Promise<ActualReleaseCandidate[]> => {
    try {
      const res = await fetch(url, {
        headers: {
          Origin: "https://www.tradingview.com",
          Referer: "https://www.tradingview.com/",
          "User-Agent": "Mozilla/5.0",
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(6000)
      })
      if (!res.ok) {
        throw new Error(`TradingView Calendar HTTP ${res.status}`)
      }
      const data = (await res.json()) as { result?: RawTradingViewEvent[] }
      const rows = Array.isArray(data?.result) ? data.result : []
      const candidates: ActualReleaseCandidate[] = []

      for (const row of rows) {
        if (row.actual === null || row.actual === undefined || String(row.actual).trim() === "") {
          continue
        }
        const ts = row.date ? Date.parse(row.date) : Number.NaN
        if (!Number.isFinite(ts) || !row.title?.trim()) continue
        candidates.push({
          title: row.title.trim(),
          indicator: row.indicator?.trim() || null,
          currency: row.currency?.trim() || null,
          country: row.country?.trim() || null,
          timestampMs: ts,
          actual: row.actual,
          forecast: row.forecast ?? null,
          previous: row.previous ?? null,
          unit: row.unit ?? null,
          scale: row.scale ?? null
        })
      }

      actualCache.set(cacheKey, { candidates, fetchedAtMs: Date.now() })
      actualFailureBackoffUntil.delete(cacheKey)
      return candidates
    } catch {
      actualFailureBackoffUntil.set(cacheKey, Date.now() + ACTUALS_FAILURE_BACKOFF_MS)
      return cached?.candidates ?? []
    }
  })()

  inFlightActuals.set(cacheKey, requestPromise)
  return requestPromise.finally(() => {
    if (inFlightActuals.get(cacheKey) === requestPromise) {
      inFlightActuals.delete(cacheKey)
    }
  })
}

export function getDateKeyInTz(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date)
  const y = parts.find((p) => p.type === "year")?.value ?? "2026"
  const m = parts.find((p) => p.type === "month")?.value ?? "01"
  const d = parts.find((p) => p.type === "day")?.value ?? "01"
  return `${y}-${m}-${d}`
}

async function applyLiveActualsIfRelevant(
  events: readonly NormalizedEconomicEvent[]
): Promise<NormalizedEconomicEvent[]> {
  if (events.length === 0) return []
  const nowMs = Date.now()
  const hasReleased = events.some((ev) => ev.timestampMs <= nowMs + 60_000)
  if (!hasReleased) {
    return events.map((ev) => ({ ...ev }))
  }
  const minTs = events[0].timestampMs - 12 * 3600 * 1000
  const maxTs = Math.min(nowMs + 2 * 3600 * 1000, events[events.length - 1].timestampMs + 12 * 3600 * 1000)
  if (maxTs <= minTs) {
    return events.map((ev) => ({ ...ev }))
  }
  const candidates = await fetchTradingViewActuals(minTs, maxTs)
  return enrichEventsWithActuals(events, candidates)
}

export async function fetchForexFactoryFeed(week: "this" | "next"): Promise<{
  events: NormalizedEconomicEvent[]
  cachedAt: string
  stale: boolean
}> {
  const nowMs = Date.now()
  const cached = feedCache.get(week)
  if (cached && nowMs - cached.fetchedAtMs < FEED_TTL_MS) {
    const enriched = await applyLiveActualsIfRelevant(cached.events)
    return {
      events: enriched,
      cachedAt: new Date(cached.fetchedAtMs).toISOString(),
      stale: false
    }
  }

  const backoffUntil = failureBackoffUntil.get(week) ?? 0
  if (nowMs < backoffUntil) {
    if (cached) {
      const enriched = await applyLiveActualsIfRelevant(cached.events)
      return {
        events: enriched,
        cachedAt: new Date(cached.fetchedAtMs).toISOString(),
        stale: true
      }
    }
    return {
      events: [],
      cachedAt: new Date(nowMs).toISOString(),
      stale: true
    }
  }

  const existingInFlight = inFlightFeed.get(week)
  if (existingInFlight) {
    return existingInFlight
  }

  const url =
    week === "next"
      ? "https://nfs.faireconomy.media/ff_calendar_nextweek.json"
      : "https://nfs.faireconomy.media/ff_calendar_thisweek.json"

  const requestPromise = (async () => {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "PHARK-Trading-Hub/1.0",
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(8000)
      })
      if (!res.ok) {
        throw new Error(`Feed HTTP ${res.status}`)
      }
      const raw = (await res.json()) as RawForexFactoryEvent[]
      const normalized: NormalizedEconomicEvent[] = (Array.isArray(raw) ? raw : [])
        .map((item, idx): NormalizedEconomicEvent | null => {
          const parsedDate = item.date ? new Date(item.date) : null
          if (!parsedDate || Number.isNaN(parsedDate.getTime()) || !item.title?.trim()) {
            return null
          }
          return {
            id: `${week}_${idx}_${parsedDate.getTime()}_${(item.country ?? "ALL").toUpperCase()}`,
            title: item.title.trim(),
            country: (item.country ?? "All").trim().toUpperCase(),
            dateIso: parsedDate.toISOString(),
            timestampMs: parsedDate.getTime(),
            impact: normalizeImpact(item.impact),
            actual: null,
            actualStatus: null,
            forecast: item.forecast?.trim() || null,
            previous: item.previous?.trim() || null
          }
        })
        .filter((x): x is NormalizedEconomicEvent => x !== null)
        .sort((a, b) => a.timestampMs - b.timestampMs)

      const fetchedAt = Date.now()
      feedCache.set(week, { events: normalized, fetchedAtMs: fetchedAt })
      failureBackoffUntil.delete(week)
      const enriched = await applyLiveActualsIfRelevant(normalized)
      return {
        events: enriched,
        cachedAt: new Date(fetchedAt).toISOString(),
        stale: false
      }
    } catch {
      failureBackoffUntil.set(week, Date.now() + FEED_FAILURE_BACKOFF_MS)
      if (cached) {
        const enriched = await applyLiveActualsIfRelevant(cached.events)
        return {
          events: enriched,
          cachedAt: new Date(cached.fetchedAtMs).toISOString(),
          stale: true
        }
      }
      return {
        events: [],
        cachedAt: new Date(nowMs).toISOString(),
        stale: true
      }
    }
  })()

  inFlightFeed.set(week, requestPromise)
  return requestPromise.finally(() => {
    if (inFlightFeed.get(week) === requestPromise) {
      inFlightFeed.delete(week)
    }
  })
}

function resolveTvCountriesForEvent(currency: string, title: string): string[] {
  const ccy = normalizeCurrencyCode(currency, currency)
  const lower = title.toLowerCase()
  if (ccy === "EUR") {
    if (/\bgerman(?:y)?\b/.test(lower)) return ["DE"]
    if (/\bfrench|france\b/.test(lower)) return ["FR"]
    if (/\bitalian|italy\b/.test(lower)) return ["IT"]
    if (/\bspanish|spain\b/.test(lower)) return ["ES"]
    return ["EU", "DE"]
  }
  const mapped = CURRENCY_TO_TV_COUNTRIES[ccy]
  if (mapped && mapped.length > 0) return [...mapped]
  return [ccy.slice(0, 2)]
}

async function fetchTradingViewWindowRows(
  fromMs: number,
  toMs: number,
  countryCode: string
): Promise<RawTradingViewEvent[]> {
  const fromIso = new Date(fromMs).toISOString()
  const toIso = new Date(toMs).toISOString()
  const url = `https://economic-calendar.tradingview.com/events?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}&countries=${encodeURIComponent(countryCode)}`
  const res = await fetch(url, {
    headers: {
      Origin: "https://www.tradingview.com",
      Referer: "https://www.tradingview.com/",
      "User-Agent": "Mozilla/5.0",
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(7000)
  })
  if (!res.ok) {
    throw new Error(`TradingView history HTTP ${res.status}`)
  }
  const data = (await res.json()) as { result?: RawTradingViewEvent[] }
  return Array.isArray(data?.result) ? data.result : []
}

async function fetchCountryHistoryRows(countryCode: string): Promise<RawTradingViewEvent[]> {
  const key = countryCode.toUpperCase()
  const nowMs = Date.now()
  const cached = countryHistoryCache.get(key)
  if (cached && nowMs - cached.fetchedAtMs < HISTORY_TTL_MS) {
    return cached.rows
  }
  const backoff = countryHistoryBackoffUntil.get(key) ?? 0
  if (nowMs < backoff) {
    return cached?.rows ?? []
  }
  const existing = inFlightCountryHistory.get(key)
  if (existing) return existing

  const dayMs = 86_400_000
  const windows: [number, number][] = [
    [nowMs - 420 * dayMs, nowMs - 315 * dayMs],
    [nowMs - 315 * dayMs, nowMs - 210 * dayMs],
    [nowMs - 210 * dayMs, nowMs - 105 * dayMs],
    [nowMs - 105 * dayMs, nowMs + 14 * dayMs]
  ]

  const promise = (async (): Promise<RawTradingViewEvent[]> => {
    try {
      const settled = await Promise.allSettled(
        windows.map(([fromMs, toMs]) => fetchTradingViewWindowRows(fromMs, toMs, key))
      )
      const combined: RawTradingViewEvent[] = []
      const seenIds = new Set<string>()
      let fulfilledCount = 0
      for (const s of settled) {
        if (s.status !== "fulfilled") continue
        fulfilledCount += 1
        for (const row of s.value) {
          const id = row.id ?? `${row.title ?? ""}_${row.date ?? ""}_${row.indicator ?? ""}`
          if (seenIds.has(id)) continue
          seenIds.add(id)
          combined.push(row)
        }
      }
      if (fulfilledCount === 0) {
        throw new Error("All history windows failed")
      }
      countryHistoryCache.set(key, { rows: combined, fetchedAtMs: Date.now() })
      countryHistoryBackoffUntil.delete(key)
      return combined
    } catch {
      countryHistoryBackoffUntil.set(key, Date.now() + HISTORY_FAILURE_BACKOFF_MS)
      return cached?.rows ?? []
    }
  })()

  inFlightCountryHistory.set(key, promise)
  return promise.finally(() => {
    if (inFlightCountryHistory.get(key) === promise) {
      inFlightCountryHistory.delete(key)
    }
  })
}

const SHORT_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "2-digit",
  timeZone: "UTC"
})

function formatShortReleaseDate(dateIso: string): string {
  const d = new Date(dateIso)
  if (Number.isNaN(d.getTime())) return dateIso.slice(0, 10)
  return SHORT_DATE_FMT.format(d)
}

function formatSignedDelta(
  delta: number,
  unit?: string | null,
  scale?: string | null,
  referenceDisplay?: string | null
): string {
  const formatted = formatActualValue(Math.abs(delta), unit, scale, referenceDisplay) ?? formatNumberCompact(Math.abs(delta))
  if (Math.abs(delta) < 1e-9) return formatted
  return delta > 0 ? `+${formatted}` : `-${formatted}`
}

function buildImpactRules(currency: string, title: string): {
  invertedPolarity: boolean
  impactRuleEn: string
  impactRuleId: string
} {
  const ccy = normalizeCurrencyCode(currency, currency) || currency.toUpperCase()
  const invertedPolarity = INVERSE_POLARITY_RE.test(title)
  if (invertedPolarity) {
    return {
      invertedPolarity: true,
      impactRuleEn: `Actual < Forecast is typically bullish for ${ccy} (lower unemployment/claims signals a stronger economy).`,
      impactRuleId: `Actual < Forecast umumnya bullish untuk ${ccy} (pengangguran/klaim lebih rendah menandakan ekonomi lebih kuat).`
    }
  }
  return {
    invertedPolarity: false,
    impactRuleEn: `Actual > Forecast is typically bullish for ${ccy}, while a lower-than-expected print tends to weigh on ${ccy}.`,
    impactRuleId: `Actual > Forecast umumnya bullish untuk ${ccy}, sedangkan rilis di bawah ekspektasi cenderung menekan ${ccy}.`
  }
}

export function extractEventHistorySeries(
  query: {
    title: string
    country: string
    timestampMs?: number | null
    forecast?: string | null
    previous?: string | null
  },
  rawRows: readonly RawTradingViewEvent[],
  maxPoints = 18
): EconomicEventHistoryResult {
  const targetCcy = normalizeCurrencyCode(query.country, query.country)
  const rules = buildImpactRules(targetCcy || query.country, query.title)
  const emptyStats = {
    releaseCount: 0,
    beatCount: 0,
    missCount: 0,
    inlineCount: 0,
    avgSurprise: null,
    avgSurpriseFormatted: null,
    minActual: null,
    maxActual: null,
    minActualFormatted: null,
    maxActualFormatted: null,
    latestActualFormatted: null
  }

  if (rawRows.length === 0) {
    return {
      matchedTitle: null,
      category: null,
      description: null,
      source: null,
      sourceUrl: null,
      unit: null,
      scale: null,
      ...rules,
      stats: emptyStats,
      points: []
    }
  }

  const targetPeriod = extractPeriodTag(query.title)
  const targetCore = isCoreIndicator(query.title)
  const targetTokens = expandNormalizedTokens(query.title)
  const refPrev = parseEconomicNumericValue(query.previous)
  const refFcst = parseEconomicNumericValue(query.forecast)

  const groups = new Map<string, { title: string; rows: RawTradingViewEvent[] }>()
  for (const row of rawRows) {
    const title = (row.title ?? "").trim()
    if (!title || !row.date) continue
    const rowCcy = normalizeCurrencyCode(row.currency, row.country)
    if (targetCcy && rowCcy && rowCcy !== targetCcy) continue
    const groupKey = title.toLowerCase()
    const existing = groups.get(groupKey)
    if (existing) {
      existing.rows.push(row)
    } else {
      groups.set(groupKey, { title, rows: [row] })
    }
  }

  let bestGroup: { title: string; rows: RawTradingViewEvent[]; score: number } | null = null

  for (const group of groups.values()) {
    const sampleIndicator = group.rows.find((r) => r.indicator?.trim())?.indicator ?? ""
    const combinedTitle = `${group.title} ${sampleIndicator}`.trim()
    const candPeriod = extractPeriodTag(combinedTitle)
    if (targetPeriod && candPeriod && targetPeriod !== candPeriod) continue
    if (targetCore !== isCoreIndicator(combinedTitle)) continue

    const candTokens = expandNormalizedTokens(combinedTitle)
    if (candTokens.size === 0 || targetTokens.size === 0) continue

    let shared = 0
    for (const t of targetTokens) {
      if (candTokens.has(t)) shared += 1
    }
    if (shared === 0) continue

    const overlap = shared / Math.max(1, Math.min(targetTokens.size, candTokens.size))
    const union = targetTokens.size + candTokens.size - shared
    const jaccard = union > 0 ? shared / union : 0

    let score = overlap * 0.55 + jaccard * 0.28
    if (targetPeriod && candPeriod && targetPeriod === candPeriod) score += 0.08

    const hasActualCount = group.rows.filter((r) => parseEconomicNumericValue(r.actual) !== null).length
    if (hasActualCount === 0) continue
    if (hasActualCount >= 4) score += 0.06

    const hasForecastRatio =
      group.rows.filter((r) => parseEconomicNumericValue(r.forecast) !== null).length / group.rows.length
    score += hasForecastRatio * 0.08

    if (query.timestampMs && Number.isFinite(query.timestampMs)) {
      const hasNearTs = group.rows.some((r) => {
        const ts = r.date ? Date.parse(r.date) : Number.NaN
        return Number.isFinite(ts) && Math.abs(ts - query.timestampMs!) <= MATCH_MAX_TIME_DIFF_MS
      })
      if (hasNearTs) score += 0.16
    }

    if (refPrev !== null || refFcst !== null) {
      const hasNumericAgree = group.rows.some((r) => {
        const rp = parseEconomicNumericValue(r.previous)
        const rf = parseEconomicNumericValue(r.forecast)
        const prevOk =
          refPrev !== null && rp !== null && Math.abs(refPrev - rp) <= Math.max(0.05, Math.abs(refPrev) * 0.02)
        const fcstOk =
          refFcst !== null && rf !== null && Math.abs(refFcst - rf) <= Math.max(0.05, Math.abs(refFcst) * 0.02)
        return prevOk || fcstOk
      })
      if (hasNumericAgree) score += 0.12
    }

    if (score >= MATCH_MIN_SCORE && (!bestGroup || score > bestGroup.score)) {
      bestGroup = { title: group.title, rows: group.rows, score }
    }
  }

  if (!bestGroup) {
    return {
      matchedTitle: null,
      category: null,
      description: null,
      source: null,
      sourceUrl: null,
      unit: null,
      scale: null,
      ...rules,
      stats: emptyStats,
      points: []
    }
  }

  const byDay = new Map<string, RawTradingViewEvent>()
  for (const row of bestGroup.rows) {
    if (!row.date) continue
    const dayKey = row.date.slice(0, 10)
    const prevRow = byDay.get(dayKey)
    if (!prevRow) {
      byDay.set(dayKey, row)
      continue
    }
    const prevHasFcst = parseEconomicNumericValue(prevRow.forecast) !== null
    const nextHasFcst = parseEconomicNumericValue(row.forecast) !== null
    const prevHasAct = parseEconomicNumericValue(prevRow.actual) !== null
    const nextHasAct = parseEconomicNumericValue(row.actual) !== null
    if ((!prevHasFcst && nextHasFcst) || (!prevHasAct && nextHasAct)) {
      byDay.set(dayKey, row)
    }
  }

  const deduped = Array.from(byDay.values()).sort((a, b) =>
    String(a.date ?? "").localeCompare(String(b.date ?? ""))
  )

  const metaRow =
    [...deduped].reverse().find((r) => r.comment?.trim() || r.source?.trim()) ?? deduped[deduped.length - 1]
  const unit = metaRow?.unit?.trim() || null
  const scale = metaRow?.scale?.trim() || null
  const refDisplay = query.forecast ?? query.previous ?? null

  const releasedPoints: HistoricalReleasePoint[] = []
  let upcomingPoint: HistoricalReleasePoint | null = null
  const nowMs = Date.now()

  for (const row of deduped) {
    const dateIso = row.date ?? ""
    const ts = Date.parse(dateIso)
    if (!Number.isFinite(ts)) continue
    const actualNum = parseEconomicNumericValue(row.actual)
    const forecastNum = parseEconomicNumericValue(row.forecast)
    const previousNum = parseEconomicNumericValue(row.previous)
    const actualFormatted = formatActualValue(actualNum, unit, scale, refDisplay)
    const forecastFormatted = formatActualValue(forecastNum, unit, scale, refDisplay)
    const previousFormatted = formatActualValue(previousNum, unit, scale, refDisplay)

    if (actualNum === null) {
      if (ts >= nowMs - 3600_000 && forecastNum !== null && !upcomingPoint) {
        upcomingPoint = {
          dateIso,
          dateLabel: formatShortReleaseDate(dateIso),
          period: row.period?.trim() || row.referencePeriod?.trim() || null,
          actual: null,
          forecast: forecastNum,
          previous: previousNum,
          actualFormatted: null,
          forecastFormatted,
          previousFormatted,
          surprise: null,
          surpriseFormatted: null,
          status: null,
          isUpcoming: true
        }
      }
      continue
    }

    const surprise = forecastNum !== null ? Number((actualNum - forecastNum).toFixed(4)) : null
    const status = computeActualStatus(query.title, actualFormatted, forecastFormatted)

    releasedPoints.push({
      dateIso,
      dateLabel: formatShortReleaseDate(dateIso),
      period: row.period?.trim() || row.referencePeriod?.trim() || null,
      actual: actualNum,
      forecast: forecastNum,
      previous: previousNum,
      actualFormatted,
      forecastFormatted,
      previousFormatted,
      surprise,
      surpriseFormatted:
        surprise !== null ? formatSignedDelta(surprise, unit, scale, refDisplay) : null,
      status,
      isUpcoming: false
    })
  }

  const sliced = releasedPoints.slice(-maxPoints)
  const finalPoints = upcomingPoint ? [...sliced, upcomingPoint] : sliced

  let beatCount = 0
  let missCount = 0
  let inlineCount = 0
  let surpriseSum = 0
  let surpriseN = 0
  let minActual: number | null = null
  let maxActual: number | null = null

  for (const pt of sliced) {
    if (pt.status === "better") beatCount += 1
    else if (pt.status === "worse") missCount += 1
    else if (pt.status === "inline") inlineCount += 1
    if (pt.surprise !== null) {
      surpriseSum += pt.surprise
      surpriseN += 1
    }
    if (pt.actual !== null) {
      minActual = minActual === null ? pt.actual : Math.min(minActual, pt.actual)
      maxActual = maxActual === null ? pt.actual : Math.max(maxActual, pt.actual)
    }
  }

  const avgSurprise = surpriseN > 0 ? Number((surpriseSum / surpriseN).toFixed(3)) : null
  const latestReleased = sliced[sliced.length - 1] ?? null
  const rawCat = (metaRow?.category ?? "").trim().toLowerCase()

  return {
    matchedTitle: bestGroup.title,
    category: CATEGORY_LABELS[rawCat] ?? (rawCat ? rawCat.toUpperCase() : null),
    description: metaRow?.comment?.trim() || null,
    source: metaRow?.source?.trim() || null,
    sourceUrl: metaRow?.source_url?.trim() || null,
    unit,
    scale,
    ...rules,
    stats: {
      releaseCount: sliced.length,
      beatCount,
      missCount,
      inlineCount,
      avgSurprise,
      avgSurpriseFormatted:
        avgSurprise !== null ? formatSignedDelta(avgSurprise, unit, scale, refDisplay) : null,
      minActual,
      maxActual,
      minActualFormatted: formatActualValue(minActual, unit, scale, refDisplay),
      maxActualFormatted: formatActualValue(maxActual, unit, scale, refDisplay),
      latestActualFormatted: latestReleased?.actualFormatted ?? null
    },
    points: finalPoints
  }
}

export async function fetchEconomicEventHistory(query: {
  title: string
  country: string
  timestampMs?: number | null
  forecast?: string | null
  previous?: string | null
}): Promise<EconomicEventHistoryResult> {
  const countries = resolveTvCountriesForEvent(query.country, query.title)
  const allRows: RawTradingViewEvent[] = []
  const chunks = await Promise.all(countries.map((c) => fetchCountryHistoryRows(c)))
  for (const chunk of chunks) {
    allRows.push(...chunk)
  }
  return extractEventHistorySeries(query, allRows, 18)
}
