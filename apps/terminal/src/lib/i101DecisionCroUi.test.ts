import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { AssetImpactItem, WatchDecisionSheetResponse } from "./api"
import {
  buildWatchSnapshotPayload,
  normalizeDecisionSheetResponse,
  resolveBridgeStopPrefill
} from "../workspaces/overview/dailyActionSheetHelpers"

function makeAsset(overrides: Partial<AssetImpactItem> = {}): AssetImpactItem {
  return {
    symbol: "XAUUSD",
    name: "Gold",
    group: "METALS",
    score: 52,
    verdict: "TAILWIND",
    tailwind_count: 5,
    headwind_count: 1,
    verdict_id: "Tailwind",
    verdict_en: "Tailwind",
    price_eod: {
      source_symbol: "XAUUSD",
      as_of: "2026-12-05",
      close: 2650,
      chg_1d_pct: 0.4,
      chg_5d_pct: 1.8,
      chg_20d_pct: 4.1,
      range_52w_pos_pct: 82,
      atr_14: 28,
      sparkline_30d: [
        ["2026-11-20", 2600],
        ["2026-12-05", 2650]
      ]
    },
    fast_daily_bias: {
      horizon: "1-5D",
      score: 30,
      verdict: "BULLISH_1_5D",
      active_signals: 3,
      drivers: []
    },
    drivers: [],
    ...overrides
  }
}

describe("I-101 Daily Action Sheet normalizer & watchSnapshot bridge", () => {
  test("normalizes live quant:daily_action_sheet payload with conditional expectancy and CRM conflict", () => {
    const response: WatchDecisionSheetResponse = {
      available: true,
      asOfUtc: "2026-12-06T00:00:00Z",
      decisionSheet: {
        asOf: "2026-12-05",
        regimeContext: {
          regimeScore: 0.65,
          dalioQuadrant: "REFLATION",
          systemicRisk: { status: "ELEVATED", deltaArZ: 1.25, elevated: true },
          nearestEvent48h: { active: true, title: "US CPI", hoursUntil: 18, impact: "HIGH", highImpactFlag: true }
        },
        summary: {
          totalAssets: 2,
          topLongsCount: 1,
          topShortsCount: 0,
          waitPullbackCount: 0,
          flatVetoedCount: 1,
          avgRiskScalar: 0.375
        }
      },
      items: [
        {
          rank: 1,
          symbol: "XAUUSD",
          name: "Gold",
          group: "METALS",
          bucket: "TOP_LONGS",
          direction: "LONG",
          vetoActive: false,
          maxRiskScalar: 0.75,
          ruleFired: "HIGH_SIGMA_EVENT_48H_CAP",
          rulesApplied: ["HIGH_SIGMA_EVENT_48H_CAP"],
          horizon: "5-20D",
          convictionRankScore: 44.2,
          score20d: 52,
          verdict20d: "TAILWIND",
          scoreFast1_5d: 30,
          divergenceClass: "INST_ACCUM",
          walkforwardStatus: "OUTPERFORMING",
          spotPrice: 2650,
          entryTrigger: 2642,
          invalidationLevel: 2608,
          invalidationReason: "1.5x ATR below 20DMA",
          fairValueZ: -0.85,
          fairValueRegimeDecoupled: true,
          stretch20Atr: 0.9,
          impliedEventMovePct: 1.35,
          conditionalExpectancy: {
            bucket: "STRONG_BULL",
            quadrant: "REFLATION",
            usedFallback: false,
            sampleN: 24,
            hitRate20dPct: 66.7,
            median20dPct: 2.4,
            directionalMedian20dPct: 2.4,
            cvar5_20dPct: -3.1,
            confidenceTier: "HIGH"
          },
          crmConflict: {
            openDirection: "SHORT",
            conflictStatus: "CONFLICT_HEADWIND",
            openNotionalUsd: 26500,
            openRiskUsd: 250,
            openTradeCount: 1,
            openTradeIds: ["t1"]
          }
        },
        {
          rank: 2,
          symbol: "BTCUSD",
          name: "Bitcoin",
          group: "CRYPTO",
          bucket: "FLAT_VETOED",
          direction: "FLAT",
          vetoActive: true,
          maxRiskScalar: 0,
          ruleFired: "HARD_VETO_RQ03_CRYPTO",
          horizon: "FLAT",
          score20d: 35,
          verdict20d: "TAILWIND"
        }
      ],
      openBookSummary: {
        totalOpenTrades: 1,
        openAssetCount: 1,
        alignedCount: 0,
        conflictCount: 1,
        vetoConflictCount: 0
      }
    }

    const norm = normalizeDecisionSheetResponse(response)
    expect(norm.available).toBe(true)
    expect(norm.systemicElevated).toBe(true)
    expect(norm.deltaArZ).toBe(1.25)
    expect(norm.items.length).toBe(2)
    expect(norm.items[0]!.symbol).toBe("XAUUSD")
    expect(norm.items[0]!.conditionalExpectancy?.hitRate20dPct).toBe(66.7)
    expect(norm.items[0]!.crmConflict.conflictStatus).toBe("CONFLICT_HEADWIND")
    expect(norm.items[1]!.vetoActive).toBe(true)
    expect(norm.items[1]!.maxRiskScalar).toBe(0)
  })

  test("synthesizes decision rules cleanly when snapshot is unavailable and builds watchSnapshot + stop prefill", () => {
    const gold = makeAsset()
    const fallbackResp: WatchDecisionSheetResponse = {
      available: false,
      asOfUtc: null,
      decisionSheet: null,
      items: [gold as unknown as Record<string, unknown>],
      openBookSummary: null
    }
    const norm = normalizeDecisionSheetResponse(fallbackResp, {
      regimeScore: 0.4,
      quadrant: "GOLDILOCKS"
    })
    expect(norm.isFallbackSynthesis).toBe(true)
    expect(norm.items[0]!.bucket).toBe("TOP_LONGS")
    expect(norm.items[0]!.maxRiskScalar).toBe(1)

    const alignedSnap = buildWatchSnapshotPayload({
      asset: gold,
      direction: "long",
      liveScore: 52,
      regimeScore: 0.4,
      quadrant: "GOLDILOCKS",
      actionRow: norm.items[0]
    })
    expect(alignedSnap.alignmentStatus).toBe("ALIGNED")
    expect(alignedSnap.score20d).toBe(52)
    expect(alignedSnap.score1_5d).toBe(30)
    expect(alignedSnap.quadrant).toBe("GOLDILOCKS")
    expect(alignedSnap.vetoActive).toBe(false)

    const fightingSnap = buildWatchSnapshotPayload({
      asset: gold,
      direction: "short",
      liveScore: 52,
      regimeScore: 0.4,
      quadrant: "GOLDILOCKS",
      actionRow: norm.items[0]
    })
    expect(fightingSnap.alignmentStatus).toBe("OFF_SIGNAL")

    const stopLong = resolveBridgeStopPrefill({
      asset: gold,
      direction: "long",
      entryPrice: 2650,
      liveVerdict: "TAILWIND",
      actionRow: norm.items[0]
    })
    expect(stopLong.stopLoss).toBe(2608)

    const stopShort = resolveBridgeStopPrefill({
      asset: gold,
      direction: "short",
      entryPrice: 2650,
      liveVerdict: "TAILWIND",
      actionRow: norm.items[0]
    })
    expect(stopShort.stopLoss).toBe(2692)
  })

  test("enforces <= 650 LOC, zero comments, and zero Recharts Fragments across Wave 3 Decision/CRO UI files", () => {
    const ownedFiles = [
      resolve(import.meta.dir, "../hooks/useWatchStream.ts"),
      resolve(import.meta.dir, "../components/CrmBridgeModal.tsx"),
      resolve(import.meta.dir, "../components/CrmBridgeActions.tsx"),
      resolve(import.meta.dir, "../components/VolSizingCard.tsx"),
      resolve(import.meta.dir, "../workspaces/overview/dailyActionSheetHelpers.ts"),
      resolve(import.meta.dir, "../workspaces/overview/DailyActionSheetRows.tsx"),
      resolve(import.meta.dir, "../workspaces/overview/DailyActionSheetCard.tsx"),
      resolve(import.meta.dir, "../workspaces/OverviewWorkspace.tsx"),
      resolve(import.meta.dir, "../workspaces/impact/ImpactConditionalExpectancyStrip.tsx"),
      resolve(import.meta.dir, "../workspaces/ImpactWorkspace.tsx"),
      resolve(import.meta.dir, "../workspaces/quant/QuantCroPcaCharts.tsx"),
      resolve(import.meta.dir, "../workspaces/quant/QuantCroPreTradeSim.tsx"),
      resolve(import.meta.dir, "../workspaces/quant/QuantCroPortfolioCockpit.tsx"),
      resolve(import.meta.dir, "../workspaces/quant/QuantMatrixWorkspace.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/analytics/WatchAttributionCard.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/EdgeDiscoveryPanel.tsx")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g

    for (const filePath of ownedFiles) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})
