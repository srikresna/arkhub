import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { resetCalcParams } from "@phark/shared"
import {
  attemptOneShotChunkReload,
  buildSsoLoginUrl,
  CHUNK_RELOAD_STORAGE_KEY,
  isChunkLoadError,
  resolveWorkspaceMountKey
} from "@/App"
import { buildTerminalSearch } from "@/context/terminalCalcHelpers"
import {
  ApiError,
  computeAlertBackoffDelayMs,
  fetchJson,
  isAuthGatedEndpointAllowed,
  parseRetryAfterMs,
  resolveAlertPollIntervalMs,
  WATCH_ALERTS_HISTORY_QUERY_KEY,
  WATCH_ALERTS_STATUS_QUERY_KEY,
  type AssetImpactItem
} from "@/lib/api"
import { TOP_BAR_ALERTS_QUERY_OPTIONS } from "@/components/TopCommandBar"
import { computeReconnectDelayMs, shouldProbeAlertStatus } from "@/hooks/useWatchStream"
import {
  buildPrefilledSizingDraft,
  mapWatchGroupToMarket,
  resolveSnapshotDivergenceClass
} from "@/components/CrmBridgeActions"

function makeMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    }
  }
}

function makeAsset(overrides: Partial<AssetImpactItem> = {}): AssetImpactItem {
  return {
    symbol: "USDJPY",
    name: "US Dollar / Japanese Yen",
    group: "FX",
    score: 40,
    verdict: "TAILWIND",
    tailwind_count: 5,
    headwind_count: 1,
    verdict_id: "Tailwind",
    verdict_en: "Tailwind",
    price_eod: {
      source_symbol: "USDJPY",
      as_of: "2026-12-06",
      close: 155.25,
      chg_1d_pct: 0.35,
      chg_5d_pct: 1.1,
      chg_20d_pct: 2.8,
      range_52w_pos_pct: 78,
      atr_14: 1.4,
      sparkline_30d: [
        ["2026-11-20", 152.1],
        ["2026-12-06", 155.25]
      ]
    },
    fast_daily_bias: {
      horizon: "1-5D",
      score: 25,
      verdict: "BULLISH_1_5D",
      active_signals: 3,
      drivers: []
    },
    drivers: [],
    ...overrides
  }
}

describe("I-108 Deliverable 1: nginx cache headers & dynamic chunk error one-shot reload", () => {
  test("nginx.conf disables caching on index.html & SPA fallback while keeping immutable /assets/", () => {
    const conf = readFileSync(resolve(import.meta.dir, "../nginx.conf"), "utf8")
    expect(conf).toContain("location = /index.html")
    expect(conf).toContain('add_header Cache-Control "no-cache, no-store, must-revalidate" always;')
    expect(conf).toContain("location /assets/")
    expect(conf).toContain('add_header Cache-Control "public, immutable" always;')
    expect(conf).toContain("expires 1y;")
  })

  test("isChunkLoadError detects Vite dynamic import and chunk errors accurately", () => {
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: /assets/Foo.js"))).toBe(true)
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true)
    const namedErr = new Error("missing chunk")
    namedErr.name = "ChunkLoadError"
    expect(isChunkLoadError(namedErr)).toBe(true)
    expect(isChunkLoadError(new Error("Network timeout on /api/watch/macro"))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  test("attemptOneShotChunkReload reloads once and guards against infinite reload loops", () => {
    const store = makeMemoryStorage()
    let reloadCount = 0
    const reload = () => {
      reloadCount += 1
    }

    expect(attemptOneShotChunkReload(store, reload, 100_000)).toBe(true)
    expect(reloadCount).toBe(1)
    expect(store.getItem(CHUNK_RELOAD_STORAGE_KEY)).toBe("100000")

    expect(attemptOneShotChunkReload(store, reload, 120_000)).toBe(false)
    expect(reloadCount).toBe(1)

    expect(attemptOneShotChunkReload(store, reload, 170_000)).toBe(true)
    expect(reloadCount).toBe(2)
  })
})

describe("I-108 Deliverable 2: Auth redirect preservation, neutral loading gate, cold-load & symbol stripping", () => {
  test("buildSsoLoginUrl preserves full ?page=...&symbol=... in returnTo param", () => {
    const target = "https://watch.srikresna.tech/?page=asset_deepdive&symbol=USDJPY"
    const loginUrl = buildSsoLoginUrl(target)
    const parsed = new URL(loginUrl)
    expect(parsed.pathname).toBe("/auth/login")
    expect(parsed.searchParams.get("returnTo")).toBe(target)

    const catalogTarget = "https://watch.srikresna.tech/?page=catalog"
    const catalogLogin = new URL(buildSsoLoginUrl(catalogTarget))
    expect(catalogLogin.searchParams.get("returnTo")).toBe(catalogTarget)
  })

  test("App.tsx renders neutral full-screen loading gate before authenticated shell to eliminate unauth flash", () => {
    const appSrc = readFileSync(resolve(import.meta.dir, "App.tsx"), "utf8")
    const loadingGateIdx = appSrc.indexOf("if (bootstrapQuery.isPending && !bootstrapQuery.data)")
    const sidebarIdx = appSrc.indexOf("<AppSidebar")
    const preloadErrIdx = appSrc.indexOf("vite:preloadError")
    expect(loadingGateIdx).toBeGreaterThan(-1)
    expect(sidebarIdx).toBeGreaterThan(loadingGateIdx)
    expect(preloadErrIdx).toBeGreaterThan(-1)
    expect(appSrc).toContain("buildSsoLoginUrl()")
  })

  test("resolveWorkspaceMountKey prevents unmounting MacroWorkspace and FlowWorkspace on intra-workspace jumps", () => {
    expect(resolveWorkspaceMountKey("macro_compass")).toBe("macro")
    expect(resolveWorkspaceMountKey("macro_rates")).toBe("macro")
    expect(resolveWorkspaceMountKey("liq_global")).toBe("macro")
    expect(resolveWorkspaceMountKey("flow_cot")).toBe("flow")
    expect(resolveWorkspaceMountKey("flow_cme")).toBe("flow")
    expect(resolveWorkspaceMountKey("flow_crypto")).toBe("flow")
    expect(resolveWorkspaceMountKey("desk_plumbing")).toBe("desk")
    expect(resolveWorkspaceMountKey("desk_global_fx")).toBe("desk")
    expect(resolveWorkspaceMountKey("overview")).toBe("overview")
  })

  test("buildTerminalSearch strips &symbol=... on non-asset pages and preserves it only on asset_deepdive", () => {
    const defaults = resetCalcParams()
    expect(buildTerminalSearch("asset_deepdive", "USDJPY", defaults)).toBe("?page=asset_deepdive&symbol=USDJPY")
    expect(buildTerminalSearch("desk_plumbing", "USDJPY", defaults)).toBe("?page=desk_plumbing")
    expect(buildTerminalSearch("desk_global_fx", "USDJPY", defaults)).toBe("?page=desk_global_fx")
    expect(buildTerminalSearch("flow_crypto", "USDJPY", defaults)).toBe("?page=flow_crypto")
    expect(buildTerminalSearch("flow_cme", "USDJPY", defaults)).toBe("?page=flow_cme")
    expect(buildTerminalSearch("macro_compass", "USDJPY", defaults)).toBe("?page=macro_compass")
    expect(buildTerminalSearch("quant_matrix", "USDJPY", defaults)).toBe("?page=quant_matrix")
    expect(buildTerminalSearch("overview", "USDJPY", defaults)).toBe("")
  })
})

describe("I-108 Deliverable 3: Alert 429 exponential backoff, auth gating & fetch timeout", () => {
  test("shared alert query keys, staleTime, refetchOnWindowFocus and exponential 429 backoff", () => {
    expect(WATCH_ALERTS_HISTORY_QUERY_KEY).toEqual(["watch", "alerts", "history", "ALL"])
    expect(WATCH_ALERTS_STATUS_QUERY_KEY).toEqual(["watch", "alerts", "delivery-status"])
    expect(TOP_BAR_ALERTS_QUERY_OPTIONS.staleTime).toBe(60_000)
    expect(TOP_BAR_ALERTS_QUERY_OPTIONS.refetchOnWindowFocus).toBe(false)

    const err429 = new ApiError(429, "RateLimited", "Too Many Requests")
    const err401 = new ApiError(401, "Unauthorized", "Unauthorized")
    expect(computeAlertBackoffDelayMs(0, err429)).toBe(60_000)
    expect(computeAlertBackoffDelayMs(1, err429)).toBe(120_000)
    expect(computeAlertBackoffDelayMs(2, err429)).toBe(240_000)
    expect(computeAlertBackoffDelayMs(3, err429)).toBe(480_000)
    expect(parseRetryAfterMs("90")).toBe(90_000)
    expect(computeAlertBackoffDelayMs(0, new ApiError(429, "RateLimited", "429", 180_000))).toBe(180_000)

    expect(resolveAlertPollIntervalMs(err401, 1)).toBe(false)
    expect(resolveAlertPollIntervalMs(err429, 1)).toBe(120_000)
    expect(resolveAlertPollIntervalMs(err429, 2)).toBe(240_000)
    expect(resolveAlertPollIntervalMs(null, 0)).toBe(60_000)

    expect(shouldProbeAlertStatus(0, 60_000)).toBe(true)
    expect(computeReconnectDelayMs(0, true, 0)).toBe(60_000)
    expect(computeReconnectDelayMs(0, true, 1)).toBe(120_000)
    expect(computeReconnectDelayMs(0, true, 2)).toBe(240_000)
  })

  test("gates /api/notifications/ strictly behind isAuthenticated === true", () => {
    expect(isAuthGatedEndpointAllowed("/api/notifications/", false)).toBe(false)
    expect(isAuthGatedEndpointAllowed("/api/notifications/unread", false)).toBe(false)
    expect(isAuthGatedEndpointAllowed("/api/notifications/", true)).toBe(true)
    expect(isAuthGatedEndpointAllowed("/api/watch/bootstrap", false)).toBe(true)
  })

  test("fetchJson aborts stalled requests cleanly with ApiError(408) on timeout", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = ((_: RequestInfo | URL, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"))
        })
      })) as typeof fetch
    try {
      await expect(fetchJson("/api/watch/macro", undefined, 30)).rejects.toMatchObject({
        status: 408,
        code: "RequestTimeout"
      })
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

describe("I-108 Deliverable 4: VolSizingCard -> CrmBridgeModal -> CRO execution loop", () => {
  test("maps market dynamically by asset group and never hardcodes futures for FX or Crypto", () => {
    expect(mapWatchGroupToMarket("FX")).toBe("forex")
    expect(mapWatchGroupToMarket("FX_MAJOR")).toBe("forex")
    expect(mapWatchGroupToMarket("FX_CROSS")).toBe("forex")
    expect(mapWatchGroupToMarket("CRYPTO")).toBe("crypto")
    expect(mapWatchGroupToMarket("INDICES")).toBe("futures")
    expect(mapWatchGroupToMarket("METALS")).toBe("futures")
    expect(mapWatchGroupToMarket("ENERGY")).toBe("futures")
  })

  test("buildPrefilledSizingDraft populates all computed execution fields without empty placeholders", () => {
    const asset = makeAsset()
    const draft = buildPrefilledSizingDraft(asset, 155.25, 153.15, {
      direction: "long",
      entryPrice: 155.25,
      stopLoss: 153.15,
      riskAmount: 250,
      positionSize: 0.185,
      sizeUnit: "lots",
      contractMultiplier: 100_000,
      accountEquityAtEntry: 25_000
    })
    expect(draft.entryPrice).toBe("155.25")
    expect(draft.stopLoss).toBe("153.15")
    expect(draft.riskAmount).toBe("250")
    expect(draft.positionSize).toBe("0.185")
    expect(draft.sizeUnit).toBe("lots")
    expect(draft.contractMultiplier).toBe("100000")
    expect(draft.accountEquityAtEntry).toBe("25000")
  })

  test("resolveSnapshotDivergenceClass prevents contradictory 20D +40 + Aligned Bearish", () => {
    expect(resolveSnapshotDivergenceClass("ALIGNED_BEARISH", 40)).toBe("OPPOSING_BEARISH_FLOW")
    expect(resolveSnapshotDivergenceClass("ALIGNED_BEARISH", -40)).toBe("ALIGNED_BEARISH")
    expect(resolveSnapshotDivergenceClass("ALIGNED_BULLISH", -40)).toBe("OPPOSING_BULLISH_FLOW")
    expect(resolveSnapshotDivergenceClass("ALIGNED_BULLISH", 40)).toBe("ALIGNED_BULLISH")
    expect(resolveSnapshotDivergenceClass("ALIGNED_BEARISH", 5)).toBe("BEARISH_FLOW")
    expect(resolveSnapshotDivergenceClass("CONTRARIAN_BULLISH", 40)).toBe("CONTRARIAN_BULLISH")
    expect(resolveSnapshotDivergenceClass(null, 40)).toBeNull()
  })

  test("VolSizingCard wires 1-click Log Trade with This Sizing and Simulate in CRO -> quant_matrix", () => {
    const src = readFileSync(resolve(import.meta.dir, "components/VolSizingCard.tsx"), "utf8")
    expect(src).toContain("Catat Trade dengan Sizing Ini")
    expect(src).toContain("Log Trade with This Sizing")
    expect(src).toContain("Simulasikan di CRO →")
    expect(src).toContain("Simulate in CRO →")
    expect(src).toContain('setPage("quant_matrix")')
    expect(src).toContain("sizingPrefill={sizingPrefill}")
    expect(src).toContain("sizing.projectedBookHeatPct >= 4")
  })

  test("enforces <= 650 LOC, zero comments, and zero Recharts Fragments across all owned files", () => {
    const ownedFiles = [
      resolve(import.meta.dir, "App.tsx"),
      resolve(import.meta.dir, "context/TerminalContext.tsx"),
      resolve(import.meta.dir, "context/terminalCalcHelpers.ts"),
      resolve(import.meta.dir, "components/TopCommandBar.tsx"),
      resolve(import.meta.dir, "hooks/useWatchStream.ts"),
      resolve(import.meta.dir, "lib/apiClient.ts"),
      resolve(import.meta.dir, "components/CrmBridgeActions.tsx"),
      resolve(import.meta.dir, "components/VolSizingCard.tsx"),
      resolve(import.meta.dir, "AppI108ShellSizing.test.tsx")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g

    for (const filePath of ownedFiles) {
      const content = readFileSync(filePath, "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})
