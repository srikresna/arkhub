import type { PillarId } from "@phark/shared"
import type { PageId } from "@/lib/navigation"

export interface DalioQuadrantSpec {
  readonly id: "stagflation" | "reflation" | "deflation" | "goldilocks"
  readonly matchKeys: readonly string[]
  readonly titleId: string
  readonly titleEn: string
  readonly axesId: string
  readonly axesEn: string
  readonly tailwindsId: string
  readonly tailwindsEn: string
  readonly headwindsId: string
  readonly headwindsEn: string
}

export const DALIO_QUADRANTS: readonly DalioQuadrantSpec[] = [
  {
    id: "stagflation",
    matchKeys: ["stagflation"],
    titleId: "Stagflasi",
    titleEn: "Stagflation",
    axesId: "Pertumbuhan ↓ · Inflasi ↑",
    axesEn: "Growth ↓ · Inflation ↑",
    tailwindsId: "XAUUSD, CL1/BZ1, Kas/T-Bills",
    tailwindsEn: "XAUUSD, CL1/BZ1, Cash/T-Bills",
    headwindsId: "NQ1/ES1, Obligasi Panjang, Kripto",
    headwindsEn: "NQ1/ES1, Long Bonds, Crypto"
  },
  {
    id: "reflation",
    matchKeys: ["reflation"],
    titleId: "Reflasi",
    titleEn: "Reflation",
    axesId: "Pertumbuhan ↑ · Inflasi ↑",
    axesEn: "Growth ↑ · Inflation ↑",
    tailwindsId: "CL1/BZ1, HG1, XAUUSD, YM1",
    tailwindsEn: "CL1/BZ1, HG1, XAUUSD, YM1",
    headwindsId: "Obligasi Nominal Durasi Panjang",
    headwindsEn: "Nominal Long Bonds"
  },
  {
    id: "deflation",
    matchKeys: ["deflation"],
    titleId: "Deflasi",
    titleEn: "Deflation",
    axesId: "Pertumbuhan ↓ · Inflasi ↓",
    axesEn: "Growth ↓ · Inflation ↓",
    tailwindsId: "US Treasury, DXY, XAUUSD (real yield turun)",
    tailwindsEn: "US Treasuries, DXY, XAUUSD (falling real yield)",
    headwindsId: "Energi, Tembaga, Saham Siklikal",
    headwindsEn: "Energy, Copper, Cyclicals"
  },
  {
    id: "goldilocks",
    matchKeys: ["goldilocks", "disinflationary"],
    titleId: "Goldilocks (Disinflasi)",
    titleEn: "Goldilocks",
    axesId: "Pertumbuhan ↑ · Inflasi ↓",
    axesEn: "Growth ↑ · Inflation ↓",
    tailwindsId: "NQ1/ES1, BTCUSD/ETHUSD, Kredit",
    tailwindsEn: "NQ1/ES1, BTCUSD/ETHUSD, Credit",
    headwindsId: "Safe-Haven USD, VIX",
    headwindsEn: "Safe-Haven USD, VIX"
  }
]

export const PILLAR_LABELS: Readonly<
  Record<PillarId, { readonly id: string; readonly en: string; readonly glossary: string }>
> = {
  A: { id: "Pilar A · Policy & Kurva", en: "Pillar A · Policy & Curve", glossary: "pillar_a" },
  B: { id: "Pilar B · Real Yield & Term", en: "Pillar B · Real Yield & Term", glossary: "pillar_b" },
  C: { id: "Pilar C · Inflasi vs 2%", en: "Pillar C · Inflation vs 2%", glossary: "pillar_c" },
  D: { id: "Pilar D · Pertumbuhan & Kerja", en: "Pillar D · Growth & Labor", glossary: "pillar_d" },
  E: { id: "Pilar E · Likuiditas & Reserves", en: "Pillar E · Liquidity & Reserves", glossary: "pillar_e" },
  F: { id: "Pilar F · Kredit & Volatilitas", en: "Pillar F · Credit & Volatility", glossary: "pillar_f" }
}

export interface HeroPageSpec {
  readonly primaryId: string
  readonly verdictId: string
  readonly titleId: string
  readonly titleEn: string
  readonly unit: string
  readonly freq: string
  readonly overlays: readonly { readonly id: string; readonly label: string; readonly unit: string }[]
  readonly referenceZero?: boolean
}

export const MACRO_PAGE_SPECS: Readonly<Partial<Record<PageId, HeroPageSpec>>> = {
  macro_rates: {
    primaryId: "FRED:DGS2",
    verdictId: "FRED:DGS2",
    titleId: "Yield US 2Y Treasury (Jangkar Suku Bunga Kebijakan)",
    titleEn: "US 2Y Treasury Yield (Policy Rate Anchor)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:DFF", label: "Fed Funds (EFFR %)", unit: "%" },
      { id: "FRED:ECBDFR", label: "ECB Deposit Rate (%)", unit: "%" },
      { id: "FRED:DGS10", label: "US 10Y Treasury (%)", unit: "%" },
      { id: "FRED:DTWEXBGS", label: "Broad USD Index", unit: "" }
    ]
  },
  macro_curve: {
    primaryId: "FRED:DFII10",
    verdictId: "FRED:DFII10",
    titleId: "10Y TIPS Real Yield (Biaya Modal Riil)",
    titleEn: "10Y TIPS Real Yield (Real Cost of Capital)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:DGS10", label: "10Y Nominal Yield (%)", unit: "%" },
      { id: "FRED:T10YIE", label: "10Y Breakeven Inflation (%)", unit: "%" },
      { id: "FRED:T10Y3M", label: "10Y−3M Curve Spread (%)", unit: "%" },
      { id: "NYFED:ACMTP10", label: "ACM 10Y Term Premium (%)", unit: "%" }
    ],
    referenceZero: true
  },
  macro_inflation: {
    primaryId: "FRED:T10YIE",
    verdictId: "FRED:T10YIE",
    titleId: "Ekspektasi Inflasi Pasar 10Y Breakeven (%)",
    titleEn: "Market 10Y Breakeven Inflation Expectations (%)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:T5YIFR", label: "5Y5Y Forward Inflation (%)", unit: "%" },
      { id: "FRED:PCEPILFE", label: "Core PCE (YoY %)", unit: "%" },
      { id: "NYFED:GSCPI", label: "NY Fed Supply Chain (GSCPI)", unit: "σ" },
      { id: "PRICE:CL1", label: "WTI Crude Oil (CL1)", unit: "$" }
    ]
  },
  macro_growth: {
    primaryId: "FRED:ICSA",
    verdictId: "FRED:ICSA",
    titleId: "Klaim Pengangguran Awal Mingguan AS (ICSA)",
    titleEn: "US Weekly Initial Jobless Claims (ICSA)",
    unit: "",
    freq: "W",
    overlays: [
      { id: "FRED:CCSA", label: "Continued Claims (CCSA)", unit: "" },
      { id: "FRED:CFNAIMA3", label: "Chicago Fed CFNAI-MA3", unit: "" },
      { id: "FRED:UNRATE", label: "US Unemployment Rate (%)", unit: "%" },
      { id: "FRED:SAHMREALTIME", label: "Sahm Rule Indicator (pp)", unit: "pp" }
    ]
  },
  liq_global: {
    primaryId: "FRED:WALCL",
    verdictId: "NET_LIQUIDITY",
    titleId: "Neraca Total The Fed (WALCL · $M)",
    titleEn: "Federal Reserve Total Assets (WALCL · $M)",
    unit: "$M",
    freq: "W",
    overlays: [
      { id: "FRED:WRESBAL", label: "Bank Reserves ($M)", unit: "$M" },
      { id: "FISCAL:TGA_DAILY", label: "Treasury General Account ($M)", unit: "$M" },
      { id: "FRED:RRPONTSYD", label: "Overnight Reverse Repo ($B)", unit: "$B" },
      { id: "PRICE:BTCUSD", label: "BTCUSD EOD Price", unit: "$" }
    ]
  },
  liq_plumbing: {
    primaryId: "FRED:ANFCI",
    verdictId: "FRED:ANFCI",
    titleId: "Chicago Fed Adjusted National Financial Conditions (ANFCI)",
    titleEn: "Chicago Fed Adjusted National Financial Conditions (ANFCI)",
    unit: "",
    freq: "W",
    overlays: [
      { id: "FRED:SOFR", label: "SOFR Rate (%)", unit: "%" },
      { id: "FRED:IORB", label: "IORB Rate (%)", unit: "%" },
      { id: "NYFED:SOFR_P99", label: "SOFR 99th Percentile (%)", unit: "%" },
      { id: "NYFED:SRF_TOTAL", label: "Standing Repo Facility ($)", unit: "$" }
    ],
    referenceZero: true
  },
  liq_fiscal: {
    primaryId: "FISCAL:DEBT_TOTAL",
    verdictId: "FISCAL:DEBT_TOTAL",
    titleId: "Total Utang Publik AS (US Treasury Fiscal Data)",
    titleEn: "US Total Public Debt Outstanding",
    unit: "$",
    freq: "D",
    overlays: [
      { id: "FRED:DGS10", label: "US 10Y Treasury Yield (%)", unit: "%" },
      { id: "FRED:DGS30", label: "US 30Y Treasury Yield (%)", unit: "%" },
      { id: "NYFED:ACMTP10", label: "ACM 10Y Term Premium (%)", unit: "%" }
    ]
  },
  risk_credit: {
    primaryId: "FRED:BAMLH0A0HYM2",
    verdictId: "FRED:BAMLH0A0HYM2",
    titleId: "US High-Yield Corporate Credit Spread (HY OAS %)",
    titleEn: "US High-Yield Corporate Credit Spread (HY OAS %)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:BAMLC0A0CM", label: "US Investment-Grade OAS (%)", unit: "%" },
      { id: "EODHD:CMDI", label: "NY Fed CMDI Distress", unit: "" },
      { id: "FEDBOARD:EBP", label: "Fed Excess Bond Premium (pp)", unit: "pp" },
      { id: "PRICE:ES1", label: "S&P 500 Futures (ES1)", unit: "" }
    ]
  },
  risk_vol: {
    primaryId: "FRED:VIXCLS",
    verdictId: "VIX_LEVEL",
    titleId: "Indeks Volatilitas Ekuitas CBOE VIX",
    titleEn: "CBOE VIX Equity Implied Volatility",
    unit: "",
    freq: "D",
    overlays: [
      { id: "FRED:DTWEXBGS", label: "Broad USD Index", unit: "" },
      { id: "YAHOO:MOVE", label: "ICE BofA MOVE (Bond Vol)", unit: "" },
      { id: "CBOE:SKEW", label: "CBOE SKEW Tail Risk", unit: "" },
      { id: "GEO:GPRD", label: "Geopolitical Risk Daily (GPRD)", unit: "" }
    ]
  }
}
