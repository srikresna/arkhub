import {
  CANONICAL_FX_PAIR_SET,
  computeAutoFxNotionalUsd,
  normalizeCrmSymbolWithSign,
  resolveCanonicalContractMultiplier
} from "./watchCanonicalSizing"
import { roundTo } from "./watchQuantMatrix"

export const SCENARIO_MIN_REGIME_SAMPLE = 5
export const SCENARIO_DEFAULT_HOT_Z = 1.5
export const SCENARIO_DEFAULT_IN_LINE_Z = 0
export const SCENARIO_DEFAULT_COLD_Z = -1.5
export const SCENARIO_PROBABILISTIC_BOUNDARY_ID = "Konteks Probabilistik · Bukan Ramalan Titik"
export const SCENARIO_PROBABILISTIC_BOUNDARY_EN = "Probabilistic Context · Not Point Forecast"
const DJKS_ABS_MOVE_FACTOR = Math.sqrt(2 / Math.PI)

export type EventScenarioRegimeKey = "INFLATION_RATES_REGIME" | "GROWTH_REGIME" | "TRANSITION_REGIME" | "UNKNOWN" | string
export type ScenarioKey = "HOT" | "IN_LINE" | "COLD" | "CUSTOM"
export type ScenarioVolPricingTag = "UNDERPRICED_VOL" | "FAIRLY_PRICED" | "IV_CRUSH_RISK"
export type ScenarioCotSqueezeFlag = "SQUEEZE_RISK" | "CROWDED_TAILWIND" | "NEUTRAL"
export type ScenarioGexAmplifierTag = "NEG_GAMMA_ACCEL" | "POS_GAMMA_DAMPEN" | "NEUTRAL"
export type ScenarioSlopeSource = "ACTIVE_REGIME" | "POOLED_FALLBACK"

export interface EventScenarioSlopeSlice {
  readonly n?: number | null; readonly reactionSlope?: number | null; readonly slope?: number | null
  readonly medianD0Pct?: number | null; readonly medianD5Pct?: number | null
  readonly hitRateD0Pct?: number | null; readonly lowSample?: boolean
}

export interface EventScenarioAssetInput {
  readonly symbol: string; readonly spotPrice?: number | null
  readonly activeRegimeSlice?: EventScenarioSlopeSlice | null; readonly pooledSlice?: EventScenarioSlopeSlice | null
  readonly byRegime?: Readonly<Record<string, EventScenarioSlopeSlice | null | undefined>> | null
  readonly expectedAbsMovePct?: number | null; readonly sigmaJPct?: number | null
  readonly preEventIvPctl?: number | null; readonly latestCotZ?: number | null
  readonly gexRegime?: string | null; readonly netGex?: number | null; readonly continuationRatePct?: number | null
}

export interface EventScenarioInput {
  readonly eventType: string; readonly eventTitle?: string | null; readonly country?: string | null
  readonly activeRegime?: EventScenarioRegimeKey | null
  readonly hotZ?: number; readonly inLineZ?: number; readonly coldZ?: number; readonly customZ?: number | null
  readonly rawPrint?: number | null; readonly consensus?: number | null; readonly sigmaPit?: number | null
  readonly assets: readonly EventScenarioAssetInput[]
}

export interface EventScenarioOutcome {
  readonly scenarioKey: ScenarioKey; readonly surpriseZ: number; readonly estD0Pct: number | null
  readonly estTargetPrice: number | null; readonly estPips: number | null; readonly impliedMoveRatio: number | null
  readonly volPricingTag: ScenarioVolPricingTag; readonly cotSqueezeFlag: ScenarioCotSqueezeFlag
  readonly gexAmplifierTag: ScenarioGexAmplifierTag; readonly slopeSource: ScenarioSlopeSource
  readonly sampleN: number; readonly lowSample: boolean; readonly displayOnly: true
}

export interface EventScenarioAssetRow {
  readonly symbol: string
  readonly canonicalSymbol: string
  readonly isFx: boolean
  readonly pipSize: number | null
  readonly spotPrice: number | null
  readonly slopeUsed: number | null
  readonly slopeSource: ScenarioSlopeSource
  readonly sampleN: number
  readonly regimeSampleN: number
  readonly pooledSampleN: number
  readonly lowSample: boolean
  readonly expectedAbsMovePct: number | null
  readonly preEventIvPctl: number | null
  readonly latestCotZ: number | null
  readonly continuationRatePct: number | null
  readonly hot: EventScenarioOutcome
  readonly inLine: EventScenarioOutcome
  readonly cold: EventScenarioOutcome
  readonly custom: EventScenarioOutcome | null
  readonly displayOnly: true
}

export interface EventScenarioResult {
  readonly eventType: string
  readonly eventTitle: string
  readonly country: string
  readonly activeRegime: string
  readonly hotZ: number
  readonly inLineZ: number
  readonly coldZ: number
  readonly customZ: number | null
  readonly rows: readonly EventScenarioAssetRow[]
  readonly probabilisticBoundaryId: string
  readonly probabilisticBoundaryEn: string
  readonly displayOnly: true
}

export interface ScenarioBookPosition {
  readonly id?: string
  readonly symbol: string
  readonly direction: "long" | "short" | "LONG" | "SHORT"
  readonly entryPrice?: number | null
  readonly positionSize?: number | null
  readonly contractMultiplier?: number | null
  readonly notionalValue?: number | null
  readonly notionalUsd?: number | null
  readonly accountEquityUsd?: number | null
  readonly accountEquityAtEntry?: number | null
  readonly riskAmount?: number | null
  readonly quoteToUsdRate?: number | null
}

export interface ScenarioPortfolioOptions {
  readonly accountEquityUsd?: number | null
  readonly spotPriceMap?: Readonly<Record<string, number>> | null
}

export interface ScenarioPositionImpact {
  readonly id: string | null
  readonly rawSymbol: string
  readonly canonicalSymbol: string
  readonly direction: "LONG" | "SHORT"
  readonly effectiveDirection: "LONG" | "SHORT"
  readonly notionalUsd: number
  readonly estD0Pct: number | null
  readonly estPnlUsd: number | null
  readonly estPnlPctEquity: number | null
  readonly covered: boolean
}

export interface ScenarioPortfolioBucketImpact {
  readonly scenarioKey: ScenarioKey
  readonly surpriseZ: number
  readonly totalPnlUsd: number
  readonly totalPnlPctEquity: number | null
  readonly coveredPositions: number
  readonly uncoveredSymbols: readonly string[]
  readonly byPosition: readonly ScenarioPositionImpact[]
}

export interface PortfolioEventScenarioImpact {
  readonly eventType: string
  readonly accountEquityUsd: number | null
  readonly totalOpenNotionalUsd: number
  readonly hot: ScenarioPortfolioBucketImpact
  readonly inLine: ScenarioPortfolioBucketImpact
  readonly cold: ScenarioPortfolioBucketImpact
  readonly custom: ScenarioPortfolioBucketImpact | null
  readonly displayOnly: true
}

const finiteNum = (v: number | null | undefined): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)
const posNum = (v: number | null | undefined): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null)
const nonNegInt = (v: number | null | undefined): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
const zeroSafe = (v: number): number => (Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v)
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export function resolveFxPipSize(symbol: string): number | null {
  const canonical = normalizeCrmSymbolWithSign(symbol).asset
  return CANONICAL_FX_PAIR_SET.has(canonical) ? (canonical.endsWith("JPY") ? 0.01 : 0.0001) : null
}

function targetPriceDecimals(canonical: string, spot: number, isFx: boolean): number {
  return isFx ? (canonical.endsWith("JPY") ? 3 : 5) : spot < 10 ? 4 : spot < 500 ? 3 : 2
}

function resolveGexPolarity(gexRegime?: string | null, netGex?: number | null): "NEG" | "POS" | "NEUTRAL" {
  const norm = (gexRegime ?? "").trim().toUpperCase()
  if (norm.includes("NEG") || norm.includes("SHORT")) return "NEG"
  if (norm.includes("POS") || norm.includes("LONG")) return "POS"
  const num = finiteNum(netGex)
  return num !== null && num < 0 ? "NEG" : num !== null && num > 0 ? "POS" : "NEUTRAL"
}

export function computeRawPrintToSurpriseZ(rawPrint: number, consensus: number, sigmaPit: number): number | null {
  if (!Number.isFinite(rawPrint) || !Number.isFinite(consensus) || !Number.isFinite(sigmaPit) || sigmaPit <= 1e-12) {
    return null
  }
  return zeroSafe(roundTo(clamp((rawPrint - consensus) / sigmaPit, -5, 5), 4))
}

function buildScenarioOutcome(
  p: {
    readonly canonicalSymbol: string; readonly isFx: boolean; readonly pipSize: number | null
    readonly spotPrice: number | null; readonly slopeUsed: number | null; readonly slopeSource: ScenarioSlopeSource
    readonly sampleN: number; readonly lowSample: boolean; readonly expectedAbsMovePct: number | null
    readonly preEventIvPctl: number | null; readonly latestCotZ: number | null; readonly gexPolarity: "NEG" | "POS" | "NEUTRAL"
  },
  scenarioKey: ScenarioKey,
  surpriseZ: number
): EventScenarioOutcome {
  const z = zeroSafe(roundTo(surpriseZ, 4))
  const estD0Pct = p.slopeUsed !== null ? zeroSafe(roundTo(p.slopeUsed * z, 3)) : null
  const rawDelta = p.spotPrice !== null && estD0Pct !== null ? p.spotPrice * (estD0Pct / 100) : null
  const estTargetPrice =
    p.spotPrice !== null && rawDelta !== null
      ? roundTo(p.spotPrice + rawDelta, targetPriceDecimals(p.canonicalSymbol, p.spotPrice, p.isFx))
      : null
  const estPips = p.pipSize !== null && rawDelta !== null ? zeroSafe(roundTo(rawDelta / p.pipSize, 1)) : null
  const impliedMoveRatio =
    estD0Pct !== null && p.expectedAbsMovePct !== null && p.expectedAbsMovePct > 1e-9
      ? zeroSafe(roundTo(Math.abs(estD0Pct) / p.expectedAbsMovePct, 3))
      : null
  const volPricingTag: ScenarioVolPricingTag =
    Math.abs(z) < 0.35 && p.preEventIvPctl !== null && p.preEventIvPctl >= 75
      ? "IV_CRUSH_RISK"
      : impliedMoveRatio !== null && impliedMoveRatio >= 1.15 ? "UNDERPRICED_VOL" : "FAIRLY_PRICED"
  const cotSqueezeFlag: ScenarioCotSqueezeFlag =
    estD0Pct !== null && Math.abs(estD0Pct) > 1e-9 && p.latestCotZ !== null && Math.abs(p.latestCotZ) >= 1.5
      ? p.latestCotZ * estD0Pct < 0 ? "SQUEEZE_RISK" : "CROWDED_TAILWIND"
      : "NEUTRAL"
  const gexAmplifierTag: ScenarioGexAmplifierTag =
    estD0Pct !== null && Math.abs(estD0Pct) > 1e-9
      ? p.gexPolarity === "NEG" ? "NEG_GAMMA_ACCEL" : p.gexPolarity === "POS" ? "POS_GAMMA_DAMPEN" : "NEUTRAL"
      : "NEUTRAL"
  return {
    scenarioKey, surpriseZ: z, estD0Pct, estTargetPrice, estPips, impliedMoveRatio,
    volPricingTag, cotSqueezeFlag, gexAmplifierTag, slopeSource: p.slopeSource,
    sampleN: p.sampleN, lowSample: p.lowSample, displayOnly: true
  }
}

export function computeEventScenarioPlaybook(input: EventScenarioInput): EventScenarioResult {
  const activeRegime = (input.activeRegime ?? "UNKNOWN").trim() || "UNKNOWN"
  const hotZ = clamp(finiteNum(input.hotZ) ?? SCENARIO_DEFAULT_HOT_Z, -5, 5)
  const inLineZ = clamp(finiteNum(input.inLineZ) ?? SCENARIO_DEFAULT_IN_LINE_Z, -5, 5)
  const coldZ = clamp(finiteNum(input.coldZ) ?? SCENARIO_DEFAULT_COLD_Z, -5, 5)
  const directCustom = finiteNum(input.customZ)
  const rawZ =
    directCustom !== null
      ? directCustom
      : input.rawPrint != null && input.consensus != null && input.sigmaPit != null
        ? computeRawPrintToSurpriseZ(input.rawPrint, input.consensus, input.sigmaPit)
        : null
  const customZ = rawZ !== null ? zeroSafe(roundTo(clamp(rawZ, -5, 5), 4)) : null

  const rows: EventScenarioAssetRow[] = input.assets.map((asset) => {
    const rawSym = asset.symbol.trim().toUpperCase()
    const canonicalSymbol = normalizeCrmSymbolWithSign(rawSym).asset
    const pipSize = resolveFxPipSize(canonicalSymbol)
    const isFx = pipSize !== null
    const spotPrice = posNum(asset.spotPrice)
    const regimeSlice = asset.activeRegimeSlice ?? (asset.byRegime ? asset.byRegime[activeRegime] ?? null : null)
    const pooledSlice = asset.pooledSlice ?? null
    const regimeSampleN = nonNegInt(regimeSlice?.n)
    const pooledSampleN = nonNegInt(pooledSlice?.n)
    const regimeSlope = finiteNum(regimeSlice?.reactionSlope ?? regimeSlice?.slope)
    const pooledSlope = finiteNum(pooledSlice?.reactionSlope ?? pooledSlice?.slope)
    const useRegime = regimeSampleN >= SCENARIO_MIN_REGIME_SAMPLE && regimeSlope !== null
    const slopeSource: ScenarioSlopeSource = useRegime ? "ACTIVE_REGIME" : "POOLED_FALLBACK"
    const slopeUsed = useRegime ? regimeSlope : (pooledSlope ?? regimeSlope)
    const sampleN = useRegime ? regimeSampleN : pooledSlope !== null ? pooledSampleN : regimeSampleN
    const lowSample = useRegime
      ? false
      : sampleN < SCENARIO_MIN_REGIME_SAMPLE || (regimeSlice != null && regimeSampleN < SCENARIO_MIN_REGIME_SAMPLE) || slopeUsed === null
    const sigmaJPct = posNum(asset.sigmaJPct)
    const expectedAbsMovePct =
      posNum(asset.expectedAbsMovePct) ?? (sigmaJPct !== null ? roundTo(sigmaJPct * DJKS_ABS_MOVE_FACTOR, 4) : null)
    const preEventIvPctl = finiteNum(asset.preEventIvPctl)
    const latestCotZ = finiteNum(asset.latestCotZ)
    const ctx = {
      canonicalSymbol, isFx, pipSize, spotPrice, slopeUsed, slopeSource, sampleN, lowSample,
      expectedAbsMovePct, preEventIvPctl, latestCotZ, gexPolarity: resolveGexPolarity(asset.gexRegime, asset.netGex)
    }
    return {
      symbol: rawSym, canonicalSymbol, isFx, pipSize, spotPrice, slopeUsed, slopeSource,
      sampleN, regimeSampleN, pooledSampleN, lowSample, expectedAbsMovePct, preEventIvPctl,
      latestCotZ, continuationRatePct: finiteNum(asset.continuationRatePct),
      hot: buildScenarioOutcome(ctx, "HOT", hotZ),
      inLine: buildScenarioOutcome(ctx, "IN_LINE", inLineZ),
      cold: buildScenarioOutcome(ctx, "COLD", coldZ),
      custom: customZ !== null ? buildScenarioOutcome(ctx, "CUSTOM", customZ) : null,
      displayOnly: true
    }
  })

  return {
    eventType: input.eventType.trim().toUpperCase(),
    eventTitle: (input.eventTitle ?? input.eventType).trim(),
    country: (input.country ?? "US").trim().toUpperCase(),
    activeRegime, hotZ: zeroSafe(roundTo(hotZ, 4)), inLineZ: zeroSafe(roundTo(inLineZ, 4)),
    coldZ: zeroSafe(roundTo(coldZ, 4)), customZ, rows,
    probabilisticBoundaryId: SCENARIO_PROBABILISTIC_BOUNDARY_ID,
    probabilisticBoundaryEn: SCENARIO_PROBABILISTIC_BOUNDARY_EN,
    displayOnly: true
  }
}

function resolvePositionNotionalUsd(pos: ScenarioBookPosition, spotPriceMap: Readonly<Record<string, number>>): number {
  const explicit = posNum(pos.notionalUsd) ?? posNum(pos.notionalValue)
  if (explicit !== null) return roundTo(explicit, 2)
  const entry = posNum(pos.entryPrice)
  const size = posNum(pos.positionSize)
  if (entry !== null && size !== null) {
    const rawUpper = pos.symbol.trim().toUpperCase()
    const explicitMult = posNum(pos.contractMultiplier)
    const mult = resolveCanonicalContractMultiplier(rawUpper, explicitMult)
    const isJpyInv = rawUpper === "6J1!" || rawUpper === "6J1" || rawUpper === "JPYUSD"
    const isCadInv = rawUpper === "6C1!" || rawUpper === "6C1" || rawUpper === "CADUSD"
    const isChfInv = rawUpper === "6S1!" || rawUpper === "6S1" || rawUpper === "CHFUSD"
    if ((isJpyInv || isCadInv) && entry < 1) return roundTo(entry * size * mult, 2)
    if (isJpyInv && explicitMult === null) return roundTo((size * mult) / entry, 2)
    if (isChfInv && (mult === 125_000 || (rawUpper === "CHFUSD" && entry > 1))) return roundTo(entry * size * mult, 2)
    return computeAutoFxNotionalUsd(rawUpper, entry, size, mult, pos.quoteToUsdRate, spotPriceMap)
  }
  const risk = posNum(pos.riskAmount)
  return risk !== null ? roundTo(risk * 20, 2) : 0
}

export function computePortfolioEventScenarioImpact(
  scenario: EventScenarioResult,
  openTrades: readonly ScenarioBookPosition[],
  options?: ScenarioPortfolioOptions
): PortfolioEventScenarioImpact {
  const rowBySymbol = new Map<string, EventScenarioAssetRow>()
  const spotMap: Record<string, number> = { ...(options?.spotPriceMap ?? {}) }
  for (const row of scenario.rows) {
    rowBySymbol.set(row.canonicalSymbol, row)
    if (row.spotPrice !== null && row.spotPrice > 0 && spotMap[row.canonicalSymbol] === undefined) {
      spotMap[row.canonicalSymbol] = row.spotPrice
    }
  }
  const explicitEquity = posNum(options?.accountEquityUsd)
  let accountEquityUsd = explicitEquity
  const trades = openTrades.map((pos) => {
    const rawSymbol = pos.symbol.trim().toUpperCase()
    const mapping = normalizeCrmSymbolWithSign(rawSymbol)
    const direction: "LONG" | "SHORT" = pos.direction.trim().toUpperCase() === "SHORT" ? "SHORT" : "LONG"
    const effSign = (direction === "SHORT" ? -1 : 1) * mapping.sign
    if (explicitEquity === null) {
      const posEq = posNum(pos.accountEquityUsd) ?? posNum(pos.accountEquityAtEntry)
      if (posEq !== null && (accountEquityUsd === null || posEq > accountEquityUsd)) accountEquityUsd = posEq
    }
    return {
      id: pos.id ?? null, rawSymbol, canonicalSymbol: mapping.asset, direction,
      effectiveDirection: (effSign < 0 ? "SHORT" : "LONG") as "LONG" | "SHORT",
      effSign, notionalUsd: resolvePositionNotionalUsd(pos, spotMap)
    }
  })
  const totalOpenNotionalUsd = roundTo(trades.reduce((acc, tr) => acc + tr.notionalUsd, 0), 2)

  const evalBucket = (
    scenarioKey: ScenarioKey,
    surpriseZ: number,
    pick: (row: EventScenarioAssetRow) => EventScenarioOutcome | null
  ): ScenarioPortfolioBucketImpact => {
    let totalPnl = 0
    let coveredPositions = 0
    const uncovered = new Set<string>()
    const byPosition: ScenarioPositionImpact[] = trades.map((tr) => {
      const row = rowBySymbol.get(tr.canonicalSymbol)
      const estD0Pct = row ? pick(row)?.estD0Pct ?? null : null
      const covered = estD0Pct !== null && tr.notionalUsd > 0
      const estPnlUsd = covered ? zeroSafe(roundTo(tr.effSign * tr.notionalUsd * (estD0Pct / 100), 2)) : null
      const estPnlPctEquity =
        estPnlUsd !== null && accountEquityUsd !== null ? zeroSafe(roundTo((estPnlUsd / accountEquityUsd) * 100, 3)) : null
      if (covered && estPnlUsd !== null) {
        coveredPositions += 1
        totalPnl += estPnlUsd
      } else uncovered.add(tr.canonicalSymbol)
      return {
        id: tr.id, rawSymbol: tr.rawSymbol, canonicalSymbol: tr.canonicalSymbol,
        direction: tr.direction, effectiveDirection: tr.effectiveDirection,
        notionalUsd: tr.notionalUsd, estD0Pct, estPnlUsd, estPnlPctEquity, covered
      }
    })
    const totalPnlUsd = zeroSafe(roundTo(totalPnl, 2))
    return {
      scenarioKey, surpriseZ, totalPnlUsd,
      totalPnlPctEquity: accountEquityUsd !== null ? zeroSafe(roundTo((totalPnlUsd / accountEquityUsd) * 100, 3)) : null,
      coveredPositions, uncoveredSymbols: Array.from(uncovered), byPosition
    }
  }

  return {
    eventType: scenario.eventType, accountEquityUsd, totalOpenNotionalUsd,
    hot: evalBucket("HOT", scenario.hotZ, (r) => r.hot),
    inLine: evalBucket("IN_LINE", scenario.inLineZ, (r) => r.inLine),
    cold: evalBucket("COLD", scenario.coldZ, (r) => r.cold),
    custom: scenario.customZ !== null ? evalBucket("CUSTOM", scenario.customZ, (r) => r.custom) : null,
    displayOnly: true
  }
}
