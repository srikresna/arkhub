const TOKEN_OVERRIDES: Readonly<Record<string, string>> = {
  LONG_EXTREME: "Long Extreme",
  SHORT_EXTREME: "Short Extreme",
  CROWDED_LONG: "Crowded Long",
  CROWDED_SHORT: "Crowded Short",
  LOOSENING_CONTANGO: "Loosening Contango",
  TIGHTENING_CONTANGO: "Tightening Contango",
  TIGHTENING_BACKWARDATION: "Tightening Backwardation",
  LOOSENING_BACKWARDATION: "Loosening Backwardation",
  BACKWARDATION: "Backwardation",
  CONTANGO: "Contango",
  NEW_LONGS: "New Longs",
  NEW_SHORTS: "New Shorts",
  LONG_LIQUIDATION: "Long Liquidation",
  SHORT_COVERING: "Short Covering",
  FUTURES_FLOW: "Futures Flow",
  HEAVY_HEDGING: "Heavy Hedging",
  HIGH_INST_OWNERSHIP: "High Inst. Ownership",
  BALANCED: "Balanced",
  UPGRADE_WAVE: "Upgrade Wave",
  DOWNGRADE_WAVE: "Downgrade Wave",
  CRYPTO_DERIV: "Crypto Derivatives",
  ETF_FLOWS: "ETF Flows",
  SOVEREIGN_PHYSICAL: "Sovereign & Physical",
  FINRA: "FINRA Dark Pool",
  INSIDER: "SEC Form 4",
  COT: "CFTC COT",
  RISK_ON: "Risk On",
  RISK_OFF: "Risk Off",
  BROAD_ROTATION: "Broad Rotation",
  MEGACAP_NARROW: "Megacap Narrow",
  LOW_DISTRESS: "Low Distress",
  ELEVATED_DISTRESS: "Elevated Distress",
  HIGH_DISTRESS: "High Distress",
  COLLECTING: "Collecting",
  READY: "Ready",
  PASSED: "Passed",
  DISAGG: "Disagg",
  DISAGG_C: "Disagg (F+O)",
  TFF: "TFF",
  TFF_C: "TFF (F+O)",
  LEGACY: "Legacy",
  LEGACY_C: "Legacy (F+O)",
  US_EQUITY: "US Equity",
  INTL_EQUITY: "Intl Equity",
  FIXED_INCOME: "Fixed Income",
  PRECIOUS_METALS: "Precious Metals",
  COMMODITIES: "Commodities",
  CRYPTO: "Crypto",
  ENERGY: "Energy",
  FX: "FX",
  RATES: "Rates",
  VOLATILITY: "Volatility",
  CYCLICAL: "Cyclical",
  DEFENSIVE: "Defensive",
  SENSITIVE: "Sensitive",
  CALL_SKEW: "Call Skew",
  PUT_SKEW: "Put Skew",
  FLAT: "Flat",
  NEUTRAL: "Neutral",
  AWAITING_API_KEY: "Awaiting API Key",
  OK: "OK"
}

const UNIT_OVERRIDES: Readonly<Record<string, string>> = {
  short_tons: "short tons",
  troy_oz: "troy oz",
  metric_tons: "metric tons",
  tonnes: "tonnes",
  mbbl: "M bbl",
  bcf: "BCF"
}

const ETF_ENTITY_LABELS: Readonly<Record<string, string>> = {
  flows_daily: "Daily Spot ETF Flows",
  etf_flows_issuer: "Per-Issuer ETF Flows",
  farside_cum_btc: "BTC ETF Cumulative (Farside)",
  farside_cum_eth: "ETH ETF Cumulative (Farside)",
  farside_btc: "BTC ETF Daily (Farside)",
  farside_eth: "ETH ETF Daily (Farside)",
  etf_info_snapshots: "ETF Info & AUM Snapshots",
  etf_holdings_snapshots: "ETF Top-10 Holdings",
  flows_periodic: "Sovereign & Physical Periodic",
  pboc_gold: "PBoC Gold Reserves",
  pboc_gold_share: "PBoC Gold Share (%)",
  lbma_gold: "LBMA London Gold Vault",
  lbma_silver: "LBMA London Silver Vault",
  lme_copper_owsr: "LME Off-Warrant Copper",
  lme_copper_offwarrant: "LME Off-Warrant Copper",
  tic_total_foreign: "TIC Total Foreign UST",
  tic_japan: "TIC Japan UST",
  tic_china: "TIC China UST",
  tic_uk: "TIC UK UST"
}

const VENUE_LABELS: Readonly<Record<string, string>> = {
  BINPERP: "Binance Perp",
  BYBITPERP: "Bybit Perp",
  HLPERP: "Hyperliquid",
  OKXPERP: "OKX Perp",
  DERIBITPERP: "Deribit Perp",
  COMPOSITE: "Composite"
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const

const UPPER_ACRONYMS = new Set([
  "COT",
  "CFTC",
  "CME",
  "ETF",
  "ETFS",
  "BTC",
  "ETH",
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "AUD",
  "CAD",
  "CHF",
  "NZD",
  "MXN",
  "DXY",
  "FX",
  "OI",
  "IV",
  "VRP",
  "EPS",
  "PE",
  "SPX",
  "NDX",
  "SPY",
  "QQQ",
  "GLD",
  "SLV",
  "TLT",
  "HYG",
  "UST",
  "SOFR",
  "TFF",
  "EIA",
  "SPR",
  "FINRA",
  "SEC",
  "AI",
  "US",
  "UK",
  "EU",
  "WTI",
  "NG",
  "GC",
  "SI",
  "HG",
  "PL",
  "CL",
  "BZ",
  "ES",
  "NQ",
  "YM",
  "RTY",
  "VIX",
  "CVOL",
  "RNSK",
  "COMEX",
  "LBMA",
  "LME",
  "TIC",
  "PBOC"
])

function titleCaseWord(word: string): string {
  const clean = word.trim()
  if (!clean) return ""
  const upper = clean.toUpperCase()
  if (UPPER_ACRONYMS.has(upper)) return upper
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase()
}

export function humanizeFlowToken(raw: string | null | undefined): string {
  if (!raw) return "—"
  const trimmed = raw.trim()
  if (!trimmed) return "—"
  const upper = trimmed.toUpperCase()
  if (TOKEN_OVERRIDES[upper]) return TOKEN_OVERRIDES[upper]
  if (upper === "BREADTH:PCT_ADVANCING") return "Breadth % Advancing"
  if (upper === "BREADTH:EW_CW_SPREAD") return "Equal-Weight vs Cap-Weight Spread"
  if (/^cot_/i.test(trimmed)) {
    const rest = trimmed.replace(/^cot_/i, "")
    const words = rest
      .split(/[_\-:]+/)
      .filter(Boolean)
      .map(titleCaseWord)
    return `COT ${words.join(" ")}`
  }
  if (/^[A-Za-z0-9]+([_:][A-Za-z0-9]+)+$/.test(trimmed)) {
    return trimmed
      .split(/[_:]+/)
      .filter(Boolean)
      .map(titleCaseWord)
      .join(" ")
  }
  if (/^[A-Z]{2,}$/.test(trimmed) && !UPPER_ACRONYMS.has(trimmed)) {
    return titleCaseWord(trimmed)
  }
  return trimmed
}

export function humanizeUnit(unit: string | null | undefined): string {
  if (!unit) return ""
  const trimmed = unit.trim()
  if (!trimmed) return ""
  const lower = trimmed.toLowerCase()
  if (UNIT_OVERRIDES[lower]) return UNIT_OVERRIDES[lower]
  return trimmed.replace(/_/g, " ")
}

export function humanizeDomainBadge(domain: string): string {
  const upper = domain.trim().toUpperCase()
  return TOKEN_OVERRIDES[upper] ?? humanizeFlowToken(domain)
}

export function formatEtfEntityLabel(key: string): string {
  const trimmed = key.trim()
  if (!trimmed) return key
  const lower = trimmed.toLowerCase()
  if (ETF_ENTITY_LABELS[lower]) return ETF_ENTITY_LABELS[lower]
  if (/^[A-Z0-9]{2,6}$/.test(trimmed)) return trimmed
  if (lower.startsWith("tic_")) {
    return `TIC ${trimmed
      .slice(4)
      .split("_")
      .filter(Boolean)
      .map(titleCaseWord)
      .join(" ")}`
  }
  if (lower.startsWith("farside_cum_")) {
    const coin = trimmed.slice(12).toUpperCase()
    return `${coin} ETF Cumulative (Farside)`
  }
  if (lower.startsWith("farside_")) {
    const coin = trimmed.slice(8).toUpperCase()
    return `${coin} ETF Flows (Farside)`
  }
  return humanizeFlowToken(trimmed)
}

export function formatCryptoVenueLabel(venue: string | null | undefined): string {
  if (!venue) return "Composite"
  const clean = venue.trim()
  const key = clean.toUpperCase().replace(/[\s_-]+/g, "")
  return VENUE_LABELS[key] ?? humanizeFlowToken(clean)
}

export function formatShortChartDate(raw: string, includeHour = false): string {
  const s = raw.trim()
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2})(?::(\d{2}))?)?/.exec(s)
  if (!m) return s
  const monthIdx = Number(m[2]) - 1
  const day = Number(m[3])
  const mon = MONTHS[monthIdx]
  if (!mon || !Number.isFinite(day)) return s.slice(0, 10)
  const base = `${mon} ${day}`
  if (includeHour && m[4]) {
    const hr = Number(m[4])
    if (Number.isFinite(hr) && hr > 0) return `${base} ${m[4]}h`
  }
  return base
}

export function padAxisMax(dataMax: number): number {
  if (!Number.isFinite(dataMax) || dataMax <= 0) return 0
  const padded = dataMax * 1.12
  if (padded < 10) return Number(padded.toFixed(2))
  return Math.ceil(padded)
}

export const GLOBAL_ETF_FRIENDLY_NAMES: Readonly<Record<string, string>> = {
  EEM: "iShares MSCI Emerging Markets ETF",
  EWA: "iShares MSCI Australia ETF",
  EWC: "iShares MSCI Canada ETF",
  EWG: "iShares MSCI Germany ETF",
  EWJ: "iShares MSCI Japan ETF",
  EWU: "iShares MSCI United Kingdom ETF",
  EZU: "iShares MSCI Eurozone ETF",
  FXA: "Invesco CurrencyShares Australian Dollar Trust",
  FXB: "Invesco CurrencyShares British Pound Sterling Trust",
  FXE: "Invesco CurrencyShares Euro Trust",
  FXI: "iShares China Large-Cap ETF",
  FXY: "Invesco CurrencyShares Japanese Yen Trust",
  KWEB: "KraneShares CSI China Internet ETF",
  MCHI: "iShares MSCI China ETF"
}

export function resolveFriendlyEtfName(
  symbol: string | null | undefined,
  apiName?: string | null
): string {
  const cleanSym = (symbol ?? "").trim().toUpperCase()
  const cleanApi = (apiName ?? "").trim()
  if (cleanApi && cleanApi.toUpperCase() !== cleanSym) return cleanApi
  return GLOBAL_ETF_FRIENDLY_NAMES[cleanSym] ?? cleanApi
}

export function padAxisMin(dataMin: number): number {
  if (!Number.isFinite(dataMin) || dataMin >= 0) return 0
  const padded = dataMin * 1.12
  if (Math.abs(padded) < 10) return Number(padded.toFixed(2))
  return Math.floor(padded)
}
