import { describe, expect, test } from "bun:test"
import { computePodShopDailyCircuitBreaker, resolveAssetArchetype } from "./watchIntradayRisk"

describe("I-112 Pod-Shop Correlated Heat & Daily Circuit-Breaker", () => {
  test("catches 4 correlated risk-on trades as ~3R heat and triggers HALF_SIZE / LOCKOUT", () => {
    const res = computePodShopDailyCircuitBreaker({
      realizedRToday: 0,
      unrealizedMtmR: 0,
      consecutiveLosses: 0,
      openLegs: [
        { symbol: "NQ1", direction: "LONG", liveStopRiskR: 1.0 },
        { symbol: "BTCUSD", direction: "LONG", liveStopRiskR: 1.0 },
        { symbol: "DXY", direction: "SHORT", liveStopRiskR: 0.8 },
        { symbol: "AUDJPY", direction: "LONG", liveStopRiskR: 0.7 }
      ]
    })
    expect(res.correlatedOpenHeatR).toBeGreaterThan(2.8)
    expect(res.correlatedOpenHeatR).toBeGreaterThan(res.naiveOpenHeatR)
    expect(res.gate).toBe("HALF_SIZE")
    expect(res.riskScalar).toBe(0.5)
    expect(res.reasons).toContain("TOTAL_STRESS_HALF_2_5R")

    const stressed = computePodShopDailyCircuitBreaker({
      realizedRToday: -1.0,
      unrealizedMtmR: 0.5,
      consecutiveLosses: 1,
      vixLevel: 28,
      openLegs: [
        { symbol: "NQ1", direction: "LONG", liveStopRiskR: 1.0 },
        { symbol: "BTCUSD", direction: "LONG", liveStopRiskR: 1.0 },
        { symbol: "DXY", direction: "SHORT", liveStopRiskR: 0.8 }
      ]
    })
    expect(stressed.ddEffR).toBe(-1.0)
    expect(stressed.gate).toBe("LOCKOUT")
    expect(stressed.riskScalar).toBe(0)
  })

  test("enforces trailing giveback guard and maps all 8 asset archetypes", () => {
    const gb = computePodShopDailyCircuitBreaker({
      realizedRToday: 1.5,
      unrealizedMtmR: -0.6,
      peakRToday: 2.3,
      consecutiveLosses: 0,
      openLegs: []
    })
    expect(gb.givebackTriggered).toBe(true)
    expect(gb.gate).toBe("HALF_SIZE")

    expect(resolveAssetArchetype("RTY1")).toBe("US_INDICES")
    expect(resolveAssetArchetype("XAUUSD")).toBe("GOLD")
    expect(resolveAssetArchetype("XAGUSD")).toBe("SILVER")
    expect(resolveAssetArchetype("HG1")).toBe("COPPER")
    expect(resolveAssetArchetype("XPTUSD")).toBe("PGM_METALS")
    expect(resolveAssetArchetype("PA1")).toBe("PGM_METALS")
    expect(resolveAssetArchetype("CL1")).toBe("ENERGY")
    expect(resolveAssetArchetype("BTCUSD")).toBe("CRYPTO")
    expect(resolveAssetArchetype("EURJPY")).toBe("FX")
  })
})
