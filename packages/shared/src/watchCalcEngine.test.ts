import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import {
  DAILY_1_5D_PARAMS,
  MACRO_CYCLE_60D_PARAMS,
  RESET_TO_DEFAULT,
  WATCH_PRESETS,
  countModifiedParams,
  getPresetParams,
  hasParamsInQuery,
  isModifiedFromDefault,
  normalizePillarWeights,
  parseParamsFromQuery,
  serializeParamsToQuery
} from "./watchPresets.ts"
import {
  SHAPLEY_BASE_CANDIDATES,
  annualize3m,
  computeExactShapleyFromMatrix,
  computeLiveExactShapleyR2,
  computeNetLiquidityMillions,
  deltaOverWindow,
  pctChangeOverWindow,
  percentileRank,
  populationZScore,
  rebaseBase100,
  recomputeAssetImpact,
  recomputeMacroPillars,
  rollingBands,
  rollingCorrelation
} from "./watchCalcEngine.ts"
import type { CanonicalAssetInput, SeriesMap, SeriesPoint } from "./watchCalcEngine.ts"

function makeDates(count: number, startYear = 2020, stepDays = 1): string[] {
  const out: string[] = []
  const base = Date.UTC(startYear, 0, 1)
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(base + i * stepDays * 86_400_000)
    out.push(dt.toISOString().slice(0, 10))
  }
  return out
}

function makeDailySeries(count: number, fn: (i: number) => number, startYear = 2019): SeriesPoint[] {
  const dates = makeDates(count, startYear, 1)
  return dates.map((d, i) => [d, fn(i)] as const)
}

function makeWeeklySeries(count: number, fn: (i: number) => number, startYear = 2012): SeriesPoint[] {
  const dates = makeDates(count, startYear, 7)
  return dates.map((d, i) => [d, fn(i)] as const)
}

function makeMonthlySeries(count: number, fn: (i: number) => number, startYear = 2014): SeriesPoint[] {
  const out: SeriesPoint[] = []
  let y = startYear
  let m = 1
  for (let i = 0; i < count; i += 1) {
    const ts = `${y}-${String(m).padStart(2, "0")}-01`
    out.push([ts, fn(i)] as const)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return out
}

function buildFullMacroSeriesMap(): SeriesMap {
  return {
    "FRED:DFF": makeDailySeries(1400, (i) => 2.5 + Math.sin(i * 0.01) * 1.5 + i * 0.001),
    "FRED:DGS2": makeDailySeries(1400, (i) => 2.8 + Math.cos(i * 0.015) * 1.2 + i * 0.0008),
    "FRED:T10Y3M": makeDailySeries(1400, (i) => 0.4 + Math.sin(i * 0.02) * 0.9),
    "CLEVE:EXPINF_1Y": makeMonthlySeries(100, (i) => 2.2 + Math.sin(i * 0.1) * 0.4),
    "NYFED:HLW_RSTAR": makeMonthlySeries(100, () => 0.8),
    "FRED:DFII10": makeDailySeries(1400, (i) => 1.5 + Math.sin(i * 0.012) * 0.7 + i * 0.0002),
    "NYFED:ACMTP10": makeDailySeries(1400, (i) => 0.2 + Math.cos(i * 0.018) * 0.4),
    "FRED:PCEPILFE": makeMonthlySeries(90, (i) => 100 * Math.pow(1.0022, i)),
    "NYFED:MCT": makeMonthlySeries(90, (i) => 2.4 + Math.sin(i * 0.15) * 0.5),
    "FRED:DALLAS_TRIM_12M": makeMonthlySeries(90, (i) => 2.5 + Math.cos(i * 0.12) * 0.4),
    "FRED:CPIAUCSL": makeMonthlySeries(90, (i) => 250 * Math.pow(1.0025, i)),
    "FRED:CFNAIMA3": makeMonthlySeries(90, (i) => 0.1 + Math.sin(i * 0.2) * 0.35),
    "FRED:SAHMREALTIME": makeMonthlySeries(90, (i) => 0.15 + Math.abs(Math.sin(i * 0.1)) * 0.15),
    "FRED:ICSA": makeWeeklySeries(300, (i) => 220000 + Math.sin(i * 0.1) * 18000),
    "FRED:CCSA": makeWeeklySeries(300, (i) => 1800000 + Math.cos(i * 0.1) * 120000),
    "FRED:GDPNOW": makeWeeklySeries(50, () => 2.4),
    "FRED:WALCL": makeWeeklySeries(320, (i) => 7000000 + Math.sin(i * 0.05) * 400000),
    "FISCAL:TGA_DAILY": makeDailySeries(1400, (i) => 600000 + Math.cos(i * 0.02) * 80000),
    "FRED:RRPONTSYD": makeDailySeries(1400, (i) => 250 + Math.sin(i * 0.015) * 100),
    "FRED:WRESBAL": makeWeeklySeries(320, (i) => 3200000 + Math.cos(i * 0.06) * 200000),
    "FRED:ANFCI": makeWeeklySeries(560, (i) => -0.3 + Math.sin(i * 0.04) * 0.4),
    "EODHD:CMDI": makeWeeklySeries(560, (i) => 0.25 + Math.cos(i * 0.04) * 0.15),
    "FRED:VIXCLS": makeDailySeries(1400, (i) => 18 + Math.sin(i * 0.03) * 4),
    "FRED:VXVCLS": makeDailySeries(1400, (i) => 20 + Math.cos(i * 0.025) * 3),
    "FRED:BAMLH0A0HYM2": makeDailySeries(900, (i) => 3.5 + Math.sin(i * 0.02) * 0.6)
  }
}

describe("watchPresets", () => {
  it("exposes all 4 presets with swing_20d_default matching calibrated baseline", () => {
    assert.equal(Object.keys(WATCH_PRESETS).length, 4)
    assert.equal(RESET_TO_DEFAULT.presetId, "swing_20d_default")
    assert.equal(RESET_TO_DEFAULT.deltaLookbackDays, 20)
    assert.equal(RESET_TO_DEFAULT.zBaselineDays, 1260)
    assert.equal(RESET_TO_DEFAULT.shapleyWindowDays, 90)
    assert.equal(RESET_TO_DEFAULT.shapleyHalfLifeDays, 18)
    assert.equal(RESET_TO_DEFAULT.verdictBand, 20)
    assert.equal(RESET_TO_DEFAULT.riskGatesEnabled, true)
    assert.equal(isModifiedFromDefault(RESET_TO_DEFAULT), false)
    assert.equal(countModifiedParams(RESET_TO_DEFAULT), 0)
  })

  it("tracks modified parameters across presets and custom edits", () => {
    assert.equal(isModifiedFromDefault(DAILY_1_5D_PARAMS), true)
    assert.equal(countModifiedParams(DAILY_1_5D_PARAMS), 4)
    assert.equal(isModifiedFromDefault(MACRO_CYCLE_60D_PARAMS), true)
    assert.ok(countModifiedParams(MACRO_CYCLE_60D_PARAMS) >= 9)

    const custom = {
      ...getPresetParams("custom"),
      deltaLookbackDays: 45,
      riskGatesEnabled: false,
      driverWeightOverrides: { real_yield: 28 },
      disabledDrivers: ["cnn_fg"]
    }
    assert.equal(isModifiedFromDefault(custom), true)
    assert.equal(countModifiedParams(custom), 4)
  })

  it("round-trips query string serialization and parsing cleanly", () => {
    assert.equal(serializeParamsToQuery(RESET_TO_DEFAULT), "")
    assert.equal(hasParamsInQuery(""), false)

    const custom = {
      ...getPresetParams("custom"),
      deltaLookbackDays: 60,
      zBaselineDays: 756,
      shapleyWindowDays: 120,
      shapleyHalfLifeDays: 30,
      verdictBand: 25,
      riskGatesEnabled: false,
      pillarWeights: normalizePillarWeights({ A: 10, B: 10, C: 25, D: 25, E: 20, F: 10 }),
      disabledDrivers: ["news_sentiment", "finra_short"],
      driverWeightOverrides: { real_yield: 26, broad_usd: 22 }
    }
    const qs = serializeParamsToQuery(custom)
    assert.ok(qs.includes("preset=custom"))
    assert.ok(qs.includes("rg=0"))
    assert.equal(hasParamsInQuery(`?${qs}`), true)

    const parsed = parseParamsFromQuery(`?${qs}`)
    assert.equal(parsed.presetId, "custom")
    assert.equal(parsed.deltaLookbackDays, 60)
    assert.equal(parsed.zBaselineDays, 756)
    assert.equal(parsed.shapleyWindowDays, 120)
    assert.equal(parsed.shapleyHalfLifeDays, 30)
    assert.equal(parsed.verdictBand, 25)
    assert.equal(parsed.riskGatesEnabled, false)
    assert.deepEqual(parsed.disabledDrivers, ["finra_short", "news_sentiment"])
    assert.deepEqual(parsed.driverWeightOverrides, { broad_usd: 22, real_yield: 26 })
    assert.ok(Math.abs(parsed.pillarWeights.C - 0.25) < 0.01)
  })
})

describe("core math parity with transforms/core.py", () => {
  it("matches Python zscore, percentile_rank, momentum, and annualize_3m", () => {
    const vals = Array.from({ length: 60 }, (_, i) => 100.0 + i * 0.5 + Math.sin(i * 0.3) * 2.0)
    const z50 = populationZScore(vals, 50)
    const p50 = percentileRank(vals, 50)
    const m20 = deltaOverWindow(vals, 20)
    const a3m = annualize3m(0.002, 0.003, 0.004)

    assert.ok(z50 !== null && Math.abs(z50 - 1.433476661132583) < 1e-9)
    assert.equal(p50, 100.0)
    assert.ok(m20 !== null && Math.abs(m20 - 9.69880226825569) < 1e-9)
    assert.ok(Math.abs(a3m - 0.03659585866124759) < 1e-12)
  })

  it("enforces 0.8 * window min-obs guard and zero-variance guard", () => {
    const shortArr = Array.from({ length: 39 }, (_, i) => i + 1)
    assert.equal(populationZScore(shortArr, 50), null)
    assert.equal(percentileRank(shortArr, 50), null)
    const flatArr = Array.from({ length: 50 }, () => 42.0)
    assert.equal(populationZScore(flatArr, 50), null)
    const pct = pctChangeOverWindow([100, 110, 121], 2)
    assert.ok(pct !== null && Math.abs(pct - 21.0) < 1e-12)
    assert.equal(computeNetLiquidityMillions(7_000_000, 600_000, 200), 6_200_000)
  })

  it("computes rollingBands, rebaseBase100, and rollingCorrelation accurately", () => {
    const ptsA = makeDailySeries(80, (i) => 100 + i * 0.8 + Math.sin(i * 0.2) * 3)
    const ptsB = makeDailySeries(80, (i) => 50 + i * 0.4 + Math.sin(i * 0.2) * 1.5)
    const bands = rollingBands(ptsA, 20, 0.8)
    assert.equal(bands.length, 80)
    assert.equal(bands[5]!.p20, null)
    assert.ok(bands[79]!.p20 !== null && bands[79]!.p80 !== null)
    assert.ok(bands[79]!.p20! <= bands[79]!.p50! && bands[79]!.p50! <= bands[79]!.p80!)
    assert.ok(bands[79]!.lower1Sigma! < bands[79]!.upper1Sigma!)

    const rebased = rebaseBase100(ptsA)
    assert.equal(rebased.length, 80)
    assert.equal(rebased[0]![1], 100)

    const corr = rollingCorrelation(ptsA, ptsB, 30)
    assert.equal(corr.length, 50)
    assert.ok(corr[corr.length - 1]![1] > 0.99)
  })
})

describe("recomputeMacroPillars and recomputeAssetImpact", () => {
  it("recomputes pillars A..F, Dalio quadrant, and ghostBaseline under presets", () => {
    const sMap = buildFullMacroSeriesMap()
    const baseRes = recomputeMacroPillars(sMap, RESET_TO_DEFAULT)
    assert.equal(baseRes.isModified, false)
    assert.equal(baseRes.deltaFromBaseline, 0)
    assert.ok(baseRes.pillars.A.z !== null)
    assert.ok(baseRes.pillars.B.z !== null)
    assert.ok(baseRes.pillars.C.z !== null)
    assert.ok(baseRes.pillars.D.z !== null)
    assert.ok(baseRes.pillars.E.z !== null)
    assert.ok(baseRes.pillars.F.z !== null)
    assert.ok(baseRes.regimeScore >= -2 && baseRes.regimeScore <= 2)
    assert.ok(baseRes.quadrant.length > 0)

    const macroCycleRes = recomputeMacroPillars(sMap, MACRO_CYCLE_60D_PARAMS)
    assert.equal(macroCycleRes.isModified, true)
    assert.equal(macroCycleRes.ghostBaseline.regimeScore, baseRes.regimeScore)
    assert.equal(macroCycleRes.ghostBaseline.quadrant, baseRes.quadrant)
    assert.ok(macroCycleRes.pillars.F.z !== null)
    const fParts = Object.fromEntries(
      (macroCycleRes.pillars.F.partsDetail ?? []).map((p) => [p.seriesId, p])
    )
    assert.ok(fParts["FRED:ANFCI"]?.z !== null && fParts["FRED:ANFCI"]?.role === "z")
    assert.ok(fParts["EODHD:CMDI"]?.z !== null && fParts["EODHD:CMDI"]?.role === "z")
    assert.ok(fParts["FRED:VIXCLS"]?.z !== null && fParts["FRED:VIXCLS"]?.role === "z")
    assert.match(macroCycleRes.pillars.F.detail, /HY p\d+/)
  })

  it("preserves baseline score/verdict on swing_20d_default and flags riskGateOverridden when loosened", () => {
    const btcAsset: CanonicalAssetInput = {
      symbol: "BTCUSD",
      name: "Bitcoin",
      group: "CRYPTO",
      score: 12,
      verdict: "MIXED",
      drivers: [
        {
          id: "broad_usd",
          domain: "MACRO",
          label: "Fed Broad Dollar",
          reading: "122.0 (-1.0%/20d)",
          impact: 1,
          weight: 18,
          reason_id: "USD lemah.",
          reason_en: "USD weak."
        },
        {
          id: "fed_ebp",
          domain: "MACRO",
          label: "Fed EBP Tail Guard",
          reading: "+0.65 pp · TAIL GUARD",
          impact: -1,
          weight: 12,
          reason_id: "Stres kredit aktif.",
          reason_en: "Credit stress active."
        },
        {
          id: "etf_flow",
          domain: "FLOW",
          label: "Spot ETF 5D Net Flow",
          reading: "+120.0M USD",
          impact: 1,
          weight: 16,
          reason_id: "Arus masuk ETF.",
          reason_en: "ETF inflows."
        }
      ],
      fast_daily_bias: {
        horizon: "1-5D",
        score: 45,
        verdict: "BULLISH_1_5D",
        active_signals: 2,
        drivers: [
          {
            id: "dxy_daily_5d",
            label: "Daily DXY 5D",
            value: "-0.8%",
            impact: 1,
            weight: 18,
            note_id: "USD turun.",
            note_en: "USD down."
          },
          {
            id: "spot_etf_5d",
            label: "Spot ETF 5D",
            value: "+$180M",
            impact: 1,
            weight: 14,
            note_id: "Inflow kuat.",
            note_en: "Strong inflow."
          }
        ]
      },
      crypto_risk_context: {
        veto_active: true,
        veto_reasons: ["PILLAR_F_STRESS"],
        posture: "DEFENSIVE_VETO"
      }
    }

    const defaultRes = recomputeAssetImpact(btcAsset, {}, RESET_TO_DEFAULT)
    assert.equal(defaultRes.baselineScore, 12)
    assert.equal(defaultRes.baselineVerdict, "MIXED")
    assert.equal(defaultRes.riskGateOverridden, false)
    assert.equal(defaultRes.baselineRiskGateActive, true)

    const dailyRes = recomputeAssetImpact(btcAsset, {}, DAILY_1_5D_PARAMS)
    assert.equal(dailyRes.presetId, "daily_1_5d")
    assert.equal(dailyRes.score, 100)
    assert.equal(dailyRes.verdict, "TAILWIND")
    assert.equal(dailyRes.baselineScore, 12)

    const loosened = recomputeAssetImpact(btcAsset, {}, {
      ...getPresetParams("custom"),
      riskGatesEnabled: false
    })
    assert.equal(loosened.riskGateOverridden, true)
    assert.ok(loosened.overriddenGates.includes("CRYPTO_VETO:PILLAR_F_STRESS"))
    assert.ok(loosened.overriddenGates.includes("EBP_TAIL_RISK_GUARD"))
    assert.equal(loosened.score, 100)
    assert.equal(loosened.verdict, "TAILWIND")
    assert.equal(loosened.baselineScore, 12)
    assert.equal(loosened.baselineVerdict, "MIXED")
  })

  it("recomputes fed_liquidity from Net Liquidity first with FRED:WALCL fallback matching Python macro_drivers.py", () => {
    const asset: CanonicalAssetInput = {
      symbol: "XAUUSD",
      name: "Gold Spot",
      group: "METALS",
      score: 0,
      verdict: "MIXED",
      drivers: [
        {
          id: "fed_liquidity",
          domain: "MACRO",
          label: "Fed Liquidity",
          reading: "$7.00T (+0.0B/4w)",
          impact: 0,
          weight: 15,
          reason_id: "Netral.",
          reason_en: "Neutral."
        }
      ]
    }
    const walclFlat = makeWeeklySeries(20, () => 7_000_000, 2025)
    const tga = makeWeeklySeries(20, (i) => (i >= 16 ? 500_000 : 600_000), 2025)
    const rrp = makeWeeklySeries(20, (i) => (i >= 16 ? 150 : 200), 2025)

    const flatWalclRes = recomputeAssetImpact(
      asset,
      {
        "FRED:WALCL": walclFlat,
        "FISCAL:TGA_DAILY": tga,
        "FRED:RRPONTSYD": rrp
      },
      { ...getPresetParams("custom"), deltaLookbackDays: 25 }
    )
    const nlDrv = flatWalclRes.drivers[0]!
    assert.equal(nlDrv.recomputedFromRaw, true)
    assert.equal(nlDrv.impact, 1)
    assert.match(nlDrv.reading, /^\$6\.35T \(\+150\.0B\/5w\)$/)

    const walclFalling = makeWeeklySeries(20, (i) => 7_000_000 - i * 10_000, 2025)
    const fallingRes = recomputeAssetImpact(
      asset,
      { "FRED:WALCL": walclFalling },
      { ...getPresetParams("custom"), deltaLookbackDays: 25 }
    )
    const fbDrv = fallingRes.drivers[0]!
    assert.equal(fbDrv.recomputedFromRaw, true)
    assert.equal(fbDrv.impact, -1)
    assert.match(fbDrv.reading, /^\$6\.81T \(-50\.0B\/5w\)$/)
  })

  it("respects disabledDrivers, driverWeightOverrides, and riskGatesEnabled in daily_1_5d without breaking mode", () => {
    const cryptoAsset: CanonicalAssetInput = {
      symbol: "BTCUSD",
      name: "Bitcoin",
      group: "CRYPTO",
      score: 10,
      verdict: "MIXED",
      drivers: [
        {
          id: "g4_liquidity",
          domain: "MACRO",
          label: "G4 Liquidity",
          reading: "+$100B",
          impact: 1,
          weight: 20,
          reason_id: "Likuiditas naik.",
          reason_en: "Liquidity up."
        }
      ],
      fast_daily_bias: {
        horizon: "1-5D",
        score: -8,
        verdict: "NEUTRAL_1_5D",
        active_signals: 3,
        drivers: [
          {
            id: "dxy_daily_5d",
            label: "Daily DXY 5D",
            value: "-0.9%",
            impact: 1,
            weight: 18,
            note_id: "USD turun.",
            note_en: "USD down."
          },
          {
            id: "spot_etf_5d",
            label: "Spot ETF 5D",
            value: "-$120M",
            impact: -1,
            weight: 14,
            note_id: "Outflow.",
            note_en: "Outflow."
          },
          {
            id: "sofr_iorb_scarcity",
            label: "SOFR-IORB Scarcity",
            value: "TIGHTENING (+10.0bp)",
            impact: -1,
            weight: 14,
            note_id: "Funding ketat.",
            note_en: "Funding tight."
          }
        ]
      }
    }

    const baseDaily = recomputeAssetImpact(cryptoAsset, {}, DAILY_1_5D_PARAMS)
    assert.equal(baseDaily.drivers.length, 3)
    assert.equal(baseDaily.baselineRiskGateActive, true)
    assert.equal(baseDaily.riskGateOverridden, false)
    assert.equal(baseDaily.score, -22)

    const disabledOne = recomputeAssetImpact(cryptoAsset, {}, {
      ...DAILY_1_5D_PARAMS,
      presetId: "custom",
      disabledDrivers: ["spot_etf_5d"]
    })
    assert.equal(disabledOne.drivers.map((d) => d.id).join(","), "dxy_daily_5d,spot_etf_5d,sofr_iorb_scarcity")
    assert.equal(disabledOne.drivers.find((d) => d.id === "spot_etf_5d")?.disabled, true)
    assert.equal(disabledOne.score, 13)

    const weightedOne = recomputeAssetImpact(cryptoAsset, {}, {
      ...DAILY_1_5D_PARAMS,
      presetId: "custom",
      driverWeightOverrides: { dxy_daily_5d: 30 }
    })
    assert.equal(weightedOne.drivers.map((d) => d.id).join(","), "dxy_daily_5d,spot_etf_5d,sofr_iorb_scarcity")
    assert.equal(weightedOne.drivers.find((d) => d.id === "dxy_daily_5d")?.effectiveWeight, 30)
    assert.equal(weightedOne.score, 3)

    const gateOff = recomputeAssetImpact(cryptoAsset, {}, {
      ...DAILY_1_5D_PARAMS,
      riskGatesEnabled: false
    })
    assert.equal(gateOff.riskGateOverridden, true)
    assert.ok(gateOff.overriddenGates.includes("SOFR_SCARCITY_RISK_GATE"))
    const sofrDrv = gateOff.drivers.find((d) => d.id === "sofr_iorb_scarcity")!
    assert.equal(sofrDrv.disabled, true)
    assert.equal(sofrDrv.riskGateOverridden, true)
    assert.equal(gateOff.score, 13)

    const gateOffCustom = recomputeAssetImpact(cryptoAsset, {}, {
      ...DAILY_1_5D_PARAMS,
      presetId: "custom",
      riskGatesEnabled: false
    })
    assert.equal(gateOffCustom.drivers.map((d) => d.id).join(","), "dxy_daily_5d,spot_etf_5d,sofr_iorb_scarcity")
    assert.equal(gateOffCustom.riskGateOverridden, true)
    assert.equal(gateOffCustom.score, 13)

    const goldAsset: CanonicalAssetInput = {
      symbol: "XAUUSD",
      name: "Gold Spot",
      group: "METALS",
      score: 10,
      verdict: "MIXED",
      drivers: [],
      fast_daily_bias: {
        horizon: "1-5D",
        score: 0,
        verdict: "NEUTRAL_1_5D",
        active_signals: 0,
        drivers: [
          {
            id: "geo_energy_gold_bis1380",
            label: "Geo/Energy Safe-Haven",
            value: "CL1 5d +5.2% (Vetoed: Credit/Liq Stress)",
            impact: 0,
            weight: 14,
            note_id: "Tertahan stres kredit.",
            note_en: "Suppressed by credit stress."
          }
        ]
      }
    }
    const goldGateOff = recomputeAssetImpact(goldAsset, {}, {
      ...DAILY_1_5D_PARAMS,
      riskGatesEnabled: false
    })
    assert.equal(goldGateOff.riskGateOverridden, true)
    assert.ok(goldGateOff.overriddenGates.includes("BIS1380_CREDIT_LIQ_VETO"))
    assert.equal(goldGateOff.drivers[0]?.impact, 1)
    assert.equal(goldGateOff.score, 100)
  })

  it("filters Saturday/Sunday bars in copper_gold_ratio and updates driver reasons when impact flips", () => {
    const weekdayDates: string[] = []
    const allDatesWithWeekends: string[] = []
    const startMs = Date.UTC(2026, 0, 5)
    for (let i = 0; i < 40; i += 1) {
      const dt = new Date(startMs + i * 86_400_000)
      const iso = dt.toISOString().slice(0, 10)
      allDatesWithWeekends.push(iso)
      const dow = dt.getUTCDay()
      if (dow !== 0 && dow !== 6) {
        weekdayDates.push(iso)
      }
    }
    const hgPts: SeriesPoint[] = allDatesWithWeekends.map((d) => {
      const dow = new Date(`${d}T00:00:00Z`).getUTCDay()
      if (dow === 0 || dow === 6) return [d, 999] as const
      const idx = weekdayDates.indexOf(d)
      return [d, idx >= weekdayDates.length - 1 ? 4.064 : 4.0] as const
    })
    const xauPts: SeriesPoint[] = allDatesWithWeekends.map((d) => {
      const dow = new Date(`${d}T00:00:00Z`).getUTCDay()
      if (dow === 0 || dow === 6) return [d, 100] as const
      return [d, 2500] as const
    })
    const asset: CanonicalAssetInput = {
      symbol: "ES1",
      name: "S&P 500 Futures",
      group: "INDICES",
      score: 10,
      verdict: "MIXED",
      drivers: [
        {
          id: "copper_gold_ratio",
          domain: "MACRO",
          label: "Copper / Gold Ratio",
          reading: "1.600 (+4.5%/20d)",
          impact: 1,
          weight: 12,
          reason_id: "Rasio tembaga/emas menguat tajam.",
          reason_en: "Copper/gold ratio surging sharply."
        }
      ]
    }
    const customParams = { ...getPresetParams("custom"), zBaselineDays: 756 }
    const macroCtx = recomputeMacroPillars({}, customParams)
    const res = recomputeAssetImpact(
      asset,
      { "PRICE:HG1": hgPts, "PRICE:XAUUSD": xauPts },
      customParams,
      macroCtx
    )
    const cg = res.drivers[0]!
    assert.equal(cg.recomputedFromRaw, true)
    assert.equal(cg.reading, "1.626 (+1.6%/20d)")
    assert.equal(cg.impact, 0)
    assert.notEqual(cg.reasonEn, "Copper/gold ratio surging sharply.")
    assert.notEqual(cg.reasonId, "Rasio tembaga/emas menguat tajam.")
    assert.ok(cg.reasonEn.includes("neutral"))
    assert.ok(cg.reasonId.includes("netral"))
  })
})

describe("Exact Shapley R² parity and invariants", () => {
  it("matches Python daily_drivers.py exact Shapley R² and EWMA betas", () => {
    const n = 40
    const f1 = Array.from({ length: n }, (_, i) => Math.sin(i * 0.4))
    const f2 = Array.from({ length: n }, (_, i) => Math.cos(i * 0.25))
    const f3 = Array.from({ length: n }, (_, i) => ((i % 7) - 3) * 0.3)
    const y = Array.from(
      { length: n },
      (_, i) => 0.65 * f1[i]! - 0.35 * f2[i]! + 0.15 * f3[i]! + Math.sin(i * 1.7) * 0.1
    )
    const xRows = Array.from({ length: n }, (_, i) => [f1[i]!, f2[i]!, f3[i]!] as const)

    const res = computeExactShapleyFromMatrix(
      y,
      xRows,
      ["dxy_daily", "real_yield_10y", "hy_oas"],
      18
    )
    assert.ok(res !== null)
    assert.ok(Math.abs(res.totalR2 - 0.9866) <= 0.0005)
    assert.equal(res.factors.length, 3)

    const byId = Object.fromEntries(res.factors.map((f) => [f.id, f]))
    assert.ok(Math.abs(byId.dxy_daily!.shapleyR2 - 0.6602) <= 0.0005)
    assert.ok(Math.abs(byId.dxy_daily!.ewmaBeta - 0.768) <= 0.002)
    assert.ok(Math.abs(byId.dxy_daily!.ewmaCorr - 0.879) <= 0.002)
    assert.ok(Math.abs(byId.real_yield_10y!.shapleyR2 - 0.2964) <= 0.0005)
    assert.ok(Math.abs(byId.real_yield_10y!.ewmaBeta - -0.44) <= 0.002)
    assert.ok(Math.abs(byId.hy_oas!.shapleyR2 - 0.0301) <= 0.0005)

    let shareSum = 0
    for (const f of res.factors) {
      assert.ok(f.shapleyR2 >= 0)
      assert.ok(f.sharePct >= 0)
      shareSum += f.sharePct
    }
    assert.ok(Math.abs(shareSum - 100.0) < 1e-6)
  })

  it("computes live Shapley R² from series points with own-vol exclusion and k<=7 cap", () => {
    const dates = makeDates(110, 2025, 1)
    const dxyPts: SeriesPoint[] = dates.map((d, i) => [d, 100 * Math.exp(Math.sin(i * 0.2) * 0.02)] as const)
    const ryPts: SeriesPoint[] = dates.map((d, i) => [d, 1.8 + Math.cos(i * 0.15) * 0.2] as const)
    const vixPts: SeriesPoint[] = dates.map((d, i) => [d, 17 + Math.sin(i * 0.3) * 2.5] as const)
    const hyPts: SeriesPoint[] = dates.map((d, i) => [d, 3.4 + Math.cos(i * 0.18) * 0.25] as const)
    const targetPts: SeriesPoint[] = dates.map((d, i) => {
      const p = 5000 * Math.exp(-0.015 * Math.sin(i * 0.2) - 0.02 * Math.cos(i * 0.15) + 0.001 * i)
      return [d, p] as const
    })

    const res = computeLiveExactShapleyR2(
      targetPts,
      {
        dxy_daily: dxyPts,
        real_yield_10y: ryPts,
        vix_vol: vixPts,
        hy_oas: hyPts
      },
      90,
      18,
      { symbol: "ES1" }
    )
    assert.ok(res !== null)
    assert.deepEqual(res.excludedOwnVol, ["vix_vol"])
    assert.equal(res.factors.some((f) => f.id === "vix_vol"), false)
    const shareSum = res.factors.reduce((acc, f) => acc + f.sharePct, 0)
    assert.ok(Math.abs(shareSum - 100.0) < 1e-6)
    for (const f of res.factors) {
      assert.ok(f.shapleyR2 >= 0)
    }
  })

  it("matches Python 7-factor candidate universe, excludes gvz_vol from non-metals, and uses level diff for vix_vol", () => {
    assert.deepEqual(SHAPLEY_BASE_CANDIDATES, [
      "dxy_daily",
      "real_yield_10y",
      "yield_2y",
      "breakeven_10y",
      "hy_oas",
      "oil_cl1",
      "vix_vol"
    ])
    const dates = makeDates(110, 2025, 1)
    const factorMap: Record<string, SeriesPoint[]> = {
      dxy_daily: dates.map((d, i) => [d, 100 + Math.sin(i * 0.21) * 3] as const),
      real_yield_10y: dates.map((d, i) => [d, 1.8 + Math.cos(i * 0.17) * 0.25] as const),
      yield_2y: dates.map((d, i) => [d, 4.1 + Math.sin(i * 0.13) * 0.3] as const),
      breakeven_10y: dates.map((d, i) => [d, 2.3 + Math.cos(i * 0.19) * 0.15] as const),
      hy_oas: dates.map((d, i) => [d, 3.4 + Math.sin(i * 0.23) * 0.4] as const),
      oil_cl1: dates.map((d, i) => [d, 72 + Math.cos(i * 0.15) * 6] as const),
      vix_vol: dates.map((d, i) => [d, 18 + Math.sin(i * 0.29) * 5] as const),
      gvz_vol: dates.map((d, i) => [d, 16 + Math.cos(i * 0.31) * 4] as const)
    }
    const targetPts: SeriesPoint[] = dates.map((d, i) => [
      d,
      5000 * Math.exp(0.0005 * i - 0.008 * Math.sin(i * 0.29) + 0.004 * Math.cos(i * 0.17))
    ] as const)

    for (const sym of ["ES1", "NQ1", "YM1", "CL1", "BZ1", "DXY", "EURUSD", "BTCUSD"]) {
      const res = computeLiveExactShapleyR2(targetPts, factorMap, 90, 18, { symbol: sym })
      assert.ok(res !== null)
      assert.equal(res.factors.some((f) => f.id === "gvz_vol"), false)
    }

    const esRes = computeLiveExactShapleyR2(targetPts, factorMap, 90, 18, { symbol: "ES1" })
    assert.ok(esRes !== null)
    assert.equal(esRes.factors.length, 6)
    assert.equal(esRes.factors.some((f) => f.id === "vix_vol"), false)
    assert.equal(esRes.factors.some((f) => f.id === "gvz_vol"), false)

    const btcDiff = computeLiveExactShapleyR2(targetPts, factorMap, 90, 18, {
      symbol: "BTCUSD",
      factorReturnModes: { vix_vol: "diff" }
    })
    const btcDefault = computeLiveExactShapleyR2(targetPts, factorMap, 90, 18, {
      symbol: "BTCUSD"
    })
    assert.ok(btcDiff !== null && btcDefault !== null)
    assert.equal(btcDefault.totalR2, btcDiff.totalR2)
    assert.deepEqual(
      btcDefault.factors.map((f) => [f.id, f.shapleyR2]),
      btcDiff.factors.map((f) => [f.id, f.shapleyR2])
    )
  })
})

describe("zero code comments compliance", () => {
  it("contains zero line or block comments in watchPresets, watchCalcEngine, and watchVerdicts", () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const files = [
      "watchPresets.ts",
      "watchCalcEngine.ts",
      "watchVerdicts.ts",
      "watchCalcEngine.test.ts",
      "watchVerdicts.test.ts"
    ]
    const commentRegex = /(^|[^:"'`])\/\/|\/\*|\*\//m
    for (const fname of files) {
      const text = readFileSync(join(here, fname), "utf8")
      const withoutStrings = text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, "")
      assert.equal(
        commentRegex.test(withoutStrings),
        false,
        `Found forbidden comment token in ${fname}`
      )
    }
  })
})
