import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, ChartLineUp } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS, type RegimeAnalogueMetric } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { RichMetricChart, type OverlaySeriesOption } from "@/components/RichMetricChart"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  QuantAnaloguesControls,
  QuantAnaloguesHeaderControls
} from "./QuantAnaloguesControls"
import { QuantAnaloguesResults } from "./QuantAnaloguesResults"
import {
  QuantAnaloguesShapleyCard,
  type ShapleyHorizon,
  type ShapleyViewMode
} from "./QuantAnaloguesShapleyCard"
import {
  ASSET_SHORT_NAMES,
  extractBootstrapPillarVector,
  getSignalOptions,
  orderQuantAssets
} from "./quantUiHelpers"

export function QuantAnaloguesWorkspace() {
  const { locale, timezone, theme, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"

  const bootstrapQuery = useQuery({
    queryKey: ["watch", "bootstrap"],
    queryFn: watchApi.bootstrap,
    staleTime: 60_000
  })

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const todayVector = useMemo(
    () => extractBootstrapPillarVector(bootstrapQuery.data?.regime),
    [bootstrapQuery.data?.regime]
  )
  const hasLiveTodayVector = useMemo(
    () => todayVector.some((v) => Math.abs(v) > 1e-6),
    [todayVector]
  )

  const [selectedSignal, setSelectedSignal] = useState("SIGNAL:REGIME_SCORE")
  const [signalCompareAsset, setSignalCompareAsset] = useState("XAUUSD")

  const [shapleyAsset, setShapleyAsset] = useState("XAUUSD")
  const [shapleyHorizon, setShapleyHorizon] = useState<ShapleyHorizon>("3Y")
  const [shapleyMode, setShapleyMode] = useState<ShapleyViewMode>("r2")

  const [metric, setMetric] = useState<RegimeAnalogueMetric>("rbp")
  const [topK, setTopK] = useState(10)
  const [minGapDays, setMinGapDays] = useState(60)
  const [analogueAsset, setAnalogueAsset] = useState("XAUUSD")
  const [vectorDraft, setVectorDraft] = useState<number[]>([0, 0, 0, 0, 0, 0])
  const [vectorApplied, setVectorApplied] = useState<number[] | null>(null)
  const [vectorInitialized, setVectorInitialized] = useState(false)

  useEffect(() => {
    if (!vectorInitialized && bootstrapQuery.isSuccess && hasLiveTodayVector) {
      setVectorDraft(todayVector)
      setVectorApplied(todayVector)
      setVectorInitialized(true)
    }
  }, [vectorInitialized, bootstrapQuery.isSuccess, hasLiveTodayVector, todayVector])

  const signalOptions = useMemo(
    () => getSignalOptions(workbenchQuery.data?.signalSeriesIds ?? [], isId),
    [workbenchQuery.data?.signalSeriesIds, isId]
  )

  const extraCompareAsset = (QUANT_CORE_ASSETS as readonly string[]).includes(signalCompareAsset)
    ? null
    : signalCompareAsset

  const batchIds = useMemo(() => {
    const ids = [selectedSignal, ...QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`)]
    if (extraCompareAsset) ids.push(`PRICE:${extraCompareAsset}`)
    return ids
  }, [selectedSignal, extraCompareAsset])

  const signalBatchQuery = useQuery({
    queryKey: ["watch", "quant", "signal-batch", selectedSignal, extraCompareAsset],
    queryFn: ({ signal }) => watchApi.seriesBatch(batchIds, "5Y", { signal }),
    staleTime: 180_000
  })

  const queryVector = vectorApplied ?? (hasLiveTodayVector ? todayVector : undefined)

  const analoguesQuery = useQuery({
    queryKey: [
      "watch",
      "quant",
      "analogues",
      metric,
      topK,
      minGapDays,
      analogueAsset,
      queryVector ? queryVector.map((v) => v.toFixed(2)).join(",") : "live"
    ],
    queryFn: ({ signal }) =>
      watchApi.quantAnalogues(
        {
          vector: queryVector,
          topK,
          minGapDays,
          metric,
          asset: analogueAsset
        },
        signal
      ),
    staleTime: 60_000
  })

  useEffect(() => {
    const serverVec = analoguesQuery.data?.targetVector
    if (
      !vectorInitialized &&
      Array.isArray(serverVec) &&
      serverVec.length === 6 &&
      serverVec.some((v) => typeof v === "number" && Math.abs(v) > 1e-6)
    ) {
      const rounded = serverVec.map((v) => Number(v.toFixed(2)))
      setVectorDraft(rounded)
      setVectorApplied(rounded)
      setVectorInitialized(true)
    }
  }, [vectorInitialized, analoguesQuery.data?.targetVector])

  const activeVector = vectorApplied ?? (hasLiveTodayVector ? todayVector : vectorDraft)

  const signalSeriesPoints = signalBatchQuery.data?.series[selectedSignal]?.points ?? []
  const signalMeta = signalBatchQuery.data?.series[selectedSignal]?.meta ?? null
  const signalLabel =
    signalOptions.find((o) => o.id === selectedSignal)?.label ?? selectedSignal.replace(/^SIGNAL:/, "")

  const analogueAssetOptions = useMemo(
    () =>
      orderQuantAssets([
        ...Object.keys(analoguesQuery.data?.forwardSummary ?? {}),
        ...Object.keys(workbenchQuery.data?.rollingShapley?.assets ?? {}),
        ...Object.keys(workbenchQuery.data?.seasonality?.assets ?? {})
      ]),
    [
      analoguesQuery.data?.forwardSummary,
      workbenchQuery.data?.rollingShapley?.assets,
      workbenchQuery.data?.seasonality?.assets
    ]
  )

  const signalCompareAssets = useMemo(
    () =>
      orderQuantAssets([
        ...Object.keys(workbenchQuery.data?.seasonality?.assets ?? {}),
        ...Object.keys(workbenchQuery.data?.rollingShapley?.assets ?? {}),
        ...Object.keys(analoguesQuery.data?.forwardSummary ?? {})
      ]),
    [
      workbenchQuery.data?.seasonality?.assets,
      workbenchQuery.data?.rollingShapley?.assets,
      analoguesQuery.data?.forwardSummary
    ]
  )

  const priceOverlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const map = signalBatchQuery.data?.series ?? {}
    const syms = extraCompareAsset
      ? [...QUANT_CORE_ASSETS, extraCompareAsset]
      : [...QUANT_CORE_ASSETS]
    return syms
      .map((sym) => {
        const key = `PRICE:${sym}`
        return {
          id: key,
          label: ASSET_SHORT_NAMES[sym] ? `${sym} (${ASSET_SHORT_NAMES[sym]})` : sym,
          points: map[key]?.points ?? []
        }
      })
      .filter((o) => o.points.length > 0)
  }, [signalBatchQuery.data?.series, extraCompareAsset])

  const isDraftDirty = vectorDraft.some((v, idx) => Math.abs(v - (activeVector[idx] ?? 0)) > 0.001)

  const handleUseToday = () => {
    if (hasLiveTodayVector) {
      setVectorDraft(todayVector)
      setVectorApplied(todayVector)
      setVectorInitialized(true)
      return
    }
    const serverVec = analoguesQuery.data?.targetVector
    if (Array.isArray(serverVec) && serverVec.length === 6 && serverVec.some((v) => Math.abs(v) > 1e-6)) {
      const rounded = serverVec.map((v) => Number(v.toFixed(2)))
      setVectorDraft(rounded)
      setVectorApplied(rounded)
      setVectorInitialized(true)
      return
    }
    setVectorApplied(null)
    setVectorInitialized(false)
  }

  const handleApplyVector = () => {
    setVectorApplied([...vectorDraft])
  }

  const handleChangeVectorAt = (idx: number, nextVal: number) => {
    setVectorDraft((prev) => prev.map((x, i) => (i === idx ? nextVal : x)))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId ? "Analog Rezim & Histori Sinyal" : "Regime Analogues & Historical Signals"}
            </h2>
            <Badge variant="phi">1973–2026 PIT</Badge>
            {workbenchQuery.data?.pitArchiveAvailable && (
              <Badge variant="profit">
                {isId ? "Arsip PIT Aktif" : "PIT Archive Ready"}
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Lacak histori skor rezim terhadap harga aset, evolusi pendorong makro Shapley R², serta cari episode sejarah yang paling mirip secara statistik."
              : "Overlay historical regime & impact signals against asset prices, track rolling macro driver attribution, and query the 1973–2026 point-in-time analogue archive."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {workbenchQuery.data?.pitArchiveAsOfUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Pembaruan" : "Updated"}{" "}
              {formatTimestamp(workbenchQuery.data.pitArchiveAsOfUtc, timezone)}
            </span>
          )}
          <a
            href={buildWikiUrl("/quant/analogues-pit/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <ChartLineUp size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId ? "Overlay Histori Sinyal vs Harga Aset" : "Historical Signal Overlay vs Asset Price"}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? `Bandingkan lintasan skor komposit atau pilar makro terhadap ${signalCompareAssets.length} aset lengkap dengan pita kausal dan korelasi bergulir 60 hari.`
                : `Compare historical composite or pillar scores against any of the ${signalCompareAssets.length} markets with causal rolling bands and synced 60D correlation.`}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSignal}
              onChange={(e) => setSelectedSignal(e.target.value)}
              aria-label={isId ? "Pilih seri sinyal" : "Select signal series"}
              className="font-mono-num h-8 max-w-[260px] rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {signalOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={signalCompareAsset}
              onChange={(e) => setSignalCompareAsset(e.target.value)}
              aria-label={isId ? "Pilih aset pembanding" : "Select comparison asset"}
              className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {signalCompareAssets.map((sym) => (
                <option key={sym} value={sym}>
                  {ASSET_SHORT_NAMES[sym] ? `${sym} · ${ASSET_SHORT_NAMES[sym]}` : sym}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {signalBatchQuery.isPending ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <RichMetricChart
              key={`${selectedSignal}-${signalCompareAsset}`}
              title={signalLabel}
              subtitle={
                isId
                  ? `Sinyal historis PIT dibandingkan dengan harga ${signalCompareAsset}`
                  : `Point-in-time historical signal overlaid with ${signalCompareAsset} price`
              }
              headerBadge={{
                label:
                  selectedSignal === "SIGNAL:REGIME_SCORE"
                    ? isId
                      ? "Skor Rezim Utama"
                      : "Master Regime Score"
                    : signalLabel,
                variant: "phi"
              }}
              unit={signalMeta?.unit ?? (selectedSignal.includes("IMPACT_") ? "pts" : "z")}
              decimals={selectedSignal.includes("IMPACT_") ? 1 : 2}
              points={signalSeriesPoints}
              defaultRange="1Y"
              bandMode="p20_p80"
              referenceZero
              overlayOptions={priceOverlayOptions}
              defaultOverlayIds={[`PRICE:${signalCompareAsset}`]}
              wikiHref={buildWikiUrl("/models/master-compass/", locale)}
              height={300}
              className="border-0 p-0"
            />
          )}
        </CardContent>
      </Card>

      <QuantAnaloguesShapleyCard
        rollingShapley={workbenchQuery.data?.rollingShapley ?? null}
        isPending={workbenchQuery.isPending}
        shapleyAsset={shapleyAsset}
        shapleyHorizon={shapleyHorizon}
        shapleyMode={shapleyMode}
        theme={theme}
        isId={isId}
        onChangeAsset={setShapleyAsset}
        onChangeHorizon={setShapleyHorizon}
        onChangeMode={setShapleyMode}
      />

      <Card>
        <QuantAnaloguesHeaderControls
          isId={isId}
          metric={metric}
          analogueAsset={analogueAsset}
          assetOptions={analogueAssetOptions}
          topK={topK}
          minGapDays={minGapDays}
          onChangeMetric={setMetric}
          onChangeAsset={setAnalogueAsset}
          onChangeTopK={setTopK}
          onChangeMinGapDays={setMinGapDays}
        />

        <CardContent className="space-y-5">
          <QuantAnaloguesControls
            isId={isId}
            vectorDraft={vectorDraft}
            isDraftDirty={isDraftDirty}
            onUseToday={handleUseToday}
            onApplyVector={handleApplyVector}
            onChangeVectorAt={handleChangeVectorAt}
          />

          <QuantAnaloguesResults
            data={analoguesQuery.data}
            isPending={analoguesQuery.isPending}
            isError={analoguesQuery.isError}
            analogueAsset={analogueAsset}
            metric={metric}
            minGapDays={minGapDays}
            isId={isId}
            onSelectAsset={setAnalogueAsset}
            onOpenAssetDeepDive={openAssetDeepDive}
          />
        </CardContent>
      </Card>
    </div>
  )
}
