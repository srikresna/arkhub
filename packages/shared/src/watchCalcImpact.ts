import type { CalcParams } from "./watchPresets"
import {
  DAILY_1_5D_PARAMS,
  RESET_TO_DEFAULT,
  countModifiedParams,
  isModifiedFromDefault,
  sanitizeCalcParams
} from "./watchPresets"
import {
  alignFfill,
  buildNetLiquidityPairs,
  fmtSigned,
  roundN,
  toCleanPairs
} from "./watchCalcMath"
import {
  evaluateCanonicalRiskGate,
  evaluateContextRiskOverlays,
  evaluateFastDailyRiskGate
} from "./watchCalcOverlays"
import type {
  CanonicalAssetDriver,
  CanonicalAssetInput,
  RecomputedAssetDriver,
  RecomputedAssetImpact,
  RecomputedMacroResult,
  SeriesMap,
  SeriesPoint
} from "./watchCalcTypes"

const USD_BASE_FX_SYMBOLS = new Set<string>(["USDJPY", "USDCAD", "USDCHF"])

const G8_YIELD_2Y_SERIES: Readonly<Record<string, readonly string[]>> = {
  USD: ["FRED:DGS2"],
  EUR: ["GLOBAL:YIELD_2Y_DE"],
  GBP: ["GLOBAL:YIELD_2Y_UK"],
  JPY: ["GLOBAL:YIELD_2Y_JP"],
  AUD: ["RBA:ACGB_2Y", "GLOBAL:YIELD_2Y_AU"],
  CAD: ["BOC:GOC_2Y", "GLOBAL:YIELD_2Y_CA"],
  CHF: ["SNB:CONFED_2Y", "GLOBAL:YIELD_2Y_CH"],
  NZD: ["RBNZ:NZGB_2Y", "GLOBAL:YIELD_2Y_NZ"]
}

function resolveFirstCleanSeries(
  seriesMap: SeriesMap,
  ids: readonly string[] | undefined
): readonly SeriesPoint[] {
  if (!ids) return []
  for (const id of ids) {
    const clean = toCleanPairs(seriesMap[id])
    if (clean.length > 0) return clean
  }
  return []
}

function isUsdLongAsset(symbol: string): boolean {
  return USD_BASE_FX_SYMBOLS.has(symbol) || symbol === "DXY"
}

function deltaFromPairs(
  pairs: readonly SeriesPoint[],
  lookback: number
): { readonly latest: number; readonly chg: number } | null {
  if (pairs.length === 0) return null
  const last = pairs[pairs.length - 1]![1]
  if (pairs.length <= lookback) {
    return { latest: last, chg: last - pairs[0]![1] }
  }
  return { latest: last, chg: last - pairs[pairs.length - 1 - lookback]![1] }
}

function clampImpact(v: number): -1 | 0 | 1 {
  if (v > 0) return 1
  if (v < 0) return -1
  return 0
}

function isWeekdayTs(ts: string): boolean {
  const ms = Date.parse(`${ts.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return true
  const day = new Date(ms).getUTCDay()
  return day !== 0 && day !== 6
}

function buildRecomputedDriverReason(
  label: string,
  reading: string,
  impact: -1 | 0 | 1
): { readonly reasonId: string; readonly reasonEn: string } {
  if (impact > 0) {
    return {
      reasonId: `${label} hasil hitung ulang (${reading}) memberi sinyal penopang positif pada jendela yang dipilih.`,
      reasonEn: `Recomputed ${label} (${reading}) signals a supportive tailwind over the selected window.`
    }
  }
  if (impact < 0) {
    return {
      reasonId: `${label} hasil hitung ulang (${reading}) memberi sinyal tekanan penghambat pada jendela yang dipilih.`,
      reasonEn: `Recomputed ${label} (${reading}) signals an adverse headwind over the selected window.`
    }
  }
  return {
    reasonId: `${label} hasil hitung ulang (${reading}) berada di zona netral pada jendela yang dipilih.`,
    reasonEn: `Recomputed ${label} (${reading}) sits within the neutral threshold band over the selected window.`
  }
}

function recomputeMacroDriverFromSeries(
  driver: CanonicalAssetDriver,
  symbol: string,
  group: CanonicalAssetInput["group"],
  seriesMap: SeriesMap,
  lookback: number,
  macroContext?: RecomputedMacroResult | null
): { readonly impact: -1 | 0 | 1; readonly reading: string } | null {
  const scale = Math.sqrt(Math.max(1, lookback) / 20.0)

  if (driver.id === "real_yield") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:DFII10"]), lookback)
    if (!d) return null
    const ryBp = Math.round(d.chg * 100.0)
    const thr = Math.max(4, Math.round(8 * scale))
    const raw = ryBp <= -thr ? 1 : ryBp >= thr ? -1 : 0
    const imp: -1 | 0 | 1 = isUsdLongAsset(symbol) ? clampImpact(-raw) : clampImpact(raw)
    return {
      impact: imp,
      reading: `${d.latest.toFixed(2)}% (${fmtSigned(ryBp, 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "broad_usd") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:DTWEXBGS"]), lookback)
    if (!d) return null
    const base = Math.max(1.0, d.latest - d.chg)
    const pct = roundN((d.chg / base) * 100.0, 2)
    const thr = roundN(0.6 * scale, 2)
    const rawDir = pct <= -thr ? 1 : pct >= thr ? -1 : 0
    const imp: -1 | 0 | 1 = isUsdLongAsset(symbol) ? clampImpact(-rawDir) : clampImpact(rawDir)
    return {
      impact: imp,
      reading: `${d.latest.toFixed(2)} (${fmtSigned(pct, 2)}%/${lookback}d)`
    }
  }

  if (driver.id === "fed_liquidity") {
    const wkStep = Math.max(1, Math.round((4 * lookback) / 20.0))
    const netLiqPairs = buildNetLiquidityPairs(seriesMap)
    const liqPairs = netLiqPairs.length > 0 ? netLiqPairs : toCleanPairs(seriesMap["FRED:WALCL"])
    const d = deltaFromPairs(liqPairs, wkStep)
    if (!d) return null
    const chgB = roundN(d.chg / 1000.0, 1)
    const imp: -1 | 0 | 1 = chgB > 15 ? 1 : chgB < -25 ? -1 : 0
    return {
      impact: imp,
      reading: `$${(d.latest / 1e6).toFixed(2)}T (${fmtSigned(chgB, 1)}B/${wkStep}w)`
    }
  }

  if (driver.id === "macro_regime" && macroContext) {
    const s = macroContext.regimeScore
    const imp: -1 | 0 | 1 = s >= 0.4 ? 1 : s <= -0.4 ? -1 : 0
    return {
      impact: imp,
      reading: `${fmtSigned(s, 2)} · ${macroContext.quadrant}`
    }
  }

  if (driver.id === "credit_oas") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:BAMLH0A0HYM2"]), lookback)
    if (!d) return null
    const hyBp = Math.round(d.chg * 100.0)
    const negThr = Math.max(8, Math.round(15 * scale))
    const posThr = Math.max(12, Math.round(25 * scale))
    const imp: -1 | 0 | 1 = hyBp <= -negThr ? 1 : hyBp >= posThr ? -1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(2)}% (${fmtSigned(hyBp, 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "geo_risk") {
    const gStep = Math.max(5, Math.round((10 * lookback) / 20.0))
    const d = deltaFromPairs(toCleanPairs(seriesMap["GEO:GPRD"]), gStep)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 140 || d.chg >= 35 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${gStep}d)`
    }
  }

  if (driver.id === "move_vol") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["YAHOO:MOVE"]), lookback)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 115.0 || d.chg >= 15.0 ? -1 : d.latest <= 85.0 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${lookback}d)`
    }
  }

  if (driver.id === "gvz_vol") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:GVZCLS"]), lookback)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 26.0 && d.chg >= 4.0 ? -1 : d.latest <= 15.0 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${lookback}d)`
    }
  }

  if (driver.id === "ovx_vol") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:OVXCLS"]), lookback)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 45.0 && d.chg >= 6.0 ? -1 : d.latest <= 28.0 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${lookback}d)`
    }
  }

  if (driver.id === "china_fx_cny") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:DEXCHUS"]), lookback)
    if (!d) return null
    const pct = roundN((d.chg / Math.max(1.0, d.latest - d.chg)) * 100.0, 2)
    const imp: -1 | 0 | 1 =
      symbol === "HG1"
        ? pct <= -0.8
          ? 1
          : pct >= 0.8
            ? -1
            : 0
        : pct >= 1.0
          ? 1
          : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(3)} (${fmtSigned(pct, 2)}%/${lookback}d)`
    }
  }

  if (driver.id === "yield_curve_2s10s_impulse") {
    const dgs10 = toCleanPairs(seriesMap["FRED:DGS10"])
    const dgs2 = toCleanPairs(seriesMap["FRED:DGS2"])
    if (dgs10.length === 0 || dgs2.length === 0) return null
    const spreads: SeriesPoint[] = alignFfill(dgs10, dgs2).map(([ts, y10, y2]) => [ts, y10 - y2] as const)
    if (spreads.length <= lookback) return null
    const d = deltaFromPairs(spreads, lookback)
    if (!d) return null
    const thr = roundN(0.15 * scale, 3)
    const rawImp = d.chg >= thr ? 1 : d.chg <= -thr ? -1 : 0
    const imp: -1 | 0 | 1 = symbol === "DXY" ? clampImpact(-rawImp) : clampImpact(rawImp)
    return {
      impact: imp,
      reading: `${fmtSigned(d.latest, 2)}% (${fmtSigned(Math.round(d.chg * 100), 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "copper_gold_ratio") {
    const hg = toCleanPairs(seriesMap["PRICE:HG1"]).filter(([ts]) => isWeekdayTs(ts))
    const xau = toCleanPairs(seriesMap["PRICE:XAUUSD"]).filter(([ts]) => isWeekdayTs(ts))
    if (hg.length === 0 || xau.length === 0) return null
    const xauByDay = new Map<string, number>()
    for (const [ts, g] of xau) {
      if (g > 0) xauByDay.set(ts.slice(0, 10), g)
    }
    const ratios: SeriesPoint[] = []
    for (const [ts, c] of hg) {
      const g = xauByDay.get(ts.slice(0, 10))
      if (g !== undefined && g > 0) {
        ratios.push([ts, (c / g) * 1000.0] as const)
      }
    }
    if (ratios.length <= lookback) return null
    const last = ratios[ratios.length - 1]![1]
    const prev = ratios[ratios.length - 1 - lookback]![1]
    if (prev <= 0) return null
    const pct = roundN(((last / prev) - 1.0) * 100.0, 1)
    const thr = roundN(3.0 * scale, 1)
    const imp: -1 | 0 | 1 =
      symbol === "XAUUSD"
        ? pct <= -thr
          ? 1
          : pct >= thr
            ? -1
            : 0
        : pct >= thr
          ? 1
          : pct <= -thr
            ? -1
            : 0
    return {
      impact: imp,
      reading: `${last.toFixed(3)} (${fmtSigned(pct, 1)}%/${lookback}d)`
    }
  }

  if (driver.id === "yield_diff_2y" || driver.id.startsWith("yield_diff_2y_") || driver.id === "fx_rate_diff_2y") {
    const upperSym = symbol.trim().toUpperCase()
    if (upperSym.length !== 6) return null
    const baseCcy = upperSym.slice(0, 3)
    const quoteCcy = upperSym.slice(3, 6)
    const base2y = resolveFirstCleanSeries(seriesMap, G8_YIELD_2Y_SERIES[baseCcy])
    const quote2y = resolveFirstCleanSeries(seriesMap, G8_YIELD_2Y_SERIES[quoteCcy])
    if (base2y.length === 0 || quote2y.length === 0) return null
    const spreads: SeriesPoint[] = alignFfill(base2y, quote2y).map(
      ([ts, b, q]) => [ts, (b - q) * 100.0] as const
    )
    if (spreads.length <= lookback) return null
    const d = deltaFromPairs(spreads, lookback)
    if (!d) return null
    const thr = roundN(12.0 * scale, 1)
    const imp: -1 | 0 | 1 = d.chg >= thr ? 1 : d.chg <= -thr ? -1 : 0
    return {
      impact: imp,
      reading: `${fmtSigned(d.latest, 0)} bp (${fmtSigned(d.chg, 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "fed_ebp" && (group === "INDICES" || group === "CRYPTO" || symbol === "XAUUSD")) {
    const ebpPairs = toCleanPairs(seriesMap["FEDBOARD:EBP"])
    if (ebpPairs.length === 0) return null
    const latest = ebpPairs[ebpPairs.length - 1]![1]
    const imp: -1 | 0 | 1 =
      symbol === "XAUUSD" ? (latest >= 0.5 ? 1 : 0) : latest >= 0.5 ? -1 : 0
    return {
      impact: imp,
      reading: `${fmtSigned(latest, 2)} pp${Math.abs(imp) > 0 ? " · STRESS" : ""}`
    }
  }

  return null
}

export function recomputeAssetImpact(
  canonicalAsset: CanonicalAssetInput,
  seriesMap: SeriesMap = {},
  params: CalcParams = RESET_TO_DEFAULT,
  macroContext?: RecomputedMacroResult | null
): RecomputedAssetImpact {
  const cleanParams = sanitizeCalcParams(params)
  const modified = isModifiedFromDefault(cleanParams)
  const modifiedCount = countModifiedParams(cleanParams)
  const disabledSet = new Set(cleanParams.disabledDrivers)

  const overlayCtx = evaluateContextRiskOverlays(canonicalAsset, cleanParams)
  const overriddenGates = overlayCtx.overriddenGates
  let baselineRiskGateActive = overlayCtx.baselineRiskGateActive

  const fastDriversList = canonicalAsset.fast_daily_bias?.drivers ?? []
  const fastDriverIds = new Set(fastDriversList.map((d) => d.id))
  const canonicalDriverIds = new Set(canonicalAsset.drivers.map((d) => d.id))
  const touchedDriverIds = [
    ...cleanParams.disabledDrivers,
    ...Object.keys(cleanParams.driverWeightOverrides)
  ]
  const touchesFastOnlyDriver = touchedDriverIds.some(
    (id) => fastDriverIds.has(id) && !canonicalDriverIds.has(id)
  )
  const touchesCanonicalOnlyDriver = touchedDriverIds.some(
    (id) => canonicalDriverIds.has(id) && !fastDriverIds.has(id)
  )
  const matchesDailyWindowSignature =
    cleanParams.deltaLookbackDays === DAILY_1_5D_PARAMS.deltaLookbackDays &&
    cleanParams.zBaselineDays === DAILY_1_5D_PARAMS.zBaselineDays &&
    cleanParams.shapleyWindowDays === DAILY_1_5D_PARAMS.shapleyWindowDays &&
    cleanParams.shapleyHalfLifeDays === DAILY_1_5D_PARAMS.shapleyHalfLifeDays

  const useFastDaily =
    fastDriversList.length > 0 &&
    (cleanParams.presetId === "daily_1_5d" ||
      (cleanParams.presetId === "custom" &&
        (touchesFastOnlyDriver ||
          (matchesDailyWindowSignature && !touchesCanonicalOnlyDriver))))

  const recomputedDrivers: RecomputedAssetDriver[] = []

  if (useFastDaily && canonicalAsset.fast_daily_bias) {
    for (const fd of canonicalAsset.fast_daily_bias.drivers) {
      const gate = evaluateFastDailyRiskGate(
        fd,
        canonicalAsset,
        clampImpact(fd.impact),
        cleanParams,
        disabledSet,
        overriddenGates
      )
      if (gate.gateActive) baselineRiskGateActive = true
      const overrideW = cleanParams.driverWeightOverrides[fd.id]
      const effW = gate.disabled ? 0 : overrideW !== undefined ? overrideW : fd.weight

      recomputedDrivers.push({
        id: fd.id,
        domain: "MACRO",
        label: fd.label,
        reading: fd.value,
        impact: gate.impact,
        baseWeight: fd.weight,
        effectiveWeight: effW,
        disabled: gate.disabled,
        recomputedFromRaw: false,
        riskGateOverridden: gate.riskGateOverridden,
        reasonId: fd.note_id,
        reasonEn: fd.note_en,
        linkSeries: null,
        linkWorkspace: "MACRO"
      })
    }
  } else {
    const shouldRecomputeFromSeries =
      cleanParams.deltaLookbackDays !== RESET_TO_DEFAULT.deltaLookbackDays ||
      Boolean(macroContext?.isModified)

    for (const drv of canonicalAsset.drivers) {
      const origImpact = clampImpact(drv.impact)
      let impact = origImpact
      let reading = drv.reading
      let recomputedFromRaw = false
      let reasonId = drv.reason_id
      let reasonEn = drv.reason_en

      if (shouldRecomputeFromSeries) {
        const updated = recomputeMacroDriverFromSeries(
          drv,
          canonicalAsset.symbol,
          canonicalAsset.group,
          seriesMap,
          cleanParams.deltaLookbackDays,
          macroContext
        )
        if (updated) {
          impact = updated.impact
          reading = updated.reading
          recomputedFromRaw = true
          if (impact !== origImpact) {
            const refreshed = buildRecomputedDriverReason(drv.label, reading, impact)
            reasonId = refreshed.reasonId
            reasonEn = refreshed.reasonEn
          }
        }
      }

      const gate = evaluateCanonicalRiskGate(
        drv,
        canonicalAsset,
        impact,
        cleanParams,
        disabledSet,
        overriddenGates
      )
      if (gate.gateActive) baselineRiskGateActive = true
      const overrideW = cleanParams.driverWeightOverrides[drv.id]
      const effectiveWeight = gate.disabled
        ? 0
        : overrideW !== undefined
          ? overrideW
          : drv.weight

      recomputedDrivers.push({
        id: drv.id,
        domain: drv.domain,
        label: drv.label,
        reading,
        impact,
        baseWeight: drv.weight,
        effectiveWeight,
        disabled: gate.disabled,
        recomputedFromRaw,
        riskGateOverridden: gate.riskGateOverridden,
        reasonId,
        reasonEn,
        linkSeries: drv.link_series ?? null,
        linkWorkspace: drv.link_workspace ?? null,
        calibrationStatus: drv.calibration_status ?? null
      })
    }
  }

  let totalWeight = 0
  let weightedSum = 0
  let tailwindCount = 0
  let headwindCount = 0

  for (const d of recomputedDrivers) {
    if (d.disabled || d.effectiveWeight <= 0) continue
    totalWeight += d.effectiveWeight
    weightedSum += d.impact * d.effectiveWeight
    if (d.impact > 0) tailwindCount += 1
    if (d.impact < 0) headwindCount += 1
  }

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100.0) : 0
  const band = cleanParams.verdictBand
  const verdict: "TAILWIND" | "MIXED" | "HEADWIND" =
    score >= band ? "TAILWIND" : score <= -band ? "HEADWIND" : "MIXED"

  const verdictId =
    verdict === "TAILWIND"
      ? `Kondisi saat ini cenderung POSITIF (${tailwindCount} faktor penopang vs ${headwindCount} penghambat).`
      : verdict === "HEADWIND"
        ? `Kondisi saat ini cenderung NEGATIF (${headwindCount} faktor penghambat vs ${tailwindCount} penopang).`
        : `Sinyal masih CAMPURAN (${tailwindCount} penopang vs ${headwindCount} penghambat), butuh konfirmasi selektif.`

  const verdictEn =
    verdict === "TAILWIND"
      ? `Current backdrop is SUPPORTIVE (${tailwindCount} tailwinds vs ${headwindCount} headwinds).`
      : verdict === "HEADWIND"
        ? `Current backdrop is ADVERSE (${headwindCount} headwinds vs ${tailwindCount} tailwinds).`
        : `Backdrop is MIXED (${tailwindCount} tailwinds vs ${headwindCount} headwinds).`

  return {
    symbol: canonicalAsset.symbol,
    name: canonicalAsset.name,
    group: canonicalAsset.group,
    presetId: cleanParams.presetId,
    isModified: modified,
    modifiedCount,
    score,
    verdict,
    baselineScore: canonicalAsset.score,
    baselineVerdict: canonicalAsset.verdict,
    deltaFromBaseline: score - canonicalAsset.score,
    tailwindCount,
    headwindCount,
    verdictId,
    verdictEn,
    riskGateOverridden: overriddenGates.length > 0,
    baselineRiskGateActive,
    overriddenGates,
    drivers: recomputedDrivers
  }
}
