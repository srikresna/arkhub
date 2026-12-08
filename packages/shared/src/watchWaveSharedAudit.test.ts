import { describe, expect, test } from "bun:test"
import {
  WATCH_GLOSSARY,
  WATCH_GLOSSARY_QUANT_EXTRA,
  WATCH_PRESETS,
  resolveWatchDecisionConflict
} from "./index"

const REQUIRED_NEW_GLOSSARY_KEYS = [
  "rr25_risk_reversal",
  "soma_wam",
  "vanna_charm_greeks",
  "cvar_expected_shortfall",
  "mahalanobis_turbulence",
  "bsadf_bubble_monitor",
  "absorption_ratio",
  "diebold_yilmaz_spillover",
  "granger_lead_lag",
  "event_study_car",
  "walk_forward_ic_sharpe",
  "alfred_vintage_revisions",
  "market_seasonality",
  "sector_rotation_clock",
  "imf_fiscal_impulse_capb",
  "twin_deficits_g8",
  "dollar_smile_theory",
  "nowcast_pit_skill",
  "scenario_beta_regime",
  "vol_underpriced_ratio",
  "cot_squeeze_asymmetry",
  "news_catalyst_shock"
] as const

describe("Wave A/B/C shared glossary, presets, and decision rules audit", () => {
  test("exports all 22 new bilingual glossary entries and references on lineage L1/L2/L4", () => {
    expect(Object.keys(WATCH_GLOSSARY_QUANT_EXTRA)).toHaveLength(22)
    for (const key of REQUIRED_NEW_GLOSSARY_KEYS) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry!.key).toBe(key)
      expect(entry!.titleId.length).toBeGreaterThan(5)
      expect(entry!.titleEn.length).toBeGreaterThan(5)
      expect(entry!.plainId.length).toBeGreaterThan(40)
      expect(entry!.plainEn.length).toBeGreaterThan(40)
      expect(entry!.formula?.length ?? 0).toBeGreaterThan(5)
      expect(entry!.references?.length ?? 0).toBeGreaterThanOrEqual(1)
    }

    for (const key of ["lineage_l1", "lineage_l2", "lineage_l4"] as const) {
      expect(WATCH_GLOSSARY[key]?.references?.length ?? 0).toBeGreaterThanOrEqual(1)
    }
  })

  test("scrubs em-dashes, banned metaphors, and raw snake_case across WATCH_GLOSSARY prose", () => {
    for (const entry of Object.values(WATCH_GLOSSARY)) {
      const proseFields = [
        entry.titleId,
        entry.titleEn,
        entry.plainId,
        entry.plainEn,
        entry.foundationId,
        entry.foundationEn,
        entry.marketImpactId,
        entry.marketImpactEn
      ]
      for (const field of proseFields) {
        expect(field.includes("—")).toBe(false)
        expect(field.includes("naik tangga")).toBe(false)
        expect(field.includes("catch falling knife")).toBe(false)
        expect(field.includes("bahan bakar")).toBe(false)
        expect(field.includes("rem berat")).toBe(false)
        expect(field.includes("data basi")).toBe(false)
        expect(field.includes("perut kurva")).toBe(false)
        expect(field.includes("regime_decoupled")).toBe(false)
        expect(field.includes("DISPLAY_ONLY_PENDING_RQ09")).toBe(false)
        expect(field.includes("PEAK_BLACKOUT")).toBe(false)
        expect(field.includes("USD_SHORTAGE")).toBe(false)
        expect(field.includes("RECESSION_WARN")).toBe(false)
        expect(field.includes("MONETARY_HAWKISH")).toBe(false)
        expect(field.includes("unlocks")).toBe(false)
        expect(field.includes("robustly")).toBe(false)
        expect(field.includes("bukan sekadar")).toBe(false)
      }
    }
    expect(WATCH_GLOSSARY["djks_event_jump"]?.plainId.includes("√(2/π)")).toBe(false)
    expect(WATCH_GLOSSARY["djks_event_jump"]?.plainEn.includes("√(2/π)")).toBe(false)
  })

  test("cleans watchPresets star and humanizes watchDecisionRules prose", () => {
    expect(WATCH_PRESETS.swing_20d_default.shortLabel).toBe("Swing 20D")
    expect(WATCH_PRESETS.swing_20d_default.shortLabel.includes("★")).toBe(false)

    const res = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: -0.8,
      score20d: 35,
      divergenceClass: "INST_BEAR",
      stretch20Atr: 2.4
    })
    expect(res.bucket).toBe("WAIT_PULLBACK")
    expect(res.rationaleId.includes("Harga terlalu jauh dari rata-rata 20D (≥2 ATR")).toBe(true)
    expect(res.rationaleId.includes("teregang")).toBe(false)
    expect(res.rationaleId.includes("WAIT_PULLBACK")).toBe(false)
    expect(res.rationaleEn.includes("WAIT_PULLBACK")).toBe(false)
    expect(res.rationaleId.includes("INST_BEAR")).toBe(false)
    expect(res.rationaleEn.includes("INST_BEAR")).toBe(false)
    expect(res.rationaleId.includes("LONG")).toBe(false)
    expect(res.rationaleEn.includes("LONG")).toBe(false)

    const wfRes = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 35,
      walkforwardStatus: "UNDERPERFORMING"
    })
    expect(wfRes.rationaleId.includes("UNDERPERFORMING")).toBe(false)
    expect(wfRes.rationaleEn.includes("UNDERPERFORMING")).toBe(false)
    expect(wfRes.rationaleId.includes("kinerja di bawah target")).toBe(true)
    expect(wfRes.rationaleEn.includes("underperforming")).toBe(true)
  })
})
