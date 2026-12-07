export type Rec = Record<string, unknown>

export const asRec = (v: unknown): Rec | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null

export const asArr = (v: unknown): readonly Rec[] =>
  Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Rec[]) : []

export const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null

export const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null

export const fmt = (v: number | null, d = 2, s = ""): string =>
  v !== null ? `${v.toFixed(d)}${s}` : "—"

export const fmtS = (v: number | null, d = 2, s = ""): string =>
  v !== null ? `${v > 0 ? "+" : ""}${v.toFixed(d)}${s}` : "—"

export function extractSeriesKey(r: Rec): string | null {
  return str(r.seriesId ?? r.series_id ?? r.metricKey ?? r.metric_key)?.toUpperCase() ?? null
}

export function extractRowTs(r: Rec | null | undefined): string | null {
  if (!r) return null
  const raw = str(r.ts ?? r.asOf ?? r.as_of ?? r.trade_date ?? r.tradeDate)
  return raw ? raw.slice(0, 10) : null
}

export interface SeriesHit {
  readonly value: number
  readonly ts: string | null
  readonly row: Rec
}

export function findSeriesExactHit(
  rows: readonly Rec[],
  ...exactKeys: readonly string[]
): SeriesHit | null {
  for (const key of exactKeys) {
    const target = key.toUpperCase()
    for (const r of rows) {
      if (extractSeriesKey(r) === target) {
        const val = num(r.value)
        if (val !== null) return { value: val, ts: extractRowTs(r), row: r }
      }
    }
  }
  return null
}

export function findSeriesHit(rows: readonly Rec[], idOrMatch: string): SeriesHit | null {
  const exact = findSeriesExactHit(rows, idOrMatch)
  if (exact) return exact
  const target = idOrMatch.toUpperCase()
  for (const r of rows) {
    const sid = extractSeriesKey(r)
    if (sid && sid.includes(target)) {
      const val = num(r.value)
      if (val !== null) return { value: val, ts: extractRowTs(r), row: r }
    }
  }
  return null
}

export function findSeriesExact(
  rows: readonly Rec[],
  ...exactKeys: readonly string[]
): number | null {
  return findSeriesExactHit(rows, ...exactKeys)?.value ?? null
}

export function findSeries(rows: readonly Rec[], idOrMatch: string): number | null {
  return findSeriesHit(rows, idOrMatch)?.value ?? null
}

const ETH_BURN_PCT_KEYS = [
  "ETH_NET_ISSUANCE_ANN_D7_PCT",
  "ETH_NET_ISSUANCE_ANN_7D_PCT",
  "ETH_NET_ISSUANCE_ANN_D30_PCT",
  "ETH_NET_ISSUANCE_ANN_30D_PCT",
  "ETH_NET_ISSUANCE_ANN_D1_PCT",
  "ETH_NET_ISSUANCE_ANN_24H_PCT"
] as const

const ETH_BURN_ETH_KEYS = [
  "ETH_SUPPLY_NET_CHANGE_D7_ETH",
  "ETH_SUPPLY_NET_CHANGE_7D_ETH",
  "ETH_SUPPLY_NET_CHANGE_D30_ETH",
  "ETH_SUPPLY_NET_CHANGE_30D_ETH",
  "ETH_SUPPLY_NET_CHANGE_D1_ETH",
  "ETH_SUPPLY_NET_CHANGE_24H_ETH"
] as const

export function resolveEthBurnEntry(
  rows: readonly Rec[]
): { readonly value: number; readonly kind: "pct" | "eth"; readonly sid: string; readonly ts: string | null } | null {
  for (const key of ETH_BURN_PCT_KEYS) {
    const hit = findSeriesExactHit(rows, key)
    if (hit) return { value: hit.value, kind: "pct", sid: `CRYPTO_FUND:${key}`, ts: hit.ts }
  }
  for (const key of ETH_BURN_ETH_KEYS) {
    const hit = findSeriesExactHit(rows, key)
    if (hit) return { value: hit.value, kind: "eth", sid: `CRYPTO_FUND:${key}`, ts: hit.ts }
  }
  for (const r of rows) {
    const sid = extractSeriesKey(r) ?? ""
    const val = num(r.value)
    if (val === null) continue
    if (sid.startsWith("ETH_NET_ISSUANCE_ANN_")) {
      return { value: val, kind: "pct", sid: `CRYPTO_FUND:${sid}`, ts: extractRowTs(r) }
    }
    if (sid.startsWith("ETH_SUPPLY_NET_CHANGE_")) {
      return { value: val, kind: "eth", sid: `CRYPTO_FUND:${sid}`, ts: extractRowTs(r) }
    }
  }
  for (const r of rows) {
    const src = str(r.source)?.toLowerCase() ?? ""
    const sid = extractSeriesKey(r) ?? ""
    const val = num(r.value)
    if (val !== null && src === "ultrasound" && sid !== "ETH_SUPPLY_TOTAL_ETH") {
      return {
        value: val,
        kind: sid.endsWith("_PCT") ? "pct" : "eth",
        sid: `CRYPTO_FUND:${sid}`,
        ts: extractRowTs(r)
      }
    }
  }
  return null
}

export function findEthBurnMetric(
  rows: readonly Rec[]
): { readonly value: number; readonly kind: "pct" | "eth" } | null {
  const hit = resolveEthBurnEntry(rows)
  return hit ? { value: hit.value, kind: hit.kind } : null
}

export function findFinraShortPosition(
  rows: readonly Rec[]
): { readonly value: number; readonly symbol: string | null; readonly ts: string | null } | null {
  const candidates: { readonly value: number; readonly symbol: string | null; readonly ts: string | null }[] = []
  for (const r of rows) {
    const sid = extractSeriesKey(r)
    if (sid === "FINRA_SHORT_POSITION") {
      const val = num(r.value)
      if (val !== null) {
        candidates.push({
          value: val,
          symbol: str(r.symbol)?.toUpperCase() ?? null,
          ts: extractRowTs(r)
        })
      }
    }
  }
  if (candidates.length === 0) return null
  return candidates.find((c) => c.symbol === "SPY") ?? candidates[0]
}

export function fmtSignedUsdB(vM: number | null, d = 1): string {
  if (vM === null) return "—"
  const b = vM / 1000
  if (Math.abs(b) < 0.05) return `$${(0).toFixed(d)}B`
  return `${b > 0 ? "+" : "-"}$${Math.abs(b).toFixed(d)}B`
}

export function fmtCompactShares(v: number | null): string {
  if (v === null) return "—"
  const abs = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B sh`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M sh`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K sh`
  return `${sign}${Math.round(abs).toLocaleString("en-US")} sh`
}

export function fmtCompactUsd(v: number | null): string {
  if (v === null) return "—"
  const abs = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  return `${sign}$${abs.toFixed(0)}`
}

export function pickLatestTs(...dates: readonly (string | null | undefined)[]): string | null {
  const valid = dates
    .map((d) => (typeof d === "string" && d.trim().length >= 7 ? d.trim().slice(0, 10) : null))
    .filter((d): d is string => d !== null)
  if (valid.length === 0) return null
  return valid.sort()[valid.length - 1]
}
