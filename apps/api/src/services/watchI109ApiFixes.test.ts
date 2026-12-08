import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect } from "effect"
import { DbService } from "@phark/db"
import { evaluateAndLogBookAwareAlerts } from "./watchAlertsBookAware"
import { evaluateAndLogIngestAlerts } from "./watchAlertsEvaluator"
import { extractRepoSpread, isBasisSqueezeActive } from "./watchAlertsInstitutionalExtractors"
import { decodeIngestPayload } from "./watchIngest"
import {
  buildOpenBookByAsset,
  postWatchCroPortfolioRisk,
  resolveCrmConflictForRow,
  resolveOpenTradeNotionalUsd,
  toUsdAmount
} from "./watchQuantCro"
import { COMPUTE_BASE_SERIES_IDS } from "./watchCompute"
import { getQuantV1Series } from "./watchQuantV1"
import { computeAutoNotionalValue, resolveDefaultContractMultiplier } from "../routes/journalSizing"

function mockDbLayer(handler: (label: string) => unknown) {
  return {
    db: {} as DbService["Type"]["db"],
    query: <A>(_fn: unknown, label = "unknown") => Effect.sync(() => handler(label) as A)
  } satisfies DbService["Type"]
}

describe("I-109 API P0 & P1 Fixes: Book Alert Privacy, IDR/USD CRO, Live FX Spot, Direction-Aware Veto & Series Parity", () => {
  test("P0 #1: evaluateAndLogBookAwareAlerts restricts global broadcastChannel to admin users and keeps non-admin trades in_app", async () => {
    const fetchCalls: string[] = []
    const mockFetch = (async (url: string | URL) => {
      fetchCalls.push(String(url))
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }) as unknown as typeof fetch

    const layer = mockDbLayer((label) => {
      if (label === "loadAllOpenTradesForBookAlerts") {
        return [
          { id: "tr-member", userId: "member-1", symbol: "BTCUSD", direction: "long", notionalValue: 10_000, riskAmount: 200 },
          { id: "tr-admin", userId: "admin-1", symbol: "BTCUSD", direction: "long", notionalValue: 50_000, riskAmount: 1_000 }
        ]
      }
      if (label === "loadRecentBookAlertHistory") return []
      if (label === "loadAdminUserIdsForBookAlerts") return [{ userId: "admin-1" }]
      if (label === "claimBookAwareAlertHistory") return [{ id: "claimed-row" }]
      return []
    })

    const count = await Effect.runPromise(
      evaluateAndLogBookAwareAlerts(
        {
          nextSnapshots: {
            "assets:impact": {
              assets: [{ symbol: "BTCUSD", score: 10, verdict: "MIXED", crypto_risk_context: { veto_active: true } }]
            }
          },
          broadcastChannel: "telegram"
        },
        {
          fetchImpl: mockFetch,
          env: { TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "12345" }
        }
      ).pipe(Effect.provideService(DbService, layer))
    )

    expect(count).toBe(2)
    expect(fetchCalls.length).toBe(1)
  })

  test("P0 #2 & P1 #5: watchQuantCro converts IDR to USD and uses live quote-to-USD FX spot rates before sizing", async () => {
    const spotMap = { USDIDR: 16_000, USDJPY: 150, GBPUSD: 1.3 }
    expect(toUsdAmount(160_000_000, "IDR", spotMap)).toBe(10_000)

    const idrTrade = resolveOpenTradeNotionalUsd(
      {
        id: "t-idr",
        symbol: "ES1",
        direction: "long",
        currency: "IDR",
        entryPrice: 6_000,
        positionSize: 1,
        contractMultiplier: 50,
        notionalValue: 80_000_000,
        riskAmount: 1_600_000,
        riskPercent: 1,
        accountEquityAtEntry: 160_000_000
      },
      spotMap
    )
    expect(idrTrade.notionalUsd).toBe(5_000)

    const crossTrade = resolveOpenTradeNotionalUsd(
      {
        id: "t-eurjpy",
        symbol: "EURJPY",
        direction: "long",
        currency: "USD",
        entryPrice: 165,
        positionSize: 1,
        contractMultiplier: 100_000,
        notionalValue: null,
        riskAmount: 1_000,
        riskPercent: 1,
        accountEquityAtEntry: 100_000
      },
      spotMap
    )
    expect(crossTrade.notionalUsd).toBeCloseTo(110_000, 1)

    const book = buildOpenBookByAsset(
      [
        {
          id: "t-idr",
          symbol: "ES1",
          direction: "long",
          currency: "IDR",
          entryPrice: 6_000,
          positionSize: 1,
          contractMultiplier: 50,
          notionalValue: 80_000_000,
          riskAmount: 1_600_000,
          riskPercent: 1,
          accountEquityAtEntry: 160_000_000
        }
      ],
      spotMap
    )
    expect(book.get("ES1")!.absNotionalUsd).toBe(5_000)
    expect(book.get("ES1")!.riskUsd).toBe(100)

    expect(resolveDefaultContractMultiplier("MES1!", "contracts")).toBe(5)
    expect(computeAutoNotionalValue(165, 1, 100_000, "EURJPY", null, { USDJPY: 150 })).toBeCloseTo(110_000, 1)

    const queryOrder: string[] = []
    const layer = mockDbLayer((label) => {
      queryOrder.push(label)
      if (label === "loadOpenTradesForCroRisk") {
        return [
          {
            id: "t-idr-cro",
            symbol: "ES1",
            direction: "long",
            currency: "IDR",
            entryPrice: 6_000,
            positionSize: 1,
            contractMultiplier: 50,
            notionalValue: 160_000_000,
            riskAmount: 1_600_000,
            riskPercent: 1,
            accountEquityAtEntry: 160_000_000
          }
        ]
      }
      if (label === "loadLatestUserEquityForCroRisk") {
        return [{ accountEquityAtEntry: 160_000_000, currency: "IDR" }]
      }
      if (label === "loadQuantSeriesMap") {
        return [{ series_id: "PRICE:USDIDR", ts: "2026-12-07", value: 16_000 }]
      }
      return []
    })
    const cro = await Effect.runPromise(
      postWatchCroPortfolioRisk("u-idr", {}).pipe(Effect.provideService(DbService, layer))
    )
    expect(cro.accountEquityUsd).toBe(10_000)
    expect(cro.grossNotionalUsd).toBe(10_000)
    expect(queryOrder).toContain("loadQuantSeriesMap")
  })

  test("P1 #9: resolveCrmConflictForRow is direction-aware for LONG-only vetoes", () => {
    const shortOpen = {
      symbol: "ES1",
      signedNotionalUsd: -100_000,
      absNotionalUsd: 100_000,
      riskUsd: 1_000,
      hasLong: false,
      hasShort: true,
      tradeIds: ["t1"]
    }
    const longOpen = {
      symbol: "ES1",
      signedNotionalUsd: 100_000,
      absNotionalUsd: 100_000,
      riskUsd: 1_000,
      hasLong: true,
      hasShort: false,
      tradeIds: ["t2"]
    }

    const shortUnderLongVeto = resolveCrmConflictForRow(
      shortOpen,
      "FLAT",
      -10,
      true,
      "HARD_VETO_EBP_TAIL_RISK",
      ["HARD_VETO_EBP_TAIL_RISK"]
    )
    expect(shortUnderLongVeto.conflictStatus).toBe("ALIGNED")

    const longUnderLongVeto = resolveCrmConflictForRow(
      longOpen,
      "FLAT",
      40,
      true,
      "HARD_VETO_EBP_TAIL_RISK",
      ["HARD_VETO_EBP_TAIL_RISK"]
    )
    expect(longUnderLongVeto.conflictStatus).toBe("CONFLICT_VETO")

    const shortUnderCryptoVeto = resolveCrmConflictForRow(
      shortOpen,
      "FLAT",
      -30,
      true,
      "HARD_VETO_RQ03_CRYPTO",
      ["HARD_VETO_RQ03_CRYPTO"]
    )
    expect(shortUnderCryptoVeto.conflictStatus).toBe("CONFLICT_VETO")
  })

  test("P1 #7, #8, #10 & P2 #11, #13: partitioned v1 series, G8 2Y compute series, ingest tombstones, idempotent alert claim, and institutional extractors", async () => {
    for (const sid of [
      "RBA:ACGB_2Y", "GLOBAL:YIELD_2Y_AU", "BOC:GOC_2Y", "GLOBAL:YIELD_2Y_CA",
      "SNB:CONFED_2Y", "GLOBAL:YIELD_2Y_CH", "RBNZ:NZGB_2Y", "GLOBAL:YIELD_2Y_NZ"
    ]) {
      expect(COMPUTE_BASE_SERIES_IDS).toContain(sid)
    }

    const rawIngest = new TextEncoder().encode(
      JSON.stringify({
        scope: "macro",
        publishedAtUtc: "2026-12-08T00:00:00Z",
        deletedHistoryKeys: [{ seriesId: "FRED:DGS2", ts: "2026-12-01" }],
        inactiveSeriesIds: ["OLD:DEAD_SERIES"]
      })
    )
    const decoded = await Effect.runPromise(decodeIngestPayload(rawIngest, null))
    expect(decoded.deletedHistoryKeys).toHaveLength(1)
    expect(decoded.inactiveSeriesIds).toEqual(["OLD:DEAD_SERIES"])

    const v1Layer = mockDbLayer((label) => {
      if (label === "quantV1SeriesMeta") return []
      if (label === "quantV1SeriesHistory") {
        return [
          { series_id: "A:ONE", ts: "2026-12-01", value: 1, source: "s", release_ts: null, rn: 1 },
          { series_id: "Z:LAST", ts: "2026-12-01", value: 2, source: "s", release_ts: null, rn: 1 }
        ]
      }
      return []
    })
    const v1Res = await Effect.runPromise(
      getQuantV1Series({ ids: ["A:ONE", "Z:LAST"], from: null, to: null, vintage: "realtime" }).pipe(
        Effect.provideService(DbService, v1Layer)
      )
    )
    expect(v1Res.series["A:ONE"]!.count).toBe(1)
    expect(v1Res.series["Z:LAST"]!.count).toBe(1)

    let externalSent = 0
    const mockFetch = (async () => {
      externalSent += 1
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }) as unknown as typeof fetch

    const dupLayer = mockDbLayer((label) => {
      if (label === "loadActiveWatchAlertRules") return []
      if (label === "claimIngestAlertHistory") return []
      return []
    })
    const dupCount = await Effect.runPromise(
      evaluateAndLogIngestAlerts(
        {
          previousSnapshots: { regime: { regime_label: "RISK_ON", dalio_quadrant: "DISINFLATION" } },
          nextSnapshots: { regime: { regime_label: "RISK_OFF", dalio_quadrant: "STAGFLATION", as_of: "2026-12-08" } }
        },
        { fetchImpl: mockFetch, env: { TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "123" } }
      ).pipe(Effect.provideService(DbService, dupLayer))
    )
    expect(dupCount).toBe(0)
    expect(externalSent).toBe(0)

    const bundle = {
      i095_vol_plumbing: {
        as_of: "2026-12-08",
        ofr_repo: [
          { series_id: "OFR:REPO_DVP_RATE", rate_or_val: 4.55, ts: "2026-12-08" },
          { series_id: "OFR:REPO_GCF_UST_RATE", rate_or_val: 4.52, ts: "2026-12-08" },
          { series_id: "OFR:REPO_TRI_UST_RATE", rate_or_val: 4.35, ts: "2026-12-08" },
          { series_id: "OFR:REPO_GCF_RATE", rate_or_val: 4.90, ts: "2026-12-08" },
          { series_id: "OFR:REPO_TRI_RATE", rate_or_val: 4.30, ts: "2026-12-08" }
        ]
      },
      money_market_plumbing: { sofr_rate: 4.35 },
      i096_cot_matrix_30: {
        as_of: "2026-12-08",
        groups: {
          rates: [{ instrument: "ZN", z_3y: -1.8 }, { instrument: "ZT", z_3y: -2.5 }]
        }
      }
    }
    const repo = extractRepoSpread(bundle)
    expect(repo.dvpSofrBp).toBe(20)
    expect(repo.gcfTriBp).toBe(17)
    const basis = isBasisSqueezeActive(bundle)
    expect(basis.active).toBe(true)
    expect(basis.crowdedCount).toBe(1)
  })

  test("hygiene: all I-109 API service & route files have zero comments and zero em-dashes", () => {
    const repoRoot = resolve(import.meta.dir, "../../../..")
    const files = [
      "apps/api/src/services/watchAlertsBookAware.ts",
      "apps/api/src/services/watchIngest.ts",
      "apps/api/src/services/watchAlertsEvaluator.ts",
      "apps/api/src/services/watchAlertsInstitutionalExtractors.ts",
      "apps/api/src/services/watchQuantCro.ts",
      "apps/api/src/routes/journalSizing.ts",
      "apps/api/src/routes/journal.ts",
      "apps/api/src/routes/media.ts",
      "apps/api/src/services/watchReadMacro.ts",
      "apps/api/src/services/watchRead.ts",
      "apps/api/src/services/watchReadFlow.ts",
      "apps/api/src/services/watchCompute.ts",
      "apps/api/src/services/watchQuantV1.ts",
      "apps/api/src/services/watchQuantWorkbench.ts",
      "apps/api/src/services/watchSql.ts",
      "apps/api/src/services/watchI109ApiFixes.test.ts"
    ]
    const commentRe = /(^|[^:"'\\])\/\/|\/\*/
    const emDash = "\u2014"
    for (const rel of files) {
      const src = readFileSync(resolve(repoRoot, rel), "utf8")
      const lines = src.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(src.includes(emDash)).toBe(false)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
  })
})
