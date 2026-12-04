import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect } from "effect"
import { DbService } from "@phark/db"
import {
  getPresetParams,
  RESET_TO_DEFAULT,
  type CanonicalAssetInput,
  type SeriesMap,
  type SeriesPoint
} from "@phark/shared"
import { publishWatchEvent } from "./watchBus"
import {
  buildComputeCacheKey,
  buildShapleyFactorSeries,
  buildWatchComputeResponse,
  clearWatchComputeCache,
  COMPUTE_BASE_SERIES_IDS,
  computeWatchModel,
  normalizeComputeSymbol,
  SHAPLEY_RETURN_MODES
} from "./watchCompute"

function makeDailySeries(
  count: number,
  fn: (idx: number) => number,
  startIso = "2020-01-01"
): SeriesPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  const out: SeriesPoint[] = []
  for (let i = 0; i < count; i += 1) {
    const day = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
    out.push([day, fn(i)] as const)
  }
  return out
}

function buildSyntheticSeriesMap(): SeriesMap {
  const n = 1400
  const dxy = makeDailySeries(n, (i) => 100 + Math.sin(i * 0.05) * 4 + i * 0.004)
  const dfii10 = makeDailySeries(n, (i) => 1.5 + Math.cos(i * 0.04) * 0.4 + i * 0.0003)
  const dgs2 = makeDailySeries(n, (i) => 4.0 + Math.sin(i * 0.03) * 0.5)
  const dgs10 = makeDailySeries(n, (i) => 4.2 + Math.cos(i * 0.03) * 0.3)
  const t10yie = makeDailySeries(n, (i) => 2.3 + Math.sin(i * 0.06) * 0.15)
  const hy = makeDailySeries(n, (i) => 3.5 + Math.cos(i * 0.07) * 0.6)
  const oil = makeDailySeries(n, (i) => 75 + Math.sin(i * 0.08) * 8)
  const vix = makeDailySeries(n, (i) => 18 + Math.sin(i * 0.11) * 4)
  const vxv = makeDailySeries(n, (i) => 20 + Math.sin(i * 0.11) * 2.5)
  const gvz = makeDailySeries(n, (i) => 17 + Math.cos(i * 0.09) * 3)
  const xau = makeDailySeries(
    n,
    (i) =>
      2000 +
      i * 0.6 -
      (dxy[i]![1] - 100) * 18 -
      (dfii10[i]![1] - 1.5) * 90 +
      Math.sin(i * 0.19) * 12
  )
  const es1 = makeDailySeries(
    n,
    (i) => 4200 + i * 1.1 - (hy[i]![1] - 3.5) * 120 - (dfii10[i]![1] - 1.5) * 80 + Math.cos(i * 0.17) * 15
  )

  return {
    "FRED:DFF": makeDailySeries(n, (i) => 4.5 + Math.sin(i * 0.01) * 0.5),
    "FRED:DGS2": dgs2,
    "FRED:DGS10": dgs10,
    "FRED:T10Y3M": makeDailySeries(n, (i) => -0.2 + Math.sin(i * 0.02) * 0.6),
    "CLEVE:EXPINF_1Y": makeDailySeries(n, (i) => 2.4 + Math.cos(i * 0.02) * 0.2),
    "NYFED:HLW_RSTAR": makeDailySeries(n, () => 0.8),
    "FRED:DFII10": dfii10,
    "NYFED:ACMTP10": makeDailySeries(n, (i) => 0.25 + Math.sin(i * 0.025) * 0.2),
    "FRED:T10YIE": t10yie,
    "FRED:PCEPILFE": makeDailySeries(90, (i) => 100 * Math.pow(1.0022, i)),
    "NYFED:MCT": makeDailySeries(90, (i) => 2.5 + Math.sin(i * 0.1) * 0.4),
    "FRED:DALLAS_TRIM_12M": makeDailySeries(90, (i) => 2.4 + Math.cos(i * 0.1) * 0.3),
    "FRED:CPIAUCSL": makeDailySeries(90, (i) => 250 * Math.pow(1.0025, i)),
    "FRED:CFNAIMA3": makeDailySeries(90, (i) => 0.1 + Math.sin(i * 0.12) * 0.3),
    "FRED:SAHMREALTIME": makeDailySeries(90, (i) => 0.15 + Math.abs(Math.sin(i * 0.08)) * 0.2),
    "FRED:ICSA": makeDailySeries(300, (i) => 220000 + Math.sin(i * 0.1) * 15000),
    "FRED:CCSA": makeDailySeries(300, (i) => 1800000 + Math.cos(i * 0.1) * 90000),
    "FRED:WALCL": makeDailySeries(300, (i) => 7_200_000 - i * 1200 + Math.sin(i * 0.1) * 40_000),
    "FISCAL:TGA_DAILY": makeDailySeries(n, (i) => 700_000 + Math.sin(i * 0.05) * 80_000),
    "FRED:RRPONTSYD": makeDailySeries(n, (i) => 250 + Math.cos(i * 0.05) * 60),
    "FRED:WRESBAL": makeDailySeries(300, (i) => 3_300_000 + Math.sin(i * 0.09) * 90_000),
    "FRED:ANFCI": makeDailySeries(600, (i) => -0.3 + Math.sin(i * 0.04) * 0.3),
    "EODHD:CMDI": makeDailySeries(600, (i) => 0.2 + Math.cos(i * 0.04) * 0.15),
    "FRED:VIXCLS": vix,
    "FRED:VXVCLS": vxv,
    "FRED:BAMLH0A0HYM2": hy,
    "FRED:DTWEXBGS": dxy,
    "FRED:GVZCLS": gvz,
    "PRICE:DXY": dxy,
    "PRICE:CL1": oil,
    "PRICE:XAUUSD": xau,
    "PRICE:ES1": es1
  }
}

const SAMPLE_ASSETS: readonly CanonicalAssetInput[] = [
  {
    symbol: "XAUUSD",
    name: "Gold Spot",
    group: "METALS",
    score: 32,
    verdict: "TAILWIND",
    drivers: [
      {
        id: "real_yield",
        domain: "MACRO",
        label: "10Y Real Yield",
        reading: "1.80% (-12 bp/20d)",
        impact: 1,
        weight: 20,
        reason_id: "Bunga riil turun.",
        reason_en: "Real yield fell."
      },
      {
        id: "broad_usd",
        domain: "MACRO",
        label: "Broad USD",
        reading: "104.2 (-0.8%/20d)",
        impact: 1,
        weight: 18,
        reason_id: "USD melemah.",
        reason_en: "USD weakened."
      }
    ],
    fast_daily_bias: {
      horizon: "1-5D",
      score: -25,
      verdict: "BEARISH_1_5D",
      active_signals: 1,
      drivers: [
        {
          id: "dxy_5d",
          label: "DXY 5D",
          value: "+1.1%",
          impact: -1,
          weight: 25,
          note_id: "Penguatan USD jangka pendek.",
          note_en: "Short-term USD strength."
        }
      ]
    },
    metals_regime_context: {
      defensive_long_overlay_active: true,
      triggers: ["EBP_STRESS"],
      quadrant: "Deflationary Contraction",
      ebp_pp: 0.62
    }
  }
]

describe("watchCompute backend service", () => {
  test("normalizes symbols safely and rejects invalid tokens", () => {
    expect(normalizeComputeSymbol(" xauusd ")).toBe("XAUUSD")
    expect(normalizeComputeSymbol("ES1")).toBe("ES1")
    expect(normalizeComputeSymbol("")).toBeNull()
    expect(normalizeComputeSymbol(null)).toBeNull()
    expect(normalizeComputeSymbol("XAU;DROP TABLE")).toBeNull()
  })

  test("recomputes macro pillars, assets, and exact Shapley R2 with own-vol exclusions", () => {
    const seriesMap = buildSyntheticSeriesMap()

    const swingRes = buildWatchComputeResponse({
      params: RESET_TO_DEFAULT,
      symbol: "XAUUSD",
      seriesMap,
      canonicalAssets: SAMPLE_ASSETS,
      computedAtUtc: "2026-12-03T12:00:00Z"
    })
    expect(swingRes.params.presetId).toBe("swing_20d_default")
    expect(swingRes.macro.isModified).toBe(false)
    expect(swingRes.assets).toHaveLength(1)
    expect(swingRes.shapley?.symbol).toBe("XAUUSD")
    expect(swingRes.shapley?.result).not.toBeNull()
    expect(swingRes.shapley?.result?.excludedOwnVol).toContain("gvz_vol")
    expect(swingRes.shapley?.result?.factors.some((f) => f.id === "gvz_vol")).toBe(false)

    const esRes = buildWatchComputeResponse({
      params: getPresetParams("daily_1_5d"),
      symbol: "ES1",
      seriesMap,
      canonicalAssets: SAMPLE_ASSETS
    })
    expect(esRes.params.presetId).toBe("daily_1_5d")
    expect(esRes.macro.isModified).toBe(true)
    expect(esRes.assets[0]?.verdict).toBe("HEADWIND")
    expect(esRes.shapley?.result?.excludedOwnVol).toContain("vix_vol")
    expect(esRes.shapley?.result?.factors.some((f) => f.id === "vix_vol")).toBe(false)
    expect(esRes.shapley?.result?.factors.some((f) => f.id === "gvz_vol")).toBe(false)
    expect(esRes.shapley?.result?.factors).toHaveLength(6)
    expect(SHAPLEY_RETURN_MODES.vix_vol).toBe("diff")
    expect(SHAPLEY_RETURN_MODES.gvz_vol).toBe("diff")
    const baseFactors = buildShapleyFactorSeries(seriesMap)
    expect(Object.keys(baseFactors)).toEqual([
      "dxy_daily",
      "real_yield_10y",
      "yield_2y",
      "breakeven_10y",
      "hy_oas",
      "oil_cl1",
      "vix_vol"
    ])

    const customRes = buildWatchComputeResponse({
      params: {
        presetId: "custom",
        riskGatesEnabled: false,
        verdictBand: 999,
        zBaselineDays: 10
      },
      symbol: "XAUUSD",
      seriesMap,
      canonicalAssets: SAMPLE_ASSETS
    })
    expect(customRes.params.verdictBand).toBe(35)
    expect(customRes.params.zBaselineDays).toBe(60)
    expect(customRes.assets[0]?.riskGateOverridden).toBe(true)
  })

  test("handles empty history and missing symbol gracefully", () => {
    const emptyRes = buildWatchComputeResponse({
      params: {},
      symbol: "UNKNOWN_ASSET",
      seriesMap: {},
      canonicalAssets: []
    })
    expect(emptyRes.assets).toEqual([])
    expect(emptyRes.macro.regimeScore).toBe(0)
    expect(emptyRes.shapley).toEqual({ symbol: "UNKNOWN_ASSET", result: null })
  })

  test("falls back to FRED:DTWEXBGS when PRICE:DXY is unavailable for Shapley", () => {
    const seriesMap = buildSyntheticSeriesMap()
    const withoutPriceDxy = { ...seriesMap }
    delete (withoutPriceDxy as Record<string, unknown>)["PRICE:DXY"]
    const factors = buildShapleyFactorSeries(withoutPriceDxy)
    expect(factors["dxy_daily"]?.length).toBeGreaterThanOrEqual(30)
  })

  test("caches compute results in memory and invalidates on watchBus ingest events", async () => {
    clearWatchComputeCache()
    let dbCalls = 0
    const mockDbLayer = Effect.provideService(
      DbService,
      {
        query: (_fn: unknown, label: string) =>
          Effect.sync(() => {
            dbCalls += 1
            if (label === "watchComputeImpactSnapshot") {
              return [{ key: "assets:impact", asOfUtc: "2026-12-03T00:00:00Z", payloadJson: { assets: SAMPLE_ASSETS } }]
            }
            return []
          })
      } as never
    )

    const first = await Effect.runPromise(
      computeWatchModel({ params: RESET_TO_DEFAULT, symbol: "XAUUSD" }).pipe(mockDbLayer)
    )
    expect(first.cached).toBe(false)
    const callsAfterFirst = dbCalls

    const second = await Effect.runPromise(
      computeWatchModel({ params: RESET_TO_DEFAULT, symbol: "XAUUSD" }).pipe(mockDbLayer)
    )
    expect(second.cached).toBe(true)
    expect(dbCalls).toBe(callsAfterFirst)

    publishWatchEvent({ type: "heartbeat", tsUtc: "2026-12-03T12:04:00Z" })

    const stillCached = await Effect.runPromise(
      computeWatchModel({ params: RESET_TO_DEFAULT, symbol: "XAUUSD" }).pipe(mockDbLayer)
    )
    expect(stillCached.cached).toBe(true)

    publishWatchEvent({
      type: "ingest",
      scope: "regime",
      publishedAtUtc: "2026-12-03T12:05:00Z",
      updatedSnapshotKeys: ["regime", "assets:impact"],
      updatedSymbols: ["XAUUSD"],
      signalCount: 1,
      newsCount: 0
    })

    const third = await Effect.runPromise(
      computeWatchModel({ params: RESET_TO_DEFAULT, symbol: "XAUUSD" }).pipe(mockDbLayer)
    )
    expect(third.cached).toBe(false)
    expect(dbCalls).toBeGreaterThan(callsAfterFirst)
  })

  test("deduplicates concurrent cold snapshot loads and guards against mid-flight ingest invalidation", async () => {
    clearWatchComputeCache()
    let snapshotLoads = 0
    const mockDelayedDbLayer = Effect.provideService(
      DbService,
      {
        query: (_fn: unknown, label: string) =>
          Effect.promise(async () => {
            await new Promise((r) => setTimeout(r, 25))
            if (label === "watchComputeImpactSnapshot") {
              snapshotLoads += 1
              return [{ key: "assets:impact", asOfUtc: "2026-12-03T00:00:00Z", payloadJson: { assets: SAMPLE_ASSETS } }]
            }
            return []
          })
      } as never
    )

    const [a, b] = await Promise.all([
      Effect.runPromise(
        computeWatchModel({ params: getPresetParams("daily_1_5d"), symbol: "XAUUSD" }).pipe(mockDelayedDbLayer)
      ),
      Effect.runPromise(
        computeWatchModel({ params: getPresetParams("macro_cycle_60d"), symbol: "XAUUSD" }).pipe(mockDelayedDbLayer)
      )
    ])

    expect(a.params.presetId).toBe("daily_1_5d")
    expect(b.params.presetId).toBe("macro_cycle_60d")
    expect(snapshotLoads).toBe(1)

    clearWatchComputeCache()
    const inFlight = Effect.runPromise(
      computeWatchModel({ params: getPresetParams("daily_1_5d"), symbol: "XAUUSD" }).pipe(mockDelayedDbLayer)
    )
    await new Promise((r) => setTimeout(r, 5))
    publishWatchEvent({
      type: "ingest",
      scope: "regime",
      publishedAtUtc: "2026-12-03T12:10:00Z",
      updatedSnapshotKeys: ["assets:impact"],
      updatedSymbols: ["XAUUSD"],
      signalCount: 1,
      newsCount: 0
    })
    await inFlight

    const afterIngest = await Effect.runPromise(
      computeWatchModel({ params: getPresetParams("daily_1_5d"), symbol: "XAUUSD" }).pipe(mockDelayedDbLayer)
    )
    expect(afterIngest.cached).toBe(false)
    expect(snapshotLoads).toBe(3)
  })

  test("generates deterministic cache keys and includes all core asset price series", () => {
    const k1 = buildComputeCacheKey(RESET_TO_DEFAULT, "XAUUSD")
    const k2 = buildComputeCacheKey(RESET_TO_DEFAULT, "XAUUSD")
    const k3 = buildComputeCacheKey(getPresetParams("macro_cycle_60d"), "XAUUSD")
    expect(k1).toBe(k2)
    expect(k1).not.toBe(k3)
    expect(COMPUTE_BASE_SERIES_IDS).toContain("PRICE:XAUUSD")
    expect(COMPUTE_BASE_SERIES_IDS).toContain("FRED:DFII10")
  })

  test("contains zero code comments in watchCompute and watchCompute.test", () => {
    const files = [
      resolve(import.meta.dir, "watchCompute.ts"),
      resolve(import.meta.dir, "watchCompute.test.ts")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const file of files) {
      const content = readFileSync(file, "utf8")
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
