import { afterEach, describe, expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { DbService } from "@phark/db"
import { app } from "../index"
import { liveTapeHub } from "./liveTapeHub"
import {
  getWatchIntradayBars,
  getWatchIntradayDeskLedger,
  getWatchQuantWaveC
} from "./watchIntradayDesk"

afterEach(() => {
  liveTapeHub.reset()
})

function makeFakeDbLayer(
  handler: (operation: string, callIndex: number) => unknown
): Layer.Layer<DbService> {
  let callIndex = 0
  return Layer.succeed(DbService, {
    db: {} as DbService["Type"]["db"],
    query: <T>(_fn: (db: DbService["Type"]["db"]) => Promise<T>, operation?: string) => {
      const idx = callIndex
      callIndex += 1
      return Effect.succeed(handler(operation ?? "unknown", idx) as T)
    }
  } as unknown as DbService["Type"])
}

describe("watchIntradayDesk Wave C services", () => {
  test("getWatchIntradayBars serves memory ring with Abdi-Ranaldo spread", async () => {
    const startMs = Date.UTC(2026, 11, 16, 14, 0)
    for (let i = 0; i < 30; i += 1) {
      const t0 = new Date(startMs + i * 60_000).toISOString()
      const t1 = new Date(startMs + i * 60_000 + 20_000).toISOString()
      const t2 = new Date(startMs + i * 60_000 + 40_000).toISOString()
      const high = 2650 * 1.0005
      const low = 2650 * 0.9995
      const close = i % 2 === 0 ? high : low
      liveTapeHub.ingest({
        ticks: [
          { symbol: "XAUUSD", price: 2650, tsUtc: t0, source: "EODHD_WS" },
          { symbol: "XAUUSD", price: high, tsUtc: t1, source: "EODHD_WS" },
          { symbol: "XAUUSD", price: low, tsUtc: t1, source: "EODHD_WS" },
          { symbol: "XAUUSD", price: close, tsUtc: t2, source: "EODHD_WS" }
        ]
      })
    }

    const dbLayer = makeFakeDbLayer(() => {
      throw new Error("PG fallback should not be called when memory ring has bars")
    })
    const res = await Effect.runPromise(
      getWatchIntradayBars("xauusd", 25).pipe(Effect.provide(dbLayer))
    )
    expect(res.symbol).toBe("XAUUSD")
    expect(res.source).toBe("MEMORY_RING")
    expect(res.bars.length).toBe(25)
    expect(res.spread.insufficientData).toBe(false)
    expect(res.spread.effectiveSpreadBps).toBeGreaterThan(8)
    expect(res.spread.regime).toBe("NORMAL")
  })

  test("getWatchIntradayBars falls back to PG17 watch_intraday_bars_1m and classifies LIQUIDITY_VACUUM", async () => {
    const startMs = Date.UTC(2026, 11, 16, 13, 0)
    const rows: Record<string, unknown>[] = []
    for (let i = 0; i < 50; i += 1) {
      const half = i < 30 ? 0.0002 : 0.0008
      const mid = 100
      const high = mid * (1 + half)
      const low = mid * (1 - half)
      const close = i % 2 === 0 ? high : low
      rows.push({
        bucket_utc: new Date(startMs + i * 60_000).toISOString(),
        open: mid,
        high,
        low,
        close,
        volume: 10
      })
    }
    const dbLayer = makeFakeDbLayer((op) => {
      expect(op).toBe("watchIntradayBars1mFallback")
      return rows
    })
    const res = await Effect.runPromise(
      getWatchIntradayBars("ES1", 120).pipe(Effect.provide(dbLayer))
    )
    expect(res.symbol).toBe("ES1")
    expect(res.source).toBe("PG_FALLBACK")
    expect(res.bars.length).toBe(50)
    expect(res.spread.regime).toBe("LIQUIDITY_VACUUM")
    expect(res.spread.riskScalar).toBe(0)
    expect(res.spread.spreadRatio).toBeGreaterThanOrEqual(2.5)
  })

  test("getWatchIntradayBars fails with ValidationError for invalid symbol", async () => {
    const dbLayer = makeFakeDbLayer(() => [])
    const exit = await Effect.runPromiseExit(
      getWatchIntradayBars("", 60).pipe(Effect.provide(dbLayer))
    )
    expect(exit._tag).toBe("Failure")
  })

  test("getWatchQuantWaveC returns normalized WaveCIntelBundle from watch_snapshots", async () => {
    const payload = {
      as_of_utc: "2026-12-16T15:00:00Z",
      display_only: true,
      har_rsv_cjm: {
        as_of: "2026-12-16",
        model: "HAR_RSV_HARQ_CJM_2STATE",
        assets: [
          {
            symbol: "ES1",
            rv_ann_pct: 14.2,
            rsv_down_ann_pct: 10.5,
            rsv_up_ann_pct: 9.4,
            downside_share_pct: 55.4,
            har_rsv_forecast_1d_pct: 15.1,
            har_rsv_forecast_5d_pct: 15.8,
            vol_regime: "CALM",
            cjm_state: "RISK_ON",
            cjm_jump_prob: 0.12,
            cjm_run_length_days: 14,
            cjm_jump_penalty: 25,
            n_obs: 252
          }
        ]
      },
      oil_physical_balance: {
        as_of: "2026-12-16",
        composite_score: 0.85,
        regime: "TIGHT_PHYSICAL",
        cushing_seasonal_z: -1.2,
        wti_brent_spread: -3.5,
        prompt_backwardation: 0.65,
        crack_321_usd: 22.1,
        refinery_util_pct: 91.4,
        opec_spare_mbd: 4.1,
        shadow_fleet_count: 612,
        shadow_fleet_delta_4w: 18,
        summary_id: "Ketat",
        summary_en: "Tight"
      }
    }
    const dbLayer = makeFakeDbLayer((op) => {
      expect(op).toBe("watchQuantWaveC")
      return [{ asOfUtc: "2026-12-16T15:00:00Z", payloadJson: payload }]
    })
    const res = await Effect.runPromise(getWatchQuantWaveC().pipe(Effect.provide(dbLayer)))
    expect(res.display_only).toBe(true)
    expect(res.as_of_utc).toBe("2026-12-16T15:00:00Z")
    expect(res.har_rsv_cjm?.assets.length).toBe(1)
    expect(res.oil_physical_balance?.regime).toBe("TIGHT_PHYSICAL")
    expect(res.boj_boe_watch).toBeNull()
    expect(res.charm_vanna_timeline).toBeNull()
    expect(res.nowcast_residual_straddle).toBeNull()
  })

  test("getWatchIntradayDeskLedger resolves missing snapshots in a single LATERAL batch query without N+1", async () => {
    const ops: string[] = []
    const baseMs = Date.UTC(2026, 11, 16, 10, 0)
    const trades = Array.from({ length: 12 }, (_, i) => ({
      symbol: i % 2 === 0 ? "XAUUSD" : "EURUSD",
      direction: "long",
      entryPrice: 100,
      stopLoss: 99,
      exitPrice: i % 3 === 0 ? 102 : 99,
      rMultiple: i % 3 === 0 ? 2 : -1,
      riskAmount: 100,
      netPnl: i % 3 === 0 ? 200 : -100,
      openedAt: new Date(baseMs + i * 600_000),
      metadata:
        i < 2
          ? {
              deskSnapshot: {
                v: 1,
                deskId: i % 2 === 0 ? "XAUUSD" : "EURUSD",
                capturedAt: new Date(baseMs + i * 600_000).toISOString(),
                source: "TERMINAL_DESK",
                tone: "GO",
                reasonCodes: [],
                sizeScalar: 1,
                swingBucket: "HIGH_CONVICTION",
                swingDirection: "LONG",
                riskGate: "FULL_SIZE",
                minutesToNextEvent: 120,
                price: 100,
                priceSource: "LIVE",
                changeSigma: 0.4,
                rangeUsedPct: 45,
                rangeBucket: "p20-50",
                openLocation: "MID",
                liveStatus: []
              }
            }
          : null
    }))

    const dbLayer = makeFakeDbLayer((op) => {
      ops.push(op)
      if (op === "watchIntradayDeskLedgerTrades") return trades
      if (op === "watchIntradayDeskTapeBatchLookup") {
        return Array.from({ length: 10 }, (_, k) => ({
          idx: k + 2,
          desk_id: (k + 2) % 2 === 0 ? "XAUUSD" : "EURUSD",
          observed_utc: new Date(baseMs + (k + 2) * 600_000 - 30_000).toISOString(),
          inst: {
            price: 100.5,
            priceSource: "LIVE",
            changeSigma: 1.7,
            rangeUsedPct: 72,
            rangeBucket: "p50-80",
            openLocation: "HIGH",
            status: []
          }
        }))
      }
      throw new Error(`Unexpected DB op: ${op}`)
    })

    const ledger = await Effect.runPromise(
      getWatchIntradayDeskLedger("user-1", new Date(baseMs + 9_000_000)).pipe(
        Effect.provide(dbLayer)
      )
    )
    expect(ops).toEqual(["watchIntradayDeskLedgerTrades", "watchIntradayDeskTapeBatchLookup"])
    expect(ledger.totalClosed).toBe(12)
    expect(ledger.withSnapshot).toBe(12)
  })

  test("getWatchIntradayDeskLedger skips batch query when all trades have stored deskSnapshot", async () => {
    const ops: string[] = []
    const baseMs = Date.UTC(2026, 11, 16, 10, 0)
    const dbLayer = makeFakeDbLayer((op) => {
      ops.push(op)
      if (op === "watchIntradayDeskLedgerTrades") {
        return [
          {
            symbol: "XAUUSD",
            direction: "long",
            entryPrice: 100,
            stopLoss: 99,
            exitPrice: 102,
            rMultiple: 2,
            riskAmount: 100,
            netPnl: 200,
            openedAt: new Date(baseMs),
            metadata: {
              deskSnapshot: {
                v: 1,
                deskId: "XAUUSD",
                capturedAt: new Date(baseMs).toISOString(),
                source: "TERMINAL_DESK",
                tone: "GO",
                reasonCodes: [],
                sizeScalar: 1,
                swingBucket: "HIGH_CONVICTION",
                swingDirection: "LONG",
                riskGate: "FULL_SIZE",
                minutesToNextEvent: 120,
                price: 100,
                priceSource: "LIVE",
                changeSigma: 0.4,
                rangeUsedPct: 45,
                rangeBucket: "p20-50",
                openLocation: "MID",
                liveStatus: []
              }
            }
          }
        ]
      }
      throw new Error(`Unexpected DB op: ${op}`)
    })

    const ledger = await Effect.runPromise(
      getWatchIntradayDeskLedger("user-1", new Date(baseMs + 60_000)).pipe(Effect.provide(dbLayer))
    )
    expect(ops).toEqual(["watchIntradayDeskLedgerTrades"])
    expect(ledger.totalClosed).toBe(1)
    expect(ledger.withSnapshot).toBe(1)
  })
})

describe("Wave C HTTP route auth and preview safety", () => {
  test("GET /api/watch/intraday/bars returns 401 when unauthenticated", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/watch/intraday/bars?symbol=XAUUSD&limit=60")
    )
    expect(res.status).toBe(401)
    const body = (await res.json()) as { code?: string }
    expect(body.code).toBe("UnauthorizedError")
  })

  test("GET /api/watch/quant/wave-c returns 401 when unauthenticated", async () => {
    const res = await app.handle(new Request("http://localhost/api/watch/quant/wave-c"))
    expect(res.status).toBe(401)
    const body = (await res.json()) as { code?: string }
    expect(body.code).toBe("UnauthorizedError")
  })

  test("GET /api/watch/preview/intraday/bars returns 200 preview-safe response and 400 on missing symbol", async () => {
    const okRes = await app.handle(
      new Request("http://localhost/api/watch/preview/intraday/bars?symbol=xauusd&limit=120")
    )
    expect(okRes.status).toBe(200)
    const okBody = (await okRes.json()) as {
      symbol: string
      source: string
      bars: unknown[]
      spread: { regime: string; insufficientData: boolean }
    }
    expect(okBody.symbol).toBe("XAUUSD")
    expect(okBody.source).toBe("EMPTY")
    expect(okBody.bars).toEqual([])
    expect(okBody.spread.regime).toBe("NORMAL")
    expect(okBody.spread.insufficientData).toBe(true)

    const badRes = await app.handle(
      new Request("http://localhost/api/watch/preview/intraday/bars")
    )
    expect(badRes.status).toBe(400)
  })

  test("GET /api/watch/preview/quant/wave-c returns 200 WaveCIntelBundle without 401", async () => {
    const res = await app.handle(new Request("http://localhost/api/watch/preview/quant/wave-c"))
    expect(res.status).toBe(200)
    const body = (await res.json()) as { display_only?: boolean }
    expect(body.display_only).toBe(true)
  })
})
