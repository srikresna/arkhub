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
  "CBOE:PC_INDEX",
  "CBOE:PC_VIX",
  "FRED:SWPT",
  "ONS:UK_CPI_SERVICES_YOY",
  "GLOBAL:UK_BEI_10Y"
])

const HIGHER_IS_BULLISH_SERIES = new Set<string>([
  "FRED:CFNAIMA3",
  "FRED:GDPNOW",
  "FRED:WALCL",
  "FRED:WRESBAL",
  "FRED:RRPONTSYD",
  "FRED:T10Y3M",
  "FRED:T10Y2Y",
  "FRED:JTSQUR",
  "FRED:JTSHIR",
  "PHILLY:ADS",
  "ECB:EXCESS_LIQ",
  "FISCAL:AUCTION_10Y_INDIRECT_PCT",
  "FISCAL:AUCTION_30Y_INDIRECT_PCT",
  "FISCAL:AUCTION_10Y_DIRECT_PCT",
  "FISCAL:AUCTION_30Y_DIRECT_PCT"
])

export function getSeriesPolarity(seriesId: string | undefined): SeriesPolarity {
  if (!seriesId) return "higher_is_bullish"
  if (HIGHER_IS_STRESS_SERIES.has(seriesId)) return "higher_is_stress"
  if (HIGHER_IS_BULLISH_SERIES.has(seriesId)) return "higher_is_bullish"
  if (seriesId.startsWith("PRICE:")) return "higher_is_bullish"
  if (seriesId.startsWith("OFR:MMF_")) return "higher_is_bullish"
  if (/^FISCAL:AUCTION_.*_(?:INDIRECT|DIRECT)_PCT$/i.test(seriesId)) return "higher_is_bullish"
  if (
    seriesId.startsWith("OFR:FSI_") ||
    /^OFR:REPO_.*_RATE$/i.test(seriesId) ||
    /^FISCAL:AUCTION_.*_DEALER_PCT$/i.test(seriesId) ||
    seriesId.startsWith("ECB:YC_") ||
    seriesId.startsWith("ECB:HICP_") ||
    seriesId.startsWith("GLOBAL:YIELD_") ||
    seriesId.startsWith("GLOBAL:POLICY_") ||
    seriesId.startsWith("GLOBAL:BIS_DSR_") ||
    seriesId.startsWith("GLOBAL:BIS_CREDIT_GAP_") ||
    seriesId.startsWith("GLOBAL:OIS_") ||
    seriesId.startsWith("GLOBAL:JSDA_TRR_") ||
    seriesId.startsWith("EODHD:GBOND_") ||
    seriesId.startsWith("PD:FAILS_") ||
    seriesId.startsWith("CME:IVATM_") ||
    seriesId.startsWith("EIA:") ||
    seriesId.startsWith("FINRA_MARGIN:") ||
    seriesId.startsWith("COMEX_DELIV:") ||
    /^DERIBIT:.*(?:_DVOL|_ATM_IV_[A-Z0-9]+|_PCR_OI)$/i.test(seriesId) ||
    /^STABLE:.*_PEG_DEV_BP$/i.test(seriesId) ||
    /^ONCHAIN:.*(?:_MVRV|_EX_NETFLOW_M|_EX_SUPPLY_B)/i.test(seriesId)
  ) {
    return "higher_is_stress"
  }
  if (
    /OAS|SPREAD|VIX|MOVE|ANFCI|NFCI|CMDI|EBP|ICSA|CCSA|CLAIM|UNRATE|SAHM|GPRD|DFII|DGS|SOFR|DFF|CPI|PCE|INFL|TGA|DEBT|STRESS/i.test(
      seriesId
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
