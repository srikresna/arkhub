import type { SeriesPoint } from "./watchCalcEngine"
import { isWeekdayIsoDate, roundTo } from "./watchQuantMatrix"

export interface CanonicalOhlcBar {
  readonly ts: string
  readonly open?: number | null
  readonly high: number
  readonly low: number
  readonly close: number
}

export interface CrmSymbolAlias {
  readonly asset: string
  readonly sign: 1 | -1
}

export const CANONICAL_CRM_SYMBOL_ALIASES: Readonly<Record<string, CrmSymbolAlias>> = {
  "GC1!": { asset: "XAUUSD", sign: 1 }, GC1: { asset: "XAUUSD", sign: 1 }, "MGC1!": { asset: "XAUUSD", sign: 1 },
  GOLD: { asset: "XAUUSD", sign: 1 }, XAU: { asset: "XAUUSD", sign: 1 },
  "SI1!": { asset: "XAGUSD", sign: 1 }, SI1: { asset: "XAGUSD", sign: 1 }, SILVER: { asset: "XAGUSD", sign: 1 },
  "HG1!": { asset: "HG1", sign: 1 }, COPPER: { asset: "HG1", sign: 1 },
  "CL1!": { asset: "CL1", sign: 1 }, WTI: { asset: "CL1", sign: 1 }, USOIL: { asset: "CL1", sign: 1 },
  "BZ1!": { asset: "BZ1", sign: 1 }, BRENT: { asset: "BZ1", sign: 1 }, UKOIL: { asset: "BZ1", sign: 1 },
  "ES1!": { asset: "ES1", sign: 1 }, "MES1!": { asset: "ES1", sign: 1 }, SPX: { asset: "ES1", sign: 1 },
  SPY: { asset: "ES1", sign: 1 }, US500: { asset: "ES1", sign: 1 },
  "NQ1!": { asset: "NQ1", sign: 1 }, "MNQ1!": { asset: "NQ1", sign: 1 }, NAS100: { asset: "NQ1", sign: 1 },
  NDX: { asset: "NQ1", sign: 1 }, QQQ: { asset: "NQ1", sign: 1 },
  "YM1!": { asset: "YM1", sign: 1 }, "MYM1!": { asset: "YM1", sign: 1 }, US30: { asset: "YM1", sign: 1 },
  DJIA: { asset: "YM1", sign: 1 },
  "DX1!": { asset: "DXY", sign: 1 }, DX1: { asset: "DXY", sign: 1 },
  "6E1!": { asset: "EURUSD", sign: 1 }, "6E1": { asset: "EURUSD", sign: 1 },
  "6B1!": { asset: "GBPUSD", sign: 1 }, "6B1": { asset: "GBPUSD", sign: 1 },
  "6A1!": { asset: "AUDUSD", sign: 1 }, "6A1": { asset: "AUDUSD", sign: 1 },
  "6J1!": { asset: "USDJPY", sign: -1 }, "6J1": { asset: "USDJPY", sign: -1 }, JPYUSD: { asset: "USDJPY", sign: -1 },
  "6C1!": { asset: "USDCAD", sign: -1 }, "6C1": { asset: "USDCAD", sign: -1 }, CADUSD: { asset: "USDCAD", sign: -1 },
  "6S1!": { asset: "USDCHF", sign: -1 }, "6S1": { asset: "USDCHF", sign: -1 }, CHFUSD: { asset: "USDCHF", sign: -1 },
  "6N1!": { asset: "NZDUSD", sign: 1 }, "6N1": { asset: "NZDUSD", sign: 1 },
  "BTCUSDT.P": { asset: "BTCUSD", sign: 1 }, BTCUSDT: { asset: "BTCUSD", sign: 1 }, "BTC/USDT": { asset: "BTCUSD", sign: 1 },
  "BTCUSD.P": { asset: "BTCUSD", sign: 1 }, "BTC1!": { asset: "BTCUSD", sign: 1 }, "MBT1!": { asset: "BTCUSD", sign: 1 },
  "ETHUSDT.P": { asset: "ETHUSD", sign: 1 }, ETHUSDT: { asset: "ETHUSD", sign: 1 }, "ETH/USDT": { asset: "ETHUSD", sign: 1 },
  "ETHUSD.P": { asset: "ETHUSD", sign: 1 }, "ETH1!": { asset: "ETHUSD", sign: 1 }, "MET1!": { asset: "ETHUSD", sign: 1 }
}

const G8_FX_STANDARD_LOT_PAIRS = [
  "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD",
  "EURGBP", "EURJPY", "EURCHF", "EURAUD", "EURCAD", "EURNZD",
  "GBPJPY", "GBPCHF", "GBPAUD", "GBPCAD", "GBPNZD",
  "AUDJPY", "AUDCAD", "AUDCHF", "AUDNZD",
  "NZDJPY", "NZDCAD", "NZDCHF",
  "CADJPY", "CADCHF", "CHFJPY"
] as const

export const RAW_INSTRUMENT_MULTIPLIERS: Readonly<Record<string, number>> = {
  "MES1!": 5, MES1: 5, "MNQ1!": 2, MNQ1: 2, "MYM1!": 0.5, MYM1: 0.5,
  "MGC1!": 10, MGC1: 10, "MBT1!": 0.1, MBT1: 0.1, "MET1!": 0.1, MET1: 0.1,
  "BTC1!": 5, BTC1: 5, "ETH1!": 50, ETH1: 50, SPY: 1, QQQ: 1,
  "6E1!": 125_000, "6E1": 125_000, "6B1!": 62_500, "6B1": 62_500,
  "6S1!": 125_000, "6S1": 125_000, "6J1!": 12_500_000, "6J1": 12_500_000
}

export const CANONICAL_CONTRACT_MULTIPLIERS: Readonly<Record<string, number>> = {
  ...Object.fromEntries(G8_FX_STANDARD_LOT_PAIRS.map((pair) => [pair, 100_000])),
  XAUUSD: 100, XAGUSD: 5_000, HG1: 25_000, CL1: 1_000, BZ1: 1_000,
  ES1: 50, NQ1: 20, YM1: 5, DXY: 1_000, BTCUSD: 1, ETHUSD: 1, SOLUSD: 1
}

export const CANONICAL_CRYPTO_SYMBOLS = new Set<string>([
  "BTC", "ETH", "SOL", "BTCUSD", "ETHUSD", "SOLUSD",
  "BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSD", "BNBUSD", "ADAUSD", "DOGEUSD"
])

export const CANONICAL_METALS_SYMBOLS = new Set<string>(["XAUUSD", "XAGUSD"])
export const CANONICAL_FX_PAIR_SET = new Set<string>(G8_FX_STANDARD_LOT_PAIRS)

export const DEFAULT_FX_QUOTE_TO_USD_RATES: Readonly<Record<string, number>> = {
  USD: 1, EUR: 1.08, GBP: 1.27, AUD: 0.65, NZD: 0.59,
  CAD: 1 / 1.38, CHF: 1 / 0.88, JPY: 1 / 155
}

function posNum(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null
}

export type FxPairQuoteType = "QUOTE_USD" | "BASE_USD" | "CROSS" | "NON_FX"

export interface FxQuoteRateResolution {
  readonly isFx: boolean
  readonly canonicalSymbol: string
  readonly quoteType: FxPairQuoteType
  readonly baseCurrency: string | null
  readonly quoteCurrency: string | null
  readonly quoteToUsdRate: number
}

export interface FxNotionalAndUnitsResult {
  readonly isFx: boolean
  readonly quoteType: FxPairQuoteType
  readonly quoteToUsdRate: number
  readonly stopDistanceUsdPerUnit: number
  readonly units: number
  readonly lots: number
  readonly notionalUsd: number
}

export function normalizeCrmSymbolWithSign(raw: string): CrmSymbolAlias {
  const upper = raw.trim().toUpperCase()
  const mapped = CANONICAL_CRM_SYMBOL_ALIASES[upper]
  if (mapped) return mapped
  return { asset: upper, sign: 1 }
}

export function resolveCanonicalContractMultiplier(
  symbol: string,
  explicitMultiplier?: number | null
): number {
  const valid = posNum(explicitMultiplier)
  if (valid !== null) return valid
  const upper = symbol.trim().toUpperCase()
  const rawMult = RAW_INSTRUMENT_MULTIPLIERS[upper]
  if (rawMult !== undefined) return rawMult
  return CANONICAL_CONTRACT_MULTIPLIERS[normalizeCrmSymbolWithSign(upper).asset] ?? 1
}

export function isSevenDayCryptoAsset(symbol: string, assetGroup?: string | null): boolean {
  if ((assetGroup ?? "").trim().toUpperCase() === "CRYPTO") return true
  return CANONICAL_CRYPTO_SYMBOLS.has(normalizeCrmSymbolWithSign(symbol).asset)
}

function lookupSpotRate(
  spotPriceMap: Readonly<Record<string, number>> | null | undefined,
  pair: string
): number | null {
  if (!spotPriceMap) return null
  return posNum(spotPriceMap[pair] ?? spotPriceMap[`PRICE:${pair}`])
}

export function resolveFxQuoteToUsdRate(
  symbol: string,
  entryPrice: number,
  quoteToUsdRate?: number | null,
  spotPriceMap?: Readonly<Record<string, number>> | null
): FxQuoteRateResolution {
  const canonicalSymbol = normalizeCrmSymbolWithSign(symbol).asset
  if (!CANONICAL_FX_PAIR_SET.has(canonicalSymbol)) {
    return { isFx: false, canonicalSymbol, quoteType: "NON_FX", baseCurrency: null, quoteCurrency: null, quoteToUsdRate: 1 }
  }
  const baseCurrency = canonicalSymbol.slice(0, 3)
  const quoteCurrency = canonicalSymbol.slice(3, 6)
  if (quoteCurrency === "USD") {
    return { isFx: true, canonicalSymbol, quoteType: "QUOTE_USD", baseCurrency, quoteCurrency, quoteToUsdRate: 1 }
  }
  if (baseCurrency === "USD") {
    const rate =
      posNum(entryPrice) !== null
        ? 1 / entryPrice
        : (posNum(quoteToUsdRate) ?? DEFAULT_FX_QUOTE_TO_USD_RATES[quoteCurrency] ?? 1)
    return { isFx: true, canonicalSymbol, quoteType: "BASE_USD", baseCurrency, quoteCurrency, quoteToUsdRate: rate }
  }
  let rate = posNum(quoteToUsdRate)
  if (rate === null) {
    const directUsd = lookupSpotRate(spotPriceMap, `${quoteCurrency}USD`)
    if (directUsd !== null) rate = directUsd
    else {
      const invUsd = lookupSpotRate(spotPriceMap, `USD${quoteCurrency}`)
      if (invUsd !== null) rate = 1 / invUsd
    }
  }
  return {
    isFx: true,
    canonicalSymbol,
    quoteType: "CROSS",
    baseCurrency,
    quoteCurrency,
    quoteToUsdRate: rate ?? DEFAULT_FX_QUOTE_TO_USD_RATES[quoteCurrency] ?? 1
  }
}

export function computeFxNotionalAndUnits(input: {
  readonly symbol: string
  readonly entryPrice: number
  readonly stopDistancePrice: number
  readonly riskUsd: number
  readonly contractMultiplier?: number | null
  readonly quoteToUsdRate?: number | null
  readonly spotPriceMap?: Readonly<Record<string, number>> | null
}): FxNotionalAndUnitsResult {
  const mult = resolveCanonicalContractMultiplier(input.symbol, input.contractMultiplier)
  const safeEntry = posNum(input.entryPrice) ?? 0
  const safeStop = posNum(input.stopDistancePrice) ?? 0
  const safeRisk = posNum(input.riskUsd) ?? 0
  const fx = resolveFxQuoteToUsdRate(input.symbol, safeEntry, input.quoteToUsdRate, input.spotPriceMap)
  const stopDistanceUsdPerUnit =
    fx.quoteType === "BASE_USD"
      ? safeEntry > 0
        ? safeStop / safeEntry
        : 0
      : fx.quoteType === "CROSS"
        ? safeStop * fx.quoteToUsdRate
        : safeStop
  const units =
    safeRisk > 0 && stopDistanceUsdPerUnit > 0 ? roundTo(safeRisk / stopDistanceUsdPerUnit, 6) : 0
  const notionalUsd =
    units <= 0
      ? 0
      : fx.quoteType === "BASE_USD"
        ? roundTo(units, 2)
        : safeEntry > 0
          ? roundTo(units * safeEntry * (fx.quoteType === "CROSS" ? fx.quoteToUsdRate : 1), 2)
          : 0
  const lots = units > 0 && mult > 0 ? roundTo(units / mult, 4) : 0
  return { isFx: fx.isFx, quoteType: fx.quoteType, quoteToUsdRate: fx.quoteToUsdRate, stopDistanceUsdPerUnit, units, lots, notionalUsd }
}

export function computeAutoFxNotionalUsd(
  symbol: string,
  entryPrice: number,
  positionSize: number,
  multiplier?: number | null,
  quoteToUsdRate?: number | null,
  spotPriceMap?: Readonly<Record<string, number>> | null
): number {
  if (posNum(entryPrice) === null || posNum(positionSize) === null) return 0
  const mult = resolveCanonicalContractMultiplier(symbol, multiplier)
  const fx = resolveFxQuoteToUsdRate(symbol, entryPrice, quoteToUsdRate, spotPriceMap)
  const totalBaseUnits = positionSize * mult
  if (fx.quoteType === "BASE_USD") return roundTo(totalBaseUnits, 2)
  if (fx.quoteType === "CROSS") return roundTo(totalBaseUnits * entryPrice * fx.quoteToUsdRate, 2)
  return roundTo(totalBaseUnits * entryPrice, 2)
}

export type CanonicalAtrMethod = "wilder_tr" | "canonical_atr" | "close_only_proxy"

export interface CanonicalSizingCryptoContext {
  readonly vetoActive?: boolean
  readonly veto_active?: boolean
  readonly targetVolPct?: number | null
  readonly target_vol_pct?: number | null
  readonly headwindMaxShortScale?: number | null
  readonly headwind_max_short_scale?: number | null
}

export interface CanonicalSizingMetalsOverlay {
  readonly active: boolean
  readonly reason?: string | null
}

export type CanonicalSizingCapCode =
  | "RQ03_TARGET_VOL_CAP"
  | "RQ03_CRYPTO_VETO"
  | "RQ03_HEADWIND_LONG_BLOCK"
  | "RQ03_HEADWIND_SHORT_CAP"
  | "RQ03_MIXED_WAIT"
  | "RQ02_METALS_DEFENSIVE_SHORT_VETO"
  | "WALKFORWARD_UNDERPERFORMING_HAIRCUT"
  | "CONFLICT_RULEBOOK_SCALAR"
  | "OPEN_BOOK_CORR_HAIRCUT"
  | "TRADFI_VOL_CLAMP"

export interface CanonicalSizingCap {
  readonly code: CanonicalSizingCapCode
  readonly label: string
  readonly multiplier: number
  readonly capValue: number | null
  readonly detail: string
}

export interface CanonicalSizingInput {
  readonly accountEquityUsd: number
  readonly riskBudgetPct: number
  readonly entryPrice: number
  readonly direction: "LONG" | "SHORT" | "long" | "short"
  readonly assetSymbol: string
  readonly assetGroup?: string | null
  readonly contractMultiplier?: number | null
  readonly stopAtrMultiple?: number
  readonly explicitStopPrice?: number | null
  readonly ohlcBars?: readonly CanonicalOhlcBar[] | null
  readonly pricePoints?: readonly SeriesPoint[] | null
  readonly canonicalAtr14?: number | null
  readonly targetVolPct?: number | null
  readonly verdict?: "TAILWIND" | "MIXED" | "HEADWIND" | string | null
  readonly cryptoRiskContext?: CanonicalSizingCryptoContext | null
  readonly metalsDefensiveOverlay?: CanonicalSizingMetalsOverlay | null
  readonly walkforwardStatus?: string | null
  readonly conflictScalar?: number | null
  readonly maxCorrWithOpenBook?: number | null
  readonly currentBookHeatPct?: number | null
  readonly riskGateOverridden?: boolean
  readonly quoteToUsdRate?: number | null
  readonly fxSpotRates?: Readonly<Record<string, number>> | null
}

export interface CanonicalSizingResult {
  readonly assetSymbol: string
  readonly canonicalSymbol: string
  readonly symbolSign: 1 | -1
  readonly direction: "LONG" | "SHORT"
  readonly isCrypto: boolean
  readonly annDays: 252 | 365
  readonly atr14: number
  readonly atr14Pct: number
  readonly atrMethod: CanonicalAtrMethod
  readonly isCloseOnlyFallback: boolean
  readonly realizedVol20dPct: number | null
  readonly targetVolPct: number
  readonly rawVolScalar: number
  readonly effectiveRiskScalar: number
  readonly effectiveRiskPct: number
  readonly riskUsd: number
  readonly notionalUsd: number
  readonly units: number
  readonly lots: number
  readonly contractMultiplier: number
  readonly stopPrice: number
  readonly stopAtrMultiple: number
  readonly stopDistancePrice: number
  readonly stopDistancePct: number
  readonly marginLeverageRatio: number
  readonly projectedBookHeatPct: number
  readonly appliedCaps: readonly CanonicalSizingCap[]
}

export function computeWilderTrueRangeAtr14(bars: readonly CanonicalOhlcBar[]): number | null {
  const clean = bars
    .filter((b) => Number.isFinite(b.high) && Number.isFinite(b.low) && Number.isFinite(b.close) && b.high >= b.low && b.low > 0 && b.close > 0)
    .map((b) => ({ ...b, ts: b.ts.slice(0, 10) }))
    .sort((a, b) => a.ts.localeCompare(b.ts))
  if (clean.length < 15) return null
  const trs: number[] = []
  for (let i = 1; i < clean.length; i += 1) {
    const cur = clean[i]!
    const prevClose = clean[i - 1]!.close
    const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prevClose), Math.abs(cur.low - prevClose))
    if (Number.isFinite(tr) && tr >= 0) trs.push(tr)
  }
  if (trs.length < 14) return null
  let atr = trs.slice(0, 14).reduce((s, v) => s + v, 0) / 14
  for (let i = 14; i < trs.length; i += 1) atr = (atr * 13 + trs[i]!) / 14
  return Number.isFinite(atr) && atr > 0 ? atr : null
}

export function computeCloseOnlyWilderRange14(closes: readonly number[]): number {
  if (closes.length < 2) return 0
  const diffs: number[] = []
  for (let i = 1; i < closes.length; i += 1) {
    const diff = Math.abs(closes[i]! - closes[i - 1]!)
    if (Number.isFinite(diff)) diffs.push(diff)
  }
  if (diffs.length === 0) return 0
  if (diffs.length < 14) return diffs.reduce((s, d) => s + d, 0) / diffs.length
  let rma = diffs.slice(0, 14).reduce((s, d) => s + d, 0) / 14
  for (let i = 14; i < diffs.length; i += 1) rma = (rma * 13 + diffs[i]!) / 14
  return Number.isFinite(rma) && rma > 0 ? rma : 0
}

function computeRealizedVol20dPct(
  series: readonly (readonly [string, number])[],
  isCrypto: boolean
): { readonly realizedVol20dPct: number | null; readonly annDays: 252 | 365 } {
  const annDays: 252 | 365 = isCrypto ? 365 : 252
  const filtered = isCrypto ? series : series.filter((pt) => isWeekdayIsoDate(pt[0]))
  const ordered = filtered.length >= 2 ? filtered : series
  if (ordered.length < 6) return { realizedVol20dPct: null, annDays }
  const simpleReturns: number[] = []
  const startIdx = Math.max(1, ordered.length - 20)
  for (let i = startIdx; i < ordered.length; i += 1) {
    const prev = ordered[i - 1]![1]
    const cur = ordered[i]![1]
    if (prev > 0 && cur > 0) simpleReturns.push(cur / prev - 1)
  }
  if (simpleReturns.length < 5) return { realizedVol20dPct: null, annDays }
  const mean = simpleReturns.reduce((s, r) => s + r, 0) / simpleReturns.length
  const variance = simpleReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / Math.max(1, simpleReturns.length - 1)
  const annVol = Math.sqrt(Math.max(0, variance) * annDays) * 100
  return { realizedVol20dPct: Number.isFinite(annVol) ? roundTo(annVol, 3) : null, annDays }
}

export function computeCanonicalPositionSizing(input: CanonicalSizingInput): CanonicalSizingResult {
  const normalizedDirection: "LONG" | "SHORT" =
    input.direction.toUpperCase() === "SHORT" ? "SHORT" : "LONG"
  const rawSymbol = input.assetSymbol.trim().toUpperCase()
  const { asset: canonicalSymbol, sign: symbolSign } = normalizeCrmSymbolWithSign(rawSymbol)
  const isCrypto =
    isSevenDayCryptoAsset(canonicalSymbol, input.assetGroup) || Boolean(input.cryptoRiskContext)
  const isMetals = CANONICAL_METALS_SYMBOLS.has(canonicalSymbol)
  const contractMultiplier = resolveCanonicalContractMultiplier(
    rawSymbol,
    input.contractMultiplier
  )

  const cleanPoints = (input.pricePoints ?? [])
    .filter((p) => Number.isFinite(p[1]) && p[1] > 0)
    .map((p) => [p[0].slice(0, 10), p[1]] as const)
    .sort((a, b) => a[0].localeCompare(b[0]))

  const barCloses = (input.ohlcBars ?? [])
    .filter((b) => Number.isFinite(b.close) && b.close > 0)
    .map((b) => [b.ts.slice(0, 10), b.close] as const)
    .sort((a, b) => a[0].localeCompare(b[0]))

  const series = cleanPoints.length >= barCloses.length ? cleanPoints : barCloses
  const { realizedVol20dPct, annDays } = computeRealizedVol20dPct(series, isCrypto)

  const wilderTr = input.ohlcBars && input.ohlcBars.length > 0 ? computeWilderTrueRangeAtr14(input.ohlcBars) : null
  const canonicalAtr = posNum(input.canonicalAtr14)

  const atr14 = wilderTr ?? canonicalAtr ?? computeCloseOnlyWilderRange14(series.map((p) => p[1]))
  const atrMethod: CanonicalAtrMethod =
    wilderTr !== null ? "wilder_tr" : canonicalAtr !== null ? "canonical_atr" : "close_only_proxy"
  const isCloseOnlyFallback = atrMethod === "close_only_proxy"

  const safeEntry = posNum(input.entryPrice) ?? 0
  const safeEquity = posNum(input.accountEquityUsd) ?? 0
  const safeBudgetPct = posNum(input.riskBudgetPct) ?? 0
  const stopAtrMultiple = posNum(input.stopAtrMultiple) ?? 1.5
  const atr14Pct = safeEntry > 0 && atr14 > 0 ? (atr14 / safeEntry) * 100 : 0

  const explicitStop = posNum(input.explicitStopPrice)
  const hasValidExplicitStop =
    explicitStop !== null &&
    safeEntry > 0 &&
    (normalizedDirection === "LONG" ? explicitStop < safeEntry - 1e-12 : explicitStop > safeEntry + 1e-12)

  const stopDistancePrice = hasValidExplicitStop ? Math.abs(safeEntry - explicitStop!) : atr14 * stopAtrMultiple
  const stopPrice = hasValidExplicitStop
    ? explicitStop!
    : safeEntry > 0
      ? normalizedDirection === "LONG"
        ? Math.max(0, safeEntry - stopDistancePrice)
        : safeEntry + stopDistancePrice
      : 0
  const stopDistancePct = safeEntry > 0 && stopDistancePrice > 0 ? (stopDistancePrice / safeEntry) * 100 : 0

  const appliedCaps: CanonicalSizingCap[] = []
  const riskGateOverridden = input.riskGateOverridden === true
  const verdictNorm = (input.verdict ?? "").trim().toUpperCase()
  const ctx = input.cryptoRiskContext ?? null
  const cryptoTargetVol = posNum(ctx?.targetVolPct) ?? posNum(ctx?.target_vol_pct) ?? posNum(input.targetVolPct) ?? 40
  const targetVolPct = isCrypto ? cryptoTargetVol : (posNum(input.targetVolPct) ?? 15)
  const hasConflictScalar =
    typeof input.conflictScalar === "number" &&
    Number.isFinite(input.conflictScalar) &&
    input.conflictScalar >= 0 &&
    input.conflictScalar < 1
  let rawVolScalar = 1.0
  let scalar = 1.0

  let cryptoVetoActive = false

  if (isCrypto) {
    const uncapped =
      realizedVol20dPct !== null && realizedVol20dPct > 0
        ? targetVolPct / Math.max(realizedVol20dPct, 5)
        : 1.0
    rawVolScalar = Math.max(0, Math.min(1.0, uncapped))
    scalar = rawVolScalar
    if (uncapped > 1.0) {
      appliedCaps.push({
        code: "RQ03_TARGET_VOL_CAP",
        label: "RQ-03 40% Target-Vol Cap (<= 1.00x)",
        multiplier: roundTo(rawVolScalar / uncapped, 4),
        capValue: 1.0,
        detail: `Crypto vol-target scalar capped at 1.00x (uncapped ${roundTo(uncapped, 2)}x at ${roundTo(realizedVol20dPct ?? 0, 1)}% 20D vol).`
      })
    }

    cryptoVetoActive = Boolean(ctx?.vetoActive ?? ctx?.veto_active) && !riskGateOverridden
    if (cryptoVetoActive) {
      scalar = 0
      appliedCaps.push({
        code: "RQ03_CRYPTO_VETO",
        label: "RQ-03 Crypto Hard Veto (0.00x)",
        multiplier: 0,
        capValue: 0,
        detail: "RQ-03 macro risk veto active; position size forced to 0.00x."
      })
    } else if (verdictNorm === "HEADWIND" && normalizedDirection === "LONG") {
      scalar = 0
      appliedCaps.push({
        code: "RQ03_HEADWIND_LONG_BLOCK",
        label: "RQ-03 Headwind Long Block (0.00x)",
        multiplier: 0,
        capValue: 0,
        detail: "Crypto HEADWIND verdict prohibits long entries (0.00x)."
      })
    } else if (verdictNorm === "MIXED") {
      scalar = 0
      appliedCaps.push({
        code: "RQ03_MIXED_WAIT",
        label: "RQ-03 Mixed Regime Wait (0.00x)",
        multiplier: 0,
        capValue: 0,
        detail: "Crypto MIXED verdict requires standing aside (0.00x)."
      })
    }
  } else {
    const uncapped =
      realizedVol20dPct !== null && realizedVol20dPct > 0.5
        ? targetVolPct / realizedVol20dPct
        : 1.0
    rawVolScalar = Math.max(0.25, Math.min(2.0, uncapped))
    scalar = rawVolScalar
    if (uncapped < 0.25 || uncapped > 2.0) {
      appliedCaps.push({
        code: "TRADFI_VOL_CLAMP",
        label: "TradFi Vol-Target Clamp [0.25x, 2.00x]",
        multiplier: uncapped > 0 ? roundTo(rawVolScalar / uncapped, 4) : 1,
        capValue: roundTo(rawVolScalar, 4),
        detail: `Vol scalar clamped from ${roundTo(uncapped, 2)}x to ${roundTo(rawVolScalar, 2)}x.`
      })
    }
  }

  if (hasConflictScalar) {
    const clampedConflict = Math.max(0, Math.min(1, input.conflictScalar!))
    scalar *= clampedConflict
    appliedCaps.push({
      code: "CONFLICT_RULEBOOK_SCALAR",
      label: `Conflict Rulebook Scalar (${roundTo(clampedConflict, 2)}x)`,
      multiplier: roundTo(clampedConflict, 4),
      capValue: roundTo(scalar, 4),
      detail: `Cross-horizon or macro conflict reduced risk budget by ${roundTo((1 - clampedConflict) * 100, 1)}%.`
    })
  }

  if (isCrypto && !cryptoVetoActive && verdictNorm === "HEADWIND" && normalizedDirection === "SHORT") {
    const rawShortCap = ctx?.headwindMaxShortScale ?? ctx?.headwind_max_short_scale
    const maxShortCap =
      typeof rawShortCap === "number" && Number.isFinite(rawShortCap) && rawShortCap > 0
        ? Math.min(0.25, rawShortCap)
        : 0.25
    const volScaledShort = Math.min(maxShortCap, maxShortCap * rawVolScalar)
    if (scalar > volScaledShort + 1e-12) {
      const prevScalar = scalar
      scalar = Math.min(scalar, volScaledShort)
      appliedCaps.push({
        code: "RQ03_HEADWIND_SHORT_CAP",
        label: `RQ-03 Headwind Short Cap (<= ${roundTo(maxShortCap, 2)}x)`,
        multiplier: prevScalar > 0 ? roundTo(scalar / prevScalar, 4) : 0,
        capValue: roundTo(volScaledShort, 4),
        detail: `Crypto HEADWIND tactical short capped at ${roundTo(volScaledShort, 3)}x.`
      })
    }
  }

  if (
    isMetals &&
    input.metalsDefensiveOverlay?.active === true &&
    !riskGateOverridden &&
    normalizedDirection === "SHORT" &&
    scalar > 0.25 + 1e-12
  ) {
    const prevScalar = scalar
    scalar = Math.min(scalar, 0.25)
    appliedCaps.push({
      code: "RQ02_METALS_DEFENSIVE_SHORT_VETO",
      label: "RQ-02 Metals Defensive Overlay (<= 0.25x Short)",
      multiplier: prevScalar > 0 ? roundTo(scalar / prevScalar, 4) : 0,
      capValue: 0.25,
      detail:
        input.metalsDefensiveOverlay.reason?.trim() ||
        "RQ-02 defensive overlay active on precious metals; short exposure capped at 0.25x."
    })
  }

  const wfNorm = (input.walkforwardStatus ?? "").trim().toUpperCase()
  if (!hasConflictScalar && (wfNorm === "UNDERPERFORMING" || wfNorm === "DECAYING")) {
    scalar *= 0.5
    appliedCaps.push({
      code: "WALKFORWARD_UNDERPERFORMING_HAIRCUT",
      label: "Walk-Forward Decay Haircut (0.50x)",
      multiplier: 0.5,
      capValue: roundTo(scalar, 4),
      detail: `Walk-forward audit status is ${wfNorm}; applying 0.50x decay haircut.`
    })
  }

  if (
    typeof input.maxCorrWithOpenBook === "number" &&
    Number.isFinite(input.maxCorrWithOpenBook) &&
    input.maxCorrWithOpenBook > 0.7
  ) {
    scalar *= 0.5
    appliedCaps.push({
      code: "OPEN_BOOK_CORR_HAIRCUT",
      label: "Open-Book Correlation Haircut (0.50x)",
      multiplier: 0.5,
      capValue: roundTo(scalar, 4),
      detail: `Same-direction correlation rho=${roundTo(input.maxCorrWithOpenBook, 2)} exceeds 0.70 threshold; applying 0.50x haircut.`
    })
  }

  const effectiveRiskScalar = roundTo(Math.max(0, scalar), 4)
  const effectiveRiskPct = roundTo(safeBudgetPct * effectiveRiskScalar, 4)
  const riskUsd = roundTo(safeEquity * (effectiveRiskPct / 100), 2)
  const fxSized = computeFxNotionalAndUnits({
    symbol: canonicalSymbol,
    entryPrice: safeEntry,
    stopDistancePrice,
    riskUsd,
    contractMultiplier,
    quoteToUsdRate: input.quoteToUsdRate,
    spotPriceMap: input.fxSpotRates
  })
  const units = fxSized.units
  const notionalUsd = fxSized.notionalUsd
  const lots = fxSized.lots
  const marginLeverageRatio =
    safeEquity > 0 && notionalUsd > 0 ? roundTo(notionalUsd / safeEquity, 4) : 0
  const baseHeatPct =
    typeof input.currentBookHeatPct === "number" && Number.isFinite(input.currentBookHeatPct)
      ? Math.max(0, input.currentBookHeatPct)
      : 0
  const projectedBookHeatPct = roundTo(baseHeatPct + effectiveRiskPct, 4)

  return {
    assetSymbol: rawSymbol,
    canonicalSymbol,
    symbolSign,
    direction: normalizedDirection,
    isCrypto,
    annDays,
    atr14: roundTo(atr14, 6),
    atr14Pct: roundTo(atr14Pct, 4),
    atrMethod,
    isCloseOnlyFallback,
    realizedVol20dPct,
    targetVolPct: roundTo(targetVolPct, 2),
    rawVolScalar: roundTo(rawVolScalar, 4),
    effectiveRiskScalar,
    effectiveRiskPct,
    riskUsd,
    notionalUsd,
    units,
    lots,
    contractMultiplier,
    stopPrice: roundTo(stopPrice, 6),
    stopAtrMultiple: roundTo(stopAtrMultiple, 3),
    stopDistancePrice: roundTo(stopDistancePrice, 6),
    stopDistancePct: roundTo(stopDistancePct, 4),
    marginLeverageRatio,
    projectedBookHeatPct,
    appliedCaps
  }
}
