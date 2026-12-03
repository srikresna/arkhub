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
  "FRED:T10YIE",
  "FRED:T5YIFR",
  "NYFED:GSCPI",
  "FRED:DTWEXBGS",
  "FISCAL:TGA_DAILY",
  "FISCAL:DEBT_TOTAL"
])

const HIGHER_IS_BULLISH_SERIES = new Set<string>([
  "FRED:CFNAIMA3",
  "FRED:GDPNOW",
  "FRED:WALCL",
  "FRED:WRESBAL",
  "FRED:RRPONTSYD",
  "FRED:T10Y3M",
  "FRED:T10Y2Y",
  "PHILLY:ADS"
])

export function getSeriesPolarity(seriesId: string | undefined): SeriesPolarity {
  if (!seriesId) return "higher_is_bullish"
  if (HIGHER_IS_STRESS_SERIES.has(seriesId)) return "higher_is_stress"
  if (HIGHER_IS_BULLISH_SERIES.has(seriesId)) return "higher_is_bullish"
  if (seriesId.startsWith("PRICE:")) return "higher_is_bullish"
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
