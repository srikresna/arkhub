import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  detectPreviewFromLocation,
  enterPreviewMode,
  exitPreviewMode,
  isTerminalPreviewMode,
  PREVIEW_MODE_STORAGE_KEY,
  PreviewModeError,
  rewriteWatchUrlForPreview,
  stripPreviewFromUrl
} from "@/lib/previewMode"
import { crmApi, watchApi, watchI101Api } from "@/lib/api"

function makeMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    }
  }
}

describe("Interactive Preview Mode detection & persistence", () => {
  test("detects ?preview=1, ?preview=true, and /preview paths accurately", () => {
    expect(detectPreviewFromLocation({ pathname: "/", search: "?preview=1" })).toBe(true)
    expect(detectPreviewFromLocation({ pathname: "/", search: "?page=macro_compass&preview=1" })).toBe(true)
    expect(detectPreviewFromLocation({ pathname: "/", search: "?preview=true" })).toBe(true)
    expect(detectPreviewFromLocation({ pathname: "/preview", search: "" })).toBe(true)
    expect(detectPreviewFromLocation({ pathname: "/preview/macro", search: "" })).toBe(true)
    expect(detectPreviewFromLocation({ pathname: "/", search: "" })).toBe(false)
    expect(detectPreviewFromLocation({ pathname: "/", search: "?preview=0" })).toBe(false)
    expect(detectPreviewFromLocation({ pathname: "/app", search: "?page=overview" })).toBe(false)
  })

  test("latches preview mode in storage on detection and toggles cleanly via enter/exit", () => {
    const store = makeMemoryStorage()
    expect(isTerminalPreviewMode(store, { pathname: "/", search: "" })).toBe(false)

    expect(isTerminalPreviewMode(store, { pathname: "/", search: "?preview=1" })).toBe(true)
    expect(store.getItem(PREVIEW_MODE_STORAGE_KEY)).toBe("1")
    expect(isTerminalPreviewMode(store, { pathname: "/", search: "" })).toBe(true)

    exitPreviewMode(store)
    expect(store.getItem(PREVIEW_MODE_STORAGE_KEY)).toBeNull()
    expect(isTerminalPreviewMode(store, { pathname: "/", search: "" })).toBe(false)

    enterPreviewMode(store)
    expect(isTerminalPreviewMode(store, { pathname: "/", search: "" })).toBe(true)
  })

  test("stripPreviewFromUrl removes preview query and /preview path segment for SSO returnTo", () => {
    expect(stripPreviewFromUrl("https://watch.srikresna.tech/?preview=1&page=macro_compass")).toBe(
      "https://watch.srikresna.tech/?page=macro_compass"
    )
    expect(stripPreviewFromUrl("https://watch.srikresna.tech/preview?page=flow_cot")).toBe(
      "https://watch.srikresna.tech/?page=flow_cot"
    )
    expect(stripPreviewFromUrl("https://watch.srikresna.tech/preview/")).toBe(
      "https://watch.srikresna.tech/"
    )
  })
})

describe("Interactive Preview Mode URL rewriting & API guardrails", () => {
  test("rewrites /api/watch/* URLs to /api/watch/preview/* when preview mode is active", () => {
    expect(rewriteWatchUrlForPreview("/api/watch/bootstrap", true)).toBe("/api/watch/preview/bootstrap")
    expect(rewriteWatchUrlForPreview("/api/watch/macro", true)).toBe("/api/watch/preview/macro")
    expect(rewriteWatchUrlForPreview("/api/watch/series/batch?ids=FRED:DFII10&range=1Y", true)).toBe(
      "/api/watch/preview/series/batch?ids=FRED:DFII10&range=1Y"
    )
    expect(rewriteWatchUrlForPreview("/api/watch/quant/workbench", true)).toBe(
      "/api/watch/preview/quant/workbench"
    )
    expect(rewriteWatchUrlForPreview("/api/watch/preview/bootstrap", true)).toBe(
      "/api/watch/preview/bootstrap"
    )
    expect(rewriteWatchUrlForPreview("/api/watch/bootstrap", false)).toBe("/api/watch/bootstrap")
    expect(rewriteWatchUrlForPreview("/api/quant/v1/series?ids=XAUUSD", true)).toBe(
      "/api/quant/v1/series?ids=XAUUSD"
    )
  })

  test("blocks mutations with PreviewModeError and returns safe defaults for personal reads", async () => {
    const prevWindow = globalThis.window
    const prevFetch = globalThis.fetch
    const store = makeMemoryStorage()
    const fetchedUrls: string[] = []
    store.setItem(PREVIEW_MODE_STORAGE_KEY, "1")

    Object.defineProperty(globalThis, "window", {
      value: {
        sessionStorage: store,
        location: { pathname: "/", search: "?preview=1", href: "https://watch.srikresna.tech/?preview=1" },
        dispatchEvent: () => true
      },
      configurable: true
    })

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      fetchedUrls.push(String(input))
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    }) as typeof fetch

    try {
      await watchApi.bootstrap()
      await watchApi.macro()
      await watchI101Api.decisionSheet()
      expect(fetchedUrls).toEqual([
        "/api/watch/preview/bootstrap",
        "/api/watch/preview/macro",
        "/api/watch/preview/decision-sheet"
      ])

      const history = await watchApi.alertsHistory()
      expect(history).toEqual({ items: [], unreadCount: 0 })
      const rules = await watchApi.alertRules()
      expect(rules).toEqual({ rules: [] })
      const status = await watchApi.alertDeliveryStatus()
      expect(status.channels).toEqual([])
      const tokens = await watchApi.quantTokens()
      expect(tokens).toEqual({ tokens: [] })
      const plans = await crmApi.listMyPlans()
      expect(plans.plans).toEqual([])
      const journal = await crmApi.listJournal()
      expect(journal.trades).toEqual([])

      await expect(watchApi.markAlertsRead({ all: true })).rejects.toBeInstanceOf(PreviewModeError)
      await expect(watchApi.testAlertDelivery("telegram")).rejects.toThrow("Live Desk Access Required")
      await expect(watchApi.createQuantToken({ name: "test" })).rejects.toBeInstanceOf(PreviewModeError)
      await expect(watchI101Api.croPortfolioRisk({})).rejects.toBeInstanceOf(PreviewModeError)
      await expect(
        crmApi.createPlan({
          periodType: "daily",
          assetClass: "forex",
          symbol: "EURUSD",
          bias: "bullish",
          narrative: "Test"
        })
      ).rejects.toBeInstanceOf(PreviewModeError)
      await expect(
        crmApi.createTrade({
          assetClass: "forex",
          symbol: "EURUSD",
          direction: "long",
          metadata: {}
        })
      ).rejects.toBeInstanceOf(PreviewModeError)
    } finally {
      globalThis.fetch = prevFetch
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window
      } else {
        Object.defineProperty(globalThis, "window", { value: prevWindow, configurable: true })
      }
    }
  })
})

describe("Zero-comment, <= 650 LOC, and institutional framing compliance", () => {
  test("all preview mode and passwordless auth files contain zero comments, <= 650 LOC, and institutional framing", () => {
    const files = [
      resolve(import.meta.dir, "previewMode.ts"),
      resolve(import.meta.dir, "previewMode.test.ts"),
      resolve(import.meta.dir, "apiClient.ts"),
      resolve(import.meta.dir, "apiI101.ts"),
      resolve(import.meta.dir, "../components/PreviewModeBanner.tsx"),
      resolve(import.meta.dir, "../hooks/useWatchStream.ts"),
      resolve(import.meta.dir, "../App.tsx"),
      resolve(import.meta.dir, "../../../web/src/lib/api.ts"),
      resolve(import.meta.dir, "../../../web/src/lib/api/auth.ts"),
      resolve(import.meta.dir, "../../../web/src/pages/AuthPage.tsx"),
      resolve(import.meta.dir, "../../../web/src/pages/SettingsPage.tsx"),
      resolve(import.meta.dir, "../../../web/src/pages/LandingPage.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/auth/AuthEditorialAside.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/settings/PasskeyManagerCard.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/settings/SmartRemindersCard.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/settings/TraderIdentityCard.tsx"),
      resolve(import.meta.dir, "../../../web/src/components/settings/WorkspacePreferencesCard.tsx")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const forbiddenRe = /portfolio\s+demo/i

    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8")
      const lines = content.split("\n").length
      expect(lines).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(forbiddenRe.test(content)).toBe(false)
    }
  })
})
