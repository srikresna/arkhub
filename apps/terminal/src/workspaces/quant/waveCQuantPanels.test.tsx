import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { ReactElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import type { WaveCIntelBundle } from "@phark/shared"
import { TerminalProvider } from "@/context/TerminalContext"
import { TooltipProvider } from "@/components/ui/tooltip"
import { QuantHarCjmCard } from "./QuantHarCjmCard"
import { QuantCharmVannaTimelineCard } from "./QuantCharmVannaTimelineCard"
import { QuantStraddleResidualCard } from "./QuantStraddleResidualCard"
import { BojBoeDeepWatchCard, OilPhysicalBalanceCard } from "@/workspaces/desks/DeskOilBojBoePanel"

function renderWithProviders(node: ReactElement, initialBundle?: WaveCIntelBundle): string {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 120_000 } }
  })
  if (initialBundle) {
    client.setQueryData(["watch", "quant", "wave-c"], initialBundle)
  }
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <TerminalProvider>
        <TooltipProvider>{node}</TooltipProvider>
      </TerminalProvider>
    </QueryClientProvider>
  )
}

const SAMPLE_WAVE_C_BUNDLE: WaveCIntelBundle = {
  as_of_utc: "2026-12-16T15:30:00Z",
  display_only: true,
  har_rsv_cjm: {
    as_of: "2026-12-16",
    model: "HAR_RSV_HARQ_CJM_2STATE",
    assets: [
      {
        symbol: "ES1",
        rv_ann_pct: 14.8,
        rsv_down_ann_pct: 11.4,
        rsv_up_ann_pct: 9.2,
        downside_share_pct: 60.5,
        har_rsv_forecast_1d_pct: 15.9,
        har_rsv_forecast_5d_pct: 16.4,
        vol_regime: "ELEVATED",
        cjm_state: "RISK_ON",
        cjm_jump_prob: 0.18,
        cjm_run_length_days: 19,
        cjm_jump_penalty: 25,
        n_obs: 504
      },
      {
        symbol: "XAUUSD",
        rv_ann_pct: 22.4,
        rsv_down_ann_pct: 18.6,
        rsv_up_ann_pct: 12.1,
        downside_share_pct: 70.3,
        har_rsv_forecast_1d_pct: 24.1,
        har_rsv_forecast_5d_pct: 23.0,
        vol_regime: "STRESS",
        cjm_state: "STRESS_JUMP",
        cjm_jump_prob: 0.74,
        cjm_run_length_days: 4,
        cjm_jump_penalty: 25,
        n_obs: 504
      }
    ]
  },
  charm_vanna_timeline: {
    as_of_utc: "2026-12-16T15:30:00Z",
    symbol: "ES1",
    spot: 6045.5,
    net_gex_regime: "NEG_GAMMA",
    inherited_oi_share_pct: 64.2,
    intraday_flow_share_pct: 35.8,
    last_30m_momentum_signal: {
      state: "MOMENTUM_AMPLIFY",
      rest_of_day_ret_pct: -0.68,
      gex_conditioned: true,
      rationale_id: "Gamma negatif memicu akselerasi arus lindung nilai 30 menit terakhir.",
      rationale_en: "Negative gamma amplifies directional dealer hedging into the final 30 minutes."
    },
    hourly_rth_curve: [
      { hour_et: "09:30", charm_delta_m: -120.5, vanna_delta_m: 85.2, inherited_oi_m: -75.0, intraday_flow_m: -45.5, net_hedge_m: -35.3 },
      { hour_et: "11:00", charm_delta_m: -180.0, vanna_delta_m: 40.0, inherited_oi_m: -115.0, intraday_flow_m: -65.0, net_hedge_m: -140.0 },
      { hour_et: "13:00", charm_delta_m: -245.4, vanna_delta_m: -30.2, inherited_oi_m: -160.0, intraday_flow_m: -85.4, net_hedge_m: -275.6 },
      { hour_et: "15:00", charm_delta_m: -310.0, vanna_delta_m: -95.5, inherited_oi_m: -210.0, intraday_flow_m: -100.0, net_hedge_m: -405.5 },
      { hour_et: "16:00", charm_delta_m: -390.2, vanna_delta_m: -110.0, inherited_oi_m: -260.0, intraday_flow_m: -130.2, net_hedge_m: -500.2 }
    ],
    voi_dealer_flows: [
      { symbol: "ES1", volume_oi_ratio: 1.42, oi_change: 18450, flow_type: "OPENING_BUILD", as_of: "2026-12-16" },
      { symbol: "XAUUSD", volume_oi_ratio: 0.94, oi_change: -9200, flow_type: "CLOSING_UNWIND", as_of: "2026-12-16" },
      { symbol: "EURUSD", volume_oi_ratio: 1.85, oi_change: 120, flow_type: "CHURN", as_of: "2026-12-16" }
    ]
  },
  oil_physical_balance: {
    as_of: "2026-12-16",
    composite_score: 1.32,
    regime: "TIGHT_PHYSICAL",
    cushing_seasonal_z: -1.65,
    wti_brent_spread: -3.85,
    prompt_backwardation: 0.72,
    crack_321_usd: 26.4,
    refinery_util_pct: 92.8,
    opec_spare_mbd: 4.15,
    shadow_fleet_count: 618,
    shadow_fleet_delta_4w: 14,
    summary_id: "Pasokan fisik minyak ketat akibat penarikan stok Cushing dan backwardation depan.",
    summary_en: "Physical crude balance is tight on Cushing draws and firm prompt backwardation."
  },
  boj_boe_watch: {
    as_of: "2026-12-16",
    boj: {
      usdjpy_spot: 156.85,
      usdjpy_20d_chg_pct: 2.75,
      intervention_risk: "HIGH_ALERT",
      intervention_score: 82,
      last_mof_intervention_100m_jpy: -55300,
      ois_priced_12m_bp: 42.5,
      cb_tone_score: 0.64,
      summary_id: "Tekanan intervensi MoF meningkat tajam mendekati zona 158.",
      summary_en: "MoF FX intervention pressure is elevated approaching the 158 zone."
    },
    boe: {
      uk_services_cpi_yoy: 4.9,
      uk_wage_yoy: 5.2,
      sonia_priced_12m_bp: -58.0,
      mpc_stance: "HAWKISH_HOLD",
      cb_tone_score: 0.35,
      summary_id: "Inflasi jasa UK dan pertumbuhan upah menahan MPC pada sikap hawkish hold.",
      summary_en: "Sticky UK services inflation and wage growth keep MPC in a hawkish hold."
    }
  },
  nowcast_residual_straddle: {
    as_of: "2026-12-16",
    nowcasts: [
      {
        indicator: "RETAIL_SALES",
        label: "US Retail Sales MoM",
        consensus: 0.3,
        residual_est: 0.18,
        model_est: 0.48,
        residual_z: 0.92,
        kalshi_aligned: true,
        conviction_gate: "GATED_SIGNAL",
        direction: "HAWKISH_BEAT",
        oos_skill_pct: 3.4,
        hit_rate_pct: 76.9
      },
      {
        indicator: "NFP",
        label: "US Nonfarm Payrolls",
        consensus: 185,
        residual_est: -12,
        model_est: 173,
        residual_z: -0.28,
        kalshi_aligned: false,
        conviction_gate: "EXPERIMENTAL",
        direction: "NEUTRAL",
        oos_skill_pct: -8.5,
        hit_rate_pct: 51.2
      }
    ],
    straddles: [
      {
        event_family: "CPI",
        symbol: "ES1",
        implied_move_pct: 1.35,
        realized_median_pct: 0.85,
        realized_p75_pct: 1.18,
        iv_rv_ratio: 1.59,
        verdict: "IV_CRUSH_RICH",
        sample_n: 28
      },
      {
        event_family: "FOMC",
        symbol: "XAUUSD",
        implied_move_pct: 0.72,
        realized_median_pct: 0.95,
        realized_p75_pct: 1.34,
        iv_rv_ratio: 0.76,
        verdict: "UNDERPRICED_VOL",
        sample_n: 24
      },
      {
        event_family: "NFP",
        symbol: "EURUSD",
        implied_move_pct: 0.65,
        realized_median_pct: 0.63,
        realized_p75_pct: 0.88,
        iv_rv_ratio: 1.03,
        verdict: "FAIR_VOL",
        sample_n: 30
      }
    ]
  }
}

const NAN_POISON_BUNDLE: WaveCIntelBundle = {
  as_of_utc: null,
  display_only: true,
  har_rsv_cjm: {
    as_of: null,
    model: "HAR_RSV_HARQ_CJM_2STATE",
    assets: [
      {
        symbol: "ES1",
        rv_ann_pct: Number.NaN,
        rsv_down_ann_pct: Number.POSITIVE_INFINITY,
        rsv_up_ann_pct: Number.NEGATIVE_INFINITY,
        downside_share_pct: Number.NaN,
        har_rsv_forecast_1d_pct: Number.NaN,
        har_rsv_forecast_5d_pct: null,
        vol_regime: "CALM",
        cjm_state: "RISK_ON",
        cjm_jump_prob: Number.NaN,
        cjm_run_length_days: Number.POSITIVE_INFINITY,
        cjm_jump_penalty: Number.NaN,
        n_obs: 0
      }
    ]
  },
  charm_vanna_timeline: {
    as_of_utc: null,
    symbol: "ES1",
    spot: Number.NaN,
    net_gex_regime: null,
    inherited_oi_share_pct: Number.NaN,
    intraday_flow_share_pct: Number.POSITIVE_INFINITY,
    last_30m_momentum_signal: {
      state: "NEUTRAL",
      rest_of_day_ret_pct: Number.NaN,
      gex_conditioned: false,
      rationale_id: "",
      rationale_en: ""
    },
    hourly_rth_curve: [
      { hour_et: "09:30", charm_delta_m: Number.NaN, vanna_delta_m: Number.POSITIVE_INFINITY, inherited_oi_m: 0, intraday_flow_m: 0, net_hedge_m: Number.NaN }
    ],
    voi_dealer_flows: [
      { symbol: "ES1", volume_oi_ratio: Number.NaN, oi_change: Number.POSITIVE_INFINITY, flow_type: "CHURN", as_of: null }
    ]
  },
  oil_physical_balance: {
    as_of: null,
    composite_score: Number.NaN,
    regime: "BALANCED",
    cushing_seasonal_z: Number.NaN,
    wti_brent_spread: Number.POSITIVE_INFINITY,
    prompt_backwardation: Number.NaN,
    crack_321_usd: Number.NaN,
    refinery_util_pct: Number.NaN,
    opec_spare_mbd: Number.NaN,
    shadow_fleet_count: Number.NaN,
    shadow_fleet_delta_4w: Number.NaN,
    summary_id: "",
    summary_en: ""
  },
  boj_boe_watch: {
    as_of: null,
    boj: {
      usdjpy_spot: Number.NaN,
      usdjpy_20d_chg_pct: Number.NaN,
      intervention_risk: "LOW",
      intervention_score: Number.POSITIVE_INFINITY,
      last_mof_intervention_100m_jpy: Number.NaN,
      ois_priced_12m_bp: Number.NaN,
      cb_tone_score: Number.NaN,
      summary_id: "",
      summary_en: ""
    },
    boe: {
      uk_services_cpi_yoy: Number.NaN,
      uk_wage_yoy: Number.NaN,
      sonia_priced_12m_bp: Number.NaN,
      mpc_stance: "SPLIT_EASING",
      cb_tone_score: Number.NaN,
      summary_id: "",
      summary_en: ""
    }
  },
  nowcast_residual_straddle: {
    as_of: null,
    nowcasts: [
      {
        indicator: "CPI",
        label: "US CPI",
        consensus: Number.NaN,
        residual_est: Number.NaN,
        model_est: Number.POSITIVE_INFINITY,
        residual_z: Number.NaN,
        kalshi_aligned: null,
        conviction_gate: "NEUTRAL_LOW_CONVICTION",
        direction: null,
        oos_skill_pct: Number.NaN,
        hit_rate_pct: Number.NaN
      }
    ],
    straddles: [
      {
        event_family: "CPI",
        symbol: "ES1",
        implied_move_pct: Number.NaN,
        realized_median_pct: Number.POSITIVE_INFINITY,
        realized_p75_pct: Number.NaN,
        iv_rv_ratio: Number.NaN,
        verdict: "FAIR_VOL",
        sample_n: 0
      }
    ]
  }
}

describe("Wave C Quant & Desk UI Panels", () => {
  test("QuantHarCjmCard renders HAR-RSV semivariance and RQ-11 2-State CJM across assets", () => {
    const html = renderWithProviders(<QuantHarCjmCard dataOverride={SAMPLE_WAVE_C_BUNDLE} />)
    expect(html).toContain("RQ-11")
    expect(html).toContain("DISPLAY_ONLY")
    expect(html).toContain("ES1")
    expect(html).toContain("XAUUSD")
    expect(html).toContain("RISK_ON")
    expect(html).toContain("STRESS_JUMP")
    expect(html).toContain("74%")
    expect(html).toContain("60.5%")
    expect(html).toContain("70.3%")
    expect(html).toContain("15.9%")
    expect(html).toContain("24.1%")
    expect(html).toContain("25")
    expect(html).not.toContain("NaN")
    expect(html).not.toContain("Infinity")
  })

  test("QuantCharmVannaTimelineCard renders Inherited-OI split, RTH SVG chart, Last-30m momentum, and VOI table", () => {
    const html = renderWithProviders(<QuantCharmVannaTimelineCard dataOverride={SAMPLE_WAVE_C_BUNDLE} />)
    expect(html).toContain("64.2%")
    expect(html).toContain("35.8%")
    expect(html).toContain("MOMENTUM_AMPLIFY")
    expect(html).toContain("<svg")
    expect(html).toContain("09:30")
    expect(html).toContain("16:00")
    expect(html).toContain("OPENING_BUILD")
    expect(html).toContain("CLOSING_UNWIND")
    expect(html).toContain("CHURN")
    expect(html).toContain("1.42x")
    expect(html).not.toContain("NaN")
    expect(html).not.toContain("Infinity")
  })

  test("DeskOilBojBoePanel renders OilPhysicalBalanceCard and BojBoeDeepWatchCard with all domain metrics", () => {
    const oilHtml = renderWithProviders(
      <OilPhysicalBalanceCard isId={false} dataOverride={SAMPLE_WAVE_C_BUNDLE} />
    )
    expect(oilHtml).toContain("TIGHT_PHYSICAL")
    expect(oilHtml).toContain("+1.32")
    expect(oilHtml).toContain("-1.65σ")
    expect(oilHtml).toContain("-3.85")
    expect(oilHtml).toContain("+0.72")
    expect(oilHtml).toContain("26.40")
    expect(oilHtml).toContain("92.8%")
    expect(oilHtml).toContain("4.15")
    expect(oilHtml).toContain("618")
    expect(oilHtml).toContain("+14")
    expect(oilHtml).not.toContain("NaN")

    const fxHtml = renderWithProviders(
      <BojBoeDeepWatchCard isId={false} dataOverride={SAMPLE_WAVE_C_BUNDLE} />
    )
    expect(fxHtml).toContain("BoJ")
    expect(fxHtml).toContain("BoE")
    expect(fxHtml).toContain("156.85")
    expect(fxHtml).toContain("HIGH_ALERT")
    expect(fxHtml).toContain("82")
    expect(fxHtml).toContain("+42.5 bp")
    expect(fxHtml).toContain("4.9%")
    expect(fxHtml).toContain("5.2%")
    expect(fxHtml).toContain("-58.0 bp")
    expect(fxHtml).toContain("HAWKISH_HOLD")
    expect(fxHtml).not.toContain("NaN")
  })

  test("QuantStraddleResidualCard renders RQ-10v2 nowcasts and Pre-Event Straddle IV/RV gauge", () => {
    const html = renderWithProviders(<QuantStraddleResidualCard dataOverride={SAMPLE_WAVE_C_BUNDLE} />)
    expect(html).toContain("RQ-10v2")
    expect(html).toContain("US Retail Sales MoM")
    expect(html).toContain("GATED_SIGNAL")
    expect(html).toContain("EXPERIMENTAL")
    expect(html).toContain("+0.92σ")
    expect(html).toContain("76.9%")
    expect(html).toContain("IV_CRUSH_RICH")
    expect(html).toContain("UNDERPRICED_VOL")
    expect(html).toContain("FAIR_VOL")
    expect(html).toContain("1.59x")
    expect(html).toContain("0.76x")
    expect(html).not.toContain("NaN")
    expect(html).not.toContain("Infinity")
  })

  test("all Wave C panels handle null, empty arrays, loading, and NaN/Infinity without crashing or leaking NaN", () => {
    const cases: readonly ReactElement[] = [
      <QuantHarCjmCard key="h-null" dataOverride={null} />,
      <QuantHarCjmCard key="h-nan" dataOverride={NAN_POISON_BUNDLE} />,
      <QuantHarCjmCard key="h-load" isLoadingOverride />,
      <QuantCharmVannaTimelineCard key="c-null" dataOverride={null} />,
      <QuantCharmVannaTimelineCard key="c-nan" dataOverride={NAN_POISON_BUNDLE} />,
      <QuantCharmVannaTimelineCard key="c-load" isLoadingOverride />,
      <OilPhysicalBalanceCard key="o-null" isId dataOverride={null} />,
      <OilPhysicalBalanceCard key="o-nan" isId dataOverride={NAN_POISON_BUNDLE} />,
      <OilPhysicalBalanceCard key="o-load" isId isLoadingOverride />,
      <BojBoeDeepWatchCard key="b-null" isId dataOverride={null} />,
      <BojBoeDeepWatchCard key="b-nan" isId dataOverride={NAN_POISON_BUNDLE} />,
      <BojBoeDeepWatchCard key="b-load" isId isLoadingOverride />,
      <QuantStraddleResidualCard key="s-null" dataOverride={null} />,
      <QuantStraddleResidualCard key="s-nan" dataOverride={NAN_POISON_BUNDLE} />,
      <QuantStraddleResidualCard key="s-load" isLoadingOverride />
    ]

    for (const node of cases) {
      const html = renderWithProviders(node)
      expect(html.length).toBeGreaterThan(20)
      expect(html).not.toContain("NaN")
      expect(html).not.toContain("Infinity")
    }
  })

  test("enforces shared query key, parent mounts, <= 650 LOC, zero comments, and zero Recharts fragments", () => {
    const panelFiles = [
      resolve(import.meta.dir, "QuantHarCjmCard.tsx"),
      resolve(import.meta.dir, "QuantCharmVannaTimelineCard.tsx"),
      resolve(import.meta.dir, "QuantStraddleResidualCard.tsx"),
      resolve(import.meta.dir, "../desks/DeskOilBojBoePanel.tsx")
    ]
    const parentMounts: readonly [string, string][] = [
      [resolve(import.meta.dir, "QuantMatrixWorkspace.tsx"), "QuantHarCjmCard"],
      [resolve(import.meta.dir, "QuantGexCtaRvPanel.tsx"), "QuantCharmVannaTimelineCard"],
      [resolve(import.meta.dir, "QuantEventsAuditWorkspace.tsx"), "QuantStraddleResidualCard"],
      [resolve(import.meta.dir, "../desks/DeskCommoditiesPage.tsx"), "OilPhysicalBalanceCard"],
      [resolve(import.meta.dir, "../desks/DeskGlobalFxPage.tsx"), "BojBoeDeepWatchCard"]
    ]
    const allFiles = [
      ...panelFiles,
      ...parentMounts.map(([p]) => p),
      resolve(import.meta.dir, "waveCQuantPanels.test.tsx")
    ]

    for (const p of panelFiles) {
      const src = readFileSync(p, "utf8")
      expect(src).toContain('["watch", "quant", "wave-c"]')
      expect(src).toContain("watchApi.quantWaveC")
      expect(src).toContain("120_000")
      expect(src).toContain("retry: false")
    }

    for (const [p, token] of parentMounts) {
      const src = readFileSync(p, "utf8")
      expect(src).toContain(token)
    }

    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g
    const proseEmDashRe = /[A-Za-z0-9]\s*—\s*[A-Za-z0-9]/

    for (const filePath of allFiles) {
      const content = readFileSync(filePath, "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(proseEmDashRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})
