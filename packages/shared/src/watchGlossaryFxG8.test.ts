import { describe, expect, test } from "bun:test"
import {
  WATCH_GLOSSARY,
  WATCH_GLOSSARY_FX_G8,
  WATCH_INSTITUTIONAL_TRIGGER_KEYS
} from "./index"

const EXPECTED_FX_G8_KEYS = [
  "corra_canada",
  "saron_switzerland",
  "aonia_rba",
  "snb_sight_deposits",
  "fx_terms_of_trade_icp_bcpi",
  "nelson_siegel_fx_curve",
  "lustig_verdelhan_dol_carry",
  "fx_carry_crash_gate",
  "boj_tankan_di",
  "fx_cross_asset_regime_shift"
] as const

describe("I-102 WATCH_GLOSSARY_FX_G8 bilingual parity & exports", () => {
  test("contains all 10 institutional FX entries registered in WATCH_GLOSSARY", () => {
    expect(Object.keys(WATCH_GLOSSARY_FX_G8)).toHaveLength(10)
    for (const key of EXPECTED_FX_G8_KEYS) {
      const entry = WATCH_GLOSSARY_FX_G8[key]
      expect(entry).toBeDefined()
      expect(entry.key).toBe(key)
      expect(WATCH_GLOSSARY[key]).toBe(entry)
      expect(entry.titleId.trim().length).toBeGreaterThan(8)
      expect(entry.titleEn.trim().length).toBeGreaterThan(8)
      expect(entry.plainId.trim().length).toBeGreaterThan(30)
      expect(entry.plainEn.trim().length).toBeGreaterThan(30)
      expect(entry.foundationId.trim().length).toBeGreaterThan(30)
      expect(entry.foundationEn.trim().length).toBeGreaterThan(30)
      expect(entry.marketImpactId.trim().length).toBeGreaterThan(20)
      expect(entry.marketImpactEn.trim().length).toBeGreaterThan(20)
      expect(entry.formula?.trim().length ?? 0).toBeGreaterThan(5)
      expect(entry.references?.length ?? 0).toBeGreaterThanOrEqual(1)
    }
  })

  test("registers all 4 FX institutional alert trigger keys in WATCH_INSTITUTIONAL_TRIGGER_KEYS", () => {
    const keys = new Set<string>(WATCH_INSTITUTIONAL_TRIGGER_KEYS)
    expect(keys.has("fx_snb_sight_dep_surge")).toBe(true)
    expect(keys.has("fx_mof_jpy_intervention")).toBe(true)
    expect(keys.has("fx_carry_crash_gate")).toBe(true)
    expect(keys.has("fx_cb_verbal_intervention")).toBe(true)
  })
})
