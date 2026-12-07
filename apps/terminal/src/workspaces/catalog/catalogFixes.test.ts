import { describe, expect, test } from "bun:test"
import { resolveCatalogItemCategory } from "./catalogMetadata"
import { formatCatalogSeriesValue } from "./CatalogSeriesList"
import { formatRawObservationValue } from "./CatalogSeriesDetail"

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
  })
})
