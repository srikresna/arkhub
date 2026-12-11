export type PodShopRiskGate = "FULL_SIZE" | "HALF_SIZE" | "LOCKOUT"

export interface PodShopOpenRiskLeg {
  readonly symbol: string
  readonly direction: "LONG" | "SHORT"
  readonly liveStopRiskR: number
}

export interface PodShopCircuitBreakerInput {
  readonly realizedRToday: number
  readonly unrealizedMtmR: number
  readonly peakRToday?: number | null
  readonly consecutiveLosses: number
  readonly openLegs: readonly PodShopOpenRiskLeg[]
  readonly corr252d?: Readonly<Record<string, Readonly<Record<string, number>>>> | null
  readonly corr60d?: Readonly<Record<string, Readonly<Record<string, number>>>> | null
  readonly vixLevel?: number | null
  readonly negGammaRegime?: boolean
  readonly meucciNeff?: number | null
}

export interface PodShopCircuitBreakerResult {
  readonly ddEffR: number
  readonly correlatedOpenHeatR: number
  readonly naiveOpenHeatR: number
  readonly totalStressR: number
  readonly givebackTriggered: boolean
  readonly riskScalar: 1 | 0.5 | 0
  readonly gate: PodShopRiskGate
  readonly reasons: readonly string[]
}

export type IntradayAssetArchetype =
  | "US_INDICES"
  | "GOLD"
  | "SILVER"
  | "COPPER"
  | "PGM_METALS"
  | "ENERGY"
  | "FX"
  | "CRYPTO"

const DEFAULT_RISK_ON_SET = new Set([
  "ES1", "NQ1", "YM1", "RTY1", "SPY", "QQQ", "IWM", "RSP",
  "BTCUSD", "ETHUSD", "SOLUSD", "AUDJPY", "AUDUSD", "HG1", "CL1", "BZ1"
])
const DEFAULT_USD_SAFE_SET = new Set(["DXY", "UUP", "USDCHF", "USDJPY"])

function defaultPairCorr(a: string, b: string): number {
  if (a === b) return 1.0
  const aOn = DEFAULT_RISK_ON_SET.has(a)
  const bOn = DEFAULT_RISK_ON_SET.has(b)
  const aUsd = DEFAULT_USD_SAFE_SET.has(a)
  const bUsd = DEFAULT_USD_SAFE_SET.has(b)
  if (aOn && bOn) return 0.65
  if (aUsd && bUsd) return 0.65
  if ((aOn && bUsd) || (aUsd && bOn)) return -0.60
  return 0.25
}

function lookupBlendedCorr(
  a: string,
  b: string,
  corr252d: Readonly<Record<string, Readonly<Record<string, number>>>> | null | undefined,
  corr60d: Readonly<Record<string, Readonly<Record<string, number>>>> | null | undefined,
  tailStressActive: boolean
): number {
  if (a === b) return 1.0
  const c252 = corr252d?.[a]?.[b] ?? corr252d?.[b]?.[a]
  const c60 = corr60d?.[a]?.[b] ?? corr60d?.[b]?.[a]
  let blended: number
  if (typeof c252 === "number" && Number.isFinite(c252) && typeof c60 === "number" && Number.isFinite(c60)) {
    blended = 0.5 * c252 + 0.5 * c60
  } else if (typeof c60 === "number" && Number.isFinite(c60)) {
    blended = c60
  } else if (typeof c252 === "number" && Number.isFinite(c252)) {
    blended = c252
  } else {
    blended = defaultPairCorr(a, b)
  }
  if (tailStressActive) {
    const mag = Math.min(0.95, Math.abs(blended) + 0.15)
    blended = blended >= 0 ? mag : -mag
  }
  return Math.max(-0.95, Math.min(0.95, blended))
}

export function computePodShopDailyCircuitBreaker(
  input: PodShopCircuitBreakerInput
): PodShopCircuitBreakerResult {
  const realized = Number.isFinite(input.realizedRToday) ? input.realizedRToday : 0
  const unreal = Number.isFinite(input.unrealizedMtmR) ? input.unrealizedMtmR : 0
  const ddEff = realized + Math.min(0, unreal)

  const legs = input.openLegs
    .filter((l) => Number.isFinite(l.liveStopRiskR) && l.liveStopRiskR > 0)
    .map((l) => ({
      symbol: l.symbol.trim().toUpperCase(),
      signedR: (l.direction === "SHORT" ? -1 : 1) * l.liveStopRiskR
    }))

  const tailStress = Boolean(
    input.negGammaRegime || (typeof input.vixLevel === "number" && Number.isFinite(input.vixLevel) && input.vixLevel > 25)
  )

  let quadSum = 0
  let naiveSq = 0
  for (let i = 0; i < legs.length; i += 1) {
    const li = legs[i]!
    naiveSq += li.signedR * li.signedR
    for (let j = 0; j < legs.length; j += 1) {
      const lj = legs[j]!
      const rho = lookupBlendedCorr(li.symbol, lj.symbol, input.corr252d, input.corr60d, tailStress)
      quadSum += li.signedR * lj.signedR * rho
    }
  }

  const hCorr = Math.sqrt(Math.max(0, quadSum))
  const naiveHeat = Math.sqrt(Math.max(0, naiveSq))
  const totalStress = Math.max(0, -ddEff) + hCorr

  const peak = typeof input.peakRToday === "number" && Number.isFinite(input.peakRToday) ? input.peakRToday : null
  const givebackTriggered = peak !== null && peak >= 2.0 && peak - ddEff >= 1.0
  const losses = Math.max(0, Math.floor(input.consecutiveLosses || 0))
  const neff = typeof input.meucciNeff === "number" && Number.isFinite(input.meucciNeff) ? input.meucciNeff : null

  const reasons: string[] = []
  let gate: PodShopRiskGate = "FULL_SIZE"
  let riskScalar: 1 | 0.5 | 0 = 1

  if (ddEff <= -2.0) reasons.push("DAILY_DD_LOCKOUT_2R")
  if (totalStress >= 3.5) reasons.push("TOTAL_STRESS_LOCKOUT_3_5R")
  if (losses >= 3) reasons.push("THREE_CONSECUTIVE_LOSSES")

  if (reasons.length > 0) {
    gate = "LOCKOUT"
    riskScalar = 0
  } else {
    if (ddEff <= -1.5) reasons.push("DAILY_DD_HALF_1_5R")
    if (totalStress >= 2.5) reasons.push("TOTAL_STRESS_HALF_2_5R")
    if (losses >= 2) reasons.push("TWO_CONSECUTIVE_LOSSES")
    if (neff !== null && neff < 1.5 && legs.length >= 2) reasons.push("MEUCCI_NEFF_CONCENTRATED")
    if (givebackTriggered) reasons.push("TRAILING_PROFIT_GIVEBACK")
    if (reasons.length > 0) {
      gate = "HALF_SIZE"
      riskScalar = 0.5
    }
  }

  return {
    ddEffR: Math.round(ddEff * 100) / 100,
    correlatedOpenHeatR: Math.round(hCorr * 100) / 100,
    naiveOpenHeatR: Math.round(naiveHeat * 100) / 100,
    totalStressR: Math.round(totalStress * 100) / 100,
    givebackTriggered,
    riskScalar,
    gate,
    reasons
  }
}

export function resolveAssetArchetype(symbol: string): IntradayAssetArchetype {
  const s = symbol.trim().toUpperCase()
  if (["ES1", "NQ1", "YM1", "RTY1", "US500", "US100", "US30", "SPY", "QQQ", "IWM", "RSP", "DIA"].includes(s)) {
    return "US_INDICES"
  }
  if (["XAUUSD", "GC1", "XAUEUR", "GLD"].includes(s)) return "GOLD"
  if (["XAGUSD", "SI1", "XAGEUR", "SLV"].includes(s)) return "SILVER"
  if (["HG1", "XCUUSD", "CPER"].includes(s)) return "COPPER"
  if (["XPTUSD", "PL1", "XPDUSD", "PA1", "PPLT", "PALL"].includes(s)) return "PGM_METALS"
  if (["CL1", "BZ1", "NG1", "RB1", "HO1", "USO", "BNO", "UGA"].includes(s)) return "ENERGY"
  if (["BTCUSD", "ETHUSD", "SOLUSD", "BTC", "ETH", "SOL"].includes(s)) return "CRYPTO"
  return "FX"
}
