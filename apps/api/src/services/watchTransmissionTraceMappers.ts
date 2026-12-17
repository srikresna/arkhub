import type {
  TraceDriverDomain,
  TracePillarId,
  TracePipeId,
  TraceRawDomainMetric
} from "@phark/shared"

export type Rec = Record<string, unknown>

export interface RawDomainTarget {
  readonly domain: string
  readonly entityKey: string
}

export interface RawSeriesRowLike {
  readonly series_id: string
  readonly ts: string
  readonly value: number
}

export interface RawDomainRowLike {
  readonly domain: string
  readonly entity_key: string
  readonly record_ts: string
  readonly sub_key: string
  readonly source: string
  readonly payload_json: unknown
}

export interface SeriesMetaLike {
  readonly seriesId: string
  readonly label?: string | null
  readonly source?: string | null
  readonly unit?: string | null
  readonly frequency?: string | null
}

export const CORE_SYMBOL_SET = new Set([
  "XAUUSD", "XAGUSD", "HG1", "CL1", "BZ1", "ES1", "NQ1", "YM1",
  "DXY", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "ETHUSD"
])

export const PILLAR_META: Readonly<Record<TracePillarId, { readonly id: string; readonly en: string }>> = {
  A: { id: "Pilar A · Kebijakan & Kurva", en: "Pillar A · Policy & Curve" },
  B: { id: "Pilar B · Real Yield & Term Prem", en: "Pillar B · Real Yield & Term Prem" },
  C: { id: "Pilar C · Inflasi & PCE", en: "Pillar C · Inflation & PCE" },
  D: { id: "Pilar D · Pertumbuhan & Tenaga Kerja", en: "Pillar D · Growth & Labor" },
  E: { id: "Pilar E · Likuiditas & Cadangan", en: "Pillar E · Liquidity & Reserves" },
  F: { id: "Pilar F · Kredit & Stres Vol", en: "Pillar F · Credit & Vol Stress" }
}

const CCY_TO_CB: Readonly<Record<string, string>> = {
  USD: "FED", EUR: "ECB", JPY: "BOJ", GBP: "BOE", CAD: "BOC", AUD: "RBA", NZD: "RBNZ", CHF: "SNB"
}

const CCY_TO_COT: Readonly<Record<string, string>> = {
  USD: "098662", EUR: "099741", GBP: "096742", JPY: "097741",
  AUD: "232741", CAD: "090741", CHF: "092741", NZD: "112741"
}

const CCY_TO_XCCY: Readonly<Record<string, string>> = {
  EUR: "EURUSD", GBP: "GBPUSD", JPY: "USDJPY", AUD: "AUDUSD",
  CAD: "USDCAD", CHF: "USDCHF", NZD: "NZDUSD"
}

export const asRec = (v: unknown): Rec | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null

export const asStr = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : null

export const asNum = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

export const roundTo = (v: number, d = 2): number => {
  if (!Number.isFinite(v)) return 0
  const r = Math.round(v * 10 ** d) / 10 ** d
  return Object.is(r, -0) ? 0 : r
}

export function resolveRawDomainTargets(symbol: string): readonly RawDomainTarget[] {
  const sym = symbol.trim().toUpperCase()
  const out: RawDomainTarget[] = []
  const add = (domain: string, entityKey: string) => {
    if (!out.some((x) => x.domain === domain && x.entityKey === entityKey)) {
      out.push({ domain, entityKey })
    }
  }
  if (sym === "XAUUSD") {
    add("cot", "088691"); add("cme_analytics", "GC"); add("cme_analytics", "OG")
    add("etf_flows", "GLD"); add("comex_stocks", "GOLD"); add("comex_deliveries", "GOLD"); add("finra", "GLD")
  } else if (sym === "XAGUSD") {
    add("cot", "084691"); add("cme_analytics", "SI"); add("cme_analytics", "SO")
    add("etf_flows", "SLV"); add("comex_stocks", "SILVER"); add("comex_deliveries", "SILVER"); add("finra", "SLV")
  } else if (sym === "HG1") {
    add("cot", "085692"); add("cme_analytics", "HG"); add("etf_flows", "CPER")
    add("comex_stocks", "COPPER"); add("comex_deliveries", "COPPER")
  } else if (sym === "CL1" || sym === "BZ1") {
    add("cot", "067651"); add("cme_analytics", sym === "CL1" ? "CL" : "BZ"); add("cme_analytics", "LO")
    add("eia_energy", "WCESTUS1"); add("eia_energy", "W_EPC0_SAX_YCUOK_MBBL")
    add("eia_energy", "COPR_OPEC"); add("etf_flows", "XLE")
  } else if (sym === "ES1" || sym === "NQ1" || sym === "YM1") {
    add("cot", sym === "ES1" ? "13874+" : sym === "NQ1" ? "209742" : "12460+")
    add("cme_analytics", sym === "NQ1" ? "NQ" : "ES")
    add("etf_flows", sym === "NQ1" ? "QQQ" : "SPY")
    add("finra", sym === "NQ1" ? "QQQ" : "SPY")
    add("pd_positions", "PDPOSGST-TOT")
  } else if (sym === "BTCUSD" || sym === "ETHUSD") {
    const coin = sym === "BTCUSD" ? "BTC" : "ETH"
    add("cot", coin === "BTC" ? "133741" : "146021")
    add("cme_analytics", coin); add("etf_flows", coin)
    add("etf_flows", coin === "BTC" ? "IBIT" : "ETHA")
    add("crypto_options", coin); add("crypto_deriv", `${coin}-USDT-SWAP`)
    add("finra", coin === "BTC" ? "IBIT" : "ETHA")
  } else if (sym === "DXY") {
    add("cot", "098662"); add("g7_cb_watch", "FED"); add("g7_cb_watch", "ECB")
    add("fx_xccy", "EURUSD"); add("fx_xccy", "USDJPY"); add("pd_positions", "PDPOSGST-TOT")
  } else if (/^[A-Z]{6}$/.test(sym)) {
    const base = sym.slice(0, 3)
    const quote = sym.slice(3, 6)
    if (CCY_TO_CB[base]) add("g7_cb_watch", CCY_TO_CB[base]!)
    if (CCY_TO_CB[quote]) add("g7_cb_watch", CCY_TO_CB[quote]!)
    if (CCY_TO_COT[base]) add("cot", CCY_TO_COT[base]!)
    if (CCY_TO_COT[quote]) add("cot", CCY_TO_COT[quote]!)
    if (CCY_TO_XCCY[base]) add("fx_xccy", CCY_TO_XCCY[base]!)
    if (CCY_TO_XCCY[quote]) add("fx_xccy", CCY_TO_XCCY[quote]!)
  }
  return out
}

export function mapDriverToPipeAndPillars(
  driverId: string,
  label: string,
  domain: TraceDriverDomain,
  linkSeries: string | null
): { readonly pipeId: TracePipeId | null; readonly pillarIds: readonly TracePillarId[]; readonly rawDomains: readonly string[] } {
  const blob = `${driverId} ${label} ${linkSeries ?? ""}`.toLowerCase()
  const pillars = new Set<TracePillarId>()
  const rawDomains: string[] = []
  let pipeId: TracePipeId | null = null

  if (blob.includes("real_yield") || blob.includes("dfii10") || blob.includes("tips") || blob.includes("acm")) {
    pipeId = "l2_rates"; pillars.add("B")
  } else if (blob.includes("dgs2") || blob.includes("policy") || blob.includes("rate") || blob.includes("yield") || blob.includes("boj") || blob.includes("boe") || blob.includes("cb")) {
    pipeId = "l2_rates"; pillars.add("A")
    if (blob.includes("cb") || blob.includes("boj") || blob.includes("boe") || blob.includes("g8")) rawDomains.push("g7_cb_watch")
  } else if (blob.includes("inflat") || blob.includes("pce") || blob.includes("cpi") || blob.includes("breakeven") || blob.includes("oil") || blob.includes("wti") || blob.includes("eia")) {
    pipeId = "l2_rates"; pillars.add("C")
    if (blob.includes("oil") || blob.includes("eia") || blob.includes("wti")) rawDomains.push("eia_energy")
  } else if (blob.includes("liq") || blob.includes("walcl") || blob.includes("sofr") || blob.includes("reserve") || blob.includes("xccy") || blob.includes("g4_liq")) {
    pipeId = "l2_liquidity"; pillars.add("E")
    if (blob.includes("xccy")) rawDomains.push("fx_xccy")
  } else if (blob.includes("dxy") || blob.includes("usd") || blob.includes("dtwex") || blob.includes("fx") || blob.includes("carry") || blob.includes("cny")) {
    pipeId = "l2_fx"; pillars.add("A")
    rawDomains.push("fx_xccy", "g7_cb_watch")
  } else if (blob.includes("hy_oas") || blob.includes("credit") || blob.includes("ebp") || blob.includes("move") || blob.includes("vix") || blob.includes("gvz") || blob.includes("vol") || blob.includes("geo")) {
    pipeId = "l2_credit"; pillars.add("F")
  } else if (blob.includes("growth") || blob.includes("copper_gold") || blob.includes("cfnai") || blob.includes("labor")) {
    pipeId = "l2_rates"; pillars.add("D")
  }

  if (blob.includes("cot")) rawDomains.push("cot")
  if (blob.includes("cme") || blob.includes("cvol") || blob.includes("pcr")) rawDomains.push("cme_analytics")
  if (blob.includes("etf")) rawDomains.push("etf_flows")
  if (blob.includes("finra") || blob.includes("dark")) rawDomains.push("finra")
  if (blob.includes("comex") || blob.includes("pboc") || blob.includes("gold")) rawDomains.push("comex_stocks")
  if (blob.includes("crypto") || blob.includes("dvol") || blob.includes("funding")) rawDomains.push("crypto_deriv", "crypto_options")

  if (!pipeId && domain === "FLOW") pipeId = "l2_credit"
  return { pipeId, pillarIds: Array.from(pillars), rawDomains: Array.from(new Set(rawDomains)) }
}

export function summarizeDomainPayload(payload: unknown): readonly TraceRawDomainMetric[] {
  const rec = asRec(payload)
  if (!rec) return []
  const priority = [
    "net", "z52w", "z_52w", "noncomm_net", "lev_money_net", "dealer_net", "asset_mgr_net",
    "close", "value", "oi", "open_interest", "pcr", "cvol", "skew", "max_pain",
    "net_flow_musd", "flow_usd", "gld_tonnes", "registered", "eligible", "short_ratio",
    "short_volume", "total_volume", "basis_bp", "policy_rate", "stance", "funding_rate"
  ]
  const out: TraceRawDomainMetric[] = []
  const seen = new Set<string>()
  const pushVal = (k: string, v: unknown) => {
    if (seen.has(k) || out.length >= 6) return
    if (typeof v === "number" && Number.isFinite(v)) {
      seen.add(k)
      out.push({ key: k, value: Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : String(roundTo(v, 3)) })
    } else if (typeof v === "string" && v.trim() && v.length <= 42) {
      seen.add(k)
      out.push({ key: k, value: v.trim() })
    } else if (typeof v === "boolean") {
      seen.add(k)
      out.push({ key: k, value: v ? "true" : "false" })
    }
  }
  for (const k of priority) {
    if (k in rec) pushVal(k, rec[k])
  }
  for (const [k, v] of Object.entries(rec)) {
    if (out.length >= 6) break
    if (k === "raw" || k === "notes" || k === "summary") continue
    pushVal(k, v)
  }
  return out
}

export function collectTraceSeriesIds(
  assetRec: Rec | null,
  regimeRec: Rec | null
): readonly string[] {
  const ids = new Set<string>()
  const rawDrivers = Array.isArray(assetRec?.drivers) ? assetRec!.drivers : []
  for (const d of rawDrivers) {
    const s = asStr(asRec(d)?.link_series)
    if (s) ids.add(s)
  }
  const pillars = asRec(regimeRec?.pillars)
  for (const pid of ["A", "B", "C", "D", "E", "F"] as const) {
    const parts = Array.isArray(asRec(asRec(pillars?.[pid])?.lineage)?.parts_detail)
      ? (asRec(asRec(pillars?.[pid])?.lineage)!.parts_detail as unknown[])
      : []
    for (const p of parts) {
      const s = asStr(asRec(p)?.series_id)
      if (s) ids.add(s)
    }
  }
  for (const canonical of ["FRED:DFII10", "FRED:DTWEXBGS", "FRED:BAMLH0A0HYM2", "FRED:WALCL", "FRED:DGS2", "FRED:T5YIFR"]) {
    ids.add(canonical)
  }
  return Array.from(ids).slice(0, 36)
}
