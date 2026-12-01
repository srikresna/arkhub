import { describe, expect, test } from "bun:test"
import { roundPrice } from "./watchRead"
import { getWatchGlossaryList, WATCH_GLOSSARY } from "@phark/shared"

describe("watchRead domain helpers", () => {
  test("rounds prices with FX 5dp and gold/index 2dp precision", () => {
    expect(roundPrice(1.0885432, 1.0885)).toBe(1.08854)
    expect(roundPrice(3640.126, 3640.0)).toBe(3640.13)
    expect(roundPrice(159.5614, 159.56)).toBe(159.561)
  })
})

describe("beginner glossary catalog", () => {
  test("includes all COT categories and pillars in ID and EN", () => {
    const list = getWatchGlossaryList()
    expect(list.length).toBeGreaterThanOrEqual(15)
    expect(WATCH_GLOSSARY["cot_asset_manager"]?.plainId.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["cot_leveraged_funds"]?.plainEn.length).toBeGreaterThan(20)
    expect(WATCH_GLOSSARY["pillar_c"]?.plainId).toContain("2%")
  })
})
