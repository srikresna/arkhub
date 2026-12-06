import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Cause, Effect, Exit, Schema } from "effect"
import { DbService } from "@phark/db"
import {
  CreateTradeSchema,
  RESET_TO_DEFAULT,
  type CanonicalAssetInput,
  type SeriesPoint
} from "@phark/shared"
import {
  buildSeriesThresholdDedupKey,
  detectIngestAlertEvents,
  detectInstitutionalTriggerTransitions,
  evaluateSeriesThresholdRules,
  extractRegimeState,
  extractRuleIdFromSeriesDedupKey,
  type SeriesHistoryPoint,
  type SeriesThresholdRuleLike
} from "./watchAlerts"
import { buildWatchComputeResponse } from "./watchCompute"
import {
  DEFAULT_QUANT_API_SCOPES,
  getQuantV1Pit,
  getWatchQuantLeadLag,
  postWatchQuantFormula,
  postWatchQuantPortfolioStress,
  resolveLeadLagSeriesCandidates,
  validateQuantApiScopes
} from "./watchQuant"
import { resolveDefaultContractMultiplier, resolveTradeExecutionFields } from "../routes/journalSizing"

function mockDbLayer(handler: (label: string, queryObj?: unknown) => unknown) {
  return DbService.of({
    db: {
      execute: (q: unknown) => q
    } as never,
    query: (fn, label) =>
      Effect.try(() => {
        let captured: unknown = undefined
        try {
          captured = fn({
            execute: (q: unknown) => q,
            select: () => ({
              from: () => ({
                where: () => ({
                  orderBy: () => ({ limit: () => [] }),
                  limit: () => []
                })
              })
            })
          } as never)
        } catch {
          captured = undefined
        }
        return handler(label ?? "", captured)
      }) as never
  })
}

function makeWeekdaySeries(count: number, fn: (i: number) => number, startIso = "2024-01-01"): SeriesPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  const out: SeriesPoint[] = []
  let cursor = startMs
  while (out.length < count) {
    const dt = new Date(cursor)
    const dow = dt.getUTCDay()
    if (dow !== 0 && dow !== 6) {
      out.push([dt.toISOString().slice(0, 10), fn(out.length)] as const)
    }
    cursor += 86_400_000
  }
  return out
}

describe("Phase 0 API bugfixes", () => {
  test("BUG-P0-07: detects regime shifts, risk gate flips, and custom threshold on nested Python snapshots & macro:daily_pulse / macro:deep_bundles", () => {
    const parsedNested = extractRegimeState({
      regime: { state: "RISK_OFF", value: -0.62 },
      quadrant: { current: "Stagflation" },
      risk_gates: { ebp_tail_risk_guard: true, sofr_scarcity_risk_gate: false }
    })
    expect(parsedNested.label).toBe("RISK_OFF")
    expect(parsedNested.quadrant).toBe("Stagflation")
    expect(parsedNested.score).toBe(-0.62)
    expect(parsedNested.ebpGuard).toBe(true)
    expect(parsedNested.sofrGate).toBe(false)

    const macroEvents = detectIngestAlertEvents({
      previousSnapshots: {
        regime: {
          regime: { state: "RISK_ON", value: 0.45 },
          quadrant: { current: "Goldilocks" }
        },
        "macro:deep_bundles": {
          bank_credit: { ebp_latest: { ts: "2026-12-01", value: 0.25 } },
          daily_liquidity_pulse: {
            status: "ABUNDANT",
            thermometer: { sofr_iorb_bp: 2.0 },
            cash_drain: { flag: false }
          }
        }
      },
      nextSnapshots: {
        regime: {
          regime: { state: "RISK_OFF", value: -0.55 },
          quadrant: { current: "Stagflation" }
        },
        "macro:deep_bundles": {
          bank_credit: { ebp_latest: { ts: "2026-12-05", value: 0.68 } },
          daily_liquidity_pulse: {
            status: "ACUTE_SCARCITY",
            thermometer: { sofr_iorb_bp: 12.5 },
            cash_drain: { flag: true }
          }
        }
      },
      activeRules: [
        {
          id: "r-regime-thresh",
          userId: "u1",
          name: "Macro Regime Stress",
          ruleType: "CUSTOM_THRESHOLD",
          symbol: null,
          direction: "below",
          threshold: -0.4,
          channel: "in_app",
          enabled: true
        },
        {
          id: "r-gate",
          userId: "u1",
          name: "Gate Flip",
          ruleType: "RISK_GATE_FLIP",
          symbol: null,
          direction: "change",
          threshold: null,
          channel: "in_app",
          enabled: true
        }
      ]
    })

    expect(macroEvents.some((e) => e.eventType === "REGIME_SHIFT")).toBe(true)
    expect(macroEvents.some((e) => e.title.includes("EBP Tail Risk Guard ACTIVATED"))).toBe(true)
    expect(macroEvents.some((e) => e.title.includes("SOFR Scarcity Risk Gate ACTIVATED"))).toBe(true)
    expect(macroEvents.some((e) => e.title.includes("Cash-Drain Alert ACTIVE"))).toBe(true)
    expect(macroEvents.some((e) => e.eventType === "CUSTOM_THRESHOLD" && e.userId === "u1")).toBe(true)
    expect(macroEvents.some((e) => e.eventType === "RISK_GATE_FLIP" && e.userId === "u1")).toBe(true)

    const dailyPulseOnlyEvents = detectIngestAlertEvents({
      previousSnapshots: {
        "macro:daily_pulse": {
          daily_liquidity_pulse: {
            status: "ABUNDANT",
            thermometer: { sofr_iorb_bp: 1.5 },
            cash_drain: { flag: false }
          }
        }
      },
      nextSnapshots: {
        "macro:daily_pulse": {
          daily_liquidity_pulse: {
            status: "TIGHTENING",
            thermometer: { sofr_iorb_bp: 9.2 },
            cash_drain: { flag: true }
          }
        }
      },
      activeRules: []
    })
    expect(dailyPulseOnlyEvents.some((e) => e.title.includes("Cash-Drain Alert ACTIVE"))).toBe(true)
    expect(dailyPulseOnlyEvents.some((e) => e.title.includes("SOFR Scarcity Risk Gate ACTIVATED"))).toBe(true)
  })

  test("BUG-P0-08: fixes Basis-Trade Squeeze, EIA Cushing seasonal fallback, COMEX drain denominator, and OFR staggered dates", () => {
    const prevCalm: Record<string, unknown> = {
      i096_cot_matrix_30: {
        as_of: "2026-05-10",
        basis_trade_squeeze: true,
        groups: {
          rates: [
            { code: "043602", instrument: "ZN", z_3y: -1.8 },
            { code: "020601", instrument: "ZB", z_3y: -1.7 }
          ]
        }
      },
      i096_plumbing_energy_charts: {
        ofr_repo_history: [
          { ts: "2026-05-09", dvp_rate: 4.35, sofr_rate: 4.31, gcf_rate: 4.36, tri_rate: 4.32 },
          { ts: "2026-05-10", dvp_rate: null, sofr_rate: 4.32, gcf_rate: null, tri_rate: 4.32 }
        ],
        eia_seasonal_summary: {
          W_EPC0_SAX_YCUOK_MBBL: { ts: "2026-05-08", seasonal_5y_z: -0.5, seasonal_5y_pctile: 42 }
        }
      },
      i095_metals_energy: {
        comex_stocks: [
          { metal: "GOLD", ts: "2026-05-10", registered: 8_000_000, registered_pct: 40, daily_change: -1_000_000 }
        ],
        eia_weekly: {
          as_of: "2026-05-08",
          rows: [
            { series_id: "W_EPC0_SAX_YCUOK_MBBL", name: "Cushing OK Crude", value: 28_000, wow_change: -400, unit: "MBBL", ts: "2026-05-08" }
          ]
        }
      }
    }

    expect(detectInstitutionalTriggerTransitions(null, prevCalm)).toEqual([])

    const nextStress: Record<string, unknown> = {
      i096_cot_matrix_30: {
        as_of: "2026-05-14",
        basis_trade_squeeze: true,
        groups: {
          rates: [
            { code: "043602", instrument: "ZN", z_3y: -2.1 },
            { code: "020601", instrument: "ZB", z_3y: -1.9 }
          ]
        }
      },
      i096_plumbing_energy_charts: {
        ofr_repo_history: [
          { ts: "2026-05-13", dvp_rate: 4.55, sofr_rate: 4.32, gcf_rate: 4.52, tri_rate: 4.33 },
          { ts: "2026-05-14", dvp_rate: null, sofr_rate: 4.33, gcf_rate: null, tri_rate: 4.33 }
        ],
        eia_seasonal_summary: {
          W_EPC0_SAX_YCUOK_MBBL: { ts: "2026-05-14", seasonal_5y_z: -2.6, seasonal_5y_pctile: 4 }
        }
      },
      i095_metals_energy: {
        comex_stocks: [
          {
            metal: "GOLD",
            ts: "2026-05-14",
            registered: 8_000_000,
            registered_pct: 40,
            daily_change: -1_500_000
          },
          {
            metal: "SILVER",
            ts: "2026-05-14",
            registered: 47_000_000,
            registered_pct: 35,
            daily_change: -3_000_000,
            registered_daily_change: -3_000_000
          }
        ],
        eia_weekly: {
          as_of: "2026-05-14",
          rows: [
            { series_id: "W_EPC0_SAX_YCUOK_MBBL", name: "Cushing OK Crude", value: 26_500, wow_change: -1_200, unit: "MBBL", ts: "2026-05-14" }
          ]
        }
      }
    }

    const transitions = detectInstitutionalTriggerTransitions(prevCalm, nextStress)
    const basis = transitions.find((t) => t.triggerKey === "basis_trade_squeeze")
    expect(basis).toBeDefined()
    expect(basis!.detail).toContain("2 contracts <= -1.5σ")
    expect(basis!.detail).toContain("23bp")

    const repo = transitions.find((t) => t.triggerKey === "repo_sofr_stress")
    expect(repo).toBeDefined()
    expect(repo!.asOf).toBe("2026-05-13")
    expect(repo!.detail).toContain("23bp")

    const cushing = transitions.find((t) => t.triggerKey === "eia_cushing_shock")
    expect(cushing).toBeDefined()
    expect(cushing!.severity).toBe("critical")
    expect(cushing!.detail).toContain("-2.60")

    const comexTransitions = transitions.filter((t) => t.triggerKey === "comex_reg_drain")
    expect(comexTransitions.map((t) => t.entityTag)).toEqual(["SI"])
    expect(comexTransitions[0]!.detail).toContain("-6.0%")
  })

  test("BUG-P0-09: defaults Quant API scopes to quant:read + quant:export when omitted and rejects blank scopes", async () => {
    expect(DEFAULT_QUANT_API_SCOPES).toEqual(["quant:read", "quant:export"])
    expect(await Effect.runPromise(validateQuantApiScopes(undefined))).toEqual(["quant:read", "quant:export"])
    expect(await Effect.runPromise(validateQuantApiScopes([]))).toEqual(["quant:read", "quant:export"])
    expect(await Effect.runPromise(validateQuantApiScopes(["quant:read"]))).toEqual(["quant:read"])

    const blankExit = await Effect.runPromiseExit(validateQuantApiScopes(["   "]))
    expect(Exit.isFailure(blankExit)).toBe(true)
    if (Exit.isFailure(blankExit)) {
      const failure = Cause.failureOption(blankExit.cause)
      expect(failure._tag === "Some" && failure.value._tag === "ValidationError").toBe(true)
    }
  })

  test("BUG-P1-01: buildWatchComputeResponse on default preset preserves canonical asset impact 100%", () => {
    const canonical: CanonicalAssetInput = {
      symbol: "XAUUSD",
      name: "Gold Spot",
      group: "METALS",
      score: 100,
      verdict: "TAILWIND",
      drivers: [
        {
          id: "fed_liquidity",
          domain: "MACRO",
          label: "Fed Balance Sheet Flow (4W)",
          reading: "$6.80T (+30.0B/4w)",
          impact: 1,
          weight: 15,
          reason_id: "Neraca Fed ekspansi.",
          reason_en: "Fed balance sheet expanded."
        }
      ]
    }
    const res = buildWatchComputeResponse({
      params: RESET_TO_DEFAULT,
      seriesMap: {
        "FRED:WALCL": makeWeekdaySeries(40, (i) => 7_000_000 - i * 10_000),
        "FISCAL:TGA_DAILY": makeWeekdaySeries(40, (i) => 600_000 + i * 20_000),
        "FRED:RRPONTSYD": makeWeekdaySeries(40, () => 250)
      },
      canonicalAssets: [canonical]
    })
    expect(res.assets[0]?.score).toBe(100)
    expect(res.assets[0]?.verdict).toBe("TAILWIND")
    expect(res.assets[0]?.deltaFromBaseline).toBe(0)
    expect(res.assets[0]?.drivers[0]?.recomputedFromRaw).toBe(false)
  })

  test("BUG-P1-03: journalSizing infers lot/contract multipliers and sanitizes non-positive multipliers", () => {
    expect(resolveDefaultContractMultiplier("EURUSD", "lots")).toBe(100_000)
    expect(resolveDefaultContractMultiplier("ES1", "contracts")).toBe(50)
    expect(resolveDefaultContractMultiplier("EURUSD", "units")).toBeNull()

    const fxDecoded = Schema.decodeUnknownSync(CreateTradeSchema)({
      assetClass: "forex",
      symbol: "EURUSD",
      direction: "long",
      entryPrice: 1.09,
      positionSize: 1,
      sizeUnit: "lots",
      metadata: { market: "futures" }
    })
    const fxResolved = resolveTradeExecutionFields(fxDecoded, new Date("2026-12-05T00:00:00Z"))
    expect(fxResolved.contractMultiplier).toBe(100_000)
    expect(fxResolved.notionalValue).toBe(109_000)

    const badMultDecoded = Schema.decodeUnknownSync(CreateTradeSchema)({
      assetClass: "commodities",
      symbol: "XAUUSD",
      direction: "long",
      entryPrice: 2650,
      positionSize: 2,
      sizeUnit: "contracts",
      contractMultiplier: 0,
      metadata: { market: "futures" }
    })
    const badMultResolved = resolveTradeExecutionFields(badMultDecoded, new Date("2026-12-05T00:00:00Z"))
    expect(badMultResolved.contractMultiplier).toBe(100)
    expect(badMultResolved.notionalValue).toBe(530_000)
  })

  test("BUG-P1-04 & BUG-P1-06: baa_aaa computes DBAA-DAAA spread in lead-lag and formula target correlation is stationary", async () => {
    expect(resolveLeadLagSeriesCandidates("baa_aaa")).toEqual(["BAA_AAA"])
    const dates = makeWeekdaySeries(80, (i) => i)
    const rows: { readonly series_id: string; readonly ts: string; readonly value: number }[] = []
    for (let i = 0; i < dates.length; i += 1) {
      const ts = dates[i]![0]
      const treasuryDrift = 4.0 + i * 0.03
      const spreadVal = 0.8 + Math.sin(i * 0.3) * 0.25
      rows.push({ series_id: "FRED:DAAA", ts, value: treasuryDrift })
      rows.push({ series_id: "FRED:DBAA", ts, value: treasuryDrift + spreadVal })
      rows.push({ series_id: "PRICE:ES1", ts, value: 5000 * Math.exp(-spreadVal * 0.12) })
    }

    const leadLag = await Effect.runPromise(
      getWatchQuantLeadLag({ seriesA: "baa_aaa", seriesB: "ES1", maxLag: 5 }).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer((label) => (label === "loadQuantSeriesMap" ? rows : []))
        )
      )
    )
    expect(leadLag.resolvedSeriesA).toBe("BAA_AAA")
    expect(leadLag.modeA).toBe("diff")
    expect(leadLag.syncCorr).not.toBeNull()
    expect(leadLag.syncCorr!).toBeLessThan(-0.9)

    let s = 2026
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      return s / 0xffffffff - 0.5
    }
    let pxA = 2000
    let pxB = 5000
    const trendRows: { readonly series_id: string; readonly ts: string; readonly value: number }[] = []
    for (let i = 0; i < 120; i += 1) {
      const ts = makeWeekdaySeries(120, (k) => k)[i]![0]
      pxA *= 1 + 0.004 + rand() * 0.03
      pxB *= 1 + 0.004 + rand() * 0.03
      trendRows.push({ series_id: "PRICE:XAUUSD", ts, value: pxA })
      trendRows.push({ series_id: "PRICE:ES1", ts, value: pxB })
    }
    const formulaRes = await Effect.runPromise(
      postWatchQuantFormula({
        expression: "PRICE:XAUUSD",
        targetSymbol: "ES1",
        corrWindow: 40
      }).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer((label) => (label === "loadQuantSeriesMap" ? trendRows : []))
        )
      )
    )
    expect(formulaRes.targetCorrelation).not.toBeNull()
    const lastRoll = formulaRes.targetCorrelation!.rolling[formulaRes.targetCorrelation!.rolling.length - 1]!
    expect(Math.abs(lastRoll.value)).toBeLessThan(0.45)
  })

  test("BUG-P1-10: series threshold cooldown is scoped per (userId, rule.id, seriesId)", () => {
    expect(
      extractRuleIdFromSeriesDedupKey(
        buildSeriesThresholdDedupKey("rule-warn", "YAHOO:MOVE", "2026-12-05", "gt", 110)
      )
    ).toBe("rule-warn")

    const historyBySeries = new Map<string, SeriesHistoryPoint[]>([
      [
        "YAHOO:MOVE",
        [
          { ts: "2026-12-03", value: 105 },
          { ts: "2026-12-04", value: 108 },
          { ts: "2026-12-05", value: 130 }
        ]
      ]
    ])
    const rules: SeriesThresholdRuleLike[] = [
      {
        id: "rule-warn",
        userId: "u1",
        name: "MOVE Warn",
        ruleType: "SERIES_THRESHOLD",
        symbol: "YAHOO:MOVE",
        direction: "gt",
        threshold: 110,
        channel: "in_app",
        enabled: true,
        configJson: { cooldownHours: 24, severity: "warn" }
      },
      {
        id: "rule-crit",
        userId: "u1",
        name: "MOVE Critical",
        ruleType: "SERIES_THRESHOLD",
        symbol: "YAHOO:MOVE",
        direction: "gt",
        threshold: 125,
        channel: "in_app",
        enabled: true,
        configJson: { cooldownHours: 24, severity: "critical" }
      }
    ]
    const nowMs = Date.parse("2026-12-05T12:00:00Z")
    const fired = evaluateSeriesThresholdRules({
      rules,
      historyBySeries,
      recentHistory: [
        {
          userId: "u1",
          symbol: "YAHOO:MOVE",
          dedupKey: buildSeriesThresholdDedupKey("rule-warn", "YAHOO:MOVE", "2026-12-04", "gt", 110),
          createdAt: new Date(nowMs - 2 * 3_600_000)
        }
      ],
      nowMs
    })
    expect(fired.map((a) => a.ruleId)).toEqual(["rule-crit"])
  })

  test("BUG-P2-05: multi-series PIT query partitions per series and deduplicates vintages so trailing series keep latest", async () => {
    const pitRows = [
      { series_id: "FRED:DGS10", ts: "2026-01-10", vintage_ts: "first", value: 4.5, source: "fred", release_ts: "2026-01-10", rn: 2 },
      { series_id: "FRED:DGS10", ts: "2026-01-11", vintage_ts: "first", value: 4.55, source: "fred", release_ts: "2026-01-11", rn: 1 },
      { series_id: "PRICE:XAUUSD", ts: "2026-01-10", vintage_ts: "realtime", value: 2680, source: "eodhd", release_ts: null, rn: 2 },
      { series_id: "PRICE:XAUUSD", ts: "2026-01-11", vintage_ts: "realtime", value: 2710, source: "eodhd", release_ts: null, rn: 1 }
    ]
    const res = await Effect.runPromise(
      getQuantV1Pit({ asOf: "2026-01-15", ids: ["FRED:DGS10", "PRICE:XAUUSD"] }).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer((label) => {
            if (label === "quantV1PitMeta") {
              return [
                { seriesId: "FRED:DGS10", freq: "D" },
                { seriesId: "PRICE:XAUUSD", freq: "D" }
              ]
            }
            if (label === "quantV1PitHistory") return pitRows
            return []
          })
        )
      )
    )
    expect(res.truncated).toBe(false)
    expect(res.series["FRED:DGS10"]?.latest?.value).toBe(4.55)
    expect(res.series["FRED:DGS10"]?.latest?.vintage).toBe("first")
    expect(res.series["PRICE:XAUUSD"]?.latest?.value).toBe(2710)
  })

  test("BUG-P2-04: portfolio stress requests 3000-bar history so 7-day crypto covers 2019-2020 episodes", async () => {
    const stressRows = makeWeekdaySeries(120, (i) => 5000 + i * 2).map(([ts, v]) => ({
      series_id: "PRICE:ES1",
      ts,
      value: v
    }))
    const stressRes = await Effect.runPromise(
      postWatchQuantPortfolioStress({ positions: [{ symbol: "ES1", weight: 1 }] }).pipe(
        Effect.provideService(
          DbService,
          mockDbLayer((label) => (label === "loadQuantSeriesMap" ? stressRows : []))
        )
      )
    )
    expect(stressRes.positions).toHaveLength(1)
    const wbSrc = readFileSync(resolve(import.meta.dir, "watchQuantWorkbench.ts"), "utf8")
    const analyticsSrc = readFileSync(resolve(import.meta.dir, "watchQuantAnalytics.ts"), "utf8")
    expect(wbSrc).toContain("loadRealtimeSeriesMap(neededIds, 3000)")
    expect(analyticsSrc).toContain("loadRealtimeSeriesMap(Array.from(idsToLoad), 3000)")
  })

  test("enforces zero comments and <= 650 LOC across all edited API files", () => {
    const files = [
      resolve(import.meta.dir, "watchIngest.ts"),
      resolve(import.meta.dir, "watchAlerts.ts"),
      resolve(import.meta.dir, "watchAlertsEvaluator.ts"),
      resolve(import.meta.dir, "watchAlertsInstitutionalEvaluator.ts"),
      resolve(import.meta.dir, "watchAlertsInstitutionalExtractors.ts"),
      resolve(import.meta.dir, "watchAlertsSeriesEvaluator.ts"),
      resolve(import.meta.dir, "watchCompute.ts"),
      resolve(import.meta.dir, "watchQuant.ts"),
      resolve(import.meta.dir, "watchQuantAnalytics.ts"),
      resolve(import.meta.dir, "watchQuantTokens.ts"),
      resolve(import.meta.dir, "watchQuantV1.ts"),
      resolve(import.meta.dir, "watchQuantWorkbench.ts"),
      resolve(import.meta.dir, "../routes/journalSizing.ts"),
      resolve(import.meta.dir, "watchPhase0Bugfix.test.ts")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
