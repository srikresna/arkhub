import { describe, expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { AssetImpactItem, QuantUpcomingNowcastItem } from "./api"
import {
  buildFxCarryCrashRegimeShiftReceipt,
  buildG8HeatmapCorrReceipt
} from "./auditReceiptsFxG8"
import { buildGexReceipt } from "./auditReceiptsI101"
import { buildPitNowcastReceipt } from "./auditReceiptsI108"
import { classifyHorizonRow } from "../components/HorizonAlignmentMatrix"
import { formatFxEmpiricalStatus } from "../workspaces/impact/FxRiskOverlayCard"
import {
  isAssetDisplayOnlyPendingRq09,
  isDisplayOnlyRq09Status
} from "../workspaces/impact/impactHelpers"
import { isAssetDisplayOnlyPendingRq09 as isOverviewDisplayOnly } from "../workspaces/overview/OverviewAssetMap"
import {
  buildLocalizedGexDisclaimer,
  dealerSignConfidenceMeta,
  getZeroGammaFlipCaption,
  humanizeDealerSignMethod,
  normalizeGexProduct
} from "../workspaces/quant/QuantGexProfileChart"
import {
  QuantGexDealerSignBadge,
  QuantGexSignFreeStrip
} from "../workspaces/quant/QuantGexSignSplitStrip"
import {
  formatDmPValue,
  formatNowcastNumber,
  formatNowcastRmsePair,
  formatNowcastSigned,
  humanizeNowcastArchMode,
  normalizeNegZero,
  resolveNowcastTelemetry
} from "../workspaces/quant/QuantEventIntelligenceCard"
import { METHOD_SHORT } from "../workspaces/macro/MacroI101G7CbMatrixCard"
import { humanizeMethodOrSource } from "../workspaces/macro/MacroI095GlobalFxCard"

function makeFxAsset(
  symbol: string,
  status: string | null,
  asDriver = true
): AssetImpactItem {
  return {
    symbol,
    name: `${symbol} Pair`,
    group: "FX_CROSS",
    score: 22,
    verdict: "TAILWIND",
    tailwind_count: 2,
    headwind_count: 0,
    verdict_id: "Mendukung",
    verdict_en: "Tailwind",
    fx_risk_context: status
      ? {
          study_id: "RQ-09v2",
          symbol,
          carry_veto_active: false,
          carry_veto_reasons: [],
          snb_intervention_alert: false,
          snb_sight_4w_z: null,
          mof_intervention_alert: false,
          mof_latest_jpy_100m: null,
          high_corr_peers: [],
          empirical_status: status
        }
      : null,
    drivers: asDriver
      ? [
          {
            id: "fx_2y_diff",
            domain: "MACRO",
            label: "2Y Spread",
            reading: "+45bp",
            impact: 1,
            weight: 20,
            reason_id: "Selisih imbal hasil positif",
            reason_en: "Positive yield differential",
            calibration_status: status
          }
        ]
      : []
  }
}

describe("I-111 Wave 5: RQ-09v2 display-only and graduation status handling", () => {
  test("formatFxEmpiricalStatus handles RQ-09 legacy, RQ-09v2 display-only, and RQ-09v2 calibrated in EN and ID", () => {
    expect(formatFxEmpiricalStatus("DISPLAY_ONLY_PENDING_RQ09", false)).toBe("Display Only (RQ-09)")
    expect(formatFxEmpiricalStatus("DISPLAY_ONLY_PENDING_RQ09", true)).toBe("Tampilan Saja (RQ-09)")
    expect(formatFxEmpiricalStatus("DISPLAY_ONLY_RQ09_V2", false)).toBe("Display Only (RQ-09v2)")
    expect(formatFxEmpiricalStatus("DISPLAY_ONLY_RQ09_V2", true)).toBe("Tampilan Saja (RQ-09v2)")
    expect(formatFxEmpiricalStatus("CALIBRATED_RQ09_V2", false)).toBe("Calibrated (RQ-09v2)")
    expect(formatFxEmpiricalStatus("CALIBRATED_RQ09_V2", true)).toBe("Terkalibrasi (RQ-09v2)")
    expect(formatFxEmpiricalStatus("CALIBRATED_CORE", false)).toBe("Calibrated (Core PIT)")
    expect(formatFxEmpiricalStatus("CALIBRATED_CORE", true)).toBe("Terkalibrasi (PIT Inti)")
  })

  test("display-only guards flag both RQ-09 legacy and RQ-09v2 while treating CALIBRATED_RQ09_V2 as calibrated", () => {
    expect(isDisplayOnlyRq09Status("DISPLAY_ONLY_PENDING_RQ09")).toBe(true)
    expect(isDisplayOnlyRq09Status("DISPLAY_ONLY_RQ09_V2")).toBe(true)
    expect(isDisplayOnlyRq09Status("CALIBRATED_RQ09_V2")).toBe(false)
    expect(isDisplayOnlyRq09Status("CALIBRATED_CORE")).toBe(false)

    const legacyCross = makeFxAsset("AUDJPY", "DISPLAY_ONLY_PENDING_RQ09")
    const v2DisplayCross = makeFxAsset("NZDCHF", "DISPLAY_ONLY_RQ09_V2")
    const v2PromotedCross = makeFxAsset("EURGBP", "CALIBRATED_RQ09_V2")

    expect(isAssetDisplayOnlyPendingRq09(legacyCross)).toBe(true)
    expect(isAssetDisplayOnlyPendingRq09(v2DisplayCross)).toBe(true)
    expect(isAssetDisplayOnlyPendingRq09(v2PromotedCross)).toBe(false)

    expect(isOverviewDisplayOnly(legacyCross)).toBe(true)
    expect(isOverviewDisplayOnly(v2DisplayCross)).toBe(true)
    expect(isOverviewDisplayOnly(v2PromotedCross)).toBe(false)

    const rowLegacy = classifyHorizonRow(legacyCross, 22, "TAILWIND", "Goldilocks")
    const rowV2Disp = classifyHorizonRow(v2DisplayCross, 22, "TAILWIND", "Goldilocks")
    const rowV2Cal = classifyHorizonRow(v2PromotedCross, 22, "TAILWIND", "Goldilocks")

    expect(rowLegacy.isDisplayOnly).toBe(true)
    expect(rowLegacy.isDisplayOnlyV2).toBe(false)
    expect(rowV2Disp.isDisplayOnly).toBe(true)
    expect(rowV2Disp.isDisplayOnlyV2).toBe(true)
    expect(rowV2Cal.isDisplayOnly).toBe(false)
    expect(rowV2Cal.isDisplayOnlyV2).toBe(false)
  })

  test("FX G8 audit receipts document completed RQ-09v2 27-year strict-PIT audit criteria", () => {
    const heatReceipt = buildG8HeatmapCorrReceipt({
      as_of: "2026-12-08",
      currencies: {},
      return_basis: "daily_eod_log_returns",
      matrix_28_pairs: {},
      top_divergences: [],
      high_corr_overlaps: [],
      dol_factor_z: 0.4,
      carry_factor_z: -0.2,
      corr_60d_matrix: {}
    })
    const heatNotes = (heatReceipt.notes ?? []).join(" ")
    expect(heatNotes).toContain("DISPLAY_ONLY_RQ09_V2")
    expect(heatNotes).toContain("2000-2026")
    expect(heatNotes).toContain("m=5")
    expect(heatNotes).toContain("DSR > 0.95")
    expect(heatNotes).toContain("q < 0.05")
    expect(heatNotes).toContain("CALIBRATED_RQ09_V2")

    const carryReceipt = buildFxCarryCrashRegimeShiftReceipt({
      as_of: "2026-12-08",
      fx_symbols: ["AUDJPY"],
      non_fx_symbols: ["ES1"],
      regime_shift_threshold: 0.35,
      return_basis: "daily_eod_log_returns",
      matrix: {},
      regime_shifts: []
    })
    expect(carryReceipt.params.some((p) => p.value === "DISPLAY_ONLY_RQ09_V2")).toBe(true)
    expect((carryReceipt.notes ?? []).join(" ")).toContain("DSR > 0.95")
  })
})

describe("I-111 Wave 5: Wave 3 GEX 3-layer dealer sign and sign-free structural split", () => {
  test("normalizeGexProduct parses signFreeLevels and dealerSignDiag and degrades gracefully when omitted", () => {
    const parsed = normalizeGexProduct("ES1", {
      symbol: "ES1",
      productCode: "ES",
      underlyingCode: "ES",
      status: "ok",
      spotPrice: 6050,
      zeroGammaFlip: 5980,
      regime: "POS_GAMMA",
      netGexUsd1Pct: 420_000_000,
      signFreeLevels: {
        totalAbsGammaUsd1Pct: 910_000_000,
        callOiWalls: [
          { strike: 6150, oi: 24500 },
          { strike: 6200, oi: 19000 }
        ],
        putOiWalls: [
          { strike: 5900, oi: 31000 },
          { strike: 5850, oi: 22000 }
        ],
        topGammaStrikes: [
          { strike: 6050, absGammaOi: 0.042, absGammaUsd1Pct: 185_000_000 },
          { strike: 6100, absGammaOi: 0.031, absGammaUsd1Pct: 140_000_000 }
        ],
        gammaConcentrationTop3Pct: 46.8
      },
      dealerSignDiag: {
        signMethod: "COT_CALIBRATED_DOI_DIV",
        signConfidence: "HIGH_PROXY",
        cotNetOptDelta: 12450,
        cotNetToGross: 0.38,
        cotTiltMultiplier: 0.86,
        strikeFlowCoveragePct: 74.5,
        disclaimer: "Dealer signs calibrated with CFTC COT Combined-minus-Futures dealer option delta."
      }
    })

    expect(parsed).not.toBeNull()
    expect(parsed?.signFreeLevels?.totalAbsGammaUsd1Pct).toBe(910_000_000)
    expect(parsed?.signFreeLevels?.gammaConcentrationTop3Pct).toBe(46.8)
    expect(parsed?.signFreeLevels?.callOiWalls).toHaveLength(2)
    expect(parsed?.signFreeLevels?.putOiWalls[0]).toEqual({ strike: 5900, oi: 31000 })
    expect(parsed?.signFreeLevels?.topGammaStrikes[0]?.strike).toBe(6050)
    expect(parsed?.dealerSignDiag?.signConfidence).toBe("HIGH_PROXY")
    expect(parsed?.dealerSignDiag?.signMethod).toBe("COT_CALIBRATED_DOI_DIV")
    expect(parsed?.dealerSignDiag?.cotTiltMultiplier).toBe(0.86)
    expect(parsed?.dealerSignDiag?.strikeFlowCoveragePct).toBe(74.5)

    const legacy = normalizeGexProduct("ZN1", {
      symbol: "ZN1",
      productCode: "OZN",
      status: "ok",
      spotPrice: 110.5
    })
    expect(legacy?.signFreeLevels).toBeNull()
    expect(legacy?.dealerSignDiag).toBeNull()
  })

  test("confidence badges, method labels, and static markup render EN/ID sign-free split cleanly", () => {
    expect(dealerSignConfidenceMeta("FLOW_INFERRED", false).variant).toBe("profit")
    expect(dealerSignConfidenceMeta("HIGH_PROXY", false).variant).toBe("phi")
    expect(dealerSignConfidenceMeta("COT_TILTED_PROXY", false).variant).toBe("warn")
    expect(dealerSignConfidenceMeta("LOW_CONFIDENCE_PROXY", true).variant).toBe("secondary")
    expect(humanizeDealerSignMethod("DERIBIT_TAKER_FLOW_INFERRED", false)).toContain("Deribit")
    expect(humanizeDealerSignMethod("COT_TILTED_DOI_DIV", true)).toContain("COT")

    const stripEn = renderToStaticMarkup(
      <QuantGexSignFreeStrip
        signFree={{
          totalAbsGammaUsd1Pct: 850_000_000,
          callOiWalls: [{ strike: 6150, oi: 24500 }],
          putOiWalls: [{ strike: 5900, oi: 31000 }],
          topGammaStrikes: [{ strike: 6050, absGammaOi: 0.04, absGammaUsd1Pct: 180_000_000 }],
          gammaConcentrationTop3Pct: 48.2
        }}
        spotPrice={6050}
        isId={false}
      />
    )
    expect(stripEn).toContain("Sign-Free Factual")
    expect(stripEn).toContain("$850.0M")
    expect(stripEn).toContain("48.2%")
    expect(stripEn).toContain("6,150.0")
    expect(stripEn).toContain("5,900.0")

    const stripId = renderToStaticMarkup(
      <QuantGexSignFreeStrip
        signFree={{
          totalAbsGammaUsd1Pct: 120_000_000,
          callOiWalls: [{ strike: 100000, oi: 4200 }],
          putOiWalls: [{ strike: 90000, oi: 5100 }],
          topGammaStrikes: [],
          gammaConcentrationTop3Pct: 39.5
        }}
        spotPrice={95000}
        isId={true}
      />
    )
    expect(stripId).toContain("Faktual Tanpa Asumsi Tanda")

    const diagHtml = renderToStaticMarkup(
      <QuantGexDealerSignBadge
        diag={{
          signMethod: "DERIBIT_TAKER_FLOW_INFERRED",
          signConfidence: "FLOW_INFERRED",
          cotNetOptDelta: null,
          cotNetToGross: null,
          cotTiltMultiplier: 0.92,
          strikeFlowCoveragePct: 81.4,
          disclaimer: null
        }}
        isId={false}
      />
    )
    expect(diagHtml).toContain("FLOW_INFERRED")
    expect(diagHtml).toContain("Deribit Taker Buy/Sell Flow")
    expect(diagHtml).toContain("+0.92×")
    expect(diagHtml).toContain("81.4%")
  })

  test("buildGexReceipt records 3-layer sign model details alongside UNSIGNED-OI disclosure", () => {
    const receipt = buildGexReceipt({
      asOf: "2026-12-08",
      riskFreeRatePct: 4.1,
      selectedSymbol: "BTCUSD",
      products: [
        {
          symbol: "BTCUSD",
          productCode: "BTC",
          spotPrice: 95000,
          zeroGammaFlip: 92500,
          flipDistancePct: 2.7,
          regime: "POS_GAMMA",
          callWall: 100000,
          putWall: 90000,
          putCallOiRatio: 0.72,
          netGexUsd1Pct: 85_000_000,
          netVannaUsd1Vol: 12_000_000,
          netCharmUsd1Day: -4_000_000,
          signFreeLevels: {
            totalAbsGammaUsd1Pct: 210_000_000,
            gammaConcentrationTop3Pct: 41.2
          },
          dealerSignDiag: {
            signMethod: "DERIBIT_TAKER_FLOW_INFERRED",
            signConfidence: "FLOW_INFERRED",
            cotTiltMultiplier: 1.0,
            strikeFlowCoveragePct: 79.3
          }
        }
      ]
    })
    expect(receipt.steps[0]?.label).toContain("FLOW_INFERRED")
    expect(receipt.steps[0]?.transformed).toContain("|Γ| $210.0M")
    const notes = (receipt.notes ?? []).join(" ")
    expect(notes).toContain("3-LAYER DEALER SIGN MODEL")
    expect(notes).toContain("Deribit")
    expect(notes).toContain("CFTC COT")
    expect(notes).toContain("ΔOI×ΔIV_adj")
    expect(notes).toContain("UNSIGNED-OI")
  })
})

describe("I-111 Wave 5: Wave 2 RQ-10 statistical nowcast upgraded telemetry", () => {
  test("humanizeNowcastArchMode, formatDmPValue, and resolveNowcastTelemetry parse backend and validation fields", () => {
    expect(humanizeNowcastArchMode("CARTS_ENHANCED_NOWCAST", false)).toBe("CARTS Enhanced")
    expect(humanizeNowcastArchMode("CONSENSUS_ANCHORED", false)).toBe("Consensus-Anchored")
    expect(humanizeNowcastArchMode("TOKYO_SPREAD_EWMA", false)).toBe("Tokyo Spread Bridge")
    expect(humanizeNowcastArchMode("TOKYO_SPREAD_EWMA", true)).toBe("Bridge Spread Tokyo")
    expect(humanizeNowcastArchMode("ARX_DELTA_CONSENSUS_BLEND", false)).toBe("ARX ΔISM Blend")
    expect(humanizeNowcastArchMode("CONSENSUS_ANCHORED", true)).toBe("Berjangkar Konsensus")

    expect(formatDmPValue(0.0004)).toBe("p < 0.001")
    expect(formatDmPValue(0.032)).toBe("p=0.032")
    expect(formatDmPValue(null)).toBeNull()

    const nfpItem: QuantUpcomingNowcastItem = {
      eventType: "NFP",
      country: "US",
      unit: "K",
      consensus: 180,
      ensembleNowcast: 162,
      nowcastSkewZ: -0.25,
      sigmaPit: 72,
      architectureMode: "CONSENSUS_ANCHORED",
      consensusBlendEstimate: 174.5,
      consensusAnchoredEstimate: {
        point: 174.5,
        bandLow: 102.5,
        bandHigh: 246.5,
        halfWidth: 72
      },
      naturalFloorNote: "BLS payroll survey sampling SE imposes a natural ±70K noise floor.",
      nowcastValidation: {
        nOos: 48,
        rmseModel: 84.2,
        rmseConsensus: 76.1,
        rmseNaive: 112.0,
        skillVsConsensusPct: -10.6,
        directionHitRatePct: 54.0,
        dmStat: -0.95,
        dmPValue: 0.828,
        status: "EXPERIMENTAL"
      }
    }

    const tele = resolveNowcastTelemetry(nfpItem)
    expect(tele.architectureMode).toBe("CONSENSUS_ANCHORED")
    expect(tele.dmPValue).toBe(0.828)
    expect(tele.consensusBlendEstimate).toBe(174.5)
    expect(tele.consensusAnchoredPoint).toBe(174.5)
    expect(tele.consensusAnchoredHalfWidth).toBe(72)
    expect(tele.naturalFloorNote).toContain("±70K")

    const nestedItem: QuantUpcomingNowcastItem = {
      eventType: "RETAIL_SALES",
      country: "US",
      unit: "%",
      consensus: 0.3,
      ensembleNowcast: 0.52,
      nowcastValidation: {
        nOos: 36,
        rmseModel: 0.31,
        rmseConsensus: 0.38,
        rmseNaive: 0.55,
        skillVsConsensusPct: 18.4,
        directionHitRatePct: 68.0,
        dmStat: 2.15,
        dmPValue: 0.019,
        architectureMode: "CARTS_ENHANCED_NOWCAST",
        consensusBlendEstimate: 0.44,
        consensusAnchoredEstimate: 0.41,
        naturalFloorNote: null,
        status: "VALIDATED"
      }
    }
    const nestedTele = resolveNowcastTelemetry(nestedItem)
    expect(nestedTele.architectureMode).toBe("CARTS_ENHANCED_NOWCAST")
    expect(nestedTele.dmPValue).toBe(0.019)
    expect(nestedTele.consensusBlendEstimate).toBe(0.44)
    expect(nestedTele.consensusAnchoredPoint).toBe(0.41)

    const pitReceipt = buildPitNowcastReceipt({
      items: [nfpItem, nestedItem],
      asOf: "2026-12-08",
      activeRegime: "GROWTH_REGIME",
      rhoSb60d: -0.35
    })
    expect(pitReceipt.steps[0]?.rawValue).toContain("Blend 174.50K")
    expect(pitReceipt.steps[0]?.transformed).toContain("DM p=0.828")
    expect(pitReceipt.steps[0]?.transformed).toContain("CONSENSUS_ANCHORED")
    expect(pitReceipt.steps[1]?.transformed).toContain("DM p=0.019")
    expect(pitReceipt.steps[1]?.transformed).toContain("CARTS_ENHANCED_NOWCAST")
    expect((pitReceipt.notes ?? []).join(" ")).toContain("±70K")
  })

  test("QuantEventIntelligenceCard and QuantGexCtaRvPanel wire upgraded Wave 2 and Wave 3 components", () => {
    const intelSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/quant/QuantEventIntelligenceCard.tsx"),
      "utf8"
    )
    expect(intelSrc).toContain("resolveNowcastTelemetry")
    expect(intelSrc).toContain("humanizeNowcastArchMode")
    expect(intelSrc).toContain("formatDmPValue")
    expect(intelSrc).toContain("tele.naturalFloorNote")
    expect(intelSrc).toContain("tele.consensusBlendEstimate")

    const gexPanelSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/quant/QuantGexCtaRvPanel.tsx"),
      "utf8"
    )
    expect(gexPanelSrc).toContain("QuantGexDealerSignBadge")
    expect(gexPanelSrc).toContain("QuantGexSignFreeStrip")
  })
})

describe("Post-I-111 Polish v2: GEX captions/disclaimers, Nowcast RMSE/-0.00%, CB/XCCY labels, OOS gate & mobile header", () => {
  test("getZeroGammaFlipCaption flips polarity caption when cotTiltMultiplier < 0 in EN and ID", () => {
    const negTiltProd = normalizeGexProduct("CL1", {
      symbol: "CL1",
      status: "ok",
      spotPrice: 70,
      dealerSignDiag: {
        signMethod: "COT_TILTED_DOI_DIV",
        signConfidence: "COT_TILTED_PROXY",
        cotTiltMultiplier: -0.65
      }
    })
    const posTiltProd = normalizeGexProduct("ES1", {
      symbol: "ES1",
      status: "ok",
      spotPrice: 6050,
      dealerSignDiag: {
        signMethod: "COT_CALIBRATED_DOI_DIV",
        signConfidence: "HIGH_PROXY",
        cotTiltMultiplier: 0.85
      }
    })
    expect(getZeroGammaFlipCaption(negTiltProd, false)).toBe(
      "Below Flip = Positive Gamma (negative COT dealer tilt)"
    )
    expect(getZeroGammaFlipCaption(negTiltProd, true)).toBe(
      "Di Bawah Flip = Positive Gamma (tilt dealer COT negatif)"
    )
    expect(getZeroGammaFlipCaption(posTiltProd, false)).toContain("Above Flip = Positive Gamma")
    expect(getZeroGammaFlipCaption(posTiltProd, true)).toContain("Di atas Flip = Gamma Positif")
  })

  test("buildLocalizedGexDisclaimer produces signConfidence-matched Indonesian copy without unsigned +1/-1 fallback", () => {
    const flowProd = normalizeGexProduct("BTCUSD", {
      symbol: "BTCUSD",
      status: "ok",
      dealerSignDiag: {
        signMethod: "DERIBIT_TAKER_FLOW_INFERRED",
        signConfidence: "FLOW_INFERRED",
        disclaimer: "Deribit taker flow inferred."
      }
    })
    const highProxyProd = normalizeGexProduct("ES1", {
      symbol: "ES1",
      status: "ok",
      dealerSignDiag: {
        signMethod: "COT_CALIBRATED_DOI_DIV",
        signConfidence: "HIGH_PROXY"
      }
    })
    const cotTiltProd = normalizeGexProduct("CL1", {
      symbol: "CL1",
      status: "ok",
      dealerSignDiag: {
        signMethod: "COT_TILTED_DOI_DIV",
        signConfidence: "COT_TILTED_PROXY"
      }
    })
    const flowId = buildLocalizedGexDisclaimer(flowProd, null, true)
    expect(flowId).toContain("Deribit")
    expect(flowId).toContain("FLOW_INFERRED")
    expect(flowId).not.toContain("+1 Call / -1 Put")

    const highId = buildLocalizedGexDisclaimer(highProxyProd, null, true)
    expect(highId).toContain("CFTC COT Combined−Futures")
    expect(highId).toContain("ΔOI×ΔIV_adj")
    expect(highId).not.toContain("+1 Call / -1 Put")

    const cotId = buildLocalizedGexDisclaimer(cotTiltProd, null, true)
    expect(cotId).toContain("CFTC COT Combined−Futures")
    expect(cotId).toContain("ΔOI×ΔIV_adj")
    expect(cotId).not.toContain("+1 Call / -1 Put")
  })

  test("normalizes -0.00% to 0.00% and formats compact overlap RMSE pairs on Nowcast cards", () => {
    expect(normalizeNegZero(-0.00001)).toBe(0)
    expect(Object.is(normalizeNegZero(-0), 0)).toBe(true)
    expect(formatNowcastNumber(-0.00001, 2, "%")).toBe("0.00%")
    expect(formatNowcastNumber(-0.004, 2, "%")).toBe("0.00%")
    expect(formatNowcastSigned(-0.00001, 2, "%")).toBe("0.00%")
    expect(formatNowcastSigned(-0.00001, 1, "%")).toBe("0.0%")
    expect(formatNowcastSigned(0.25, 2, "%")).toBe("+0.25%")
    expect(formatNowcastSigned(-0.25, 2, "%")).toBe("-0.25%")
    expect(formatNowcastRmsePair(0.56, 0.57)).toBe("RMSE 0.56 vs 0.57")
    expect(formatNowcastRmsePair(84.2, 76.1)).toBe("RMSE 84.2 vs 76.1")
    expect(formatNowcastRmsePair(0.56, null)).toBeNull()
  })

  test("humanizes TMX CRA and BoC Valet method labels in CB Watch and XCCY cards", () => {
    expect(METHOD_SHORT.tmx_cra_corra_ois_futures).toBe("TMX CRA OIS Futures")
    expect(METHOD_SHORT.boc_valet_tbill_curve_bootstrap).toBe("BoC Valet T-Bill Curve")
    expect(humanizeMethodOrSource("tmx_cra_ois_strip")).toBe("TMX CRA OIS Strip")
  })

  test("syncs RQ-10 OOS gate, GEX 400-pt/±25% receipt, Playbook Regime β/σ casing, and TopCommandBar backdrop", () => {
    const pitReceipt = buildPitNowcastReceipt({
      items: [],
      asOf: "2026-12-09",
      activeRegime: "GROWTH_REGIME",
      rhoSb60d: -0.2
    })
    const oosParam = pitReceipt.params.find((p) => p.label === "OOS Gate (RQ-10)")
    expect(oosParam?.value).toBe("nOos >= 36 · Skill > 0% · DM p < 0.05 · Hit >= 55%")

    const gexReceipt = buildGexReceipt({
      asOf: "2026-12-09",
      products: []
    })
    expect(gexReceipt.formula).toContain("[0.75*F0, 1.25*F0]")
    expect(gexReceipt.params.find((p) => p.label === "Flip Solver")?.value).toContain("400-pt")

    const gexPanelSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/quant/QuantGexCtaRvPanel.tsx"),
      "utf8"
    )
    expect(gexPanelSrc).toContain("±25%")
    expect(gexPanelSrc).not.toContain("±20%")

    const playbookSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/quant/QuantEventScenarioPlaybook.tsx"),
      "utf8"
    )
    expect(playbookSrc).toContain('isId ? "β Rezim" : "Regime β"')
    expect(playbookSrc).toContain('<span className="normal-case">σ</span>')

    const topBarSrc = readFileSync(
      resolve(import.meta.dir, "../components/TopCommandBar.tsx"),
      "utf8"
    )
    expect(topBarSrc).toContain("bg-background/95")
    expect(topBarSrc).toContain("backdrop-blur")
    expect(topBarSrc).toContain("border-b")
    expect(topBarSrc).toContain("left-0")
    expect(topBarSrc).toContain("lg:transition-[left]")
    expect(topBarSrc).not.toContain(" transition-[left]")

    const actionSheetSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/overview/DailyActionSheetCard.tsx"),
      "utf8"
    )
    expect(actionSheetSrc).toContain("line-clamp-2 text-[13px] leading-snug font-semibold break-words")

    const fxDeskSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/desks/DeskGlobalFxPage.tsx"),
      "utf8"
    )
    expect(fxDeskSrc).toContain("flex-nowrap items-center gap-1 overflow-x-auto")
    expect(fxDeskSrc).toContain("whitespace-nowrap")
  })
})
