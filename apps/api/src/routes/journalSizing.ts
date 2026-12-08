import {
  CANONICAL_CONTRACT_MULTIPLIERS,
  computeAutoFxNotionalUsd,
  normalizeCrmSymbolWithSign,
  type CreateTradeInput
} from "@phark/shared"

export interface ExistingTradeExecutionSnapshot {
  readonly entryPrice: number
  readonly stopLoss: number | null
  readonly takeProfit: number | null
  readonly exitPrice: number | null
  readonly riskAmount: number | null
  readonly fees: number | null
  readonly currency: "USD" | "IDR"
  readonly openedAt: Date
  readonly closedAt: Date | null
  readonly positionSize: number | null
  readonly sizeUnit: string | null
  readonly contractMultiplier: number | null
  readonly notionalValue: number | null
  readonly riskPercent: number | null
  readonly accountEquityAtEntry: number | null
  readonly initialStopLoss: number | null
}

export interface ResolvedTradeExecutionValues {
  readonly entryPrice: number
  readonly stopLoss: number | null
  readonly takeProfit: number | null
  readonly exitPrice: number | null
  readonly riskAmount: number | null
  readonly fees: number | null
  readonly currency: "USD" | "IDR"
  readonly openedAt: Date
  readonly closedAt: Date | null
  readonly positionSize: number | null
  readonly sizeUnit: string | null
  readonly contractMultiplier: number | null
  readonly notionalValue: number | null
  readonly riskPercent: number | null
  readonly accountEquityAtEntry: number | null
  readonly initialStopLoss: number | null
}

function roundCalc(v: number): number {
  return Math.round(v * 10_000) / 10_000
}

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw || !raw.trim()) return null
  const ms = Date.parse(raw)
  if (!Number.isFinite(ms)) return null
  return new Date(ms)
}

function sanitizeNullableNum(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function sanitizeSizeUnit(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed.slice(0, 32) : null
}

const DEFAULT_CONTRACT_MULTIPLIERS: Readonly<Record<string, number>> = {
  EURUSD: 100_000,
  GBPUSD: 100_000,
  USDJPY: 100_000,
  AUDUSD: 100_000,
  USDCAD: 100_000,
  USDCHF: 100_000,
  NZDUSD: 100_000,
  EURGBP: 100_000,
  AUDJPY: 100_000,
  XAUUSD: 100,
  GC1: 100,
  "GC1!": 100,
  GOLD: 100,
  XAGUSD: 5_000,
  SI1: 5_000,
  "SI1!": 5_000,
  SILVER: 5_000,
  HG1: 25_000,
  "HG1!": 25_000,
  CL1: 1_000,
  "CL1!": 1_000,
  BZ1: 1_000,
  "BZ1!": 1_000,
  ES1: 50,
  "ES1!": 50,
  NQ1: 20,
  "NQ1!": 20,
  YM1: 5,
  "YM1!": 5,
  BTCUSD: 1,
  BTCUSDT: 1,
  ETHUSD: 1,
  ETHUSDT: 1
}

function sanitizePositiveNum(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null
}

export function resolveDefaultContractMultiplier(
  symbol: string | null | undefined,
  sizeUnit: string | null | undefined
): number | null {
  const unit = (sizeUnit ?? "").trim().toLowerCase()
  if (unit !== "lots" && unit !== "lot" && unit !== "contracts" && unit !== "contract") {
    return null
  }
  const sym = (symbol ?? "").trim().toUpperCase()
  if (!sym) return null
  if (DEFAULT_CONTRACT_MULTIPLIERS[sym] !== undefined) return DEFAULT_CONTRACT_MULTIPLIERS[sym]
  const canonical = normalizeCrmSymbolWithSign(sym).asset
  return CANONICAL_CONTRACT_MULTIPLIERS[canonical] ?? null
}

function resolveNumberField(
  incoming: number | null | undefined,
  existing: number | null | undefined
): number | null {
  if (incoming !== undefined) return sanitizeNullableNum(incoming)
  return existing !== undefined ? sanitizeNullableNum(existing) : null
}

export function computeAutoNotionalValue(
  entryPrice: number,
  positionSize: number | null,
  contractMultiplier: number | null,
  symbol?: string | null,
  quoteToUsdRate?: number | null
): number | null {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) return null
  if (positionSize === null || !Number.isFinite(positionSize) || positionSize <= 0) return null
  const mult =
    contractMultiplier !== null && Number.isFinite(contractMultiplier) && contractMultiplier > 0
      ? contractMultiplier
      : 1
  const cleanSymbol = symbol?.trim()
  if (!cleanSymbol) return roundCalc(entryPrice * positionSize * mult)
  const mapping = normalizeCrmSymbolWithSign(cleanSymbol)
  if (mapping.sign === -1) return roundCalc(entryPrice * positionSize * mult)
  const fxNotional = computeAutoFxNotionalUsd(cleanSymbol, entryPrice, positionSize, mult, quoteToUsdRate)
  return fxNotional > 0 ? roundCalc(fxNotional) : null
}

export function computeAutoRiskPercent(
  riskAmount: number | null,
  accountEquityAtEntry: number | null
): number | null {
  if (riskAmount === null || !Number.isFinite(riskAmount) || riskAmount <= 0) return null
  if (
    accountEquityAtEntry === null ||
    !Number.isFinite(accountEquityAtEntry) ||
    accountEquityAtEntry <= 0
  ) {
    return null
  }
  return roundCalc((riskAmount / accountEquityAtEntry) * 100)
}

export function resolveTradeExecutionFields(
  parsed: CreateTradeInput,
  now: Date,
  existing?: ExistingTradeExecutionSnapshot
): ResolvedTradeExecutionValues {
  const entryPrice =
    parsed.entryPrice !== undefined
      ? (sanitizeNullableNum(parsed.entryPrice) ?? 0)
      : (existing?.entryPrice ?? 0)
  const stopLoss = resolveNumberField(parsed.stopLoss, existing?.stopLoss)
  const takeProfit = resolveNumberField(parsed.takeProfit, existing?.takeProfit)
  const exitPrice = resolveNumberField(parsed.exitPrice, existing?.exitPrice)
  const riskAmount = resolveNumberField(parsed.riskAmount, existing?.riskAmount)
  const fees = resolveNumberField(parsed.fees, existing?.fees)
  const positionSize = resolveNumberField(parsed.positionSize, existing?.positionSize)
  const sizeUnit =
    parsed.sizeUnit !== undefined ? sanitizeSizeUnit(parsed.sizeUnit) : (existing?.sizeUnit ?? null)
  const explicitMultiplier =
    parsed.contractMultiplier !== undefined
      ? sanitizePositiveNum(parsed.contractMultiplier)
      : sanitizePositiveNum(existing?.contractMultiplier)
  const contractMultiplier =
    explicitMultiplier ??
    (parsed.contractMultiplier === null
      ? null
      : resolveDefaultContractMultiplier(parsed.symbol, sizeUnit))
  const accountEquityAtEntry = resolveNumberField(
    parsed.accountEquityAtEntry,
    existing?.accountEquityAtEntry
  )
  const currency: "USD" | "IDR" =
    parsed.currency === "IDR" || parsed.currency === "USD"
      ? parsed.currency
      : (existing?.currency ?? "USD")

  const explicitNotional =
    parsed.notionalValue !== undefined ? sanitizeNullableNum(parsed.notionalValue) : undefined
  const computedNotional = computeAutoNotionalValue(entryPrice, positionSize, contractMultiplier, parsed.symbol)
  const notionalValue =
    explicitNotional !== undefined && explicitNotional !== null
      ? explicitNotional
      : (computedNotional ?? (explicitNotional === null ? null : (existing?.notionalValue ?? null)))

  const explicitRiskPct =
    parsed.riskPercent !== undefined ? sanitizeNullableNum(parsed.riskPercent) : undefined
  const computedRiskPct = computeAutoRiskPercent(riskAmount, accountEquityAtEntry)
  const riskPercent =
    explicitRiskPct !== undefined && explicitRiskPct !== null
      ? explicitRiskPct
      : (computedRiskPct ?? (explicitRiskPct === null ? null : (existing?.riskPercent ?? null)))

  const initialStopLoss =
    parsed.initialStopLoss !== undefined
      ? sanitizeNullableNum(parsed.initialStopLoss)
      : existing
        ? (existing.initialStopLoss ?? stopLoss)
        : stopLoss

  const parsedOpenedAt = parseOptionalDate(parsed.openedAt)
  const openedAt = parsedOpenedAt ?? existing?.openedAt ?? now

  const rMultiple = parsed.rMultiple ?? null
  const netPnl = parsed.netPnl ?? null
  const parsedClosedAt = parseOptionalDate(parsed.closedAt)
  const closedAt =
    parsed.closedAt !== undefined
      ? parsedClosedAt
      : rMultiple !== null || netPnl !== null
        ? (existing?.closedAt ?? now)
        : null

  return {
    entryPrice,
    stopLoss,
    takeProfit,
    exitPrice,
    riskAmount,
    fees,
    currency,
    openedAt,
    closedAt,
    positionSize,
    sizeUnit,
    contractMultiplier,
    notionalValue,
    riskPercent,
    accountEquityAtEntry,
    initialStopLoss
  }
}
