import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect } from "effect"
import { DbService } from "@phark/db"
import {
  clearWatchQuantWorkbenchCache,
  getWatchQuantEvents,
  getWatchQuantWorkbench,
  normalizeEventIntelligencePayload
} from "./watchQuantWorkbench"
import {
  BOOK_AWARE_OPT_IN_PRESETS,
  detectBookAwareAlerts,
  evaluateAndLogBookAwareAlerts,
  extractBreakingCatalysts,
  extractOptedInCatalystUserIds
} from "./watchAlertsBookAware"
import { awaitPendingIngestAlerts, ingestWatchBatch } from "./watchIngest"

function makeMockDb(handler: (label: string) => unknown) {
  return DbService.of({
    db: {} as never,
    query: (_fn, label) => Effect.try(() => handler(label ?? "")) as never
  })
}

const SAMPLE_GLOBAL_STUDIES = {
  asOf: "2026-12-08",
  displayOnly: true,
  studies: {
    EU_CPI: { totalEvents: 24, country: "EU", assets: { EURUSD: { pooled: { n: 24, reactionSlope: 0.35 } } } },
    JP_BOJ_RATE: { totalEvents: 18, country: "JP", assets: { USDJPY: { pooled: { n: 18, reactionSlope: -0.62 } } } }
  }
}

const SAMPLE_CATALYST_IMPACT = {
  asOf: "2026-12-08",
  displayOnly: true,
  activeCatalysts: [
    {
      archetype: "BOJ_INTERVENTION",
      label: "BoJ Verbal FX Intervention",
      headline: "Japan top FX official warns against excessive yen weakness",
      velocityRatio: 2.8,
      affectedAssets: ["USDJPY", "EURJPY"]
    }
  ],
  empiricalImpactTable: {
    BOJ_INTERVENTION: {
      assets: {
        USDJPY: { medianD0Pct: -0.95, n: 4, lowSample: true }
      }
    }
  }
}

describe("I-107 API Snapshot Wiring (global_event_studies & news_catalyst_impact)", () => {
  test("getWatchQuantWorkbench and getWatchQuantEvents return globalEventStudies and newsCatalystImpact", async () => {
    clearWatchQuantWorkbenchCache()
    const mockDb = makeMockDb((label) => {
      if (label === "loadQuantWorkbenchSnapshots") {
        return [
          { key: "quant:event_studies", asOfUtc: "2026-12-08T01:00:00Z", payloadJson: { eventTypes: ["CPI"] } },
          {
            key: "quant:event_intelligence",
            asOfUtc: "2026-12-08T01:05:00Z",
            payloadJson: { as_of: "2026-12-08", latest_spots: { EURUSD: 1.085, USDJPY: 155.2 } }
          },
          { key: "quant:global_event_studies", asOfUtc: "2026-12-08T01:10:00Z", payloadJson: SAMPLE_GLOBAL_STUDIES },
          { key: "quant:news_catalyst_impact", asOfUtc: "2026-12-08T01:15:00Z", payloadJson: SAMPLE_CATALYST_IMPACT }
        ]
      }
      return []
    })

    const wb = await Effect.runPromise(getWatchQuantWorkbench().pipe(Effect.provideService(DbService, mockDb)))
    expect(wb.globalEventStudies).toEqual(SAMPLE_GLOBAL_STUDIES)
    expect(wb.globalEventStudiesAsOfUtc).toBe("2026-12-08T01:10:00Z")
    expect(wb.newsCatalystImpact).toEqual(SAMPLE_CATALYST_IMPACT)
    expect(wb.newsCatalystImpactAsOfUtc).toBe("2026-12-08T01:15:00Z")
    expect((wb.eventIntelligence?.latestSpots as Record<string, number>)?.USDJPY).toBe(155.2)

    const evs = await Effect.runPromise(getWatchQuantEvents().pipe(Effect.provideService(DbService, mockDb)))
    expect(evs.globalEventStudies).toEqual(SAMPLE_GLOBAL_STUDIES)
    expect(evs.globalEventStudiesAsOfUtc).toBe("2026-12-08T01:10:00Z")
    expect(evs.newsCatalystImpact).toEqual(SAMPLE_CATALYST_IMPACT)
    expect(evs.newsCatalystImpactAsOfUtc).toBe("2026-12-08T01:15:00Z")

    const norm = normalizeEventIntelligencePayload({ latest_spots: { XAUUSD: 2700 } })
    expect((norm?.latestSpots as Record<string, number>)?.XAUUSD).toBe(2700)
    clearWatchQuantWorkbenchCache()
  })

  test("ingestWatchBatch accepts quant:global_event_studies and quant:news_catalyst_impact and queues catalyst alert check", async () => {
    const queriedLabels: string[] = []
    const mockDb = makeMockDb((label) => {
      queriedLabels.push(label)
      if (label === "ingestWatchBatch") return undefined
      return []
    })

    const result = await Effect.runPromise(
      ingestWatchBatch({
        scope: "quant",
        publishedAtUtc: "2026-12-08T02:00:00Z",
        snapshots: [
          {
            key: "quant:global_event_studies",
            category: "quant",
            asOfUtc: "2026-12-08T02:00:00Z",
            payloadJson: SAMPLE_GLOBAL_STUDIES,
            payloadHash: "hash-global"
          },
          {
            key: "quant:news_catalyst_impact",
            category: "quant",
            asOfUtc: "2026-12-08T02:00:00Z",
            payloadJson: SAMPLE_CATALYST_IMPACT,
            payloadHash: "hash-catalyst"
          }
        ]
      }).pipe(Effect.provideService(DbService, mockDb))
    )
    await awaitPendingIngestAlerts(2_000)

    expect(result.ok).toBe(true)
    expect(result.counts.snapshots).toBe(2)
    expect(queriedLabels).toContain("loadPreviousAlertSnapshots")
    expect(queriedLabels).toContain("loadAllOpenTradesForBookAlerts")
  })
})

describe("I-107 Opt-In Book-Aware Alert Preset: BREAKING_CATALYST_SPIKE", () => {
  test("does NOT fire unless user explicitly opts in, and fires when opted in and catalyst touches open trade or alias", () => {
    expect(BOOK_AWARE_OPT_IN_PRESETS).toContain("BREAKING_CATALYST_SPIKE")
    const parsed = extractBreakingCatalysts(SAMPLE_CATALYST_IMPACT)
    expect(parsed).toHaveLength(1)
    expect(parsed[0]!.archetype).toBe("BOJ_INTERVENTION")

    const nowMs = Date.parse("2026-12-08T03:00:00Z")
    const openTrades = [
      { id: "tr-u1-6j", userId: "u1", symbol: "6J1!", direction: "long" as const, notionalValue: 81_250, riskAmount: 800 },
      { id: "tr-u2-jpy", userId: "u2", symbol: "USDJPY", direction: "long" as const, notionalValue: 100_000, riskAmount: 1000 },
      { id: "tr-u1-xau", userId: "u1", symbol: "XAUUSD", direction: "long" as const, notionalValue: 100_000, riskAmount: 1000 }
    ]

    const defaultAlerts = detectBookAwareAlerts({
      openTrades,
      nextSnapshots: { "quant:news_catalyst_impact": SAMPLE_CATALYST_IMPACT },
      nowMs
    })
    expect(defaultAlerts.filter((a) => a.eventType === "BREAKING_CATALYST_SPIKE")).toHaveLength(0)

    const optedAlerts = detectBookAwareAlerts({
      openTrades,
      nextSnapshots: { "quant:news_catalyst_impact": SAMPLE_CATALYST_IMPACT },
      enabledPresetsByUser: { u1: ["BREAKING_CATALYST_SPIKE"] },
      nowMs
    })
    const catAlerts = optedAlerts.filter((a) => a.eventType === "BREAKING_CATALYST_SPIKE")
    expect(catAlerts).toHaveLength(1)
    expect(catAlerts[0]!.userId).toBe("u1")
    expect(catAlerts[0]!.canonicalSymbol).toBe("USDJPY")
    expect(catAlerts[0]!.effectiveDirection).toBe("SHORT")
    expect(catAlerts[0]!.severity).toBe("critical")
    expect(catAlerts[0]!.title).toContain("BOJ_INTERVENTION")
    expect(catAlerts[0]!.detail).toContain("-0.95%")
    expect(catAlerts[0]!.detail).toContain("LOW_SAMPLE")

    const deduped = detectBookAwareAlerts({
      openTrades,
      nextSnapshots: { "quant:news_catalyst_impact": SAMPLE_CATALYST_IMPACT },
      optedInCatalystUserIds: new Set(["u1"]),
      recentHistory: [{ userId: "u1", dedupKey: catAlerts[0]!.dedupKey, createdAt: new Date(nowMs - 60_000) }],
      nowMs
    })
    expect(deduped.filter((a) => a.eventType === "BREAKING_CATALYST_SPIKE")).toHaveLength(0)
  })

  test("extractOptedInCatalystUserIds and evaluateAndLogBookAwareAlerts load opt-in preferences from DB", async () => {
    const opted = extractOptedInCatalystUserIds(
      [
        { userId: "u1", layoutJson: { bookAwareAlertPresets: ["BREAKING_CATALYST_SPIKE"] } },
        { userId: "u2", layoutJson: { breakingCatalystSpike: true } },
        { userId: "u3", layoutJson: {} }
      ],
      [{ userId: "u4", name: "My BREAKING_CATALYST_SPIKE rule", symbol: null, enabled: true }]
    )
    expect(opted.has("u1")).toBe(true)
    expect(opted.has("u2")).toBe(true)
    expect(opted.has("u3")).toBe(false)
    expect(opted.has("u4")).toBe(true)

    let claimedCount = 0
    const mockDb = makeMockDb((label) => {
      if (label === "loadAllOpenTradesForBookAlerts") {
        return [{ id: "tr-1", userId: "u1", symbol: "USDJPY", direction: "long", notionalValue: 100_000, riskAmount: 1000 }]
      }
      if (label === "loadBookCatalystOptInPrefs") {
        return [{ userId: "u1", layoutJson: { bookAwareAlertPresets: ["BREAKING_CATALYST_SPIKE"] } }]
      }
      if (label === "claimBookAwareAlertHistory") {
        claimedCount += 1
        return [{ id: `alert-${claimedCount}` }]
      }
      return []
    })

    const count = await Effect.runPromise(
      evaluateAndLogBookAwareAlerts({
        nextSnapshots: { "quant:news_catalyst_impact": SAMPLE_CATALYST_IMPACT },
        nowMs: Date.parse("2026-12-08T03:00:00Z")
      }).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(count).toBe(1)
  })

  test("hygiene: all I-107 API touched files have <= 650 LOC and zero code comments", () => {
    const files = [
      "watchQuantWorkbench.ts",
      "watchIngest.ts",
      "watchAlertsBookAware.ts",
      "watchQuantI107.test.ts"
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const rel of files) {
      const src = readFileSync(resolve(import.meta.dir, rel), "utf8")
      expect(src.split(/\r?\n/).length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(src)).toBe(false)
      expect(lineCommentRe.test(src)).toBe(false)
    }
  })
})
