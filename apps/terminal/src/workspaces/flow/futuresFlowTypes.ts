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
  readonly activeEntity?: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
}

export const SYMBOL_TO_TERM_ROOT: Readonly<Record<string, string>> = {
  XAUUSD: "437",
  XAGUSD: "458",
  HG1: "438",
  PL1: "446",
  CL1: "425",
  BZ1: "424",
  ES1: "133",
  NQ1: "146",
  YM1: "318",
  EURUSD: "58",
  GBPUSD: "42",
  USDJPY: "69",
  AUDUSD: "37",
  USDCAD: "48",
  USDCHF: "86",
  NZDUSD: "39",
  BTCUSD: "8478",
  ETHUSD: "8995"
}

export const SYMBOL_TO_OPT_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "OG",
  XAGUSD: "SO",
  HG1: "HXE",
  PL1: "PO",
  CL1: "LO",
  BZ1: "LO",
  ES1: "ES",
  NQ1: "NQ",
  BTCUSD: "BTC",
  ETHUSD: "ETH",
  EURUSD: "EUU",
  USDJPY: "JPU",
  GBPUSD: "GBU",
  AUDUSD: "ADU",
  USDCAD: "CAU",
  USDCHF: "CHU"
}

export const SYMBOL_TO_CVOL_SYM: Readonly<Record<string, string>> = {
  XAUUSD: "GCVL",
  XAGUSD: "SIVL",
  HG1: "HGVL",
  PL1: "POVL",
  CL1: "CLVL",
  BZ1: "CLVL",
  ES1: "ESVL",
  NQ1: "NQVL",
  EURUSD: "EUVL",
  GBPUSD: "GBVL",
  USDJPY: "JPVL",
  AUDUSD: "ADVL",
  USDCAD: "CAVL"
}

export const CME_ID_TO_ROOT: Readonly<Record<string, string>> = {
  "37": "6A",
  "39": "6N",
  "42": "6B",
  "48": "6C",
  "58": "6E",
  "69": "6J",
  "86": "6S",
  "133": "ES",
  "146": "NQ",
  "305": "ZQ",
  "318": "YM",
  "424": "BZ",
  "425": "CL",
  "437": "GC",
  "438": "HG",
  "446": "PL",
  "458": "SI",
  "8462": "SR3",
  "8463": "SR1",
  "8478": "BTC",
  "8995": "ETH",
  "10247": "ESR"
}

export const CME_ROOT_TO_ID: Readonly<Record<string, string>> = {
  "6A": "37",
  "6N": "39",
  "6B": "42",
  "6C": "48",
  "6E": "58",
  "6J": "69",
  "6S": "86",
  ES: "133",
  NQ: "146",
  ZQ: "305",
  YM: "318",
  BZ: "424",
  CL: "425",
  GC: "437",
  HG: "438",
  PL: "446",
  SI: "458",
  SR3: "8462",
  SR1: "8463",
  BTC: "8478",
  ETH: "8995",
  ESR: "10247"
}

export const CME_ENTITY_TO_OPT_CODE: Readonly<Record<string, string>> = {
  "437": "OG",
  GC: "OG",
  "192": "OG",
  "458": "SO",
  SI: "SO",
  "193": "SO",
  "438": "HXE",
  HG: "HXE",
  "797": "HXE",
  "446": "PO",
  PL: "PO",
  "2910": "PO",
  "425": "LO",
  CL: "LO",
  "424": "LO",
  BZ: "LO",
  "190": "LO",
  "133": "ES",
  ES: "ES",
  "138": "ES",
  "146": "NQ",
  NQ: "NQ",
  "148": "NQ",
  "8478": "BTC",
  BTC: "BTC",
  "8875": "BTC",
  "8995": "ETH",
  ETH: "ETH",
  "10225": "ETH",
  "58": "EUU",
  "6E": "EUU",
  "8116": "EUU",
  "69": "JPU",
  "6J": "JPU",
  "8122": "JPU",
  "42": "GBU",
  "6B": "GBU",
  "8098": "GBU",
  "37": "ADU",
  "6A": "ADU",
  "8092": "ADU",
  "48": "CAU",
  "6C": "CAU",
  "8104": "CAU",
  "86": "CHU",
  "6S": "CHU",
  "8110": "CHU"
}

export const CME_ENTITY_TO_CVOL_SYM: Readonly<Record<string, string>> = {
  "437": "GCVL",
  GC: "GCVL",
  OG: "GCVL",
  "458": "SIVL",
  SI: "SIVL",
  SO: "SIVL",
  "438": "HGVL",
  HG: "HGVL",
  HXE: "HGVL",
  "446": "POVL",
  PL: "POVL",
  PO: "POVL",
  "425": "CLVL",
  CL: "CLVL",
  LO: "CLVL",
  "424": "CLVL",
  BZ: "CLVL",
  "133": "ESVL",
  ES: "ESVL",
  "146": "NQVL",
  NQ: "NQVL",
  "58": "EUVL",
  "6E": "EUVL",
  EUU: "EUVL",
  "42": "GBVL",
  "6B": "GBVL",
  GBU: "GBVL",
  "69": "JPVL",
  "6J": "JPVL",
  JPU: "JPVL",
  "37": "ADVL",
  "6A": "ADVL",
  ADU: "ADVL",
  "48": "CAVL",
  "6C": "CAVL",
  CAU: "CAVL",
  "8462": "SRVL",
  SR3: "SRVL"
}

export const CME_PRODUCT_LABELS: Readonly<Record<string, string>> = {
  "37": "6A · Australian Dollar",
  "39": "6N · New Zealand Dollar",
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
  "316": "OZN · 10Y Treasury Note Options",
  "318": "YM · Dow Jones E-mini",
  "424": "BZ · Brent Crude Oil",
  "425": "CL · WTI Crude Oil",
  "437": "GC · Gold",
  "438": "HG · Copper",
  "446": "PL · Platinum",
  "458": "SI · Silver",
  "797": "HXE · Copper Options",
  "2910": "PO · Platinum Options",
  "8092": "ADU · Australian Dollar Options",
  "8098": "GBU · British Pound Options",
  "8104": "CAU · Canadian Dollar Options",
  "8110": "CHU · Swiss Franc Options",
  "8116": "EUU · Euro FX Options",
  "8122": "JPU · Japanese Yen Options",
  "8462": "SR3 · 3M SOFR",
  "8463": "SR1 · 1M SOFR",
  "8478": "BTC · Bitcoin CME",
  "8875": "BTC · Bitcoin Options",
  "8995": "ETH · Ether CME",
  "10028": "Low Sulphur Gasoil (10 mt)",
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
  "6N": "6N · New Zealand Dollar",
  BTC: "BTC · Bitcoin CME",
  ETH: "ETH · Ether CME",
  ZQ: "ZQ · Fed Funds",
  SR1: "SR1 · 1M SOFR",
  SR3: "SR3 · 3M SOFR",
  ESR: "ESR · €STR",
  OZN: "OZN · 10Y Treasury Note Options",
  OG: "OG · Gold Options",
  SO: "SO · Silver Options",
  HXE: "HXE · Copper Options",
  PO: "PO · Platinum Options",
  LO: "LO · WTI Crude Options",
  EUU: "EUU · Euro FX Options",
  JPU: "JPU · Japanese Yen Options",
  GBU: "GBU · British Pound Options",
  ADU: "ADU · Australian Dollar Options",
  CAU: "CAU · Canadian Dollar Options",
  CHU: "CHU · Swiss Franc Options",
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
