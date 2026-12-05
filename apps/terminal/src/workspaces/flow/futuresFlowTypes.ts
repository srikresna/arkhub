import type { WatchDomainRawRow } from "@/lib/api"

export interface FuturesRootInfo {
  readonly root: string
  readonly settle?: number
  readonly signal?: string
  readonly quadrant?: string
  readonly delta_oi?: number
  readonly delta_oi_pct?: number
  readonly delta_price?: number
  readonly delta_price_pct?: number
  readonly open_interest?: number
  readonly contract_month?: string
  readonly trade_date?: string
  readonly interpretation?: string
}

export interface TermPoint {
  readonly month: string
  readonly settle: number
  readonly volume: number
  readonly open_interest: number
}

export interface OptionsSummaryRow {
  readonly product_code: string
  readonly trade_date: string
  readonly front_contract?: string | null
  readonly underlying_settle?: number | null
  readonly max_pain?: number | null
  readonly call_oi: number
  readonly put_oi: number
  readonly pcr_oi: number | null
  readonly call_wall: number | null
  readonly put_wall: number | null
  readonly top_strikes: readonly {
    readonly strike: number
    readonly call_oi: number
    readonly put_oi: number
  }[]
}

export interface CvolSurfaceRow {
  readonly symbol: string
  readonly label: string
  readonly group: string
  readonly trade_date: string
  readonly cvol: number | null
  readonly atm: number | null
  readonly skew: number | null
  readonly upvar: number | null
  readonly dnvar: number | null
  readonly convexity: number | null
  readonly skew_regime: string
}

export interface OptionsHistoryPoint {
  readonly trade_date: string
  readonly call_oi: number
  readonly put_oi: number
  readonly call_vol: number
  readonly put_vol: number
  readonly pcr_oi: number | null
}

export interface CvolHistoryPoint {
  readonly trade_date: string
  readonly cvol: number | null
  readonly atm: number | null
  readonly skew: number | null
  readonly upvar: number | null
  readonly dnvar: number | null
  readonly convexity: number | null
}

export interface FuturesFlowSectionProps {
  readonly summary: Record<string, unknown> | null
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly activeSymbol?: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
}

export const SYMBOL_TO_TERM_ROOT: Readonly<Record<string, string>> = {
  XAUUSD: "GC",
  XAGUSD: "SI",
  HG1: "HG",
  CL1: "CL",
  BZ1: "CL",
  ES1: "ES",
  NQ1: "NQ",
  YM1: "YM",
  EURUSD: "6E",
  GBPUSD: "6B",
  USDJPY: "6J",
  BTCUSD: "BTC",
  ETHUSD: "ETH"
}

export const SYMBOL_TO_OPT_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "437",
  XAGUSD: "458",
  HG1: "438",
  ES1: "133",
  NQ1: "146",
  YM1: "318",
  EURUSD: "58",
  GBPUSD: "42",
  BTCUSD: "8478"
}

export const SYMBOL_TO_CVOL_SYM: Readonly<Record<string, string>> = {
  XAUUSD: "GCVL",
  XAGUSD: "SIVL",
  HG1: "HGVL",
  ES1: "ESVL",
  NQ1: "NQVL",
  EURUSD: "EUVL",
  GBPUSD: "BPVL",
  USDJPY: "JYVL"
}

export const CME_PRODUCT_LABELS: Readonly<Record<string, string>> = {
  "37": "6A · Australian Dollar",
  "42": "6B · British Pound",
  "48": "6C · Canadian Dollar",
  "58": "6E · Euro FX",
  "69": "6J · Japanese Yen",
  "86": "6S · Swiss Franc",
  "133": "ES · S&P 500 E-mini",
  "138": "ES · S&P 500 Options",
  "146": "NQ · Nasdaq-100 E-mini",
  "148": "NQ · Nasdaq-100 Options",
  "190": "LO · WTI Crude Options",
  "192": "OG · Gold Options",
  "193": "SO · Silver Options",
  "305": "ZQ · Fed Funds",
  "318": "YM · Dow Jones E-mini",
  "424": "BZ · Brent Crude Oil",
  "425": "CL · WTI Crude Oil",
  "437": "GC · Gold",
  "438": "HG · Copper",
  "446": "PL · Platinum",
  "458": "SI · Silver",
  "797": "HXE · Copper Options",
  "2910": "PO · Platinum Options",
  "8462": "SR3 · 3M SOFR",
  "8463": "SR1 · 1M SOFR",
  "8478": "BTC · Bitcoin CME",
  "8875": "BTC · Bitcoin Options",
  "8995": "ETH · Ether CME",
  "10225": "ETH · Ether Options",
  "10247": "ESR · €STR",
  GC: "GC · Gold",
  SI: "SI · Silver",
  PL: "PL · Platinum",
  HG: "HG · Copper",
  CL: "CL · WTI Crude Oil",
  BZ: "BZ · Brent Crude Oil",
  NG: "NG · Henry Hub Natural Gas",
  ES: "ES · S&P 500 E-mini",
  NQ: "NQ · Nasdaq-100 E-mini",
  YM: "YM · Dow Jones E-mini",
  "6E": "6E · Euro FX",
  "6B": "6B · British Pound",
  "6J": "6J · Japanese Yen",
  "6A": "6A · Australian Dollar",
  "6C": "6C · Canadian Dollar",
  "6S": "6S · Swiss Franc",
  BTC: "BTC · Bitcoin CME",
  ETH: "ETH · Ether CME",
  ZQ: "ZQ · Fed Funds",
  SR1: "SR1 · 1M SOFR",
  SR3: "SR3 · 3M SOFR",
  ESR: "ESR · €STR",
  OG: "OG · Gold Options",
  SO: "SO · Silver Options",
  HXE: "HXE · Copper Options",
  PO: "PO · Platinum Options",
  LO: "LO · WTI Crude Options",
  GCVL: "GCVL · Gold CVOL",
  SIVL: "SIVL · Silver CVOL",
  HGVL: "HGVL · Copper CVOL",
  POVL: "POVL · Platinum CVOL",
  MVL: "MVL · Metals CVOL",
  EUVL: "EUVL · Euro FX CVOL",
  GBVL: "GBVL · British Pound CVOL",
  BPVL: "BPVL · British Pound CVOL",
  JPVL: "JPVL · Japanese Yen CVOL",
  JYVL: "JYVL · Japanese Yen CVOL",
  ADVL: "ADVL · Australian Dollar CVOL",
  CAVL: "CAVL · Canadian Dollar CVOL",
  FXVL: "FXVL · G5 FX CVOL",
  CLVL: "CLVL · WTI Crude CVOL",
  NGVL: "NGVL · Natural Gas CVOL",
  TYVL: "TYVL · 10Y Treasury CVOL",
  USVL: "USVL · 30Y Treasury CVOL",
  SRVL: "SRVL · SOFR CVOL",
  TUVY: "TUVY · 2Y Treasury Yield Vol",
  FVVY: "FVVY · 5Y Treasury Yield Vol",
  TYVY: "TYVY · 10Y Treasury Yield Vol",
  USVY: "USVY · 30Y Treasury Yield Vol",
  ESVL: "ESVL · S&P 500 CVOL",
  NQVL: "NQVL · Nasdaq-100 CVOL"
}

const MONTH_ORDER: Readonly<Record<string, number>> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12
}

export function formatCmeProductLabel(key: string): string {
  const clean = key.trim()
  return CME_PRODUCT_LABELS[clean] ?? CME_PRODUCT_LABELS[clean.toUpperCase()] ?? `CME Product ${clean}`
}

export function expirySortKey(month: string): number {
  const parts = month.trim().toUpperCase().split(/\s+/)
  if (parts.length < 2) return Number.MAX_SAFE_INTEGER
  const m = MONTH_ORDER[parts[0].slice(0, 3)] ?? 99
  const rawY = Number(parts[1])
  if (!Number.isFinite(rawY)) return Number.MAX_SAFE_INTEGER
  const y = rawY < 100 ? 2000 + rawY : rawY
  return y * 100 + m
}
