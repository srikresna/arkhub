import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Effect } from "effect"
import { validateTraceSymbol } from "./watchTransmissionTrace"
import {
  assembleTransmissionTrace,
  collectTraceSeriesIds,
  resolveRawDomainTargets,
  summarizeDomainPayload
} from "./watchTransmissionTraceHelpers"

function makeSampleSnapshots(): Record<string, unknown> {
  return {
    "assets:impact": {
      assets: [
        {
          symbol: "XAUUSD",
          name: "Gold Spot",
          group: "METALS",
          score: 12,
          verdict: "MIXED",
          price_eod: { close: 2685.5, chg_1d_pct: 0.4, chg_5d_pct: 1.2, chg_20d_pct: 3.8, as_of: "2026-12-16" },
          active_drivers_now: {
            total_r2_pct: 59,
            factors: [
              { id: "real_yield_10y", share_pct: 48, ewma_beta: -0.62 },
              { id: "dxy_daily", share_pct: 32, ewma_beta: -0.58 },
              { id: "hy_oas", share_pct: 20, ewma_beta: 0.14 }
            ]
          },
          drivers: [
            { id: "real_yield", label: "US 10Y Real Yield", domain: "MACRO", impact: 1, weight: 20, reading: "2.77%", reason_id: "Turun", reason_en: "Falling", link_series: "FRED:DFII10", link_workspace: "MACRO" },
            { id: "broad_usd", label: "Fed Broad Dollar", domain: "MACRO", impact: -1, weight: 18, reading: "125.16", reason_id: "Naik", reason_en: "Rising", link_series: "FRED:DTWEXBGS", link_workspace: "MACRO" },
            { id: "etf_flow", label: "Spot ETF 5D Net Flow", domain: "FLOW", impact: -1, weight: 16, reading: "-4.3t", reason_id: "Keluar", reason_en: "Outflow", link_series: null, link_workspace: "FLOW" },
            { id: "cme_options_pcr", label: "CME Options PCR", domain: "FLOW", impact: 1, weight: 10, reading: "PCR 0.58", reason_id: "Call berat", reason_en: "Call heavy", link_series: null, link_workspace: "FLOW" },
            { id: "news_sentiment", label: "AI News Sentiment", domain: "INTEL", impact: 1, weight: 8, reading: "+0.22", reason_id: "Positif", reason_en: "Positive", link_series: null, link_workspace: "INTEL" }
          ]
        }
      ]
    },
    regime: {
      regime: { value: 0.35, state: "RISK_ON" },
      quadrant: { current: "GOLDILOCKS" },
      pillars: {
        A: { value: 0.81, weight: 0.2, weighted_z: 0.16, state: "NEUTRAL", ts: "2026-12-17", lineage: { z_formula: "wmean(0.45*-z(DFF))", parts_detail: [{ series_id: "FRED:DFF", role: "z", z: -1.24, sign: -1, weight: 0.45, window: 1260, n_obs: 1800, ts: "2026-12-15", contribution: 0.56 }] } },
        B: { value: -0.27, weight: 0.2, weighted_z: -0.05, state: "FALLING", ts: "2026-12-17", lineage: { z_formula: "wmean(0.40*-z(d60d(DFII10)))", parts_detail: [{ series_id: "FRED:DFII10", role: "z", z: 0.42, sign: -1, weight: 0.4, window: 1260, n_obs: 1700, ts: "2026-12-15", contribution: -0.17 }] } },
        C: { value: 0.55, weight: 0.15, weighted_z: 0.08, state: "COOLING", ts: "2026-12-17", lineage: { z_formula: "wmean(0.40*-z(CorePCE))", parts_detail: [] } },
        D: { value: 0.7, weight: 0.15, weighted_z: 0.11, state: "ACCELERATING", ts: "2026-12-17", lineage: { z_formula: "wmean(0.45*z(CFNAIMA3))", parts_detail: [] } },
        E: { value: 0.36, weight: 0.15, weighted_z: 0.05, state: "EXPANDING", ts: "2026-12-17", lineage: { z_formula: "wmean(0.60*z(WALCL-TGA-RRP))", parts_detail: [] } },
        F: { value: -0.6, weight: 0.15, weighted_z: -0.09, state: "ELEVATED", ts: "2026-12-17", lineage: { z_formula: "wmean(0.45*-z(ANFCI))", parts_detail: [] } }
      }
    },
    "lineage:pillar:B": {
      gaps: [{ code: "release_ts_unknown", level: "L3", node_id: "obs:FRED:DFII10", severity: "warn", message_id: "Tanggal rilis tidak diketahui", message_en: "Release ts unknown" }]
    },
    "macro:deep_bundles": {
      daily_liquidity_pulse: { status: "WATCH", thermometer: { sofr_iorb_bp: 5.0 }, cash_drain: { flag: false } }
    },
    "quant:diagnostics_2025": {
      stockBondBeta: { beta60d: -0.09, regime: "GROWTH_HEDGE" },
      goldSafeHavenParadox: { corrXauEs1_60d: 0.52, status: "EXPLOSIVE_PARADOX", paradoxActive: true },
      spillover: { net: { XAUUSD: -11.4 } }
    },
    "quant:daily_action_sheet": {
      items: [{ symbol: "XAUUSD", bucket: "WAIT_PULLBACK", maxRiskScalar: 0.5, vetoActive: false }]
    },
    "quant:gex_cta_execution": {
      gex: { products: { ES1: { regime: "POS_GAMMA", netGexUsd1Pct: 240_000_000 } } }
    },
    "quant:wave_c_intel": {
      har_rsv_cjm: { assets: [{ symbol: "XAUUSD", har_vol_5d_pct: 18.4, har_vol_20d_pct: 17.1, cjm_jump_prob_pct: 22.5, cjm_regime: "NORMAL_DIFFUSIVE" }] },
      nowcast_residual_straddle: { straddles: [{ symbol: "XAUUSD", implied_move_pct: 1.45, iv_rv_ratio: 1.18, event_name: "US CPI" }] },
      oil_physical_balance: { regime: "TIGHT_PHYSICAL" },
      boj_boe_watch: { boj: { intervention_risk: "ELEVATED" }, boe: { mpc_stance: "SPLIT_EASING" } }
    },
    "quant:inst_retail_divergence": {
      assets: {
        XAUUSD: {
          asOf: "2026-12-14",
          instScore: 42.5,
          retailScore: -12.0,
          summaryId: "Institusi beli saat ritel jual",
          summaryEn: "Institutions buying while retail sells",
          retailSource: "COT Non-Reportables",
          components: {
            institutional: { cotSmartMoney: { net: 184000, z52w: 1.45 } },
            retail: { cotRetailCrowding: { net: -9200, z52w: -0.62 } }
          }
        }
      }
    },
    "quant:news_catalyst_impact": {
      activeCatalysts: [
        { archetype: "BOE_HAWKISH", label: "BoE Hawkish", headline: "Pound moves on BoE guidance", source: "EODHD", severity: "MEDIUM", assetImpacts: { XAUUSD: { d1MedianPct: 0.42, d5MedianPct: 1.15 } } }
      ]
    }
  }
}

describe("watchTransmissionTrace — 5-Stage Reverse Traceability Engine", () => {
  test("validates symbols strictly and rejects injection strings", async () => {
    const ok = await Effect.runPromise(validateTraceSymbol("xauusd"))
    expect(ok).toBe("XAUUSD")
    const badExit = await Effect.runPromiseExit(validateTraceSymbol("XAU; DROP TABLE"))
    expect(badExit._tag).toBe("Failure")
  })

  test("maps metals, energy, indices, crypto, and FX crosses to exact PG17 raw domains", () => {
    const xauTargets = resolveRawDomainTargets("XAUUSD")
    expect(xauTargets.some((t) => t.domain === "cot" && t.entityKey === "088691")).toBe(true)
    expect(xauTargets.some((t) => t.domain === "comex_stocks" && t.entityKey === "GOLD")).toBe(true)

    const fxCross = resolveRawDomainTargets("EURJPY")
    expect(fxCross.some((t) => t.domain === "g7_cb_watch" && t.entityKey === "ECB")).toBe(true)
    expect(fxCross.some((t) => t.domain === "g7_cb_watch" && t.entityKey === "BOJ")).toBe(true)
    expect(fxCross.some((t) => t.domain === "fx_xccy" && t.entityKey === "EURUSD")).toBe(true)
    expect(fxCross.some((t) => t.domain === "fx_xccy" && t.entityKey === "USDJPY")).toBe(true)
  })

  test("assembles complete 5-stage reverse trace from Outcome down to raw PG17 rows", () => {
    const snaps = makeSampleSnapshots()
    const seriesIds = collectTraceSeriesIds(
      (snaps["assets:impact"] as { assets: Record<string, unknown>[] }).assets[0]!,
      snaps["regime"] as Record<string, unknown>
    )
    expect(seriesIds).toContain("FRED:DFII10")
    expect(seriesIds).toContain("FRED:DFF")

    const meta = new Map([
      ["FRED:DFII10", { seriesId: "FRED:DFII10", label: "10Y TIPS Real Yield", source: "FRED", unit: "%", frequency: "D" }],
      ["FRED:DTWEXBGS", { seriesId: "FRED:DTWEXBGS", label: "Broad USD Index", source: "FRED", unit: "idx", frequency: "D" }]
    ])

    const trace = assembleTransmissionTrace({
      symbol: "XAUUSD",
      previewMode: false,
      asOfUtc: "2026-12-17T06:00:00Z",
      snapshots: snaps,
      seriesRows: [
        { series_id: "FRED:DFII10", ts: "2026-11-20", value: 2.92 },
        { series_id: "FRED:DFII10", ts: "2026-12-15", value: 2.77 },
        { series_id: "FRED:DTWEXBGS", ts: "2026-12-11", value: 125.16 }
      ],
      seriesMeta: meta,
      domainRows: [
        { domain: "comex_stocks", entity_key: "GOLD", record_ts: "2026-12-16", sub_key: "daily", source: "CME", payload_json: { registered: 17200000, eligible: 21500000 } },
        { domain: "cot", entity_key: "088691", record_ts: "2026-12-14", sub_key: "disagg", source: "CFTC", payload_json: { net: 184000, z52w: 1.45 } }
      ]
    })

    expect(trace.symbol).toBe("XAUUSD")
    expect(trace.stage5Outcome.score).toBe(12)
    expect(trace.stage5Outcome.actionBucket).toBe("WAIT_PULLBACK")
    expect(trace.stage5Outcome.scoreWaterfall).toEqual({
      macroContribution: 2,
      flowContribution: -6,
      intelContribution: 8,
      activeDriverCount: 5,
      totalDriverCount: 5
    })
    expect(trace.stage5Outcome.waveC.harVol5dPct).toBe(18.4)
    expect(trace.stage5Outcome.waveC.cjmJumpProbPct).toBe(22.5)

    expect(trace.stage4GatesAndFlow.gates).toHaveLength(5)
    expect(trace.stage4GatesAndFlow.gates.find((g) => g.id === "r2_gold_paradox")?.status).toBe("BREAK")
    expect(trace.stage4GatesAndFlow.gates.find((g) => g.id === "r5_flow_crowding")?.status).toBe("BREAK")
    expect(trace.stage4GatesAndFlow.positioning.divergenceGap).toBe(54.5)
    expect(trace.stage4GatesAndFlow.activeCatalysts[0]?.matchesAsset).toBe(true)

    expect(trace.stage3DriversAndPipes.topPipeId).toBe("l2_rates")
    expect(trace.stage3DriversAndPipes.driversByDomain.MACRO).toHaveLength(2)
    expect(trace.stage3DriversAndPipes.driversByDomain.FLOW).toHaveLength(2)
    expect(trace.stage3DriversAndPipes.driversByDomain.INTEL).toHaveLength(1)

    expect(trace.stage2PillarsAndFormulas.pillars).toHaveLength(6)
    const pillarB = trace.stage2PillarsAndFormulas.pillars.find((p) => p.pillarId === "B")!
    expect(pillarB.isPrimaryForAsset).toBe(true)
    expect(pillarB.zFormula).toContain("DFII10")
    expect(pillarB.gaps).toHaveLength(1)

    expect(trace.stage1RawEvidence.seriesCount).toBe(2)
    expect(trace.stage1RawEvidence.seriesObservations[0]?.delta20d).toBe(-0.15)
    expect(trace.stage1RawEvidence.domainRowCount).toBe(2)
    expect(trace.stage1RawEvidence.domainRawRows[0]?.summaryMetrics.length).toBeGreaterThan(0)
  })

  test("summarizeDomainPayload extracts concise scalar metrics without leaking huge objects", () => {
    const metrics = summarizeDomainPayload({ net: 184000, z52w: 1.45678, raw: { giant: true }, notes: "skip" })
    expect(metrics.map((m) => m.key)).toEqual(["net", "z52w"])
    expect(metrics[1]?.value).toBe("1.457")
  })

  test("hygiene: trace API files obey <= 650 LOC and zero comments", () => {
    for (const rel of ["watchTransmissionTrace.ts", "watchTransmissionTraceHelpers.ts", "watchTransmissionTraceMappers.ts"]) {
      const text = readFileSync(resolve(import.meta.dir, rel), "utf8")
      const lines = text.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(text).not.toMatch(/^\s*\/\//m)
      expect(text).not.toMatch(/\/\*/)
    }
  })
})
