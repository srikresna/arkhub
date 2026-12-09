import { formatGroupedDecimal } from "./watchCalendarFormat"

export type VerdictLang = "id" | "en"
export type VerdictFreq = "D" | "W" | "M" | "Q"
export type VerdictSeverity = "calm" | "watch" | "stress" | "opportunity"
export type MetricPolarity = "higher_tighter" | "higher_looser" | "neutral"

export interface VerdictSimulationMeta {
  readonly isCustom: boolean
  readonly baselineValue?: string | null
  readonly presetLabel: string
  readonly riskGateOverridden?: boolean
}

export interface VerdictInput {
  readonly metricId: string
  readonly lang: VerdictLang
  readonly value: number | null
  readonly unit: string
  readonly asOf: string | null
  readonly freq: VerdictFreq
  readonly delta: number | null
  readonly deltaWindowLabel: string
  readonly zScore?: number | null
  readonly percentile?: number | null
  readonly state?: string | null
  readonly nObs?: number | null
  readonly minObsWindow?: number | null
  readonly nowUtc?: string | null
  readonly label?: string | null
  readonly block?: string | null
  readonly polarity?: MetricPolarity | null
  readonly simulationMeta?: VerdictSimulationMeta | null
  readonly extra?: Readonly<Record<string, unknown>> | null
}

export interface LiveVerdict {
  readonly headline: string
  readonly severity: VerdictSeverity
  readonly staleWarning: string | null
  readonly simulationNote: string | null
  readonly minObsNote: string | null
  readonly tier: "A" | "B"
  readonly watchNextId: string
  readonly watchNextEn: string
}

export type WatchVerdictOutput = LiveVerdict

export const FREQ_STALENESS_SLA_DAYS: Readonly<Record<VerdictFreq, number>> = {
  D: 7,
  W: 18,
  M: 80,
  Q: 200
}

export function checkMetricStaleness(
  asOf: string | null,
  freq: VerdictFreq,
  lang: VerdictLang,
  nowUtc?: string | null
): { readonly isStale: boolean; readonly ageDays: number | null; readonly warning: string | null } {
  if (!asOf) {
    return { isStale: false, ageDays: null, warning: null }
  }
  const isoDay = asOf.slice(0, 10)
  const parsedAsOf = Date.parse(`${isoDay}T00:00:00Z`)
  if (!Number.isFinite(parsedAsOf)) {
    return { isStale: false, ageDays: null, warning: null }
  }
  const refMs = nowUtc ? Date.parse(nowUtc) : Date.now()
  if (!Number.isFinite(refMs)) {
    return { isStale: false, ageDays: null, warning: null }
  }
  const ageDays = Math.max(0, Math.floor((refMs - parsedAsOf) / 86_400_000))
  const sla = FREQ_STALENESS_SLA_DAYS[freq] ?? 7
  if (ageDays <= sla) {
    return { isStale: false, ageDays, warning: null }
  }
  const warning =
    lang === "id"
      ? `Data terakhir ${isoDay} (tertunda ${ageDays} hari, melampaui batas ${sla} hari).`
      : `Last observation ${isoDay} (delayed ${ageDays} days, exceeding ${sla}-day SLA).`
  return { isStale: true, ageDays, warning }
}

export function isMinObsInsufficient(nObs?: number | null, minObsWindow?: number | null): boolean {
  if (nObs === null || nObs === undefined || minObsWindow === null || minObsWindow === undefined) {
    return false
  }
  if (!Number.isFinite(nObs) || !Number.isFinite(minObsWindow) || minObsWindow <= 0) {
    return false
  }
  return nObs < Math.floor(minObsWindow * 0.8)
}

export function fmtNum(value: number, digits: number, lang: VerdictLang): string {
  const fixed = value.toFixed(digits)
  return lang === "id" ? fixed.replace(".", ",") : fixed
}

export function fmtSigned(value: number, digits: number, lang: VerdictLang): string {
  const s = fmtNum(Math.abs(value), digits, lang)
  return value >= 0 ? `+${s}` : `−${s}`
}

const DESCRIPTIVE_MILLIONS_USD_RE =
  /^(?:usd\s*m|m\s*usd|usd_mn|mn_usd)$|\bmillions?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\bmillions?\b/i
const DESCRIPTIVE_BILLIONS_USD_RE =
  /^(?:usd_bn|bn_usd|usd\s*bn|bn\s*usd|usd\s*b|b\s*usd)$|\bbillions?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\bbillions?\b/i
const DESCRIPTIVE_TRILLIONS_USD_RE =
  /^(?:usd_tn|tn_usd|t_usd|usd\s*tn|tn\s*usd|usd\s*t|t\s*usd)$|\btrillions?\b.*\b(usd|\$|dollars?)\b|\b(usd|\$|dollars?)\b.*\btrillions?\b/i

function formatScaledMillionsUsd(absMillions: number, sign: string, lang: VerdictLang): string {
  if (absMillions >= 1_000_000) {
    return `${sign}$${fmtNum(absMillions / 1_000_000, 2, lang)}T`
  }
  if (absMillions >= 1_000) {
    return `${sign}$${fmtNum(absMillions / 1_000, 2, lang)}B`
  }
  return `${sign}$${fmtNum(absMillions, 1, lang)}M`
}

export function fmtUnitValue(value: number, unit: string, lang: VerdictLang): string {
  const u = (unit || "").trim().toLowerCase()
  if (u === "%" || u === "pct" || u === "percent") {
    return `${fmtNum(value, 2, lang)}%`
  }
  if (u === "bp" || u === "bps") {
    return `${fmtSigned(value, 1, lang)} bp`
  }
  if (u === "pp") {
    return `${fmtSigned(value, 2, lang)} pp`
  }
  if (u === "usd_t" || u === "$t" || DESCRIPTIVE_TRILLIONS_USD_RE.test(u)) {
    const sign = value < 0 ? "-" : ""
    return `${sign}$${fmtNum(Math.abs(value), 2, lang)}T`
  }
  if (u === "usd_b" || u === "$b") {
    const sign = value < 0 ? "-" : ""
    return `${sign}$${fmtNum(Math.abs(value), 1, lang)}B`
  }
  if (DESCRIPTIVE_BILLIONS_USD_RE.test(u)) {
    const absVal = Math.abs(value)
    const sign = value < 0 ? "-" : ""
    if (absVal >= 1_000) {
      return `${sign}$${fmtNum(absVal / 1_000, 2, lang)}T`
    }
    return `${sign}$${fmtNum(absVal, 1, lang)}B`
  }
  if (u === "usd_m" || u === "$m" || u === "musd") {
    const absVal = Math.abs(value)
    const sign = value > 0 ? "+" : value < 0 ? "-" : ""
    const numStr =
      absVal >= 1000 ? formatGroupedDecimal(absVal, 1, lang) : fmtNum(absVal, 1, lang)
    return `${sign}$${numStr}M`
  }
  if (DESCRIPTIVE_MILLIONS_USD_RE.test(u)) {
    const sign = value < 0 ? "-" : ""
    return formatScaledMillionsUsd(Math.abs(value), sign, lang)
  }
  if (u === "price" || u === "usd") {
    const absVal = Math.abs(value)
    const digits = absVal >= 100 ? 0 : absVal >= 10 ? 2 : 4
    const sign = value < 0 ? "-" : ""
    return `${sign}$${fmtNum(absVal, digits, lang)}`
  }
  if (u === "k" || u === "thousands") {
    return `${fmtNum(value, 0, lang)}K`
  }
  if (u === "ratio" || u === "x") {
    return `${fmtNum(value, 2, lang)}×`
  }
  if (u === "z" || u === "sigma") {
    return `${fmtSigned(value, 2, lang)}σ`
  }
  if (u === "index" || u === "pts" || u === "score" || u === "") {
    return fmtNum(value, Math.abs(value) >= 100 ? 1 : 2, lang)
  }
  return `${fmtNum(value, 2, lang)} ${unit}`
}

export function fmtDeltaClause(
  delta: number | null,
  unit: string,
  windowLabel: string,
  lang: VerdictLang,
  asBpsFromPct = false
): string {
  if (delta === null || !Number.isFinite(delta)) return ""
  const w = windowLabel || (lang === "id" ? "20h" : "20d")
  if (asBpsFromPct) {
    const bp = Math.round(delta * 100)
    const dir =
      bp > 0
        ? lang === "id"
          ? "naik"
          : "up"
        : bp < 0
          ? lang === "id"
            ? "turun"
            : "down"
          : lang === "id"
            ? "datar"
            : "flat"
    if (bp === 0) {
      return lang === "id" ? `datar dalam ${w}` : `flat over ${w}`
    }
    return lang === "id"
      ? `${dir} ${fmtSigned(bp, 0, lang)} bp dalam ${w}`
      : `${dir} ${fmtSigned(bp, 0, lang)} bp over ${w}`
  }
  const u = (unit || "").trim().toLowerCase()
  const absD = Math.abs(delta)
  const dir =
    delta > 0
      ? lang === "id"
        ? "naik"
        : "up"
      : delta < 0
        ? lang === "id"
          ? "turun"
          : "down"
        : lang === "id"
          ? "datar"
          : "flat"
  if (absD < 1e-9) {
    return lang === "id" ? `datar dalam ${w}` : `flat over ${w}`
  }
  let formatted: string
  if (u === "bp" || u === "bps") {
    formatted = `${fmtSigned(delta, 1, lang)} bp`
  } else if (u === "%" || u === "pct" || u === "percent") {
    formatted = `${fmtSigned(delta, 2, lang)}%`
  } else if (u === "pp") {
    formatted = `${fmtSigned(delta, 2, lang)} pp`
  } else if (u === "usd_t" || u === "$t" || DESCRIPTIVE_TRILLIONS_USD_RE.test(u)) {
    const sign = delta >= 0 ? "+" : "−"
    formatted = `${sign}$${fmtNum(absD, 2, lang)}T`
  } else if (u === "usd_b" || u === "$b") {
    formatted = `${fmtSigned(delta, 0, lang)}B`
  } else if (DESCRIPTIVE_BILLIONS_USD_RE.test(u)) {
    const sign = delta >= 0 ? "+" : "−"
    formatted =
      absD >= 1_000
        ? `${sign}$${fmtNum(absD / 1_000, 2, lang)}T`
        : `${sign}$${fmtNum(absD, absD >= 100 ? 0 : 1, lang)}B`
  } else if (u === "usd_m" || u === "$m" || u === "musd") {
    formatted = `${fmtSigned(delta, 1, lang)}M`
  } else if (DESCRIPTIVE_MILLIONS_USD_RE.test(u)) {
    const sign = delta >= 0 ? "+" : "−"
    formatted = formatScaledMillionsUsd(absD, sign, lang)
  } else if (u === "k" || u === "thousands") {
    formatted = `${fmtSigned(delta, absD > 0 && absD < 1 ? 1 : 0, lang)}K`
  } else {
    formatted = fmtSigned(delta, absD >= 10 ? 1 : 2, lang)
  }
  return lang === "id" ? `${dir} ${formatted} dalam ${w}` : `${dir} ${formatted} over ${w}`
}

export function fmtBandClause(
  percentile: number | null | undefined,
  zScore: number | null | undefined,
  allowStats: boolean,
  lang: VerdictLang
): string {
  if (!allowStats) return ""
  if (percentile !== null && percentile !== undefined && Number.isFinite(percentile)) {
    const p = Math.round(percentile)
    return lang === "id" ? `persentil ke-${p}` : `${ordinalEn(p)} percentile`
  }
  if (zScore !== null && zScore !== undefined && Number.isFinite(zScore)) {
    return `z ${fmtSigned(zScore, 2, lang)}σ`
  }
  return ""
}

function ordinalEn(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  const mod10 = n % 10
  if (mod10 === 1) return `${n}st`
  if (mod10 === 2) return `${n}nd`
  if (mod10 === 3) return `${n}rd`
  return `${n}th`
}

export function joinParens(parts: readonly string[]): string {
  const clean = parts.filter((p) => p.length > 0)
  return clean.length > 0 ? ` (${clean.join(", ")})` : ""
}

export function strExtra(extra: Readonly<Record<string, unknown>> | null | undefined, key: string): string | null {
  if (!extra) return null
  const val = extra[key]
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : null
}

export function numExtra(extra: Readonly<Record<string, unknown>> | null | undefined, key: string): number | null {
  if (!extra) return null
  const val = extra[key]
  return typeof val === "number" && Number.isFinite(val) ? val : null
}

export function boolExtra(extra: Readonly<Record<string, unknown>> | null | undefined, key: string): boolean {
  if (!extra) return false
  return extra[key] === true
}

export function buildSimulationNote(
  meta: VerdictSimulationMeta | null | undefined,
  lang: VerdictLang
): string | null {
  if (!meta) return null
  if (!meta.isCustom && !meta.riskGateOverridden) return null
  const basePart = meta.baselineValue
    ? lang === "id"
      ? ` · baseline terkalibrasi: ${meta.baselineValue}`
      : ` · calibrated baseline: ${meta.baselineValue}`
    : ""
  const gatePart = meta.riskGateOverridden
    ? lang === "id"
      ? " · Gerbang Risiko PIT Dinonaktifkan"
      : " · PIT Risk Gate Overridden"
    : ""
  return lang === "id"
    ? `Simulasi ${meta.presetLabel}${basePart}${gatePart}`
    : `Simulation ${meta.presetLabel}${basePart}${gatePart}`
}

export type TierARule = (
  input: VerdictInput,
  ctx: {
    readonly allowStats: boolean
    readonly isStale: boolean
  }
) => {
  readonly headline: string
  readonly severity: VerdictSeverity
  readonly watchNextId: string
  readonly watchNextEn: string
}

export function normalizeMetricKey(metricId: string): string {
  const raw = metricId.trim().toUpperCase()
  const aliases: Record<string, string> = {
    MACRO_REGIME: "MACRO_REGIME",
    MACRO_OVERVIEW: "MACRO_REGIME",
    REGIME: "MACRO_REGIME",
    ASSET_IMPACT: "ASSET_IMPACT",
    "FRED:DFII10": "DFII10",
    DFII10: "DFII10",
    REAL_YIELD_10Y: "DFII10",
    "FRED:DGS2": "DGS2",
    DGS2: "DGS2",
    "FRED:T10Y3M": "YIELD_CURVE",
    T10Y3M: "YIELD_CURVE",
    "YC:2S10S": "YIELD_CURVE",
    "2S10S": "YIELD_CURVE",
    YIELD_CURVE: "YIELD_CURVE",
    INFLATION_CORE: "INFLATION_CORE",
    "NYFED:MCT": "INFLATION_CORE",
    MCT: "INFLATION_CORE",
    "FRED:DALLAS_TRIM_12M": "INFLATION_CORE",
    DALLAS_TRIM_12M: "INFLATION_CORE",
    "FRED:T5YIE": "INFLATION_CORE",
    T5YIE: "INFLATION_CORE",
    "FRED:T10YIE": "INFLATION_CORE",
    T10YIE: "INFLATION_CORE",
    "FRED:T5YIFR": "INFLATION_CORE",
    T5YIFR: "INFLATION_CORE",
    "FRED:MICH": "INFLATION_CORE",
    MICH: "INFLATION_CORE",
    "FRED:CORESTICKM159SFRBATL": "INFLATION_CORE",
    "FRED:MEDCPIM158SFRBCLE": "INFLATION_CORE",
    "FRED:STICKCPIM158SFRBATL": "INFLATION_CORE",
    "FRED:FLEXCPIM158SFRBATL": "INFLATION_CORE",
    "CLEVE:EXPINF_1Y": "INFLATION_CORE",
    "CLEVE:EXPINF_10Y": "INFLATION_CORE",
    "FRED:CFNAIMA3": "CFNAI",
    CFNAIMA3: "CFNAI",
    CFNAI: "CFNAI",
    "FRED:SAHMREALTIME": "SAHM",
    SAHMREALTIME: "SAHM",
    SAHM: "SAHM",
    "FRED:ICSA": "JOBLESS_CLAIMS",
    "FRED:CCSA": "JOBLESS_CLAIMS",
    ICSA: "JOBLESS_CLAIMS",
    CCSA: "JOBLESS_CLAIMS",
    NET_LIQUIDITY: "LIQUIDITY",
    "FRED:WALCL": "LIQUIDITY",
    G3_CB_LIQUIDITY: "LIQUIDITY",
    G3_CB: "LIQUIDITY",
    "FRED:WRESBAL": "LIQUIDITY",
    SOFR_IORB: "SOFR_IORB",
    "NYFED:SOFR_IORB": "SOFR_IORB",
    "NYFED:SRF_TOTAL": "REPO_PLUMBING",
    SRF_TOTAL: "REPO_PLUMBING",
    SRF: "REPO_PLUMBING",
    "OFR:REPO_DVP_RATE": "REPO_PLUMBING",
    OFR_DVP: "REPO_PLUMBING",
    "FRED:BAMLH0A0HYM2": "HY_OAS",
    BAMLH0A0HYM2: "HY_OAS",
    HY_OAS: "HY_OAS",
    "FEDBOARD:EBP": "EBP",
    EBP: "EBP",
    "FEDBOARD:FCIG_3YR": "FCIG",
    "FEDBOARD:FCIG_1YR": "FCIG",
    FCIG: "FCIG",
    "FRED:ANFCI": "FINANCIAL_CONDITIONS",
    "EODHD:CMDI": "FINANCIAL_CONDITIONS",
    ANFCI: "FINANCIAL_CONDITIONS",
    CMDI: "FINANCIAL_CONDITIONS",
    VIX_TERM: "VIX_TERM",
    VIX9D_VIX: "VIX_TERM",
    "CBOE:VIX9D": "VIX_TERM",
    "YAHOO:MOVE": "MOVE",
    MOVE: "MOVE",
    "CBOE:SKEW": "SKEW",
    SKEW: "SKEW",
    CVOL_SKEW: "CVOL_SKEW",
    CVOL: "CVOL_SKEW",
    YIELD_DIFF_2Y: "YIELD_DIFF_2Y",
    "2Y_SPREADS": "YIELD_DIFF_2Y",
    COPPER_GOLD: "COPPER_GOLD",
    "HG1/XAUUSD": "COPPER_GOLD",
    COT_Z: "COT_Z",
    ETF_FLOW: "ETF_FLOW",
    CME_VOI: "CME_VOI",
    OPTIONS_PCR: "OPTIONS_PCR",
    CRYPTO_FUNDING: "CRYPTO_FUNDING",
    FINRA_SHORT: "FINRA_SHORT",
    TREASURY_AUCTION: "TREASURY_AUCTION"
  }
  if (aliases[raw]) return aliases[raw]
  if (
    raw.endsWith("_YOY") &&
    (raw.includes("PCE") || raw.includes("CPI") || raw.includes("INFL") || raw.includes("PPI"))
  ) {
    return "INFLATION_CORE"
  }
  return raw
}
