export type SeriesPolarity = "higher_is_stress" | "higher_is_bullish"

const HIGHER_IS_STRESS_SERIES = new Set<string>([
  "FRED:BAMLH0A0HYM2",
  "FRED:BAMLC0A0CM",
  "EODHD:CMDI",
  "FEDBOARD:EBP",
  "FRED:ANFCI",
  "FRED:NFCI",
  "FRED:STLFSI4",
  "FRED:VIXCLS",
  "FRED:VXVCLS",
  "FRED:VIX3M",
  "FRED:VXNCLS",
  "FRED:GVZCLS",
  "FRED:OVXCLS",
  "FRED:MORTGAGE30US",
  "FEDBOARD:FCIG_3YR",
  "FEDBOARD:FCIG_1YR",
  "PHILLY:ANXIOUS",
  "YAHOO:MOVE",
  "CBOE:SKEW",
  "CBOE:VVIX",
  "CBOE:COR1M",
  "CBOE:COR3M",
  "CBOE:RVX",
  "CBOE:VIX1D",
  "GEO:GPRD",
  "FRED:DFII10",
  "FRED:DFII5",
  "FRED:DGS2",
  "FRED:DGS5",
  "FRED:DGS10",
  "FRED:DGS30",
  "FRED:DFF",
  "FRED:ECBDFR",
  "FRED:RRPONTSYD",
  "FRED:SOFR",
  "FRED:IORB",
  "FRED:DCPF3M",
  "FRED:DBAA",
  "FRED:DAAA",
  "FRED:WLCFLPCL",
  "FRED:JTSLDR",
  "NYFED:ACMTP10",
  "NYFED:SOFR_P99",
  "NYFED:BGCR",
  "NYFED:TGCR",
  "NYFED:EFFR",
  "NYFED:OBFR",
  "NYFED:SRF_TOTAL",
  "FRED:ICSA",
  "FRED:CCSA",
  "FRED:UNRATE",
  "FRED:SAHMREALTIME",
  "FRED:RECPROUSM156N",
  "FRED:CPIAUCSL",
  "FRED:PCEPILFE",
  "NYFED:MCT",
  "FRED:DALLAS_TRIM_12M",
  "CLEVE:EXPINF_1Y",
  "CLEVE:EXPINF_10Y",
  "CLEVE:NOWCAST",
  "CLEVE:RECPROB",
  "CLEVE:RECPROB_F12",
  "CLEVE:REALRATE_1Y",
  "CLEVE:REALRATE_10Y",
  "CLEVE:IRP_10Y_MODEL",
  "OFR:MMF_REPO_YIELD",
  "STABLE:USDE_SHARE_PCT",
  "PD:UST_COUPONS_M",
  "PD:UST_TOTAL_M",
  "FRED:T5YIE",
  "FRED:T10YIE",
  "FRED:T5YIFR",
  "NYFED:GSCPI",
  "FRED:DTWEXBGS",
  "FISCAL:TGA_DAILY",
  "FISCAL:DEBT_TOTAL",
  "FISCAL:AUCTION_10Y_DEALER_PCT",
  "FISCAL:AUCTION_30Y_DEALER_PCT",
  "ECB:BTP_10Y",
  "ECB:BUND_10Y",
  "ECB:ESTR",
  "GLOBAL:REAL_10Y_UK",
  "GLOBAL:SONIA",
  "MOF_BOJ:BOJ_CALL_RATE",
  "MOF_BOJ:BOJ_DISCOUNT_RATE",
  "CBOE:VXD",
  "CBOE:DSPX",
  "CBOE:PC_TOTAL",
  "CBOE:PC_EQUITY",
  "CBOE:PC_INDEX",
  "CBOE:PC_SPX",
  "CBOE:PC_DJX",
  "CBOE:PC_VIX",
  "FRED:SWPT",
  "FRED:DRTSCILM",
  "FRED:U6RATE",
  "ONS:UK_CPI_SERVICES_YOY",
  "ONS:UK_PSNB_GBP_M",
  "GLOBAL:UK_BEI_10Y",
  "ONCHAIN:BTC_EX_SUPPLY_PCT",
  "ONCHAIN:BTC_PUELL",
  "DIY:HY_CCC_BB_SPREAD",
  "FRED:BAMLH0A3HYC",
  "FRED:BAMLH0A1HYBB",
  "ZILLOW:US_ZORI",
  "ZILLOW:US_ZORI_YOY_PCT",
  "ZILLOW:US_ZORI_3M_ANN_PCT",
  "CAL_JP:TOKYO_CORE_CPI_YOY",
  "DIY:CNY_FIX_SPOT_DIV_PIPS",
  "DIY:CNH_CNY_BASIS_PIPS",
  "CFETS:USDCNY_FIX",
  "RICHMOND:MFG_PRICES_PAID_NSA",
  "KCFED:MFG_PRICES_PAID",
  "FRED:CORESTICKM159SFRBATL",
  "FRED:MICH",
  "FRED:PPIFIS",
  "FRED:WPSFD49507",
  "FRED:PPCDFSA066MSFRBPHI",
  "NYFED:ESMS_PRICES_PAID",
  "MOF_BOJ:FX_INTERVENTION_JPY_100M",
  "DIY:FX_CARRY_CRASH_STRESS"
])

const HIGHER_IS_BULLISH_SERIES = new Set<string>([
  "FRED:CFNAIMA3",
  "FRED:GDPNOW",
  "FRED:WALCL",
  "FRED:WRESBAL",
  "FRED:T10Y3M",
  "FRED:T10Y2Y",
  "FRED:JTSQUR",
  "FRED:JTSHIR",
  "FRED:WEI",
  "FRED:STLENI",
  "FRED:BACTSAMFRBDAL",
  "RICHMOND:MFG_COMPOSITE",
  "RICHMOND:MFG_NEW_ORDERS",
  "RICHMOND:MFG_SHIPMENTS",
  "RICHMOND:MFG_EMPLOYMENT",
  "KCFED:MFG_COMPOSITE",
  "KCFED:MFG_NEW_ORDERS",
  "DIY:REGIONAL_FED_MFG_5",
  "DIY:CN_CREDIT_IMPULSE_GDP_PCT",
  "DIY:OECD_CLI_DIFFUSION_PCT",
  "CAL_CN:TSF",
  "CAL_CN:NEW_YUAN_LOANS",
  "PHILLY:ADS",
  "ECB:EXCESS_LIQ",
  "FISCAL:AUCTION_10Y_INDIRECT_PCT",
  "FISCAL:AUCTION_30Y_INDIRECT_PCT",
  "FISCAL:AUCTION_10Y_DIRECT_PCT",
  "FISCAL:AUCTION_30Y_DIRECT_PCT",
  "RBA:ICP_BASE_USD",
  "RBA:ICP_BULK_USD",
  "RBA:ICP_RURAL_USD",
  "RBA:ICP_TOTAL_USD",
  "RBA:TWI",
  "RBA:ES_BALANCES",
  "RBA:BALANCE_SHEET_TOTAL",
  "BOC:BOS_INDICATOR",
  "BOC:BCPI_TOTAL",
  "BOC:BCPI_EX_ENERGY",
  "BOC:BCPI_ENERGY",
  "BOC:BALANCE_SHEET_TOTAL",
  "RBNZ:COMMODITY_TOT_IDX",
  "RBNZ:BALANCE_SHEET_TOTAL",
  "RBNZ:FX_RESERVES_NZD",
  "SNB:BALANCE_SHEET_TOTAL",
  "SNB:FX_RESERVES_CHF",
  "SNB:SIGHT_DEPOSITS_TOTAL",
  "DIY:CME_BTC_BASIS_VS_SOFR_PCT",
  "BREADTH:EW_CW_SPREAD",
  "BREADTH:PCT_ADVANCING",
  "EIA:REFINERY_UTIL_PCT",
  "EIA:GASOLINE_SUPPLIED_KBD",
  "EIA:DISTILLATE_SUPPLIED_KBD",
  "EIA:CRUDE_EXPORTS_KBD",
  "EIA:STEO_WORLD_CONS_MMBD",
  "EIA:CRUDE_SPR",
  "EIA:CRUDE_SPR_WOW",
  "EIA:WCSSTUS1",
  "MOF_BOJ:TANKAN_LARGE_MFG_DI",
  "XCCY:EURUSD_3M",
  "XCCY:GBPUSD_3M",
  "XCCY:USDJPY_3M",
  "XCCY:AUDUSD_3M",
  "XCCY:USDCAD_3M",
  "XCCY:USDCHF_3M",
  "XCCY:NZDUSD_3M"
])

const EIA_BULLISH_RE =
  /^EIA:.*(?:SUPPLIED|DEMAND|REFINERY_UTIL|EXPORTS|CONS|SPR|WCSSTUS1|WPULEUS3|WGFUPUS2|WDIUPUS2|WCREXUS2)/i

const COMEX_DELIVERY_BULLISH_RE =
  /^(?:COMMOD_ALT:COMEX_|COMEX:.*(?:_DELIV|_MTD|_DAILY|_REG_PCT)$)/i

const COMEX_INVENTORY_STRESS_RE =
  /^COMEX:.*(?:_REG|_ELIG|_TOTAL|_STOCKS|_INV(?:ENTORY)?)$/i

const PCT_UNIT_RE = /^(?:%|pct|percent)$/i

export function normalizeSeriesDisplayValue(
  seriesId: string | undefined,
  value: number,
  unit?: string
): number {
  if (!Number.isFinite(value)) return value
  const id = (seriesId ?? "").trim().toUpperCase()
  const u = (unit ?? "").trim()
  if (id === "BREADTH:EW_CW_SPREAD" && PCT_UNIT_RE.test(u)) {
    return value / 100
  }
  return value
}

export function stripNegativeZero(val: number, digits = 2): number {
  if (!Number.isFinite(val)) return val
  const threshold = 0.5 * Math.pow(10, -Math.max(0, digits))
  if (Math.abs(val) < threshold || Object.is(val, -0)) return 0
  return val
}

export function formatSignedZeroSafe(
  val: number | null | undefined,
  digits = 2,
  suffix = ""
): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "-"
  const clean = stripNegativeZero(val, digits)
  const prefix = clean > 0 ? "+" : ""
  return `${prefix}${clean.toFixed(digits)}${suffix}`
}

export function getSeriesPolarity(seriesId: string | undefined): SeriesPolarity {
  if (!seriesId) return "higher_is_bullish"
  const id = seriesId.trim().toUpperCase()
  if (!id) return "higher_is_bullish"
  if (HIGHER_IS_STRESS_SERIES.has(id)) return "higher_is_stress"
  if (HIGHER_IS_BULLISH_SERIES.has(id)) return "higher_is_bullish"
  if (
    id.startsWith("PRICE:") ||
    id.startsWith("BREADTH:") ||
    id.startsWith("OFR:MMF_") ||
    id.startsWith("ICI:FLOW_") ||
    id.startsWith("CAL_CN:NBS_") ||
    id.startsWith("CAL_CN:CAIXIN_") ||
    id.startsWith("ESI:") ||
    id.startsWith("XCCY:") ||
    COMEX_DELIVERY_BULLISH_RE.test(id) ||
    EIA_BULLISH_RE.test(id) ||
    /^FISCAL:AUCTION_.*_(?:INDIRECT|DIRECT)_PCT$/i.test(id)
  ) {
    return "higher_is_bullish"
  }
  if (
    id.startsWith("OFR:FSI_") ||
    id.startsWith("NYFED:HHDC_DQ90_FLOW_") ||
    id.startsWith("NYFED:ACMTP") ||
    id.startsWith("FEDBOARD:FCIG_") ||
    /^OFR:REPO_.*_RATE$/i.test(id) ||
    /^FISCAL:AUCTION_.*_DEALER_PCT$/i.test(id) ||
    id.startsWith("ECB:YC_") ||
    id.startsWith("ECB:HICP_") ||
    id.startsWith("ECB:EWT_") ||
    id.startsWith("ZILLOW:") ||
    id.startsWith("RBA:") ||
    id.startsWith("BOC:") ||
    id.startsWith("SNB:") ||
    id.startsWith("RBNZ:") ||
    id.startsWith("GLOBAL:YIELD_") ||
    id.startsWith("GLOBAL:POLICY_") ||
    id.startsWith("GLOBAL:BIS_DSR_") ||
    id.startsWith("GLOBAL:BIS_CREDIT_GAP_") ||
    id.startsWith("GLOBAL:OIS_") ||
    id.startsWith("GLOBAL:JSDA_TRR_") ||
    id.startsWith("EODHD:GBOND_") ||
    id.startsWith("EODHD:SOV_CDS_") ||
    id.startsWith("EODHD:SOV_RISK_PREM_") ||
    id.startsWith("PD:FAILS_") ||
    id.startsWith("CME:IVATM_") ||
    id.startsWith("EIA:") ||
    id.startsWith("EQUITY_ALT:FINRA_MARGIN_") ||
    COMEX_INVENTORY_STRESS_RE.test(id) ||
    id.startsWith("DIY:BUYBACK_BLACKOUT_") ||
    /^DIY:.*_IMPLIED_LEASE_PCT$/i.test(id) ||
    /^DERIBIT:.*(?:_DVOL|_ATM_IV_[A-Z0-9]+|_PCR_OI)$/i.test(id) ||
    /^STABLE:.*_PEG_DEV_BP$/i.test(id) ||
    /^ONCHAIN:.*(?:_MVRV|_EX_NETFLOW_M|_EX_SUPPLY_B|_EX_SUPPLY_PCT|_PUELL)/i.test(id)
  ) {
    return "higher_is_stress"
  }
  if (
    /OAS|SPREAD|VIX|MOVE|ANFCI|NFCI|CMDI|EBP|ICSA|CCSA|CLAIM|UNRATE|SAHM|GPRD|DFII|DGS|SOFR|DFF|CPI|PCE|INFL|TGA|DEBT|STRESS/i.test(
      id
    )
  ) {
    return "higher_is_stress"
  }
  return "higher_is_bullish"
}

export function isDeltaFavorable(
  seriesId: string | undefined,
  delta: number,
  inverseOverride?: boolean
): boolean {
  const polarity =
    inverseOverride !== undefined
      ? inverseOverride
        ? "higher_is_stress"
        : "higher_is_bullish"
      : getSeriesPolarity(seriesId)
  return polarity === "higher_is_stress" ? delta <= 0 : delta >= 0
}

export function getDeltaToneColor(
  seriesId: string | undefined,
  delta: number,
  inverseOverride?: boolean
): string {
  if (delta === 0) return "var(--ink-secondary)"
  return isDeltaFavorable(seriesId, delta, inverseOverride)
    ? "var(--semantic-profit)"
    : "var(--semantic-loss)"
}
