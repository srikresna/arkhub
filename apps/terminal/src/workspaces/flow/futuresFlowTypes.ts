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
  "305": "ZQ · Fed Funds",
  "8463": "SR1 · 1M SOFR",
  "8462": "SR3 · 3M SOFR",
  "10247": "ESR · €STR",
  "437": "GC · Gold",
  "458": "SI · Silver",
  "446": "PL · Platinum",
  "438": "HG · Copper",
  "133": "ES · S&P 500",
  "146": "NQ · Nasdaq-100",
  "318": "YM · Dow Jones",
  "58": "6E · Euro FX",
  "42": "6B · British Pound",
  "8478": "BTC · Bitcoin CME"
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
  return CME_PRODUCT_LABELS[key] ?? `CME ${key}`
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
