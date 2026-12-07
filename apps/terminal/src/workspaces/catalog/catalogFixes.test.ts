import { describe, expect, test } from "bun:test"
import { resolveCatalogItemCategory } from "./catalogMetadata"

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
