export type JsonMap = Record<string, unknown>

export function asRecord(v: unknown): JsonMap | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as JsonMap) : null
}

export function asNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

export function asString(v: unknown): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v : null
}

export function unwrapLevelsRoot(levelsData: JsonMap | null): {
  readonly root: JsonMap
  readonly flat: JsonMap
  readonly auction: JsonMap
  readonly provenance: JsonMap
} {
  const outer = asRecord(levelsData?.levels) ?? levelsData ?? {}
  const inner = asRecord(outer.levels) ?? outer
  const auction = asRecord(outer.auction_context) ?? asRecord(levelsData?.auction_context) ?? {}
  const provenance = asRecord(outer.provenance) ?? asRecord(levelsData?.provenance) ?? {}
  return { root: outer, flat: inner, auction, provenance }
}

export function unwrapPlaybookPayload(playbookData: JsonMap | null): JsonMap | null {
  const cacheArr = Array.isArray(playbookData?.cache) ? playbookData.cache : []
  const first = asRecord(cacheArr[0])
  return asRecord(first?.payload) ?? asRecord(playbookData?.payload) ?? null
}

export function mapSymbolToSentimentKey(symbol: string): string {
  const s = symbol.toUpperCase()
  const map: Record<string, string> = {
    XAUUSD: "GC1",
    XAGUSD: "SI1",
    XCUUSD: "HG1",
    US500: "ES1",
    SPY: "ES1",
    QQQ: "NQ1",
    DIA: "YM1"
  }
  return map[s] ?? s
}

export function trendTone(trend: string | null | undefined): "profit" | "loss" | "warn" | "secondary" {
  const t = (trend ?? "").toUpperCase()
  if (t.includes("BULL") || t.includes("UP") || t.includes("ABOVE") || t.includes("CONFIRMED") || t.includes("BUY")) {
    return "profit"
  }
  if (t.includes("BEAR") || t.includes("DOWN") || t.includes("BELOW") || t.includes("SELL") || t.includes("REJECT")) {
    return "loss"
  }
  if (t.includes("WARN") || t.includes("CAUTION") || t.includes("CONFLICT") || t.includes("COMPRESSION")) {
    return "warn"
  }
  return "secondary"
}
