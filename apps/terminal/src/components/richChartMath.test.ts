import { describe, expect, test } from "bun:test"
import {
  buildChartData,
  cleanAndSortPoints,
  computeCausalBands,
  countLeadingBandWarmup,
  filterByRange
} from "./richChartMath"

function buildTradingDaySeries(count: number, startIso = "2024-01-02"): readonly (readonly [string, number])[] {
  const out: (readonly [string, number])[] = []
  const d = new Date(`${startIso}T00:00:00Z`)
  let idx = 0
  while (out.length < count) {
    const day = d.getUTCDay()
    if (day !== 0 && day !== 6) {
      const value = 100 + idx * 0.25 + Math.sin(idx * 0.35) * 4.5
      out.push([d.toISOString().slice(0, 10), Number(value.toFixed(4))] as const)
      idx += 1
    }
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

describe("computeCausalBands and countLeadingBandWarmup", () => {
  test("mature series (>= 300 obs) on 1Y has 0 skipped leading band points", () => {
    const clean = cleanAndSortPoints(buildTradingDaySeries(360))
    const visible1Y = filterByRange(clean, "1Y")
    expect(clean.length).toBeGreaterThanOrEqual(300)
    expect(visible1Y.length).toBeLessThan(clean.length)

    for (const mode of ["p20_p80", "sigma1"] as const) {
      const bands = computeCausalBands(clean, mode, false, null, 2)
      expect(bands.window).toBe(252)
      expect(countLeadingBandWarmup(visible1Y, bands.byTs)).toBe(0)

      const rows = buildChartData({
        visiblePoints: visible1Y,
        activeOverlays: [],
        isRebasedActive: false,
        basePrimary: visible1Y[0][1],
        decimals: 2,
        bandMode: mode,
        causalBandByTs: bands.byTs
      })
      expect(rows.length).toBe(visible1Y.length)
      for (const row of rows) {
        expect(row.bandLo).toBeDefined()
        expect(row.bandHi).toBeDefined()
        expect(row.bandRange).toBeDefined()
      }
    }
  })

  test("short series (75 obs) starts causal band within first <= 8 points with strict PIT", () => {
    const baseline = cleanAndSortPoints(buildTradingDaySeries(75, "2026-08-17"))
    const mutatedLast: (readonly [string, number])[] = baseline.map((pt, i) =>
      i === baseline.length - 1 ? ([pt[0], pt[1] - 50_000] as const) : pt
    )

    for (const mode of ["p20_p80", "sigma1"] as const) {
      const baseBands = computeCausalBands(baseline, mode, false, null, 2)
      const mutBands = computeCausalBands(mutatedLast, mode, false, null, 2)

      const skipped = countLeadingBandWarmup(baseline, baseBands.byTs)
      expect(skipped).toBeGreaterThan(0)
      expect(skipped).toBeLessThanOrEqual(8)
      expect(baseBands.byTs.has(baseline[skipped][0])).toBe(true)

      for (let i = 0; i < baseline.length - 1; i += 1) {
        const ts = baseline[i][0]
        expect(mutBands.byTs.get(ts)).toEqual(baseBands.byTs.get(ts))
      }

      const lastTs = baseline[baseline.length - 1][0]
      expect(mutBands.byTs.get(lastTs)).not.toEqual(baseBands.byTs.get(lastTs))
    }
  })

  test("very short series (12 obs and 4 obs) warm up within 4 points and keep strict PIT", () => {
    const pts12 = cleanAndSortPoints(buildTradingDaySeries(12, "2026-11-02"))
    const bands12 = computeCausalBands(pts12, "p20_p80", false, null, 2)
    expect(countLeadingBandWarmup(pts12, bands12.byTs)).toBeLessThanOrEqual(4)
    expect(bands12.byTs.size).toBeGreaterThanOrEqual(9)

    const pts4 = cleanAndSortPoints(buildTradingDaySeries(4, "2026-11-25"))
    const bands4 = computeCausalBands(pts4, "sigma1", false, null, 2)
    expect(countLeadingBandWarmup(pts4, bands4.byTs)).toBe(3)
    expect(bands4.byTs.has(pts4[3][0])).toBe(true)

    const noneBands = computeCausalBands(pts12, "none", false, null, 2)
    expect(countLeadingBandWarmup(pts12, noneBands.byTs)).toBe(0)
  })
})
