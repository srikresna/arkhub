import type { SeriesPoint } from "./watchCalcEngine"
import { pearsonCorr, QUANT_CORE_ASSETS, quantileSorted, roundTo } from "./watchQuantMatrix"

export interface RollingCorrPoint {
  readonly ts: string
  readonly value: number
}

export interface BestLagResult {
  readonly bestLag: number
  readonly bestCorr: number | null
  readonly lags: readonly { readonly lag: number; readonly corr: number | null; readonly n: number }[]
}

export type SeriesChangeMode = "pct" | "diff"
export type LeadLagStepUnit = "trading_days" | "weeks" | "calendar_days"

export interface LeadLagOptions {
  readonly maxLag?: number
  readonly rollWindowShort?: number
  readonly rollWindowLong?: number
  readonly modeA?: SeriesChangeMode
  readonly modeB?: SeriesChangeMode
  readonly seriesIdA?: string
  readonly seriesIdB?: string
}

export interface LeadLagPoint {
  readonly k: number
  readonly corr: number | null
  readonly n: number
  readonly se: number | null
  readonly crit95: number | null
  readonly critBonf95: number | null
  readonly pValue: number | null
  readonly bonfPValue: number | null
  readonly significant: boolean
}

export interface LeadLagBest {
  readonly k: number
  readonly corr: number | null
  readonly n: number
  readonly leader: "A" | "B" | "SYNC" | "NONE"
  readonly se: number | null
  readonly crit95: number | null
  readonly critBonf95: number | null
  readonly pValue: number | null
  readonly bonfPValue: number | null
  readonly significant: boolean
}

export interface LeadLagCrossCorrelationResult {
  readonly maxLag: number
  readonly modeA: SeriesChangeMode
  readonly modeB: SeriesChangeMode
  readonly stepUnit: LeadLagStepUnit
  readonly alignedObs: number
  readonly syncCorr: number | null
  readonly se: number | null
  readonly crit95: number | null
  readonly critBonf95: number | null
  readonly bestLag: LeadLagBest
  readonly lags: readonly LeadLagPoint[]
  readonly rolling60: readonly SeriesPoint[]
  readonly rolling252: readonly SeriesPoint[]
}

export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0
  const sign = z < 0 ? -1 : 1
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const a1 = 0.254829592
  const a2 = -0.284496736
  const a3 = 1.421413741
  const a4 = -1.453152027
  const a5 = 1.061405429
  const erf = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x)
  return 0.5 * (1 + sign * erf)
}

export function inverseNormalCdf(p: number): number {
  if (!Number.isFinite(p) || p <= 0) return -Infinity
  if (p >= 1) return Infinity
  if (p === 0.5) return 0

  const a1 = -3.969683028665376e1
  const a2 = 2.209460984245205e2
  const a3 = -2.759285104469687e2
  const a4 = 1.38357751867269e2
  const a5 = -3.066479806614716e1
  const a6 = 2.506628277459239

  const b1 = -5.447609879822406e1
  const b2 = 1.615858368580409e2
  const b3 = -1.556989798598866e2
  const b4 = 6.680131188771972e1
  const b5 = -1.328068155288572e1

  const c1 = -7.784894002430293e-3
  const c2 = -3.223964580411365e-1
  const c3 = -2.400758277161838
  const c4 = -2.549732539343734
  const c5 = 4.374664141464968
  const c6 = 2.938163982698783

  const d1 = 7.784695709041462e-3
  const d2 = 3.224671290700398e-1
  const d3 = 2.445134137142996
  const d4 = 3.754408661907416

  const pLow = 0.02425
  const pHigh = 1 - pLow

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (
      (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
    )
  }
  if (p <= pHigh) {
    const q = p - 0.5
    const r = q * q
    return (
      ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1)
    )
  }
  const q = Math.sqrt(-2 * Math.log(1 - p))
  return -(
    (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
    ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
  )
}

export interface PairCorrelationOptions {
  readonly stationary?: boolean
  readonly modeA?: SeriesChangeMode
  readonly modeB?: SeriesChangeMode
  readonly seriesIdA?: string
  readonly seriesIdB?: string
}

function buildAlignedPairArrays(
  seriesA: readonly SeriesPoint[],
  seriesB: readonly SeriesPoint[],
  options?: PairCorrelationOptions
): { readonly dates: string[]; readonly xs: number[]; readonly ys: number[] } {
  const mapA = new Map<string, number>()
  for (const [ts, v] of seriesA) if (Number.isFinite(v)) mapA.set(ts.slice(0, 10), v)
  const mapB = new Map<string, number>()
  for (const [ts, v] of seriesB) if (Number.isFinite(v)) mapB.set(ts.slice(0, 10), v)
  const commonDates: string[] = []
  for (const d of mapA.keys()) if (mapB.has(d)) commonDates.push(d)
  commonDates.sort()

  const stationary = options?.stationary ?? true
  if (!stationary) {
    return {
      dates: commonDates,
      xs: commonDates.map((d) => mapA.get(d)!),
      ys: commonDates.map((d) => mapB.get(d)!)
    }
  }

  const modeA: SeriesChangeMode = options?.modeA ?? detectSeriesChangeMode(seriesA, options?.seriesIdA)
  const modeB: SeriesChangeMode = options?.modeB ?? detectSeriesChangeMode(seriesB, options?.seriesIdB)
  const dates: string[] = []
  const xs: number[] = []
  const ys: number[] = []

  for (let i = 1; i < commonDates.length; i += 1) {
    const prevDate = commonDates[i - 1]!
    const currDate = commonDates[i]!
    const prevA = mapA.get(prevDate)!
    const currA = mapA.get(currDate)!
    const prevB = mapB.get(prevDate)!
    const currB = mapB.get(currDate)!
    const da =
      modeA === "pct"
        ? Math.abs(prevA) > 1e-12
          ? ((currA - prevA) / Math.abs(prevA)) * 100
          : Number.NaN
        : currA - prevA
    const db =
      modeB === "pct"
        ? Math.abs(prevB) > 1e-12
          ? ((currB - prevB) / Math.abs(prevB)) * 100
          : Number.NaN
        : currB - prevB
    if (Number.isFinite(da) && Number.isFinite(db)) {
      dates.push(currDate)
      xs.push(da)
      ys.push(db)
    }
  }
  return { dates, xs, ys }
}

export function computeRollingCorrelation(
  seriesA: readonly SeriesPoint[],
  seriesB: readonly SeriesPoint[],
  window = 60,
  options?: PairCorrelationOptions
): RollingCorrPoint[] {
  const w = Math.max(5, Math.min(504, Math.floor(window)))
  const { dates, xs, ys } = buildAlignedPairArrays(seriesA, seriesB, options)
  if (dates.length < w) return []
  const out: RollingCorrPoint[] = []
  for (let i = w - 1; i < dates.length; i += 1) {
    const r = pearsonCorr(xs.slice(i - w + 1, i + 1), ys.slice(i - w + 1, i + 1))
    if (r !== null) out.push({ ts: dates[i]!, value: roundTo(r, 4) })
  }
  return out
}

export function computeBestLagCorrelation(
  seriesA: readonly SeriesPoint[],
  seriesB: readonly SeriesPoint[],
  maxLag = 20,
  options?: PairCorrelationOptions
): BestLagResult {
  const m = Math.max(1, Math.min(60, Math.floor(maxLag)))
  const { dates, xs, ys } = buildAlignedPairArrays(seriesA, seriesB, options)

  const lags: { readonly lag: number; readonly corr: number | null; readonly n: number }[] = []
  let bestLag = 0
  let bestCorr: number | null = null
  let bestAbs = -1

  for (let lag = -m; lag <= m; lag += 1) {
    const xa: number[] = []
    const yb: number[] = []
    for (let i = 0; i < dates.length; i += 1) {
      const j = i + lag
      if (j >= 0 && j < dates.length) {
        xa.push(xs[i]!)
        yb.push(ys[j]!)
      }
    }
    const r = xa.length >= 10 ? pearsonCorr(xa, yb) : null
    const rounded = r !== null ? roundTo(r, 4) : null
    lags.push({ lag, corr: rounded, n: xa.length })
    if (rounded !== null && Math.abs(rounded) > bestAbs) {
      bestAbs = Math.abs(rounded)
      bestLag = lag
      bestCorr = rounded
    }
  }

  return { bestLag, bestCorr, lags }
}

const LEAD_LAG_PCT_SERIES_IDS = new Set<string>([
  "FRED:CPIAUCSL",
  "FRED:CPILFESL",
  "FRED:PCEPILFE",
  "FRED:PPIFIS",
  "FRED:PAYEMS",
  "FRED:WRESBAL",
  "FRED:ECBASSETSW",
  "FRED:JPNASSETS",
  "FRED:WALCL",
  "FRED:M2SL",
  "FRED:INDPRO",
  "FRED:RSAFS",
  "FRED:TOTBKCR",
  "FRED:TOTLL",
  "FRED:DEXUSEU",
  "FRED:DEXJPUS",
  "FRED:DEXUSUK",
  "FRED:DEXCHUS",
  "FRED:DTWEXBGS",
  "FRED:DCOILWTICO",
  "FRED:DCOILBRENTEU",
  "GLOBAL:G3_USD_LIQ",
  "FISCAL:TGA_DAILY",
  "FISCAL:DEBT_TOTAL",
  "NET_LIQ",
  "DXY_DAILY",
  "OIL_CL1",
  "BOC:BALANCE_SHEET_TOTAL",
  "RBA:BALANCE_SHEET_TOTAL",
  "SNB:BALANCE_SHEET_TOTAL",
  "RBNZ:BALANCE_SHEET_TOTAL",
  "RBA:ES_BALANCES",
  "SNB:SIGHT_DEPOSITS_TOTAL",
  "SNB:SIGHT_DEPOSITS_DOMESTIC",
  "BOC:BCPI_TOTAL",
  "BOC:BCPI_ENERGY",
  "BOC:BCPI_EX_ENERGY",
  "RBA:ICP_TOTAL_USD",
  "RBA:ICP_BULK_USD",
  "RBA:ICP_BASE_USD",
  "RBA:ICP_RURAL_USD",
  "RBA:TWI",
  "RBNZ:COMMODITY_TOT_IDX",
  "RBNZ:FX_RESERVES_NZD",
  "SNB:FX_RESERVES_CHF"
])

const CRYPTO_SYMBOL_SET = new Set<string>([
  "BTC",
  "ETH",
  "SOL",
  "BTCUSD",
  "ETHUSD",
  "SOLUSD",
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "XRPUSD",
  "BNBUSD",
  "ADAUSD",
  "DOGEUSD"
])

function isCryptoSeriesId(seriesId?: string): boolean {
  if (!seriesId) return false
  const upper = seriesId.trim().toUpperCase()
  if (upper.startsWith("CRYPTO:")) return true
  const stripped = upper.startsWith("PRICE:") ? upper.slice(6) : upper
  return CRYPTO_SYMBOL_SET.has(stripped)
}

function isWeekendIsoDate(dateIso: string): boolean {
  const ms = Date.parse(`${dateIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return false
  const day = new Date(ms).getUTCDay()
  return day === 0 || day === 6
}

function detectStepUnit(dates: readonly string[], bothCrypto: boolean): LeadLagStepUnit {
  if (dates.length < 2) return bothCrypto ? "calendar_days" : "trading_days"
  const gaps: number[] = []
  let hasWeekend = false
  for (let i = 0; i < dates.length; i += 1) {
    if (bothCrypto && isWeekendIsoDate(dates[i]!)) hasWeekend = true
    if (i > 0) {
      const prevMs = Date.parse(`${dates[i - 1]!.slice(0, 10)}T00:00:00Z`)
      const currMs = Date.parse(`${dates[i]!.slice(0, 10)}T00:00:00Z`)
      if (Number.isFinite(prevMs) && Number.isFinite(currMs) && currMs > prevMs) {
        gaps.push((currMs - prevMs) / 86_400_000)
      }
    }
  }
  gaps.sort((a, b) => a - b)
  const medianGap = quantileSorted(gaps, 0.5)
  if (medianGap !== null && medianGap >= 5) return "weeks"
  if (bothCrypto && hasWeekend) return "calendar_days"
  return "trading_days"
}

const LEAD_LAG_DIFF_SERIES_IDS = new Set<string>([
  "BAA_AAA",
  "FRED:DBAA",
  "FRED:DAAA",
  "FRED:BAA10Y"
])

export function detectSeriesChangeMode(
  points: readonly SeriesPoint[],
  seriesId?: string
): SeriesChangeMode {
  if (seriesId) {
    const trimmed = seriesId.trim().toUpperCase()
    if (LEAD_LAG_DIFF_SERIES_IDS.has(trimmed)) return "diff"
    if (trimmed.startsWith("PRICE:")) return "pct"
    if (LEAD_LAG_PCT_SERIES_IDS.has(trimmed)) return "pct"
    if (
      trimmed.endsWith(":BALANCE_SHEET_TOTAL") ||
      trimmed.startsWith("BOC:BCPI_") ||
      trimmed.startsWith("RBA:ICP_") ||
      trimmed.includes("FX_RESERVES")
    ) {
      return "pct"
    }
    if ((QUANT_CORE_ASSETS as readonly string[]).includes(trimmed)) return "pct"
    if (trimmed.includes(":")) return "diff"
  }
  let minVal = Infinity
  let hasFinite = false
  for (const [, v] of points) {
    if (!Number.isFinite(v)) continue
    hasFinite = true
    if (v < minVal) minVal = v
  }
  if (!hasFinite || minVal <= 0) return "diff"
  return "pct"
}

function computeLagStats(
  corr: number | null,
  n: number,
  numTests: number,
  zBonf: number
): {
  readonly se: number | null
  readonly crit95: number | null
  readonly critBonf95: number | null
  readonly pValue: number | null
  readonly bonfPValue: number | null
  readonly significant: boolean
} {
  if (n <= 0) {
    return {
      se: null,
      crit95: null,
      critBonf95: null,
      pValue: null,
      bonfPValue: null,
      significant: false
    }
  }
  const sqrtN = Math.sqrt(n)
  const seRaw = 1 / sqrtN
  const crit95Raw = 1.96 / sqrtN
  const critBonf95Raw = zBonf / sqrtN
  if (corr === null || !Number.isFinite(corr)) {
    return {
      se: roundTo(seRaw, 4),
      crit95: roundTo(crit95Raw, 4),
      critBonf95: roundTo(critBonf95Raw, 4),
      pValue: null,
      bonfPValue: null,
      significant: false
    }
  }
  const zStat = Math.abs(corr) * sqrtN
  const pRaw = Math.max(0, Math.min(1, 2 * (1 - normalCdf(zStat))))
  const bonfPRaw = Math.min(1, pRaw * numTests)
  const significant = n >= 30 && Math.abs(corr) >= critBonf95Raw
  return {
    se: roundTo(seRaw, 4),
    crit95: roundTo(crit95Raw, 4),
    critBonf95: roundTo(critBonf95Raw, 4),
    pValue: roundTo(pRaw, 6),
    bonfPValue: roundTo(bonfPRaw, 6),
    significant
  }
}

export function computeLeadLagCrossCorrelation(
  pointsA: readonly SeriesPoint[],
  pointsB: readonly SeriesPoint[],
  options: LeadLagOptions = {}
): LeadLagCrossCorrelationResult {
  const maxLag = Math.max(1, Math.min(60, Math.floor(options.maxLag ?? 20)))
  const rollWindowShort = Math.max(5, Math.min(504, Math.floor(options.rollWindowShort ?? 60)))
  const rollWindowLong = Math.max(10, Math.min(1008, Math.floor(options.rollWindowLong ?? 252)))
  const modeA: SeriesChangeMode = options.modeA ?? detectSeriesChangeMode(pointsA, options.seriesIdA)
  const modeB: SeriesChangeMode = options.modeB ?? detectSeriesChangeMode(pointsB, options.seriesIdB)
  const bothCrypto = isCryptoSeriesId(options.seriesIdA) && isCryptoSeriesId(options.seriesIdB)

  const mapA = new Map<string, number>()
  for (const [ts, v] of [...pointsA].sort((x, y) => x[0].localeCompare(y[0]))) {
    const d = ts.slice(0, 10)
    if (!Number.isFinite(v)) continue
    if (!bothCrypto && isWeekendIsoDate(d)) continue
    mapA.set(d, v)
  }
  const mapB = new Map<string, number>()
  for (const [ts, v] of [...pointsB].sort((x, y) => x[0].localeCompare(y[0]))) {
    const d = ts.slice(0, 10)
    if (!Number.isFinite(v)) continue
    if (!bothCrypto && isWeekendIsoDate(d)) continue
    mapB.set(d, v)
  }

  const commonDates: string[] = []
  for (const d of mapA.keys()) {
    if (mapB.has(d)) commonDates.push(d)
  }
  commonDates.sort()

  const stepUnit = detectStepUnit(commonDates, bothCrypto)

  const retDates: string[] = []
  const retA: number[] = []
  const retB: number[] = []

  for (let i = 1; i < commonDates.length; i += 1) {
    const prevDate = commonDates[i - 1]!
    const currDate = commonDates[i]!
    const prevA = mapA.get(prevDate)!
    const currA = mapA.get(currDate)!
    const prevB = mapB.get(prevDate)!
    const currB = mapB.get(currDate)!

    let da: number
    if (modeA === "pct") {
      if (Math.abs(prevA) <= 1e-12) continue
      da = ((currA - prevA) / Math.abs(prevA)) * 100
    } else {
      da = currA - prevA
    }

    let db: number
    if (modeB === "pct") {
      if (Math.abs(prevB) <= 1e-12) continue
      db = ((currB - prevB) / Math.abs(prevB)) * 100
    } else {
      db = currB - prevB
    }

    if (Number.isFinite(da) && Number.isFinite(db)) {
      retDates.push(currDate)
      retA.push(da)
      retB.push(db)
    }
  }

  const nObs = retDates.length
  const numTests = 2 * maxLag + 1
  const zBonf = inverseNormalCdf(1 - 0.025 / numTests)
  const lags: LeadLagPoint[] = []
  let syncPoint: LeadLagPoint | null = null
  let bestPoint: LeadLagPoint | null = null
  let bestAbs = -1

  for (let k = -maxLag; k <= maxLag; k += 1) {
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i < nObs; i += 1) {
      const j = i + k
      if (j >= 0 && j < nObs) {
        xs.push(retA[i]!)
        ys.push(retB[j]!)
      }
    }
    const r = xs.length >= 10 ? pearsonCorr(xs, ys) : null
    const rounded = r !== null ? roundTo(r, 4) : null
    const stats = computeLagStats(r, xs.length, numTests, zBonf)
    const pt: LeadLagPoint = {
      k,
      corr: rounded,
      n: xs.length,
      se: stats.se,
      crit95: stats.crit95,
      critBonf95: stats.critBonf95,
      pValue: stats.pValue,
      bonfPValue: stats.bonfPValue,
      significant: stats.significant
    }
    lags.push(pt)

    if (k === 0) {
      syncPoint = pt
    }

    if (rounded !== null && xs.length >= 30) {
      const absR = Math.abs(rounded)
      const isBetter =
        bestPoint === null ||
        absR > bestAbs + 1e-9 ||
        (Math.abs(absR - bestAbs) <= 1e-9 && Math.abs(k) < Math.abs(bestPoint.k))
      if (isBetter) {
        bestAbs = absR
        bestPoint = pt
      }
    }
  }

  const chosenBest =
    bestPoint ??
    syncPoint ?? {
      k: 0,
      corr: null,
      n: 0,
      se: null,
      crit95: null,
      critBonf95: null,
      pValue: null,
      bonfPValue: null,
      significant: false
    }

  const leader: LeadLagBest["leader"] =
    !chosenBest.significant || chosenBest.corr === null
      ? "NONE"
      : chosenBest.k === 0
        ? "SYNC"
        : chosenBest.k > 0
          ? "A"
          : "B"

  const topStats = computeLagStats(null, nObs, numTests, zBonf)

  const computeRolling = (w: number): SeriesPoint[] => {
    if (nObs < w) return []
    const out: SeriesPoint[] = []
    for (let i = w - 1; i < nObs; i += 1) {
      const r = pearsonCorr(retA.slice(i - w + 1, i + 1), retB.slice(i - w + 1, i + 1))
      if (r !== null) out.push([retDates[i]!, roundTo(r, 4)] as const)
    }
    return out
  }

  return {
    maxLag,
    modeA,
    modeB,
    stepUnit,
    alignedObs: nObs,
    syncCorr: syncPoint?.corr ?? null,
    se: topStats.se,
    crit95: topStats.crit95,
    critBonf95: topStats.critBonf95,
    bestLag: {
      k: chosenBest.k,
      corr: chosenBest.corr,
      n: chosenBest.n,
      leader,
      se: chosenBest.se,
      crit95: chosenBest.crit95,
      critBonf95: chosenBest.critBonf95,
      pValue: chosenBest.pValue,
      bonfPValue: chosenBest.bonfPValue,
      significant: chosenBest.significant
    },
    lags,
    rolling60: computeRolling(rollWindowShort),
    rolling252: computeRolling(rollWindowLong)
  }
}
