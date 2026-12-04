import { describe, expect, test } from "bun:test"
import { detectIngestAlertEvents } from "./watchAlerts"
import { writeSeriesParquet } from "./parquetWriter"
import { parseQuantV1Ids } from "./watchQuant"

describe("watchAlerts ingest detection", () => {
  test("detects regime shift, risk gate flip, cash-drain activation, and custom asset score cross rules", () => {
    const events = detectIngestAlertEvents({
      previousSnapshots: {
        regime: {
          regime_label: "RISK_ON",
          quadrant: "GOLDILOCKS",
          regime_score: 0.35,
          risk_gates: {
            ebp_tail_risk_guard: false,
            sofr_scarcity_risk_gate: false
          },
          liquidity_plumbing: {
            cash_drain_alert: false
          }
        },
        "assets:impact": {
          assets: [
            { symbol: "XAUUSD", score: 24, verdict: "NEUTRAL", crypto_risk_context: null },
            { symbol: "BTCUSD", score: 10, verdict: "NEUTRAL", crypto_risk_context: { veto_active: false } }
          ]
        }
      },
      nextSnapshots: {
        regime: {
          regime_label: "RISK_OFF",
          quadrant: "STAGFLATION",
          regime_score: -0.45,
          risk_gates: {
            ebp_tail_risk_guard: true,
            sofr_scarcity_risk_gate: false
          },
          liquidity_plumbing: {
            cash_drain_alert: true
          }
        },
        "assets:impact": {
          assets: [
            { symbol: "XAUUSD", score: 38, verdict: "TAILWIND", crypto_risk_context: null },
            { symbol: "BTCUSD", score: -25, verdict: "HEADWIND", crypto_risk_context: { veto_active: true } }
          ]
        }
      },
      activeRules: [
        {
          id: "r1",
          userId: "u1",
          name: "Gold Breakout",
          ruleType: "ASSET_SCORE_CROSS",
          symbol: "XAUUSD",
          direction: "above",
          threshold: 30,
          channel: "all",
          enabled: true,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ]
    })

    const types = events.map((e) => e.eventType)
    expect(types).toContain("REGIME_SHIFT")
    expect(types).toContain("RISK_GATE_FLIP")
    expect(types).toContain("ASSET_SCORE_CROSS")
    expect(events.some((e) => e.title.includes("Cash-Drain"))).toBe(true)
    expect(events.some((e) => e.title.includes("RQ-03") && e.symbol === "BTCUSD")).toBe(true)
    const userRuleAlert = events.find((e) => e.userId === "u1")
    expect(userRuleAlert?.deliveredChannels).toEqual(["in_app", "telegram", "discord"])
  })
})

describe("parquetWriter and quant v1 helpers", () => {
  test("writes valid PAR1 binary header and footer for both non-empty and empty rows", () => {
    const buf = writeSeriesParquet([
      {
        seriesId: "FRED:DGS10",
        ts: "2025-02-03",
        vintageTs: "realtime",
        value: 4.52,
        source: "fred",
        releaseTs: "2025-02-04"
      }
    ])
    expect(new TextDecoder().decode(buf.slice(0, 4))).toBe("PAR1")
    expect(new TextDecoder().decode(buf.slice(buf.length - 4))).toBe("PAR1")

    const emptyBuf = writeSeriesParquet([])
    expect(new TextDecoder().decode(emptyBuf.slice(0, 4))).toBe("PAR1")
    expect(new TextDecoder().decode(emptyBuf.slice(emptyBuf.length - 4))).toBe("PAR1")
  })

  test("deduplicates and decodes quant v1 ids", () => {
    expect(parseQuantV1Ids("FRED%3ADGS10, PRICE:XAUUSD, FRED:DGS10")).toEqual([
      "FRED:DGS10",
      "PRICE:XAUUSD"
    ])
  })
})
