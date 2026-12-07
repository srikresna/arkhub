export type CalendarEventRow = {
  readonly event_uid?: string
  readonly ts_utc?: string
  readonly release_ts?: string
  readonly event_ts?: string
  readonly country?: string | null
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
    return "$B"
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
    .replace(/\s*\((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\)\s*$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  const country = String(ev.country ?? "").trim().toUpperCase()
  const datePart = String(ev.ts_utc ?? ev.release_ts ?? ev.event_ts ?? "").slice(0, 10)
  return `${cleanedName}|${country}|${datePart}`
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
  OIL: ["oil", "crude", "wti", "brent", "opec", "energy", "petroleum"],
  GOLD: ["gold", "bullion", "xau", "precious metals", "silver"],
  FED: ["fed", "fomc", "powell", "rate cut", "rate hike", "inflation", "cpi"],
  ECB: ["ecb", "lagarde", "eurozone", "euro area", "estr", "governing council"],
  BOE: ["boe", "bank of england", "bailey", "mpc", "sonia", "gilt"],
  BOJ: ["boj", "bank of japan", "ueda", "jgb", "yen", "tankan", "tokyo cpi"],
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
  OIL: ["CL1", "BZ1"],
  GOLD: ["XAUUSD", "XAGUSD", "GC1", "SI1"],
  FED: ["DXY"],
  ECB: ["EURUSD"],
  BOE: ["GBPUSD"],
  BOJ: ["USDJPY"],
  BOC: ["USDCAD"],
  RBA: ["AUDUSD"],
  SNB: ["USDCHF"],
  RBNZ: ["NZDUSD"],
  CRYPTO: ["BTCUSD", "ETHUSD"],
  EQUITY: ["ES1", "NQ1", "YM1", "US500"]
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
  const assets = (article.assetsJson ?? []).map((s) => s.toUpperCase())
  if (assets.includes(target)) return true
  const mappedAssets = NEWS_TOPIC_ASSETS[target] ?? []
  if (mappedAssets.some((sym) => assets.includes(sym))) return true
  const text = `${article.title ?? ""} ${article.summary ?? ""}`.toLowerCase()
  const keywords = NEWS_TOPIC_KEYWORDS[target]
  if (keywords && keywords.length > 0) {
    return keywords.some((kw) => text.includes(kw))
  }
  return text.includes(target.toLowerCase())
}
