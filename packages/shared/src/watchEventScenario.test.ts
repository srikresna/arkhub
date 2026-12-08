import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  computeEventScenarioPlaybook,
  computePortfolioEventScenarioImpact,
  computeRawPrintToSurpriseZ,
  resolveFxPipSize,
  WATCH_GLOSSARY,
  WATCH_GLOSSARY_QUANT_EXTRA
} from "./index"

const EXPECTED_I107_GLOSSARY_KEYS = [
  "nowcast_pit_skill",
  "scenario_beta_regime",
  "vol_underpriced_ratio",
  "cot_squeeze_asymmetry",
  "news_catalyst_shock"
] as const

describe("I-107 watchEventScenario pure-math scenario calculator", () => {
  test("computeRawPrintToSurpriseZ handles exact math, clamping, and invalid sigmaPit guards", () => {
    expect(computeRawPrintToSurpriseZ(3.2, 3.0, 0.1)).toBe(2)
    expect(computeRawPrintToSurpriseZ(3.0, 3.0, 0.1)).toBe(0)
    expect(Object.is(computeRawPrintToSurpriseZ(3.0, 3.0, 0.1), -0)).toBe(false)
    expect(computeRawPrintToSurpriseZ(9.0, 3.0, 0.1)).toBe(5)
    expect(computeRawPrintToSurpriseZ(-9.0, 3.0, 0.1)).toBe(-5)
    expect(computeRawPrintToSurpriseZ(3.2, 3.0, 0)).toBeNull()
    expect(computeRawPrintToSurpriseZ(3.2, 3.0, -0.2)).toBeNull()
    expect(computeRawPrintToSurpriseZ(Number.NaN, 3.0, 0.1)).toBeNull()
    expect(computeRawPrintToSurpriseZ(3.2, Number.POSITIVE_INFINITY, 0.1)).toBeNull()
  })

  test("falls back transparently to pooled slope when regime sample n < 5 and flags lowSample", () => {
    const res = computeEventScenarioPlaybook({
      eventType: "CPI",
      activeRegime: "GROWTH_REGIME",
      assets: [
        {
          symbol: "ES1",
          spotPrice: 6000,
          byRegime: {
            GROWTH_REGIME: { n: 3, reactionSlope: 0.25 }
          },
          pooledSlice: { n: 24, reactionSlope: -0.6 },
          expectedAbsMovePct: 0.9,
          preEventIvPctl: 60
        }
      ]
    })

    expect(res.displayOnly).toBe(true)
    expect(res.probabilisticBoundaryId).toContain("Bukan Ramalan Titik")
    expect(res.probabilisticBoundaryEn).toContain("Not Point Forecast")
    const row = res.rows[0]!
    expect(row.slopeSource).toBe("POOLED_FALLBACK")
    expect(row.lowSample).toBe(true)
    expect(row.sampleN).toBe(24)
    expect(row.regimeSampleN).toBe(3)
    expect(row.slopeUsed).toBe(-0.6)
    expect(row.hot.estD0Pct).toBe(-0.9)
    expect(row.hot.slopeSource).toBe("POOLED_FALLBACK")
    expect(row.hot.lowSample).toBe(true)
    expect(row.hot.displayOnly).toBe(true)
  })

  test("uses active regime slope when n >= 5, flags SQUEEZE_RISK, NEG_GAMMA_ACCEL, UNDERPRICED_VOL and IV_CRUSH_RISK", () => {
    const res = computeEventScenarioPlaybook({
      eventType: "CPI",
      activeRegime: "INFLATION_RATES_REGIME",
      assets: [
        {
          symbol: "ES1",
          spotPrice: 6000,
          activeRegimeSlice: { n: 14, reactionSlope: -0.8 },
          pooledSlice: { n: 30, reactionSlope: -0.4 },
          expectedAbsMovePct: 0.9,
          preEventIvPctl: 82,
          latestCotZ: 2.1,
          gexRegime: "NEGATIVE_GAMMA"
        },
        {
          symbol: "XAUUSD",
          spotPrice: 2700,
          activeRegimeSlice: { n: 12, reactionSlope: -0.5 },
          expectedAbsMovePct: 1.0,
          preEventIvPctl: 50,
          latestCotZ: 1.8,
          netGex: 150_000_000
        }
      ]
    })

    const es = res.rows[0]!
    expect(es.slopeSource).toBe("ACTIVE_REGIME")
    expect(es.lowSample).toBe(false)
    expect(es.sampleN).toBe(14)
    expect(es.hot.estD0Pct).toBe(-1.2)
    expect(es.hot.estTargetPrice).toBe(5928)
    expect(es.hot.estPips).toBeNull()
    expect(es.hot.impliedMoveRatio).toBeCloseTo(1.333, 3)
    expect(es.hot.volPricingTag).toBe("UNDERPRICED_VOL")
    expect(es.hot.cotSqueezeFlag).toBe("SQUEEZE_RISK")
    expect(es.hot.gexAmplifierTag).toBe("NEG_GAMMA_ACCEL")

    expect(es.inLine.estD0Pct).toBe(0)
    expect(es.inLine.volPricingTag).toBe("IV_CRUSH_RISK")
    expect(es.inLine.cotSqueezeFlag).toBe("NEUTRAL")
    expect(es.inLine.gexAmplifierTag).toBe("NEUTRAL")

    expect(es.cold.estD0Pct).toBe(1.2)
    expect(es.cold.cotSqueezeFlag).toBe("CROWDED_TAILWIND")
    expect(es.cold.gexAmplifierTag).toBe("NEG_GAMMA_ACCEL")

    const xau = res.rows[1]!
    expect(xau.hot.gexAmplifierTag).toBe("POS_GAMMA_DAMPEN")
    expect(xau.hot.volPricingTag).toBe("FAIRLY_PRICED")
  })

  test("computes exact FX pip sizes (0.01 JPY, 0.0001 non-JPY, null non-FX) and custom scenario from rawPrint", () => {
    expect(resolveFxPipSize("USDJPY")).toBe(0.01)
    expect(resolveFxPipSize("EURJPY")).toBe(0.01)
    expect(resolveFxPipSize("EURUSD")).toBe(0.0001)
    expect(resolveFxPipSize("6J1!")).toBe(0.01)
    expect(resolveFxPipSize("XAUUSD")).toBeNull()
    expect(resolveFxPipSize("BTCUSD")).toBeNull()

    const res = computeEventScenarioPlaybook({
      eventType: "NFP",
      rawPrint: 260,
      consensus: 180,
      sigmaPit: 40,
      assets: [
        {
          symbol: "USDJPY",
          spotPrice: 155.0,
          activeRegimeSlice: { n: 10, reactionSlope: 0.4 },
          sigmaJPct: 0.75
        },
        {
          symbol: "EURUSD",
          spotPrice: 1.08,
          activeRegimeSlice: { n: 10, reactionSlope: -0.5 },
          expectedAbsMovePct: 0.65
        }
      ]
    })

    expect(res.customZ).toBe(2)
    const jpy = res.rows[0]!
    expect(jpy.isFx).toBe(true)
    expect(jpy.pipSize).toBe(0.01)
    expect(jpy.hot.estD0Pct).toBe(0.6)
    expect(jpy.hot.estPips).toBe(93)
    expect(jpy.hot.estTargetPrice).toBe(155.93)
    expect(jpy.custom?.estD0Pct).toBe(0.8)
    expect(jpy.custom?.estPips).toBe(124)
    expect(jpy.expectedAbsMovePct).toBeCloseTo(0.75 * Math.sqrt(2 / Math.PI), 3)

    const eur = res.rows[1]!
    expect(eur.pipSize).toBe(0.0001)
    expect(eur.hot.estD0Pct).toBe(-0.75)
    expect(eur.hot.estPips).toBe(-81)
    expect(eur.hot.estTargetPrice).toBe(1.0719)
  })

  test("computePortfolioEventScenarioImpact enforces FX quote-currency notional safety and inverse CME 6J1! polarity", () => {
    const scenario = computeEventScenarioPlaybook({
      eventType: "CPI",
      customZ: 2.0,
      assets: [
        { symbol: "USDJPY", spotPrice: 155, activeRegimeSlice: { n: 12, reactionSlope: 0.5 } },
        { symbol: "EURUSD", spotPrice: 1.09, activeRegimeSlice: { n: 12, reactionSlope: -0.4 } }
      ]
    })

    const impact = computePortfolioEventScenarioImpact(
      scenario,
      [
        { id: "t-usdjpy", symbol: "USDJPY", direction: "long", entryPrice: 155, positionSize: 1, contractMultiplier: 100_000 },
        { id: "t-eurusd", symbol: "EURUSD", direction: "long", entryPrice: 1.09, positionSize: 1, contractMultiplier: 100_000 },
        { id: "t-6j", symbol: "6J1!", direction: "long", entryPrice: 0.0065, positionSize: 1, contractMultiplier: 12_500_000 },
        { id: "t-btc", symbol: "BTCUSD", direction: "long", notionalUsd: 50_000 }
      ],
      { accountEquityUsd: 100_000 }
    )

    expect(impact.displayOnly).toBe(true)
    const jpyPos = impact.hot.byPosition.find((p) => p.id === "t-usdjpy")!
    expect(jpyPos.notionalUsd).toBe(100_000)
    expect(jpyPos.estPnlUsd).toBe(750)

    const eurPos = impact.hot.byPosition.find((p) => p.id === "t-eurusd")!
    expect(eurPos.notionalUsd).toBe(109_000)
    expect(eurPos.estPnlUsd).toBe(-654)

    const sixJPos = impact.hot.byPosition.find((p) => p.id === "t-6j")!
    expect(sixJPos.canonicalSymbol).toBe("USDJPY")
    expect(sixJPos.effectiveDirection).toBe("SHORT")
    expect(sixJPos.notionalUsd).toBe(81_250)
    expect(sixJPos.estPnlUsd).toBe(-609.37)

    expect(impact.hot.totalPnlUsd).toBeCloseTo(750 - 654 - 609.37, 2)
    expect(impact.hot.totalPnlPctEquity).toBeCloseTo(-0.513, 2)
    expect(impact.hot.coveredPositions).toBe(3)
    expect(impact.hot.uncoveredSymbols).toEqual(["BTCUSD"])
    expect(impact.inLine.totalPnlUsd).toBe(0)
    expect(impact.custom).not.toBeNull()
    expect(impact.custom!.surpriseZ).toBe(2)
  })
})

describe("I-107 Bilingual Glossary Entries & Shared Hygiene", () => {
  test("registers all 5 bilingual I-107 glossary terms with zero prose em-dashes", () => {
    for (const key of EXPECTED_I107_GLOSSARY_KEYS) {
      const entry = WATCH_GLOSSARY_QUANT_EXTRA[key]
      expect(entry).toBeDefined()
      expect(WATCH_GLOSSARY[key]).toBe(entry)
      expect(entry.titleId.length).toBeGreaterThan(8)
      expect(entry.titleEn.length).toBeGreaterThan(8)
      expect(entry.plainId.length).toBeGreaterThan(40)
      expect(entry.plainEn.length).toBeGreaterThan(40)
      expect(entry.foundationId.length).toBeGreaterThan(40)
      expect(entry.foundationEn.length).toBeGreaterThan(40)
      expect(entry.marketImpactId.length).toBeGreaterThan(25)
      expect(entry.marketImpactEn.length).toBeGreaterThan(25)
      expect(entry.references?.length ?? 0).toBeGreaterThanOrEqual(1)
      const allProse = [
        entry.titleId, entry.titleEn, entry.plainId, entry.plainEn,
        entry.foundationId, entry.foundationEn, entry.marketImpactId, entry.marketImpactEn
      ].join(" ")
      expect(allProse.includes("\u2014")).toBe(false)
    }
  })

  test("hygiene: watchEventScenario.ts <= 380 LOC, zero comments, zero prose em-dashes", () => {
    const files = [
      { rel: "watchEventScenario.ts", maxLoc: 380 },
      { rel: "watchGlossaryQuantExtra.ts", maxLoc: 650 },
      { rel: "watchEventScenario.test.ts", maxLoc: 650 }
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const item of files) {
      const src = readFileSync(resolve(import.meta.dir, item.rel), "utf8")
      expect(src.split(/\r?\n/).length).toBeLessThanOrEqual(item.maxLoc)
      expect(blockCommentRe.test(src)).toBe(false)
      expect(lineCommentRe.test(src)).toBe(false)
      expect(src.includes("\u2014")).toBe(false)
    }
  })
})
