import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  clampSpotReturnPct,
  cleanCalendarEventTitle,
  computeCroHorizonVar,
  computePortfolioStress,
  computeRegimeAnalogues,
  fmtUnitValue,
  formatCalendarMetricValue,
  formatSignedCurrency,
  generateLiveVerdict,
  logReturnToBoundedSpotPct,
  normalizeSignedCurrencyText,
  resolveCalendarCurrencyByCountry,
  resolveWatchDecisionConflict,
  SPOT_RETURN_FLOOR_PCT,
  WATCH_GLOSSARY,
  type PitArchivePoint,
  type SeriesPoint
} from "./index"

function makeWeekdaySeries(
  count: number,
  fn: (idx: number) => number,
  startIso = "2025-01-01"
): SeriesPoint[] {
  const out: SeriesPoint[] = []
  let ms = Date.parse(`${startIso}T00:00:00Z`)
  let idx = 0
  while (out.length < count) {
    const dt = new Date(ms)
    const wd = dt.getUTCDay()
    if (wd !== 0 && wd !== 6) {
      out.push([dt.toISOString().slice(0, 10), fn(idx)] as const)
      idx += 1
    }
    ms += 86_400_000
  }
  return out
}

describe("I-110 Shared Parity: Decision Rules 14/14 Python-TS Contract (DEFECT-M3)", () => {
  test("never stamps EXECUTION_STRETCH_WAIT_PULLBACK when scalar snaps to 0 (FLAT_VETOED)", () => {
    const snappedZeroWithStretch = resolveWatchDecisionConflict({
      symbol: "ES1",
      assetGroup: "INDICES",
      regimeScore: -0.7,
      score20d: 45,
      verdict20d: "TAILWIND",
      scoreFast1_5d: -30,
      verdictFast1_5d: "BEARISH_1_5D",
      walkforwardStatus: "DECAYING",
      systemicDeltaArZ: 1.6,
      stretch20Atr: 2.6
    })
    expect(snappedZeroWithStretch.scalar).toBe(0)
    expect(snappedZeroWithStretch.bucket).toBe("FLAT_VETOED")
    expect(snappedZeroWithStretch.direction).toBe("FLAT")
    expect(snappedZeroWithStretch.horizonCap).toBe("FLAT")
    expect(snappedZeroWithStretch.stretchDowngraded).toBe(false)
    expect(snappedZeroWithStretch.appliedRules.map((r) => r.ruleId)).not.toContain(
      "EXECUTION_STRETCH_WAIT_PULLBACK"
    )
    expect(snappedZeroWithStretch.primaryRuleId).toBe("SYSTEMIC_DELTA_AR_SEVERE_0_5X")
  })

  test("evaluates hard vetoes before NEUTRAL_20D_BAND and caps horizon on INST_DIVERGENCE & DELTA_AR", () => {
    const btcNeutralVeto = resolveWatchDecisionConflict({
      symbol: "BTCUSD",
      assetGroup: "CRYPTO",
      score20d: 5,
      verdict20d: "MIXED",
      hardVetos: { rq03CryptoVeto: true }
    })
    expect(btcNeutralVeto.vetoActive).toBe(true)
    expect(btcNeutralVeto.bucket).toBe("FLAT_VETOED")
    expect(btcNeutralVeto.appliedRules.map((r) => r.ruleId)).toEqual(["HARD_VETO_RQ03_CRYPTO"])

    const dxyElevatedAr = resolveWatchDecisionConflict({
      symbol: "DXY",
      assetGroup: "FX",
      regimeScore: 0.1,
      score20d: 40,
      verdict20d: "TAILWIND",
      systemicDeltaArZ: 1.2
    })
    expect(dxyElevatedAr.scalar).toBe(0.75)
    expect(dxyElevatedAr.horizonCap).toBe("5-20D")
    expect(dxyElevatedAr.primaryRuleId).toBe("SYSTEMIC_DELTA_AR_ELEVATED_0_75X")

    const eurusdDivConflict = resolveWatchDecisionConflict({
      symbol: "EURUSD",
      assetGroup: "FX",
      regimeScore: 0.1,
      score20d: 35,
      verdict20d: "TAILWIND",
      divergenceClass: "CONTRARIAN_BEARISH"
    })
    expect(eurusdDivConflict.scalar).toBe(0.5)
    expect(eurusdDivConflict.horizonCap).toBe("5-20D")
    expect(eurusdDivConflict.primaryRuleId).toBe("INST_DIVERGENCE_CONFLICT_CAP_0_50")

    const wfDecaying = resolveWatchDecisionConflict({
      symbol: "XAUUSD",
      assetGroup: "METALS",
      regimeScore: 0.6,
      score20d: 50,
      verdict20d: "TAILWIND",
      walkforwardStatus: "DECAYING"
    })
    expect(wfDecaying.scalar).toBe(0.5)
    expect(wfDecaying.primaryRuleId).toBe("WALKFORWARD_DECAY_0_5X")

    const fullAligned = resolveWatchDecisionConflict({
      symbol: "ES1",
      assetGroup: "INDICES",
      regimeScore: 0.6,
      score20d: 50,
      verdict20d: "TAILWIND",
      verdictFast1_5d: "BULLISH_1_5D"
    })
    expect(fullAligned.scalar).toBe(1.0)
    expect(fullAligned.horizonCap).toBe("20-60D")
    expect(fullAligned.primaryRuleId).toBe("FULL_CONFLUENCE_ALIGNED")
  })
})

describe("I-110 Shared Formatting, Calendar Units, Breadth Verdicts, CDS & Spot CVaR Floor", () => {
  test("places minus sign strictly before dollar sign and groups thousands cleanly", () => {
    expect(formatSignedCurrency(-1799.0, { suffix: "M", decimals: 1 })).toBe("-$1,799.0M")
    expect(formatSignedCurrency(1799.0, { suffix: "M", decimals: 1, showPlus: true })).toBe("+$1,799.0M")
    expect(normalizeSignedCurrencyText("ETF 5d flow $-1799.0M vs $+420.5M")).toBe(
      "ETF 5d flow -$1,799.0M vs +$420.5M"
    )
    expect(fmtUnitValue(-1799.0, "usd_m", "en")).toBe("-$1,799.0M")
    expect(fmtUnitValue(-1799.0, "usd_m", "id")).toBe("-$1.799,0M")
    expect(fmtUnitValue(-1799, "usd", "en")).toBe("-$1799")
    expect(fmtUnitValue(-12.5, "price", "en")).toBe("-$12.50")
  })

  test("labels non-US calendar values in local currency and strips duplicate country prefixes", () => {
    expect(resolveCalendarCurrencyByCountry("JP")).toEqual({
      code: "JPY",
      symbol: "¥",
      isUsd: false
    })
    expect(
      formatCalendarMetricValue(1903, { country: "JP", unit: "$B", eventTitle: "Current Account" })
    ).toBe("1,903 JPY B")
    expect(
      formatCalendarMetricValue("1903 $B", { country: "JP", eventTitle: "JP Current Account" })
    ).toBe("1903 JPY B")
    expect(
      formatCalendarMetricValue(-1799.5, { country: "US", unit: "$M", eventTitle: "Trade Balance" })
    ).toBe("-$1,799.5M")
    expect(
      formatCalendarMetricValue(-1799, { country: "US", unit: "$M", eventTitle: "Trade Balance" })
    ).toBe("-$1,799M")
    expect(
      formatCalendarMetricValue("$-1799.0M", { country: "US", eventTitle: "Trade Balance" })
    ).toBe("-$1,799.0M")
    expect(
      formatCalendarMetricValue(25.4, { country: "EU", unit: "B", eventTitle: "Trade Balance" })
    ).toBe("25.4 EUR B")

    expect(cleanCalendarEventTitle("USUS: Initial Jobless Claims", "US")).toBe(
      "Initial Jobless Claims"
    )
    expect(cleanCalendarEventTitle("United States-CPI YoY", "US")).toBe("CPI YoY")
    expect(cleanCalendarEventTitle("US: US: FOMC Rate Decision", "US")).toBe("FOMC Rate Decision")
    expect(cleanCalendarEventTitle("Japan - Current Account", "JP")).toBe("Current Account")
  })

  test("formats BREADTH:PCT_ADVANCING Live Verdict 20d delta in percentage points (pp)", () => {
    const breadthEn = generateLiveVerdict({
      metricId: "BREADTH:PCT_ADVANCING",
      label: "S&P 500 % Advancing",
      lang: "en",
      value: 58.4,
      unit: "%",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "D",
      delta: 11.2,
      deltaWindowLabel: "20d",
      percentile: 64
    })
    expect(breadthEn.headline).toContain("58.40%")
    expect(breadthEn.headline).toContain("+11.20 pp over 20d")
    expect(breadthEn.headline).not.toContain("+11.20% over 20d")

    const breadthId = generateLiveVerdict({
      metricId: "BREADTH:PCT_ADVANCING",
      label: "S&P 500 % Advancing",
      lang: "id",
      value: 58.4,
      unit: "pct",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "D",
      delta: -6.5,
      deltaWindowLabel: "20h",
      percentile: 35
    })
    expect(breadthId.headline).toContain("58,40%")
    expect(breadthId.headline).toContain("−6,50 pp dalam 20h")
  })

  test("enforces spot loss floor >= -99.9% across shared math, CRO horizon VaR, stress & analogues", () => {
    expect(SPOT_RETURN_FLOOR_PCT).toBe(-99.9)
    expect(clampSpotReturnPct(-132.4)).toBe(-99.9)
    expect(clampSpotReturnPct(-25.5)).toBe(-25.5)
    expect(logReturnToBoundedSpotPct(-8.5)).toBe(-99.9)
    expect(logReturnToBoundedSpotPct(-1.5)).toBeGreaterThan(-99.9)

    const extremePanel = Array.from({ length: 14 }, (_, idx) => [idx % 2 === 0 ? -0.75 : 0.2])
    const spotVar = computeCroHorizonVar({
      horizonDays: 20,
      equityWeights: [1.0],
      panel: extremePanel,
      dailyPortfolioVol: 0.14,
      accountEquityUsd: 100_000
    })
    expect(spotVar.parametricVar95Pct).toBeLessThanOrEqual(99.9)
    expect(spotVar.parametricVar99Pct).toBeLessThanOrEqual(99.9)
    expect(spotVar.parametricEs95Pct).toBeLessThanOrEqual(99.9)
    expect(spotVar.parametricEs99Pct).toBeLessThanOrEqual(99.9)
    expect(spotVar.historicalEs95Pct!).toBeLessThanOrEqual(99.9)
    expect(spotVar.historicalEs99Pct!).toBeLessThanOrEqual(99.9)

    const wildEth = makeWeekdaySeries(45, (i) => (i % 2 === 0 ? 1000 : 120))
    const stress = computePortfolioStress([{ symbol: "ETHUSD", weight: 1.0 }], {
      "PRICE:ETHUSD": wildEth
    })
    expect(stress.parametricEs95Pct!).toBeLessThanOrEqual(99.9)
    expect(stress.parametricEs99Pct!).toBeLessThanOrEqual(99.9)
    expect(stress.historicalEs95Pct!).toBeLessThanOrEqual(99.9)

    const archive: PitArchivePoint[] = Array.from({ length: 8 }, (_, idx) => ({
      ts: `2020-0${idx + 1}-01`,
      z: [0.1, 0.2, 0.0, 0.1, 0.2, -0.1],
      fwd5: { ETHUSD: idx === 0 ? -132.4 : -15.0 },
      fwd20: { ETHUSD: -20.0 },
      fwd60: { ETHUSD: -10.0 }
    }))
    const analogues = computeRegimeAnalogues(archive, [0.1, 0.2, 0.0, 0.1, 0.2, -0.1], {
      topK: 8,
      minGapDays: 0,
      assets: ["ETHUSD"]
    })
    expect(analogues.forwardSummary.ETHUSD!.fwd5.cvar5).toBeGreaterThanOrEqual(-99.9)
  })

  test("scales descriptive millions USD (SA) values and deltas for FRED:CARTS in EN and ID", () => {
    expect(fmtUnitValue(613011.5, "millions USD (SA)", "en")).toBe("$613.01B")
    expect(fmtUnitValue(613011.5, "millions USD (SA)", "id")).toBe("$613,01B")
    expect(fmtUnitValue(450.2, "millions USD (SA)", "en")).toBe("$450.2M")
    expect(fmtUnitValue(450.2, "millions USD (SA)", "id")).toBe("$450,2M")
    expect(fmtUnitValue(1_250_000, "millions USD (SA)", "en")).toBe("$1.25T")

    const cartsEn = generateLiveVerdict({
      metricId: "FRED:CARTS",
      label: "Advance Retail Sales (CARTS)",
      block: "D",
      lang: "en",
      value: 613011.5,
      unit: "millions USD (SA)",
      asOf: "2026-12-01",
      nowUtc: "2026-12-09T10:00:00Z",
      freq: "M",
      delta: 1139.0,
      deltaWindowLabel: "1m",
      percentile: 78
    })
    expect(cartsEn.headline).toContain("$613.01B")
    expect(cartsEn.headline).toContain("+$1.14B")
    expect(cartsEn.headline.toLowerCase()).not.toContain("millions usd")

    const cartsId = generateLiveVerdict({
      metricId: "FRED:CARTS",
      label: "Penjualan Ritel (CARTS)",
      block: "D",
      lang: "id",
      value: 613011.5,
      unit: "millions USD (SA)",
      asOf: "2026-12-01",
      nowUtc: "2026-12-09T10:00:00Z",
      freq: "M",
      delta: -1139.0,
      deltaWindowLabel: "1b",
      percentile: 78
    })
    expect(cartsId.headline).toContain("$613,01B")
    expect(cartsId.headline).toContain("−$1,14B")
    expect(cartsId.headline.toLowerCase()).not.toContain("millions usd")
  })

  test("aligns macro_fair_value_z glossary ECM gate to OOS DF N=1 5% CV (-2.87) and checks hygiene", () => {
    const fv = WATCH_GLOSSARY.macro_fair_value_z!
    expect(fv.foundationEn).toContain("−2.87")
    expect(fv.foundationEn).toContain("OOS_DF_N1_5PCT")
    expect(fv.foundationEn).not.toContain("−2.5")
    expect(fv.foundationId).toContain("−2.87")
    expect(fv.foundationId).not.toContain("−2.5")

    const files = [
      "watchDecisionRules.ts",
      "watchCalcMath.ts",
      "watchCroVarEvents.ts",
      "watchQuantStress.ts",
      "watchQuantAnalogues.ts",
      "watchVerdictsTypes.ts",
      "watchVerdicts.ts",
      "watchCalendarFormat.ts",
      "watchGlossaryI101.ts",
      "watchI110AuditFixes.test.ts"
    ]
    const baseDir = resolve(import.meta.dir)
    const commentRe = /(^|[^:"'\\])\/\/|\/\*/
    const emDash = "\u2014"
    for (const file of files) {
      const src = readFileSync(resolve(baseDir, file), "utf8")
      const lines = src.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(src.includes(emDash)).toBe(false)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
  })
})
