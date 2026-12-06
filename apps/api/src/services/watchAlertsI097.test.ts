import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Cause, Effect, Exit } from "effect"
import { DbService } from "@phark/db"
import {
  computeCrossAssetQuant,
  computePortfolioStress,
  QUANT_INST_STRESS_FACTORS,
  WATCH_DOMAIN_NAMES
} from "@phark/shared"
import {
  buildPendingInstitutionalAlerts,
  buildSeriesThresholdDedupKey,
  computeCausalZScoreAt,
  createWatchAlertRule,
  detectInstitutionalTriggerTransitions,
  evaluateSeriesThresholdRules,
  isQuarterEndOrTaxDate,
  MAX_ALERT_RULES_PER_USER,
  type SeriesHistoryPoint,
  type SeriesThresholdRuleLike
} from "./watchAlerts"
import { assembleWatchCatalog } from "./watchReadCatalog"
import {
  enrichCorrelationWithDiagnostics2025,
  resolveLeadLagSeriesCandidates
} from "./watchQuantAnalytics"

function makeHistory(values: readonly number[], startIso = "2025-01-01"): SeriesHistoryPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  return values.map((v, i) => ({
    ts: new Date(startMs + i * 86_400_000).toISOString().slice(0, 10),
    value: v
  }))
}

describe("I-097 SERIES_THRESHOLD alert evaluator & rule validation", () => {
  test("raises MAX_ALERT_RULES_PER_USER to 50 and validates SERIES_THRESHOLD + INSTITUTIONAL_TRIGGER rules", async () => {
    expect(MAX_ALERT_RULES_PER_USER).toBe(50)

    const mockDb = DbService.of({
      db: {} as never,
      query: (_fn, label) => {
        if (label === "countActiveWatchAlertRules") return Effect.succeed([]) as never
        if (label === "createWatchAlertRule") {
          return Effect.succeed([
            {
              id: "r-new",
              userId: "u1",
              name: "MOVE Breakout",
              ruleType: "SERIES_THRESHOLD",
              symbol: "YAHOO:MOVE",
              direction: "gt",
              threshold: 120,
              channel: "in_app",
              enabled: true,
              configJson: { window: 60, cooldownHours: 12, severity: "critical" },
              createdAt: new Date("2026-12-05T00:00:00Z"),
              updatedAt: new Date("2026-12-05T00:00:00Z")
            }
          ]) as never
        }
        return Effect.succeed([]) as never
      }
    })

    const created = await Effect.runPromise(
      createWatchAlertRule("u1", {
        name: "MOVE Breakout",
        ruleType: "SERIES_THRESHOLD",
        symbol: "yahoo:move",
        direction: "gt",
        threshold: 120,
        configJson: { window: 60, cooldownHours: 12, severity: "critical" }
      }).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(created.rule.symbol).toBe("YAHOO:MOVE")
    expect(created.rule.configJson?.severity).toBe("critical")

    const badSeriesExit = await Effect.runPromiseExit(
      createWatchAlertRule("u1", {
        name: "Bad Series",
        ruleType: "SERIES_THRESHOLD",
        symbol: "NO_COLON_SERIES",
        direction: "gt",
        threshold: 10
      }).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(Exit.isFailure(badSeriesExit)).toBe(true)

    const badTriggerExit = await Effect.runPromiseExit(
      createWatchAlertRule("u1", {
        name: "Bad Inst Trigger",
        ruleType: "INSTITUTIONAL_TRIGGER",
        symbol: "unknown_trigger_xyz"
      }).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(Exit.isFailure(badTriggerExit)).toBe(true)
    if (Exit.isFailure(badTriggerExit)) {
      const failure = Cause.failureOption(badTriggerExit.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ValidationError").toBe(true)
    }

    const badConfigExit = await Effect.runPromiseExit(
      createWatchAlertRule("u1", {
        name: "Bad Window",
        ruleType: "SERIES_THRESHOLD",
        symbol: "YAHOO:MOVE",
        direction: "z_gt",
        threshold: 2,
        configJson: { window: 3 }
      }).pipe(Effect.provideService(DbService, mockDb))
    )
    expect(Exit.isFailure(badConfigExit)).toBe(true)
  })

  test("evaluates gt, lt, causal z_gt, z_lt, pct_change_gt with edge-crossing & cooldown guards", () => {
    const zBase = Array.from({ length: 40 }, (_, i) => 100 + (i % 2 === 0 ? 1 : -1))
    const historyBySeries = new Map<string, SeriesHistoryPoint[]>([
      ["YAHOO:MOVE", makeHistory([105, 118, 125])],
      ["YAHOO:MOVE_ALREADY", makeHistory([122, 126, 130])],
      ["COMEX:GC_REG_PCT", makeHistory([32, 26, 23])],
      ["OFR:FSI_TOTAL", makeHistory([...zBase, 100.5, 118])],
      ["XCCY:EURUSD_3M", makeHistory([...zBase, 100.5, 82])],
      ["DERIBIT:BTC_DVOL", makeHistory([50, 52, 65])]
    ])

    const rules: SeriesThresholdRuleLike[] = [
      {
        id: "r-gt",
        userId: "u1",
        name: "MOVE > 120",
        ruleType: "SERIES_THRESHOLD",
        symbol: "YAHOO:MOVE",
        direction: "gt",
        threshold: 120,
        channel: "in_app",
        enabled: true,
        configJson: { severity: "critical" }
      },
      {
        id: "r-already",
        userId: "u1",
        name: "MOVE Already High",
        ruleType: "SERIES_THRESHOLD",
        symbol: "YAHOO:MOVE_ALREADY",
        direction: "gt",
        threshold: 120,
        channel: "in_app",
        enabled: true
      },
      {
        id: "r-lt",
        userId: "u1",
        name: "COMEX Reg < 25%",
        ruleType: "SERIES_THRESHOLD",
        symbol: "COMEX:GC_REG_PCT",
        direction: "lt",
        threshold: 25,
        channel: "in_app",
        enabled: true
      },
      {
        id: "r-zgt",
        userId: "u1",
        name: "OFR FSI Z > 2",
        ruleType: "SERIES_THRESHOLD",
        symbol: "OFR:FSI_TOTAL",
        direction: "z_gt",
        threshold: 2.0,
        channel: "in_app",
        enabled: true,
        configJson: { window: 30 }
      },
      {
        id: "r-zlt",
        userId: "u1",
        name: "XCCY Z < -2",
        ruleType: "SERIES_THRESHOLD",
        symbol: "XCCY:EURUSD_3M",
        direction: "z_lt",
        threshold: -2.0,
        channel: "in_app",
        enabled: true,
        configJson: { window: 30 }
      },
      {
        id: "r-pct",
        userId: "u1",
        name: "DVOL Jump > 20%",
        ruleType: "SERIES_THRESHOLD",
        symbol: "DERIBIT:BTC_DVOL",
        direction: "pct_change_gt",
        threshold: 20,
        channel: "in_app",
        enabled: true,
        configJson: { lookback: 1, cooldownHours: 24 }
      }
    ]

    const nowMs = Date.parse("2026-12-05T12:00:00Z")
    const alerts = evaluateSeriesThresholdRules({ rules, historyBySeries, nowMs })
    const firedIds = alerts.map((a) => a.ruleId)

    expect(firedIds).toContain("r-gt")
    expect(firedIds).not.toContain("r-already")
    expect(firedIds).toContain("r-lt")
    expect(firedIds).toContain("r-zgt")
    expect(firedIds).toContain("r-zlt")
    expect(firedIds).toContain("r-pct")

    const gtAlert = alerts.find((a) => a.ruleId === "r-gt")!
    expect(gtAlert.severity).toBe("critical")
    expect(gtAlert.dedupKey).toBe(
      buildSeriesThresholdDedupKey("r-gt", "YAHOO:MOVE", gtAlert.latestTs, "gt", 120)
    )

    const zVal = computeCausalZScoreAt(historyBySeries.get("OFR:FSI_TOTAL")!, 41, 30)
    expect(zVal).not.toBeNull()
    expect(zVal!).toBeGreaterThan(2.0)

    const cooled = evaluateSeriesThresholdRules({
      rules,
      historyBySeries,
      recentHistory: [
        {
          userId: "u1",
          symbol: "DERIBIT:BTC_DVOL",
          dedupKey: buildSeriesThresholdDedupKey("r-pct", "DERIBIT:BTC_DVOL", "2025-01-03", "pct_change_gt", 20),
          createdAt: new Date(nowMs - 2 * 3_600_000)
        }
      ],
      nowMs
    })
    expect(cooled.map((a) => a.ruleId)).not.toContain("r-pct")
  })
})

describe("I-097 INSTITUTIONAL_TRIGGER 7-trigger alert evaluator", () => {
  test("flags quarter-end window-dressing and US tax dates accurately", () => {
    expect(isQuarterEndOrTaxDate("2026-03-31").isWindowDressing).toBe(true)
    expect(isQuarterEndOrTaxDate("2026-06-30").isWindowDressing).toBe(true)
    expect(isQuarterEndOrTaxDate("2026-04-15").isWindowDressing).toBe(true)
    expect(isQuarterEndOrTaxDate("2026-09-15").isWindowDressing).toBe(true)
    expect(isQuarterEndOrTaxDate("2026-05-12").isWindowDressing).toBe(false)
  })

  test("detects edge transitions across all 7 triggers with pair calibration, USDe split, and QE flag", () => {
    const calmBundle: Record<string, unknown> = {
      i096_cot_matrix_30: {
        as_of: "2026-05-11",
        basis_trade_squeeze: false,
        groups: { rates: [{ code: "ZN", z_3y: -0.5 }, { code: "ZB", z_3y: -0.4 }] }
      },
      i095_global_fx_flows: {
        fx_xccy_term_structure: {
          as_of: "2026-05-11",
          pairs: [
            { pair: "EURUSD", front_3m_bp: -10, state: "NORMAL", rate_quality: "ois_exact" },
            { pair: "USDJPY", front_3m_bp: -35, state: "MILD", rate_quality: "secured_repo_curve" },
            { pair: "AUDUSD", front_3m_bp: -32, state: "NORMAL", rate_quality: "sovereign_proxy" }
          ]
        }
      },
      i096_plumbing_energy_charts: {
        ofr_repo_history: [{ ts: "2026-05-11", dvp_rate: 4.35, sofr_rate: 4.30, gcf_rate: 4.36, tri_rate: 4.30 }]
      },
      i095_crypto_inst: {
        stablecoins: [
          { symbol: "USDT", ts: "2026-05-11", peg_dev_bp: -8 },
          { symbol: "USDE", ts: "2026-05-11", peg_dev_bp: -70 }
        ],
        deribit: [{ currency: "BTC", ts: "2026-05-11", dvol_close: 54, iv_term_slope_30_7: 2.1, rr25_7d: 1.0 }]
      },
      i095_metals_energy: {
        comex_stocks: [{ metal: "GOLD", ts: "2026-05-11", registered: 10000000, registered_pct: 42, daily_change: -10000 }],
        eia_weekly: {
          as_of: "2026-05-11",
          rows: [{ series_id: "W_EPC0_SAX_YCUOK_MBBL", name: "Cushing OK Crude", value: 32000, wow_change: -500, unit: "MBBL", z_seasonal_5y: -0.4, pctile_5y: 40, ts: "2026-05-11" }]
        }
      }
    }

    expect(detectInstitutionalTriggerTransitions(null, calmBundle)).toEqual([])

    const stressBundle: Record<string, unknown> = {
      i096_cot_matrix_30: {
        as_of: "2026-06-30",
        basis_trade_squeeze: true,
        groups: { rates: [{ code: "ZN", z_3y: -2.1 }, { code: "ZB", z_3y: -1.9 }] }
      },
      i095_global_fx_flows: {
        fx_xccy_term_structure: {
          as_of: "2026-06-30",
          pairs: [
            { pair: "EURUSD", front_3m_bp: -29, state: "SHORTAGE", rate_quality: "ois_exact" },
            { pair: "USDJPY", front_3m_bp: -48, state: "SHORTAGE", rate_quality: "secured_repo_curve" },
            { pair: "AUDUSD", front_3m_bp: -34, state: "NORMAL", rate_quality: "sovereign_proxy" }
          ]
        }
      },
      i096_plumbing_energy_charts: {
        ofr_repo_history: [{ ts: "2026-06-30", dvp_rate: 4.62, sofr_rate: 4.30, gcf_rate: 4.55, tri_rate: 4.32 }]
      },
      i095_crypto_inst: {
        stablecoins: [
          { symbol: "USDT", ts: "2026-06-30", peg_dev_bp: -65 },
          { symbol: "USDE", ts: "2026-06-30", peg_dev_bp: -135 }
        ],
        deribit: [{ currency: "BTC", ts: "2026-06-30", dvol_close: 82, iv_term_slope_30_7: -7.5, rr25_7d: -11.2 }]
      },
      i095_metals_energy: {
        comex_stocks: [{ metal: "GOLD", ts: "2026-06-30", registered: 8000000, registered_pct: 22.5, daily_change: -600000 }],
        eia_weekly: {
          as_of: "2026-06-30",
          rows: [{ series_id: "W_EPC0_SAX_YCUOK_MBBL", name: "Cushing OK Crude", value: 19800, wow_change: -3800, unit: "MBBL", z_seasonal_5y: -2.6, pctile_5y: 4, ts: "2026-06-30" }]
        }
      }
    }

    const transitions = detectInstitutionalTriggerTransitions(calmBundle, stressBundle)
    const keys = new Set(transitions.map((t) => t.triggerKey))
    expect(keys.has("basis_trade_squeeze")).toBe(true)
    expect(keys.has("xccy_shortage")).toBe(true)
    expect(keys.has("repo_sofr_stress")).toBe(true)
    expect(keys.has("stablecoin_depeg")).toBe(true)
    expect(keys.has("deribit_vol_shock")).toBe(true)
    expect(keys.has("comex_reg_drain")).toBe(true)
    expect(keys.has("eia_cushing_shock")).toBe(true)

    const xccyPairs = transitions.filter((t) => t.triggerKey === "xccy_shortage").map((t) => t.entityTag)
    expect(xccyPairs).toEqual(["EURUSD", "USDJPY"])

    const repoAlert = transitions.find((t) => t.triggerKey === "repo_sofr_stress")!
    expect(repoAlert.calendarFlagged).toBe(true)
    expect(repoAlert.severity).toBe("warn")
    expect(repoAlert.detail).toContain("Quarter-end")

    const usdtAlert = transitions.find((t) => t.triggerKey === "stablecoin_depeg" && t.entityTag === "USDT")!
    const usdeAlert = transitions.find((t) => t.triggerKey === "stablecoin_depeg" && t.entityTag === "USDE")!
    expect(usdtAlert.severity).toBe("critical")
    expect(usdtAlert.detail).toContain("Fiat Dry Powder")
    expect(usdeAlert.severity).toBe("warn")
    expect(usdeAlert.detail).toContain("Synthetic Yield")

    const cushingAlert = transitions.find((t) => t.triggerKey === "eia_cushing_shock")!
    expect(cushingAlert.severity).toBe("critical")
    expect(cushingAlert.detail).toContain("19.80M bbl")

    expect(detectInstitutionalTriggerTransitions(stressBundle, stressBundle)).toEqual([])

    const pending = buildPendingInstitutionalAlerts({
      prevDeepBundles: calmBundle,
      nextDeepBundles: stressBundle,
      activeRules: [
        {
          id: "inst-1",
          userId: "u1",
          name: "Basis Radar",
          ruleType: "INSTITUTIONAL_TRIGGER",
          symbol: "basis_trade_squeeze",
          threshold: null,
          channel: "telegram",
          enabled: true
        }
      ],
      broadcastChannel: "in_app"
    })
    const userBasis = pending.find((p) => p.userId === "u1")
    expect(userBasis?.triggerKey).toBe("basis_trade_squeeze")
    expect(userBasis?.dedupKey).toBe("inst_trigger:inst-1:basis_trade_squeeze:UST_BASIS:2026-06-30")
  })
})

describe("I-097 catalog 20-domain metadata & quant analytics expansion", () => {
  test("maps all 21 watch domains and 8 new Kasta-2 blocks cleanly in assembleWatchCatalog", () => {
    const now = new Date("2026-12-05T00:00:00Z")
    const blocks = ["PLUMBING", "FX_XCCY", "CRYPTO_INST", "COMMODITIES", "DERIVATIVES", "COT", "ETF_PRICE", "SIGNAL"]
    const metaRows = blocks.map((block, i) => ({
      seriesId: `${block}:TEST_${i}`,
      name: `Test ${block}`,
      block,
      tier: 1,
      unit: "idx",
      valueFormat: "{:.2f}",
      freq: "D",
      primarySource: "TEST",
      expectedStart: "2020-01-01",
      metaJson: { active: 1, latest_ts: "2026-12-04", latest_value: 10 + i, obs_count: 100 },
      updatedAt: now
    }))
    const domainStats = WATCH_DOMAIN_NAMES.map((domain) => ({
      domain,
      rowCount: 10,
      entityCount: 2,
      latestTs: "2026-12-04"
    }))

    const catalog = assembleWatchCatalog({
      asOfUtc: "2026-12-05T00:00:00Z",
      metaRows,
      latestBySeries: new Map(),
      impactPayload: null,
      domainStats,
      syncStates: []
    })

    expect(catalog.totalDomains).toBe(WATCH_DOMAIN_NAMES.length)
    for (const d of catalog.domains) {
      expect(d.labelEn).not.toBe(d.domain)
      expect(d.labelId).not.toBe(d.domain)
    }
    for (const g of catalog.groups) {
      expect(g.category).not.toBe("OTHER")
      expect(g.labelEn).not.toBe(`Block ${g.block}`)
    }
  })

  test("resolves I-097 quant aliases, passes institutionalStress, and computes instStressBetas & shocks", () => {
    expect(resolveLeadLagSeriesCandidates("ofr_fsi")).toEqual(["OFR:FSI_TOTAL"])
    expect(resolveLeadLagSeriesCandidates("repo_dvp")).toEqual(["OFR:REPO_DVP_RATE"])
    expect(resolveLeadLagSeriesCandidates("vvix")).toEqual(["CBOE:VVIX"])
    expect(resolveLeadLagSeriesCandidates("cor1m")).toEqual(["CBOE:COR1M"])
    expect(resolveLeadLagSeriesCandidates("move")).toEqual(["YAHOO:MOVE"])
    expect(resolveLeadLagSeriesCandidates("btc_dvol")).toEqual(["DERIBIT:BTC_DVOL"])
    expect(resolveLeadLagSeriesCandidates("stable_fiat")).toEqual(["STABLE:FIAT_USD_B"])
    expect(resolveLeadLagSeriesCandidates("comex_gc_reg_pct")).toEqual(["COMEX:GC_REG_PCT"])
    expect(resolveLeadLagSeriesCandidates("eia_crude_commercial")).toEqual(["EIA:CRUDE_COMMERCIAL"])
    expect(resolveLeadLagSeriesCandidates("tlt")).toEqual(["PRICE:TLT"])
    expect(resolveLeadLagSeriesCandidates("xle")).toEqual(["PRICE:XLE"])

    const base = computeCrossAssetQuant({})
    expect(base.instStressBetas?.factors).toEqual([...QUANT_INST_STRESS_FACTORS])
    const enriched = enrichCorrelationWithDiagnostics2025(
      base,
      {
        institutional_stress: {
          compositeState: "ELEVATED",
          repoPlumbingStress: { state: "WATCH" }
        }
      },
      "2026-12-05T00:00:00Z"
    )
    expect(enriched.institutionalStress).toEqual({
      compositeState: "ELEVATED",
      repoPlumbingStress: { state: "WATCH" }
    })

    const stress = computePortfolioStress([{ symbol: "ES1", weight: 1 }], {})
    expect(stress.parametricShocks.map((s) => s.id)).toContain("ofr_fsi_plus_2")
    expect(stress.parametricShocks.map((s) => s.id)).toContain("move_to_140")
    expect(stress.parametricShocks.map((s) => s.id)).toContain("cor1m_spike_70")
    expect(stress.historicalEpisodes.map((e) => e.id)).toContain("2019_repo_spike")
    expect(stress.historicalEpisodes.map((e) => e.id)).toContain("2025_tariff_basis_shock")
  })

  test("enforces zero code comments across all I-097 created and modified API alert files", () => {
    const files = [
      resolve(import.meta.dir, "watchAlertsSeriesEvaluator.ts"),
      resolve(import.meta.dir, "watchAlertsInstitutionalEvaluator.ts"),
      resolve(import.meta.dir, "watchAlertsValidation.ts"),
      resolve(import.meta.dir, "watchAlertsRules.ts"),
      resolve(import.meta.dir, "watchAlertsEvaluator.ts"),
      resolve(import.meta.dir, "watchAlerts.ts"),
      resolve(import.meta.dir, "watchIngest.ts"),
      resolve(import.meta.dir, "watchReadCatalog.ts"),
      resolve(import.meta.dir, "watchReadHelpers.ts"),
      resolve(import.meta.dir, "watchQuantAnalytics.ts"),
      resolve(import.meta.dir, "watchQuantWorkbench.ts"),
      resolve(import.meta.dir, "watchAlertsI097.test.ts")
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
