import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Database } from "@phosphor-icons/react"
import { isModifiedFromDefault, RESET_TO_DEFAULT } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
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
import { MACRO_PAGE_SPECS } from "./macro/macroWorkspaceConfig"
import {
  deriveCurveTables,
  deriveFedWatchData,
  deriveVolTermData,
  type LiquidityPayload,
  type MacroRegimePayload
} from "./macro/macroWorkspaceSelectors"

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
    () => deriveCurveTables(macroQuery.data?.curve, bundles),
    [macroQuery.data?.curve, bundles]
  )

  const { fedwatchMeetings, fedwatchHistory } = useMemo(
    () => deriveFedWatchData(macroQuery.data?.fedwatch),
    [macroQuery.data?.fedwatch]
  )

  const { volCurve, volRatio } = useMemo(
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
      const pts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
      if (pts.length < 2) continue
      out.push({ id: o.id, label: o.label, unit: o.unit, points: pts })
    }
    return out
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroFoundationCards = useMemo<RawFoundationCardItem[]>(() => {
    if (!heroSpec) return []
    return heroSpec.overlays
      .map((o) => {
        const pts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
        if (pts.length === 0) return null
        const latest = pts[pts.length - 1]
        const prev = pts[Math.max(0, pts.length - 21)]
        const diff = latest[1] - prev[1]
        return {
          id: o.id,
          seriesId: o.id,
          overlayId: o.id,
          label: o.label.split("(")[0].trim(),
          valueText: `${formatNumber(latest[1], 2)}${o.unit ? ` ${o.unit}` : ""}`,
          deltaText: `20D ${formatSigned(diff, 2)}`,
          deltaPositive: isDeltaFavorable(o.id, diff),
          ts: latest[0]
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroVerdictInput = useMemo(() => {
    if (!heroSpec) return null
    return buildSeriesVerdictInput({
      metricId: heroSpec.verdictId,
      label: isId ? heroSpec.titleId : heroSpec.titleEn,
      unit: heroSpec.unit,
      freq: heroSpec.freq,
      points: heroPoints,
      lang: locale,
      params: RESET_TO_DEFAULT
    })
  }, [heroSpec, isId, heroPoints, locale])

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
          focus={
            page === "liq_global"
              ? "global"
              : page === "liq_plumbing"
                ? "plumbing"
                : "fiscal"
          }
        />
      )}

      {(page === "risk_credit" || page === "risk_vol") && (
        <MacroCreditGeoChapter
          isId={isId}
          asOfUtc={asOfUtc}
          volCurve={volCurve}
          volRatio={volRatio}
          dollarHistory={regime?.dollar_smile?.history ?? []}
          dollarLatest={regime?.dollar_smile?.latest ?? null}
          bundles={bundles}
          deepBundles={deepBundles}
          disclosures={disclosures}
          focus={page === "risk_credit" ? "credit" : "vol"}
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
              ? "Klik seri mana pun untuk membuka di Katalog Data (268+ seri)."
              : "Click any series to open in the Data Catalog (268+ series)."}
          </span>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
