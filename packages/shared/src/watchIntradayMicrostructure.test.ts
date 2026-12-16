import { describe, expect, test } from "bun:test"
import {
  classifySpreadRegime,
  computeAbdiRanaldoSpread,
  EMPTY_WAVE_C_INTEL_BUNDLE,
  normalizeWaveCIntelBundle,
  type WatchIntradayBarPoint
} from "./watchIntradayMicrostructure"

function makeBounceBars(count: number, halfSpreadFrac: number, startMs = Date.UTC(2026, 11, 16, 13, 30)): WatchIntradayBarPoint[] {
  const mid = 100
  const bars: WatchIntradayBarPoint[] = []
  for (let i = 0; i < count; i += 1) {
    const high = mid * (1 + halfSpreadFrac)
    const low = mid * (1 - halfSpreadFrac)
    const close = i % 2 === 0 ? high : low
    bars.push({
      bucketUtc: new Date(startMs + i * 60_000).toISOString(),
      open: mid,
      high,
      low,
      close,
      volume: 100
    })
  }
  return bars
}

describe("watchIntradayMicrostructure Abdi-Ranaldo estimator", () => {
  test("returns insufficientData when fewer than 2 valid bars exist", () => {
    const empty = computeAbdiRanaldoSpread([])
    expect(empty.insufficientData).toBe(true)
    expect(empty.effectiveSpreadBps).toBeNull()
    expect(empty.regime).toBe("NORMAL")
    expect(empty.riskScalar).toBe(1)

    const single = computeAbdiRanaldoSpread(makeBounceBars(1, 0.0005))
    expect(single.insufficientData).toBe(true)
    expect(single.sampleBars).toBe(1)
  })

  test("estimates exact effective spread in bps on symmetric bid-ask bounce bars", () => {
    const bars = makeBounceBars(30, 0.0005)
    const result = computeAbdiRanaldoSpread(bars)
    expect(result.insufficientData).toBe(false)
    expect(result.sampleBars).toBe(30)
    expect(result.effectiveSpreadBps).toBeGreaterThan(9.5)
    expect(result.effectiveSpreadBps).toBeLessThan(10.5)
    expect(result.regime).toBe("NORMAL")
    expect(result.riskScalar).toBe(1)
  })

  test("triggers ELEVATED when recent spread widens >= 1.6x over baseline", () => {
    const calm = makeBounceBars(30, 0.0002, Date.UTC(2026, 11, 16, 13, 0))
    const wider = makeBounceBars(20, 0.0004, Date.UTC(2026, 11, 16, 13, 30))
    const result = computeAbdiRanaldoSpread([...calm, ...wider])
    expect(result.baselineSpreadBps).toBeGreaterThan(3.5)
    expect(result.baselineSpreadBps).toBeLessThan(4.5)
    expect(result.effectiveSpreadBps).toBeGreaterThan(7.5)
    expect(result.effectiveSpreadBps).toBeLessThan(8.5)
    expect(result.spreadRatio).toBeGreaterThanOrEqual(1.6)
    expect(result.regime).toBe("ELEVATED")
    expect(result.riskScalar).toBe(0.5)
  })

  test("triggers LIQUIDITY_VACUUM when recent spread widens >= 2.5x over baseline", () => {
    const calm = makeBounceBars(30, 0.0002, Date.UTC(2026, 11, 16, 13, 0))
    const vacuum = makeBounceBars(20, 0.0007, Date.UTC(2026, 11, 16, 13, 30))
    const result = computeAbdiRanaldoSpread([...calm, ...vacuum])
    expect(result.spreadRatio).toBeGreaterThanOrEqual(2.5)
    expect(result.regime).toBe("LIQUIDITY_VACUUM")
    expect(result.riskScalar).toBe(0)
  })

  test("clamps negative covariance to 0 bps without NaN on trending bars", () => {
    const bars: WatchIntradayBarPoint[] = []
    for (let i = 0; i < 20; i += 1) {
      const base = 100 + i * 2
      bars.push({
        bucketUtc: new Date(Date.UTC(2026, 11, 16, 13, 0) + i * 60_000).toISOString(),
        open: base,
        high: base + 0.5,
        low: base - 0.5,
        close: base + 0.45,
        volume: 50
      })
    }
    const result = computeAbdiRanaldoSpread(bars)
    expect(result.effectiveSpreadBps).toBe(0)
    expect(result.regime).toBe("NORMAL")
    expect(Number.isFinite(result.effectiveSpreadBps ?? NaN)).toBe(true)
  })

  test("skips invalid/non-positive bars and classifies absolute bps thresholds", () => {
    const bad: WatchIntradayBarPoint = {
      bucketUtc: "2026-12-16T13:00:00.000Z",
      open: -1,
      high: 0,
      low: -2,
      close: Number.NaN,
      volume: 0
    }
    const valid = makeBounceBars(10, 0.002)
    const result = computeAbdiRanaldoSpread([bad, ...valid])
    expect(result.sampleBars).toBe(10)
    expect(result.regime).toBe("LIQUIDITY_VACUUM")
    expect(result.riskScalar).toBe(0)

    const cls = classifySpreadRegime(18, 16)
    expect(cls.regime).toBe("ELEVATED")
    expect(cls.riskScalar).toBe(0.5)
  })

  test("normalizes WaveCIntelBundle gracefully for null and partial payloads", () => {
    expect(normalizeWaveCIntelBundle(null, "2026-12-16T12:00:00Z")).toEqual({
      ...EMPTY_WAVE_C_INTEL_BUNDLE,
      as_of_utc: "2026-12-16T12:00:00Z"
    })
    const partial = normalizeWaveCIntelBundle({
      as_of_utc: "2026-12-16T14:00:00Z",
      har_rsv_cjm: { as_of: "2026-12-16", model: "HAR_RSV_HARQ_CJM_2STATE", assets: [] }
    })
    expect(partial.display_only).toBe(true)
    expect(partial.har_rsv_cjm?.model).toBe("HAR_RSV_HARQ_CJM_2STATE")
    expect(partial.oil_physical_balance).toBeNull()
    expect(partial.boj_boe_watch).toBeNull()
  })
})
