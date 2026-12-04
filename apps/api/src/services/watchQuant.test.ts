import { describe, expect, test } from "bun:test"
import { Cause, Effect, Exit } from "effect"
import { DbService } from "@phark/db"
import { computeCrossAssetQuant } from "@phark/shared"
import {
  createWatchAlertRule,
  detectIngestAlertEvents,
  getWatchAlertHistory,
  markWatchAlertsRead,
  MAX_ALERT_RULES_PER_USER,
  resolveAlertReadAtForUser,
  selectCountdownAlertsToFire,
  updateWatchAlertRule
} from "./watchAlerts"
import {
  buildDiscordAlertPayload,
  deliverWatchAlert,
  escapeTelegramHtml,
  formatTelegramAlertMessage,
  getAlertDeliveryStatus,
  isAllowedDiscordWebhookUrl
} from "./watchAlertDelivery"
import { writeSeriesParquet } from "./parquetWriter"
import {
  assertQuantApiScope,
  buildWatchQuantLedgerFromSnapshot,
  createWatchApiToken,
  enrichCorrelationWithDiagnostics2025,
  extractCurrentPillarVector,
  getWatchQuantLedger,
  MAX_ACTIVE_API_TOKENS_PER_USER,
  parseQuantV1Ids,
  postWatchQuantAnalogues,
  resolveLeadLagSeriesCandidates,
  validateQuantApiScopes
} from "./watchQuant"
import { safeDecodeSeriesId } from "./watchSql"

describe("watchAlerts ingest detection", () => {
  test("detects regime shift, risk gate flip, cash-drain activation, and custom asset score cross rules", () => {
    const events = detectIngestAlertEvents({
      previousSnapshots: {
        regime: {
          regime_label: "RISK_ON",
          quadrant: "GOLDILOCKS",
          regime_score: 0.35,
          risk_gates: {
            ebp_tail_risk_guard: false,
            sofr_scarcity_risk_gate: false
          },
          liquidity_plumbing: {
            cash_drain_alert: false
          }
        },
        "assets:impact": {
          assets: [
            { symbol: "XAUUSD", score: 24, verdict: "NEUTRAL", crypto_risk_context: null },
            { symbol: "BTCUSD", score: 10, verdict: "NEUTRAL", crypto_risk_context: { veto_active: false } }
          ]
        }
      },
      nextSnapshots: {
        regime: {
          regime_label: "RISK_OFF",
          quadrant: "STAGFLATION",
          regime_score: -0.45,
          risk_gates: {
            ebp_tail_risk_guard: true,
            sofr_scarcity_risk_gate: false
          },
          liquidity_plumbing: {
            cash_drain_alert: true
          }
        },
        "assets:impact": {
          assets: [
            { symbol: "XAUUSD", score: 38, verdict: "TAILWIND", crypto_risk_context: null },
            { symbol: "BTCUSD", score: -25, verdict: "HEADWIND", crypto_risk_context: { veto_active: true } }
          ]
        }
      },
      activeRules: [
        {
          id: "r1",
          userId: "u1",
          name: "Gold Breakout",
          ruleType: "ASSET_SCORE_CROSS",
          symbol: "XAUUSD",
          direction: "above",
          threshold: 30,
          channel: "all",
          enabled: true,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ]
    })

    const types = events.map((e) => e.eventType)
    expect(types).toContain("REGIME_SHIFT")
    expect(types).toContain("RISK_GATE_FLIP")
    expect(types).toContain("ASSET_SCORE_CROSS")
    expect(events.some((e) => e.title.includes("Cash-Drain"))).toBe(true)
    expect(events.some((e) => e.title.includes("RQ-03") && e.symbol === "BTCUSD")).toBe(true)
    const userRuleAlert = events.find((e) => e.userId === "u1")
    expect(userRuleAlert?.deliveredChannels).toEqual(["in_app", "telegram", "discord"])
  })
})

describe("parquetWriter and quant v1 helpers", () => {
  test("writes valid PAR1 binary header and footer for both non-empty and empty rows", () => {
    const buf = writeSeriesParquet([
      {
        seriesId: "FRED:DGS10",
        ts: "2025-02-03",
        vintageTs: "realtime",
        value: 4.52,
        source: "fred",
        releaseTs: "2025-02-04"
      }
    ])
    expect(new TextDecoder().decode(buf.slice(0, 4))).toBe("PAR1")
    expect(new TextDecoder().decode(buf.slice(buf.length - 4))).toBe("PAR1")

    const emptyBuf = writeSeriesParquet([])
    expect(new TextDecoder().decode(emptyBuf.slice(0, 4))).toBe("PAR1")
    expect(new TextDecoder().decode(emptyBuf.slice(emptyBuf.length - 4))).toBe("PAR1")
  })

  test("deduplicates and decodes quant v1 ids", () => {
    expect(parseQuantV1Ids("FRED%3ADGS10, PRICE:XAUUSD, FRED:DGS10")).toEqual([
      "FRED:DGS10",
      "PRICE:XAUUSD"
    ])
  })
})

describe("watchAlertDelivery status, formatting, and graceful failure handling", () => {
  test("reports status using WATCH_* overrides and shared fallbacks without leaking secrets", () => {
    const none = getAlertDeliveryStatus({})
    expect(none).toEqual({
      telegramConfigured: false,
      discordConfigured: false,
      channels: ["in_app"]
    })

    const shared = getAlertDeliveryStatus({
      TELEGRAM_BOT_TOKEN: "12345:secret-token",
      TELEGRAM_CHAT_ID: "-100999",
      DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1/abc"
    })
    expect(shared).toEqual({
      telegramConfigured: true,
      discordConfigured: true,
      channels: ["in_app", "telegram", "discord"]
    })
    expect(JSON.stringify(shared)).not.toContain("secret-token")
    expect(JSON.stringify(shared)).not.toContain("discord.com")

    const watchOnly = getAlertDeliveryStatus({
      WATCH_TELEGRAM_BOT_TOKEN: "watch-token",
      WATCH_TELEGRAM_CHAT_ID: "42",
      DISCORD_WEBHOOK_URL: "not-a-url"
    })
    expect(watchOnly).toEqual({
      telegramConfigured: true,
      discordConfigured: false,
      channels: ["in_app", "telegram"]
    })
  })

  test("formats Telegram HTML with entity escaping and Discord Embed payloads cleanly", () => {
    const html = formatTelegramAlertMessage({
      channel: "telegram",
      title: "XAUUSD_BREAKOUT <Alert> & Risk",
      detail: "Score crossed > +35 & < +50 on macro shift",
      severity: "critical",
      symbol: "XAU<USD>&1",
      eventType: "ASSET_SCORE_CROSS"
    })
    expect(html).toContain("<b>[CRITICAL] ΦARK Watch · XAUUSD_BREAKOUT &lt;Alert&gt; &amp; Risk</b>")
    expect(html).toContain("<code>ASSET_SCORE_CROSS</code>")
    expect(html).toContain("<code>XAU&lt;USD&gt;&amp;1</code>")
    expect(html).toContain("Score crossed &gt; +35 &amp; &lt; +50 on macro shift")
    expect(escapeTelegramHtml("a<b>c&d")).toBe("a&lt;b&gt;c&amp;d")

    expect(isAllowedDiscordWebhookUrl("https://discord.com/api/webhooks/123/abc-DEF_1")).toBe(true)
    expect(isAllowedDiscordWebhookUrl("https://discordapp.com/api/webhooks/123/abc")).toBe(true)
    expect(isAllowedDiscordWebhookUrl("http://discord.com/api/webhooks/123/abc")).toBe(false)
    expect(isAllowedDiscordWebhookUrl("https://evil.example/api/webhooks/123/abc")).toBe(false)
    expect(isAllowedDiscordWebhookUrl("https://127.0.0.1/api/webhooks/123/abc")).toBe(false)
    expect(isAllowedDiscordWebhookUrl("https://discord.com:8443/api/webhooks/123/abc")).toBe(false)
    expect(isAllowedDiscordWebhookUrl("https://user:pass@discord.com/api/webhooks/123/abc")).toBe(false)

    const discord = buildDiscordAlertPayload({
      channel: "discord",
      title: "Regime Shift",
      detail: "Moved to STAGFLATION",
      severity: "warn",
      symbol: null,
      eventType: "REGIME_SHIFT"
    }) as { readonly username: string; readonly embeds: readonly Record<string, unknown>[] }
    expect(discord.username).toBe("ΦARK Watch Alerts")
    expect(discord.embeds.length).toBe(1)
    expect(discord.embeds[0]!.color).toBe(0xf59e0b)
  })

  test("delivers on HTTP 2xx and handles HTTP failures and network timeouts gracefully", async () => {
    const env = {
      WATCH_TELEGRAM_BOT_TOKEN: "bot-secret-999",
      WATCH_TELEGRAM_CHAT_ID: "98765",
      WATCH_DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/123/secret-hook"
    }

    const calls: { readonly url: string; readonly method: string }[] = []
    const okFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
      calls.push({ url, method: init?.method ?? "GET" })
      if (url.includes("api.telegram.org")) {
        const parsedBody = JSON.parse(String(init?.body ?? "{}")) as { readonly parse_mode?: string }
        expect(parsedBody.parse_mode).toBe("HTML")
        return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 })
      }
      return new Response(null, { status: 204 })
    }) as typeof fetch

    const okRes = await deliverWatchAlert(
      {
        channel: "all",
        title: "Test Ping",
        detail: "All channels check",
        severity: "info",
        symbol: "XAUUSD",
        eventType: "TEST_DELIVERY"
      },
      { env, fetchImpl: okFetch }
    )
    expect(okRes.deliveredChannels).toEqual(["in_app", "telegram", "discord"])
    expect(okRes.errors).toEqual([])
    expect(calls.length).toBe(2)

    const partialFailFetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes("api.telegram.org")) {
        return new Response("Internal Error", { status: 500 })
      }
      throw new Error("Connection failed to https://discord.com/api/webhooks/123/secret-hook")
    }) as typeof fetch

    const failRes = await deliverWatchAlert(
      {
        channel: "all",
        title: "Failure Check",
        detail: "Should not throw",
        severity: "critical",
        symbol: "BTCUSD",
        eventType: "RISK_GATE_FLIP"
      },
      { env, fetchImpl: partialFailFetch }
    )
    expect(failRes.deliveredChannels).toEqual(["in_app"])
    expect(failRes.errors.length).toBe(2)
    expect(JSON.stringify(failRes.errors)).not.toContain("bot-secret-999")
    expect(JSON.stringify(failRes.errors)).not.toContain("secret-hook")

    const unconfiguredRes = await deliverWatchAlert(
      {
        channel: "telegram",
        title: "No Env",
        detail: "Missing creds",
        severity: "info",
        symbol: null,
        eventType: "TEST_DELIVERY"
      },
      { env: {} }
    )
    expect(unconfiguredRes.deliveredChannels).toEqual(["in_app"])
    expect(unconfiguredRes.errors.length).toBe(1)
    expect(unconfiguredRes.errors[0]!.channel).toBe("telegram")
  })
})

describe("EVENT_COUNTDOWN selection and 18h deduplication", () => {
  test("triggers only for upcoming HIGH-impact US events within threshold and deduplicates within 18h", () => {
    const nowMs = Date.parse("2026-05-01T11:30:00Z")
    const calendarRows = [
      {
        entityKey: "US_CPI",
        recordTs: "2026-05-01T12:30:00Z",
        subKey: "cpi",
        payloadJson: {
          event_uid: "ev_cpi_20260501",
          name: "US CPI YoY",
          country: "US",
          importance: "HIGH",
          ts_utc: "2026-05-01T12:30:00Z",
          consensus: "2.8%",
          previous: "2.9%"
        }
      },
      {
        entityKey: "US_FOMC",
        recordTs: "2026-05-01T18:00:00Z",
        subKey: "fomc",
        payloadJson: {
          event_uid: "ev_fomc_20260501",
          name: "FOMC Rate Decision",
          country: "US",
          importance: "HIGH",
          ts_utc: "2026-05-01T18:00:00Z"
        }
      },
      {
        entityKey: "EU_CPI",
        recordTs: "2026-05-01T12:00:00Z",
        subKey: "eu",
        payloadJson: {
          event_uid: "ev_eu_cpi",
          name: "Eurozone CPI",
          country: "EU",
          importance: "HIGH",
          ts_utc: "2026-05-01T12:00:00Z"
        }
      },
      {
        entityKey: "US_MED",
        recordTs: "2026-05-01T12:15:00Z",
        subKey: "med",
        payloadJson: {
          event_uid: "ev_us_med",
          name: "US Wholesale Inventories",
          country: "US",
          importance: "MEDIUM",
          ts_utc: "2026-05-01T12:15:00Z"
        }
      }
    ]

    const rules = [
      {
        id: "rc1",
        userId: "u1",
        name: "Macro Pre-Release",
        ruleType: "EVENT_COUNTDOWN" as const,
        symbol: null,
        direction: "above" as const,
        threshold: null,
        channel: "telegram" as const,
        enabled: true,
        createdAt: new Date(nowMs - 86_400_000),
        updatedAt: new Date(nowMs - 86_400_000)
      },
      {
        id: "rc2",
        userId: "u2",
        name: "Early FOMC Radar",
        ruleType: "EVENT_COUNTDOWN" as const,
        symbol: "XAUUSD",
        direction: "above" as const,
        threshold: 8,
        channel: "discord" as const,
        enabled: true,
        createdAt: new Date(nowMs - 86_400_000),
        updatedAt: new Date(nowMs - 86_400_000)
      }
    ]

    const recentHistory = [
      {
        userId: "u1",
        eventType: "EVENT_COUNTDOWN",
        detail: 'Upcoming HIGH-impact US event "US CPI YoY" scheduled. [event:ev_cpi_20260501]',
        createdAt: new Date(nowMs - 2 * 3_600_000)
      },
      {
        userId: "u2",
        eventType: "EVENT_COUNTDOWN",
        detail: 'Old notice [event:ev_cpi_20260501]',
        createdAt: new Date(nowMs - 20 * 3_600_000)
      }
    ]

    const alerts = selectCountdownAlertsToFire({
      calendarRows,
      rules,
      recentHistory,
      nowMs
    })

    expect(alerts.some((a) => a.userId === "u1")).toBe(false)
    expect(alerts.filter((a) => a.userId === "u2").map((a) => a.eventKey)).toEqual([
      "ev_cpi_20260501",
      "ev_fomc_20260501"
    ])
    expect(alerts[0]!.channel).toBe("discord")
    expect(alerts[0]!.detail).toContain("[event:ev_cpi_20260501]")

    const earningsIgnored = selectCountdownAlertsToFire({
      calendarRows: [
        {
          entityKey: "AAPL",
          recordTs: "2026-05-01T12:00:00Z",
          subKey: "earnings_calendar",
          payloadJson: {
            name: "AAPL Earnings",
            country: "US",
            importance: "HIGH",
            ts_utc: "2026-05-01T12:00:00Z"
          }
        },
        {
          entityKey: "MSFT",
          recordTs: "2026-05-01T12:10:00Z",
          subKey: "other",
          payloadJson: {
            kind: "earnings",
            name: "MSFT Earnings",
            country: "US",
            importance: "HIGH",
            ts_utc: "2026-05-01T12:10:00Z"
          }
        }
      ],
      rules,
      recentHistory: [],
      nowMs
    })
    expect(earningsIgnored.length).toBe(0)
  })
})

describe("lead-lag aliases and diagnostics_2025 correlation enrichment", () => {
  test("resolves asset symbols and macro aliases cleanly", () => {
    expect(resolveLeadLagSeriesCandidates("XAUUSD")).toEqual(["PRICE:XAUUSD", "XAUUSD"])
    expect(resolveLeadLagSeriesCandidates("FRED:DFII10")).toEqual(["FRED:DFII10"])
    expect(resolveLeadLagSeriesCandidates("dxy_daily")).toEqual(["PRICE:DXY", "FRED:DTWEXBGS"])
    expect(resolveLeadLagSeriesCandidates("real_yield_10y")).toEqual(["FRED:DFII10"])
  })

  test("attaches bsadf and fxHedgeRebalancing and replaces goldParadox proxy with real PSY BSADF", () => {
    const base = computeCrossAssetQuant({})
    const enriched = enrichCorrelationWithDiagnostics2025(
      base,
      {
        bsadf: {
          XAUUSD: {
            symbol: "XAUUSD",
            bsadfStat: 2.84,
            criticalValue95: 2.15,
            explosive: true
          },
          ES1: {
            symbol: "ES1",
            bsadfStat: 1.12,
            criticalValue95: 2.15,
            explosive: false
          }
        },
        fxHedgeRebalancing: {
          regime: "HEDGE_REBALANCING",
          dxyReturn20dPct: -2.4
        }
      },
      "2026-05-01T00:00:00Z"
    )

    expect(enriched.goldSafeHavenParadox.bsadfSource).toBe("psy_2015")
    expect(enriched.goldSafeHavenParadox.bsadfProxyXau).toBe(2.84)
    expect(enriched.goldSafeHavenParadox.bsadfXauStat).toBe(2.84)
    expect(enriched.goldSafeHavenParadox.bsadfXauCv95).toBe(2.15)
    expect(enriched.goldSafeHavenParadox.bsadfXauExplosive).toBe(true)
    expect(enriched.goldSafeHavenParadox.bsadfProxyEs1).toBe(1.12)
    expect(enriched.goldSafeHavenParadox.bsadfEs1Cv95).toBe(2.15)
    expect(enriched.goldSafeHavenParadox.bsadfEs1Explosive).toBe(false)
    expect(enriched.bsadf).not.toBeNull()
    expect(enriched.fxHedgeRebalancing).toEqual({
      regime: "HEDGE_REBALANCING",
      dxyReturn20dPct: -2.4
    })
    expect(enriched.diagnostics2025AsOfUtc).toBe("2026-05-01T00:00:00Z")
  })

  test("reconciles goldSafeHavenParadox status, severity, GSADF fields across EXPLOSIVE_PARADOX, CO_MOVING, and NORMAL", () => {
    const base = computeCrossAssetQuant({})
    const withCorr = {
      ...base,
      goldSafeHavenParadox: {
        ...base.goldSafeHavenParadox,
        corrXauEs1_60d: 0.34
      }
    }

    const explosive = enrichCorrelationWithDiagnostics2025(
      withCorr,
      {
        bsadf: {
          XAUUSD: {
            symbol: "XAUUSD",
            bsadf_stat: 2.91,
            critical_value_95: 2.15,
            gsadf_stat: 3.42,
            gsadf_critical_value_95: 2.45,
            explosive: true
          }
        }
      },
      "2026-05-02T00:00:00Z"
    )
    expect(explosive.goldSafeHavenParadox.status).toBe("EXPLOSIVE_PARADOX")
    expect(explosive.goldSafeHavenParadox.paradoxActive).toBe(true)
    expect(explosive.goldSafeHavenParadox.severity).toBe("PARADOX")
    expect(explosive.goldSafeHavenParadox.bsadfXauGsadfStat).toBe(3.42)
    expect(explosive.goldSafeHavenParadox.bsadfXauGsadfCv95).toBe(2.45)

    const coMoving = enrichCorrelationWithDiagnostics2025(
      withCorr,
      {
        bsadf: {
          XAUUSD: {
            symbol: "XAUUSD",
            bsadf_stat: 1.05,
            critical_value_95: 2.15,
            gsadf_stat: 1.4,
            gsadf_critical_value_95: 2.45,
            explosive: false
          }
        },
        gold_paradox: {
          etf_vs_cot_diverging: false
        }
      },
      "2026-05-02T00:00:00Z"
    )
    expect(coMoving.goldSafeHavenParadox.status).toBe("CO_MOVING")
    expect(coMoving.goldSafeHavenParadox.paradoxActive).toBe(false)
    expect(coMoving.goldSafeHavenParadox.severity).toBe("WATCH")

    const normal = enrichCorrelationWithDiagnostics2025(
      {
        ...base,
        goldSafeHavenParadox: {
          ...base.goldSafeHavenParadox,
          corrXauEs1_60d: 0.12
        }
      },
      {
        bsadf: {
          XAUUSD: {
            symbol: "XAUUSD",
            bsadf_stat: 2.91,
            critical_value_95: 2.15,
            explosive: true
          }
        }
      },
      "2026-05-02T00:00:00Z"
    )
    expect(normal.goldSafeHavenParadox.status).toBe("NORMAL")
    expect(normal.goldSafeHavenParadox.paradoxActive).toBe(false)
    expect(normal.goldSafeHavenParadox.severity).toBe("NORMAL")

    const pyKeyed = enrichCorrelationWithDiagnostics2025(
      base,
      {
        bsadf: {
          XAUUSD: { symbol: "XAUUSD", bsadfStat: 2.8, criticalValue95: 2.1, explosive: true }
        },
        goldEquityParadox: {
          corr60dXauEs1: 0.42,
          etfVsCotDiverging: true
        }
      },
      "2026-05-03T00:00:00Z"
    )
    expect(pyKeyed.goldSafeHavenParadox.corrXauEs1_60d).toBe(0.42)
    expect(pyKeyed.goldSafeHavenParadox.etfVsCotDiverging).toBe(true)
    expect(pyKeyed.goldSafeHavenParadox.paradoxActive).toBe(true)
    expect(pyKeyed.goldSafeHavenParadox.status).toBe("EXPLOSIVE_PARADOX")
  })
})

describe("security guards, scopes, broadcast read isolation, and safe URI decoding", () => {
  const mockDbLayer = (handler: (label: string) => unknown) =>
    DbService.of({
      db: {} as never,
      query: (_fn, label) => Effect.try(() => handler(label ?? "")) as never
    })

  test("rejects analogue requests with vector length !== 6", async () => {
    const exit = await Effect.runPromiseExit(
      postWatchQuantAnalogues({ vector: [1, 2, 3] }).pipe(
        Effect.provideService(DbService, mockDbLayer(() => []))
      )
    )
    expect(Exit.isFailure(exit)).toBe(true)
    if (Exit.isFailure(exit)) {
      const failure = Cause.failureOption(exit.cause)
      expect(failure._tag).toBe("Some")
      if (failure._tag === "Some") {
        expect(failure.value._tag).toBe("ValidationError")
      }
    }
  })

  test("enforces admin guard on external alert channels and caps active alert rules per user", async () => {
    const dbMock = mockDbLayer((label) => {
      if (label === "countActiveWatchAlertRules") {
        return Array.from({ length: MAX_ALERT_RULES_PER_USER }, (_, i) => ({ id: `r-${i}` }))
      }
      if (label === "getWatchAlertRuleForUpdate") {
        return [
          {
            id: "r-1",
            userId: "u1",
            name: "Existing",
            ruleType: "REGIME_SHIFT",
            symbol: null,
            direction: "above",
            threshold: null,
            channel: "in_app",
            enabled: true,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ]
      }
      return []
    })

    const createExtExit = await Effect.runPromiseExit(
      createWatchAlertRule(
        "u1",
        { name: "External Rule", ruleType: "REGIME_SHIFT", channel: "telegram" },
        { isAdmin: false }
      ).pipe(Effect.provideService(DbService, dbMock))
    )
    expect(Exit.isFailure(createExtExit)).toBe(true)
    if (Exit.isFailure(createExtExit)) {
      const failure = Cause.failureOption(createExtExit.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ForbiddenError").toBe(true)
    }

    const patchExtExit = await Effect.runPromiseExit(
      updateWatchAlertRule("u1", "r-1", { channel: "discord" }, { isAdmin: false }).pipe(
        Effect.provideService(DbService, dbMock)
      )
    )
    expect(Exit.isFailure(patchExtExit)).toBe(true)
    if (Exit.isFailure(patchExtExit)) {
      const failure = Cause.failureOption(patchExtExit.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ForbiddenError").toBe(true)
    }

    const capExit = await Effect.runPromiseExit(
      createWatchAlertRule(
        "u1",
        { name: "Rule 26", ruleType: "REGIME_SHIFT", channel: "in_app" },
        { isAdmin: false }
      ).pipe(Effect.provideService(DbService, dbMock))
    )
    expect(Exit.isFailure(capExit)).toBe(true)
    if (Exit.isFailure(capExit)) {
      const failure = Cause.failureOption(capExit.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ValidationError").toBe(true)
    }
  })

  test("isolates broadcast alert read state per user via watch_alert_reads", async () => {
    const readTimestamp = new Date("2026-05-01T10:00:00Z")
    expect(resolveAlertReadAtForUser({ userId: null, readAt: readTimestamp }, null)).toBeNull()
    expect(resolveAlertReadAtForUser({ userId: null, readAt: null }, readTimestamp)).toEqual(
      readTimestamp
    )
    expect(resolveAlertReadAtForUser({ userId: "u1", readAt: readTimestamp }, null)).toEqual(
      readTimestamp
    )

    const broadcastReads = new Map<string, Date>()
    const ownedReadState = new Map<string, Date | null>()
    const broadcastAlert = {
      id: "b1",
      userId: null,
      eventType: "REGIME_SHIFT",
      severity: "warn" as const,
      symbol: null,
      title: "Broadcast",
      detail: "Detail",
      deliveredChannels: ["in_app"],
      readAt: null,
      createdAt: new Date("2026-05-01T09:00:00Z")
    }

    const makePerUserDb = (activeUser: string) =>
      mockDbLayer((label) => {
        if (label === "selectBroadcastAlertIdsForRead") {
          return [{ id: "b1" }]
        }
        if (label === "markSelectedBroadcastWatchAlertsRead") {
          broadcastReads.set(`${activeUser}:b1`, readTimestamp)
          return []
        }
        if (label === "markSelectedOwnedWatchAlertsRead") {
          ownedReadState.set(activeUser, readTimestamp)
          return []
        }
        if (label === "listWatchAlertHistory") {
          return [{ alert: broadcastAlert, userReadAt: broadcastReads.get(`${activeUser}:b1`) ?? null }]
        }
        if (label === "countUnreadWatchAlerts") {
          return broadcastReads.has(`${activeUser}:b1`) ? [] : [{ id: "b1" }]
        }
        return []
      })

    await Effect.runPromise(
      markWatchAlertsRead("userA", { ids: ["b1"] }).pipe(
        Effect.provideService(DbService, makePerUserDb("userA"))
      )
    )

    const histA = await Effect.runPromise(
      getWatchAlertHistory("userA").pipe(Effect.provideService(DbService, makePerUserDb("userA")))
    )
    const histB = await Effect.runPromise(
      getWatchAlertHistory("userB").pipe(Effect.provideService(DbService, makePerUserDb("userB")))
    )

    expect(histA.items[0]?.readAt).toBe(readTimestamp.toISOString())
    expect(histA.unreadCount).toBe(0)
    expect(histB.items[0]?.readAt).toBeNull()
    expect(histB.unreadCount).toBe(1)
  })

  test("validates Quant API scopes, enforces scope checks, caps active tokens, and safely decodes URI params", async () => {
    const valid = await Effect.runPromise(validateQuantApiScopes(["quant:read", "quant:export"]))
    expect(valid).toEqual(["quant:read", "quant:export"])

    const badScopeExit = await Effect.runPromiseExit(validateQuantApiScopes(["quant:admin"]))
    expect(Exit.isFailure(badScopeExit)).toBe(true)

    const readOnlyAuth = {
      authType: "token" as const,
      userId: "u1",
      scopes: ["quant:read"],
      tokenId: "t1"
    }
    await Effect.runPromise(assertQuantApiScope(readOnlyAuth, "quant:read"))
    const exportDenied = await Effect.runPromiseExit(assertQuantApiScope(readOnlyAuth, "quant:export"))
    expect(Exit.isFailure(exportDenied)).toBe(true)
    if (Exit.isFailure(exportDenied)) {
      const failure = Cause.failureOption(exportDenied.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ForbiddenError").toBe(true)
    }

    const tokenCapExit = await Effect.runPromiseExit(
      createWatchApiToken("u1", { name: "Token 11", scopes: ["quant:read"] }).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer((label) =>
            label === "countActiveWatchApiTokens"
              ? Array.from({ length: MAX_ACTIVE_API_TOKENS_PER_USER }, (_, i) => ({ id: `t-${i}` }))
              : []
          )
        )
      )
    )
    expect(Exit.isFailure(tokenCapExit)).toBe(true)

    expect(await Effect.runPromise(safeDecodeSeriesId("FRED%3ADGS10"))).toBe("FRED:DGS10")
    const badUriExit = await Effect.runPromiseExit(safeDecodeSeriesId("%E0%A4%A"))
    expect(Exit.isFailure(badUriExit)).toBe(true)
    if (Exit.isFailure(badUriExit)) {
      const failure = Cause.failureOption(badUriExit.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ValidationError").toBe(true)
    }
  })
})

describe("extractCurrentPillarVector and postWatchQuantAnalogues live pillar extraction", () => {
  const mockDbLayer = (handler: (label: string) => unknown) =>
    DbService.of({
      db: {} as never,
      query: (_fn, label) => Effect.try(() => handler(label ?? "")) as never
    })

  test("extracts live pillar vectors from value, z, array, and nested regime.regime.pillars shapes", async () => {
    expect(
      extractCurrentPillarVector({
        pillars: {
          A: { value: 0.52 },
          B: { value: -0.41 },
          C: { value: 0.18 },
          D: { value: 0.65 },
          E: { value: -0.22 },
          F: { value: 0.31 }
        }
      })
    ).toEqual([0.52, -0.41, 0.18, 0.65, -0.22, 0.31])

    expect(
      extractCurrentPillarVector({
        regime: {
          pillars: {
            A: { z: -0.3 },
            B: { value: 0.4 },
            C: { z: 0.5 },
            D: { z: -0.1 },
            E: { value: 0.2 },
            F: { z: -0.6 }
          }
        }
      })
    ).toEqual([-0.3, 0.4, 0.5, -0.1, 0.2, -0.6])

    const analogueRes = await Effect.runPromise(
      postWatchQuantAnalogues({}).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer((label) => {
            if (label === "loadQuantAnalogueSnapshots") {
              return [
                {
                  key: "regime",
                  asOfUtc: "2026-05-03T00:00:00Z",
                  payloadJson: {
                    pillars: {
                      A: { value: 0.52 },
                      B: { value: -0.25 },
                      C: { value: 0.1 },
                      D: { value: 0.45 },
                      E: { value: 0.3 },
                      F: { value: -0.15 }
                    }
                  }
                },
                {
                  key: "quant:pit_archive",
                  asOfUtc: "2026-05-03T00:00:00Z",
                  payloadJson: {
                    points: [
                      { ts: "2024-01-10", z: [0.5, -0.2, 0.1, 0.4, 0.3, -0.1], quadrant: "GOLDILOCKS" },
                      { ts: "2024-06-15", z: [-0.8, 0.9, -0.6, -0.5, -0.4, 0.7], quadrant: "STAGFLATION" }
                    ]
                  }
                }
              ]
            }
            return []
          })
        )
      )
    )
    expect(analogueRes.targetVector).toEqual([0.52, -0.25, 0.1, 0.45, 0.3, -0.15])
    expect(analogueRes.targetVector).not.toEqual([0, 0, 0, 0, 0, 0])
  })
})

describe("getWatchQuantLedger CSV, JSONL, and JSON across all 4 kinds", () => {
  const mockDbLayer = (handler: (label: string) => unknown) =>
    DbService.of({
      db: {} as never,
      query: (_fn, label) => Effect.try(() => handler(label ?? "")) as never
    })

  test("formats walkforward, events, divergence, and xccy ledgers in CSV and JSONL", async () => {
    const wfSnap = {
      assets: {
        XAUUSD: {
          symbol: "XAUUSD",
          group: "METALS",
          windows: {
            "252D": {
              "20D": {
                nObs: 252,
                nSignals: 140,
                effectiveIndependentBets: 12.6,
                ic: 0.18,
                hitRate: 0.58,
                meanRetPct: 1.24,
                grossSharpe: 1.15,
                netSharpe5bp: 1.09,
                netSharpe10bp: 1.03,
                netSharpe25bp: 0.85,
                lowSample: false
              }
            }
          }
        }
      }
    }
    const wfCsv = buildWatchQuantLedgerFromSnapshot({
      kind: "walkforward",
      format: "csv",
      payload: wfSnap,
      asOfUtc: "2026-05-03T00:00:00Z"
    })
    expect(wfCsv.filename).toBe("arkwatch-ledger-walkforward.csv")
    expect(wfCsv.rowCount).toBe(1)
    expect(wfCsv.body.split("\r\n")[0]).toBe(
      "symbol,group,window,horizon,n_obs,n_signals,effective_independent_bets,ic,hit_rate,mean_ret_pct,gross_sharpe,net_sharpe_5bp,net_sharpe_10bp,net_sharpe_25bp,low_sample"
    )
    expect(wfCsv.body).toContain("XAUUSD,METALS,252D,20D,252,140,12.6,0.18,0.58,1.24,1.15,1.09,1.03,0.85,false")

    const wfDailyLedger = buildWatchQuantLedgerFromSnapshot({
      kind: "walkforward",
      format: "csv",
      payload: {
        auditLedgerRows: [
          {
            ts: "2026-05-01",
            symbol: "XAUUSD",
            emitMode: "live_emit",
            score: 42,
            verdict: "TAILWIND",
            fwd5dPct: 1.35,
            fwd20dPct: 3.1
          }
        ]
      },
      asOfUtc: "2026-05-03T00:00:00Z"
    })
    expect(wfDailyLedger.body.split("\r\n")[0]).toBe("ts,symbol,emit_mode,score,verdict,fwd_5d_pct,fwd_20d_pct")
    expect(wfDailyLedger.body).toContain("2026-05-01,XAUUSD,live_emit,42,TAILWIND,1.35,3.1")

    const eventsSnap = {
      studies: {
        CPI: {
          recentPrints: [
            {
              date: "2026-04-10",
              indicatorKey: "US_CPI_YOY",
              actual: 2.9,
              consensus: 2.8,
              surpriseZ: 1.2,
              bucket: "ABOVE_1SIGMA",
              quadrant: "REFLATION",
              jkGroup: "PURE_MONETARY",
              mpPmBp: 6.5,
              cbiPmBp: 0,
              returns: {
                XAUUSD: { d0: -0.8 },
                ES1: { d0: -1.1 },
                DXY: { d0: 0.7 },
                BTCUSD: { d0: -2.0 }
              }
            }
          ],
          byBucket: {
            ABOVE_1SIGMA: {
              nEvents: 14,
              assets: {
                XAUUSD: { D0: { median: -0.45 } },
                ES1: { D0: { median: -0.7 } },
                DXY: { D0: { median: 0.4 } },
                BTCUSD: { D0: { median: -1.2 } }
              }
            }
          }
        }
      }
    }
    const evJsonl = buildWatchQuantLedgerFromSnapshot({
      kind: "events",
      format: "jsonl",
      payload: eventsSnap,
      asOfUtc: "2026-05-03T00:00:00Z",
      eventType: "cpi"
    })
    expect(evJsonl.filename).toBe("arkwatch-ledger-events.jsonl")
    const evLines = evJsonl.body.split("\n").map((l) => JSON.parse(l) as Record<string, unknown>)
    expect(evLines.length).toBe(2)
    expect(evLines[0]?.event_type).toBe("CPI")
    expect(evLines[0]?.xau_d0).toBe(-0.8)
    expect(evLines[1]?.date).toBe("BUCKET_SUMMARY")
    expect(evLines[1]?.actual).toBe(14)

    const divSnap = {
      asOf: "2026-05-02",
      assets: {
        BTCUSD: {
          symbol: "BTCUSD",
          group: "CRYPTO",
          classification: "CONTRARIAN_BULLISH",
          instScore: 42.5,
          retailScore: -31.0,
          divergenceScore: 73.5,
          retailSource: 'Spot ETF, "BTC"',
          components: {
            institutional: {
              cotSmartMoney: { z52w: 1.4 },
              cmeOptionsSkew: { zScore: 0.6 }
            },
            retail: {
              cotLeveragedSpeculators: { z52w: -0.9 },
              cnnFearGreed: { value: 28 },
              spotEtfFlow: { zBlend: -1.1 },
              okxFunding: { fundingAnnPct: 8.5, excludedStale: true }
            }
          }
        }
      }
    }
    const divCsv = buildWatchQuantLedgerFromSnapshot({
      kind: "divergence",
      format: "csv",
      payload: divSnap,
      asOfUtc: "2026-05-03T00:00:00Z"
    })
    expect(divCsv.filename).toBe("arkwatch-ledger-divergence.csv")
    expect(divCsv.body).toContain('"Spot ETF, ""BTC"""')
    expect(divCsv.body).toContain(",1.4,0.6,-0.9,28,-1.1,8.5,true")

    const xccySnap = {
      built_at_utc: "2026-05-03T00:00:00Z",
      xccy_eurusd: {
        front_contract: "6EM26",
        imm_date: "2026-06-17",
        basis_bps: -18.5,
        r_us: 4.35,
        r_eu: 2.4,
        spot: 1.085,
        f_actual: 1.0872,
        f_cip: 1.0875,
        state: "MILD_STRESS",
        rows: [
          {
            contract: "6EM26",
            imm_date: "2026-06-17",
            tau: 0.1233,
            r_us_pct: 4.35,
            r_eu_pct: 2.4,
            spot: 1.085,
            f_actual: 1.0872,
            f_cip: 1.0875,
            basis_bps: -18.5
          },
          {
            contract: "6EU26",
            imm_date: "2026-09-16",
            tau: 0.3726,
            r_us_pct: 4.2,
            r_eu_pct: 2.35,
            spot: 1.085,
            f_actual: 1.0901,
            f_cip: 1.0912,
            basis_bps: -28.0
          }
        ]
      }
    }
    const xccyRes = await Effect.runPromise(
      getWatchQuantLedger({ kind: "xccy", format: "csv" }).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer(() => [{ key: "macro:deep_bundles", asOfUtc: "2026-05-03T00:00:00Z", payloadJson: xccySnap }])
        )
      )
    )
    expect(xccyRes.filename).toBe("arkwatch-ledger-xccy.csv")
    expect(xccyRes.rowCount).toBe(2)
    expect(xccyRes.rows[0]?.contract).toBe("6EM26")
    expect(xccyRes.rows[0]?.tau).toBe(0.1233)
    expect(xccyRes.rows[0]?.f_actual).toBe(1.0872)
    expect(xccyRes.rows[0]?.state).toBe("MILD_STRESS")
    expect(xccyRes.rows[1]?.state).toBe("USD_SHORTAGE")

    const badKind = await Effect.runPromiseExit(
      getWatchQuantLedger({ kind: "invalid" }).pipe(
        Effect.provideService(DbService, mockDbLayer(() => []))
      )
    )
    expect(Exit.isFailure(badKind)).toBe(true)
  })
})
