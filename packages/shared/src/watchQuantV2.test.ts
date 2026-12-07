import { describe, expect, test } from "bun:test"
import type { SeriesPoint } from "./watchCalcEngine"
import {
  computeLeadLagCrossCorrelation,
  computeRegimeAnalogues,
  detectSeriesChangeMode,
  type PitArchivePoint
} from "./watchQuant"

function pseudoRandom(n: number, seedInit: number): number[] {
  let state = seedInit >>> 0
  const out: number[] = []
  for (let i = 0; i < n; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const u1 = Math.max(1e-6, state / 0xffffffff)
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const u2 = state / 0xffffffff
    out.push(Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2))
  }
  return out
}

describe("WARN 1.1 computeRegimeAnalogues empty forward-return exclusion", () => {
  test("excludes dates with empty or all-null forward returns before topK and minGapDays selection", () => {
    const target = [1.4, -0.7, 0.9, -0.5, -1.1, -0.8]
    const baseStartMs = Date.parse("2018-01-05T00:00:00Z")
    const archive: PitArchivePoint[] = []
    for (let i = 0; i < 30; i += 1) {
      const ts = new Date(baseStartMs + i * 75 * 86_400_000).toISOString().slice(0, 10)
      archive.push({
        ts,
        z: [
          Math.sin(i * 0.7) * 0.9,
          Math.cos(i * 0.5) * 0.9,
          Math.sin(i * 1.1) * 0.9,
          Math.cos(i * 0.9) * 0.9,
          Math.sin(i * 1.3) * 0.9,
          Math.cos(i * 1.5) * 0.9
        ],
        quadrant: "GOLDILOCKS",
        fwd5: { XAUUSD: 0.4 },
        fwd20: { XAUUSD: 1.2 },
        fwd60: { XAUUSD: 2.8 }
      })
    }
    archive.push(
      {
        ts: "2026-06-01",
        z: [1.3, -0.65, 0.85, -0.45, -1.05, -0.75],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 1.1 },
        fwd20: { XAUUSD: 3.4 },
        fwd60: { XAUUSD: 7.2 }
      },
      {
        ts: "2026-11-10",
        z: [1.39, -0.69, 0.89, -0.49, -1.09, -0.79],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 2.1 },
        fwd20: { XAUUSD: null },
        fwd60: { XAUUSD: null }
      },
      {
        ts: "2026-12-04",
        z: [1.4, -0.7, 0.9, -0.5, -1.1, -0.8],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: null },
        fwd20: { XAUUSD: null },
        fwd60: { XAUUSD: null }
      },
      {
        ts: "2026-12-07",
        z: [1.4, -0.7, 0.9, -0.5, -1.1, -0.8],
        quadrant: "STAGFLATION",
        fwd5: {},
        fwd20: {},
        fwd60: {}
      }
    )

    const res = computeRegimeAnalogues(archive, target, {
      topK: 3,
      minGapDays: 60,
      metric: "mahalanobis",
      assets: ["XAUUSD"]
    })

    const selectedDates = res.analogues.map((a) => a.ts)
    expect(selectedDates).not.toContain("2026-12-07")
    expect(selectedDates).not.toContain("2026-12-04")
    expect(selectedDates[0]).toBe("2026-11-10")
    expect(selectedDates[1]).toBe("2026-06-01")
  })
})

describe("V-21 and WARN 2.7 watchQuantLeadLag weekend-weekly PIT alignment and pct series", () => {
  test("aligns Saturday-dated weekly MoF Bonds against Mon-Fri daily USDJPY with strict PIT and N > 30", () => {
    const weeks = 80
    const shocks = pseudoRandom(weeks, 777)
    const noise = pseudoRandom(weeks, 888)
    const mofPoints: SeriesPoint[] = []
    const usdjpyPoints: SeriesPoint[] = []

    const firstSatMs = Date.parse("2025-05-03T00:00:00Z")
    let mofLevel = 100
    const weeklyTargetMap = new Map<string, number>()

    for (let w = 0; w < weeks; w += 1) {
      const satMs = firstSatMs + w * 7 * 86_400_000
      const satIso = new Date(satMs).toISOString().slice(0, 10)
      mofLevel += shocks[w]! * 15
      mofPoints.push([satIso, mofLevel] as const)
      const nextMonIso = new Date(satMs + 2 * 86_400_000).toISOString().slice(0, 10)
      weeklyTargetMap.set(nextMonIso, w)
    }

    let fx = 150
    const startDailyMs = firstSatMs - 7 * 86_400_000
    const endDailyMs = firstSatMs + (weeks + 1) * 7 * 86_400_000
    for (let ms = startDailyMs; ms <= endDailyMs; ms += 86_400_000) {
      const dt = new Date(ms)
      const wd = dt.getUTCDay()
      if (wd === 0 || wd === 6) continue
      const iso = dt.toISOString().slice(0, 10)
      const wIdx = weeklyTargetMap.get(iso)
      if (wIdx !== undefined && wIdx >= 2) {
        fx = fx * (1 + (shocks[wIdx - 2]! * 0.6 + noise[wIdx]! * 0.08) / 100)
      } else {
        fx = fx * 1.0001
      }
      usdjpyPoints.push([iso, fx] as const)
    }

    const res = computeLeadLagCrossCorrelation(mofPoints, usdjpyPoints, {
      maxLag: 8,
      seriesIdA: "MOF_BOJ:JP_OUTWARD_BONDS",
      seriesIdB: "PRICE:USDJPY"
    })

    expect(res.alignedObs).toBeGreaterThan(30)
    expect(res.stepUnit).toBe("weeks")
    expect(res.bestLag.n).toBeGreaterThan(30)
    expect(res.bestLag.corr).not.toBeNull()

    const revRes = computeLeadLagCrossCorrelation(usdjpyPoints, mofPoints, {
      maxLag: 8,
      seriesIdA: "PRICE:USDJPY",
      seriesIdB: "MOF_BOJ:JP_OUTWARD_BONDS"
    })
    expect(revRes.alignedObs).toBe(res.alignedObs)
    expect(revRes.stepUnit).toBe("weeks")
  })

  test("treats ECB:EXCESS_LIQ and GLOBAL:BIS_GLI_USD as pct change series", () => {
    expect(detectSeriesChangeMode([["2025-01-01", 3200]], "ECB:EXCESS_LIQ")).toBe("pct")
    expect(detectSeriesChangeMode([["2025-01-01", 13400]], "GLOBAL:BIS_GLI_USD")).toBe("pct")
  })
})
