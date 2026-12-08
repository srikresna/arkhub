import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { ReactElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { TerminalProvider } from "@/context/TerminalContext"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { QuantNewsCatalystImpactBundle } from "@/lib/api"
import { buildBreakingCatalystReceipt } from "@/lib/auditReceiptsI108"
import { BreakingCatalystImpactCard } from "./BreakingCatalystImpactCard"

function renderWithProviders(node: ReactElement): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <TerminalProvider>
        <TooltipProvider>{node}</TooltipProvider>
      </TerminalProvider>
    </QueryClientProvider>
  )
}

const SAMPLE_CATALYST_BUNDLE: QuantNewsCatalystImpactBundle = {
  built_at_utc: "2026-12-08T03:00:00Z",
  asOf: "2026-12-08",
  displayOnly: true,
  velocityThreshold: 1.8,
  episodeWindowDays: 5,
  archetypes: ["BOJ_INTERVENTION", "FED_HAWKISH"],
  activeCatalysts: [
    {
      archetype: "BOJ_INTERVENTION",
      label: "BoJ / MoF Yen Intervention",
      severity: "HIGH",
      affectedAssets: ["USDJPY", "DXY", "XAUUSD"],
      headline: "Japan top FX diplomat warns against one-sided yen volatility and hints at intervention",
      source: "Reuters",
      publishedAtUtc: "2026-12-08T01:30:00Z",
      velocityRatio: 3.4,
      matchCount24h: 4,
      cbTriggered: true,
      cbToneScore: 22.0,
      cbStance: "HAWKISH",
      episodeCount: 3,
      lowSample: true,
      empiricalSummary: {
        USDJPY: { n: 3, lowSample: true, medianD0Pct: -1.15, medianD5Pct: -1.85, hitRateD0Pct: 33.3 },
        DXY: { n: 3, lowSample: true, medianD0Pct: -0.32, medianD5Pct: -0.45, hitRateD0Pct: 33.3 }
      },
      displayOnly: true
    }
  ],
  empiricalImpactTable: {
    BOJ_INTERVENTION: {
      archetype: "BOJ_INTERVENTION",
      label: "BoJ / MoF Yen Intervention",
      episodeCount: 3,
      lowSample: true,
      recentEpisodeDates: ["2024-04-29", "2024-07-11", "2026-12-08"],
      affectedAssets: ["USDJPY", "DXY", "XAUUSD"],
      assets: {
        USDJPY: {
          n: 3,
          lowSample: true,
          medianD0Pct: -1.15,
          iqrD0Pct: null,
          hitRateD0Pct: 33.3,
          medianD1Pct: -1.4,
          iqrD1Pct: null,
          hitRateD1Pct: 33.3,
          medianD5Pct: -1.85,
          iqrD5Pct: null,
          hitRateD5Pct: 33.3
        },
        DXY: {
          n: 3,
          lowSample: true,
          medianD0Pct: -0.32,
          iqrD0Pct: null,
          hitRateD0Pct: 33.3,
          medianD1Pct: -0.4,
          iqrD1Pct: null,
          hitRateD1Pct: 33.3,
          medianD5Pct: -0.45,
          iqrD5Pct: null,
          hitRateD5Pct: 33.3
        },
        XAUUSD: {
          n: 6,
          lowSample: false,
          medianD0Pct: 0.42,
          iqrD0Pct: 0.55,
          hitRateD0Pct: 66.7,
          medianD1Pct: 0.65,
          iqrD1Pct: 0.8,
          hitRateD1Pct: 66.7,
          medianD5Pct: 1.12,
          iqrD5Pct: 1.25,
          hitRateD5Pct: 83.3
        }
      }
    }
  }
}

describe("BreakingCatalystImpactCard & IntelWorkspace scenario jump", () => {
  test("renders active breaking catalyst with empirical D0/D+1/D+5 reaction, probabilistic boundary & LOW_SAMPLE disclosure", () => {
    const html = renderWithProviders(
      <BreakingCatalystImpactCard bundle={SAMPLE_CATALYST_BUNDLE} isPendingOverride={false} />
    )
    expect(html).toContain("Konteks Probabilistik · Bukan Ramalan Titik")
    expect(html).toContain("Intervensi BoJ / MoF Yen")
    expect(html).toContain("BOJ_INTERVENTION")
    expect(html).toContain("USDJPY")
    expect(html).toContain("-1.15%")
    expect(html).toContain("-1.85%")
    expect(html).toContain("IQR 0.55%")
    expect(html).toContain("LOW_SAMPLE")
    expect(html).toContain("Audit / Math")
  })

  test("renders graceful empty state when catalyst bundle is null", () => {
    const html = renderWithProviders(
      <BreakingCatalystImpactCard bundle={null} isPendingOverride={false} />
    )
    expect(html).toContain("Konteks Probabilistik · Bukan Ramalan Titik")
    expect(html).toContain("belum tersedia")
  })

  test("builds Glass-Box Audit Math receipt for empirical breaking catalysts", () => {
    const receipt = buildBreakingCatalystReceipt({
      bundle: SAMPLE_CATALYST_BUNDLE,
      selectedArchetype: "BOJ_INTERVENTION",
      asOf: "2026-12-08"
    })
    expect(receipt.id).toBe("breaking-catalyst-boj_intervention")
    expect(receipt.headlineValue).toContain("1 Active Catalysts")
    expect(receipt.steps.length).toBe(3)
    expect(receipt.steps[0]?.label).toContain("USDJPY")
  })

  test("IntelWorkspace mounts BreakingCatalystImpactCard in events_news and quick-jump Simulate Scenario CTA in events_calendar", () => {
    const src = readFileSync(resolve(import.meta.dir, "../IntelWorkspace.tsx"), "utf8")
    expect(src).toContain("<BreakingCatalystImpactCard")
    expect(src).toContain("Simulasi Skenario")
    expect(src).toContain("Simulate Scenario")
    expect(src).toContain('setPage("quant_events_audit")')
  })
})
