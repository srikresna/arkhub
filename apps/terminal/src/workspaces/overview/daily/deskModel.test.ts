import { describe, expect, test } from "bun:test"
import type { WatchDeskLevel } from "@phark/shared"
import {
  applyDeskCfdOffset,
  buildDeskRangeMeters,
  buildNextCfdOffsets,
  parseCfdOffsetInput,
  resolveDeskCfdOffset,
  selectDeskLevels
} from "./deskModel"
import { mergeDeskMarketEvents, toDeskSheetItem, type DeskRailEventSource } from "./deskEvents"
import { normalizeDecisionSheetResponse } from "../dailyActionSheetHelpers"
import { toDeskSwingView } from "@phark/shared"

const levels: readonly WatchDeskLevel[] = [
  { id: "PDH", price: 2665, distPct: 0.5, distSigma: 0.5, taken: false },
  { id: "PWH", price: 2680, distPct: 1.1, distSigma: 1.1, taken: null },
  { id: "ASIA_H", price: 2655, distPct: 0.1, distSigma: 0.1, taken: true },
  { id: "DAY_OPEN", price: 2660, distPct: 0.3, distSigma: 0.3, taken: false },
  { id: "PDL", price: 2635, distPct: -0.6, distSigma: 0.6, taken: false },
  { id: "ASIA_L", price: 2648, distPct: -0.15, distSigma: 0.15, taken: true },
  { id: "WEEK_OPEN", price: 2640, distPct: -0.45, distSigma: 0.45, taken: null },
  { id: "PWL", price: 2620, distPct: -1.2, distSigma: 1.2, taken: null }
]

describe("Daily Desk view model: level selection", () => {
  test("selects nearest three levels above and below current price", () => {
    const picked = selectDeskLevels(levels, 2652.4)
    expect(picked.above.map((l) => l.id)).toEqual(["ASIA_H", "DAY_OPEN", "PDH"])
    expect(picked.below.map((l) => l.id)).toEqual(["ASIA_L", "WEEK_OPEN", "PDL"])
  })

  test("caps each side at maxPerSide and returns empty when price is null", () => {
    const picked = selectDeskLevels(levels, 2652.4, 2)
    expect(picked.above).toHaveLength(2)
    expect(picked.below).toHaveLength(2)
    expect(selectDeskLevels(levels, null)).toEqual({ above: [], below: [] })
    expect(selectDeskLevels(levels, Number.NaN)).toEqual({ above: [], below: [] })
  })

  test("ignores non-finite level prices and levels equal to current price", () => {
    const messy: readonly WatchDeskLevel[] = [
      { id: "PDH", price: Number.NaN, distPct: null, distSigma: null, taken: null },
      { id: "PDC", price: 100, distPct: 0, distSigma: 0, taken: null },
      { id: "PDL", price: 99, distPct: -1, distSigma: 1, taken: null }
    ]
    const picked = selectDeskLevels(messy, 100)
    expect(picked.above).toEqual([])
    expect(picked.below.map((l) => l.id)).toEqual(["PDL"])
  })
})

describe("Daily Desk view model: CFD offset", () => {
  test("resolves offset case-insensitively and ignores non-finite values", () => {
    const offsets = { us100: 12.5, US500: 0, XAUUSD: Number.NaN }
    expect(resolveDeskCfdOffset(offsets, "US100")).toBe(12.5)
    expect(resolveDeskCfdOffset(offsets, "US500")).toBe(0)
    expect(resolveDeskCfdOffset(offsets, "XAUUSD")).toBeNull()
    expect(resolveDeskCfdOffset(offsets, "BTCUSD")).toBeNull()
    expect(resolveDeskCfdOffset(null, "US100")).toBeNull()
  })

  test("applies offset only when price is finite", () => {
    expect(applyDeskCfdOffset(100, 2.5)).toBe(102.5)
    expect(applyDeskCfdOffset(100, null)).toBe(100)
    expect(applyDeskCfdOffset(null, 2.5)).toBeNull()
  })

  test("parses comma decimals, rejects junk, and clears empty input", () => {
    expect(parseCfdOffsetInput("12,5")).toEqual({ kind: "value", value: 12.5 })
    expect(parseCfdOffsetInput("-3")).toEqual({ kind: "value", value: -3 })
    expect(parseCfdOffsetInput("  ")).toEqual({ kind: "empty" })
    expect(parseCfdOffsetInput("abc")).toEqual({ kind: "invalid" })
    expect(parseCfdOffsetInput("999999999")).toEqual({ kind: "invalid" })
  })

  test("builds next offsets map replacing existing desk id and clearing on empty", () => {
    const current = { us100: 10, US500: 1.5 }
    expect(buildNextCfdOffsets(current, "US100", "12,5")).toEqual({ US500: 1.5, US100: 12.5 })
    expect(buildNextCfdOffsets(current, "US100", "")).toEqual({ US500: 1.5 })
    expect(buildNextCfdOffsets(current, "US100", "nope")).toBeNull()
  })
})

describe("Daily Desk view model: range ladder and helpers", () => {
  test("range meters: usage vs typical range and price position inside yesterday's range", () => {
    const meters = buildDeskRangeMeters(
      {
        deskId: "XAUUSD",
        group: "METALS",
        nameId: "Emas",
        nameEn: "Gold",
        swingSymbol: "XAUUSD",
        boundary: "NY17",
        priceDecimals: 2,
        eodSymbol: "XAUUSD",
        eodSource: "EODHD",
        eodLastDate: "2026-12-12",
        nDays: 500,
        lastClose: 2648,
        lastHigh: 2665,
        lastLow: 2635,
        atr14: 30,
        atr14Pct: 1.13,
        adr20Pct: 1.2,
        sigma1dPct: 1,
        expectedRangePct: 2,
        sigmaSource: "IMPLIED",
        rangeVsAtrQuantiles: null,
        rangeVsAtrN: 0,
        priorWeek: null,
        levelTakeStats: null
      },
      {
        deskId: "XAUUSD",
        price: 2652.4,
        priceSource: "EODHD_WS",
        priceTsUtc: "2026-12-15T09:59:57Z",
        priceAgeSec: 3,
        marketOpen: true,
        tradingDay: "2026-12-15",
        dayStartUtc: "2026-12-14T22:00:00Z",
        prevClose: 2648,
        anchorSource: "LIVE_ROLL",
        changePct: 0.17,
        changeSigma: 0.17,
        dayOpen: 2649,
        dayHigh: 2658,
        dayLow: 2640,
        rangePct: 0.68,
        rangeUsedPct: 42,
        rangeBucket: "p20-50",
        remaining1SigmaPct: 0.7,
        openLocation: "UPPER_HALF",
        levels: [
          { id: "PDH", price: 2660, distPct: 0.3, distSigma: 0.3, taken: false },
          { id: "PDL", price: 2640, distPct: -0.5, distSigma: 0.5, taken: false }
        ],
        sessions: {},
        status: []
      }
    )
    expect(meters.usage).toEqual({ usedPct: 42, todayPct: 0.68, expectedPct: 2, bucketTone: "NORMAL" })
    expect(meters.position?.kind).toBe("INSIDE")
    if (meters.position?.kind !== "INSIDE") throw new Error("expected INSIDE")
    expect(meters.position.pdl).toBe(2640)
    expect(meters.position.pdh).toBe(2660)
    expect(meters.position.fraction).toBeCloseTo(0.62, 2)
    expect(buildDeskRangeMeters(null, null)).toEqual({ usage: null, position: null })
  })

  test("merges market events deduplicated and maps decision sheet rows to shared items", () => {
    const merged = mergeDeskMarketEvents<DeskRailEventSource>(
      [
        {
          id: "e1",
          title: "CPI",
          country: "US",
          timestampMs: 1000,
          impact: "High",
          actual: null,
          actualStatus: null,
          forecast: "2.5",
          previous: "2.4"
        }
      ],
      [
        {
          id: "e1",
          title: "CPI",
          country: "US",
          timestampMs: 1000,
          impact: "High",
          actual: "2.6",
          actualStatus: "better",
          forecast: "2.5",
          previous: "2.4"
        },
        {
          id: "e2",
          title: "ECB",
          country: "EU",
          timestampMs: 2000,
          impact: "Medium",
          actual: null,
          actualStatus: null,
          forecast: null,
          previous: null
        }
      ]
    )
    expect(merged.map((e) => e.id)).toEqual(["e1", "e2"])

    const norm = normalizeDecisionSheetResponse({
      available: true,
      asOfUtc: "2026-12-15T09:00:00Z",
      decisionSheet: null,
      items: [
        {
          symbol: "XAUUSD",
          name: "Gold",
          group: "METALS",
          bucket: "TOP_LONGS",
          direction: "LONG",
          score20d: 42,
          maxRiskScalar: 0.5,
          ruleFired: "FULL_CONFLUENCE_ALIGNED",
          horizon: "5-20D",
          entryTrigger: 2650,
          invalidationLevel: 2630
        }
      ],
      openBookSummary: null
    })
    const item = toDeskSheetItem(norm.items[0]!)
    expect(toDeskSwingView(item)).toEqual({
      bucket: "TOP_LONGS",
      direction: "LONG",
      horizon: "5-20D",
      maxRiskScalar: 0.5,
      entryTrigger: 2650,
      invalidationLevel: 2630,
      vetoActive: false
    })
  })
})
