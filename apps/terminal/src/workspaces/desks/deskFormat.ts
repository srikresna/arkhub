const EXACT_TOKEN_MAP: Readonly<Record<string, string>> = {
  forward_to_forward_imm_cip: "IMM Forward CIP",
  imm_forward_cip: "IMM Forward CIP",
  cme_ois_strip: "CME OIS Strip",
  jsda_trr_gc_repo: "JSDA GC Repo",
  snb_saron_curve: "SNB SARON Curve",
  rba_aonia_bab_curve: "RBA AONIA/BAB",
  rbnz_bkbm_swap_curve: "RBNZ BKBM/Swap",
  boe_sonia_ois: "BoE SONIA OIS",
  policy_2y_interp: "Policy–2Y Interp",
  ois_exact: "OIS Exact",
  secured_repo_curve: "Secured Repo Curve",
  sovereign_proxy: "Sovereign Proxy",
  sovereign_2y_proxy: "Sovereign 2Y Proxy",
  fed_policy: "Fed Policy",
  gdp_growth: "GDP Growth",
  payrolls_labor: "Payrolls & Labor",
  cpi_inflation: "CPI Inflation",
  pce_inflation: "PCE Inflation",
  core_inflation: "Core Inflation",
  inflation: "Inflation",
  recession: "Recession",
  tariff: "Tariffs",
  tariffs: "Tariffs",
  tariffs_trade: "Tariffs & Trade",
  trade_policy: "Trade Policy",
  geopolitics: "Geopolitics",
  fiscal_debt: "Fiscal & Debt",
  us_elections: "US Elections",
  oil_energy: "Oil & Energy",
  crypto_btc: "Bitcoin",
  ws_tc: "BIS Credit-to-GDP",
  silver_cheap_extreme: "Silver Cheap Extreme",
  silver_rich_extreme: "Silver Rich Extreme",
  gold_cheap_extreme: "Gold Cheap Extreme",
  gold_rich_extreme: "Gold Rich Extreme",
  loosening_contango: "Loosening Contango",
  tightening_contango: "Tightening Contango",
  loosening_backwardation: "Loosening Backwardation",
  tightening_backwardation: "Tightening Backwardation",
  steep_contango: "Steep Contango",
  mild_contango: "Mild Contango",
  steep_backwardation: "Steep Backwardation",
  mild_backwardation: "Mild Backwardation",
  short_tons: "short tons",
  troy_oz: "troy oz",
  metric_tons: "metric tons",
  long_tons: "long tons",
  usd_scarce: "USD Scarce",
  usd_tight: "USD Tight",
  usd_abundant: "USD Abundant",
  normal: "Normal",
  balanced: "Balanced",
  neutral: "Neutral",
  contango: "Contango",
  backwardation: "Backwardation",
  call_skew: "Call Skew",
  put_skew: "Put Skew",
  cme_rich: "CME Rich",
  cme_cheap: "CME Cheap",
  high_blackout: "High Blackout",
  low_blackout: "Low Blackout",
  open_window: "Open Window",
  blackout_active: "Blackout Active",
  tight_physical: "Tight Physical",
  ample_physical: "Ample Physical",
  elevated_lease: "Elevated Lease",
  normal_lease: "Normal Lease",
  negative_lease: "Negative Lease",
  ok: "OK",
  degraded: "Degraded",
  stale: "Stale",
  strip: "Strip"
}

const VENUE_MAP: Readonly<Record<string, string>> = {
  binperp: "Binance Perp",
  binanceperp: "Binance Perp",
  binance_perp: "Binance Perp",
  bybitperp: "Bybit Perp",
  bybit_perp: "Bybit Perp",
  hlperp: "Hyperliquid",
  hl_perp: "Hyperliquid",
  hyperliquid: "Hyperliquid",
  hyperliquidperp: "Hyperliquid",
  okxperp: "OKX Perp",
  okx_perp: "OKX Perp",
  deribitperp: "Deribit Perp",
  deribit_perp: "Deribit Perp",
  dydxperp: "dYdX Perp",
  dydx_perp: "dYdX Perp",
  bitgetperp: "Bitget Perp",
  bitget_perp: "Bitget Perp",
  coinbaseperp: "Coinbase Perp",
  krakenperp: "Kraken Perp",
  composite: "Composite",
  kalshi: "Kalshi",
  polymarket: "Polymarket",
  pm: "PM"
}

const UPPER_ACRONYMS = new Set([
  "OIS",
  "CIP",
  "IMM",
  "CME",
  "JSDA",
  "GC",
  "SONIA",
  "GDP",
  "CPI",
  "PCE",
  "US",
  "UK",
  "EU",
  "JP",
  "CN",
  "FX",
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "BTC",
  "ETH",
  "SOFR",
  "GSR",
  "MTD",
  "EIA",
  "BIS",
  "REER",
  "OECD",
  "CLI",
  "DIX",
  "SPX",
  "VIX",
  "CBOE",
  "FINRA",
  "TSMC",
  "CAPE",
  "ECY",
  "API",
  "PM",
  "AI",
  "L2",
  "TVL",
  "APR",
  "OK",
  "2Y",
  "10Y",
  "30Y",
  "3M",
  "1Y"
])

export function humanizeDeskToken(raw: string | null | undefined, fallback = "—"): string {
  if (!raw || !raw.trim()) return fallback
  const trimmed = raw.trim()
  const key = trimmed.toLowerCase().replace(/[\s-]+/g, "_")
  const exact = EXACT_TOKEN_MAP[key]
  if (exact) return exact
  const split = trimmed
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  if (!split) return fallback
  return split
    .split(" ")
    .map((word) => {
      const upper = word.toUpperCase()
      if (UPPER_ACRONYMS.has(upper)) return upper
      if (upper === "BOE") return "BoE"
      if (upper === "BOJ") return "BoJ"
      if (upper === "MOF") return "MoF"
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(" ")
}

export function resolveXccyRateQualityLabel(
  quality: string | null | undefined,
  pair?: string | null | undefined,
  rateSource?: string | null | undefined,
  fallback = "IMM CIP"
): string {
  const q = (quality ?? "").trim().toLowerCase()
  const p = (pair ?? "").trim().toUpperCase()
  const src = (rateSource ?? "").trim().toLowerCase()
  if (q === "ois_exact") return "OIS Exact"
  if (q === "secured_repo_curve") {
    if (p === "USDCHF" || p.includes("CHF") || src.includes("snb") || src.includes("saron")) {
      return "SNB SARON Curve"
    }
    if (p === "USDJPY" || p.includes("JPY") || src.includes("jsda") || src.includes("jpy")) {
      return "JSDA GC Repo"
    }
    return "Secured Repo Curve"
  }
  if (q === "money_market_curve") {
    if (p.includes("NZD") || src.includes("rbnz") || src.includes("bkbm")) return "BKBM / Swap Curve"
    if (p.includes("AUD") || src.includes("rba") || src.includes("aonia") || src.includes("bab")) {
      return "OIS / BAB Curve"
    }
    return "Money Market Curve"
  }
  if (q === "sovereign_proxy") return "Sovereign Proxy"
  return rateSource ? humanizeDeskToken(rateSource, fallback) : fallback
}

export function formatVenueName(raw: string | null | undefined, fallback = "Composite"): string {
  if (!raw || !raw.trim()) return fallback
  const compact = raw.trim().toLowerCase().replace(/[\s-]+/g, "")
  if (VENUE_MAP[compact]) return VENUE_MAP[compact]
  const snake = raw.trim().toLowerCase().replace(/[\s-]+/g, "_")
  if (VENUE_MAP[snake]) return VENUE_MAP[snake]
  return humanizeDeskToken(raw, fallback)
}

export function formatHashRateTh(thPerSec: number | null | undefined): string | null {
  if (typeof thPerSec !== "number" || !Number.isFinite(thPerSec)) return null
  const abs = Math.abs(thPerSec)
  if (abs >= 1_000_000) return `HR ${(thPerSec / 1_000_000).toFixed(1)} EH/s`
  if (abs >= 1_000) return `HR ${(thPerSec / 1_000).toFixed(1)} PH/s`
  return `HR ${Math.round(thPerSec).toLocaleString("en-US")} TH/s`
}

export function joinDeskSub(...parts: readonly (string | null | undefined)[]): string {
  const clean = parts
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter((p) => p.length > 0 && p !== "—")
  return clean.length > 0 ? clean.join(" · ") : "—"
}

type Rec = Record<string, unknown>

function isRec(v: unknown): v is Rec {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v)
}

export function sanitizeGlobalFxBundles(
  deepBundles: Record<string, unknown> | null | undefined
): Record<string, unknown> | null | undefined {
  if (!deepBundles || !isRec(deepBundles.i095_global_fx_flows)) return deepBundles
  const fxBundle = deepBundles.i095_global_fx_flows
  const xccy = fxBundle.fx_xccy_term_structure
  if (!isRec(xccy)) return deepBundles
  const rawPairs = Array.isArray(xccy.pairs) ? xccy.pairs : null
  const nextPairs = rawPairs
    ? rawPairs.map((item) => {
        if (!isRec(item)) return item
        return {
          ...item,
          rate_source:
            typeof item.rate_source === "string"
              ? humanizeDeskToken(item.rate_source, item.rate_source)
              : item.rate_source,
          state:
            typeof item.state === "string"
              ? humanizeDeskToken(item.state, item.state)
              : item.state,
          status:
            typeof item.status === "string"
              ? humanizeDeskToken(item.status, item.status)
              : item.status
        }
      })
    : xccy.pairs
  return {
    ...deepBundles,
    i095_global_fx_flows: {
      ...fxBundle,
      fx_xccy_term_structure: {
        ...xccy,
        method:
          typeof xccy.method === "string"
            ? humanizeDeskToken(xccy.method, xccy.method)
            : xccy.method,
        pairs: nextPairs
      }
    }
  }
}

export function sanitizeCommoditiesBundles(
  deepBundles: Record<string, unknown> | null | undefined
): Record<string, unknown> | null | undefined {
  if (!deepBundles || !isRec(deepBundles.i095_metals_energy)) return deepBundles
  const me = deepBundles.i095_metals_energy
  const nextComex = Array.isArray(me.comex_stocks)
    ? me.comex_stocks.map((item) =>
        isRec(item)
          ? {
              ...item,
              unit:
                typeof item.unit === "string"
                  ? humanizeDeskToken(item.unit, item.unit)
                  : item.unit
            }
          : item
      )
    : me.comex_stocks
  const nextBasis = Array.isArray(me.basis_momentum)
    ? me.basis_momentum.map((item) =>
        isRec(item)
          ? {
              ...item,
              regime:
                typeof item.regime === "string"
                  ? humanizeDeskToken(item.regime, item.regime)
                  : item.regime,
              status:
                typeof item.status === "string"
                  ? humanizeDeskToken(item.status, item.status)
                  : item.status
            }
          : item
      )
    : me.basis_momentum
  const nextRnsk = Array.isArray(me.options_rnsk)
    ? me.options_rnsk.map((item) =>
        isRec(item)
          ? {
              ...item,
              curve_regime:
                typeof item.curve_regime === "string"
                  ? humanizeDeskToken(item.curve_regime, item.curve_regime)
                  : item.curve_regime,
              status:
                typeof item.status === "string"
                  ? humanizeDeskToken(item.status, item.status)
                  : item.status
            }
          : item
      )
    : me.options_rnsk
  return {
    ...deepBundles,
    i095_metals_energy: {
      ...me,
      comex_stocks: nextComex,
      basis_momentum: nextBasis,
      options_rnsk: nextRnsk
    }
  }
}
