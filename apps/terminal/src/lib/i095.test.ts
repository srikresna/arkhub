import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import {
  buildDeribitSurfaceReceipt,
  buildMetalsBasisMomReceipt,
  buildMultiFxXccyReceipt,
  buildRnskReceipt,
  receiptToCsv,
  receiptToMarkdown
} from "./auditReceipts"
import {
  cboeVolStressTone,
  eiaWowPolarityTone,
  formatEiaInventoryValue,
  formatEiaWowChange,
  formatMmfBillions,
  formatMofYenBillions,
  formatOfrRepoSub,
  formatOfrRepoValue,
  scaleEiaValue
} from "./i096Format"
import { resolveSeriesGlossaryKey } from "../components/funnel/ProvenanceDrawer"

describe("auditReceiptsI095 glass-box builders", () => {
  test("buildRnskReceipt formats Bakshi-Kapadia-Madan RNSK with F_pcp & 25d skew rows", () => {
    const receipt = buildRnskReceipt({
      asOf: "2026-12-04",
      rows: [
        {
          symbol: "OG",
          ts: "2026-12-03",
          rnsk: 0.046,
          skew_25d: 1.45,
          curve_regime: "CALL_SKEW",
          iv_atm: 18.2,
          status: "ok"
        },
        {
          symbol: "ES",
          ts: "2026-12-03",
          rnsk: -2.379,
          skew_25d: -5.2,
          curve_regime: "PUT_SKEW",
          iv_atm: 14.8,
          status: "ok"
        }
      ]
    })

    expect(receipt.id).toBe("i095-cme-options-rnsk")
    expect(receipt.headlineValue).toContain("OG RNSK +0.046")
    expect(receipt.headlineValue).toContain("2/2 active")
    expect(receipt.formula).toContain("F_pcp = K + e^{rT}(C - P)")
    expect(receipt.steps).toHaveLength(2)
    expect(receipt.steps[0].contribution).toBe("RNSK +0.046")
    expect(receipt.steps[1].contribution).toBe("RNSK -2.379")
    expect(receipt.pythonSnippet).toContain("cme_options_settlements")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
    expect(receipt.pythonSnippet).not.toContain("/api/watch/flow")
    expect(receiptToCsv(receipt)).toContain("i095-cme-options-rnsk")
    expect(receiptToMarkdown(receipt)).toContain("CME Options Risk-Neutral Skewness")
  })

  test("buildMetalsBasisMomReceipt formats Boons-Prado 2019 formula with 4dp HG and cme_settlements", () => {
    const receipt = buildMetalsBasisMomReceipt({
      asOf: "2026-12-04",
      rows: [
        {
          symbol: "HG",
          ts: "2026-12-03",
          front_price: 5.6235,
          next_price: 5.6712,
          ann_basis_pct: -4.87,
          slope_pct: -0.85,
          basis_mom_20d: 1.4,
          basis_mom_60d: null,
          regime: "CONTANGO",
          status: "ok"
        }
      ]
    })

    expect(receipt.id).toBe("i095-metals-basis-momentum")
    expect(receipt.headlineValue).toBe("HG -4.87% (CONTANGO)")
    expect(receipt.formula).toContain("Prod(1 + r_front, w)")
    expect(receipt.steps).toHaveLength(1)
    expect(receipt.steps[0].rawValue).toBe("F1 5.6235 / F2 5.6712")
    expect(receipt.steps[0].contribution).toContain("BM20 +1.40pp")
    expect(receipt.steps[0].contribution).toContain("BM60 —")
    expect(receipt.pythonSnippet).toContain("cme_settlements")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
    expect(receipt.pythonSnippet).not.toContain("/api/watch/flow")
    expect(receipt.pythonSnippet).not.toContain("LME:CA_STOCKS")

    const empty = buildMetalsBasisMomReceipt({ asOf: "2026-12-04", rows: [] })
    expect(empty.headlineValue).toBe("0 metals awaiting strip")
    expect(empty.steps).toHaveLength(0)
  })

  test("buildMultiFxXccyReceipt uses Forward-to-Forward IMM CIP and attaches xccy ledger", () => {
    const receipt = buildMultiFxXccyReceipt(
      {
        as_of: "2026-12-03",
        method: "forward_to_forward_imm_cip",
        pairs: [
          {
            pair: "EURUSD",
            status: "ok",
            front_3m_bp: -13.73,
            tenor_1y_bp: -8.13,
            slope_1y_3m_bp: 5.6,
            state: "TIGHT",
            rate_source: "SR3+ESR",
            rate_quality: "ois_exact"
          },
          {
            pair: "USDJPY",
            status: "missing_cme_futures_or_sr3_strip",
            front_3m_bp: null,
            tenor_1y_bp: null,
            slope_1y_3m_bp: null,
            state: null,
            rate_source: null,
            rate_quality: "secured_repo_curve"
          }
        ]
      },
      "2026-12-04"
    )

    expect(receipt.id).toBe("i095-multi-fx-xccy")
    expect(receipt.asOf).toBe("2026-12-03")
    expect(receipt.ledgerKind).toBe("xccy")
    expect(receipt.formula).toContain("F_front / F_far")
    expect(receipt.formula).toContain("exp(z2*t2 - z1*t1)")
    expect(receipt.formula).toContain("DF(t1)/DF(t2)")
    expect(receipt.headlineValue).toBe("EURUSD 3M -13.7 bp · 1Y -8.1 bp")
    expect(receipt.steps).toHaveLength(2)
    expect(receipt.steps[0].transformed).toContain("OIS Exact")
    expect(receipt.steps[1].transformed).toContain("JSDA GC Repo")
    expect(receipt.steps[1].rawValue).toBe("3M — · 1Y —")
    expect((receipt.notes ?? []).join(" ")).toContain("RBI_90PCT")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/ledger?kind=xccy&format=csv")
  })

  test("buildDeribitSurfaceReceipt summarizes DVOL, 25d RR, term slope and linear 30D VRP", () => {
    const receipt = buildDeribitSurfaceReceipt({
      asOf: "2026-12-04",
      rows: [
        {
          currency: "BTC",
          ts: "2026-12-03",
          status: "ok",
          underlying_price: 96500,
          dvol_close: 58.4,
          atm_iv_7d: 52.1,
          atm_iv_30d: 57.6,
          atm_iv_90d: 61.2,
          iv_term_slope_30_7: 5.5,
          iv_term_slope_90_30: 3.6,
          rr25_7d: 2.1,
          rr25_30d: 3.4,
          rr25_90d: 4.8,
          bf25_30d: 1.9,
          total_oi_usd: 14_500_000_000,
          put_call_oi_ratio: 0.64,
          max_pain_near_expiry: 95000,
          vrp_30d: 6.2
        }
      ]
    })

    expect(receipt.id).toBe("i095-deribit-surface")
    expect(receipt.headlineValue).toBe("BTC DVOL 58.4 · RR25 +3.40pp")
    expect(receipt.formula).toContain("VRP_30d = (DVOL ?? ATM_IV_30d) - RV_30d_cal365")
    expect(receipt.steps).toHaveLength(1)
    expect(receipt.steps[0].contribution).toBe("VRP30 +6.20pp")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
    expect(receipt.pythonSnippet).not.toContain("/api/watch/flow")
    expect(receiptToMarkdown(receipt)).toContain("Deribit BTC & ETH Options Surface")

    const awaiting = buildDeribitSurfaceReceipt({ asOf: "2026-12-04", rows: [] })
    expect(awaiting.headlineValue).toBe("0 surfaces awaiting Deribit feed")
  })
})

describe("i096Format unit scaling, precision & semantic polarity", () => {
  test("converts EIA MBBL to M bbl cleanly and preserves BCF with oil polarity", () => {
    expect(scaleEiaValue(422194, "MBBL")).toBeCloseTo(422.194, 6)
    expect(formatEiaInventoryValue(422194, "MBBL")).toBe("422.19 M bbl")
    expect(formatEiaInventoryValue(25020, "MBBL")).toBe("25.02 M bbl")
    expect(formatEiaInventoryValue(3923, "BCF")).toBe("3,923 BCF")

    expect(formatEiaWowChange(3288, "MBBL")).toBe("+3.29 M bbl")
    expect(formatEiaWowChange(-590, "MBBL")).toBe("-0.59 M bbl")
    expect(formatEiaWowChange(-42, "BCF")).toBe("-42 BCF")

    expect(eiaWowPolarityTone(3288)).toBe("loss")
    expect(eiaWowPolarityTone(-590)).toBe("profit")
    expect(eiaWowPolarityTone(0)).toBe("neutral")
    expect(eiaWowPolarityTone(null)).toBe("neutral")
  })

  test("formats OFR repo rates to 2 decimals and volumes with commas & trillion subtitle", () => {
    expect(formatOfrRepoValue(4.01, "pct")).toBe("4.01%")
    expect(formatOfrRepoValue(4.04, "%")).toBe("4.04%")
    expect(formatOfrRepoValue(4.0, "pct")).toBe("4.00%")
    expect(formatOfrRepoValue(3283.0, "usd_b")).toBe("$3,283.0B")
    expect(formatOfrRepoSub(3283.0, "usd_b", "2026-12-03")).toBe("$3.28T · 2026-12-03")
    expect(formatMmfBillions(8473.4)).toBe("$8,473B")
  })

  test("formats Japan MoF 100m_jpy flows to yen billions and colors CBOE vol level-aware", () => {
    expect(formatMofYenBillions(-371)).toBe("-¥37.1B")
    expect(formatMofYenBillions(3055)).toBe("+¥305.5B")
    expect(formatMofYenBillions(0)).toBe("¥0.0B")

    expect(cboeVolStressTone("VVIX", 112.4, -2.1)).toBe("loss")
    expect(cboeVolStressTone("RVX", 28.5, -1.0)).toBe("loss")
    expect(cboeVolStressTone("COR1M", 46.2, -3.5)).toBe("loss")
    expect(cboeVolStressTone("VVIX", 88.0, -2.0)).toBe("profit")
    expect(cboeVolStressTone("VVIX", 88.0, 2.0)).toBe("loss")
    expect(cboeVolStressTone("VVIX", 88.0, 0)).toBe("neutral")
  })
})

describe("i096 Recharts v2 zero-Fragment compliance", () => {
  const chartFiles = [
    resolve(import.meta.dir, "../workspaces/flow/FlowI096CryptoCharts.tsx"),
    resolve(import.meta.dir, "../workspaces/macro/MacroI096GlobalCurvesCharts.tsx"),
    resolve(import.meta.dir, "../workspaces/macro/MacroI096PlumbingCharts.tsx"),
    resolve(import.meta.dir, "../workspaces/flow/FlowI096EnergyChart.tsx")
  ]

  test("none of the I-096 Recharts chart components wrap series inside React Fragments", () => {
    const fragmentSeriesRegex = /<>[\s\S]*?<(Line|Area|Bar|ReferenceLine)\b/
    for (const filePath of chartFiles) {
      const content = readFileSync(filePath, "utf8")
      expect(fragmentSeriesRegex.test(content)).toBe(false)
    }
  })

  test("resolveSeriesGlossaryKey covers all I-095 and Kasta-2 prefixes", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["OFR:FSI_TOTAL", "ofr_stfm_fsi"],
      ["OFR:REPO_DVP_RATE", "ofr_dvp_repo"],
      ["CBOE:VVIX", "vvix_cor_vol"],
      ["PD:UST_COUPONS_M", "primary_dealer_capacity"],
      ["ECB:BTP_10Y", "btp_bund_spread"],
      ["ECB:EXCESS_LIQ", "g4_global_liquidity"],
      ["MOF_BOJ:JP_OUTWARD_BONDS", "mof_jp_weekly_flows"],
      ["TIC:UST_NET_OFFICIAL", "tic_capital_flows"],
      ["GLOBAL:BIS_GLI_USD", "bis_credit_gap"],
      ["GLOBAL:OIS_3M_UK", "fx_xccy_cip_basis"],
      ["GLOBAL:JSDA_TRR_3M_JP", "fx_xccy_cip_basis"],
      ["IMF:COFER_USD_SHARE", "imf_cofer_irfcl"],
      ["DERIBIT:BTC_DVOL", "deribit_dvol_skew"],
      ["STABLE:FIAT_USD_B", "stablecoin_onchain_mvrv"],
      ["ONCHAIN:BTC_MVRV_Z365", "stablecoin_onchain_mvrv"],
      ["COMEX:GC_REG_PCT", "comex_registered_eligible"],
      ["CME:RNSK_OG", "cme_rnsk_basis_momentum"],
      ["XCCY:EURUSD_3M", "fx_xccy_cip_basis"],
      ["COT:ZN_Z3Y", "cot_leveraged_funds"],
      ["CRYPTO_FUND:TVL_ETHEREUM_USD", "puell_hash_ribbons"],
      ["COMMOD_ALT:BAKER_US_TOTAL_RIGS", "cme_rnsk_basis_momentum"],
      ["COMMOD_ALT:COMEX_GOLD_MTD", "comex_registered_eligible"],
      ["EQUITY_ALT:FINRA_MARGIN_DEBIT_M", "equity_breadth"],
      ["EQUITY_ALT:TSMC_MONTHLY_REV_YOY_PCT", "corporate_macro_cycle"],
      ["DIY:DIX_SP500_PCT", "constituent_dix"],
      ["DIY:BUYBACK_BLACKOUT_SPY_PCT", "buyback_blackout"],
      ["ONS:UK_CPI_SERVICES_YOY", "inflation_pipeline"],
      ["ONS:UK_PSNB_GBP_M", "global_sovereign_yields"],
      ["OECD:CLI_CHN", "china_credit_impulse"]
    ]
    for (const [sid, expected] of cases) {
      expect(resolveSeriesGlossaryKey(sid)).toBe(expected)
    }
    expect(resolveSeriesGlossaryKey("EIA:CRUDE_COMMERCIAL")).toBe("eia_weekly_inventory")
  })
})
