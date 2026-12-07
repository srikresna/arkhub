import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Database } from "@phosphor-icons/react"
import { isModifiedFromDefault, RESET_TO_DEFAULT } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi } from "@/lib/api"
import { formatMetricDelta, formatMetricValue } from "@/lib/format"
import { buildWikiUrl, findNavItem } from "@/lib/navigation"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { isDeltaFavorable } from "@/lib/seriesPolarity"
import {
  RichMetricChart,
  type OverlaySeriesOption,
  type RawFoundationCardItem
} from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { LiquidityCycleGauge } from "@/components/LiquidityCycleGauge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  MacroInflationGrowthChapter,
  MacroPolicyRatesChapter
} from "./macro/MacroRatesInflationChapters"
import {
  MacroCreditGeoChapter,
  MacroLiquidityFiscalChapter
} from "./macro/MacroLiquidityRiskChapters"
import {
  MacroDailyPulsePanel,
  type DailyLiquidityPulseData,
  type DailyPolicyPulseData
} from "./macro/MacroDailyPulsePanel"
import { MacroCompassView } from "./macro/MacroCompassView"
import { MacroI095PlumbingVolCard } from "./macro/MacroI095PlumbingVolCard"
import { MacroI095GlobalFxCard } from "./macro/MacroI095GlobalFxCard"
import { MacroI096GlobalCurvesCharts } from "./macro/MacroI096GlobalCurvesCharts"
import { MacroI096PlumbingCharts } from "./macro/MacroI096PlumbingCharts"
import { MACRO_PAGE_SPECS } from "./macro/macroWorkspaceConfig"
import { computeYoYSeries } from "./macro/macroHelpers"
import {
  deriveCurveTables,
  deriveFedWatchData,
  deriveVolTermData,
  type LiquidityPayload,
  type MacroRegimePayload
} from "./macro/macroWorkspaceSelectors"

function computeCalendarDelta(
  pts: readonly (readonly [string, number])[],
  daysBack: number
): number | null {
  const clean = pts
    .filter((p) => Number.isFinite(p[1]))
    .map(([ts, v]) => [ts.slice(0, 10), v] as const)
    .sort((a, b) => a[0].localeCompare(b[0]))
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

function computeAdaptiveDelta(
  pts: readonly (readonly [string, number])[]
): { readonly label: string; readonly diff: number } | null {
  if (pts.length < 2) return null
  const sample = pts.slice(-Math.min(pts.length, 12))
  const gaps: number[] = []
  for (let i = 1; i < sample.length; i += 1) {
    const a = Date.parse(sample[i - 1][0].slice(0, 10))
    const b = Date.parse(sample[i][0].slice(0, 10))
    if (!Number.isNaN(a) && !Number.isNaN(b) && b > a) {
      gaps.push((b - a) / 86_400_000)
    }
  }
  gaps.sort((x, y) => x - y)
  const medGap = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 1
  const lookback =
    medGap >= 70
      ? Math.min(4, pts.length - 1)
      : medGap >= 22
        ? Math.min(12, pts.length - 1)
        : Math.min(20, pts.length - 1)
  const unit = medGap >= 70 ? "Q" : medGap >= 22 ? "M" : medGap >= 5 ? "W" : "D"
  const latest = pts[pts.length - 1]
  const prev = pts[Math.max(0, pts.length - 1 - lookback)]
  return {
    label: `${lookback}${unit}`,
    diff: latest[1] - prev[1]
  }
}

export function MacroWorkspace() {
  const {
    page,
    locale,
    calcParams,
    openGlossary,
    openPillarProvenance,
    openCatalogSeries
  } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const navItem = findNavItem(page)
  const heroSpec = MACRO_PAGE_SPECS[page] ?? null

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const heroBatchIds = useMemo(() => {
    if (!heroSpec) return []
    return [heroSpec.primaryId, ...heroSpec.overlays.map((o) => o.id)]
  }, [heroSpec])

  const heroBatchQuery = useQuery({
    queryKey: ["watch", "series-batch", "macro", page],
    queryFn: () => watchApi.seriesBatch(heroBatchIds, "MAX"),
    enabled: heroBatchIds.length > 0
  })

  const bundles = macroQuery.data?.seriesBundles
  const deepBundles = macroQuery.data?.deepBundles ?? null
  const asOfUtc = macroQuery.data?.asOfUtc
  const dailyPulseTyped = (deepBundles ?? null) as {
    readonly daily_policy_pulse?: DailyPolicyPulseData | null
    readonly daily_liquidity_pulse?: DailyLiquidityPulseData | null
  } | null
  const dailyPolicyPulse = dailyPulseTyped?.daily_policy_pulse ?? null
  const dailyLiquidityPulse = dailyPulseTyped?.daily_liquidity_pulse ?? null

  const {
    data: computeData,
    isComputing,
    isError: isComputeError,
    refetch: refetchCompute
  } = useWatchCompute({
    disabled: page !== "macro_compass"
  })
  const liveMacro = computeData?.macro ?? null

  const regime = (macroQuery.data?.regime ?? null) as MacroRegimePayload | null
  const disclosures = regime?.disclosures ?? null
  const liquidityData = (macroQuery.data?.liquidity ?? null) as LiquidityPayload | null

  const { nominalCurve, realAndSpreads } = useMemo(
    () => deriveCurveTables(macroQuery.data?.curve, bundles, isId),
    [macroQuery.data?.curve, bundles, isId]
  )

  const { fedwatchMeetings, ecbMeetings, ecbAsOfDate, fedwatchHistory } = useMemo(
    () => deriveFedWatchData(macroQuery.data?.fedwatch),
    [macroQuery.data?.fedwatch]
  )

  const { volCurve, volRatio, vixVix3mRatio } = useMemo(
    () => deriveVolTermData(macroQuery.data?.volterm, bundles),
    [macroQuery.data?.volterm, bundles]
  )

  const heroPoints = useMemo(() => {
    if (!heroSpec) return []
    const fromBatch = heroBatchQuery.data?.series[heroSpec.primaryId]?.points ?? []
    if (fromBatch.length >= 2) return fromBatch
    return bundles?.[heroSpec.primaryId]?.points ?? []
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroOverlays = useMemo<OverlaySeriesOption[]>(() => {
    if (!heroSpec) return []
    const out: OverlaySeriesOption[] = []
    for (const o of heroSpec.overlays) {
      const rawPts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
      const pts = o.id === "FRED:PCEPILFE" ? computeYoYSeries(rawPts) : rawPts
      if (pts.length < 2) continue
      out.push({ id: o.id, label: o.label, unit: o.unit, points: pts })
    }
    return out
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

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
          deltaText: deltaInfo
            ? `${deltaInfo.label} ${formatMetricDelta(deltaInfo.diff, { unit: deltaUnit, seriesId: o.id })}${isPceYoy ? " pp" : ""}`
            : null,
          deltaPositive:
            deltaInfo && deltaInfo.diff !== 0 ? isDeltaFavorable(o.id, deltaInfo.diff) : null,
          ts: latest[0]
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroVerdictInput = useMemo(() => {
    if (!heroSpec) return null
    if (page === "liq_fiscal") {
      const rawAuctions = deepBundles?.auctions
      const auctions = Array.isArray(rawAuctions)
        ? (rawAuctions as {
            readonly term?: string
            readonly issue_date?: string
            readonly bid_to_cover?: number | null
            readonly percentile?: number | null
            readonly state?: string | null
          }[])
        : []
      const hasValidBtc = (a: { readonly bid_to_cover?: number | null }) =>
        typeof a.bid_to_cover === "number" && Number.isFinite(a.bid_to_cover)
      const headlineTerms = ["10-Year", "5-Year"] as const
      const valid =
        headlineTerms
          .map((t) => auctions.find((a) => a.term === t && hasValidBtc(a)))
          .find((a): a is NonNullable<typeof a> => Boolean(a)) ??
        auctions.find((a) => !/(week|bill)/i.test(a.term ?? "") && hasValidBtc(a)) ??
        auctions.find(hasValidBtc)
      if (!valid || typeof valid.bid_to_cover !== "number") return null
      const pct =
        typeof valid.percentile === "number" && Number.isFinite(valid.percentile)
          ? valid.percentile
          : null
      return {
        metricId: "TREASURY_AUCTION",
        label: isId
          ? `Lelang US Treasury (${valid.term ?? "Benchmark"})`
          : `US Treasury Auction (${valid.term ?? "Benchmark"})`,
        lang: locale,
        value: valid.bid_to_cover,
        unit: "x",
        asOf: valid.issue_date ?? asOfUtc?.slice(0, 10) ?? null,
        freq: "M" as const,
        delta: null,
        deltaWindowLabel: "1M",
        percentile: pct,
        state: valid.state ?? undefined,
        extra: { tenor: valid.term ?? "10-Year" }
      }
    }
    if (page === "risk_vol") {
      if (typeof volRatio.ratio === "number" && Number.isFinite(volRatio.ratio)) {
        return {
          metricId: "VIX_TERM",
          label: isId ? "Struktur Term VIX9D / VIX" : "VIX9D / VIX Term Structure",
          lang: locale,
          value: volRatio.ratio,
          unit: "x",
          asOf: heroPoints[heroPoints.length - 1]?.[0] ?? asOfUtc?.slice(0, 10) ?? null,
          freq: "D" as const,
          delta: null,
          deltaWindowLabel: "1D",
          state: volRatio.state ?? undefined
        }
      }
      return buildSeriesVerdictInput({
        metricId: "VIX_LEVEL",
        label: isId ? heroSpec.titleId : heroSpec.titleEn,
        unit: "",
        freq: "D",
        points: heroPoints,
        lang: locale,
        params: RESET_TO_DEFAULT
      })
    }
    if (page === "liq_global") {
      const validNetLiqHistory = (liquidityData?.history ?? []).filter(
        (h) => typeof h.net_liquidity_b === "number" && Number.isFinite(h.net_liquidity_b)
      )
      const hasNetLiq = validNetLiqHistory.length >= 2
      const netLiqPoints: readonly (readonly [string, number])[] = hasNetLiq
        ? validNetLiqHistory.map((h) => [h.ts.slice(0, 10), h.net_liquidity_b] as const)
        : heroPoints.map(([ts, v]) => [ts, v / 1000] as const)
      return buildSeriesVerdictInput({
        metricId: hasNetLiq ? "NET_LIQUIDITY" : "FRED:WALCL",
        label: hasNetLiq
          ? isId
            ? "Net Liquidity AS ($B)"
            : "US Net Liquidity ($B)"
          : isId
            ? "Neraca The Fed (WALCL, $B)"
            : "Fed Balance Sheet (WALCL, $B)",
        unit: "$B",
        freq: "W",
        points: netLiqPoints,
        lang: locale,
        params: RESET_TO_DEFAULT
      })
    }
    const baseVerdict = buildSeriesVerdictInput({
      metricId: heroSpec.verdictId,
      label: isId ? heroSpec.titleId : heroSpec.titleEn,
      unit: heroSpec.unit,
      freq: heroSpec.freq,
      points: heroPoints,
      lang: locale,
      params: RESET_TO_DEFAULT
    })
    if (heroSpec.freq === "D") {
      const alignedDelta20d = computeCalendarDelta(heroPoints, 28)
      if (alignedDelta20d !== null) {
        return { ...baseVerdict, delta: alignedDelta20d }
      }
    }
    return baseVerdict
  }, [heroSpec, page, deepBundles, isId, locale, asOfUtc, volRatio, heroPoints, liquidityData])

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
            {isId
              ? "Periksa koneksi API terminal lalu coba muat ulang."
              : "Check terminal API connectivity and retry."}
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
      {heroSpec && (
        <RichMetricChart
          key={heroSpec.primaryId}
          title={isId ? heroSpec.titleId : heroSpec.titleEn}
          subtitle={isId ? navItem.subtitleId : navItem.subtitleEn}
          seriesId={heroSpec.primaryId}
          unit={heroSpec.unit}
          points={heroPoints}
          defaultRange="1Y"
          overlayOptions={heroOverlays}
          foundationCards={heroFoundationCards}
          referenceZero={heroSpec.referenceZero}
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
        <MacroDailyPulsePanel
          policy={dailyPolicyPulse}
          liquidity={dailyLiquidityPulse}
          isId={isId}
          openGlossary={openGlossary}
        />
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

      {page === "macro_rates" && (
        <MacroI095GlobalFxCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus="rates"
        />
      )}

      {page === "macro_rates" && (
        <MacroI096GlobalCurvesCharts
          key="curves-rates"
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          defaultTab="curves"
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

      {page === "macro_inflation" && (
        <MacroI095PlumbingVolCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus="inflation"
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
          focus={
            page === "liq_global"
              ? "global"
              : page === "liq_plumbing"
                ? "plumbing"
                : "fiscal"
          }
        />
      )}

      {page === "liq_global" && (
        <MacroI095GlobalFxCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus="global"
        />
      )}

      {page === "liq_global" && (
        <MacroI096GlobalCurvesCharts
          key="curves-global"
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          defaultTab="mof"
        />
      )}

      {(page === "liq_fiscal" || page === "liq_plumbing") && (
        <MacroI095PlumbingVolCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus={page === "liq_fiscal" ? "fiscal" : "plumbing"}
        />
      )}

      {(page === "liq_fiscal" || page === "liq_plumbing") && (
        <MacroI096PlumbingCharts
          key={`plumbing-${page}`}
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          defaultTab={page === "liq_fiscal" ? "auctions" : "repo"}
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

      {(page === "risk_credit" || page === "risk_vol") && (
        <MacroI095PlumbingVolCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus={page === "risk_credit" ? "credit" : "vol"}
        />
      )}

      {page === "risk_credit" && (
        <MacroI096PlumbingCharts
          key="plumbing-credit"
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          defaultTab="repo"
        />
      )}

      <CollapsibleDeepDive
        title={
          isId
            ? `Jelajahi Seri Terkait & Metodologi (${navItem.labelId})`
            : `Related Series & Methodology (${navItem.labelEn})`
        }
        wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
        isId={isId}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {heroSpec &&
              [heroSpec.primaryId, ...heroSpec.overlays.map((o) => o.id)].map((sid) => (
                <Button
                  key={sid}
                  variant="outline"
                  size="xs"
                  onClick={() => openCatalogSeries(sid)}
                  className="font-mono-num gap-1"
                >
                  <Database size={11} />
                  <span>{sid}</span>
                </Button>
              ))}
          </div>
          <span className="text-[11px] text-[var(--ink-muted)]">
            {isId
              ? "Klik seri mana pun untuk membuka di Katalog Data (900+ seri)."
              : "Click any series to open in the Data Catalog (900+ series)."}
          </span>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
