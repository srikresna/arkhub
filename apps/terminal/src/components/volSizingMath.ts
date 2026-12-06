import type { AssetImpactItem } from "@/lib/api"

export interface OhlcBar {
  readonly ts: string
  readonly open?: number | null
  readonly high: number
  readonly low: number
  readonly close: number
}

export type AtrMethod = "wilder_tr" | "canonical_atr" | "close_only_proxy"

export type CryptoCapMode =
  | "NONE"
  | "CRYPTO_VETO"
  | "CRYPTO_HEADWIND_CAP"
  | "CRYPTO_MIXED_WAIT"
  | "CRYPTO_VOL_SCALED"

export interface VolSizingMetrics {
  readonly latestClose: number
  readonly annDays: number
  readonly realizedVol20dPct: number
  readonly atr14: number
  readonly atr14Pct: number
  readonly atrMethod: AtrMethod
  readonly stop1RPct: number
  readonly stop1RPrice: number
  readonly targetVolPct: number
  readonly rawVolScale: number
  readonly effectiveMultiplier: number
  readonly maxShortCap: number | null
  readonly capMode: CryptoCapMode
  readonly isCrypto: boolean
  readonly vetoActive: boolean
}

export interface ComputeVolSizingInput {
  readonly asset: AssetImpactItem
  readonly pricePoints: readonly (readonly [string, number])[]
  readonly ohlcBars?: readonly OhlcBar[] | null
  readonly liveVerdict?: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly riskGateOverridden?: boolean
}

function computeWilderTrueRangeAtr14(bars: readonly OhlcBar[]): number | null {
  const clean = bars
    .filter(
      (b) =>
        Number.isFinite(b.high) &&
        Number.isFinite(b.low) &&
        Number.isFinite(b.close) &&
        b.high >= b.low &&
        b.low > 0 &&
        b.close > 0
    )
    .map((b) => ({ ...b, ts: b.ts.slice(0, 10) }))
    .sort((a, b) => a.ts.localeCompare(b.ts))

  if (clean.length < 15) return null

  const trs: number[] = []
  for (let i = 1; i < clean.length; i += 1) {
    const cur = clean[i]
    const prevClose = clean[i - 1].close
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prevClose),
      Math.abs(cur.low - prevClose)
    )
    if (Number.isFinite(tr) && tr >= 0) {
      trs.push(tr)
    }
  }
  if (trs.length < 14) return null

  let atr = trs.slice(0, 14).reduce((s, v) => s + v, 0) / 14
  for (let i = 14; i < trs.length; i += 1) {
    atr = (atr * 13 + trs[i]) / 14
  }
  return Number.isFinite(atr) && atr > 0 ? atr : null
}

function computeCloseOnlyWilderRange14(closes: readonly number[]): number {
  if (closes.length < 2) return 0
  const diffs: number[] = []
  for (let i = 1; i < closes.length; i += 1) {
    const diff = Math.abs(closes[i] - closes[i - 1])
    if (Number.isFinite(diff)) diffs.push(diff)
  }
  if (diffs.length === 0) return 0
  if (diffs.length < 14) {
    return diffs.reduce((s, d) => s + d, 0) / diffs.length
  }
  let rma = diffs.slice(0, 14).reduce((s, d) => s + d, 0) / 14
  for (let i = 14; i < diffs.length; i += 1) {
    rma = (rma * 13 + diffs[i]) / 14
  }
  return rma
}

export function computeVolSizingMetrics({
  asset,
  pricePoints,
  ohlcBars,
  liveVerdict,
  riskGateOverridden = false
}: ComputeVolSizingInput): VolSizingMetrics | null {
  const clean = pricePoints
    .filter((p) => Number.isFinite(p[1]) && p[1] > 0)
    .map((p) => [p[0].slice(0, 10), p[1]] as const)
    .sort((a, b) => a[0].localeCompare(b[0]))

  const candidateBars = ohlcBars && ohlcBars.length > 0 ? ohlcBars : (asset.price_eod?.ohlc_30d ?? null)
  const barCloses =
    candidateBars && candidateBars.length > 0
      ? candidateBars
          .filter((b) => Number.isFinite(b.close) && b.close > 0)
          .map((b) => [b.ts.slice(0, 10), b.close] as const)
          .sort((a, b) => a[0].localeCompare(b[0]))
      : []

  const series = clean.length >= 16 ? clean : barCloses
  if (series.length < 16) return null

  const latestClose = series[series.length - 1][1]
  const isCrypto = asset.group === "CRYPTO" || Boolean(asset.crypto_risk_context)
  const annDays = isCrypto ? 365 : 252

  const simpleReturns: number[] = []
  const startIdx = Math.max(1, series.length - 20)
  for (let i = startIdx; i < series.length; i += 1) {
    const prev = series[i - 1][1]
    const cur = series[i][1]
    if (prev > 0 && cur > 0) {
      simpleReturns.push(cur / prev - 1)
    }
  }

  const mean =
    simpleReturns.length > 0
      ? simpleReturns.reduce((s, r) => s + r, 0) / simpleReturns.length
      : 0
  const variance =
    simpleReturns.length > 1
      ? simpleReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / (simpleReturns.length - 1)
      : 0
  const realizedVol20dPct = Math.sqrt(Math.max(0, variance) * annDays) * 100

  let atr14 = 0
  let atrMethod: AtrMethod = "close_only_proxy"

  const wilderTr = candidateBars ? computeWilderTrueRangeAtr14(candidateBars) : null
  const canonicalAtr =
    typeof asset.price_eod?.atr_14 === "number" &&
    Number.isFinite(asset.price_eod.atr_14) &&
    asset.price_eod.atr_14 > 0
      ? asset.price_eod.atr_14
      : null

  if (wilderTr !== null) {
    atr14 = wilderTr
    atrMethod = "wilder_tr"
  } else if (canonicalAtr !== null) {
    atr14 = canonicalAtr
    atrMethod = "canonical_atr"
  } else {
    atr14 = computeCloseOnlyWilderRange14(series.map((p) => p[1]))
    atrMethod = "close_only_proxy"
  }

  const atr14Pct = latestClose > 0 ? (atr14 / latestClose) * 100 : 0
  const stop1RPct = atr14Pct * 1.5
  const stop1RPrice = atr14 * 1.5

  const ctx = asset.crypto_risk_context ?? null
  const verdict = liveVerdict ?? asset.verdict
  const vetoActive = Boolean(ctx?.veto_active) && !riskGateOverridden

  if (isCrypto) {
    const targetVolPct =
      typeof ctx?.target_vol_pct === "number" && Number.isFinite(ctx.target_vol_pct) && ctx.target_vol_pct > 0
        ? ctx.target_vol_pct
        : 40
    const volFloorPct = 5
    const rawVolScale = Math.max(0, Math.min(1.0, targetVolPct / Math.max(realizedVol20dPct, volFloorPct)))
    const hardShortLimit =
      typeof ctx?.headwind_max_short_scale === "number" &&
      Number.isFinite(ctx.headwind_max_short_scale) &&
      ctx.headwind_max_short_scale > 0
        ? Math.min(0.25, ctx.headwind_max_short_scale)
        : 0.25
    const volScaledShortCap = Math.min(hardShortLimit, hardShortLimit * rawVolScale)

    if (vetoActive) {
      return {
        latestClose,
        annDays,
        realizedVol20dPct,
        atr14,
        atr14Pct,
        atrMethod,
        stop1RPct,
        stop1RPrice,
        targetVolPct,
        rawVolScale,
        effectiveMultiplier: 0,
        maxShortCap: 0,
        capMode: "CRYPTO_VETO",
        isCrypto: true,
        vetoActive: true
      }
    }

    if (verdict === "HEADWIND") {
      return {
        latestClose,
        annDays,
        realizedVol20dPct,
        atr14,
        atr14Pct,
        atrMethod,
        stop1RPct,
        stop1RPrice,
        targetVolPct,
        rawVolScale,
        effectiveMultiplier: volScaledShortCap,
        maxShortCap: volScaledShortCap,
        capMode: "CRYPTO_HEADWIND_CAP",
        isCrypto: true,
        vetoActive: false
      }
    }

    if (verdict === "MIXED") {
      return {
        latestClose,
        annDays,
        realizedVol20dPct,
        atr14,
        atr14Pct,
        atrMethod,
        stop1RPct,
        stop1RPrice,
        targetVolPct,
        rawVolScale,
        effectiveMultiplier: 0,
        maxShortCap: null,
        capMode: "CRYPTO_MIXED_WAIT",
        isCrypto: true,
        vetoActive: false
      }
    }

    return {
      latestClose,
      annDays,
      realizedVol20dPct,
      atr14,
      atr14Pct,
      atrMethod,
      stop1RPct,
      stop1RPrice,
      targetVolPct,
      rawVolScale,
      effectiveMultiplier: rawVolScale,
      maxShortCap: null,
      capMode: "CRYPTO_VOL_SCALED",
      isCrypto: true,
      vetoActive: false
    }
  }

  const targetVolPct = 15
  const rawVolScale = realizedVol20dPct > 0.5 ? targetVolPct / realizedVol20dPct : 1
  const effectiveMultiplier = Math.max(0.25, Math.min(2.0, rawVolScale))

  return {
    latestClose,
    annDays,
    realizedVol20dPct,
    atr14,
    atr14Pct,
    atrMethod,
    stop1RPct,
    stop1RPrice,
    targetVolPct,
    rawVolScale,
    effectiveMultiplier,
    maxShortCap: null,
    capMode: "NONE",
    isCrypto: false,
    vetoActive: false
  }
}

export function resolveHorizonDelta(
  lookbackDays: number,
  priceEod: AssetImpactItem["price_eod"] | null | undefined,
  pricePoints: readonly (readonly [string, number])[],
  isId: boolean
): { readonly delta: number | null; readonly windowLabel: string } {
  const unit = isId ? "h" : "d"
  const clean = pricePoints
    .filter((p) => Number.isFinite(p[1]) && p[1] > 0)
    .map((p) => [p[0].slice(0, 10), p[1]] as const)
    .sort((a, b) => a[0].localeCompare(b[0]))

  const computeFromPoints = (days: number): number | null => {
    if (clean.length <= days) return null
    const last = clean[clean.length - 1][1]
    const prev = clean[clean.length - 1 - days][1]
    if (!Number.isFinite(last) || !Number.isFinite(prev) || prev <= 0) return null
    return Number((((last - prev) / prev) * 100).toFixed(2))
  }

  if (lookbackDays === 5) {
    if (typeof priceEod?.chg_5d_pct === "number" && Number.isFinite(priceEod.chg_5d_pct)) {
      return { delta: priceEod.chg_5d_pct, windowLabel: `5${unit}` }
    }
    const calc = computeFromPoints(5)
    if (calc !== null) return { delta: calc, windowLabel: `5${unit}` }
  }

  if (lookbackDays === 20) {
    if (typeof priceEod?.chg_20d_pct === "number" && Number.isFinite(priceEod.chg_20d_pct)) {
      return { delta: priceEod.chg_20d_pct, windowLabel: `20${unit}` }
    }
    const calc = computeFromPoints(20)
    if (calc !== null) return { delta: calc, windowLabel: `20${unit}` }
  }

  if (lookbackDays === 60) {
    if (typeof priceEod?.chg_60d_pct === "number" && Number.isFinite(priceEod.chg_60d_pct)) {
      return { delta: priceEod.chg_60d_pct, windowLabel: `60${unit}` }
    }
    const calc = computeFromPoints(60)
    if (calc !== null) return { delta: calc, windowLabel: `60${unit}` }
  }

  const customCalc = computeFromPoints(lookbackDays)
  if (customCalc !== null) {
    return { delta: customCalc, windowLabel: `${lookbackDays}${unit}` }
  }

  if (typeof priceEod?.chg_20d_pct === "number" && Number.isFinite(priceEod.chg_20d_pct)) {
    return { delta: priceEod.chg_20d_pct, windowLabel: `20${unit}` }
  }
  if (typeof priceEod?.chg_5d_pct === "number" && Number.isFinite(priceEod.chg_5d_pct)) {
    return { delta: priceEod.chg_5d_pct, windowLabel: `5${unit}` }
  }
  if (typeof priceEod?.chg_1d_pct === "number" && Number.isFinite(priceEod.chg_1d_pct)) {
    return { delta: priceEod.chg_1d_pct, windowLabel: `1${unit}` }
  }
  return { delta: null, windowLabel: `${lookbackDays}${unit}` }
}
