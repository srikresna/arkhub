export type CalendarEventRow = {
  readonly event_uid?: string
  readonly ts_utc?: string
  readonly release_ts?: string
  readonly event_ts?: string
  readonly country?: string | null
  readonly currency?: string | null
  readonly name?: string | null
  readonly title?: string | null
  readonly indicator_key?: string | null
  readonly importance?: string | null
  readonly impact?: string | null
  readonly consensus?: number | string | null
  readonly forecast?: number | string | null
  readonly actual?: number | string | null
  readonly previous?: number | string | null
  readonly surprise_z?: number | null
  readonly unit?: string | null
  readonly units?: string | null
}

const TICKER_STANDARD_MAP: Readonly<Record<string, string>> = {
  GC1: "XAUUSD",
  "GC1!": "XAUUSD",
  GC: "XAUUSD",
  XAU: "XAUUSD",
  GOLD: "XAUUSD",
  SI1: "XAGUSD",
  "SI1!": "XAGUSD",
  SI: "XAGUSD",
  XAG: "XAGUSD",
  SILVER: "XAGUSD"
}

export function normalizeIntelTicker(raw: string | null | undefined): string {
  const up = String(raw ?? "").trim().toUpperCase()
  if (!up) return ""
  return TICKER_STANDARD_MAP[up] ?? up
}

export function standardizeIntelTickers(list: readonly string[] | null | undefined): readonly string[] {
  if (!Array.isArray(list) || list.length === 0) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of list) {
    const norm = normalizeIntelTicker(item)
    if (norm && !seen.has(norm)) {
      seen.add(norm)
      out.push(norm)
    }
  }
  return out
}

const US_EVENT_LABEL_RE =
  /\b(fomc|federal reserve|fed chair|powell|waller|williams|jefferson|treasury|note auction|bond auction|bill auction|tips auction|us cpi|u\.s\.|nonfarm|non-farm|nfp|payrolls|initial jobless|continuing claims|jobless claims|ism manufacturing|ism services|ism non-manufacturing|jolts|adp employment|michigan|umich|philly fed|philadelphia fed|empire state|beige book|pce price|core pce|personal income|personal spending|durable goods|housing starts|building permits|existing home|new home sales|case-shiller|conference board|cb consumer|chicago pmi|eia crude|baker hughes|retail sales|gdp|ppi)\b/i

export function normalizeCalendarCountry(ev: Pick<CalendarEventRow, "country" | "currency" | "name" | "title" | "indicator_key">): string {
  const raw = String(ev.country ?? "").trim().toUpperCase()
  if (
    raw === "US" ||
    raw === "USA" ||
    raw === "USD" ||
    raw === "U.S." ||
    raw === "U.S.A." ||
    raw === "UNITED STATES" ||
    raw === "UNITED STATES OF AMERICA"
  ) {
    return "US"
  }
  if (raw && raw !== "—" && raw !== "-" && raw !== "N/A" && raw !== "NULL" && raw !== "NONE") {
    return raw
  }
  const ccy = String(ev.currency ?? "").trim().toUpperCase()
  if (ccy === "USD") return "US"
  const key = String(ev.indicator_key ?? "").trim().toUpperCase()
  if (
    key.startsWith("US_") ||
    key.startsWith("US:") ||
    key.startsWith("FRED:") ||
    key.startsWith("NYFED:") ||
    key.startsWith("FISCAL:") ||
    key.startsWith("BLS:") ||
    key.startsWith("BEA:")
  ) {
    return "US"
  }
  const text = `${ev.name ?? ""} ${ev.title ?? ""} ${ev.indicator_key ?? ""}`
  if (US_EVENT_LABEL_RE.test(text)) {
    return "US"
  }
  return ""
}

const COUNTRY_PREFIX_NAMES: Readonly<Record<string, readonly string[]>> = {
  US: ["US", "USA", "U.S.", "U.S.A.", "UNITED STATES", "UNITED STATES OF AMERICA"],
  JP: ["JP", "JPN", "JAPAN"],
  EU: ["EU", "EUR", "EA", "EUROZONE", "EURO AREA"],
  UK: ["UK", "GB", "GBR", "UNITED KINGDOM", "BRITAIN"],
  GB: ["GB", "UK", "GBR", "UNITED KINGDOM", "BRITAIN"],
  AU: ["AU", "AUS", "AUSTRALIA"],
  CA: ["CA", "CAN", "CANADA"],
  CH: ["CH", "CHE", "SWITZERLAND", "SWISS"],
  CN: ["CN", "CHN", "CHINA"],
  NZ: ["NZ", "NZL", "NEW ZEALAND"],
  DE: ["DE", "DEU", "GERMANY"],
  FR: ["FR", "FRA", "FRANCE"]
}

export function stripDuplicateCalendarCountryPrefix(
  rawName: string | null | undefined,
  country?: string | null
): string {
  let text = String(rawName ?? "").replace(/\s+/g, " ").trim()
  if (!text) return ""
  text = text.replace(/^(US){2,}\s*[:\-–—]\s*/i, "")
  const code = String(country ?? "").trim().toUpperCase()
  const aliases = COUNTRY_PREFIX_NAMES[code] ?? (code ? [code] : [])
  const globalPrefixes = [
    ...aliases,
    "UNITED STATES",
    "US",
    "USA",
    "U.S."
  ]
  const unique = Array.from(new Set(globalPrefixes)).sort((a, b) => b.length - a.length)
  if (unique.length === 0) return text
  const escaped = unique.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  const re = new RegExp(`^(?:${escaped.join("|")})(?:\\s*[:\\-–—]\\s*|\\s+(?=[:\\-–—]))`, "i")
  let next = text
  for (let i = 0; i < 2; i += 1) {
    const stripped = next.replace(re, "").trim()
    if (!stripped || stripped === next) break
    next = stripped
  }
  return next
}

export function formatCalendarScheduleLine(
  timeFormatted: string,
  country: string,
  label: string
): string {
  const cleanTime = timeFormatted.replace(/\s+/g, " ").trim()
  const cleanCountry = country.trim() || "GLB"
  const cleanLabel = stripDuplicateCalendarCountryPrefix(label, cleanCountry)
  return `${cleanTime} · ${cleanCountry} · ${cleanLabel}`
}

const COUNTRY_CURRENCY_BILLIONS: Readonly<Record<string, string>> = {
  US: "$B",
  USD: "$B",
  JP: "JPY B",
  JPY: "JPY B",
  EU: "€B",
  EA: "€B",
  EUR: "€B",
  DE: "€B",
  FR: "€B",
  IT: "€B",
  ES: "€B",
  UK: "£B",
  GB: "£B",
  GBP: "£B",
  AU: "A$B",
  AUD: "A$B",
  CA: "C$B",
  CAD: "C$B",
  CH: "CHF B",
  CHF: "CHF B",
  CN: "CNY B",
  CNY: "CNY B",
  NZ: "NZ$B",
  NZD: "NZ$B"
}

export function inferCalendarUnit(ev: CalendarEventRow): string {
  const explicit = (ev.unit ?? ev.units ?? "").trim()
  if (explicit) return explicit
  const text = `${ev.name ?? ""} ${ev.title ?? ""} ${ev.indicator_key ?? ""}`.toLowerCase()
  if (
    /\b(yoy|mom|qoq|rate|cpi|ppi|pce|gdp|retail sales|industrial production|inflation|unemployment|earnings|wage|yield|interest)\b/.test(
      text
    )
  ) {
    return "%"
  }
  if (/\b(payroll|nonfarm|nfp|jobless claims|initial claims|continuing claims|adp|employment change)\b/.test(text)) {
    return "K"
  }
  if (/\b(pmi|ism|confidence|sentiment|nahb|empire state|philly fed|index)\b/.test(text)) {
    return "pts"
  }
  if (/\b(trade balance|budget|current account|tic|inventories)\b/.test(text)) {
    const country = normalizeCalendarCountry(ev)
    const ccy = String(ev.currency ?? "").trim().toUpperCase()
    if (country && COUNTRY_CURRENCY_BILLIONS[country]) {
      return COUNTRY_CURRENCY_BILLIONS[country]
    }
    if (ccy && COUNTRY_CURRENCY_BILLIONS[ccy]) {
      return COUNTRY_CURRENCY_BILLIONS[ccy]
    }
    return country ? "B" : "$B"
  }
  return ""
}

export function formatCalVal(v: number | string | null | undefined, unit = ""): string {
  if (v === null || v === undefined || v === "") return "—"
  const suffix = unit.trim()
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return "—"
    const base = Number.isInteger(v) ? String(v) : v.toFixed(2)
    if (!suffix) return base
    if (suffix === "%" || suffix === "K" || suffix === "M" || suffix === "B") return `${base}${suffix}`
    return `${base} ${suffix}`
  }
  const str = String(v).trim()
  if (!suffix || /[%kmb$]|pts|bp/i.test(str)) return str
  if (suffix === "%" || suffix === "K" || suffix === "M" || suffix === "B") return `${str}${suffix}`
  return `${str} ${suffix}`
}

export function humanizeIntelToken(raw: string | null | undefined, isId = false): string {
  const s = (raw ?? "").trim()
  if (!s) return "—"
  const up = s.toUpperCase()
  if (up === "HAWKISH_TIGHT") return isId ? "Hawkish / Ketat" : "Hawkish / Tight"
  if (up === "DOVISH_SOFT") return isId ? "Dovish / Longgar" : "Dovish / Soft"
  if (up === "NEUTRAL" || up === "BALANCED") return isId ? "Netral" : "Neutral"
  if (up === "HEAVY") return isId ? "Padat" : "Heavy"
  if (up === "LIGHT") return isId ? "Ringan" : "Light"
  return s
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export function cleanIntelText(raw: string | null | undefined, maxLen?: number): string {
  if (!raw) return ""
  let text = raw
    .replace(/\u00e2\u20ac\u201d/g, "—")
    .replace(/\s*\(truncated[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim()
  if (maxLen && text.length > maxLen) {
    const cut = text.slice(0, maxLen)
    const lastSpace = cut.lastIndexOf(" ")
    text = `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—]+$/, "").trim()}…`
  } else if (text.length > 60 && /[A-Za-z0-9]$/.test(text) && !/[.!?…"')]$/.test(text)) {
    const lastSpace = text.lastIndexOf(" ")
    if (lastSpace > 40 && text.length - lastSpace <= 12 && text.length >= 160) {
      text = `${text.slice(0, lastSpace).replace(/[,;:\-–—]+$/, "").trim()}…`
    }
  }
  return text
}

function canonicalEventKey(ev: CalendarEventRow): string {
  const rawName = String(ev.name ?? ev.title ?? ev.indicator_key ?? "").toLowerCase()
  const cleanedName = rawName
    .replace(/\s*\((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|q[1-4]|prelim|final|flash|revised)[a-z0-9.\s]*\)\s*$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/[^a-z0-9\s%]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  const country = normalizeCalendarCountry(ev)
  const datePart = String(ev.ts_utc ?? ev.release_ts ?? ev.event_ts ?? "").slice(0, 10)
  return `${cleanedName}|${country}|${datePart}`
}

export function canonicalNewsTitleKey(title: string | null | undefined): string {
  return cleanIntelText(title)
    .replace(/\s+(?:-|–|—|\|)\s+[A-Za-z0-9.&'\s]{2,32}$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function dedupeNewsArticles<
  T extends {
    readonly newsId: string
    readonly title: string
    readonly url?: string | null
    readonly summary?: string | null
    readonly assetsJson: readonly string[]
  }
>(rawArticles: readonly T[]): T[] {
  const seenKey = new Map<string, T>()
  const seenUrl = new Map<string, string>()
  const seenId = new Set<string>()
  const order: string[] = []
  for (const rawArt of rawArticles) {
    if (rawArt.newsId && seenId.has(rawArt.newsId)) continue
    if (rawArt.newsId) seenId.add(rawArt.newsId)
    const art = {
      ...rawArt,
      assetsJson: standardizeIntelTickers(rawArt.assetsJson)
    } as T
    const normUrl = typeof art.url === "string" ? art.url.trim().toLowerCase() : ""
    const titleKey = canonicalNewsTitleKey(art.title) || art.newsId
    const matchedKey = (normUrl && seenUrl.get(normUrl)) || titleKey
    const prev = seenKey.get(matchedKey)
    if (!prev) {
      seenKey.set(matchedKey, art)
      if (normUrl) seenUrl.set(normUrl, matchedKey)
      order.push(matchedKey)
    } else {
      const mergedAssets = standardizeIntelTickers([...prev.assetsJson, ...art.assetsJson])
      const best = (art.summary?.length ?? 0) > (prev.summary?.length ?? 0) ? art : prev
      seenKey.set(matchedKey, { ...best, assetsJson: mergedAssets })
      if (normUrl) seenUrl.set(normUrl, matchedKey)
    }
  }
  return order.map((k) => seenKey.get(k)!).filter(Boolean)
}

function eventRichnessScore(ev: CalendarEventRow): number {
  let score = 0
  if (ev.actual !== null && ev.actual !== undefined && ev.actual !== "") score += 4
  const fc = ev.consensus ?? ev.forecast
  if (fc !== null && fc !== undefined && fc !== "") score += 3
  if (ev.previous !== null && ev.previous !== undefined && ev.previous !== "") score += 2
  if (typeof ev.surprise_z === "number" && Number.isFinite(ev.surprise_z)) score += 2
  if ((ev.name ?? ev.title ?? "").includes("(")) score += 1
  return score
}

export function dedupeCalendarEvents(rows: readonly CalendarEventRow[]): CalendarEventRow[] {
  const byKey = new Map<string, CalendarEventRow>()
  const order: string[] = []
  for (const ev of rows) {
    const key = canonicalEventKey(ev)
    const existing = byKey.get(key)
    if (!existing) {
      byKey.set(key, ev)
      order.push(key)
    } else if (eventRichnessScore(ev) > eventRichnessScore(existing)) {
      byKey.set(key, ev)
    }
  }
  return order.map((k) => byKey.get(k)!).filter(Boolean)
}

export function isCalendarEventRecord(
  ev: CalendarEventRow
): ev is CalendarEventRow & Record<string, unknown> {
  return typeof ev === "object" && ev !== null && !Array.isArray(ev)
}

export interface NewsVelocityTopicItem {
  readonly topic: string
  readonly recentCount: number
  readonly velocityRatio: number
  readonly state: "NEWS_SPIKE" | "ELEVATED" | "NORMAL" | "QUIET"
}

export function parseNewsVelocityTopics(
  raw: Record<string, unknown> | null | undefined
): readonly NewsVelocityTopicItem[] {
  if (!raw || typeof raw !== "object") return []
  const topicsRec = raw.topics
  if (!topicsRec || typeof topicsRec !== "object" || Array.isArray(topicsRec)) return []
  const rank: Record<NewsVelocityTopicItem["state"], number> = {
    NEWS_SPIKE: 0,
    ELEVATED: 1,
    NORMAL: 2,
    QUIET: 3
  }
  const out: NewsVelocityTopicItem[] = []
  for (const [key, val] of Object.entries(topicsRec as Record<string, unknown>)) {
    if (!val || typeof val !== "object" || Array.isArray(val)) continue
    const rec = val as Record<string, unknown>
    const ratio = typeof rec.velocity_ratio === "number" && Number.isFinite(rec.velocity_ratio) ? rec.velocity_ratio : 0
    const count = typeof rec.recent_article_count === "number" && Number.isFinite(rec.recent_article_count) ? rec.recent_article_count : 0
    const stateRaw = String(rec.state ?? "NORMAL").toUpperCase()
    const state: NewsVelocityTopicItem["state"] =
      stateRaw === "NEWS_SPIKE" || stateRaw === "ELEVATED" || stateRaw === "QUIET"
        ? stateRaw
        : "NORMAL"
    out.push({
      topic: String(rec.topic ?? key).toUpperCase(),
      recentCount: count,
      velocityRatio: ratio,
      state
    })
  }
  return out.sort((a, b) => {
    if (a.topic === "ALL" && b.topic !== "ALL") return -1
    if (b.topic === "ALL" && a.topic !== "ALL") return 1
    if (rank[a.state] !== rank[b.state]) return rank[a.state] - rank[b.state]
    return b.velocityRatio - a.velocityRatio || b.recentCount - a.recentCount
  })
}

export function normalizeCalendarImportance(raw: string | null | undefined): "HIGH" | "MEDIUM" | "LOW" | "INFO" {
  const up = String(raw ?? "").trim().toUpperCase()
  if (up === "HIGH" || up === "3") return "HIGH"
  if (up === "MEDIUM" || up === "MED" || up === "2") return "MEDIUM"
  if (up === "LOW" || up === "1") return "LOW"
  return "INFO"
}

const NEWS_TOPIC_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  OIL: ["oil", "crude", "wti", "brent", "opec", "energy", "petroleum", "gasoline", "barrel", "hormuz"],
  GOLD: ["gold", "bullion", "xau", "precious metals", "silver", "xag"],
  FED: ["fed", "fomc", "powell", "rate cut", "rate hike", "inflation", "cpi"],
  ECB: ["ecb", "lagarde", "eurozone", "euro area", "estr", "governing council"],
  BOE: ["boe", "bank of england", "bailey", "mpc", "sonia", "gilt"],
  BOJ: ["boj", "bank of japan", "ueda", "jgb", "yen", "jpy", "tankan", "tokyo cpi"],
  BOC: ["boc", "bank of canada", "macklem", "corra", "loonie", "canadian dollar"],
  RBA: ["rba", "reserve bank of australia", "bullock", "aonia", "acgb", "aussie"],
  SNB: ["snb", "swiss national bank", "schlegel", "saron", "swiss franc", "sight deposits"],
  RBNZ: ["rbnz", "reserve bank of new zealand", "ocr", "bkbm", "kiwi"],
  FX_INTERVENTION: [
    "fx intervention",
    "currency intervention",
    "verbal intervention",
    "excessive",
    "one-sided",
    "disorderly",
    "currency manipulation",
    "active in the foreign exchange"
  ],
  CRYPTO: ["bitcoin", "btc", "ethereum", "eth", "crypto", "sec"],
  EQUITY: ["stocks", "sp500", "nasdaq", "earnings", "tech", "nvidia"]
}

const NEWS_TOPIC_ASSETS: Readonly<Record<string, readonly string[]>> = {
  OIL: ["CL1", "BZ1", "USO", "XLE"],
  GOLD: ["XAUUSD", "XAGUSD", "GC1", "SI1"],
  FED: ["DXY"],
  ECB: ["EURUSD"],
  BOE: ["GBPUSD"],
  BOJ: ["USDJPY", "EURJPY", "GBPJPY", "AUDJPY"],
  BOC: ["USDCAD"],
  RBA: ["AUDUSD"],
  SNB: ["USDCHF"],
  RBNZ: ["NZDUSD"],
  CRYPTO: ["BTCUSD", "ETHUSD"],
  EQUITY: ["ES1", "NQ1", "YM1", "US500"]
}

function matchesKeywordToken(text: string, kw: string): boolean {
  if (kw.length <= 4 && /^[a-z0-9]+$/.test(kw)) {
    const re = new RegExp(`\\b${kw}\\b`, "i")
    return re.test(text)
  }
  return text.includes(kw)
}

export function matchesNewsVelocityTopic(
  article: {
    readonly title?: string | null
    readonly summary?: string | null
    readonly assetsJson?: readonly string[]
  },
  topic: string
): boolean {
  const target = topic.trim().toUpperCase()
  if (!target || target === "ALL") return true
  const assets = standardizeIntelTickers(article.assetsJson ?? [])
  if (assets.includes(target)) return true
  const mappedAssets = (NEWS_TOPIC_ASSETS[target] ?? []).map((s) => normalizeIntelTicker(s))
  if (mappedAssets.some((sym) => assets.includes(sym))) return true
  const text = `${article.title ?? ""} ${article.summary ?? ""}`.toLowerCase()
  const keywords = NEWS_TOPIC_KEYWORDS[target]
  if (keywords && keywords.length > 0) {
    return keywords.some((kw) => matchesKeywordToken(text, kw))
  }
  return matchesKeywordToken(text, target.toLowerCase())
}
