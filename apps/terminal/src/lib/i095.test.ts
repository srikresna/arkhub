import { describe, expect, test } from "bun:test"
import {
  buildDeribitSurfaceReceipt,
  buildMetalsBasisMomReceipt,
  buildMultiFxXccyReceipt,
  buildRnskReceipt,
  receiptToCsv,
  receiptToMarkdown
} from "./auditReceipts"

describe("auditReceiptsI095 glass-box builders", () => {
  test("buildRnskReceipt formats Bakshi-Kapadia-Madan RNSK & 25d skew rows and exports cleanly", () => {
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
    expect(receipt.steps).toHaveLength(2)
    expect(receipt.steps[0].contribution).toBe("RNSK +0.046")
    expect(receipt.steps[1].contribution).toBe("RNSK -2.379")
    expect(receipt.pythonSnippet).toContain("CME Options RNSK & 25d Skew")
    expect(receiptToCsv(receipt)).toContain("i095-cme-options-rnsk")
    expect(receiptToMarkdown(receipt)).toContain("CME Options Risk-Neutral Skewness")
  })

  test("buildMetalsBasisMomReceipt formats metals basis & 20D/60D momentum and handles empty rows", () => {
    const receipt = buildMetalsBasisMomReceipt({
      asOf: "2026-12-04",
      rows: [
        {
          symbol: "HG",
          ts: "2026-12-03",
          front_price: 4.35,
          next_price: 4.3,
          ann_basis_pct: 6.98,
          slope_pct: 1.16,
          basis_mom_20d: 1.4,
          basis_mom_60d: null,
          regime: "BACKWARDATION",
          status: "ok"
        }
      ]
    })

    expect(receipt.id).toBe("i095-metals-basis-momentum")
    expect(receipt.headlineValue).toBe("HG +6.98% (BACKWARDATION)")
    expect(receipt.steps).toHaveLength(1)
    expect(receipt.steps[0].contribution).toContain("BM20 +1.40pp")
    expect(receipt.steps[0].contribution).toContain("BM60 —")

    const empty = buildMetalsBasisMomReceipt({ asOf: "2026-12-04", rows: [] })
    expect(empty.headlineValue).toBe("0 metals awaiting strip")
    expect(empty.steps).toHaveLength(0)
  })

  test("buildMultiFxXccyReceipt attaches xccy ledger and handles degraded pairs gracefully", () => {
    const receipt = buildMultiFxXccyReceipt(
      {
        as_of: "2026-12-03",
        pairs: [
          {
            pair: "EURUSD",
            status: "ok",
            front_3m_bp: -13.73,
            tenor_1y_bp: -8.13,
            slope_1y_3m_bp: 5.6,
            state: "TIGHT",
            rate_source: "SR3+ESR"
          },
          {
            pair: "USDJPY",
            status: "missing_cme_futures_or_sr3_strip",
            front_3m_bp: null,
            tenor_1y_bp: null,
            slope_1y_3m_bp: null,
            state: null,
            rate_source: null
          }
        ]
      },
      "2026-12-04"
    )

    expect(receipt.id).toBe("i095-multi-fx-xccy")
    expect(receipt.asOf).toBe("2026-12-03")
    expect(receipt.ledgerKind).toBe("xccy")
    expect(receipt.headlineValue).toBe("EURUSD 3M -13.7 bp · 1Y -8.1 bp")
    expect(receipt.steps).toHaveLength(2)
    expect(receipt.steps[1].rawValue).toBe("3M — · 1Y —")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/ledger?kind=xccy&format=csv")
  })

  test("buildDeribitSurfaceReceipt summarizes DVOL, 25d RR, term slope and 30D VRP", () => {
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
    expect(receipt.steps).toHaveLength(1)
    expect(receipt.steps[0].contribution).toBe("VRP30 +6.20pp")
    expect(receiptToMarkdown(receipt)).toContain("Deribit BTC & ETH Options Surface")

    const awaiting = buildDeribitSurfaceReceipt({ asOf: "2026-12-04", rows: [] })
    expect(awaiting.headlineValue).toBe("0 surfaces awaiting Deribit feed")
  })
})
