import type { CalcParams, PillarId } from "./watchPresets"
import {
  PILLAR_IDS,
  RESET_TO_DEFAULT,
  countModifiedParams,
  isModifiedFromDefault,
  normalizePillarWeights,
  sanitizeCalcParams
} from "./watchPresets"
import {
  alignFfill,
  annualize3m,
  clamp,
  deltaOverWindow,
  diffSeries,
  fmtSigned,
  latestTs,
  populationZScore,
  roundN,
  scaledWindows,
  stateDirection,
  toCleanPairs,
  toValues,
  weightedZ,
  yoyPctPairs
} from "./watchCalcMath"
import {
  computeDalioQuadrant,
  computePillarD,
  computePillarE,
  computePillarF
} from "./watchCalcOverlays"
import {
  CONFIRM_PCT,
  COOLING_PCT,
  REACCEL_LOW_PCT,
  REGIME_RISK_OFF,
  REGIME_RISK_ON,
  type MacroGhostBaseline,
  type RecomputedMacroResult,
  type RecomputedPillar,
  type ScaledWindows,
  type SeriesMap,
  type SeriesPoint
} from "./watchCalcTypes"

function computePillarA(seriesMap: SeriesMap, params: CalcParams, w: ScaledWindows, clip: number): RecomputedPillar {
  const dffPairs = toCleanPairs(seriesMap["FRED:DFF"])
  const dgs2Vals = toValues(seriesMap["FRED:DGS2"])
  const curveVals = toValues(seriesMap["FRED:T10Y3M"])
  const exp1yPairs = toCleanPairs(seriesMap["CLEVE:EXPINF_1Y"])
  const rstarPairs = toCleanPairs(seriesMap["NYFED:HLW_RSTAR"])

  const dffVals = dffPairs.map(([, v]) => v)
  const dffM = deltaOverWindow(dffVals, params.deltaLookbackDays)

  let gapSeries: number[] = []
  if (dffPairs.length > 0 && exp1yPairs.length > 0 && rstarPairs.length > 0) {
    const realShort: SeriesPoint[] = alignFfill(dffPairs, exp1yPairs).map(
      ([ts, d, e]) => [ts, d - e] as const
    )
    gapSeries = alignFfill(realShort, rstarPairs).map(([, rp, rs]) => rp - rs)
  }

  const zGap = gapSeries.length > 0 ? populationZScore(gapSeries, w.dailyZ, 0.8, 1260) : null
  const d2yDiff = diffSeries(dgs2Vals, w.dailyRoc)
  const zD2y = d2yDiff.length > 0 ? populationZScore(d2yDiff, w.dailyZ, 0.8, 1260) : null
  const zCurve = curveVals.length > 0 ? populationZScore(curveVals, w.dailyZ, 0.8, 1260) : null

  const aRes = weightedZ(
    [
      [0.45, -1, zGap],
      [0.35, -1, zD2y],
      [0.2, 1, zCurve]
    ],
    clip
  )

  let aState: string
  if (gapSeries.length > 0) {
    const latestGap = gapSeries[gapSeries.length - 1]!
    aState =
      latestGap > 0.5 ? "RESTRICTIVE" : latestGap < -0.5 ? "ACCOMMODATIVE" : "NEUTRAL"
  } else {
    aState = stateDirection(dffM, 0.05)
  }

  const aDetailParts: string[] = [
    `DFF ${dffVals.length > 0 ? dffVals[dffVals.length - 1]!.toFixed(2) : "N/A"}%`
  ]
  if (gapSeries.length > 0) {
    aDetailParts.push(`r−r* ${fmtSigned(gapSeries[gapSeries.length - 1]!, 2)}%`)
  }
  if (d2yDiff.length > 0) {
    aDetailParts.push(`Δ${w.dailyRoc}d 2Y ${fmtSigned(d2yDiff[d2yDiff.length - 1]! * 100, 0)}bp`)
  }
  if (curveVals.length > 0) {
    aDetailParts.push(`10Y-3M ${fmtSigned(curveVals[curveVals.length - 1]!, 2)}%`)
  }

  const pillarA: RecomputedPillar = {
    id: "A",
    label: "Policy",
    state: aState,
    detail: aDetailParts.join(" · "),
    z: aRes.z,
    parts: [
      "FRED:DFF",
      "FRED:DGS2",
      "FRED:T10Y3M",
      ...(exp1yPairs.length > 0 ? ["CLEVE:EXPINF_1Y"] : []),
      ...(rstarPairs.length > 0 ? ["NYFED:HLW_RSTAR"] : [])
    ],
    denominatorW: aRes.denom,
    partsDetail: [
      {
        seriesId: "FRED:DFF",
        role: zGap !== null ? "z" : "state",
        sign: zGap !== null ? -1 : 1,
        weight: zGap !== null ? 0.45 : null,
        z: zGap !== null ? roundN(clamp(zGap, -clip, clip), 4) : null,
        window: zGap !== null ? w.dailyZ : null,
        nObs: gapSeries.length > 0 ? gapSeries.length : dffVals.length,
        ts: latestTs(seriesMap["FRED:DFF"])
      },
      {
        seriesId: "FRED:DGS2",
        role: zD2y !== null ? "z" : "display",
        sign: -1,
        weight: zD2y !== null ? 0.35 : null,
        z: zD2y !== null ? roundN(clamp(zD2y, -clip, clip), 4) : null,
        window: zD2y !== null ? w.dailyZ : null,
        nObs: d2yDiff.length > 0 ? d2yDiff.length : dgs2Vals.length,
        ts: latestTs(seriesMap["FRED:DGS2"])
      },
      {
        seriesId: "FRED:T10Y3M",
        role: "z",
        sign: 1,
        weight: zCurve !== null ? 0.2 : null,
        z: zCurve !== null ? roundN(clamp(zCurve, -clip, clip), 4) : null,
        window: w.dailyZ,
        nObs: curveVals.length,
        ts: latestTs(seriesMap["FRED:T10Y3M"])
      }
    ]
  }
  return pillarA
}

function computePillarB(seriesMap: SeriesMap, params: CalcParams, w: ScaledWindows, clip: number): RecomputedPillar {
  const dfiiVals = toValues(seriesMap["FRED:DFII10"])
  const acmVals = toValues(seriesMap["NYFED:ACMTP10"])
  const ryM = deltaOverWindow(dfiiVals, params.deltaLookbackDays)
  const ryDiff = diffSeries(dfiiVals, w.dailyRoc)
  const acmDiff = diffSeries(acmVals, w.dailyRoc)

  const zRyRoc = ryDiff.length > 0 ? populationZScore(ryDiff, w.dailyZ, 0.8, 1260) : null
  const zRyLvl = dfiiVals.length > 0 ? populationZScore(dfiiVals, w.dailyZ, 0.8, 1260) : null
  const zAcmRoc = acmDiff.length > 0 ? populationZScore(acmDiff, w.dailyZ, 0.8, 1260) : null

  const bRes = weightedZ(
    [
      [0.4, -1, zRyRoc],
      [0.3, -1, zRyLvl],
      [0.3, -1, zAcmRoc]
    ],
    clip
  )

  const ryState =
    ryM === null ? "INSUFFICIENT" : ryM < -0.05 ? "FALLING" : ryM > 0.05 ? "RISING" : "FLAT"

  const bDetailParts: string[] = []
  if (dfiiVals.length > 0) {
    const lastRy = dfiiVals[dfiiVals.length - 1]!
    if (ryDiff.length > 0) {
      bDetailParts.push(
        `DFII10 ${lastRy.toFixed(2)}% (${fmtSigned(ryDiff[ryDiff.length - 1]! * 100, 0)}bp/${w.dailyRoc}d)`
      )
    } else if (ryM !== null) {
      bDetailParts.push(
        `DFII10 ${lastRy.toFixed(2)}% (${fmtSigned(ryM * 100, 0)}bp/${params.deltaLookbackDays}d)`
      )
    } else {
      bDetailParts.push(`DFII10 ${lastRy.toFixed(2)}%`)
    }
  }
  if (acmVals.length > 0) {
    bDetailParts.push(`ACM10Y ${fmtSigned(acmVals[acmVals.length - 1]!, 2)}%`)
  }

  const dfiiEff = weightedZ(
    [
      [0.4, 1, zRyRoc],
      [0.3, 1, zRyLvl]
    ],
    clip
  )

  const pillarB: RecomputedPillar = {
    id: "B",
    label: "RealYield",
    state: ryState,
    detail: bDetailParts.length > 0 ? bDetailParts.join(" · ") : "N/A",
    z: bRes.z,
    parts: acmVals.length > 0 ? ["FRED:DFII10", "NYFED:ACMTP10"] : ["FRED:DFII10"],
    denominatorW: bRes.denom,
    partsDetail: [
      {
        seriesId: "FRED:DFII10",
        role: "z",
        sign: -1,
        weight: dfiiEff.denom,
        z: dfiiEff.z,
        window: w.dailyZ,
        nObs: dfiiVals.length,
        ts: latestTs(seriesMap["FRED:DFII10"])
      },
      ...(acmVals.length > 0
        ? [
            {
              seriesId: "NYFED:ACMTP10",
              role: (zAcmRoc !== null ? "z" : "display") as "z" | "display",
              sign: -1 as const,
              weight: zAcmRoc !== null ? 0.3 : null,
              z: zAcmRoc !== null ? roundN(clamp(zAcmRoc, -clip, clip), 4) : null,
              window: zAcmRoc !== null ? w.dailyZ : null,
              nObs: acmDiff.length > 0 ? acmDiff.length : acmVals.length,
              ts: latestTs(seriesMap["NYFED:ACMTP10"])
            }
          ]
        : [])
    ]
  }
  return pillarB
}

function computePillarC(seriesMap: SeriesMap, w: ScaledWindows, clip: number): RecomputedPillar {
  const pcePairs = toCleanPairs(seriesMap["FRED:PCEPILFE"])
  const mctVals = toValues(seriesMap["NYFED:MCT"])
  const trimVals = toValues(seriesMap["FRED:DALLAS_TRIM_12M"])
  const cpiPairs = toCleanPairs(seriesMap["FRED:CPIAUCSL"])
  const pceVals = pcePairs.map(([, v]) => v)
  const cpiVals = cpiPairs.map(([, v]) => v)

  const pceYoyRes = yoyPctPairs(pcePairs, 15)
  const cpiYoyRes = yoyPctPairs(cpiPairs, 15)
  const pceYoy = pceYoyRes.values
  const cpiYoy = cpiYoyRes.values

  const zPce =
    pceYoy.length > 0
      ? populationZScore(
          pceYoy.map((v) => Math.abs(v - 2.0)),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const zMct =
    mctVals.length > 0
      ? populationZScore(
          mctVals.map((v) => Math.abs(v - 2.0)),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const zTrim =
    trimVals.length > 0
      ? populationZScore(
          trimVals.map((v) => Math.abs(v - 2.0)),
          w.monthlyZ,
          0.8,
          60
        )
      : null

  const hPce =
    pceYoy.length > 0
      ? populationZScore(
          pceYoy.map((v) => v - 2.0),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const hMct =
    mctVals.length > 0
      ? populationZScore(
          mctVals.map((v) => v - 2.0),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const hTrim =
    trimVals.length > 0
      ? populationZScore(
          trimVals.map((v) => v - 2.0),
          w.monthlyZ,
          0.8,
          60
        )
      : null

  const hasCoreSuite = zPce !== null || zMct !== null || zTrim !== null
  let cRes: { readonly z: number | null; readonly denom: number | null }
  let heatZ: number | null
  let zCpiFallback: number | null = null

  if (hasCoreSuite) {
    cRes = weightedZ(
      [
        [0.4, -1, zPce],
        [0.35, -1, zMct],
        [0.25, -1, zTrim]
      ],
      clip
    )
    heatZ = weightedZ(
      [
        [0.4, 1, hPce],
        [0.35, 1, hMct],
        [0.25, 1, hTrim]
      ],
      clip
    ).z
  } else {
    const minCpiObs = Math.min(w.monthlyCpiZ, 48)
    zCpiFallback =
      cpiYoy.length >= minCpiObs
        ? populationZScore(
            cpiYoy.map((v) => Math.abs(v - 2.0)),
            w.monthlyCpiZ,
            0.8,
            48
          )
        : null
    cRes = weightedZ([[1.0, -1, zCpiFallback]], clip)
    const hCpi =
      cpiYoy.length >= minCpiObs
        ? populationZScore(
            cpiYoy.map((v) => v - 2.0),
            w.monthlyCpiZ,
            0.8,
            48
          )
        : null
    heatZ = weightedZ([[1.0, 1, hCpi]], clip).z
  }

  let cState = "INSUFFICIENT"
  const cDetailParts: string[] = []
  if (pceYoyRes.latest !== null) cDetailParts.push(`CorePCE ${pceYoyRes.latest.toFixed(1)}%`)
  if (mctVals.length > 0) cDetailParts.push(`MCT ${mctVals[mctVals.length - 1]!.toFixed(1)}%`)
  if (trimVals.length > 0) cDetailParts.push(`Trim ${trimVals[trimVals.length - 1]!.toFixed(1)}%`)

  if (cpiVals.length >= 4) {
    const n = cpiVals.length
    const p1 = cpiVals[n - 2]!
    const p2 = cpiVals[n - 3]!
    const p3 = cpiVals[n - 4]!
    if (p1 !== 0 && p2 !== 0 && p3 !== 0) {
      const m1 = cpiVals[n - 1]! / p1 - 1.0
      const m2 = p1 / p2 - 1.0
      const m3 = p2 / p3 - 1.0
      const ann3m = annualize3m(m1, m2, m3) * 100.0
      const yoy = cpiYoyRes.latest
      if (ann3m >= CONFIRM_PCT) {
        cState = "REACCEL(high)"
      } else if (ann3m >= REACCEL_LOW_PCT) {
        cState = "REACCEL(low)"
      } else if (ann3m < COOLING_PCT) {
        cState = "COOLING"
      } else {
        cState = "STABLE"
      }
      let cpiStr = `CPI 3m-ann ${ann3m.toFixed(1)}%`
      if (yoy !== null) {
        cpiStr += ` · YoY ${yoy.toFixed(1)}%`
      }
      cDetailParts.push(cpiStr)
    }
  } else if (heatZ !== null) {
    cState = heatZ > 0.5 ? "REACCEL(low)" : heatZ < -0.5 ? "COOLING" : "STABLE"
  }

  const pillarC: RecomputedPillar = {
    id: "C",
    label: "Inflation",
    state: cState,
    detail: cDetailParts.length > 0 ? cDetailParts.join(" · ") : "N/A",
    z: cRes.z,
    heatZ,
    parts: hasCoreSuite
      ? [
          ...(pceVals.length > 0 ? ["FRED:PCEPILFE"] : []),
          ...(mctVals.length > 0 ? ["NYFED:MCT"] : []),
          ...(trimVals.length > 0 ? ["FRED:DALLAS_TRIM_12M"] : []),
          ...(cpiVals.length > 0 ? ["FRED:CPIAUCSL"] : [])
        ]
      : ["FRED:CPIAUCSL"],
    denominatorW: cRes.denom,
    partsDetail: hasCoreSuite
      ? [
          ...(pceVals.length > 0
            ? [
                {
                  seriesId: "FRED:PCEPILFE",
                  role: (zPce !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zPce !== null ? 0.4 : null,
                  z: zPce !== null ? roundN(clamp(zPce, -clip, clip), 4) : null,
                  window: zPce !== null ? w.monthlyZ : null,
                  nObs: pceYoy.length > 0 ? pceYoy.length : pceVals.length,
                  ts: latestTs(seriesMap["FRED:PCEPILFE"])
                }
              ]
            : []),
          ...(mctVals.length > 0
            ? [
                {
                  seriesId: "NYFED:MCT",
                  role: (zMct !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zMct !== null ? 0.35 : null,
                  z: zMct !== null ? roundN(clamp(zMct, -clip, clip), 4) : null,
                  window: zMct !== null ? w.monthlyZ : null,
                  nObs: mctVals.length,
                  ts: latestTs(seriesMap["NYFED:MCT"])
                }
              ]
            : []),
          ...(trimVals.length > 0
            ? [
                {
                  seriesId: "FRED:DALLAS_TRIM_12M",
                  role: (zTrim !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zTrim !== null ? 0.25 : null,
                  z: zTrim !== null ? roundN(clamp(zTrim, -clip, clip), 4) : null,
                  window: zTrim !== null ? w.monthlyZ : null,
                  nObs: trimVals.length,
                  ts: latestTs(seriesMap["FRED:DALLAS_TRIM_12M"])
                }
              ]
            : [])
        ]
      : [
          {
            seriesId: "FRED:CPIAUCSL",
            role: "z",
            sign: -1,
            weight: zCpiFallback !== null ? 1.0 : null,
            z: zCpiFallback !== null ? roundN(clamp(zCpiFallback, -clip, clip), 4) : null,
            window: w.monthlyCpiZ,
            nObs: cpiYoy.length,
            ts: latestTs(seriesMap["FRED:CPIAUCSL"])
          }
        ]
  }
  return pillarC
}

function computePillarsCore(
  seriesMap: SeriesMap,
  params: CalcParams
): {
  readonly pillars: Record<PillarId, RecomputedPillar>
  readonly regimeScore: number
  readonly regimeLabel: "RISK_ON" | "RISK_OFF" | "TRANSITION"
  readonly quadrant: string
} {
  const w = scaledWindows(params)
  const clip = params.zClip
  const pillars: Record<PillarId, RecomputedPillar> = {
    A: computePillarA(seriesMap, params, w, clip),
    B: computePillarB(seriesMap, params, w, clip),
    C: computePillarC(seriesMap, w, clip),
    D: computePillarD(seriesMap, w, clip),
    E: computePillarE(seriesMap, w, clip),
    F: computePillarF(seriesMap, w, clip)
  }

  const normWeights = normalizePillarWeights(params.pillarWeights)
  let totalZ = 0
  let totalW = 0
  for (const id of PILLAR_IDS) {
    const zVal = pillars[id].z
    if (zVal !== null && Number.isFinite(zVal)) {
      totalZ += zVal * normWeights[id]
      totalW += normWeights[id]
    }
  }
  const regimeScore = totalW > 0 ? roundN(clamp(totalZ / totalW, -2.0, 2.0), 4) : 0.0
  const regimeLabel: "RISK_ON" | "RISK_OFF" | "TRANSITION" =
    regimeScore >= REGIME_RISK_ON
      ? "RISK_ON"
      : regimeScore <= REGIME_RISK_OFF
        ? "RISK_OFF"
        : "TRANSITION"

  const quadrant = computeDalioQuadrant(pillars.D, pillars.C)
  return { pillars, regimeScore, regimeLabel, quadrant }
}

export function recomputeMacroPillars(
  seriesMap: SeriesMap,
  params: CalcParams = RESET_TO_DEFAULT
): RecomputedMacroResult {
  const cleanParams = sanitizeCalcParams(params)
  const modified = isModifiedFromDefault(cleanParams)
  const modifiedCount = countModifiedParams(cleanParams)
  const active = computePillarsCore(seriesMap, cleanParams)
  const baseline = modified ? computePillarsCore(seriesMap, RESET_TO_DEFAULT) : active

  const ghostBaseline: MacroGhostBaseline = {
    regimeScore: baseline.regimeScore,
    regimeLabel: baseline.regimeLabel,
    quadrant: baseline.quadrant,
    pillarScores: {
      A: baseline.pillars.A.z,
      B: baseline.pillars.B.z,
      C: baseline.pillars.C.z,
      D: baseline.pillars.D.z,
      E: baseline.pillars.E.z,
      F: baseline.pillars.F.z
    }
  }

  return {
    presetId: cleanParams.presetId,
    isModified: modified,
    modifiedCount,
    regimeScore: active.regimeScore,
    regimeLabel: active.regimeLabel,
    quadrant: active.quadrant,
    pillars: active.pillars,
    ghostBaseline,
    deltaFromBaseline: roundN(active.regimeScore - ghostBaseline.regimeScore, 4)
  }
}
