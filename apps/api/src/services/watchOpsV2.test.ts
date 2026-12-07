import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect } from "effect"
import { DbService } from "@phark/db"
import {
  CANONICAL_CME_TRACKED_ENTITIES,
  curateFuturesFlowEntities,
  curateInsiderEntities,
  expandNewsAssetAliases,
  getWatchFlowDomain,
  getWatchNewsIntel,
  MAX_FUTURES_FLOW_ENTITIES,
  normalizeNewsAssetTags
} from "./watchReadFlow"
import { MACRO_BUNDLE_SERIES } from "./watchReadMacroSeries"

function makeMockDb(handler: (label: string, queryFn?: unknown) => unknown) {
  return DbService.of({
    db: {} as never,
    query: (fn, label) => Effect.try(() => handler(label ?? "", fn)) as never
  })
}

describe("V-03 production docker-compose NODE_ENV", () => {
  test("sets NODE_ENV: production under api.environment in docker-compose.prod.yml", () => {
    const composePath = resolve(import.meta.dir, "../../../../docker-compose.prod.yml")
    const raw = readFileSync(composePath, "utf8")
    const apiBlockMatch = raw.match(/^  api:\r?\n([\s\S]*?)^  bot:/m)
    expect(apiBlockMatch).not.toBeNull()
    const apiBlock = apiBlockMatch![1]!
    expect(apiBlock).toMatch(/^\s+environment:\r?\n[\s\S]*?^\s+NODE_ENV:\s*production\s*$/m)
  })
})

describe("V-03B futures_flow and insider entity curation", () => {
  test("curates futures_flow availableEntities to canonical tracked CME products capped at <= 40", () => {
    const noisyDbEntities = [
      ...Array.from({ length: 1657 }, (_, i) => String(10000 + i)),
      "437",
      "458",
      "133",
      "GC",
      "SI",
      "ES",
      "GCVL"
    ]
    const curated = curateFuturesFlowEntities({
      summaryPayload: {
        roots: { GC: {}, SI: {}, ES: {}, CL: {}, "6E": {} },
        term_structure: { "437": [], "458": [], "133": [], "999999": [] },
        options_summary: [{ product_code: "OG" }, { product_code: "LO" }],
        cvol_surface: [{ symbol: "GCVL" }, { symbol: "ESVL" }]
      },
      dbEntities: noisyDbEntities
    })

    expect(curated.length).toBeGreaterThan(0)
    expect(curated.length).toBeLessThanOrEqual(MAX_FUTURES_FLOW_ENTITIES)
    expect(MAX_FUTURES_FLOW_ENTITIES).toBeLessThanOrEqual(40)
    expect(curated).toContain("437")
    expect(curated).toContain("GC")
    expect(curated).not.toContain("10000")
    expect(curated).not.toContain("999999")
    expect(CANONICAL_CME_TRACKED_ENTITIES.length).toBeGreaterThan(20)
  })

  test("excludes raw numeric-only CIK strings from insider availableEntities when ticker symbols exist", () => {
    const mixed = ["0001314152", "1314152", "AAPL", "987654", "MSFT", "NVDA"]
    expect(curateInsiderEntities(mixed)).toEqual(["AAPL", "MSFT", "NVDA"])

    const onlyCiks = ["1314152", "987654"]
    expect(curateInsiderEntities(onlyCiks)).toEqual(["1314152", "987654"])

    expect(curateInsiderEntities(mixed, "TSLA")).toEqual(["TSLA", "AAPL", "MSFT", "NVDA"])
  })

  test("getWatchFlowDomain applies curation for futures_flow and insider", async () => {
    const futuresRes = await Effect.runPromise(
      getWatchFlowDomain("futures_flow", undefined, 400).pipe(
        Effect.provideService(
          DbService,
          makeMockDb((label) => {
            if (label === "flowSummarySnap") {
              return [
                {
                  key: "futures_flow:matrix",
                  asOfUtc: "2026-12-07T00:00:00Z",
                  payloadJson: {
                    roots: { GC: {}, ES: {} },
                    term_structure: { "437": [], "133": [] }
                  }
                }
              ]
            }
            if (label === "flowDomainEntities") {
              return [{ entityKey: "437" }, { entityKey: "133" }, { entityKey: "999888" }]
            }
            return []
          })
        )
      )
    )
    expect(futuresRes.availableEntities).not.toContain("999888")
    expect(futuresRes.availableEntities.length).toBeLessThanOrEqual(40)
    expect(futuresRes.availableEntities).toContain("437")

    const insiderRes = await Effect.runPromise(
      getWatchFlowDomain("insider", undefined, 400).pipe(
        Effect.provideService(
          DbService,
          makeMockDb((label) => {
            if (label === "flowDomainEntities") {
              return [{ entityKey: "1314152" }, { entityKey: "AAPL" }, { entityKey: "NVDA" }]
            }
            return []
          })
        )
      )
    )
    expect(insiderRes.availableEntities).toEqual(["AAPL", "NVDA"])
  })
})

describe("V-09 MACRO_BUNDLE_SERIES Broad USD and ECB wage tracker coverage", () => {
  test("includes FRED:DTWEXBGS, PRICE:DXY, and ECB:EWT_INWR_YOY without duplicates", () => {
    const unique = new Set(MACRO_BUNDLE_SERIES)
    expect(unique.size).toBe(MACRO_BUNDLE_SERIES.length)
    expect(unique.has("FRED:DTWEXBGS")).toBe(true)
    expect(unique.has("PRICE:DXY")).toBe(true)
    expect(unique.has("ECB:EWT_INWR_YOY")).toBe(true)
  })
})

describe("V-15b events_news legacy symbol alias matching and normalization", () => {
  test("expands canonical and legacy news asset filter aliases symmetrically", () => {
    expect(expandNewsAssetAliases("XAUUSD")).toEqual(["XAUUSD", "GC1"])
    expect(expandNewsAssetAliases("GC1")).toEqual(["XAUUSD", "GC1"])
    expect(expandNewsAssetAliases("XAGUSD")).toEqual(["XAGUSD", "SI1"])
    expect(expandNewsAssetAliases("SI1")).toEqual(["XAGUSD", "SI1"])
    expect(expandNewsAssetAliases("ES1")).toEqual(["ES1", "US500", "SPX"])
    expect(expandNewsAssetAliases("US500")).toEqual(["ES1", "US500", "SPX"])
    expect(expandNewsAssetAliases("BTCUSD")).toEqual(["BTCUSD"])
  })

  test("normalizes legacy stored asset tags to canonical symbols without duplicates", () => {
    expect(normalizeNewsAssetTags(["GC1", "SI1", "US500"])).toEqual(["XAUUSD", "XAGUSD", "ES1"])
    expect(normalizeNewsAssetTags(["GC1", "XAUUSD", "SPX", "ES1"])).toEqual(["XAUUSD", "ES1"])
  })

  test("getWatchNewsIntel normalizes returned article assetsJson", async () => {
    const res = await Effect.runPromise(
      getWatchNewsIntel("XAUUSD", 50).pipe(
        Effect.provideService(
          DbService,
          makeMockDb((label) => {
            if (label === "newsSnapshots") return []
            if (label === "newsIntelArticles") {
              return [
                {
                  newsId: "n-1",
                  title: "Gold rallies",
                  summary: "Spot gold rose",
                  source: "reuters",
                  url: "https://example.com/1",
                  publishedAt: "2026-12-07T00:00:00Z",
                  sentimentScore: 0.4,
                  assetsJson: ["GC1", "SI1", "US500"]
                }
              ]
            }
            return []
          })
        )
      )
    )
    expect(res.articles).toHaveLength(1)
    expect(res.articles[0]?.assetsJson).toEqual(["XAUUSD", "XAGUSD", "ES1"])
  })

  test("all edited and added watch ops files have zero comments and <= 650 LOC", () => {
    const files = [
      resolve(import.meta.dir, "watchReadFlow.ts"),
      resolve(import.meta.dir, "watchReadMacroSeries.ts"),
      resolve(import.meta.dir, "watchOpsV2.test.ts"),
      resolve(import.meta.dir, "../../../../packages/shared/src/watchQuantAnalogues.ts"),
      resolve(import.meta.dir, "../../../../packages/shared/src/watchQuantLeadLag.ts"),
      resolve(import.meta.dir, "../../../../packages/shared/src/watchQuantLeadLagAlign.ts"),
      resolve(import.meta.dir, "../../../../packages/shared/src/watchQuantV2.test.ts")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const file of files) {
      const content = readFileSync(file, "utf8")
      const lineCount = content.split(/\r?\n/).length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
