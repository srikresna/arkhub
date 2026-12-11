import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Option } from "effect"
import { computePasswordAuthEnabled } from "./config"
import { getAuthCapabilities, resolvePasskeyRpId } from "./auth"
import {
  clampPreviewDateRange,
  computePreviewCutoffDate,
  ensurePreviewSnapshots,
  PREVIEW_DELAY_DAYS
} from "./watchPreview"
import { watchPreviewRoutes } from "../routes/watchPreview"

describe("passwordless auth zero-lockout config", () => {
  test("enables password fallback only when no passwordless provider is configured and not explicitly disabled", () => {
    expect(
      computePasswordAuthEnabled({
        authDisablePassword: false,
        discordOAuthEnabled: false,
        emailOtpEnabled: false
      })
    ).toBe(true)
  })

  test("disables password auth automatically when Discord OAuth is enabled", () => {
    expect(
      computePasswordAuthEnabled({
        authDisablePassword: false,
        discordOAuthEnabled: true,
        emailOtpEnabled: false
      })
    ).toBe(false)
  })

  test("disables password auth automatically when Resend Email OTP is enabled", () => {
    expect(
      computePasswordAuthEnabled({
        authDisablePassword: false,
        discordOAuthEnabled: false,
        emailOtpEnabled: true
      })
    ).toBe(false)
  })

  test("disables password auth when both Discord and Email OTP are enabled", () => {
    expect(
      computePasswordAuthEnabled({
        authDisablePassword: false,
        discordOAuthEnabled: true,
        emailOtpEnabled: true
      })
    ).toBe(false)
  })

  test("disables password auth when AUTH_DISABLE_PASSWORD is true even with no providers", () => {
    expect(
      computePasswordAuthEnabled({
        authDisablePassword: true,
        discordOAuthEnabled: false,
        emailOtpEnabled: false
      })
    ).toBe(false)
  })
})

describe("auth capabilities and passkey rpID", () => {
  test("getAuthCapabilities returns exact capability shape", () => {
    const caps = getAuthCapabilities({
      discordOAuthEnabled: true,
      emailOtpEnabled: false,
      passwordAuthEnabled: false
    })
    expect(caps).toEqual({
      discord: true,
      emailOtp: false,
      passkey: true,
      password: false
    })

    const fallbackCaps = getAuthCapabilities({
      discordOAuthEnabled: false,
      emailOtpEnabled: false,
      passwordAuthEnabled: true
    })
    expect(fallbackCaps).toEqual({
      discord: false,
      emailOtp: false,
      passkey: true,
      password: true
    })
  })

  test("resolvePasskeyRpId strips leading dot from cookieDomain and falls back to webUrl hostname", () => {
    expect(resolvePasskeyRpId(Option.some(".srikresna.tech"), "https://ark.srikresna.tech")).toBe(
      "srikresna.tech"
    )
    expect(resolvePasskeyRpId(Option.some("srikresna.tech"), "https://ark.srikresna.tech")).toBe(
      "srikresna.tech"
    )
    expect(resolvePasskeyRpId(Option.none(), "https://ark.srikresna.tech")).toBe(
      "ark.srikresna.tech"
    )
    expect(resolvePasskeyRpId(Option.none(), "http://localhost:5173")).toBe("localhost")
    expect(resolvePasskeyRpId(Option.none(), "not-a-url")).toBe("localhost")
  })
})

describe("terminal preview 45-day cutoff and isolation", () => {
  test("PREVIEW_DELAY_DAYS is 45 and computePreviewCutoffDate subtracts exactly 45 days", () => {
    expect(PREVIEW_DELAY_DAYS).toBe(45)
    const fixedNow = Date.UTC(2026, 4, 15, 12, 0, 0)
    expect(computePreviewCutoffDate(fixedNow)).toBe("2026-03-31")
  })

  test("clampPreviewDateRange enforces strict 45-day upper bound", () => {
    const cutoff = "2026-03-31"
    expect(clampPreviewDateRange("2026-01-01", null, cutoff)).toEqual({
      from: "2026-01-01",
      to: "2026-03-31"
    })
    expect(clampPreviewDateRange("2026-01-01", "2026-05-10", cutoff)).toEqual({
      from: "2026-01-01",
      to: "2026-03-31"
    })
    expect(clampPreviewDateRange("2026-01-01", "2026-02-15", cutoff)).toEqual({
      from: "2026-01-01",
      to: "2026-02-15"
    })
    expect(clampPreviewDateRange("2026-04-20", "2026-05-01", cutoff)).toEqual({
      from: "2026-03-31",
      to: "2026-03-31"
    })
  })

  test("ensurePreviewSnapshots seeds once when empty and never overwrites existing frozen snapshots", async () => {
    const inserted: unknown[] = []
    let existingRows: { readonly frozenAsOf: string }[] = []
    const sourceSnapshots = [
      { key: "regime", payloadJson: { score: 42 } },
      { key: "assets:impact", payloadJson: { assets: [] } }
    ]

    const mockDb = {
      select: (fields?: Record<string, unknown>) => ({
        from: () => {
          if (fields && "frozenAsOf" in fields) {
            return {
              limit: async () => existingRows
            }
          }
          return Promise.resolve(sourceSnapshots)
        }
      }),
      insert: () => ({
        values: (rows: unknown[]) => ({
          onConflictDoNothing: async () => {
            inserted.push(...rows)
          }
        })
      })
    } as unknown as Parameters<typeof ensurePreviewSnapshots>[0]

    const first = await ensurePreviewSnapshots(mockDb)
    expect(first.seeded).toBe(true)
    expect(first.count).toBe(2)
    expect(inserted.length).toBe(2)

    existingRows = [{ frozenAsOf: first.frozenAsOf }]
    const second = await ensurePreviewSnapshots(mockDb)
    expect(second.seeded).toBe(false)
    expect(second.count).toBe(0)
    expect(second.frozenAsOf).toBe(first.frozenAsOf)
    expect(inserted.length).toBe(2)
  })

  test("watchPreviewRoutes exposes only read-only GET endpoints under /api/watch/preview", () => {
    const routes = watchPreviewRoutes.routes
    expect(routes.length).toBeGreaterThanOrEqual(15)
    for (const r of routes) {
      expect(r.method).toBe("GET")
      expect(r.path.startsWith("/api/watch/preview/")).toBe(true)
    }
    const paths = new Set(routes.map((r) => r.path))
    expect(paths.has("/api/watch/preview/bootstrap")).toBe(true)
    expect(paths.has("/api/watch/preview/impact")).toBe(true)
    expect(paths.has("/api/watch/preview/macro")).toBe(true)
    expect(paths.has("/api/watch/preview/flow/:domain")).toBe(true)
    expect(paths.has("/api/watch/preview/lineage/pillar/:pillar")).toBe(true)
    expect(paths.has("/api/watch/preview/series/:seriesId")).toBe(true)
    expect(paths.has("/api/watch/preview/series-batch")).toBe(true)
    expect(paths.has("/api/watch/preview/series/batch")).toBe(true)
    expect(paths.has("/api/watch/preview/catalog")).toBe(true)
    expect(paths.has("/api/watch/preview/audit")).toBe(true)
    expect(paths.has("/api/watch/preview/research")).toBe(true)
    expect(paths.has("/api/watch/preview/news")).toBe(true)
    expect(paths.has("/api/watch/preview/quant/:key")).toBe(true)
    expect(paths.has("/api/watch/preview/quant/workbench")).toBe(true)
  })

  test("preview services have zero references to personal, CRM, alert, or token tables", () => {
    const previewSrc =
      readFileSync(join(import.meta.dir, "watchPreview.ts"), "utf8") +
      "\n" +
      readFileSync(join(import.meta.dir, "watchPreviewFlow.ts"), "utf8") +
      "\n" +
      readFileSync(join(import.meta.dir, "watchPreviewQuant.ts"), "utf8")

    const forbiddenTokens = [
      "tradeJournals",
      "trade_journals",
      "tradingPlans",
      "trading_plans",
      "watchAlertRules",
      "watch_alert_rules",
      "watchAlertHistory",
      "watch_alert_history",
      "watchAlertReads",
      "watch_alert_reads",
      "watchUserPreferences",
      "watch_user_preferences",
      "watchApiTokens",
      "watch_api_tokens",
      "from(users)"
    ]
    for (const token of forbiddenTokens) {
      expect(previewSrc.includes(token)).toBe(false)
    }
  })
})
