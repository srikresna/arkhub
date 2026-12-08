import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect, Schema } from "effect"
import { DbService } from "@phark/db"
import { CreateTradeSchema } from "@phark/shared"
import { isWatchAlertsReadOnlyPath } from "../index"
import { computeAutoNotionalValue, resolveTradeExecutionFields } from "../routes/journalSizing"
import { detectBookAwareAlerts, extractSystemicDeltaArZ } from "./watchAlertsBookAware"
import { detectIngestAlertEvents, resolveConfiguredBroadcastChannel } from "./watchAlertsEvaluator"
import {
  clampSeriesZWindow,
  computeCausalZScoreAt,
  evaluateSeriesThresholdRules,
  type SeriesHistoryPoint
} from "./watchAlertsSeriesEvaluator"
import { publishWatchEvent } from "./watchBus"
import { getWatchDecisionSheet, resolveOpenTradeNotionalUsd } from "./watchQuantCro"
import { clearWatchFlowCache, getWatchFlowDomain } from "./watchReadFlow"
import { MACRO_BUNDLE_SERIES } from "./watchReadMacroSeries"

function makeMockDb(handler: (label: string) => unknown) {
  return DbService.of({
    db: {} as never,
    query: (_fn, label) => Effect.try(() => handler(label ?? "")) as never
  })
}

function makeHistory(values: readonly number[], startIso = "2024-01-01"): SeriesHistoryPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  return values.map((v, i) => ({
    ts: new Date(startMs + i * 86_400_000).toISOString().slice(0, 10),
    value: v
  }))
}

describe("I-108 P0: Composite DB Indexes, Query Optimization & Flow Cache", () => {
  test("defines composite DESC indexes in watchSchema.ts and idempotent DDL in watchBootstrap.ts", () => {
    const dbRoot = resolve(import.meta.dir, "../../../../packages/db/src")
    const schemaSrc = readFileSync(resolve(dbRoot, "watchSchema.ts"), "utf8")
    const bootSrc = readFileSync(resolve(dbRoot, "watchBootstrap.ts"), "utf8")

    expect(schemaSrc).toContain("watch_series_history_vintage_sid_ts_desc_idx")
    expect(schemaSrc).toContain("watch_domain_raw_domain_entity_ts_desc_idx")
    expect(schemaSrc).toContain("watch_domain_raw_domain_ts_desc_idx")

    expect(bootSrc).toContain("CREATE INDEX IF NOT EXISTS watch_series_history_vintage_sid_ts_desc_idx")
    expect(bootSrc).toContain("ON watch_series_history (vintage_ts, series_id, ts DESC)")
    expect(bootSrc).toContain("CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_entity_ts_desc_idx")
    expect(bootSrc).toContain("ON watch_domain_raw (domain, entity_key, record_ts DESC)")
    expect(bootSrc).toContain("CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_ts_desc_idx")
    expect(bootSrc).toContain("ON watch_domain_raw (domain, record_ts DESC)")
  })

  test("replaces unbounded ROW_NUMBER() with indexed LATERAL queries in macro & series batch", () => {
    const macroSrc = readFileSync(resolve(import.meta.dir, "watchReadMacro.ts"), "utf8")
    const flowSrc = readFileSync(resolve(import.meta.dir, "watchReadFlow.ts"), "utf8")

    expect(macroSrc).toContain("CROSS JOIN LATERAL")
    expect(macroSrc).not.toContain("ROW_NUMBER()")
    expect(flowSrc).toContain("CROSS JOIN LATERAL")
    expect(flowSrc).not.toContain("ROW_NUMBER()")
    expect(flowSrc).toContain("WITH RECURSIVE distinct_entities")
  })

  test("caches getWatchFlowDomain with single-flight TTL and invalidates on watchBus ingest event", async () => {
    clearWatchFlowCache()
    let queryHits = 0
    const mockDb = makeMockDb((label) => {
      queryHits += 1
      if (label === "flowSummarySnap") {
        return [{ key: "etf_flows:summary", asOfUtc: "2026-12-08T00:00:00Z", payloadJson: { ok: true } }]
      }
      if (label === "flowDomainEntities") {
        return [{ entity_key: "IBIT" }, { entity_key: "FBTC" }]
      }
      if (label === "flowDomainRawRows") {
        return []
      }
      return []
    })

    const first = await Effect.runPromise(
      getWatchFlowDomain("etf_flows", undefined, 500).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(first.availableEntities).toEqual(["IBIT", "FBTC"])
    const hitsAfterFirst = queryHits
    expect(hitsAfterFirst).toBeGreaterThan(0)

    const second = await Effect.runPromise(
      getWatchFlowDomain("etf_flows", undefined, 500).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(second.availableEntities).toEqual(["IBIT", "FBTC"])
    expect(queryHits).toBe(hitsAfterFirst)

    publishWatchEvent({
      type: "ingest",
      scope: "market",
      publishedAtUtc: "2026-12-08T01:00:00Z",
      updatedSnapshotKeys: ["etf_flows:summary"],
      updatedSymbols: [],
      signalCount: 0,
      newsCount: 0
    })

    await Effect.runPromise(
      getWatchFlowDomain("etf_flows", undefined, 500).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(queryHits).toBeGreaterThan(hitsAfterFirst)
    clearWatchFlowCache()
  })

  test("fixes dead RBA IDs and includes all 11 GICS sector ETFs in MACRO_BUNDLE_SERIES without duplicates", () => {
    const unique = new Set(MACRO_BUNDLE_SERIES)
    expect(unique.size).toBe(MACRO_BUNDLE_SERIES.length)
    expect(unique.has("RBA:CASH_RATE")).toBe(false)
    expect(unique.has("RBA:CASH_TARGET")).toBe(false)
    expect(unique.has("RBA:FIRMMCRID")).toBe(true)
    expect(unique.has("RBA:FIRMMCRTD")).toBe(true)

    const gicsEtfs = [
      "PRICE:XLB",
      "PRICE:XLC",
      "PRICE:XLE",
      "PRICE:XLF",
      "PRICE:XLI",
      "PRICE:XLK",
      "PRICE:XLP",
      "PRICE:XLRE",
      "PRICE:XLU",
      "PRICE:XLV",
      "PRICE:XLY"
    ]
    for (const etf of gicsEtfs) {
      expect(unique.has(etf)).toBe(true)
    }
  })
})

describe("I-108 P0: CRO FX Notional Fix (155x USDJPY) & +-20 Neutral Band", () => {
  test("computes quote-currency-aware USD notional in watchQuantCro & journalSizing (1 lot USDJPY = $100k)", () => {
    const usdjpy = resolveOpenTradeNotionalUsd({
      id: "t-jpy",
      symbol: "USDJPY",
      direction: "long",
      entryPrice: 155,
      positionSize: 1,
      contractMultiplier: 100_000,
      notionalValue: null,
      riskAmount: 1000,
      riskPercent: 1,
      accountEquityAtEntry: 100_000
    })
    expect(usdjpy.usedFallback).toBe(false)
    expect(usdjpy.notionalUsd).toBe(100_000)

    const usdcad = resolveOpenTradeNotionalUsd({
      id: "t-cad",
      symbol: "USDCAD",
      direction: "long",
      entryPrice: 1.38,
      positionSize: 1,
      contractMultiplier: 100_000,
      notionalValue: null,
      riskAmount: null,
      riskPercent: null,
      accountEquityAtEntry: null
    })
    expect(usdcad.notionalUsd).toBe(100_000)

    const eurusd = resolveOpenTradeNotionalUsd({
      id: "t-eur",
      symbol: "EURUSD",
      direction: "long",
      entryPrice: 1.09,
      positionSize: 1,
      contractMultiplier: 100_000,
      notionalValue: null,
      riskAmount: null,
      riskPercent: null,
      accountEquityAtEntry: null
    })
    expect(eurusd.notionalUsd).toBe(109_000)

    const cme6j = resolveOpenTradeNotionalUsd({
      id: "t-6j",
      symbol: "6J1!",
      direction: "long",
      entryPrice: 0.0065,
      positionSize: 1,
      contractMultiplier: 12_500_000,
      notionalValue: null,
      riskAmount: null,
      riskPercent: null,
      accountEquityAtEntry: null
    })
    expect(cme6j.notionalUsd).toBe(81_250)

    const eurjpy = resolveOpenTradeNotionalUsd(
      {
        id: "t-ej",
        symbol: "EURJPY",
        direction: "long",
        entryPrice: 165,
        positionSize: 1,
        contractMultiplier: 100_000,
        notionalValue: null,
        riskAmount: null,
        riskPercent: null,
        accountEquityAtEntry: null
      },
      { USDJPY: 155 }
    )
    expect(eurjpy.notionalUsd).toBeCloseTo(106_451.61, 1)

    expect(computeAutoNotionalValue(155, 1, 100_000, "USDJPY")).toBe(100_000)
    expect(computeAutoNotionalValue(155, 50_000, null, "USDJPY")).toBe(50_000)
    expect(computeAutoNotionalValue(1.09, 1, 100_000, "EURUSD")).toBe(109_000)

    const decoded = Schema.decodeUnknownSync(CreateTradeSchema)({
      assetClass: "forex",
      symbol: "USDJPY",
      direction: "long",
      entryPrice: 155,
      positionSize: 1,
      sizeUnit: "lots",
      metadata: { market: "futures" }
    })
    const resolved = resolveTradeExecutionFields(decoded, new Date("2026-12-08T00:00:00Z"))
    expect(resolved.contractMultiplier).toBe(100_000)
    expect(resolved.notionalValue).toBe(100_000)
  })

  test("aligns watchQuantCro conflict threshold to +-20 neutral band", async () => {
    const layer = makeMockDb((label) => {
      if (label === "loadDecisionSheetSnapshots") {
        return [
          {
            key: "quant:daily_action_sheet",
            asOfUtc: "2026-12-08T00:00:00Z",
            payloadJson: {
              items: [
                { symbol: "ES1", score20d: -18 },
                { symbol: "NQ1", score20d: -22 }
              ]
            }
          }
        ]
      }
      if (label === "loadOpenTradesForDecisionSheet") {
        return [
          {
            id: "tr-es",
            symbol: "ES1",
            direction: "long",
            entryPrice: 6000,
            positionSize: 1,
            contractMultiplier: 50,
            notionalValue: 300_000,
            riskAmount: 1000,
            riskPercent: 1,
            accountEquityAtEntry: 100_000
          },
          {
            id: "tr-nq",
            symbol: "NQ1",
            direction: "long",
            entryPrice: 20_000,
            positionSize: 1,
            contractMultiplier: 20,
            notionalValue: 400_000,
            riskAmount: 1000,
            riskPercent: 1,
            accountEquityAtEntry: 100_000
          }
        ]
      }
      return []
    })

    const sheet = await Effect.runPromise(
      getWatchDecisionSheet("u1").pipe(Effect.provideService(DbService, layer))
    )
    const es = sheet.items.find((i) => i.symbol === "ES1")
    const nq = sheet.items.find((i) => i.symbol === "NQ1")
    expect(es?.crmConflict.conflictStatus).toBe("ALIGNED")
    expect(nq?.crmConflict.conflictStatus).toBe("CONFLICT_HEADWIND")
  })
})

describe("I-108 P0: Revived Book-Aware Alerts, Evaluator, Series Clamp & Rate Limiters", () => {
  test("detectBookAwareAlerts reads live Python paths: metals_regime_context, geo_energy_gold_bis1380, daily_action_sheet deltaArZ, and scheduledUtc eventVar", () => {
    const nowMs = Date.parse("2026-12-08T10:00:00Z")
    const openTrades = [
      { id: "tr-xau-short", userId: "u1", symbol: "XAUUSD", direction: "short" as const, notionalValue: 100_000, riskAmount: 1000 },
      { id: "tr-xau-long", userId: "u1", symbol: "GC1!", direction: "long" as const, notionalValue: 100_000, riskAmount: 1000 }
    ]

    const nextSnapshots = {
      "assets:impact": {
        assets: [
          {
            symbol: "XAUUSD",
            score: 10,
            verdict: "MIXED",
            metals_regime_context: { defensive_long_overlay_active: true },
            fast_daily_bias: {
              drivers: [
                { id: "geo_energy_gold_bis1380", value: "Vetoed (Dash for Cash)", impact: 0 }
              ]
            }
          }
        ]
      },
      "quant:daily_action_sheet": {
        regimeContext: {
          systemicRisk: { deltaArZ: 1.38 }
        }
      },
      "quant:event_intelligence": {
        impliedEventMoves: {
          asOf: "2026-12-08",
          assets: {
            XAUUSD: { sigmaJ: 0.0145, expectedAbsMovePct: 1.16 }
          }
        },
        upcomingNowcasts: [
          {
            id: "us_cpi_dec",
            title: "US CPI",
            eventType: "CPI",
            scheduledUtc: "2026-12-08T13:30:00Z"
          }
        ]
      }
    }

    expect(extractSystemicDeltaArZ(nextSnapshots)).toBe(1.38)
    const alerts = detectBookAwareAlerts({ openTrades, nextSnapshots, nowMs, cooldownHours: 12 })

    const shortVeto = alerts.find((a) => a.tradeId === "tr-xau-short" && a.eventType === "BOOK_HARD_VETO")
    expect(shortVeto).toBeDefined()
    expect(shortVeto!.detail).toContain("RQ-02")

    const longVeto = alerts.find((a) => a.tradeId === "tr-xau-long" && a.eventType === "BOOK_HARD_VETO")
    expect(longVeto).toBeDefined()
    expect(longVeto!.detail).toContain("BIS-1380")

    const sysAlerts = alerts.filter((a) => a.eventType === "BOOK_SYSTEMIC_RISK")
    expect(sysAlerts).toHaveLength(2)

    const evAlerts = alerts.filter((a) => a.eventType === "BOOK_EVENT_RISK_12H")
    expect(evAlerts).toHaveLength(2)
    expect(evAlerts[0]!.title).toContain("US CPI")
    expect(evAlerts[0]!.detail).toContain("1.45%")

    const ingestSrc = readFileSync(resolve(import.meta.dir, "watchIngest.ts"), "utf8")
    expect(ingestSrc).toContain('"quant:daily_action_sheet"')
    expect(ingestSrc).toContain("broadcastChannel: resolveConfiguredBroadcastChannel()")
    expect(resolveConfiguredBroadcastChannel({ WATCH_TELEGRAM_BOT_TOKEN: "tok", WATCH_TELEGRAM_CHAT_ID: "123" })).toBe("telegram")
  })

  test("watchAlertsEvaluator supports gt/lt/z_gt/z_lt/pct_change_gt and respects rule.symbol on RISK_GATE_FLIP", () => {
    const events = detectIngestAlertEvents({
      previousSnapshots: {
        regime: { regime: { state: "NEUTRAL", value: 0.2 }, risk_gates: { ebp_tail_risk_guard: false } },
        "assets:impact": {
          assets: [
            { symbol: "BTCUSD", score: 10, verdict: "MIXED", crypto_risk_context: { veto_active: false } },
            { symbol: "ETHUSD", score: 40, verdict: "TAILWIND", crypto_risk_context: { veto_active: false } },
            { symbol: "XAUUSD", score: 20, verdict: "TAILWIND" }
          ]
        }
      },
      nextSnapshots: {
        regime: { regime: { state: "NEUTRAL", value: 1.6 }, risk_gates: { ebp_tail_risk_guard: false } },
        "assets:impact": {
          assets: [
            { symbol: "BTCUSD", score: 35, verdict: "TAILWIND", crypto_risk_context: { veto_active: true } },
            { symbol: "ETHUSD", score: 15, verdict: "MIXED", crypto_risk_context: { veto_active: false } },
            { symbol: "XAUUSD", score: 30, verdict: "TAILWIND" }
          ]
        }
      },
      activeRules: [
        { id: "r-gt", userId: "u1", name: "BTC gt 30", ruleType: "ASSET_SCORE_CROSS", symbol: "BTCUSD", direction: "gt", threshold: 30, channel: "in_app", enabled: true },
        { id: "r-lt", userId: "u1", name: "ETH lt 20", ruleType: "ASSET_SCORE_CROSS", symbol: "ETHUSD", direction: "lt", threshold: 20, channel: "in_app", enabled: true },
        { id: "r-zgt", userId: "u1", name: "Regime z_gt 1.5", ruleType: "CUSTOM_THRESHOLD", symbol: null, direction: "z_gt", threshold: 1.5, channel: "in_app", enabled: true },
        { id: "r-pct", userId: "u1", name: "XAU pct > 40%", ruleType: "ASSET_SCORE_CROSS", symbol: "XAUUSD", direction: "pct_change_gt", threshold: 40, channel: "in_app", enabled: true },
        { id: "r-gate-btc", userId: "u1", name: "BTC Gate", ruleType: "RISK_GATE_FLIP", symbol: "BTCUSD", direction: "change", threshold: null, channel: "in_app", enabled: true },
        { id: "r-gate-eth", userId: "u1", name: "ETH Gate", ruleType: "RISK_GATE_FLIP", symbol: "ETHUSD", direction: "change", threshold: null, channel: "in_app", enabled: true }
      ]
    })

    const titles = events.filter((e) => e.userId === "u1").map((e) => e.title)
    expect(titles.some((t) => t.includes("BTC gt 30"))).toBe(true)
    expect(titles.some((t) => t.includes("ETH lt 20"))).toBe(true)
    expect(titles.some((t) => t.includes("Regime z_gt 1.5"))).toBe(true)
    expect(titles.some((t) => t.includes("XAU pct > 40%"))).toBe(true)
    expect(titles.some((t) => t.includes("BTC Gate"))).toBe(true)
    expect(titles.some((t) => t.includes("ETH Gate"))).toBe(false)
  })

  test("watchAlertsSeriesEvaluator clamps z-window to [10, 1000] matching validation and prints clamped window", () => {
    expect(clampSeriesZWindow(5)).toBe(10)
    expect(clampSeriesZWindow(10)).toBe(10)
    expect(clampSeriesZWindow(800)).toBe(800)
    expect(clampSeriesZWindow(2500)).toBe(1000)

    const shortPts = makeHistory([10, 11, 10, 11, 10, 11, 10, 11, 10, 25])
    const z10 = computeCausalZScoreAt(shortPts, 9, 10)
    expect(z10).not.toBeNull()
    expect(z10!).toBeGreaterThan(2.0)

    const alerts = evaluateSeriesThresholdRules({
      rules: [
        {
          id: "r-win-clamp",
          userId: "u1",
          name: "Short Win Spike",
          ruleType: "SERIES_THRESHOLD",
          symbol: "YAHOO:MOVE",
          direction: "z_gt",
          threshold: 2.0,
          channel: "in_app",
          enabled: true,
          configJson: { window: 5 }
        }
      ],
      historyBySeries: new Map([["YAHOO:MOVE", shortPts]])
    })
    expect(alerts).toHaveLength(1)
    expect(alerts[0]!.detail).toContain("Causal 10-obs Z-score")
  })

  test("separates read-only alert polling rate-limit bucket and supports cfdOffsets in PUT /api/watch/preferences", () => {
    expect(isWatchAlertsReadOnlyPath("/api/watch/alerts/history", "GET")).toBe(true)
    expect(isWatchAlertsReadOnlyPath("/api/watch/alerts/status", "GET")).toBe(true)
    expect(isWatchAlertsReadOnlyPath("/api/watch/alerts/history", "POST")).toBe(false)
    expect(isWatchAlertsReadOnlyPath("/api/watch/alerts/rules", "GET")).toBe(false)
    expect(isWatchAlertsReadOnlyPath("/api/watch/alerts/rules", "POST")).toBe(false)
    expect(isWatchAlertsReadOnlyPath("/api/watch/alerts/test", "POST")).toBe(false)

    const watchRouteSrc = readFileSync(resolve(import.meta.dir, "../routes/watch.ts"), "utf8")
    expect(watchRouteSrc).toContain("cfdOffsets:")
  })

  test("hygiene: all I-108 modified & created API/DB files have zero comments and <= 650 LOC", () => {
    const repoRoot = resolve(import.meta.dir, "../../../..")
    const files = [
      "packages/db/src/watchSchema.ts",
      "packages/db/src/watchBootstrap.ts",
      "apps/api/src/services/watchReadFlow.ts",
      "apps/api/src/services/watchReadMacro.ts",
      "apps/api/src/services/watchReadMacroSeries.ts",
      "apps/api/src/services/watchQuantCro.ts",
      "apps/api/src/routes/journalSizing.ts",
      "apps/api/src/services/watchAlertsBookAware.ts",
      "apps/api/src/services/watchIngest.ts",
      "apps/api/src/services/watchAlertsEvaluator.ts",
      "apps/api/src/services/watchAlertsSeriesEvaluator.ts",
      "apps/api/src/routes/watch.ts",
      "apps/api/src/index.ts",
      "apps/api/src/services/watchI108ApiAlerts.test.ts"
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const rel of files) {
      const content = readFileSync(resolve(repoRoot, rel), "utf8")
      const lines = content.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
