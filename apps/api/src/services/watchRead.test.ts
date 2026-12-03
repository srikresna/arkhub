import { describe, expect, test } from "bun:test"
import { getWatchResearch, roundPrice } from "./watchRead"
import { getWatchGlossaryList, WATCH_GLOSSARY } from "@phark/shared"
import {
  buildMasterMacroConclusion,
  buildPillarConclusion
} from "../../../terminal/src/workspaces/macro/macroSynthesis"

describe("watchRead domain helpers", () => {
  test("rounds prices with FX 5dp and gold/index 2dp precision", () => {
    expect(roundPrice(1.0885432, 1.0885)).toBe(1.08854)
    expect(roundPrice(3640.126, 3640.0)).toBe(3640.13)
    expect(roundPrice(159.5614, 159.56)).toBe(159.561)
  })

  test("exposes getWatchResearch Effect factory", () => {
    expect(typeof getWatchResearch).toBe("function")
    const eff = getWatchResearch()
    expect(eff).toBeDefined()
  })
})

describe("beginner glossary catalog", () => {
  test("includes all COT categories, pillars, and identity/KPI entries in ID and EN without daily analogies", () => {
    const list = getWatchGlossaryList()
    expect(list.length).toBeGreaterThanOrEqual(24)
    expect(WATCH_GLOSSARY["cot_asset_manager"]?.plainId.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["cot_leveraged_funds"]?.plainEn.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["pillar_c"]?.plainId).toContain("2%")

    const requiredKeys = [
      "fisher_identity",
      "curve_slope",
      "sahm_rule",
      "net_liquidity",
      "us10y_nominal",
      "us10y_real",
      "hy_credit_oas",
      "acm_term_premium",
      "r_star",
      "cmdi_distress",
      "morning_digest"
    ]
    for (const key of requiredKeys) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry?.plainId.length).toBeGreaterThan(30)
      expect(entry?.plainEn.length).toBeGreaterThan(30)
      expect(entry?.formula?.length).toBeGreaterThan(5)
      expect(entry?.foundationId.length).toBeGreaterThan(40)
      expect(entry?.foundationEn.length).toBeGreaterThan(40)
      expect(entry?.marketImpactId.length).toBeGreaterThan(20)
      expect(entry?.marketImpactEn.length).toBeGreaterThan(20)
    }

    for (const entry of list) {
      const combined = `${entry.plainId} ${entry.foundationId} ${entry.marketImpactId}`.toLowerCase()
      expect(combined).not.toContain("analogi")
    }
  })
})

describe("macro pillar synthesis alignment", () => {
  test("never emits contradictory prose against backend pillars.py states", () => {
    const pA = buildPillarConclusion("A", -0.1, "RESTRICTIVE")
    expect(pA.verdictId.toLowerCase()).toContain("ketat")
    expect(pA.verdictId.toLowerCase()).not.toContain("sedang netral")
    expect(pA.verdictEn.toLowerCase()).toContain("tight")
    expect(pA.verdictEn.toLowerCase()).not.toContain("near neutral")

    const pD = buildPillarConclusion("D", 0.35, "ACCELERATING")
    expect(pD.verdictId.toLowerCase()).not.toContain("stabil")
    expect(pD.verdictId.toLowerCase()).toContain("menguat")
    expect(pD.verdictEn.toLowerCase()).toContain("accelerating")

    const pE = buildPillarConclusion("E", -0.15, "CONTRACTING")
    expect(pE.verdictId.toLowerCase()).not.toContain("datar")
    expect(pE.verdictId.toLowerCase()).toContain("menyusut")
    expect(pE.verdictEn.toLowerCase()).toContain("contracting")

    const pF = buildPillarConclusion("F", -0.2, "ELEVATED")
    expect(pF.verdictId.toLowerCase()).not.toContain("terkendali")
    expect(pF.verdictId.toLowerCase()).toContain("meningkat")
    expect(pF.verdictEn.toLowerCase()).toContain("elevated")

    const pC = buildPillarConclusion("C", -0.1, "REACCEL(high)")
    expect(pC.verdictId.toLowerCase()).not.toContain("stabil")
    expect(pC.verdictEn.toLowerCase()).toContain("reaccelerating")

    const pB = buildPillarConclusion("B", 0.1, "RISING")
    expect(pB.verdictId.toLowerCase()).toContain("menanjak")
    expect(pB.verdictEn.toLowerCase()).toContain("rising")

    const masterRiskOn = buildMasterMacroConclusion(0.38, "RISK-ON", [
      { block: "D", z: 0.4, state: "ACCELERATING" }
    ])
    expect(masterRiskOn.badgeId).toBe("RISK-ON")
    expect(masterRiskOn.badgeId).not.toContain("NETRAL")

    const masterRiskOff = buildMasterMacroConclusion(-0.38, "RISK-OFF", [
      { block: "E", z: -0.4, state: "CONTRACTING" }
    ])
    expect(masterRiskOff.badgeId).toContain("RISK-OFF")
    expect(masterRiskOff.badgeId).not.toContain("NETRAL")
  })
})
