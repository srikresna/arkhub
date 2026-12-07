import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { WatchDecisionSheetResponse } from "@/lib/api"
import {
  formatActionRuleSummary,
  formatRuleToken,
  normalizeDecisionSheetResponse
} from "./dailyActionSheetHelpers"
import { buildOverviewInstStressModel } from "./OverviewInstStressStrip"
import { buildOverviewHeroKpis, computeCalendarTargetDelta } from "./OverviewKpiHeader"
import { isAssetDisplayOnlyPendingRq09 } from "./OverviewAssetMap"

describe("V-10 Daily Action Sheet parseExpectancy, rule tokens, and systemic KPI copy", () => {
  test("reads fallbackUsed and quadrantUsed so unconditional fallback never leaks active Dalio quadrant", () => {
    const response: WatchDecisionSheetResponse = {
      available: true,
      asOfUtc: "2026-12-06T00:00:00Z",
      decisionSheet: {
        asOf: "2026-12-05",
        regimeContext: {
          regimeScore: 0.45,
          dalioQuadrant: "STAGFLATION",
          systemicRisk: { status: "ELEVATED", deltaArZ: 1.25, elevated: true }
        }
      },
      items: [
        {
          rank: 1,
          symbol: "XAUUSD",
          name: "Gold",
          group: "METALS",
          bucket: "TOP_LONGS",
          direction: "LONG",
          vetoActive: false,
          maxRiskScalar: 0.75,
          ruleFired: "SYSTEMIC_DELTA_AR_ELEVATED_0_75X",
          rulesApplied: [
            "SYSTEMIC_DELTA_AR_ELEVATED_0_75X",
            "STRETCH_20DMA_GE_2ATR_WAIT_PULLBACK",
            "IMPACT_20D_MIXED_NO_EDGE"
          ],
          horizon: "5-20D",
          score20d: 48,
          verdict20d: "TAILWIND",
          conditionalExpectancy: {
            scoreBucket: "STRONG_BULL",
            quadrantUsed: "ALL",
            fallbackUsed: true,
            sampleN: 11,
            hitRate20dPct: 58.3,
            median20dPct: 1.9,
            directionalMedian20dPct: 1.9,
            cvar5_20dPct: -4.2,
            confidenceTier: "LOW"
          }
        }
      ],
      openBookSummary: null
    }

    const norm = normalizeDecisionSheetResponse(response)
    const exp = norm.items[0]?.conditionalExpectancy
    expect(exp).not.toBeNull()
    expect(exp?.usedFallback).toBe(true)
    expect(exp?.quadrant).toBe("ALL")
    expect(exp?.sampleN).toBe(11)
  })

  test("maps SYSTEMIC_DELTA_AR_ELEVATED_0_75X, STRETCH_20DMA_GE_2ATR_WAIT_PULLBACK, and IMPACT_20D_MIXED_NO_EDGE", () => {
    expect(formatRuleToken("SYSTEMIC_DELTA_AR_ELEVATED_0_75X", false)).toBe("Systemic ΔAR 0.75×")
    expect(formatRuleToken("SYSTEMIC_DELTA_AR_ELEVATED_0_75X", true)).toBe("ΔAR Sistemik 0.75×")
    expect(formatRuleToken("STRETCH_20DMA_GE_2ATR_WAIT_PULLBACK", false)).toBe("Wait Pullback ≥2 ATR")
    expect(formatRuleToken("STRETCH_20DMA_GE_2ATR_WAIT_PULLBACK", true)).toBe("Tunggu Pullback ≥2 ATR")
    expect(formatRuleToken("IMPACT_20D_MIXED_NO_EDGE", false)).toBe("20D Mixed (No Edge)")
    expect(formatRuleToken("IMPACT_20D_MIXED_NO_EDGE", true)).toBe("20D Campuran (Tanpa Edge)")
  })

  test("DailyActionSheetCard renders 0.75x copy for 1.0-1.5σ and 0.5x copy for >1.5σ", () => {
    const src = readFileSync(resolve(import.meta.dir, "DailyActionSheetCard.tsx"), "utf8")
    expect(src).toContain("1.0–1.5σ")
    expect(src).toContain("0.75×")
    expect(src).toContain(">1.5σ")
    expect(src).toContain("0.5×")
    expect(src).not.toContain(">1.0σ → 0.5× Cap")
    expect(src).not.toContain(">1.0σ → Cap 0.5×")
  })
})

describe("V-11 OverviewInstStressStrip false-positive red alerts", () => {
  test("does not trigger red G8 FX Carry Veto on MILD_USD_SHORTAGE and triggers only on exact USD_SHORTAGE", () => {
    const mild = buildOverviewInstStressModel(
      {
        i095_global_fx_flows: {
          fx_xccy_term_structure: {
            pairs: [
              { pair: "EURUSD", front_3m_bp: -28, state: "MILD_USD_SHORTAGE", rate_quality: "ois_exact" }
            ]
          }
        },
        fx_g8_institutional: {
          xccy_7pairs: {
            EURUSD: { status: "ok", state: "MILD_USD_SHORTAGE" }
          },
          policy_diffusion: { net_diffusion_pct: 12.5 }
        }
      },
      false
    )
    expect(mild.g8FxPill?.variant).toBe("profit")
    expect(mild.g8FxPill?.label).not.toContain("Carry Veto")

    const severe = buildOverviewInstStressModel(
      {
        i095_global_fx_flows: {
          fx_xccy_term_structure: {
            pairs: [
              { pair: "EURUSD", front_3m_bp: -55, state: "USD_SHORTAGE", rate_quality: "ois_exact" }
            ]
          }
        },
        fx_g8_institutional: {
          xccy_7pairs: {},
          policy_diffusion: { net_diffusion_pct: 12.5 }
        }
      },
      false
    )
    expect(severe.g8FxPill?.variant).toBe("loss")
    expect(severe.g8FxPill?.label).toContain("Carry Veto")
  })

  test("respects worstXccy.state so USDJPY NORMAL at -30bp is not flagged as red SHORTAGE", () => {
    const model = buildOverviewInstStressModel(
      {
        i095_global_fx_flows: {
          fx_xccy_term_structure: {
            pairs: [
              { pair: "USDJPY", front_3m_bp: -30, state: "NORMAL", rate_quality: "secured_repo_curve" }
            ]
          }
        }
      },
      false
    )
    const xccyTile = model.tiles.find((t) => t.id === "worst_xccy")
    expect(xccyTile).toBeDefined()
    expect(xccyTile?.badge).toBe("NORMAL")
    expect(xccyTile?.variant).toBe("profit")
  })

  test("aligns UST Basis-Trade tile with canonical basis_trade_squeeze and amber CROWDED (REPO CALM)", () => {
    const calmCrowded = buildOverviewInstStressModel(
      {
        i096_cot_matrix_30: {
          basis_trade_squeeze: false,
          crowded_count: 5,
          total_contracts: 30,
          groups: {
            rates: [{ instrument: "ZN", z_3y: -1.9 }]
          }
        }
      },
      false
    )
    const crowdedTile = calmCrowded.tiles.find((t) => t.id === "basis_trade")
    expect(crowdedTile?.badge).toBe("CROWDED (REPO CALM)")
    expect(crowdedTile?.variant).toBe("warn")

    const realSqueeze = buildOverviewInstStressModel(
      {
        i096_cot_matrix_30: {
          basis_trade_squeeze: true,
          crowded_count: 6,
          total_contracts: 30,
          groups: {
            rates: [{ instrument: "ZN", z_3y: -2.2 }]
          }
        }
      },
      false
    )
    const squeezeTile = realSqueeze.tiles.find((t) => t.id === "basis_trade")
    expect(squeezeTile?.badge).toBe("SQUEEZE")
    expect(squeezeTile?.variant).toBe("loss")
  })

  test("ranks XCCY MILD_USD_SHORTAGE above deeper USDJPY NORMAL and localizes ID badges", () => {
    const model = buildOverviewInstStressModel(
      {
        i095_global_fx_flows: {
          as_of: "2026-12-06",
          fx_xccy_term_structure: {
            as_of: "2026-12-06",
            pairs: [
              { pair: "USDJPY", front_3m_bp: -26.5, state: "NORMAL", rate_quality: "secured_repo_curve" },
              { pair: "AUDUSD", front_3m_bp: -18.2, state: "MILD_USD_SHORTAGE", rate_quality: "ois_exact" }
            ]
          }
        },
        i096_cot_matrix_30: {
          as_of: "2026-12-05",
          basis_trade_squeeze: false,
          crowded_count: 5,
          total_contracts: 30,
          groups: { rates: [{ instrument: "ZN", z_3y: -1.9 }] }
        },
        i095_metals_energy: {
          as_of: "2026-12-06",
          comex_stocks: [{ metal: "GOLD", registered_pct: 32.1, ts: "2026-12-06" }]
        }
      },
      true
    )
    const xccy = model.tiles.find((t) => t.id === "worst_xccy")
    expect(xccy?.value).toContain("AUDUSD")
    expect(xccy?.variant).toBe("warn")
    expect(xccy?.asOf).toBe("2026-12-06")
    expect(xccy?.seriesId).toBe("XCCY:AUDUSD_3M")
    const basis = model.tiles.find((t) => t.id === "basis_trade")
    expect(basis?.badge).toBe("PADAT (REPO TENANG)")
    const comm = model.tiles.find((t) => t.id === "phys_comm")
    expect(comm?.badge).toBe("PASOKAN AMAN")
  })
})

describe("Wave A/B Overview KPI Net Liquidity, FLAT entries, compound haircuts, and RQ-09 badges", () => {
  test("computes Net Liquidity 4W calendar delta instead of 20-week index delta and avoids FRED:WALCL mismatch", () => {
    const history = Array.from({ length: 25 }, (_, i) => {
      const dt = new Date(Date.UTC(2026, 5, 1 + i * 7)).toISOString().slice(0, 10)
      return { ts: dt, net_liquidity_b: 5800 + i * 5 }
    })
    const kpis = buildOverviewHeroKpis({
      liquidity: { history },
      seriesBundles: {
        "FRED:WALCL": {
          latest: { ts: "2026-12-04", value: 6740000 },
          points: [["2026-12-04", 6740000]]
        }
      }
    })
    const liq = kpis.find((k) => k.id === "NET_LIQUIDITY")
    expect(liq).toBeDefined()
    expect(liq?.seriesId).toBe("NET_LIQUIDITY")
    expect(liq?.displaySeriesLabel).toContain("WALCL − TGA − RRP")
    expect(liq?.isComposite).toBe(true)
    expect(liq?.delta).toBe(20)
    expect(liq?.deltaText).toBe("+20B (4W)")
    expect(computeCalendarTargetDelta(history.map((h) => [h.ts, h.net_liquidity_b] as const), 28)).toBe(20)
  })

  test("never fabricates Entry/SL on FLAT rows and surfaces compound haircut chain when scalar hits 0", () => {
    const response: WatchDecisionSheetResponse = {
      available: true,
      asOfUtc: "2026-12-06T00:00:00Z",
      decisionSheet: { asOf: "2026-12-05" },
      items: [
        {
          rank: 1,
          symbol: "GBPUSD",
          name: "British Pound",
          group: "FX",
          bucket: "FLAT_VETOED",
          direction: "FLAT",
          vetoActive: false,
          maxRiskScalar: 0,
          ruleFired: "SYSTEMIC_DELTA_AR_ELEVATED_0_75X",
          rulesApplied: [
            "FAST_1_5D_CONFLICT_CAP_0_50",
            "WALKFORWARD_DECAY_0_5X",
            "SYSTEMIC_DELTA_AR_ELEVATED_0_75X"
          ],
          horizon: "FLAT",
          score20d: -67,
          verdict20d: "HEADWIND",
          spotPrice: 1.275,
          entryTrigger: null,
          invalidationLevel: null
        }
      ],
      openBookSummary: null
    }
    const norm = normalizeDecisionSheetResponse(response)
    const row = norm.items[0]
    expect(row.entryTrigger).toBeNull()
    expect(row.invalidationLevel).toBeNull()
    const summary = formatActionRuleSummary(row, false)
    expect(summary).toContain("×")
    expect(summary).toContain("< 0.25× → 0")
  })

  test("identifies DISPLAY_ONLY_PENDING_RQ09 assets via driver calibration_status", () => {
    expect(
      isAssetDisplayOnlyPendingRq09({
        symbol: "AUDUSD",
        name: "Australian Dollar",
        group: "FX",
        score: 25,
        verdict: "TAILWIND",
        tailwind_count: 1,
        headwind_count: 0,
        verdict_id: "Tailwind",
        verdict_en: "Tailwind",
        drivers: [
          {
            id: "d1",
            domain: "MACRO",
            label: "Rate Diff",
            reading: "+10bp",
            impact: 1,
            weight: 10,
            reason_id: "",
            reason_en: "",
            calibration_status: "DISPLAY_ONLY_PENDING_RQ09"
          }
        ]
      })
    ).toBe(true)
  })
})
