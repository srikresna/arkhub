import { describe, expect, test } from "bun:test"
import { resolveCatalogItemCategory } from "./catalogMetadata"
import { formatCatalogSeriesValue } from "./CatalogSeriesList"
import { formatRawObservationValue } from "./CatalogSeriesDetail"
import { getSeriesBeginnerGuide, humanizeUnitText } from "../../components/funnel/seriesEducation"

describe("Task 5: Catalog OTHER bucket mapping for block H and block crypto", () => {
  test("maps block='H' (LME:CA_STOCKS) to COMMODITIES instead of OTHER", () => {
    expect(
      resolveCatalogItemCategory({ seriesId: "LME:CA_STOCKS", block: "H" }, "OTHER")
    ).toBe("COMMODITIES")
  })

  test("maps block='crypto' (CRYPTO_FNG) to CRYPTO_INST instead of OTHER", () => {
    expect(
      resolveCatalogItemCategory({ seriesId: "CRYPTO_FNG", block: "crypto" }, "OTHER")
    ).toBe("CRYPTO_INST")
    expect(
      resolveCatalogItemCategory({ seriesId: "CRYPTO_FUND:CRYPTO_FNG", block: "crypto" }, "OTHER")
    ).toBe("CRYPTO_INST")
  })

  test("preserves existing non-OTHER categories untouched", () => {
    expect(
      resolveCatalogItemCategory({ seriesId: "FRED:DFII10", block: "B" }, "MACRO")
    ).toBe("MACRO")
    expect(
      resolveCatalogItemCategory({ seriesId: "PRICE:SPY", block: "ETF_PRICE" }, "ETF_PRICE")
    ).toBe("ETF_PRICE")
  })
})

describe("Wave A Catalog dynamic precision and raw observation values", () => {
  test("formats CDS fractions in bp and FX pairs to 4 decimals without truncating", () => {
    expect(
      formatCatalogSeriesValue(0.0044, "fraction (0.0044 = 44 bps)", "EODHD:CDS_US")
    ).toBe("44.0 bp")
    expect(formatCatalogSeriesValue(1.0831, "", "PRICE:EURUSD")).toBe("1.0831")
    expect(formatCatalogSeriesValue(152.34, "", "PRICE:USDJPY")).toBe("152.34")
  })

  test("formats raw observations cleanly without currency re-scaling beside unit column", () => {
    expect(formatRawObservationValue(6740123)).toBe("6,740,123")
    expect(formatRawObservationValue(0.0044)).toBe("0.0044")
    expect(
      formatRawObservationValue(
        0.0044,
        "fraction (0.0044 = 44 bps; ×10^4 → bps in the view/unit-registry)",
        "EODHD:CDS_US"
      )
    ).toBe("44.00")
  })
})

describe("I-107 EODHD:CDS_US guide and unit-registry leak protection", () => {
  const rawCdsUnit = "fraction (0.0044 = 44 bps; ×10^4 → bps in the view/unit-registry)"

  test("returns curated plain-language bilingual guide for EODHD:CDS_US without raw unit-registry leak", () => {
    const guide = getSeriesBeginnerGuide("EODHD:CDS_US", {
      name: "US 5Y Sovereign CDS",
      unit: rawCdsUnit
    })
    expect(guide.explainsId).toContain("basis poin (bps)")
    expect(guide.explainsEn).toContain("basis points (bps)")
    const combined = `${guide.explainsId} ${guide.explainsEn} ${guide.readId} ${guide.readEn}`
    expect(combined.toLowerCase()).not.toContain("fraction")
    expect(combined.toLowerCase()).not.toContain("unit-registry")
    expect(combined).not.toContain("×10^4")
    expect(combined).not.toContain("—")
  })

  test("humanizeUnitText maps fraction CDS/spread units to bps and strips internal dev notes", () => {
    expect(humanizeUnitText(rawCdsUnit, "EODHD:CDS_US")).toBe("bps")
    expect(humanizeUnitText(rawCdsUnit)).toBe("bps")
    expect(humanizeUnitText("fraction", "EODHD:CDS_US")).toBe("bps")
    expect(humanizeUnitText("fraction", "FRED:CREDIT_SPREAD")).toBe("bps")
    expect(humanizeUnitText("ratio (×10^4 → bps in the view/unit-registry)")).toBe("ratio")
    expect(humanizeUnitText("index; ×10^2 → pct in the view/unit-registry")).toBe("index")
    expect(humanizeUnitText("%")).toBe("%")
    expect(humanizeUnitText("usd_bn")).toBe("usd_bn")
    expect(humanizeUnitText("")).toBe("")
  })

  test("getSeriesBeginnerGuide fallback humanizes raw fraction/unit-registry metadata cleanly", () => {
    const fallback = getSeriesBeginnerGuide("EODHD:CDS_DE", {
      name: "Germany 5Y Sovereign CDS",
      block: "F",
      unit: rawCdsUnit
    })
    expect(fallback.explainsId).toContain("(bps)")
    expect(fallback.explainsEn).toContain("(bps)")
    expect(fallback.explainsId.toLowerCase()).not.toContain("fraction")
    expect(fallback.explainsEn.toLowerCase()).not.toContain("unit-registry")
  })
})
