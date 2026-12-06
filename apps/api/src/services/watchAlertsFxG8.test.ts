import { describe, expect, test } from "bun:test"
import { detectInstitutionalTriggerTransitions } from "./watchAlertsInstitutionalEvaluator"
import {
  extractFxCarryCrashGate,
  extractFxCbVerbalIntervention,
  extractFxMofJpyIntervention,
  extractFxSnbSightDepSurge
} from "./watchAlertsInstitutionalExtractors"

describe("I-102 FX institutional alert extractors & transitions", () => {
  test("detects all 4 FX institutional triggers cleanly on false -> true transition", () => {
    const prevBundle = {
      i095_vol_plumbing: {
        as_of: "2026-04-16",
        ofr_fsi: { total: 0.4 },
        cboe_vol: [{ symbol: "VIX", value: 18.2 }, { symbol: "MOVE", value: 92.0 }]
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
        ofr_fsi: { total: 2.35 },
        cboe_vol: [{ symbol: "VIX", value: 30.4 }, { symbol: "MOVE", value: 124.5 }]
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
    expect(extractFxCarryCrashGate(nextBundle).active).toBe(true)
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
})
