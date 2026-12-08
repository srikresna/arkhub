import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import { WATCH_GLOSSARY, WATCH_GLOSSARY_I098 } from "@phark/shared"
import { getSeriesPolarity } from "./seriesPolarity"
import { EVENT_TYPE_OPTIONS } from "../workspaces/quant/quantEventConfig"

describe("I-098 series polarity classifications", () => {
  test("classifies I-098 vol, stress, inflation, margin debt and delivery notices as higher_is_stress", () => {
    const stressSeries = [
      "CBOE:VXD",
      "CBOE:DSPX",
      "CBOE:PC_TOTAL",
      "CBOE:PC_EQUITY",
      "CBOE:PC_INDEX",
      "CBOE:PC_SPX",
      "CBOE:PC_DJX",
      "CBOE:PC_VIX",
      "FRED:SWPT",
      "FRED:DRTSCILM",
      "FRED:U6RATE",
      "ONS:UK_CPI_SERVICES_YOY",
      "ONS:UK_PSNB_GBP_M",
      "GLOBAL:UK_BEI_10Y",
      "EQUITY_ALT:FINRA_MARGIN_DEBIT_M",
      "ONCHAIN:BTC_EX_SUPPLY_PCT",
      "ONCHAIN:BTC_PUELL",
      "DIY:BUYBACK_BLACKOUT_SPY_PCT",
      "DIY:GC_IMPLIED_LEASE_PCT"
    ]
    for (const sid of stressSeries) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_stress")
    }
    expect(getSeriesPolarity("COMMOD_ALT:COMEX_GOLD_MTD")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("DIY:DIX_SP500_PCT")).toBe("higher_is_bullish")
  })
})

describe("I-098 expanded event families and glossary SSOT", () => {
  test("includes all 5 expanded macro event families in EN and ID", () => {
    const ids = new Set(EVENT_TYPE_OPTIONS.map((o) => o.id))
    for (const key of ["ISM_MFG", "ISM_SVC", "RETAIL_SALES", "JOBLESS_CLAIMS", "GDP"] as const) {
      expect(ids.has(key)).toBe(true)
      const opt = EVENT_TYPE_OPTIONS.find((o) => o.id === key)
      expect(opt?.labelEn.length).toBeGreaterThan(2)
      expect(opt?.labelId.length).toBeGreaterThan(2)
    }
  })

  test("exports all 8 bilingual I-098 institutional glossary terms via WATCH_GLOSSARY", () => {
    const expectedKeys = [
      "djks_event_jump",
      "regime_conditional_surprise",
      "constituent_dix",
      "buyback_blackout",
      "puell_hash_ribbons",
      "china_credit_impulse",
      "shiller_ecy",
      "prediction_market_skew"
    ]
    expect(Object.keys(WATCH_GLOSSARY_I098).sort()).toEqual([...expectedKeys].sort())
    for (const key of expectedKeys) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry?.plainEn.length).toBeGreaterThan(40)
      expect(entry?.plainId.length).toBeGreaterThan(40)
      expect(entry?.formula?.length).toBeGreaterThan(5)
    }
  })
})

describe("I-098 code hygiene: zero comments, <= 650 LOC, zero Recharts fragments", () => {
  const files = [
    resolve(import.meta.dir, "seriesPolarity.ts"),
    resolve(import.meta.dir, "apiQuantTypes.ts"),
    resolve(import.meta.dir, "apiQuantExtendedTypes.ts"),
    resolve(import.meta.dir, "../workspaces/quant/quantEventConfig.ts"),
    resolve(import.meta.dir, "../workspaces/quant/QuantEventIntelligenceCard.tsx"),
    resolve(import.meta.dir, "../workspaces/quant/QuantEventsAuditWorkspace.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskI098CrossAssetPanels.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskCryptoInstPage.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskCommoditiesPage.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskGlobalFxPage.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskPlumbingPage.tsx"),
    resolve(import.meta.dir, "../../../../packages/shared/src/watchGlossaryI098.ts"),
    resolve(import.meta.dir, "../../../../packages/shared/src/watchGlossary.ts"),
    resolve(import.meta.dir, "../../../../apps/api/src/services/watchReadMacroSeries.ts"),
    resolve(import.meta.dir, "../../../../apps/api/src/services/watchQuantWorkbench.ts")
  ]

  test("enforces zero comments, LOC ceiling, and zero Recharts fragment wrapping", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const fragmentSeriesRe = /<>[\s\S]*?<(Line|Area|Bar|ReferenceLine)\b/
    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(fragmentSeriesRe.test(content)).toBe(false)
    }
  })
})
