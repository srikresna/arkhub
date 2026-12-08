import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { DbService } from "@phark/db"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import {
  clearWatchQuantCache,
  getWatchQuantWorkbench,
  normalizeEventIntelligencePayload,
  postWatchQuantAnalogues,
  postWatchQuantPortfolioStress
} from "./watchQuant"

function makeMockDb(handler: (label: string) => unknown) {
  return DbService.of({
    db: {} as never,
    query: (_fn, label) => Effect.try(() => handler(label ?? "")) as never
  })
}

function buildDailyPriceRows(
  seriesIds: readonly string[],
  startDateIso: string,
  days: number
): { readonly series_id: string; readonly ts: string; readonly value: number }[] {
  const rows: { series_id: string; ts: string; value: number }[] = []
  const startMs = Date.parse(`${startDateIso}T00:00:00Z`)
  for (let sIdx = 0; sIdx < seriesIds.length; sIdx += 1) {
    const sid = seriesIds[sIdx]!
    for (let d = 0; d < days; d += 1) {
      const iso = new Date(startMs + d * 86_400_000).toISOString().slice(0, 10)
      const val = 100 + sIdx * 5 + d * 0.4 + Math.sin((d + sIdx) * 0.35) * 3
      rows.push({ series_id: sid, ts: iso, value: Number(val.toFixed(4)) })
    }
  }
  return rows
}

describe("I-100 Quant API portfolio stress, event intelligence, and analogue backfill", () => {
  test("postWatchQuantPortfolioStress returns 14x8 multivariateMacroBetas", async () => {
    const allIds = [
      ...QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`),
      "FRED:DFII10",
      "FRED:DGS2",
      "FRED:T10YIE",
      "FRED:BAMLH0A0HYM2",
      "FRED:VIXCLS",
      "FRED:WALCL",
      "FISCAL:TGA_DAILY",
      "FRED:RRPONTSYD"
    ]
    const mockRows = buildDailyPriceRows(allIds, "2025-10-01", 90)
    const res = await Effect.runPromise(
      postWatchQuantPortfolioStress({
        positions: [
          { symbol: "ES1", weight: 0.5 },
          { symbol: "XAUUSD", weight: 0.5 }
        ]
      }).pipe(
        Effect.provideService(
          DbService,
          makeMockDb((label) => (label === "loadQuantSeriesMap" ? { rows: mockRows } : []))
        )
      )
    )

    expect(res.multivariateMacroBetas).toBeDefined()
    expect(res.multivariateMacroBetas.method).toBe("multivariate_ridge_ols")
    expect(res.multivariateMacroBetas.assets.length).toBe(14)
    expect(res.multivariateMacroBetas.factors.length).toBe(8)
    expect(res.multivariateMacroBetas.matrix.length).toBe(14)
    expect(res.multivariateMacroBetas.matrix[0]?.length).toBe(8)
  })

  test("getWatchQuantWorkbench returns normalized eventIntelligence for snake_case and camelCase snapshots", async () => {
    clearWatchQuantCache()
    const snakePayload = {
      as_of: "2026-05-03",
      current_macro_regime: { rhoSB60d: 0.25, regime: "INFLATION_RATES_REGIME" },
      upcoming_nowcasts: [{ event_type: "CPI", release_date: "2026-05-12", ensemble_nowcast: 2.9, consensus: 2.8, nowcast_skew_z: 1.1 }],
      implied_event_moves: { assets: { ES1: { primaryPair: "VIX1D/VIX9D", sigmaJPct: 1.15 } } },
      conditional_matrix: { CPI: { totalEvents: 24, assets: { ES1: { harRvJ: { jumpSharePct: 32.5 } } } } }
    }
    const wb = await Effect.runPromise(
      getWatchQuantWorkbench().pipe(
        Effect.provideService(
          DbService,
          makeMockDb((label) => {
            if (label === "loadQuantWorkbenchSnapshots") {
              return [
                {
                  key: "quant:event_intelligence",
                  asOfUtc: "2026-05-03T12:00:00Z",
                  payloadJson: snakePayload
                }
              ]
            }
            return []
          })
        )
      )
    )

    expect(wb.eventIntelligence).not.toBeNull()
    expect(wb.eventIntelligenceAsOfUtc).toBe("2026-05-03T12:00:00Z")
    expect(Array.isArray(wb.eventIntelligence?.upcomingNowcasts)).toBe(true)
    expect((wb.eventIntelligence?.upcomingNowcasts as unknown[]).length).toBe(1)
    expect(wb.eventIntelligence?.impliedEventMoves).toBeDefined()
    expect(wb.eventIntelligence?.conditionalMatrix).toBeDefined()
    expect(normalizeEventIntelligencePayload(null)).toBeNull()
  })

  test("postWatchQuantAnalogues backfills missing 8/14 assets from watch_series_history", async () => {
    const missingEight = ["XAGUSD", "HG1", "BZ1", "YM1", "EURUSD", "GBPUSD", "USDJPY", "ETHUSD"] as const
    const priceRows = buildDailyPriceRows(
      missingEight.map((s) => `PRICE:${s}`),
      "2024-01-01",
      120
    )

    const res = await Effect.runPromise(
      postWatchQuantAnalogues({
        vector: [0.5, -0.2, 0.1, 0.4, 0.3, -0.1],
        topK: 2,
        minGapDays: 30,
        metric: "rbp"
      }).pipe(
        Effect.provideService(
          DbService,
          makeMockDb((label) => {
            if (label === "loadQuantAnalogueSnapshots") {
              return [
                {
                  key: "quant:pit_archive",
                  asOfUtc: "2026-05-03T00:00:00Z",
                  payloadJson: {
                    points: [
                      {
                        ts: "2024-01-10",
                        z: [0.5, -0.2, 0.1, 0.4, 0.3, -0.1],
                        quadrant: "GOLDILOCKS",
                        fwd5: { XAUUSD: 1.2, CL1: 0.5, ES1: 0.8, NQ1: 1.1, DXY: -0.3, BTCUSD: 3.4 },
                        fwd20: { XAUUSD: 2.5, CL1: 1.5, ES1: 2.1, NQ1: 2.9, DXY: -0.8, BTCUSD: 8.1 },
                        fwd60: { XAUUSD: 5.0, CL1: 3.0, ES1: 4.2, NQ1: 6.0, DXY: -1.2, BTCUSD: 14.0 }
                      },
                      {
                        ts: "2024-06-01",
                        z: [0.5, -0.2, 0.1, 0.4, 0.3, -0.1],
                        quadrant: "GOLDILOCKS",
                        fwd5: {},
                        fwd20: {},
                        fwd60: {}
                      }
                    ]
                  }
                }
              ]
            }
            if (label === "loadQuantAnalogueForwardPrices") {
              return { rows: priceRows }
            }
            return []
          })
        )
      )
    )

    expect(res.analogues.length).toBe(1)
    expect(res.forwardSummary.XAUUSD?.fwd20.median).toBe(2.5)
    for (const sym of missingEight) {
      expect(res.forwardSummary[sym]?.fwd5.median).not.toBeNull()
      expect(res.forwardSummary[sym]?.fwd20.median).not.toBeNull()
      expect(res.forwardSummary[sym]?.fwd60.median).not.toBeNull()
    }
  })
})
