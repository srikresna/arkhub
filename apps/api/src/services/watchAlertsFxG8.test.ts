import { describe, expect, test } from "bun:test"
import { Cause } from "effect"
import { detectInstitutionalTriggerTransitions } from "./watchAlertsInstitutionalEvaluator"
import {
  extractFxCarryCrashGate,
  extractFxCbVerbalIntervention,
  extractFxMofJpyIntervention,
  extractFxSnbSightDepSurge,
  extractXccyShortages
} from "./watchAlertsInstitutionalExtractors"
import { resolveCountdownAllowedCountries, selectCountdownAlertsToFire } from "./watchAlertsCountdown"
import { detectBookAwareAlerts } from "./watchAlertsBookAware"
import { buildAuthTrustedOrigins } from "./auth"
import { buildQuantErrorResponse } from "../routes/quant"

describe("I-102 FX institutional alert extractors & transitions", () => {
  test("detects all 4 FX institutional triggers cleanly on false -> true transition using cross_asset_vol.items", () => {
    const prevBundle = {
      i095_vol_plumbing: {
        as_of: "2026-04-16",
        ofr_fsi: { total: 0.4 },
        cboe_vol: [
          { series_id: "CBOE:VVIX", symbol: "VVIX", value: 94.0, ts: "2026-04-16" },
          { series_id: "CBOE:COR1M", symbol: "COR1M", value: 21.0, ts: "2026-04-16" }
        ]
      },
      cross_asset_vol: {
        items: [
          { series_id: "FRED:VIXCLS", label: "VIX (SPX 30D)", group: "EQUITY", ts: "2026-04-16", value: 18.2 },
          { series_id: "YAHOO:MOVE", label: "ICE BofA MOVE (Rates)", group: "RATES", ts: "2026-04-16", value: 92.0 }
        ]
      },
      fx_g8_institutional: {
        as_of: "2026-04-16",
        intervention_tot_radar: {
          snb_sight_deposits: { as_of: "2026-04-13", latest_chf_m: 445000, delta_4w_chf_m: 1200, z_4w: 0.4, surge_active: false },
          mof_intervention: { as_of: "2026-04-16", active: false, latest_amount_jpy_100m: 0, recent_events: [] }
        },
        cb_tone_wire: {
          recent_items: [
            { bank_code: "BOJ", published_at_utc: "2026-04-16T04:00:00Z", title: "Routine BoJ speech", tone_score: 0.1, verbal_intervention_flag: false }
          ]
        }
      }
    }

    const nextBundle = {
      i095_vol_plumbing: {
        as_of: "2026-04-17",
        ofr_fsi: { total: 0.9 },
        cboe_vol: [
          { series_id: "CBOE:VVIX", symbol: "VVIX", value: 112.0, ts: "2026-04-17" }
        ]
      },
      cross_asset_vol: {
        items: [
          { series_id: "FRED:VIXCLS", label: "VIX (SPX 30D)", group: "EQUITY", ts: "2026-04-17", value: 30.4 },
          { series_id: "YAHOO:MOVE", label: "ICE BofA MOVE (Rates)", group: "RATES", ts: "2026-04-17", value: 124.5 }
        ]
      },
      fx_g8_institutional: {
        as_of: "2026-04-17",
        intervention_tot_radar: {
          snb_sight_deposits: { as_of: "2026-04-17", latest_chf_m: 468500, delta_4w_chf_m: 18400, z_4w: 2.65, surge_active: true },
          mof_intervention: {
            as_of: "2026-04-17",
            active: true,
            latest_amount_jpy_100m: -54000,
            recent_events: [{ ts: "2026-04-17", amount_jpy_100m: -54000 }]
          }
        },
        cb_tone_wire: {
          recent_items: [
            { bank_code: "BOJ", published_at_utc: "2026-04-17T06:00:00Z", title: "Excessive one-sided FX moves undesirable", tone_score: 1.4, verbal_intervention_flag: true }
          ]
        }
      }
    }

    expect(extractFxSnbSightDepSurge(nextBundle).active).toBe(true)
    expect(extractFxMofJpyIntervention(nextBundle).active).toBe(true)
    const carry = extractFxCarryCrashGate(nextBundle)
    expect(carry.active).toBe(true)
    expect(carry.vix).toBe(30.4)
    expect(carry.move).toBe(124.5)
    expect(carry.reasons).toContain("VIX=30.4")
    expect(carry.reasons).toContain("MOVE=124.5")
    expect(extractFxCbVerbalIntervention(nextBundle).has("BOJ")).toBe(true)

    const transitions = detectInstitutionalTriggerTransitions(prevBundle, nextBundle)
    const keys = transitions.map((t) => t.triggerKey)
    expect(keys).toContain("fx_snb_sight_dep_surge")
    expect(keys).toContain("fx_mof_jpy_intervention")
    expect(keys).toContain("fx_carry_crash_gate")
    expect(keys).toContain("fx_cb_verbal_intervention")

    const duplicate = detectInstitutionalTriggerTransitions(nextBundle, nextBundle)
    expect(duplicate).toHaveLength(0)
  })

  test("detects USDCAD and NZDUSD shortages from fx_g8_institutional.xccy_7pairs and ignores unavailable rows", () => {
    const bundle = {
      i095_vol_plumbing: { as_of: "2026-04-17", ofr_fsi: { total: 0.2 } },
      cross_asset_vol: {
        items: [
          { series_id: "FRED:VIXCLS", value: 16.5, ts: "2026-04-17" },
          { series_id: "YAHOO:MOVE", value: 88.0, ts: "2026-04-17" }
        ]
      },
      i095_global_fx_flows: {
        as_of: "2026-04-17",
        fx_xccy_term_structure: {
          as_of: "2026-04-17",
          pairs: [
            { pair: "EURUSD", front_3m_bp: -6.0, state: "NORMAL", rate_quality: "ois_exact" }
          ]
        }
      },
      fx_g8_institutional: {
        as_of: "2026-04-17",
        xccy_7pairs: {
          USDCAD: {
            pair: "USDCAD",
            status: "ok",
            trade_date: "2026-04-17",
            front_3m_bp: -31.5,
            state: "USD_SHORTAGE",
            rate_quality: "ois_exact"
          },
          NZDUSD: {
            pair: "NZDUSD",
            status: "ok",
            trade_date: "2026-04-17",
            front_3m_bp: -43.0,
            state: "USD_SHORTAGE",
            rate_quality: "sovereign_proxy"
          },
          USDCHF: {
            pair: "USDCHF",
            status: "unavailable",
            trade_date: "2026-04-17",
            front_3m_bp: -55.0,
            state: "USD_SHORTAGE",
            rate_quality: "ois_exact"
          }
        }
      }
    }

    const shortages = extractXccyShortages(bundle)
    expect(shortages.has("USDCAD")).toBe(true)
    expect(shortages.has("NZDUSD")).toBe(true)
    expect(shortages.has("USDCHF")).toBe(false)
    expect(shortages.get("USDCAD")?.frontBp).toBe(-31.5)

    const carry = extractFxCarryCrashGate(bundle)
    expect(carry.active).toBe(true)
    expect(carry.reasons.some((r) => r.includes("USDCAD") && r.includes("NZDUSD"))).toBe(true)
  })

  test("supports non-US G8 countries in event countdown, expanded RISK_ON book alerts, and production security guards", () => {
    expect(Array.from(resolveCountdownAllowedCountries(null))).toEqual(["US"])
    expect(Array.from(resolveCountdownAllowedCountries("AUDJPY")).sort()).toEqual(["AU", "JP"])
    expect(resolveCountdownAllowedCountries("G8").has("NZ")).toBe(true)

    const nowMs = Date.parse("2026-05-01T10:00:00Z")
    const alerts = selectCountdownAlertsToFire({
      calendarRows: [
        {
          entityKey: "BOJ_RATE",
          recordTs: "2026-05-01T11:30:00Z",
          subKey: "jp",
          payloadJson: {
            event_uid: "ev_boj_rate",
            name: "BoJ Policy Rate Decision",
            country: "JP",
            importance: "HIGH",
            ts_utc: "2026-05-01T11:30:00Z"
          }
        },
        {
          entityKey: "RBA_RATE",
          recordTs: "2026-05-01T11:45:00Z",
          subKey: "au",
          payloadJson: {
            event_uid: "ev_rba_rate",
            name: "RBA Cash Rate Decision",
            country: "AU",
            importance: "HIGH",
            ts_utc: "2026-05-01T11:45:00Z"
          }
        }
      ],
      rules: [
        {
          id: "r-audjpy",
          userId: "u-fx",
          name: "AUDJPY Macro",
          ruleType: "EVENT_COUNTDOWN",
          symbol: "AUDJPY",
          direction: "above",
          threshold: 4,
          channel: "in_app",
          enabled: true
        },
        {
          id: "r-us-default",
          userId: "u-us",
          name: "US Default",
          ruleType: "EVENT_COUNTDOWN",
          symbol: null,
          direction: "above",
          threshold: 4,
          channel: "in_app",
          enabled: true
        }
      ],
      recentHistory: [],
      nowMs
    })
    expect(alerts.filter((a) => a.userId === "u-fx").map((a) => a.eventKey)).toEqual([
      "ev_boj_rate",
      "ev_rba_rate"
    ])
    expect(alerts.some((a) => a.userId === "u-us")).toBe(false)

    const bookAlerts = detectBookAwareAlerts({
      openTrades: [
        { id: "t-carry", userId: "u1", symbol: "AUDJPY", direction: "long", notionalValue: 100_000, riskAmount: 500 },
        { id: "t-sol", userId: "u1", symbol: "SOLUSD", direction: "long", notionalValue: 10_000, riskAmount: 300 }
      ],
      nextSnapshots: {
        regime: { risk_gates: { ebp_tail_risk_guard: true } }
      },
      nowMs
    })
    expect(bookAlerts.filter((a) => a.eventType === "BOOK_HARD_VETO")).toHaveLength(2)

    const prodSet: { status?: number | string } = {}
    const prodRes = buildQuantErrorResponse(
      Cause.fail({ _tag: "DatabaseError", message: "FATAL: pg password leaked" }),
      prodSet,
      "Unexpected export error",
      "production"
    )
    expect(prodSet.status).toBe(500)
    expect(prodRes.error).toBe("Internal server error")

    const devSet: { status?: number | string } = {}
    const devRes = buildQuantErrorResponse(
      Cause.fail({ _tag: "DatabaseError", message: "db connection refused" }),
      devSet,
      "Unexpected export error",
      "development"
    )
    expect(devRes.error).toBe("db connection refused")

    const prodOrigins = buildAuthTrustedOrigins(
      { webUrl: "https://ark.srikresna.tech", terminalUrl: "https://watch.srikresna.tech" },
      "production"
    )
    expect(prodOrigins).not.toContain("http://localhost:5173")
    expect(prodOrigins).not.toContain("http://127.0.0.1:5174")
    const devOrigins = buildAuthTrustedOrigins(
      { webUrl: "http://localhost:5173", terminalUrl: "http://localhost:5174" },
      "development"
    )
    expect(devOrigins).toContain("http://localhost:5173")
    expect(devOrigins).toContain("http://127.0.0.1:5174")
  })
})
