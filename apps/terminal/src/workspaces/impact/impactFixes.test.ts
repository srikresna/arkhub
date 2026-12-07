import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { AssetImpactItem } from "@/lib/api"
import {
  isAssetDisplayOnlyPendingRq09,
  resolveImpactSelectedAsset
} from "./impactHelpers"
import { formatFxEmpiricalStatus } from "./FxRiskOverlayCard"
import { resolveImpactXccyTone } from "./ImpactI095ContextStrip"

function makeAsset(symbol: string, name: string): AssetImpactItem {
  return {
    symbol,
    name,
    group: "METALS",
    score: 25,
    verdict: "TAILWIND",
    tailwind_count: 3,
    headwind_count: 1,
    verdict_id: "Tailwind",
    verdict_en: "Tailwind",
    drivers: []
  }
}

describe("V-15c & V-25 ImpactWorkspace symbol aliases and FxRiskOverlayCard badge", () => {
  const assets: readonly AssetImpactItem[] = [
    makeAsset("BTCUSD", "Bitcoin"),
    makeAsset("XAUUSD", "Gold"),
    makeAsset("XAGUSD", "Silver"),
    makeAsset("ES1", "S&P 500 E-Mini"),
    makeAsset("CL1", "WTI Crude Oil"),
    makeAsset("BZ1", "Brent Crude Oil")
  ]

  test("resolves canonical symbol aliases GC1, SI1, US500, SPX, WTI, BRENT before falling back to assets[0]", () => {
    expect(resolveImpactSelectedAsset(assets, "GC1")?.symbol).toBe("XAUUSD")
    expect(resolveImpactSelectedAsset(assets, "SI1")?.symbol).toBe("XAGUSD")
    expect(resolveImpactSelectedAsset(assets, "US500")?.symbol).toBe("ES1")
    expect(resolveImpactSelectedAsset(assets, "SPX")?.symbol).toBe("ES1")
    expect(resolveImpactSelectedAsset(assets, "WTI")?.symbol).toBe("CL1")
    expect(resolveImpactSelectedAsset(assets, "BRENT")?.symbol).toBe("BZ1")
    expect(resolveImpactSelectedAsset(assets, "gc1!")?.symbol).toBe("XAUUSD")
    expect(resolveImpactSelectedAsset(assets, "UNKNOWN")?.symbol).toBe("BTCUSD")
  })

  test("humanizes DISPLAY_ONLY_PENDING_RQ09 in EN and ID", () => {
    expect(formatFxEmpiricalStatus("DISPLAY_ONLY_PENDING_RQ09", false)).toBe("Display Only (RQ-09)")
    expect(formatFxEmpiricalStatus("DISPLAY_ONLY_PENDING_RQ09", true)).toBe("Tampilan Saja (RQ-09)")
    expect(formatFxEmpiricalStatus(null, false)).toBe("Display Only (RQ-09)")
    expect(formatFxEmpiricalStatus(undefined, true)).toBe("Tampilan Saja (RQ-09)")
  })

  test("ImpactConditionalExpectancyStrip never prints active Dalio quadrant when usedFallback is true", () => {
    const src = readFileSync(
      resolve(import.meta.dir, "ImpactConditionalExpectancyStrip.tsx"),
      "utf8"
    )
    expect(src).toContain("exp.usedFallback")
    expect(src).toMatch(/exp\.usedFallback\s*\?\s*"ALL"/)
    expect(src).toContain("quadrant slice N<15")
    expect(src).not.toContain("Teregang ≥2 ATR")
  })

  test("resolveImpactXccyTone unifies XCCY color with backend state so USDJPY NORMAL -26.46bp is never red", () => {
    expect(resolveImpactXccyTone("NORMAL", -26.46)).toBe("neutral")
    expect(resolveImpactXccyTone("MILD_USD_SHORTAGE", -18.5)).toBe("warn")
    expect(resolveImpactXccyTone("USD_SHORTAGE", -48.0)).toBe("loss")
    expect(resolveImpactXccyTone(null, null)).toBe("neutral")
  })

  test("isAssetDisplayOnlyPendingRq09 flags uncalibrated pairs without flagging PIT majors", () => {
    expect(isAssetDisplayOnlyPendingRq09(makeAsset("EURUSD", "Euro"))).toBe(false)
    expect(
      isAssetDisplayOnlyPendingRq09({
        ...makeAsset("EURJPY", "EUR/JPY"),
        drivers: [
          {
            id: "fx_carry",
            domain: "MACRO",
            label: "Carry",
            reading: "+20bp",
            impact: 1,
            weight: 10,
            reason_id: "",
            reason_en: "",
            calibration_status: "DISPLAY_ONLY_PENDING_RQ09"
          }
        ]
      })
    ).toBe(true)
  })
})
