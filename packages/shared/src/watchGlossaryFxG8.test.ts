import { describe, expect, test } from "bun:test"
import {
  CANONICAL_CONTRACT_MULTIPLIERS,
  detectSeriesChangeMode,
  normalizeCrmSymbolWithSign,
  recomputeAssetImpact,
  resetCalcParams,
  resolveCanonicalContractMultiplier,
  resolveWatchDecisionConflict,
  WATCH_DOMAIN_NAMES,
  WATCH_GLOSSARY,
  WATCH_GLOSSARY_FX_G8,
  WATCH_INSTITUTIONAL_TRIGGER_KEYS,
  WATCH_RISK_ON_ASSETS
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
  "fx_cross_asset_regime_shift",
  "global_39_cb_matrix"
] as const

describe("I-102 WATCH_GLOSSARY_FX_G8 bilingual parity & exports", () => {
  test("contains all 11 institutional FX & Global 39-CB entries registered in WATCH_GLOSSARY", () => {
    expect(Object.keys(WATCH_GLOSSARY_FX_G8)).toHaveLength(11)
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

  test("preserves driver calibrationStatus through recomputeAssetImpact under custom weights", () => {
    const res = recomputeAssetImpact(
      {
        symbol: "AUDJPY",
        name: "Australian Dollar / Japanese Yen",
        group: "FX_CROSS",
        score: 40,
        verdict: "TAILWIND",
        drivers: [
          {
            id: "fx_rate_diff_2y",
            domain: "MACRO",
            label: "2Y Rate Differential",
            reading: "+340 bp",
            impact: 1,
            weight: 20,
            reason_id: "Spread 2Y mendukung AUDJPY",
            reason_en: "2Y spread supports AUDJPY",
            link_series: "RBA:ACGB_2Y",
            link_workspace: "MACRO",
            calibration_status: "DISPLAY_ONLY_PENDING_RQ09"
          }
        ]
      },
      {},
      {
        ...resetCalcParams(),
        presetId: "custom",
        driverWeightOverrides: { fx_rate_diff_2y: 28 }
      }
    )
    expect(res.group).toBe("FX_CROSS")
    expect(res.drivers[0]?.effectiveWeight).toBe(28)
    expect(res.drivers[0]?.calibrationStatus).toBe("DISPLAY_ONLY_PENDING_RQ09")
  })

  test("covers all 28 G8 FX multipliers, 6N1 alias, G8 domains, risk-on carry crosses, lead-lag pct modes, and updated glossaries", () => {
    const domains = new Set<string>(WATCH_DOMAIN_NAMES)
    expect(domains.has("fx_cb_comms")).toBe(true)
    expect(domains.has("g7_cb_watch")).toBe(true)
    expect(domains.has("multi_country_esi")).toBe(true)

    const g8Crosses = [
      "EURJPY", "EURCHF", "EURAUD", "EURCAD", "EURNZD",
      "GBPJPY", "GBPCHF", "GBPAUD", "GBPCAD", "GBPNZD",
      "AUDCAD", "AUDCHF", "AUDNZD", "NZDJPY", "NZDCAD",
      "NZDCHF", "CADJPY", "CADCHF", "CHFJPY"
    ]
    for (const pair of g8Crosses) {
      expect(CANONICAL_CONTRACT_MULTIPLIERS[pair]).toBe(100_000)
      expect(resolveCanonicalContractMultiplier(pair)).toBe(100_000)
    }
    expect(normalizeCrmSymbolWithSign("6N1!")).toEqual({ asset: "NZDUSD", sign: 1 })
    expect(normalizeCrmSymbolWithSign("6N1")).toEqual({ asset: "NZDUSD", sign: 1 })
    expect(resolveCanonicalContractMultiplier("6N1!")).toBe(100_000)

    for (const sym of [
      "SOLUSD", "NZDUSD", "AUDJPY", "NZDJPY", "CADJPY",
      "EURJPY", "GBPJPY", "AUDCHF", "NZDCHF", "CADCHF"
    ]) {
      expect(WATCH_RISK_ON_ASSETS.has(sym)).toBe(true)
    }
    const carryGate = resolveWatchDecisionConflict({
      symbol: "AUDJPY",
      score20d: 45,
      hardVetos: { ebpTailGuard: true }
    })
    expect(carryGate.primaryRuleId).toBe("FULL_CONFLUENCE_ALIGNED")
    expect(carryGate.scalar).toBe(1.0)
    const coreRiskGate = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 45,
      hardVetos: { ebpTailGuard: true }
    })
    expect(coreRiskGate.primaryRuleId).toBe("EBP_TAIL_RISK_CAP_0_50")
    expect(coreRiskGate.scalar).toBe(0.5)

    for (const sid of [
      "BOC:BALANCE_SHEET_TOTAL",
      "RBA:BALANCE_SHEET_TOTAL",
      "SNB:BALANCE_SHEET_TOTAL",
      "RBNZ:BALANCE_SHEET_TOTAL",
      "RBA:ES_BALANCES",
      "SNB:SIGHT_DEPOSITS_TOTAL",
      "BOC:BCPI_TOTAL",
      "BOC:BCPI_ENERGY",
      "RBA:ICP_BULK_USD",
      "RBA:TWI",
      "RBNZ:COMMODITY_TOT_IDX",
      "RBNZ:FX_RESERVES_NZD",
      "SNB:FX_RESERVES_CHF"
    ]) {
      expect(detectSeriesChangeMode([["2026-01-01", 100]], sid)).toBe("pct")
    }

    expect(WATCH_GLOSSARY["g7_cb_pricing_matrix"]?.plainEn).toContain("RBNZ")
    expect(WATCH_GLOSSARY["g7_cb_pricing_matrix"]?.plainId).toContain("RBNZ")
    expect(WATCH_GLOSSARY["relative_esi_spread"]?.plainEn).toContain("22")
    expect(WATCH_GLOSSARY["relative_esi_spread"]?.plainId).toContain("22")
    expect(WATCH_GLOSSARY["global_39_cb_matrix"]?.plainEn).toContain("39")
  })
})
