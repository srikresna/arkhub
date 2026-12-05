import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { CreateTradeSchema } from "@phark/shared"
import {
  computeAutoNotionalValue,
  computeAutoRiskPercent,
  resolveTradeExecutionFields
} from "./journalSizing"

describe("CRM Position Sizing schema and execution auto-calculation", () => {
  test("CreateTradeSchema remains 100% backwards compatible when execution fields are omitted", () => {
    const legacyPayload = {
      assetClass: "commodities",
      symbol: "XAUUSD",
      direction: "long",
      rMultiple: 2.1,
      netPnl: 420,
      setupTags: ["watch-bridge"],
      metadata: {
        market: "futures",
        narrative: "Legacy trade payload without sizing fields"
      }
    }
    const decoded = Schema.decodeUnknownSync(CreateTradeSchema)(legacyPayload)
    expect(decoded.symbol).toBe("XAUUSD")
    expect(decoded.entryPrice).toBeUndefined()
    expect(decoded.positionSize).toBeUndefined()

    const now = new Date("2026-05-01T10:00:00Z")
    const resolved = resolveTradeExecutionFields(decoded, now)
    expect(resolved.entryPrice).toBe(0)
    expect(resolved.stopLoss).toBeNull()
    expect(resolved.notionalValue).toBeNull()
    expect(resolved.riskPercent).toBeNull()
    expect(resolved.initialStopLoss).toBeNull()
    expect(resolved.currency).toBe("USD")
    expect(resolved.closedAt).toEqual(now)
  })

  test("persists execution fields, auto-computes notionalValue & riskPercent, and defaults initialStopLoss", () => {
    const payload = {
      assetClass: "commodities",
      symbol: "GC1!",
      direction: "long",
      entryPrice: 2650,
      stopLoss: 2630,
      takeProfit: 2710,
      riskAmount: 500,
      positionSize: 2,
      sizeUnit: "contracts",
      contractMultiplier: 100,
      accountEquityAtEntry: 50_000,
      fees: 12.5,
      currency: "USD",
      metadata: {
        market: "futures",
        narrative: "Long gold breakout with full execution sizing"
      }
    }
    const decoded = Schema.decodeUnknownSync(CreateTradeSchema)(payload)
    const now = new Date("2026-05-02T12:00:00Z")
    const resolved = resolveTradeExecutionFields(decoded, now)

    expect(resolved.entryPrice).toBe(2650)
    expect(resolved.stopLoss).toBe(2630)
    expect(resolved.initialStopLoss).toBe(2630)
    expect(resolved.takeProfit).toBe(2710)
    expect(resolved.positionSize).toBe(2)
    expect(resolved.sizeUnit).toBe("contracts")
    expect(resolved.contractMultiplier).toBe(100)
    expect(resolved.notionalValue).toBe(530_000)
    expect(resolved.riskPercent).toBe(1)
    expect(resolved.fees).toBe(12.5)
    expect(resolved.closedAt).toBeNull()
  })

  test("PATCH preserves initialStopLoss when stopLoss is trailed and recomputes notional/riskPercent", () => {
    const opened = new Date("2026-05-02T09:00:00Z")
    const existing = {
      entryPrice: 100,
      stopLoss: 95,
      takeProfit: 115,
      exitPrice: null,
      riskAmount: 250,
      fees: 5,
      currency: "USD" as const,
      openedAt: opened,
      closedAt: null,
      positionSize: 50,
      sizeUnit: "units",
      contractMultiplier: 1,
      notionalValue: 5000,
      riskPercent: 1,
      accountEquityAtEntry: 25_000,
      initialStopLoss: 95
    }

    const patchDecoded = Schema.decodeUnknownSync(CreateTradeSchema)({
      assetClass: "indices",
      symbol: "ES1",
      direction: "long",
      entryPrice: 100,
      stopLoss: 102,
      takeProfit: 120,
      riskAmount: 500,
      positionSize: 75,
      sizeUnit: "units",
      accountEquityAtEntry: 25_000,
      metadata: { market: "futures" }
    })

    const updated = resolveTradeExecutionFields(
      patchDecoded,
      new Date("2026-05-02T15:00:00Z"),
      existing
    )
    expect(updated.stopLoss).toBe(102)
    expect(updated.initialStopLoss).toBe(95)
    expect(updated.notionalValue).toBe(7500)
    expect(updated.riskPercent).toBe(2)
    expect(updated.openedAt).toEqual(opened)
  })

  test("auto-calc helpers guard against zero or negative inputs", () => {
    expect(computeAutoNotionalValue(0, 10, 1)).toBeNull()
    expect(computeAutoNotionalValue(100, 0, 1)).toBeNull()
    expect(computeAutoNotionalValue(100, 2, null)).toBe(200)
    expect(computeAutoRiskPercent(100, 0)).toBeNull()
    expect(computeAutoRiskPercent(0, 10_000)).toBeNull()
    expect(computeAutoRiskPercent(250, 20_000)).toBe(1.25)
  })
})
