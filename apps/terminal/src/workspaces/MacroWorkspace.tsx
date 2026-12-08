import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Database } from "@phosphor-icons/react"
import { isModifiedFromDefault, RESET_TO_DEFAULT } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import {
  watchApi,
  type FxG8InstitutionalBundle,
  type I095GlobalFxFlowsBundle,
  type I095MetalsEnergyBundle,
  type I095VolPlumbingBundle,
  type I096PlumbingEnergyChartsBundle
} from "@/lib/api"
import { formatMetricDelta, formatMetricValue } from "@/lib/format"
import { isFiniteNum as isNum, resolveLatestOfrRepoSpread } from "@/lib/i096Format"
import { buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { isDeltaFavorable } from "@/lib/seriesPolarity"
import { RichMetricChart, type OverlaySeriesOption, type RawFoundationCardItem } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { LiquidityCycleGauge } from "@/components/LiquidityCycleGauge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { MacroInflationGrowthChapter, MacroPolicyRatesChapter } from "./macro/MacroRatesInflationChapters"
import { MacroCreditGeoChapter, MacroLiquidityFiscalChapter } from "./macro/MacroLiquidityRiskChapters"
import { MacroDailyPulsePanel, type DailyLiquidityPulseData, type DailyPolicyPulseData } from "./macro/MacroDailyPulsePanel"
import { MacroCompassView } from "./macro/MacroCompassView"
import { MACRO_PAGE_SPECS } from "./macro/macroWorkspaceConfig"
import { computeYoYSeries } from "./macro/macroHelpers"
import {
  deriveCurveTables,
  deriveFedWatchData,
  deriveVolTermData,
  type LiquidityPayload,
  type MacroRegimePayload
} from "./macro/macroWorkspaceSelectors"

export interface MacroDeskBridgeSummary {
  readonly targetPage: PageId
  readonly badge: string
  readonly summaryId: string
  readonly summaryEn: string
}

export function resolveMacroDeskBridge(
  page: PageId,
  deepBundles: Record<string, unknown> | null | undefined,
  isId: boolean
): MacroDeskBridgeSummary | null {
  const globalFx = (deepBundles?.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
  const fxG8 = (deepBundles?.fx_g8_institutional ?? null) as FxG8InstitutionalBundle | null
  const volPlumb = (deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
  const plumbCharts = (deepBundles?.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null
  const metals = (deepBundles?.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
  const dvpSofr = resolveLatestOfrRepoSpread(plumbCharts?.ofr_repo_history ?? [], "dvp_rate", "sofr_rate").spreadBp
  const fsiTotal = volPlumb?.ofr_fsi?.total ?? null

  if (page === "macro_rates" || page === "liq_global") {
    const xccyPairs = globalFx?.fx_xccy_term_structure?.pairs ?? []
    const eur3m = xccyPairs.find((p) => p.pair === "EURUSD")?.front_3m_bp ?? null
    const jpy3m = xccyPairs.find((p) => p.pair === "USDJPY")?.front_3m_bp ?? null
    const diffPct = fxG8?.policy_diffusion?.net_diffusion_pct ?? null
    const metrics = [
      isNum(diffPct) ? `G8 Diffusion ${diffPct > 0 ? "+" : ""}${diffPct.toFixed(0)}%` : null,
      isNum(eur3m) ? `EURUSD 3M XCCY ${eur3m > 0 ? "+" : ""}${eur3m.toFixed(1)}bp` : null,
      isNum(jpy3m) ? `USDJPY 3M XCCY ${jpy3m > 0 ? "+" : ""}${jpy3m.toFixed(1)}bp` : null
    ].filter(Boolean).join(" · ")
    return {
      targetPage: "desk_global_fx",
      badge: "G8 FX DESK",
      summaryId: metrics
        ? `Mikrostruktur 7-Pair XCCY, kurva G8 & arus sovereign: ${metrics}.`
        : "Mikrostruktur 7-Pair XCCY, kurva bank sentral G8, intervensi SNB/MoF & arus sovereign tersedia di Meja FX Global.",
      summaryEn: metrics
        ? `7-Pair XCCY microstructure, G8 curves & sovereign flows: ${metrics}.`
        : "7-Pair XCCY microstructure, G8 central bank curves, SNB/MoF intervention & sovereign flows live on the Global FX Desk."
    }
  }

  if (page === "macro_inflation") {
    const nowcast = volPlumb?.cleveland_nowcast ?? null
    const gcReg = metals?.comex_stocks?.find((c) => c.metal.toUpperCase() === "GOLD")?.registered_pct ?? null
    const metrics = [
      isNum(nowcast?.cpi_mom) ? `Cleveland CPI MoM ${nowcast.cpi_mom.toFixed(2)}%` : null,
      isNum(nowcast?.core_pce_mom) ? `Core PCE MoM ${nowcast.core_pce_mom.toFixed(2)}%` : null,
      isNum(gcReg) ? `COMEX Gold Reg ${gcReg.toFixed(1)}%` : null
    ].filter(Boolean).join(" · ")
    return {
      targetPage: "desk_commodities",
      badge: isId ? "DESK KOMODITAS" : "COMMODITIES DESK",
      summaryId: metrics
        ? `Nowcast inflasi & pasokan komoditas fisik: ${metrics}.`
        : "Stok fisik COMEX, kurva CME Basis-Momentum, dan inventaris musiman EIA tersedia di Meja Komoditas Fisik.",
      summaryEn: metrics
        ? `Inflation nowcast & physical commodity supply: ${metrics}.`
        : "COMEX vault stocks, CME Basis-Momentum curves, and EIA seasonal inventories live on the Physical Commodities Desk."
    }
  }

  if (page === "liq_plumbing" || page === "liq_fiscal" || page === "risk_credit" || page === "risk_vol") {
    const vvix = volPlumb?.cboe_vol?.find((c) => c.symbol.toUpperCase() === "VVIX")?.value ?? null
    const cor1m = volPlumb?.cboe_vol?.find((c) => c.symbol.toUpperCase() === "COR1M")?.value ?? null
    const metrics = [
      isNum(dvpSofr) ? `DVP-SOFR ${dvpSofr > 0 ? "+" : ""}${dvpSofr.toFixed(1)}bp` : null,
      isNum(fsiTotal) ? `OFR FSI ${fsiTotal > 0 ? "+" : ""}${fsiTotal.toFixed(2)}` : null,
      page === "risk_vol" && isNum(vvix) ? `VVIX ${vvix.toFixed(1)}` : null,
      page === "risk_vol" && isNum(cor1m) ? `COR1M ${cor1m.toFixed(1)}` : null
    ].filter(Boolean).join(" · ")
    return {
      targetPage: "desk_plumbing",
      badge: "TREASURY PLUMBING DESK",
      summaryId: metrics
        ? `OFR Repo Plumbing, Primary Dealer FR 2004 & struktur vol: ${metrics}.`
        : "Detail penuh OFR Repo trio, Primary Dealer FR 2004, VVIX/COR1M & UST Basis-Trade tersedia di Meja Treasury Plumbing.",
      summaryEn: metrics
        ? `OFR Repo Plumbing, Primary Dealer FR 2004 & vol surface: ${metrics}.`
        : "Full OFR Repo trio, Primary Dealer FR 2004, VVIX/COR1M & UST Basis-Trade telemetry live on the Treasury Plumbing Desk."
    }
  }

  if (page === "macro_growth") {
    return {
      targetPage: "desk_global_fx",
      badge: isId ? "DESK FX & SIKLUS GLOBAL" : "GLOBAL FX & MACRO DESK",
      summaryId: "Perbandingan siklus ekonomi G8, kejutan makro lintas negara, dan divergensi bank sentral tersedia di Meja FX Global.",
      summaryEn: "Full G8 business-cycle divergence, global economic surprises, and central bank policy spreads live on the Global FX Desk."
    }
  }

  return null
}

function computeCalendarDelta(pts: readonly (readonly [string, number])[], daysBack: number): number | null {
  const clean = pts.filter((p) => Number.isFinite(p[1])).map(([ts, v]) => [ts.slice(0, 10), v] as const).sort((a, b) => a[0].localeCompare(b[0]))
  if (clean.length < 2) return null
  const last = clean[clean.length - 1]
  const lastMs = Date.parse(last[0])
  if (Number.isNaN(lastMs)) return null
  const targetMs = lastMs - daysBack * 86_400_000
  let bestVal: number | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (let i = clean.length - 2; i >= 0; i -= 1) {
    const ms = Date.parse(clean[i][0])
    if (Number.isNaN(ms)) continue
    const diff = Math.abs(ms - targetMs)
    if (diff < bestDiff) {
      bestDiff = diff
      bestVal = clean[i][1]
    }
    if (ms < targetMs - 30 * 86_400_000) break
  }
  return bestVal !== null && Number.isFinite(bestVal) ? last[1] - bestVal : null
}

function computeAdaptiveDelta(pts: readonly (readonly [string, number])[]): { readonly label: string; readonly diff: number } | null {
  if (pts.length < 2) return null
  const sample = pts.slice(-Math.min(pts.length, 12))
  const gaps: number[] = []
  for (let i = 1; i < sample.length; i += 1) {
    const a = Date.parse(sample[i - 1][0].slice(0, 10))
    const b = Date.parse(sample[i][0].slice(0, 10))
    if (!Number.isNaN(a) && !Number.isNaN(b) && b > a) gaps.push((b - a) / 86_400_000)
  }
  gaps.sort((x, y) => x - y)
  const medGap = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 1
  const lookback = medGap >= 70 ? Math.min(4, pts.length - 1) : medGap >= 22 ? Math.min(12, pts.length - 1) : Math.min(20, pts.length - 1)
  const unit = medGap >= 70 ? "Q" : medGap >= 22 ? "M" : medGap >= 5 ? "W" : "D"
  return { label: `${lookback}${unit}`, diff: pts[pts.length - 1][1] - pts[Math.max(0, pts.length - 1 - lookback)][1] }
}

interface AuctionHeroItem {
  readonly term: string
  readonly issueDate: string | null
  readonly bidToCover: number | null
  readonly highYield: number | null
  readonly percentile: number | null
  readonly state: string | null
  readonly indirectPct: number | null
  readonly dealerPct: number | null
}

export function extractTenThirtyYearAuctions(deepBundles: Record<string, unknown> | null | undefined): readonly AuctionHeroItem[] {
  const rawAuctions = Array.isArray(deepBundles?.auctions)
    ? (deepBundles.auctions as readonly { readonly term?: string; readonly auction_date?: string | null; readonly issue_date?: string | null; readonly bid_to_cover?: number | null; readonly high_yield?: number | null; readonly percentile?: number | null; readonly state?: string | null }[])
    : []
  const allotments = ((deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null)?.auction_allotments ?? []
  const targets = [
    { match: /10[-\s]?year|10y/i, label: "10-Year Treasury", tenorCode: "10Y" },
    { match: /30[-\s]?year|30y/i, label: "30-Year Treasury", tenorCode: "30Y" }
  ] as const

  return targets
    .map((t) => {
      const found = rawAuctions.find((a) => t.match.test(a.term ?? ""))
      const allot = allotments.find((a) => t.match.test(a.tenor) || a.tenor.toUpperCase().includes(t.tenorCode))
      if (!found && !allot) return null
      return {
        term: found?.term ?? t.label,
        issueDate: (found?.auction_date ?? found?.issue_date ?? allot?.ts ?? null)?.slice(0, 10) ?? null,
        bidToCover: isNum(found?.bid_to_cover) ? found.bid_to_cover : null,
        highYield: isNum(found?.high_yield) ? found.high_yield : null,
        percentile: isNum(found?.percentile) ? found.percentile : null,
        state: found?.state ?? null,
        indirectPct: isNum(allot?.indirect_pct) ? allot.indirect_pct : null,
        dealerPct: isNum(allot?.dealer_pct) ? allot.dealer_pct : null
      }
    })
    .filter((item): item is AuctionHeroItem => item !== null)
}

export function MacroWorkspace() {
  const { page, setPage, locale, calcParams, openGlossary, openPillarProvenance, openCatalogSeries } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const navItem = findNavItem(page)
  const heroSpec = MACRO_PAGE_SPECS[page] ?? null

  const macroQuery = useQuery({ queryKey: ["watch", "macro"], queryFn: watchApi.macro })
  const heroBatchIds = useMemo(() => (heroSpec ? [heroSpec.primaryId, ...heroSpec.overlays.map((o) => o.id)] : []), [heroSpec])
  const heroBatchQuery = useQuery({
    queryKey: ["watch", "series-batch", "macro", page],
    queryFn: () => watchApi.seriesBatch(heroBatchIds, "MAX"),
    enabled: heroBatchIds.length > 0
  })

  const bundles = macroQuery.data?.seriesBundles
  const deepBundles = macroQuery.data?.deepBundles ?? null
  const asOfUtc = macroQuery.data?.asOfUtc
  const dailyPulseTyped = (deepBundles ?? null) as { readonly daily_policy_pulse?: DailyPolicyPulseData | null; readonly daily_liquidity_pulse?: DailyLiquidityPulseData | null } | null
  const dailyPolicyPulse = dailyPulseTyped?.daily_policy_pulse ?? null
  const dailyLiquidityPulse = dailyPulseTyped?.daily_liquidity_pulse ?? null

  const { data: computeData, isComputing, isError: isComputeError, refetch: refetchCompute } = useWatchCompute({
    disabled: page !== "macro_compass"
  })
  const liveMacro = computeData?.macro ?? null
  const regime = (macroQuery.data?.regime ?? null) as MacroRegimePayload | null
  const disclosures = regime?.disclosures ?? null
  const liquidityData = (macroQuery.data?.liquidity ?? null) as LiquidityPayload | null

  const { nominalCurve, realAndSpreads } = useMemo(() => deriveCurveTables(macroQuery.data?.curve, bundles, isId), [macroQuery.data?.curve, bundles, isId])
  const { fedwatchMeetings, ecbMeetings, ecbAsOfDate, fedwatchHistory } = useMemo(() => deriveFedWatchData(macroQuery.data?.fedwatch), [macroQuery.data?.fedwatch])
  const { volCurve, volRatio, vixVix3mRatio } = useMemo(() => deriveVolTermData(macroQuery.data?.volterm, bundles), [macroQuery.data?.volterm, bundles])

  const rawHeroPoints = useMemo(() => {
    if (!heroSpec) return []
    const fromBatch = heroBatchQuery.data?.series[heroSpec.primaryId]?.points ?? []
    return fromBatch.length >= 2 ? fromBatch : (bundles?.[heroSpec.primaryId]?.points ?? [])
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const netLiquidityHeroPoints = useMemo<readonly (readonly [string, number])[]>(() => {
    if (page !== "liq_global") return []
    const validHistory = (liquidityData?.history ?? []).filter((h) => typeof h.net_liquidity_b === "number" && Number.isFinite(h.net_liquidity_b))
    if (validHistory.length >= 2) return validHistory.map((h) => [h.ts.slice(0, 10), Number(h.net_liquidity_b.toFixed(2))] as const)
    return rawHeroPoints.map(([ts, v]) => [ts, Number((v >= 1e5 ? v / 1000 : v).toFixed(2))] as const)
  }, [page, liquidityData?.history, rawHeroPoints])

  const fiscal10yPoints = useMemo<readonly (readonly [string, number])[]>(() => {
    if (page !== "liq_fiscal") return []
    const fromBatch = heroBatchQuery.data?.series["FRED:DGS10"]?.points ?? []
    return fromBatch.length >= 2 ? fromBatch : (bundles?.["FRED:DGS10"]?.points ?? [])
  }, [page, heroBatchQuery.data?.series, bundles])

  const heroChartConfig = useMemo(() => {
    if (!heroSpec) return null
    if (page === "liq_global") {
      return {
        seriesId: "NET_LIQUIDITY",
        title: isId ? "Likuiditas Bersih The Fed (WALCL − TGA − RRP · $B)" : "Fed Net Liquidity (WALCL − TGA − RRP · $B)",
        unit: "$B",
        points: netLiquidityHeroPoints,
        referenceZero: false
      }
    }
    if (page === "liq_fiscal" && fiscal10yPoints.length >= 2) {
      return {
        seriesId: "FRED:DGS10",
        title: isId ? "Lelang 10Y/30Y Treasury & Yield Benchmark 10Y (%)" : "10Y/30Y Treasury Auctions & 10Y Benchmark Yield (%)",
        unit: "%",
        points: fiscal10yPoints,
        referenceZero: false
      }
    }
    return {
      seriesId: heroSpec.primaryId,
      title: isId ? heroSpec.titleId : heroSpec.titleEn,
      unit: heroSpec.unit,
      points: rawHeroPoints,
      referenceZero: heroSpec.referenceZero
    }
  }, [heroSpec, page, isId, netLiquidityHeroPoints, fiscal10yPoints, rawHeroPoints])

  const heroOverlays = useMemo<OverlaySeriesOption[]>(() => {
    if (!heroSpec) return []
    const out: OverlaySeriesOption[] = []
    if (page === "liq_global" && rawHeroPoints.length >= 2) {
      out.push({
        id: "FRED:WALCL",
        label: "Fed WALCL ($B)",
        unit: "$B",
        points: rawHeroPoints.map(([ts, v]) => [ts, Number((v >= 1e5 ? v / 1000 : v).toFixed(2))] as const)
      })
    }
    for (const o of heroSpec.overlays) {
      if (page === "liq_fiscal" && o.id === "FRED:DGS10" && fiscal10yPoints.length >= 2) continue
      const rawPts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
      const pts = o.id === "FRED:PCEPILFE" ? computeYoYSeries(rawPts) : rawPts
      if (pts.length >= 2) out.push({ id: o.id, label: o.label, unit: o.unit, points: pts })
    }
    return out
  }, [heroSpec, page, rawHeroPoints, fiscal10yPoints.length, heroBatchQuery.data?.series, bundles])

  const heroFoundationCards = useMemo<RawFoundationCardItem[]>(() => {
    if (!heroSpec) return []
    return heroSpec.overlays
      .map((o) => {
        const rawPts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
        const isPceYoy = o.id === "FRED:PCEPILFE"
        const pts = isPceYoy ? computeYoYSeries(rawPts) : rawPts
        if (pts.length === 0) return null
        const latest = pts[pts.length - 1]
        const deltaInfo = computeAdaptiveDelta(pts)
        const displayUnit = isPceYoy ? "%" : o.unit
        const deltaUnit = isPceYoy ? "pp" : o.unit
        return {
          id: o.id,
          seriesId: o.id,
          overlayId: o.id,
          label: isPceYoy ? "Core PCE YoY" : o.label.split("(")[0].trim(),
          valueText: formatMetricValue(latest[1], { unit: displayUnit, seriesId: o.id }),
          deltaText: deltaInfo ? `${deltaInfo.label} ${formatMetricDelta(deltaInfo.diff, { unit: deltaUnit, seriesId: o.id })}` : null,
          deltaPositive: deltaInfo && deltaInfo.diff !== 0 ? isDeltaFavorable(o.id, deltaInfo.diff) : null,
          ts: latest[0]
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const fiscalHeroAuctions = useMemo(() => (page === "liq_fiscal" ? extractTenThirtyYearAuctions(deepBundles) : []), [page, deepBundles])
  const deskBridge = useMemo(() => resolveMacroDeskBridge(page, deepBundles, isId), [page, deepBundles, isId])

  const heroVerdictInput = useMemo(() => {
    if (!heroSpec) return null
    if (page === "liq_fiscal") {
      const auctions = Array.isArray(deepBundles?.auctions)
        ? (deepBundles.auctions as { readonly term?: string; readonly auction_date?: string | null; readonly issue_date?: string | null; readonly bid_to_cover?: number | null; readonly percentile?: number | null; readonly state?: string | null }[])
        : []
      const hasValidBtc = (a: { readonly bid_to_cover?: number | null }) => typeof a.bid_to_cover === "number" && Number.isFinite(a.bid_to_cover)
      const valid =
        (["10-Year", "30-Year", "5-Year"] as const)
          .map((t) => auctions.find((a) => a.term === t && hasValidBtc(a)))
          .find((a): a is NonNullable<typeof a> => Boolean(a)) ??
        auctions.find((a) => !/(week|bill)/i.test(a.term ?? "") && hasValidBtc(a)) ??
        auctions.find(hasValidBtc)
      if (!valid || typeof valid.bid_to_cover !== "number") return null
      return {
        metricId: "TREASURY_AUCTION",
        label: isId ? `Lelang US Treasury (${valid.term ?? "10-Year"})` : `US Treasury Auction (${valid.term ?? "10-Year"})`,
        lang: locale,
        value: valid.bid_to_cover,
        unit: "x",
        asOf: (valid.auction_date ?? valid.issue_date ?? asOfUtc)?.slice(0, 10) ?? null,
        freq: "M" as const,
        delta: null,
        deltaWindowLabel: "1M",
        percentile: isNum(valid.percentile) ? valid.percentile : null,
        state: valid.state ?? undefined,
        extra: { tenor: valid.term ?? "10-Year" }
      }
    }
    if (page === "risk_vol") {
      if (isNum(volRatio.ratio)) {
        return {
          metricId: "VIX_TERM",
          label: isId ? "Struktur Term VIX9D / VIX" : "VIX9D / VIX Term Structure",
          lang: locale,
          value: volRatio.ratio,
          unit: "x",
          asOf: rawHeroPoints[rawHeroPoints.length - 1]?.[0] ?? asOfUtc?.slice(0, 10) ?? null,
          freq: "D" as const,
          delta: null,
          deltaWindowLabel: "1D",
          state: volRatio.state ?? undefined
        }
      }
      return buildSeriesVerdictInput({ metricId: "VIX_LEVEL", label: isId ? heroSpec.titleId : heroSpec.titleEn, unit: "", freq: "D", points: rawHeroPoints, lang: locale, params: RESET_TO_DEFAULT })
    }
    if (page === "liq_global") {
      const hasNetLiq = (liquidityData?.history ?? []).filter((h) => isNum(h.net_liquidity_b)).length >= 2
      return buildSeriesVerdictInput({
        metricId: hasNetLiq ? "NET_LIQUIDITY" : "FRED:WALCL",
        label: hasNetLiq ? (isId ? "Net Liquidity AS ($B)" : "US Net Liquidity ($B)") : isId ? "Neraca The Fed (WALCL, $B)" : "Fed Balance Sheet (WALCL, $B)",
        unit: "$B",
        freq: "W",
        points: netLiquidityHeroPoints,
        lang: locale,
        params: RESET_TO_DEFAULT
      })
    }
    const baseVerdict = buildSeriesVerdictInput({
      metricId: heroSpec.verdictId,
      label: isId ? heroSpec.titleId : heroSpec.titleEn,
      unit: heroSpec.unit,
      freq: heroSpec.freq,
      points: rawHeroPoints,
      lang: locale,
      params: RESET_TO_DEFAULT
    })
    if (heroSpec.freq === "D") {
      const alignedDelta20d = computeCalendarDelta(rawHeroPoints, 28)
      if (alignedDelta20d !== null) return { ...baseVerdict, delta: alignedDelta20d }
    }
    return baseVerdict
  }, [heroSpec, page, deepBundles, isId, locale, asOfUtc, volRatio, rawHeroPoints, liquidityData, netLiquidityHeroPoints])

  if (macroQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-80" />
      </div>
    )
  }

  if (macroQuery.isError) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[var(--semantic-loss)]">
            {isId ? "Gagal memuat data ekonomi makro" : "Failed to load macro economy data"}
          </div>
          <div className="text-[var(--ink-secondary)]">
            {isId ? "Periksa koneksi API terminal lalu coba muat ulang." : "Check terminal API connectivity and retry."}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void macroQuery.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </Card>
    )
  }

  if (page === "macro_compass") {
    return (
      <MacroCompassView
        locale={locale}
        isId={isId}
        modified={modified}
        calcParams={calcParams}
        regime={regime}
        liveMacro={liveMacro}
        isComputing={isComputing}
        isComputeError={isComputeError}
        onRetryCompute={() => void refetchCompute()}
        dailyPolicyPulse={dailyPolicyPulse}
        dailyLiquidityPulse={dailyLiquidityPulse}
        openGlossary={openGlossary}
        openPillarProvenance={openPillarProvenance}
      />
    )
  }

  return (
    <div className="space-y-4">
      {page === "liq_fiscal" && fiscalHeroAuctions.length > 0 && (
        <Card className="space-y-2.5 border-[var(--accent-phi)]/35 bg-card p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                {isId ? "Fokus Utama · Lelang US Treasury 10Y / 30Y" : "Hero Focus · 10Y / 30Y US Treasury Auctions"}
              </span>
              <Badge variant="phi">10Y / 30Y</Badge>
            </div>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Bid-to-Cover & Persentil 50T" : "Bid-to-Cover & 50Y Percentile"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {fiscalHeroAuctions.map((auc) => (
              <div key={auc.term} className="flex items-center justify-between gap-3 rounded-[5px] border border-border bg-secondary/40 px-3 py-2.5 text-xs">
                <div className="space-y-0.5">
                  <div className="font-mono-num text-[11px] font-semibold text-foreground">{auc.term}</div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {auc.issueDate ?? "—"}
                    {isNum(auc.highYield) ? ` · High Yield ${auc.highYield.toFixed(3)}%` : ""}
                    {isNum(auc.indirectPct) ? ` · Indirect ${auc.indirectPct.toFixed(1)}%` : ""}
                    {isNum(auc.dealerPct) ? ` · Dealer ${auc.dealerPct.toFixed(1)}%` : ""}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-base font-semibold text-foreground">
                    {isNum(auc.bidToCover) ? `${auc.bidToCover.toFixed(2)}x` : "—"}
                  </div>
                  {isNum(auc.percentile) && (
                    <Badge variant={auc.percentile < 25 ? "loss" : auc.percentile >= 75 ? "profit" : "outline"} className="text-[9px]">
                      P{Math.round(auc.percentile)}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {heroChartConfig && (
        <RichMetricChart
          key={`${page}-${heroChartConfig.seriesId}`}
          title={heroChartConfig.title}
          subtitle={isId ? navItem.subtitleId : navItem.subtitleEn}
          seriesId={heroChartConfig.seriesId}
          unit={heroChartConfig.unit}
          points={heroChartConfig.points}
          defaultRange="1Y"
          overlayOptions={heroOverlays}
          foundationCards={heroFoundationCards}
          referenceZero={heroChartConfig.referenceZero}
          wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
          height={290}
        />
      )}

      {heroVerdictInput && (
        <LiveVerdictBanner
          input={heroVerdictInput}
          label={isId ? `Kesimpulan Live · ${navItem.labelId}` : `Live Verdict · ${navItem.labelEn}`}
        />
      )}

      {page === "liq_global" && <LiquidityCycleGauge />}
      {page === "liq_plumbing" && (
        <MacroDailyPulsePanel policy={dailyPolicyPulse} liquidity={dailyLiquidityPulse} isId={isId} openGlossary={openGlossary} />
      )}

      {(page === "macro_rates" || page === "macro_curve") && (
        <MacroPolicyRatesChapter
          isId={isId}
          asOfUtc={asOfUtc}
          nominalCurve={nominalCurve}
          realAndSpreads={realAndSpreads}
          fedwatchMeetings={fedwatchMeetings}
          ecbMeetings={ecbMeetings}
          ecbAsOfDate={ecbAsOfDate}
          fedwatchHistory={fedwatchHistory}
          bundles={bundles}
          deepBundles={deepBundles}
          focus={page === "macro_rates" ? "rates" : "curve"}
        />
      )}

      {(page === "macro_inflation" || page === "macro_growth") && (
        <MacroInflationGrowthChapter
          isId={isId}
          asOfUtc={asOfUtc}
          bundles={bundles}
          deepBundles={deepBundles}
          focus={page === "macro_inflation" ? "inflation" : "growth"}
        />
      )}

      {(page === "liq_global" || page === "liq_plumbing" || page === "liq_fiscal") && (
        <MacroLiquidityFiscalChapter
          isId={isId}
          asOfUtc={asOfUtc}
          liquiditySeries={liquidityData?.series ?? []}
          liquidityHistory={liquidityData?.history ?? []}
          bundles={bundles}
          deepBundles={deepBundles}
          somaRaw={macroQuery.data?.raw?.soma ?? []}
          fiscalRaw={macroQuery.data?.raw?.fiscal ?? []}
          disclosures={disclosures}
          focus={page === "liq_global" ? "global" : page === "liq_plumbing" ? "plumbing" : "fiscal"}
        />
      )}

      {(page === "risk_credit" || page === "risk_vol") && (
        <MacroCreditGeoChapter
          isId={isId}
          asOfUtc={asOfUtc}
          volCurve={volCurve}
          volRatio={volRatio}
          vixVix3mRatio={vixVix3mRatio}
          dollarHistory={regime?.dollar_smile?.history ?? []}
          dollarLatest={regime?.dollar_smile?.latest ?? null}
          bundles={bundles}
          deepBundles={deepBundles}
          disclosures={disclosures}
          focus={page === "risk_credit" ? "credit" : "vol"}
        />
      )}

      {deskBridge && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge variant="phi" className="shrink-0 text-[9px]">{deskBridge.badge}</Badge>
            <span className="text-[var(--ink-secondary)]">{isId ? deskBridge.summaryId : deskBridge.summaryEn}</span>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => setPage(deskBridge.targetPage)}
            className="font-mono-num shrink-0 gap-1 border-[var(--accent-phi)]/55 text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/40"
          >
            <span>{isId ? "Buka Desk Penuh →" : "Open Full Desk →"}</span>
          </Button>
        </Card>
      )}

      <CollapsibleDeepDive
        title={isId ? `Jelajahi Seri Terkait & Metodologi (${navItem.labelId})` : `Related Series & Methodology (${navItem.labelEn})`}
        wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
        isId={isId}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {heroSpec &&
              [heroSpec.primaryId, ...heroSpec.overlays.map((o) => o.id)].map((sid) => (
                <Button key={sid} variant="outline" size="xs" onClick={() => openCatalogSeries(sid)} className="font-mono-num gap-1">
                  <Database size={11} />
                  <span>{sid}</span>
                </Button>
              ))}
          </div>
          <button
            type="button"
            onClick={() => setPage("catalog")}
            className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--accent-phi)] hover:underline"
          >
            <span>{isId ? "Buka Katalog Data Lengkap" : "Open Full Data Catalog"}</span>
            <ArrowRight size={11} />
          </button>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
