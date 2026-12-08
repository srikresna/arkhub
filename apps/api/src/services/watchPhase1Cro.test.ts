import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect } from "effect"
import { DbService } from "@phark/db"
import {
  buildBookAwareDedupKey,
  detectBookAwareAlerts,
  evaluateAndLogBookAwareAlerts,
  extractSystemicDeltaArZ
} from "./watchAlertsBookAware"
import {
  getWatchDecisionSheet,
  getWatchFairValue,
  getWatchGexCta,
  getWatchMacroExpansion,
  postWatchCroPortfolioRisk
} from "./watchQuantCro"
import { MACRO_BUNDLE_SERIES } from "./watchReadMacroSeries"
import { loadUserJournalAnalytics } from "../routes/journalHelpers"

function mockDbLayer(handler: (label: string, queryObj?: unknown) => unknown) {
  return DbService.of({
    db: {
      execute: (q: unknown) => q
    } as never,
    query: (fn, label) =>
      Effect.try(() => {
        let captured: unknown = undefined
        try {
          captured = fn({
            execute: (q: unknown) => q,
            select: () => ({
              from: () => ({
                where: () => ({
                  orderBy: () => ({ limit: () => [] }),
                  limit: () => []
                }),
                innerJoin: () => ({
                  where: () => []
                })
              })
            }),
            insert: () => ({
              values: () => ({
                onConflictDoNothing: () => ({
                  returning: () => [{ id: "claimed-1" }]
                })
              })
            }),
            update: () => ({
              set: () => ({
                where: () => []
              })
            })
          } as never)
        } catch {
          captured = undefined
        }
        return handler(label ?? "", captured)
      }) as never
  })
}

function makeSqlPriceRows(
  symbols: readonly string[],
  count: number,
  startIso = "2025-01-01"
): { readonly series_id: string; readonly ts: string; readonly value: number }[] {
  const dates: string[] = []
  let cursor = Date.parse(`${startIso}T00:00:00Z`)
  while (dates.length < count) {
    const dt = new Date(cursor)
    const dow = dt.getUTCDay()
    if (dow !== 0 && dow !== 6) {
      dates.push(dt.toISOString().slice(0, 10))
    }
    cursor += 86_400_000
  }
  const rows: { readonly series_id: string; readonly ts: string; readonly value: number }[] = []
  symbols.forEach((sid, sIdx) => {
    let val = sid.includes("DGS10") ? 4.2 : 100 * (sIdx + 1)
    for (let i = 0; i < dates.length; i += 1) {
      if (i > 0) {
        if (sid.includes("DGS10")) {
          val = 4.2 + 0.1 * Math.sin(i * 0.15)
        } else {
          const factor = sid === "PRICE:ES1" || sid === "PRICE:NQ1" ? Math.sin(i * 0.21) : Math.cos(i * (0.29 + sIdx * 0.07))
          val *= Math.exp(0.01 * factor)
        }
      }
      rows.push({ series_id: sid, ts: dates[i]!, value: val })
    }
  })
  return rows
}

describe("Phase 1 API: CRO Endpoints & Macro Expansion", () => {
  test("getWatchDecisionSheet enriches daily action sheet with live CRM open conflicts including inverse 6J1!", async () => {
    const layer = mockDbLayer((label) => {
      if (label === "loadDecisionSheetSnapshots") {
        return [
          {
            key: "quant:daily_action_sheet",
            asOfUtc: "2026-12-06T08:00:00Z",
            payloadJson: {
              asOf: "2026-12-06",
              items: [
                {
                  symbol: "ES1",
                  bucket: "TOP_LONGS",
                  direction: "LONG",
                  score20d: 52,
                  maxRiskScalar: 1.0
                },
                {
                  symbol: "USDJPY",
                  bucket: "TOP_LONGS",
                  direction: "LONG",
                  score20d: 44,
                  maxRiskScalar: 0.75
                },
                {
                  symbol: "BTCUSD",
                  bucket: "FLAT_VETOED",
                  direction: "FLAT",
                  score20d: 30,
                  vetoActive: true,
                  maxRiskScalar: 0
                }
              ]
            }
          }
        ]
      }
      if (label === "loadOpenTradesForDecisionSheet") {
        return [
          {
            id: "tr-es",
            symbol: "ES1!",
            direction: "long",
            entryPrice: 6000,
            positionSize: 1,
            contractMultiplier: 50,
            notionalValue: 300_000,
            riskAmount: 1500,
            riskPercent: 1.5,
            accountEquityAtEntry: 100_000
          },
          {
            id: "tr-6j",
            symbol: "6J1!",
            direction: "long",
            entryPrice: 0.0065,
            positionSize: 1,
            contractMultiplier: 12_500_000,
            notionalValue: 81_250,
            riskAmount: 900,
            riskPercent: 0.9,
            accountEquityAtEntry: 100_000
          },
          {
            id: "tr-btc",
            symbol: "BTCUSDT.P",
            direction: "long",
            entryPrice: 90_000,
            positionSize: 0.5,
            contractMultiplier: 1,
            notionalValue: 45_000,
            riskAmount: 1000,
            riskPercent: 1.0,
            accountEquityAtEntry: 100_000
          }
        ]
      }
      return []
    })

    const res = await Effect.runPromise(
      getWatchDecisionSheet("u1").pipe(Effect.provideService(DbService, layer))
    )
    expect(res.available).toBe(true)
    expect(res.openBookSummary.totalOpenTrades).toBe(3)
    expect(res.openBookSummary.alignedCount).toBe(1)
    expect(res.openBookSummary.conflictCount).toBe(2)
    expect(res.openBookSummary.vetoConflictCount).toBe(1)

    const usdjpy = res.items.find((i) => i.symbol === "USDJPY")
    expect(usdjpy?.crmConflict.openDirection).toBe("SHORT")
    expect(usdjpy?.crmConflict.conflictStatus).toBe("CONFLICT_HEADWIND")

    const btc = res.items.find((i) => i.symbol === "BTCUSD")
    expect(btc?.crmConflict.conflictStatus).toBe("CONFLICT_VETO")
  })

  test("getWatchGexCta, getWatchFairValue, and getWatchMacroExpansion read Phase 1-3 snapshots cleanly", async () => {
    const layer = mockDbLayer((label) => {
      if (label === "loadGexCtaSnapshot") {
        return [
          {
            key: "quant:gex_cta_execution",
            asOfUtc: "2026-12-06T08:00:00Z",
            payloadJson: {
              gex: { ES1: { zeroGammaFlip: 5980, regime: "POS_GAMMA" } },
              cta: { ES1: { composite: 1.15 } },
              rvMatrix: [{ pair: "XAU/XAG", z252: 1.8 }]
            }
          }
        ]
      }
      if (label === "loadFairValueSnapshot") {
        return [
          {
            key: "quant:macro_fair_value",
            asOfUtc: "2026-12-06T08:00:00Z",
            payloadJson: {
              models: { XAUUSD: { fairValueZ: 1.4, regimeDecoupled: true } },
              irp10y: 0.35,
              tipsLiq10yBp: 14.2
            }
          }
        ]
      }
      if (label === "loadMacroExpansionSnapshot") {
        return [
          {
            key: "macro:deep_bundles",
            asOfUtc: "2026-12-06T08:00:00Z",
            payloadJson: {
              i101_paid_macro: { forwardErp: { spxForwardPe: 21.4 } },
              i101_free_cb_global: { g7CbMatrix: [{ bank: "FED", currentRate: 4.5 }] }
            }
          }
        ]
      }
      return []
    })

    const gexCta = await Effect.runPromise(
      getWatchGexCta().pipe(Effect.provideService(DbService, layer))
    )
    expect(gexCta.available).toBe(true)
    expect(gexCta.gex).not.toBeNull()
    expect(gexCta.rvMatrix).not.toBeNull()

    const fv = await Effect.runPromise(
      getWatchFairValue().pipe(Effect.provideService(DbService, layer))
    )
    expect(fv.available).toBe(true)
    expect(fv.irp10y).toBe(0.35)
    expect(fv.tipsLiq10yBp).toBe(14.2)

    const exp = await Effect.runPromise(
      getWatchMacroExpansion().pipe(Effect.provideService(DbService, layer))
    )
    expect(exp.available).toBe(true)
    expect(exp.i101PaidMacro).not.toBeNull()
    expect(exp.i101FreeCbGlobal).not.toBeNull()
  })

  test("postWatchCroPortfolioRisk loads user open trades, 252D prices, event intel, and simulates candidateTrade", async () => {
    const sqlRows = makeSqlPriceRows(
      ["PRICE:ES1", "PRICE:NQ1", "PRICE:XAUUSD", "PRICE:CL1", "PRICE:DXY", "FRED:DGS10"],
      180
    )
    const layer = mockDbLayer((label) => {
      if (label === "loadOpenTradesForCroRisk") {
        return [
          {
            id: "t1",
            symbol: "ES1",
            direction: "long",
            entryPrice: 6000,
            positionSize: 2,
            contractMultiplier: 50,
            notionalValue: 180_000,
            riskAmount: 1_500,
            riskPercent: 1.5,
            accountEquityAtEntry: 120_000
          }
        ]
      }
      if (label === "loadLatestUserEquityForCroRisk") {
        return [{ accountEquityAtEntry: 120_000 }]
      }
      if (label === "loadEventIntelForCroRisk") {
        return [
          {
            key: "quant:event_intelligence",
            asOfUtc: "2026-12-06T08:00:00Z",
            payloadJson: {
              upcomingNowcasts: [
                {
                  id: "nfp_dec",
                  title: "US NFP",
                  eventType: "NFP",
                  hoursUntil: 18,
                  sigmaJByAssetPct: { ES1: 1.25, XAUUSD: 1.05 }
                }
              ]
            }
          }
        ]
      }
      if (label === "loadQuantSeriesMap") {
        return sqlRows
      }
      return []
    })

    const res = await Effect.runPromise(
      postWatchCroPortfolioRisk("u1", {
        candidateTrade: {
          symbol: "XAUUSD",
          direction: "LONG",
          notionalUsd: 60_000,
          riskUsd: 1_000
        }
      }).pipe(Effect.provideService(DbService, layer))
    )

    expect(res.equitySource).toBe("journal_latest")
    expect(res.accountEquityUsd).toBe(120_000)
    expect(res.grossLeverageRatio).toBeCloseTo(1.5, 3)
    expect(res.eventVar.eventCount).toBe(1)
    expect(res.preTradeSimulation).not.toBeNull()
    expect(res.preTradeSimulation!.candidate.canonicalSymbol).toBe("XAUUSD")
  })
})

describe("Phase 1 API: Book-Aware Portfolio Risk Alerts, Journal Attribution & I-101 Series", () => {
  test("detectBookAwareAlerts handles inverse 6J1!, RQ-03/BIS-1380/RQ-02 vetos, systemic ΔAR Z > 1, <12h event risk, and per-trade cooldown dedup", () => {
    const nowMs = Date.parse("2026-12-06T12:00:00Z")
    const openTrades = [
      { id: "tr-jpy", userId: "u1", symbol: "6J1!", direction: "long" as const, notionalValue: 80_000, riskAmount: 800 },
      { id: "tr-btc", userId: "u1", symbol: "BTCUSDT.P", direction: "long" as const, notionalValue: 40_000, riskAmount: 1000 },
      { id: "tr-xau", userId: "u1", symbol: "GC1!", direction: "long" as const, notionalValue: 100_000, riskAmount: 1000 }
    ]

    const nextSnapshots = {
      "assets:impact": {
        assets: [
          { symbol: "USDJPY", score: 45, verdict: "TAILWIND" },
          {
            symbol: "BTCUSD",
            score: 25,
            verdict: "TAILWIND",
            crypto_risk_context: { veto_active: true }
          },
          {
            symbol: "XAUUSD",
            score: 30,
            verdict: "TAILWIND",
            bis_1380_veto: true
          }
        ]
      },
      "quant:systemic_risk": {
        absorptionRatio: { deltaArZ: 1.45 }
      },
      "quant:event_intelligence": {
        upcomingNowcasts: [
          {
            id: "cpi_12h",
            title: "US CPI",
            eventType: "CPI",
            hoursUntil: 6,
            sigmaJByAssetPct: { USDJPY: 1.1, XAUUSD: 1.4, BTCUSD: 2.1 }
          },
          {
            id: "fomc_30h",
            title: "FOMC Rate Decision",
            eventType: "FOMC",
            hoursUntil: 30,
            sigmaJByAssetPct: { USDJPY: 1.5, XAUUSD: 1.8 }
          }
        ]
      }
    }

    expect(extractSystemicDeltaArZ(nextSnapshots)).toBe(1.45)

    const alerts = detectBookAwareAlerts({
      openTrades,
      previousSnapshots: {
        "assets:impact": {
          assets: [{ symbol: "USDJPY", score: -25, verdict: "HEADWIND" }]
        }
      },
      nextSnapshots,
      nowMs,
      cooldownHours: 12
    })

    const headwindJpy = alerts.find(
      (a) => a.tradeId === "tr-jpy" && a.eventType === "BOOK_HEADWIND_FLIP"
    )
    expect(headwindJpy).toBeDefined()
    expect(headwindJpy!.canonicalSymbol).toBe("USDJPY")
    expect(headwindJpy!.effectiveDirection).toBe("SHORT")

    const vetoBtc = alerts.find((a) => a.tradeId === "tr-btc" && a.eventType === "BOOK_HARD_VETO")
    expect(vetoBtc).toBeDefined()
    expect(vetoBtc!.detail).toContain("RQ-03")

    const vetoXau = alerts.find((a) => a.tradeId === "tr-xau" && a.eventType === "BOOK_HARD_VETO")
    expect(vetoXau).toBeDefined()
    expect(vetoXau!.detail).toContain("BIS-1380")

    const sysAlerts = alerts.filter((a) => a.eventType === "BOOK_SYSTEMIC_RISK")
    expect(sysAlerts).toHaveLength(3)

    const evAlerts = alerts.filter((a) => a.eventType === "BOOK_EVENT_RISK_12H")
    expect(evAlerts).toHaveLength(3)
    expect(evAlerts.every((a) => a.title.includes("US CPI"))).toBe(true)

    const deduped = detectBookAwareAlerts({
      openTrades,
      nextSnapshots,
      recentHistory: alerts.map((a) => ({
        userId: a.userId,
        dedupKey: a.dedupKey,
        createdAt: new Date(nowMs - 60_000)
      })),
      nowMs,
      cooldownHours: 12
    })
    expect(deduped).toHaveLength(0)
    expect(buildBookAwareDedupKey("u1", "tr-jpy", "BOOK_HEADWIND_FLIP", "1")).toBe(
      "book_risk:u1:tr-jpy:BOOK_HEADWIND_FLIP:1"
    )
  })

  test("evaluateAndLogBookAwareAlerts persists claimed alerts via DbService", async () => {
    const insertedLabels: string[] = []
    const layer = mockDbLayer((label) => {
      insertedLabels.push(label)
      if (label === "loadAllOpenTradesForBookAlerts") {
        return [
          {
            id: "tr-btc",
            userId: "u1",
            symbol: "BTCUSD",
            direction: "long",
            notionalValue: 50_000,
            riskAmount: 1_000
          }
        ]
      }
      if (label === "loadRecentBookAlertHistory") return []
      if (label === "claimBookAwareAlertHistory") return [{ id: "alert-1" }]
      return []
    })

    const count = await Effect.runPromise(
      evaluateAndLogBookAwareAlerts({
        nextSnapshots: {
          "assets:impact": {
            assets: [
              {
                symbol: "BTCUSD",
                score: -35,
                verdict: "HEADWIND",
                crypto_risk_context: { veto_active: true }
              }
            ]
          }
        }
      }).pipe(Effect.provideService(DbService, layer))
    )

    expect(count).toBe(2)
    expect(insertedLabels).toContain("claimBookAwareAlertHistory")
  })

  test("loadUserJournalAnalytics passes watchSnapshot JSONB into watchAttribution and MACRO_BUNDLE_SERIES includes I-101 series", async () => {
    const layer = mockDbLayer((label) => {
      if (label === "analyticsJournals") {
        return [
          {
            id: "j1",
            assetClass: "indices",
            symbol: "ES1",
            direction: "long",
            entryPrice: 6000,
            stopLoss: 5950,
            exitPrice: 6100,
            riskAmount: 1000,
            netPnl: 2000,
            rMultiple: 2.0,
            openedAt: new Date("2026-12-01T10:00:00Z"),
            closedAt: new Date("2026-12-02T15:00:00Z"),
            setupTags: ["trend"],
            planAdherence: "aligned",
            dailyPlanId: "p1",
            watchSnapshot: {
              score20d: 45,
              score1_5d: 30,
              quadrant: "Disinflationary Growth",
              alignmentStatus: "ALIGNED",
              vetoActive: false
            }
          }
        ]
      }
      return []
    })

    const analytics = await Effect.runPromise(
      loadUserJournalAnalytics("u1").pipe(Effect.provideService(DbService, layer))
    )
    expect(analytics.watchAttribution.taggedTrades).toBe(1)
    expect(analytics.watchAttribution.byAlignmentTier.find((r) => r.key === "ALIGNED")?.totalR).toBe(2)

    const expectedSeries = [
      "EODHD:SOV_CDS_US",
      "EODHD:GBOND_DE2Y",
      "CFETS:USDCNY_FIX",
      "DIY:CN_CREDIT_IMPULSE_GDP_PCT",
      "DIY:OECD_CLI_DIFFUSION_PCT",
      "ICI:FLOW_TOTAL_M",
      "ZILLOW:US_ZORI_YOY_PCT",
      "ECB:EWT_INWS_YOY",
      "RBA:FIRMMCRTD",
      "RBA:FIRMMCRID",
      "BOC:CORRA",
      "SNB:SARON_ON",
      "ESI:US_MINUS_EU",
      "ESI:ID",
      "ESI:US_MINUS_NZ",
      "KCFED:MFG_COMPOSITE",
      "KCFED:MFG_PRICES_PAID",
      "RICHMOND:MFG_PRICES_PAID_NSA",
      "GLOBAL:POLICY_BIS_ID",
      "GLOBAL:POLICY_BIS_BR",
      "BOC:BOS_INDICATOR",
      "BOC:BALANCE_SHEET_TOTAL",
      "RBA:ES_BALANCES",
      "RBA:TWI",
      "RBNZ:FX_RESERVES_NZD",
      "SNB:FX_RESERVES_CHF"
    ]
    for (const sid of expectedSeries) {
      expect(MACRO_BUNDLE_SERIES).toContain(sid)
    }
  })

  test("hygiene: all new and edited Phase 1 API source files have zero comments and <= 650 LOC", () => {
    const apiRoot = resolve(import.meta.dir, "..")
    const files = [
      "services/watchQuantCro.ts",
      "services/watchAlertsBookAware.ts",
      "services/watchAlerts.ts",
      "services/watchIngest.ts",
      "services/watchRead.ts",
      "services/watchReadMacroSeries.ts",
      "routes/watchCroRoutes.ts",
      "routes/watch.ts",
      "routes/journal.ts",
      "routes/journalHelpers.ts"
    ]
    const commentRe = /(^|[^:\\])\/\/|\/\*/
    for (const file of files) {
      const content = readFileSync(resolve(apiRoot, file), "utf8")
      const lines = content.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
  })
})
