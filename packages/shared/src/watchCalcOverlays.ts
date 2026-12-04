import type { CalcParams } from "./watchPresets"
import {
  alignFfill,
  buildNetLiquidityPairs,
  clamp,
  deltaOverWindow,
  diffSeries,
  fmtSigned,
  latestTs,
  percentileRank,
  populationZScore,
  roundN,
  stateDirection,
  toCleanPairs,
  toValues,
  weightedZ
} from "./watchCalcMath"
import type {
  CanonicalAssetDriver,
  CanonicalAssetInput,
  CanonicalFastDailyDriver,
  RecomputedPillar,
  ScaledWindows,
  SeriesMap
} from "./watchCalcTypes"

export function computePillarD(seriesMap: SeriesMap, w: ScaledWindows, clip: number): RecomputedPillar {
  const cfnaiVals = toValues(seriesMap["FRED:CFNAIMA3"])
  const sahmVals = toValues(seriesMap["FRED:SAHMREALTIME"])
  const icsaVals = toValues(seriesMap["FRED:ICSA"])
  const ccsaVals = toValues(seriesMap["FRED:CCSA"])
  const gdpnowVals = toValues(seriesMap["FRED:GDPNOW"])

  const zCfnai = cfnaiVals.length > 0 ? populationZScore(cfnaiVals, w.monthlyZ, 0.8, 60) : null
  const zSahm = sahmVals.length > 0 ? populationZScore(sahmVals, w.monthlyZ, 0.8, 60) : null
  const zIcsa = icsaVals.length > 0 ? populationZScore(icsaVals, w.weeklyZ, 0.8, 260) : null
  const zCcsa = ccsaVals.length > 0 ? populationZScore(ccsaVals, w.weeklyZ, 0.8, 260) : null

  const dRes = weightedZ(
    [
      [0.45, 1, zCfnai],
      [0.2, -1, zSahm],
      [0.2, -1, zIcsa],
      [0.15, -1, zCcsa]
    ],
    clip
  )

  let dState: string
  if (sahmVals.length > 0 && sahmVals[sahmVals.length - 1]! >= 0.5) {
    dState = "RECESSION_WARN"
  } else if (dRes.z !== null) {
    dState = dRes.z > 0.25 ? "ACCELERATING" : dRes.z < -0.25 ? "DECELERATING" : "STEADY"
  } else if (icsaVals.length > 0) {
    const rawDir = stateDirection(deltaOverWindow(icsaVals, 4), 2000)
    dState = rawDir === "FALLING" ? "ACCELERATING" : rawDir === "RISING" ? "DECELERATING" : rawDir
  } else {
    dState = "INSUFFICIENT"
  }

  const dDetailParts: string[] = []
  if (cfnaiVals.length > 0) dDetailParts.push(`CFNAI-MA3 ${fmtSigned(cfnaiVals[cfnaiVals.length - 1]!, 2)}`)
  if (sahmVals.length > 0) dDetailParts.push(`Sahm ${fmtSigned(sahmVals[sahmVals.length - 1]!, 2)}`)
  if (icsaVals.length > 0) dDetailParts.push(`ICSA ${(icsaVals[icsaVals.length - 1]! / 1000).toFixed(0)}K`)
  if (ccsaVals.length > 0) dDetailParts.push(`CCSA ${(ccsaVals[ccsaVals.length - 1]! / 1000).toFixed(0)}K`)
  if (gdpnowVals.length > 0) dDetailParts.push(`GDPNow ${gdpnowVals[gdpnowVals.length - 1]!.toFixed(1)}%`)

  const pillarD: RecomputedPillar = {
    id: "D",
    label: "Growth",
    state: dState,
    detail: dDetailParts.length > 0 ? dDetailParts.join(" · ") : "N/A",
    z: dRes.z,
    parts: [
      ...(cfnaiVals.length > 0 ? ["FRED:CFNAIMA3"] : []),
      ...(sahmVals.length > 0 ? ["FRED:SAHMREALTIME"] : []),
      "FRED:ICSA",
      ...(ccsaVals.length > 0 ? ["FRED:CCSA"] : []),
      ...(gdpnowVals.length > 0 ? ["FRED:GDPNOW"] : [])
    ],
    denominatorW: dRes.denom,
    partsDetail: [
      ...(cfnaiVals.length > 0
        ? [
            {
              seriesId: "FRED:CFNAIMA3",
              role: (zCfnai !== null ? "z" : "display") as "z" | "display",
              sign: 1 as const,
              weight: zCfnai !== null ? 0.45 : null,
              z: zCfnai !== null ? roundN(clamp(zCfnai, -clip, clip), 4) : null,
              window: zCfnai !== null ? w.monthlyZ : null,
              nObs: cfnaiVals.length,
              ts: latestTs(seriesMap["FRED:CFNAIMA3"])
            }
          ]
        : []),
      ...(sahmVals.length > 0
        ? [
            {
              seriesId: "FRED:SAHMREALTIME",
              role: (zSahm !== null ? "z" : "display") as "z" | "display",
              sign: -1 as const,
              weight: zSahm !== null ? 0.2 : null,
              z: zSahm !== null ? roundN(clamp(zSahm, -clip, clip), 4) : null,
              window: zSahm !== null ? w.monthlyZ : null,
              nObs: sahmVals.length,
              ts: latestTs(seriesMap["FRED:SAHMREALTIME"])
            }
          ]
        : []),
      {
        seriesId: "FRED:ICSA",
        role: "z",
        sign: -1,
        weight: zIcsa !== null ? 0.2 : null,
        z: zIcsa !== null ? roundN(clamp(zIcsa, -clip, clip), 4) : null,
        window: w.weeklyZ,
        nObs: icsaVals.length,
        ts: latestTs(seriesMap["FRED:ICSA"])
      },
      ...(ccsaVals.length > 0
        ? [
            {
              seriesId: "FRED:CCSA",
              role: "z" as const,
              sign: -1 as const,
              weight: zCcsa !== null ? 0.15 : null,
              z: zCcsa !== null ? roundN(clamp(zCcsa, -clip, clip), 4) : null,
              window: w.weeklyZ,
              nObs: ccsaVals.length,
              ts: latestTs(seriesMap["FRED:CCSA"])
            }
          ]
        : [])
    ]
  }
  return pillarD
}

export function computePillarE(seriesMap: SeriesMap, w: ScaledWindows, clip: number): RecomputedPillar {
  const walclPairs = toCleanPairs(seriesMap["FRED:WALCL"])
  const tgaPairs = toCleanPairs(seriesMap["FISCAL:TGA_DAILY"])
  const rrpPairs = toCleanPairs(seriesMap["FRED:RRPONTSYD"])
  const wresVals = toValues(seriesMap["FRED:WRESBAL"])
  const dcpf3mVals = toValues(seriesMap["FRED:DCPF3M"])
  const walclVals = walclPairs.map(([, v]) => v)

  const netliqSeries: number[] = buildNetLiquidityPairs(seriesMap).map(([, v]) => v)

  const nlDiff = diffSeries(netliqSeries, w.weeklyRoc)
  const wresDiff = diffSeries(wresVals, w.weeklyRoc)
  const walclDiff4 = diffSeries(walclVals, 4)

  const zNl = nlDiff.length > 0 ? populationZScore(nlDiff, w.weeklyZ, 0.8, 260) : null
  const zWres = wresDiff.length > 0 ? populationZScore(wresDiff, w.weeklyZ, 0.8, 260) : null

  let eRes: { readonly z: number | null; readonly denom: number | null }
  let usedFallbackWalcl = false
  if (zNl !== null || zWres !== null) {
    eRes = weightedZ(
      [
        [0.6, 1, zNl],
        [0.4, 1, zWres]
      ],
      clip
    )
  } else {
    const zWalcl = walclDiff4.length > 0 ? populationZScore(walclDiff4, w.weeklyZ, 0.8, 260) : null
    eRes = weightedZ([[1.0, 1, zWalcl]], clip)
    usedFallbackWalcl = true
  }

  let eState: string
  if (nlDiff.length > 0) {
    eState = nlDiff[nlDiff.length - 1]! > 0 ? "EXPANDING" : "CONTRACTING"
  } else if (walclDiff4.length > 0) {
    eState = walclDiff4[walclDiff4.length - 1]! > 0 ? "EXPANDING" : "CONTRACTING"
  } else {
    eState = "INSUFFICIENT"
  }

  const eDetailParts: string[] = []
  if (netliqSeries.length > 0) {
    eDetailParts.push(`NetLiq $${(netliqSeries[netliqSeries.length - 1]! / 1_000_000).toFixed(2)}T`)
    if (nlDiff.length > 0) {
      eDetailParts.push(`Δ${w.weeklyRoc}w ${fmtSigned(nlDiff[nlDiff.length - 1]! / 1000, 0)}B`)
    }
  } else if (walclVals.length > 0) {
    eDetailParts.push(`BS $${(walclVals[walclVals.length - 1]! / 1_000_000).toFixed(2)}T`)
  }
  if (wresVals.length > 0) {
    eDetailParts.push(`Reserves $${(wresVals[wresVals.length - 1]! / 1_000_000).toFixed(2)}T`)
  }
  if (dcpf3mVals.length > 0) {
    eDetailParts.push(`CP ${dcpf3mVals[dcpf3mVals.length - 1]!.toFixed(2)}%`)
  }

  const pillarE: RecomputedPillar = {
    id: "E",
    label: "Liquidity",
    state: eState,
    detail: eDetailParts.length > 0 ? eDetailParts.join(" · ") : "N/A",
    z: eRes.z,
    parts: [
      "FRED:WALCL",
      ...(tgaPairs.length > 0 ? ["FISCAL:TGA_DAILY"] : []),
      ...(rrpPairs.length > 0 ? ["FRED:RRPONTSYD"] : []),
      ...(wresVals.length > 0 ? ["FRED:WRESBAL"] : [])
    ],
    denominatorW: eRes.denom,
    partsDetail: [
      {
        seriesId: "FRED:WALCL",
        role: "z",
        sign: 1,
        weight: !usedFallbackWalcl ? (zNl !== null ? 0.6 : null) : eRes.z !== null ? 1.0 : null,
        z: !usedFallbackWalcl ? (zNl !== null ? roundN(clamp(zNl, -clip, clip), 4) : null) : eRes.z,
        window: w.weeklyZ,
        nObs: nlDiff.length > 0 ? nlDiff.length : walclDiff4.length,
        ts: latestTs(seriesMap["FRED:WALCL"])
      },
      ...(wresVals.length > 0
        ? [
            {
              seriesId: "FRED:WRESBAL",
              role: (zWres !== null ? "z" : "display") as "z" | "display",
              sign: 1 as const,
              weight: zWres !== null ? 0.4 : null,
              z: zWres !== null ? roundN(clamp(zWres, -clip, clip), 4) : null,
              window: zWres !== null ? w.weeklyZ : null,
              nObs: wresDiff.length > 0 ? wresDiff.length : wresVals.length,
              ts: latestTs(seriesMap["FRED:WRESBAL"])
            }
          ]
        : [])
    ]
  }
  return pillarE
}

export function computePillarF(seriesMap: SeriesMap, w: ScaledWindows, clip: number): RecomputedPillar {
  const anfciVals = toValues(seriesMap["FRED:ANFCI"])
  const cmdiVals = toValues(seriesMap["EODHD:CMDI"])
  const vixPairs = toCleanPairs(seriesMap["FRED:VIXCLS"])
  const vxvPairs = toCleanPairs(seriesMap["FRED:VXVCLS"])
  const hyVals = toValues(seriesMap["FRED:BAMLH0A0HYM2"])

  const vratio = alignFfill(vixPairs, vxvPairs)
    .filter(([, , vx]) => vx > 0)
    .map(([, vi, vx]) => vi / vx)

  const zAnfci = anfciVals.length > 0 ? populationZScore(anfciVals, w.weeklyLongZ, 0.8, 520) : null
  const zCmdi = cmdiVals.length > 0 ? populationZScore(cmdiVals, w.weeklyLongZ, 0.8, 520) : null
  const zVratio = vratio.length > 0 ? populationZScore(vratio, w.dailyZ, 0.8, 1260) : null

  const hasLongSuite = zAnfci !== null || zCmdi !== null || zVratio !== null
  let fRes: { readonly z: number | null; readonly denom: number | null }
  let zHyFallback: number | null = null
  if (hasLongSuite) {
    fRes = weightedZ(
      [
        [0.45, -1, zAnfci],
        [0.35, -1, zCmdi],
        [0.2, -1, zVratio]
      ],
      clip
    )
  } else {
    zHyFallback = hyVals.length > 0 ? populationZScore(hyVals, w.hyZ, 0.8, 756) : null
    fRes = weightedZ([[1.0, -1, zHyFallback]], clip)
  }

  const hyPct = hyVals.length > 0 ? percentileRank(hyVals, w.hyZ, 0.8, 756) : null
  let fState: string
  if (fRes.z !== null) {
    fState = fRes.z > 0.25 ? "CALM" : fRes.z < -0.75 ? "STRESSED" : "ELEVATED"
  } else if (hyPct !== null) {
    fState = hyPct < 30 ? "CALM" : hyPct < 70 ? "ELEVATED" : "STRESSED"
  } else {
    fState = "INSUFFICIENT"
  }

  const fDetailParts: string[] = []
  if (anfciVals.length > 0) fDetailParts.push(`ANFCI ${fmtSigned(anfciVals[anfciVals.length - 1]!, 2)}`)
  if (cmdiVals.length > 0) fDetailParts.push(`CMDI ${cmdiVals[cmdiVals.length - 1]!.toFixed(2)}`)
  if (vratio.length > 0) fDetailParts.push(`VIX/3M ${vratio[vratio.length - 1]!.toFixed(2)}`)
  if (hyPct !== null) fDetailParts.push(`HY p${hyPct.toFixed(0)}`)

  const pillarF: RecomputedPillar = {
    id: "F",
    label: "Stress",
    state: fState,
    detail: fDetailParts.length > 0 ? fDetailParts.join(" · ") : "N/A",
    z: fRes.z,
    parts: hasLongSuite
      ? [
          ...(anfciVals.length > 0 ? ["FRED:ANFCI"] : []),
          ...(cmdiVals.length > 0 ? ["EODHD:CMDI"] : []),
          ...(vixPairs.length > 0 ? ["FRED:VIXCLS"] : []),
          ...(hyVals.length > 0 ? ["FRED:BAMLH0A0HYM2"] : [])
        ]
      : ["FRED:BAMLH0A0HYM2"],
    denominatorW: fRes.denom,
    partsDetail: hasLongSuite
      ? [
          ...(anfciVals.length > 0
            ? [
                {
                  seriesId: "FRED:ANFCI",
                  role: (zAnfci !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zAnfci !== null ? 0.45 : null,
                  z: zAnfci !== null ? roundN(clamp(zAnfci, -clip, clip), 4) : null,
                  window: zAnfci !== null ? w.weeklyLongZ : null,
                  nObs: anfciVals.length,
                  ts: latestTs(seriesMap["FRED:ANFCI"])
                }
              ]
            : []),
          ...(cmdiVals.length > 0
            ? [
                {
                  seriesId: "EODHD:CMDI",
                  role: (zCmdi !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zCmdi !== null ? 0.35 : null,
                  z: zCmdi !== null ? roundN(clamp(zCmdi, -clip, clip), 4) : null,
                  window: zCmdi !== null ? w.weeklyLongZ : null,
                  nObs: cmdiVals.length,
                  ts: latestTs(seriesMap["EODHD:CMDI"])
                }
              ]
            : []),
          ...(vixPairs.length > 0
            ? [
                {
                  seriesId: "FRED:VIXCLS",
                  role: (zVratio !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zVratio !== null ? 0.2 : null,
                  z: zVratio !== null ? roundN(clamp(zVratio, -clip, clip), 4) : null,
                  window: zVratio !== null ? w.dailyZ : null,
                  nObs: vratio.length > 0 ? vratio.length : vixPairs.length,
                  ts: latestTs(seriesMap["FRED:VIXCLS"])
                }
              ]
            : [])
        ]
      : [
          {
            seriesId: "FRED:BAMLH0A0HYM2",
            role: "z",
            sign: -1,
            weight: zHyFallback !== null ? 1.0 : null,
            z: zHyFallback !== null ? roundN(clamp(zHyFallback, -clip, clip), 4) : null,
            window: w.hyZ,
            nObs: hyVals.length,
            ts: latestTs(seriesMap["FRED:BAMLH0A0HYM2"])
          }
        ]
  }
  return pillarF
}

export function computeDalioQuadrant(
  pillarD: Pick<RecomputedPillar, "z" | "state">,
  pillarC: Pick<RecomputedPillar, "heatZ" | "state">
): string {
  const growthZ = pillarD.z
  const heatZ = pillarC.heatZ ?? null

  if (growthZ !== null && Number.isFinite(growthZ) && heatZ !== null && Number.isFinite(heatZ)) {
    const g = growthZ >= 0 ? "+" : "-"
    const i = heatZ > 0 ? "+" : "-"
    if (g === "+" && i === "+") return "Reflation (growth↑ inflation↑)"
    if (g === "+" && i === "-") return "Disinflationary Growth (growth↑ inflation↓)"
    if (g === "-" && i === "+") return "Stagflation (growth↓ inflation↑)"
    return "Deflationary Contraction (growth↓ inflation↓)"
  }

  const growth = pillarD.state || "?"
  const inflation = pillarC.state || "?"
  if (growth.includes("INSUFFICIENT") || inflation.includes("INSUFFICIENT")) {
    return "N/A (insufficient data)"
  }
  let g: "+" | "-"
  if (
    growth.includes("ACCELERATING") ||
    growth.includes("STEADY") ||
    growth.includes("NEUTRAL") ||
    growth.includes("LOW")
  ) {
    g = "+"
  } else if (growth.includes("FLAT")) {
    return "N/A (growth flat)"
  } else {
    g = "-"
  }
  const i = inflation.includes("REACCEL") || inflation.includes("HIGH") ? "+" : "-"
  if (g === "+" && i === "+") return "Reflation (growth↑ inflation↑)"
  if (g === "+" && i === "-") return "Disinflationary Growth (growth↑ inflation↓)"
  if (g === "-" && i === "+") return "Stagflation (growth↓ inflation↑)"
  return "Deflationary Contraction (growth↓ inflation↓)"
}

export function evaluateContextRiskOverlays(
  canonicalAsset: CanonicalAssetInput,
  cleanParams: CalcParams
): { readonly baselineRiskGateActive: boolean; readonly overriddenGates: string[] } {
  const overriddenGates: string[] = []
  let baselineRiskGateActive = false

  if (canonicalAsset.crypto_risk_context?.veto_active) {
    baselineRiskGateActive = true
    if (!cleanParams.riskGatesEnabled) {
      for (const reason of canonicalAsset.crypto_risk_context.veto_reasons) {
        overriddenGates.push(`CRYPTO_VETO:${reason}`)
      }
      if (canonicalAsset.crypto_risk_context.veto_reasons.length === 0) {
        overriddenGates.push("CRYPTO_VETO")
      }
    }
  }

  if (canonicalAsset.metals_regime_context?.defensive_long_overlay_active) {
    baselineRiskGateActive = true
    if (!cleanParams.riskGatesEnabled) {
      overriddenGates.push("METALS_DEFENSIVE_OVERLAY")
    }
  }

  return { baselineRiskGateActive, overriddenGates }
}

export function evaluateFastDailyRiskGate(
  fd: CanonicalFastDailyDriver,
  canonicalAsset: CanonicalAssetInput,
  initialImpact: -1 | 0 | 1,
  cleanParams: CalcParams,
  disabledSet: ReadonlySet<string>,
  overriddenGates: string[]
): {
  readonly impact: -1 | 0 | 1
  readonly disabled: boolean
  readonly gateActive: boolean
  readonly riskGateOverridden: boolean
} {
  let impact = initialImpact
  const isFundingStressGate =
    fd.id === "sofr_iorb_scarcity" &&
    (canonicalAsset.group === "INDICES" || canonicalAsset.group === "CRYPTO") &&
    impact < 0
  const isEbpTailGate =
    fd.id === "fed_ebp" &&
    (canonicalAsset.group === "INDICES" || canonicalAsset.group === "CRYPTO") &&
    impact < 0
  const isBisGoldVetoGate =
    fd.id === "geo_energy_gold_bis1380" &&
    (canonicalAsset.symbol === "XAUUSD" || canonicalAsset.symbol === "XAGUSD") &&
    impact === 0 &&
    fd.value.toLowerCase().includes("vetoed")

  const gateActive = isFundingStressGate || isEbpTailGate || isBisGoldVetoGate
  const isDisabledByList = disabledSet.has(fd.id)
  const isFundingGateLoosened =
    isFundingStressGate && (!cleanParams.riskGatesEnabled || isDisabledByList)
  const isEbpGateLoosened =
    isEbpTailGate && (!cleanParams.riskGatesEnabled || isDisabledByList)
  const isBisVetoLoosened = isBisGoldVetoGate && !cleanParams.riskGatesEnabled

  if (isFundingGateLoosened && !overriddenGates.includes("SOFR_SCARCITY_RISK_GATE")) {
    overriddenGates.push("SOFR_SCARCITY_RISK_GATE")
  }
  if (isEbpGateLoosened && !overriddenGates.includes("EBP_TAIL_RISK_GUARD")) {
    overriddenGates.push("EBP_TAIL_RISK_GUARD")
  }
  if (isBisVetoLoosened) {
    if (!overriddenGates.includes("BIS1380_CREDIT_LIQ_VETO")) {
      overriddenGates.push("BIS1380_CREDIT_LIQ_VETO")
    }
    impact = 1
  }

  const disabled = isDisabledByList || isFundingGateLoosened || isEbpGateLoosened
  return {
    impact,
    disabled,
    gateActive,
    riskGateOverridden: isFundingGateLoosened || isEbpGateLoosened || isBisVetoLoosened
  }
}

export function evaluateCanonicalRiskGate(
  drv: CanonicalAssetDriver,
  canonicalAsset: CanonicalAssetInput,
  impact: -1 | 0 | 1,
  cleanParams: CalcParams,
  disabledSet: ReadonlySet<string>,
  overriddenGates: string[]
): {
  readonly disabled: boolean
  readonly gateActive: boolean
  readonly riskGateOverridden: boolean
} {
  const isEbpTailGate =
    drv.id === "fed_ebp" &&
    (canonicalAsset.group === "INDICES" || canonicalAsset.group === "CRYPTO") &&
    impact < 0
  const isDisabledByList = disabledSet.has(drv.id)
  const isGateLoosened = isEbpTailGate && (!cleanParams.riskGatesEnabled || isDisabledByList)
  if (isGateLoosened && !overriddenGates.includes("EBP_TAIL_RISK_GUARD")) {
    overriddenGates.push("EBP_TAIL_RISK_GUARD")
  }
  return {
    disabled: isDisabledByList || isGateLoosened,
    gateActive: isEbpTailGate,
    riskGateOverridden: isGateLoosened
  }
}
