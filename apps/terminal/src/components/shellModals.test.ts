import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  computeReconnectDelayMs,
  shouldProbeAlertStatus
} from "@/hooks/useWatchStream"
import { TOP_BAR_ALERTS_QUERY_OPTIONS } from "@/components/TopCommandBar"
import { filterCommandPaletteAssets } from "@/components/CommandPalette"
import { LEGACY_PAGE_ALIASES, findNavItem } from "@/lib/navigation"
import { parsePageFromSearch } from "@/context/terminalCalcHelpers"

describe("V-03C Alert polling throttling and mobile 390x844 TopCommandBar layout", () => {
  test("TopCommandBar alerts query enforces >=30s staleTime, refetchOnWindowFocus false, and >=60s refetchInterval", () => {
    expect(TOP_BAR_ALERTS_QUERY_OPTIONS.staleTime).toBeGreaterThanOrEqual(30_000)
    expect(TOP_BAR_ALERTS_QUERY_OPTIONS.refetchOnWindowFocus).toBe(false)
    expect(TOP_BAR_ALERTS_QUERY_OPTIONS.refetchInterval).toBeGreaterThanOrEqual(60_000)
  })

  test("useWatchStream throttles /api/watch/alerts/status probe and backs off on HTTP 429", () => {
    expect(shouldProbeAlertStatus(0, 60_000)).toBe(true)
    expect(shouldProbeAlertStatus(50_000, 70_000)).toBe(false)
    expect(shouldProbeAlertStatus(50_000, 110_000)).toBe(true)
    expect(computeReconnectDelayMs(0, true)).toBeGreaterThanOrEqual(60_000)
    expect(computeReconnectDelayMs(0, false)).toBe(2_000)
  })

  test("TopCommandBar prevents mobile 390x844 right-edge clipping with min-w-0 and compact controls", () => {
    const src = readFileSync(resolve(import.meta.dir, "TopCommandBar.tsx"), "utf8")
    expect(src).toContain("overflow-x-clip")
    expect(src).toContain("w-full min-w-0")
    expect(src).toContain("left-0")
    expect(src).toContain("lg:transition-[left]")
    expect(src).not.toContain(" transition-[left]")
  })
})

describe("V-24 ProvenanceDrawer -> GlossaryModal stacking and accessible close isolation", () => {
  test("uses distinct Close Glossary and Close Provenance labels, higher z-index, and modal isolation", () => {
    const provSrc = readFileSync(resolve(import.meta.dir, "funnel/ProvenanceDrawer.tsx"), "utf8")
    const glossSrc = readFileSync(resolve(import.meta.dir, "funnel/GlossaryModal.tsx"), "utf8")
    const appSrc = readFileSync(resolve(import.meta.dir, "../App.tsx"), "utf8")

    expect(provSrc).toContain('aria-label="Close Provenance"')
    expect(provSrc).toContain("modal={!glossaryKey}")
    expect(glossSrc).toContain('aria-label="Close Glossary"')
    expect(glossSrc).toContain("modal={true}")
    expect(glossSrc).toContain("z-[70]")
    expect(appSrc.indexOf("<ProvenanceDrawer")).toBeLessThan(appSrc.indexOf("<GlossaryModal"))
  })
})

describe("V-25 CommandPalette search, CrmBridgeModal scroll, CustomLab/Horizon counts, MacroDominoMap, navigation", () => {
  test("CommandPalette filters assets by symbol OR EN/ID name", () => {
    const assets = [
      { symbol: "XAUUSD", name: "Gold", verdict: "TAILWIND" },
      { symbol: "HG1", name: "Copper Futures", verdict: "MIXED" },
      { symbol: "EURUSD", name: "Euro / US Dollar", verdict: "HEADWIND" }
    ]
    expect(filterCommandPaletteAssets(assets, "Gold").map((a) => a.symbol)).toEqual(["XAUUSD"])
    expect(filterCommandPaletteAssets(assets, "Copper").map((a) => a.symbol)).toEqual(["HG1"])
    expect(filterCommandPaletteAssets(assets, "Euro").map((a) => a.symbol)).toEqual(["EURUSD"])
    expect(filterCommandPaletteAssets(assets, "Emas").map((a) => a.symbol)).toEqual(["XAUUSD"])
    expect(filterCommandPaletteAssets(assets, "XAU").map((a) => a.symbol)).toEqual(["XAUUSD"])
  })

  test("CrmBridgeModal uses bounded viewport height with internal scroll and sticky footer", () => {
    const src = readFileSync(resolve(import.meta.dir, "CrmBridgeModal.tsx"), "utf8")
    expect(src).toContain("max-h-[85vh]")
    expect(src).toContain("overflow-y-auto")
    expect(src).toContain("sticky bottom-0")
  })

  test("CustomLabCompareTab and HorizonAlignmentMatrix avoid hardcoded 14 asset copy", () => {
    const labSrc = readFileSync(resolve(import.meta.dir, "CustomLabCompareTab.tsx"), "utf8")
    const horSrc = readFileSync(resolve(import.meta.dir, "HorizonAlignmentMatrix.tsx"), "utf8")
    expect(labSrc).not.toContain("14 Assets")
    expect(labSrc).not.toContain("14 Aset")
    expect(horSrc).not.toContain("14 instruments")
    expect(horSrc).not.toContain("14 instrumen")
    expect(horSrc).toContain("${rows.length}")
  })

  test("MacroDominoMap v2 labels Broad USD (DTWEXBGS) and reads FRED:DTWEXBGS without DXY mislabeling", () => {
    const src = readFileSync(resolve(import.meta.dir, "MacroDominoMap.tsx"), "utf8")
    const dagSrc = readFileSync(resolve(import.meta.dir, "transmission/transmissionDagBuilder.ts"), "utf8")
    const svgSrc = readFileSync(resolve(import.meta.dir, "transmission/TransmissionDagSvg.tsx"), "utf8")
    expect(src).toContain("Broad USD (DTWEXBGS)")
    expect(src).toContain("FRED:DTWEXBGS")
    expect(dagSrc).toContain("FRED:DTWEXBGS")
    expect(svgSrc).toContain("BROAD USD (DTWEXBGS)")
    expect(src).not.toContain("Broad USD (DXY)")
    expect(svgSrc).not.toContain("BROAD USD (DXY)")
  })

  test("navigation.ts cleans stale 900+/14-asset subtitles and maps quant_formula alias", () => {
    expect(findNavItem("catalog").subtitleEn).not.toContain("900+")
    expect(findNavItem("catalog").subtitleId).not.toContain("900+")
    expect(findNavItem("quant_matrix").subtitleEn).not.toContain("14×14")
    expect(findNavItem("quant_matrix").subtitleId).not.toContain("14×14")
    expect(findNavItem("quant_seasonality").subtitleEn).not.toContain("14-asset")
    expect(findNavItem("quant_seasonality").subtitleId).not.toContain("14 aset")
    expect(LEGACY_PAGE_ALIASES.quant_formula).toBe("quant_formula_api")
    expect(parsePageFromSearch("?page=quant_formula")).toBe("quant_formula_api")
  })

  test("enforces <= 650 LOC, zero comments, and zero Recharts Fragments across all edited files", () => {
    const files = [
      resolve(import.meta.dir, "../App.tsx"),
      resolve(import.meta.dir, "../lib/navigation.ts"),
      resolve(import.meta.dir, "../hooks/useWatchStream.ts"),
      resolve(import.meta.dir, "TopCommandBar.tsx"),
      resolve(import.meta.dir, "CommandPalette.tsx"),
      resolve(import.meta.dir, "CustomLabDrawer.tsx"),
      resolve(import.meta.dir, "CustomLabCompareTab.tsx"),
      resolve(import.meta.dir, "HorizonAlignmentMatrix.tsx"),
      resolve(import.meta.dir, "MacroDominoMap.tsx"),
      resolve(import.meta.dir, "transmission/transmissionTypes.ts"),
      resolve(import.meta.dir, "transmission/transmissionAssetRows.ts"),
      resolve(import.meta.dir, "transmission/transmissionDagBuilder.ts"),
      resolve(import.meta.dir, "transmission/TransmissionSynthesisHeader.tsx"),
      resolve(import.meta.dir, "transmission/TransmissionDagSvg.tsx"),
      resolve(import.meta.dir, "transmission/TransmissionInspectorBar.tsx"),
      resolve(import.meta.dir, "transmission/TransmissionFullscreenModal.tsx"),
      resolve(import.meta.dir, "../workspaces/OverviewWorkspace.tsx"),
      resolve(import.meta.dir, "../workspaces/overview/OverviewBeginnerFlow.tsx"),
      resolve(import.meta.dir, "CrmBridgeModal.tsx"),
      resolve(import.meta.dir, "funnel/ProvenanceDrawer.tsx"),
      resolve(import.meta.dir, "funnel/GlossaryModal.tsx"),
      resolve(import.meta.dir, "../workspaces/overview/dailyActionSheetHelpers.ts"),
      resolve(import.meta.dir, "../workspaces/overview/DailyActionSheetCard.tsx"),
      resolve(import.meta.dir, "../workspaces/overview/OverviewInstStressStrip.tsx"),
      resolve(import.meta.dir, "../workspaces/ImpactWorkspace.tsx"),
      resolve(import.meta.dir, "../workspaces/impact/impactHelpers.ts"),
      resolve(import.meta.dir, "../workspaces/impact/FxRiskOverlayCard.tsx"),
      resolve(import.meta.dir, "../workspaces/impact/ImpactConditionalExpectancyStrip.tsx")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g

    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})
