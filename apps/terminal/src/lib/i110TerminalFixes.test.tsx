import { describe, expect, test } from "bun:test"
import { WATCH_PRESETS, WHAT_IF_SHOCK_PRESETS } from "@phark/shared"
import {
  buildCmeReferenceLevelsForSymbol,
  humanizeImpactText,
  normalizeCmeOptionWallRow
} from "@/workspaces/impact/impactHelpers"
import {
  buildSymmetricAxisTicks,
  humanizeDecoupleReason,
  mergeDivergenceEntries,
  normalizeMeetingProbabilities,
  normalizeTreasuryAuctionRows,
  resolveBeiVsExpInfBp,
  resolveEnergySeriesLatest,
  summarizeMergedEntries
} from "@/lib/i110TerminalHelpers"
import {
  formatDomainAgeLabel,
  localizeHealthDetail,
  localizeMaterialChangeMetric,
  normalizeSignedCurrencyText
} from "@/lib/format"
import {
  formatCalendarScheduleLine,
  inferCalendarUnit,
  stripDuplicateCalendarCountryPrefix
} from "@/workspaces/events/intelHelpers"
import { buildMacroFairValueReceipt } from "@/lib/auditReceiptsI101"
import { WHAT_IF_SLIDER_SPECS } from "@/workspaces/quant/quantWhatIfHelpers"
import { formatCmeProductLabel } from "@/workspaces/flow/futuresFlowTypes"
import { GLOBAL_ETF_FRIENDLY_NAMES, resolveFriendlyEtfName } from "@/workspaces/flow/flowLabels"
import { getSeriesBeginnerGuide } from "@/components/funnel/seriesEducation"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { cleanAndSortPoints, computeFrequencyAwareDeltas } from "@/components/richChartMath"
import type { QuantDivergenceAssetEntry } from "@/lib/api"

describe("I-110 Defect #1: Inverse FX CME OI Walls", () => {
  test("inverts strikes and swaps Call/Put walls for USDJPY (JPU)", () => {
    const row = {
      product_code: "JPU",
      call_wall: 0.0064,
      put_wall: 0.00625,
      max_pain: 0.00632911
    }
    const wall = normalizeCmeOptionWallRow("USDJPY", row)
    expect(wall).not.toBeNull()
    expect(wall.inverted).toBe(true)
    expect(wall.callWall).toBe(160)
    expect(wall.putWall).toBe(156.25)
    expect(wall.maxPain).toBe(158)

    const levels = buildCmeReferenceLevelsForSymbol("USDJPY", [row])
    expect(levels).toHaveLength(3)
    expect(levels.find((l) => l.id === "cme_call_wall")?.value).toBe(160)
    expect(levels.find((l) => l.id === "cme_put_wall")?.value).toBe(156.25)
    expect(levels.find((l) => l.id === "cme_max_pain")?.value).toBe(158)
  })

  test("inverts USDCAD and USDCHF while keeping EURUSD/GBPUSD direct", () => {
    const cad = normalizeCmeOptionWallRow("USDCAD", {
      product_code: "CAU",
      call_wall: 0.74,
      put_wall: 0.7142857,
      max_pain: 0.725
    })
    expect(cad.inverted).toBe(true)
    expect(cad.callWall).toBeCloseTo(1.4, 3)
    expect(cad.putWall).toBeCloseTo(1.3514, 3)

    const chf = normalizeCmeOptionWallRow("USDCHF", {
      product_code: "CHU",
      call_wall: 1.15,
      put_wall: 1.1111111,
      max_pain: 1.13
    })
    expect(chf.inverted).toBe(true)
    expect(chf.callWall).toBeCloseTo(0.9, 3)
    expect(chf.putWall).toBeCloseTo(0.8696, 3)

    const eur = normalizeCmeOptionWallRow("EURUSD", {
      product_code: "EUU",
      call_wall: 1.12,
      put_wall: 1.07,
      max_pain: 1.095
    })
    expect(eur.inverted).toBe(false)
    expect(eur.callWall).toBe(1.12)
    expect(eur.putWall).toBe(1.07)
    expect(eur.maxPain).toBe(1.095)
  })
})

describe("I-110 Defect #2: macro_inflation Energy Card CL1 & BZ1 fallback", () => {
  test("resolves CL1 and BZ1 from seriesBatch when absent from macro bundles", () => {
    const batch = {
      "PRICE:CL1": {
        points: [
          ["2026-06-08", 80.1],
          ["2026-06-09", 81.74]
        ] as readonly (readonly [string, number])[]
      },
      "PRICE:BZ1": {
        points: [
          ["2026-06-08", 84.5],
          ["2026-06-09", 86.12]
        ] as readonly (readonly [string, number])[]
      }
    }
    const cl1 = resolveEnergySeriesLatest(undefined, batch, "PRICE:CL1")
    const bz1 = resolveEnergySeriesLatest({}, batch, "PRICE:BZ1")
    expect(cl1?.value).toBe(81.74)
    expect(cl1?.ts).toBe("2026-06-09")
    expect(bz1?.value).toBe(86.12)
    expect(bz1?.ts).toBe("2026-06-09")
  })
})

describe("I-110 Defect #3: liq_fiscal UST Auctions bars, high_yield & auction_date", () => {
  test("renders non-zero fallback bars for null percentile, preserves highYield, and prefers auction_date", () => {
    const rows = normalizeTreasuryAuctionRows([
      {
        term: "2-Year",
        auction_date: "2026-05-26",
        issue_date: "2026-06-01",
        bid_to_cover: 2.61,
        high_yield: 3.925,
        percentile: null
      },
      {
        term: "10-Year",
        auction_date: "2026-05-13",
        issue_date: "2026-05-15",
        bid_to_cover: 2.48,
        high_yield: 4.342,
        percentile: null
      },
      {
        term: "30-Year",
        auction_date: "2026-05-14",
        issue_date: "2026-05-15",
        bid_to_cover: 2.31,
        high_yield: 4.819,
        percentile: 44
      }
    ])
    expect(rows).toHaveLength(3)
    const twoY = rows.find((r) => r.term === "2-Year")
    const tenY = rows.find((r) => r.term === "10-Year")
    const thirtyY = rows.find((r) => r.term === "30-Year")

    expect(twoY?.auctionDate).toBe("2026-05-26")
    expect(twoY?.highYield).toBe(3.925)
    expect(twoY?.percentileFallback).toBe(true)
    expect(twoY?.chartPercentile).toBeGreaterThan(0)

    expect(tenY?.auctionDate).toBe("2026-05-13")
    expect(tenY?.highYield).toBe(4.342)
    expect(tenY?.percentileFallback).toBe(true)
    expect(tenY?.chartPercentile).toBeGreaterThan(0)

    expect(thirtyY?.percentileFallback).toBe(false)
    expect(thirtyY?.chartPercentile).toBe(44)
  })
})

describe("I-110 Defect #4: Overview, DataHealthDrawer, Schedule & Currency formatting", () => {
  test("clamps negative domain ages to 0d Scheduled", () => {
    expect(formatDomainAgeLabel(-9, 1, false)).toBe("0d (Scheduled) / 1d")
    expect(formatDomainAgeLabel(-20, 7, false)).toBe("0d (Scheduled) / 7d")
    expect(formatDomainAgeLabel(-22, 30, true)).toBe("0d (Terjadwal) / 30d")
    expect(formatDomainAgeLabel(3, 7, false)).toBe("3d / 7d")
  })

  test("localizes Indonesian health & material-change copy when EN mode is active", () => {
    const enDetail = localizeHealthDetail("Radar sentimen berita lintas aset · 23 penerbit lintas tenor", false)
    expect(enDetail).not.toContain("lintas")
    expect(enDetail).not.toContain("penerbit")
    expect(enDetail).toContain("Cross-asset news sentiment radar")
    expect(enDetail).toContain("issuers")
    expect(enDetail).toContain("across tenors")

    expect(localizeMaterialChangeMetric("Regime bergeser dari QUIET", false)).not.toContain("dari ")
    expect(localizeMaterialChangeMetric("QUIET → STRESS (dari QUIET)", false)).toContain("from QUIET")
  })

  test("strips duplicate USUS: / United States- prefixes and fixes signed currency", () => {
    expect(stripDuplicateCalendarCountryPrefix("USUS: Core CPI MoM", "US")).toBe("Core CPI MoM")
    expect(stripDuplicateCalendarCountryPrefix("United States-Initial Jobless Claims", "US")).toBe("Initial Jobless Claims")
    expect(stripDuplicateCalendarCountryPrefix("US: Nonfarm Payrolls", "US")).toBe("Nonfarm Payrolls")
    expect(formatCalendarScheduleLine("19:30 WIB", "US", "USUS: CPI YoY")).toBe("19:30 WIB · US · CPI YoY")

    expect(normalizeSignedCurrencyText("BTC ETF 5D flow $-1799.0M")).toBe("BTC ETF 5D flow -$1,799.0M")
    expect(humanizeImpactText("Spot BTC ETF 5D flow $-1799.0M")).toContain("-$1,799.0M")
    expect(humanizeImpactText("Spot BTC ETF 5D flow $-1799.0M")).not.toContain("$-")
  })
})

describe("I-110 Defect #5: macro_compass, macro_curve, macro_rates", () => {
  test("builds symmetric Dalio scatter axis ticks centered cleanly on 0", () => {
    const ticks = buildSymmetricAxisTicks(2.5)
    expect(ticks).toContain(0)
    expect(ticks).not.toContain(-0.5)
    expect(ticks).toEqual([-3, -2, -1, 0, 1, 2, 3])
  })

  test("uses canonical OOS DF N=1 5% CV (-2.87, MacKinnon 2010) and aligned BEI vs Model ExpInf", () => {
    const receipt = buildMacroFairValueReceipt({
      asOf: "2026-06-09",
      selectedAnchor: "DGS10",
      models: [
        {
          anchor: "DGS10",
          actual: 4.35,
          fairValue: 4.1,
          fairValueZ: 1.1,
          valuationState: "OVERVALUED",
          regimeDecoupled: false,
          ecm: {
            gamma: -0.04,
            tGamma: -2.95,
            halfLifeDays: 17.2,
            r2Oos: 0.08,
            regimeDecoupled: false
          }
        }
      ],
      irp10y: 0.32,
      tipsLiq10yBp: 52.5
    })
    const ecmParam = receipt.params.find((p) => p.label === "ECM Gate")
    expect(ecmParam?.value).toContain("-2.87")
    expect(ecmParam?.value).toContain("MacKinnon 2010")
    expect(ecmParam?.value).not.toContain("-2.5")
    expect(ecmParam?.value).not.toContain("-4.4185")
    expect(humanizeDecoupleReason("WEAK_ECM_TSTAT", false)).toContain("-2.87")

    expect(
      resolveBeiVsExpInfBp({
        t10yiePct: 2.15,
        expinf10yPct: 2.67,
        irpMarketMinusModelBp: -45.2,
        beiMinusExpinfBp: -52.0
      })
    ).toBe(-52.0)

    expect(
      resolveBeiVsExpInfBp({
        t10yiePct: 2.15,
        expinf10yPct: 2.67,
        irpMarketMinusModelBp: -45.2
      })
    ).toBe(-52.0)
  })

  test("clamps ECBWatch/FedWatch stacked probabilities to <= 100%", () => {
    const rows = normalizeMeetingProbabilities([
      { meeting: "2026-07-23", ease: 12.4, hold: 87.7, hike: 0.0 },
      { meeting: "2026-09-10", ease: 33.4, hold: 33.4, hike: 33.4 }
    ])
    for (const r of rows) {
      expect(r.ease + r.hold + r.hike).toBeLessThanOrEqual(100.001)
    }
  })
})

describe("I-110 Defect #6: Quant, Flow, Events & Catalog polish", () => {
  test("Hot CPI Hawkish hyOasBp preset aligns with slider step", () => {
    const hotCpi = WHAT_IF_SHOCK_PRESETS.find((s) => s.id === "hot_cpi_hawkish")
    const hySpec = WHAT_IF_SLIDER_SPECS.find((s) => s.key === "hyOasBp")
    expect(hotCpi).toBeDefined()
    expect(hySpec).toBeDefined()
    if (hotCpi && hySpec) {
      expect((hotCpi.shocks.hyOasBp - hySpec.min) % hySpec.step).toBe(0)
    }
  })

  test("maps CME OZN product label and 14 Global/FX/EM ETF friendly names", () => {
    expect(formatCmeProductLabel("OZN")).toBe("OZN · 10Y Treasury Note Options")
    expect(formatCmeProductLabel("316")).toBe("OZN · 10Y Treasury Note Options")

    const requiredEtfs = [
      "EEM", "EWA", "EWC", "EWG", "EWJ", "EWU", "EZU",
      "FXA", "FXB", "FXE", "FXI", "FXY", "KWEB", "MCHI"
    ]
    for (const sym of requiredEtfs) {
      expect(GLOBAL_ETF_FRIENDLY_NAMES[sym]).toBeTruthy()
      const resolved = resolveFriendlyEtfName(sym, sym)
      expect(resolved).toBe(GLOBAL_ETF_FRIENDLY_NAMES[sym])
      expect(resolved).not.toBe(sym)
    }
  })

  test("uses country-aware units on non-US economic events like JP Current Account", () => {
    expect(inferCalendarUnit({ name: "Current Account", country: "JP" })).toBe("JPY B")
    expect(inferCalendarUnit({ name: "Trade Balance", country: "EU" })).toBe("€B")
    expect(inferCalendarUnit({ name: "Trade Balance", country: "US" })).toBe("$B")
  })

  test("provides accurate catalog guides and aligns BREADTH:PCT_ADVANCING 20D delta", () => {
    const usdc = getSeriesBeginnerGuide("STABLE:USDC_CHG30D_PCT")
    expect(usdc.explainsEn.toLowerCase()).toContain("usdc")
    expect(usdc.explainsEn.toLowerCase()).toContain("stablecoin")

    const djx = getSeriesBeginnerGuide("CBOE:PC_DJX")
    expect(djx.explainsEn.toLowerCase()).toContain("djx")
    expect(djx.explainsEn.toLowerCase()).toContain("put/call")

    const cds = getSeriesBeginnerGuide("EODHD:CDS_US")
    expect(cds.explainsEn).toContain("10-year")
    expect(cds.explainsEn).not.toContain("5-year")
    expect(cds.explainsId).toContain("10 tahun")

    const points: (readonly [string, number])[] = []
    const base = Date.parse("2026-04-01")
    for (let i = 0; i < 45; i += 1) {
      const d = new Date(base + i * 86_400_000)
      const day = d.getUTCDay()
      if (day === 0 || day === 6) continue
      const ts = d.toISOString().slice(0, 10)
      if (ts === "2026-05-04") continue
      points.push([ts, 40 + i * 0.75])
    }
    const chartDeltas = computeFrequencyAwareDeltas(cleanAndSortPoints(points), "D")
    const verdictInput = buildSeriesVerdictInput({
      metricId: "BREADTH:PCT_ADVANCING",
      label: "Breadth % Advancing",
      unit: "%",
      freq: "D",
      points,
      lang: "en",
      params: WATCH_PRESETS.swing_20d_default.params
    })
    expect(chartDeltas.long?.abs).not.toBeNull()
    expect(verdictInput.delta).toBeCloseTo(chartDeltas.long?.abs ?? 0, 6)
  })

  test("aligns flow_cot Contrarian Bullish summary count with flow_divergence including VX", () => {
    const mk = (
      symbol: string,
      classification: QuantDivergenceAssetEntry["classification"],
      instScore: number,
      retailScore: number,
      divergenceScore: number
    ): QuantDivergenceAssetEntry => ({
      symbol,
      name: symbol,
      group: "FUTURES",
      asOf: "2026-06-09",
      classification,
      instScore,
      retailScore,
      divergenceScore,
      components: { institutional: {}, retail: {} },
      summaryEn: "",
      summaryId: ""
    })
    const bundle = {
      symbols: ["GC", "SI", "ES"],
      extendedSymbols: ["VX"],
      assets: {
        GC: mk("GC", "CONTRARIAN_BULLISH", 80, -20, 100),
        SI: mk("SI", "NEUTRAL", 10, 0, 10),
        ES: mk("ES", "CONTRARIAN_BEARISH", -60, 50, -110)
      },
      extendedAssets: {
        VX: mk("VX", "NEUTRAL", 55, -35, 90)
      }
    }
    const merged = mergeDivergenceEntries(bundle)
    const summary = summarizeMergedEntries(merged)
    expect(summary.contrarianBullish).toEqual(["GC", "VX"])
    expect(summary.contrarianBearish).toEqual(["ES"])
  })
})
