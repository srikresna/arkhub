import { describe, expect, test } from "bun:test"
import { computeSignalAccountability, isRealtimeSymbol, roundPrice } from "./watchRead"
import { getWatchGlossaryList, WATCH_GLOSSARY } from "@phark/shared"

describe("watchRead domain helpers", () => {
  test("classifies realtime Playbook symbols vs delayed CME futures", () => {
    expect(isRealtimeSymbol("XAUUSD")).toBe(true)
    expect(isRealtimeSymbol("eurusd")).toBe(true)
    expect(isRealtimeSymbol("BTCUSD")).toBe(true)
    expect(isRealtimeSymbol("ES1")).toBe(false)
    expect(isRealtimeSymbol("NQ1")).toBe(false)
    expect(isRealtimeSymbol("GC1")).toBe(false)
  })

  test("rounds prices with FX 5dp and gold/index 2dp precision", () => {
    expect(roundPrice(1.0885432, 1.0885)).toBe(1.08854)
    expect(roundPrice(3640.126, 3640.0)).toBe(3640.13)
    expect(roundPrice(159.5614, 159.56)).toBe(159.561)
  })

  test("computes accountability metrics without counting active trades as losses", () => {
    const metrics = computeSignalAccountability([
      { signalId: "s1", symbol: "XAUUSD", status: "HIT_TARGET_WIN", rMultiple: 2.0, asOfUtc: "2026-11-28T10:00:00Z" },
      { signalId: "s2", symbol: "BTCUSD", status: "HIT_STOP_LOSS", rMultiple: -1.0, asOfUtc: "2026-11-29T10:00:00Z" },
      { signalId: "s3", symbol: "EURUSD", status: "ACTIVE", rMultiple: 0.4, asOfUtc: "2026-11-30T10:00:00Z" },
      { signalId: "s4", symbol: "CL1", status: "PENDING_TRIGGER", rMultiple: null, asOfUtc: "2026-11-30T11:00:00Z" }
    ])
    expect(metrics.total).toBe(4)
    expect(metrics.resolved).toBe(2)
    expect(metrics.active).toBe(1)
    expect(metrics.pending).toBe(1)
    expect(metrics.winratePct).toBe(50)
    expect(metrics.profitFactorR).toBe(2)
    expect(metrics.totalR).toBe(1)
    expect(metrics.equityCurve.length).toBe(2)
    expect(metrics.equityCurve[1]?.cumR).toBe(1)
  })
})

describe("beginner glossary catalog", () => {
  test("includes all COT categories and pillars in ID and EN", () => {
    const list = getWatchGlossaryList()
    expect(list.length).toBeGreaterThanOrEqual(15)
    expect(WATCH_GLOSSARY["cot_asset_manager"]?.plainId.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["cot_leveraged_funds"]?.plainEn.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["pillar_c"]?.plainId).toContain("2%")
  })
})
