import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  ChartLineUp,
  ClockCounterClockwise,
  MagnifyingGlass,
  SlidersHorizontal
} from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS, type RegimeAnalogueMetric } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { RichMetricChart, type OverlaySeriesOption } from "@/components/RichMetricChart"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ASSET_SHORT_NAMES,
  DEFAULT_FACTOR_LABELS,
  extractBootstrapPillarVector,
  FACTOR_PALETTE_DARK,
  FACTOR_PALETTE_LIGHT,
  getQuadrantBadgeVariant,
  getSignalOptions,
  PILLAR_META
} from "./quantUiHelpers"

type ShapleyHorizon = "1Y" | "3Y" | "5Y"
type ShapleyViewMode = "r2" | "beta"

const SHAPLEY_WEEKS_MAP: Readonly<Record<ShapleyHorizon, number>> = {
  "1Y": 52,
  "3Y": 156,
  "5Y": 260
}

export function QuantAnaloguesWorkspace() {
  const { locale, timezone, theme, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const factorPalette = theme === "light" ? FACTOR_PALETTE_LIGHT : FACTOR_PALETTE_DARK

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
    if (!vectorInitialized && bootstrapQuery.isSuccess) {
      setVectorDraft(todayVector)
      setVectorApplied(todayVector)
      setVectorInitialized(true)
    }
  }, [vectorInitialized, bootstrapQuery.isSuccess, todayVector])

  const signalOptions = useMemo(
    () => getSignalOptions(workbenchQuery.data?.signalSeriesIds ?? [], isId),
    [workbenchQuery.data?.signalSeriesIds, isId]
  )

  const batchIds = useMemo(
    () => [selectedSignal, ...QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`)],
    [selectedSignal]
  )

  const signalBatchQuery = useQuery({
    queryKey: ["watch", "quant", "signal-batch", selectedSignal],
    queryFn: ({ signal }) => watchApi.seriesBatch(batchIds, "5Y", { signal }),
    staleTime: 180_000
  })

  const activeVector = vectorApplied ?? todayVector

  const analoguesQuery = useQuery({
    queryKey: [
      "watch",
      "quant",
      "analogues",
      metric,
      topK,
      minGapDays,
      analogueAsset,
      activeVector.map((v) => v.toFixed(2)).join(",")
    ],
    queryFn: ({ signal }) =>
      watchApi.quantAnalogues(
        {
          vector: activeVector,
          topK,
          minGapDays,
          metric,
          asset: analogueAsset
        },
        signal
      ),
    staleTime: 60_000
  })

  const signalSeriesPoints = signalBatchQuery.data?.series[selectedSignal]?.points ?? []
  const signalMeta = signalBatchQuery.data?.series[selectedSignal]?.meta ?? null
  const signalLabel =
    signalOptions.find((o) => o.id === selectedSignal)?.label ?? selectedSignal.replace(/^SIGNAL:/, "")

  const priceOverlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const map = signalBatchQuery.data?.series ?? {}
    return QUANT_CORE_ASSETS.map((sym) => {
      const key = `PRICE:${sym}`
      return {
        id: key,
        label: `${sym} (${ASSET_SHORT_NAMES[sym] ?? sym})`,
        points: map[key]?.points ?? []
      }
    }).filter((o) => o.points.length > 0)
  }, [signalBatchQuery.data?.series])

  const rollingShapley = workbenchQuery.data?.rollingShapley ?? null
  const shapleyEntry = rollingShapley?.assets[shapleyAsset] ?? null

  const shapleyChart = useMemo(() => {
    const pts = shapleyEntry?.points ?? []
    if (pts.length === 0) {
      return { rows: [] as Record<string, string | number | null>[], factorIds: [] as string[] }
    }
    const maxWeeks = SHAPLEY_WEEKS_MAP[shapleyHorizon]
    const sliced = pts.slice(-maxWeeks)
    const factorSet = new Set<string>()
    for (const pt of sliced) {
      const source = shapleyMode === "r2" ? pt.shapleyR2 : pt.ewmaBeta
      for (const fid of Object.keys(source ?? {})) factorSet.add(fid)
    }
    const factorIds = Array.from(factorSet)
    const rows = sliced.map((pt) => {
      const row: Record<string, string | number | null> = {
        ts: pt.ts,
        totalR2Pct: Number((pt.totalR2 * 100).toFixed(1))
      }
      for (const fid of factorIds) {
        if (shapleyMode === "r2") {
          const v = pt.shapleyR2[fid]
          row[fid] = typeof v === "number" ? Number((v * 100).toFixed(2)) : 0
        } else {
          const v = pt.ewmaBeta[fid]
          row[fid] = typeof v === "number" ? Number(v.toFixed(3)) : null
        }
      }
      return row
    })
    return { rows, factorIds }
  }, [shapleyEntry, shapleyHorizon, shapleyMode])

  const factorDisplayLabel = (fid: string) => {
    const fallback = DEFAULT_FACTOR_LABELS[fid]
    if (fallback) return isId ? fallback.id : fallback.en
    return rollingShapley?.factor_labels[fid] ?? fid
  }

  const fanChartData = useMemo(() => {
    const summary = analoguesQuery.data?.forwardSummary[analogueAsset]
    const rawFan = summary?.fan ?? analoguesQuery.data?.primaryFan ?? []
    return rawFan.map((pt) => ({
      horizon: pt.horizonDays === 0 ? "T+0" : `T+${pt.horizonDays}D`,
      outerBand:
        pt.p10 !== null && pt.p90 !== null ? ([pt.p10, pt.p90] as const) : undefined,
      iqrBand:
        pt.p25 !== null && pt.p75 !== null ? ([pt.p25, pt.p75] as const) : undefined,
      median: pt.median,
      mean: pt.mean,
      p10: pt.p10,
      p90: pt.p90
    }))
  }, [analoguesQuery.data, analogueAsset])

  const forwardRows = useMemo(() => {
    const summary = analoguesQuery.data?.forwardSummary ?? {}
    const orderedSyms = [
      analogueAsset,
      ...QUANT_CORE_ASSETS.filter((s) => s !== analogueAsset)
    ]
    return orderedSyms
      .filter((sym) => Boolean(summary[sym]))
      .map((sym) => ({
        symbol: sym,
        stats: summary[sym]!
      }))
  }, [analoguesQuery.data, analogueAsset])

  const isDraftDirty = vectorDraft.some((v, idx) => Math.abs(v - (activeVector[idx] ?? 0)) > 0.001)

  const handleUseToday = () => {
    setVectorDraft(todayVector)
    setVectorApplied(todayVector)
  }

  const handleApplyVector = () => {
    setVectorApplied([...vectorDraft])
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
                ? "Bandingkan lintasan skor komposit atau pilar makro terhadap 14 aset utama lengkap dengan pita kausal dan korelasi bergulir 60 hari."
                : "Compare historical composite or pillar scores against any of the 14 core markets with causal rolling bands and synced 60D correlation."}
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
              {QUANT_CORE_ASSETS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym} · {ASSET_SHORT_NAMES[sym] ?? sym}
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
              seriesId={selectedSignal}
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

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Tren Pendorong Makro (Shapley R² & Sensitivitas β)"
                  : "Rolling Macro Attribution (Shapley R² & EWMA β)"}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Menunjukkan faktor makro mana yang mendominasi pergerakan aset dan bagaimana arah sensitivitasnya bergeser selama 1–5 tahun."
                : "Shows which macro factors dominate asset variance and how factor sensitivities evolve over 1Y–5Y windows."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={shapleyAsset}
              onChange={(e) => setShapleyAsset(e.target.value)}
              aria-label={isId ? "Pilih aset Shapley" : "Select Shapley asset"}
              className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {QUANT_CORE_ASSETS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym} · {ASSET_SHORT_NAMES[sym] ?? sym}
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
              {(["1Y", "3Y", "5Y"] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setShapleyHorizon(h)}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[11px] font-medium transition-colors",
                    shapleyHorizon === h
                      ? "bg-card text-[var(--accent-phi)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {h}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
              <button
                type="button"
                onClick={() => setShapleyMode("r2")}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                  shapleyMode === "r2"
                    ? "bg-card text-[var(--accent-phi)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                Shapley R² %
              </button>
              <button
                type="button"
                onClick={() => setShapleyMode("beta")}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                  shapleyMode === "beta"
                    ? "bg-card text-[var(--accent-phi)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                EWMA β
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {workbenchQuery.isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : !shapleyEntry || shapleyChart.rows.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Data tren Shapley bergulir belum tersedia untuk aset ini."
                : "Rolling Shapley attribution data is not yet available for this asset."}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Total R² Terbaru" : "Latest Total R²"}
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                    {shapleyEntry.latest ? `${(shapleyEntry.latest.totalR2 * 100).toFixed(1)}%` : "—"}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Pendorong Dominan" : "Dominant Driver"}
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold text-[var(--accent-phi)]">
                    {shapleyEntry.latest?.topFactor
                      ? factorDisplayLabel(shapleyEntry.latest.topFactor)
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Jendela & Half-Life" : "Window & Half-Life"}
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                    {rollingShapley?.window_days ?? 60}D · HL {rollingShapley?.half_life_days ?? 20}D
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Titik Mingguan" : "Weekly Samples"}
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                    {shapleyChart.rows.length} ({shapleyEntry.latest?.ts ?? "—"})
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {shapleyChart.factorIds.map((fid) => (
                  <span
                    key={fid}
                    className="font-mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-secondary/50 px-2 py-0.5 text-[10px] text-foreground"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: factorPalette[fid] ?? "var(--accent-phi)" }}
                    />
                    <span>{factorDisplayLabel(fid)}</span>
                  </span>
                ))}
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={shapleyChart.rows} margin={{ top: 8, right: 12, left: 0, bottom: 2 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} />
                    <YAxis
                      tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                      width={46}
                      domain={shapleyMode === "r2" ? [0, "auto"] : ["auto", "auto"]}
                      tickFormatter={(v) => (shapleyMode === "r2" ? `${v}%` : String(v))}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) =>
                            typeof val === "number"
                              ? shapleyMode === "r2"
                                ? `${val.toFixed(1)}%`
                                : formatSigned(val, 2)
                              : String(val)
                          }
                        />
                      }
                      cursor={RECHARTS_LINE_CURSOR}
                    />
                    {shapleyMode === "beta" && (
                      <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                    )}
                    {shapleyMode === "r2"
                      ? shapleyChart.factorIds.map((fid) => {
                          const color = factorPalette[fid] ?? "var(--accent-phi)"
                          return (
                            <Area
                              key={fid}
                              type="monotone"
                              stackId="shapley"
                              dataKey={fid}
                              name={factorDisplayLabel(fid)}
                              stroke={color}
                              fill={color}
                              fillOpacity={0.34}
                              strokeWidth={1.3}
                              isAnimationActive={false}
                            />
                          )
                        })
                      : shapleyChart.factorIds.map((fid) => {
                          const color = factorPalette[fid] ?? "var(--accent-phi)"
                          return (
                            <Line
                              key={fid}
                              type="monotone"
                              dataKey={fid}
                              name={factorDisplayLabel(fid)}
                              stroke={color}
                              strokeWidth={1.7}
                              dot={false}
                              connectNulls
                              isAnimationActive={false}
                            />
                          )
                        })}
                    {shapleyMode === "r2" && (
                      <Line
                        type="monotone"
                        dataKey="totalR2Pct"
                        name={isId ? "Total R² (%)" : "Total R² (%)"}
                        stroke="var(--ink-primary)"
                        strokeWidth={1.8}
                        strokeDasharray="3 2"
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <ClockCounterClockwise size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Pencari Analog Rezim Historis (1973–2026)"
                  : "1973–2026 Point-in-Time Regime Analogue Finder"}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Uji kemiripan vektor 6-pilar saat ini (atau skenario hipotetis) terhadap arsip sejarah non-overlapping untuk memetakan sebaran return ke depan."
                : "Match today's 6-pillar vector (or custom scenario sliders) against non-overlapping historical episodes to inspect forward return distributions."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
              {(
                [
                  { id: "rbp", label: "RBP" },
                  { id: "mahalanobis", label: "Mahalanobis" },
                  { id: "cosine", label: "Cosine" }
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id)}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                    metric === m.id
                      ? "bg-card text-[var(--accent-phi)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <select
              value={analogueAsset}
              onChange={(e) => setAnalogueAsset(e.target.value)}
              aria-label={isId ? "Aset fokus analog" : "Analogue focus asset"}
              className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {QUANT_CORE_ASSETS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>

            <select
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              aria-label="Top K"
              className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {[5, 10, 15, 20].map((k) => (
                <option key={k} value={k}>
                  Top {k}
                </option>
              ))}
            </select>

            <select
              value={minGapDays}
              onChange={(e) => setMinGapDays(Number(e.target.value))}
              aria-label={isId ? "Jarak minimum hari" : "Minimum gap days"}
              className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {[30, 60, 90, 180].map((d) => (
                <option key={d} value={d}>
                  {isId ? `Jeda ≥ ${d}H` : `Gap ≥ ${d}D`}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="space-y-3 rounded-[6px] border border-border bg-secondary/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-foreground">
                {isId ? "Vektor Target 6-Pilar (Z-Score)" : "Target 6-Pillar Vector (Z-Score)"}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="xs" variant="outline" onClick={handleUseToday}>
                  <ArrowCounterClockwise size={12} />
                  <span>{isId ? "Pakai Hari Ini" : "Use Today"}</span>
                </Button>
                <Button
                  size="xs"
                  variant={isDraftDirty ? "phi" : "secondary"}
                  onClick={handleApplyVector}
                >
                  <MagnifyingGlass size={12} />
                  <span>{isId ? "Cari Analog" : "Run Analogue Search"}</span>
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PILLAR_META.map((pillar, idx) => {
                const val = vectorDraft[idx] ?? 0
                return (
                  <div key={pillar.id} className="space-y-1 rounded-[4px] border border-border/70 bg-card p-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground">
                        {isId ? pillar.labelId : pillar.labelEn}
                      </span>
                      <span
                        className="font-mono-num shrink-0 font-semibold"
                        style={{
                          color:
                            val > 0.25
                              ? "var(--semantic-profit)"
                              : val < -0.25
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                        }}
                      >
                        {formatSigned(val, 2)}σ
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-3}
                      max={3}
                      step={0.1}
                      value={val}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value)
                        setVectorDraft((prev) => prev.map((x, i) => (i === idx ? nextVal : x)))
                      }}
                      className="h-1.5 w-full cursor-pointer accent-[var(--accent-phi)]"
                    />
                    <div className="font-mono-num flex justify-between text-[9px] text-[var(--ink-muted)]">
                      <span>-3.0σ</span>
                      <span>0.0</span>
                      <span>+3.0σ</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {analoguesQuery.isPending ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-72 w-full" />
            </div>
          ) : analoguesQuery.isError ? (
            <div className="rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] p-4 text-xs text-[var(--semantic-loss)]">
              {isId
                ? "Gagal memuat hasil pencarian analog rezim. Coba ulangi beberapa saat lagi."
                : "Failed to run regime analogue query. Please retry in a moment."}
            </div>
          ) : !analoguesQuery.data?.archiveAvailable || analoguesQuery.data.analogues.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Arsip rezim historis 1973–2026 belum tersedia atau tidak ada episode yang cocok dengan filter."
                : "The 1973–2026 historical regime archive is not populated yet or returned no matching episodes."}
            </div>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="space-y-2 rounded-[6px] border border-border bg-card p-3.5 lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-foreground">
                        {isId
                          ? `Kipas Return Forward · ${analogueAsset}`
                          : `Forward Return Fan (t=0 Rebased) · ${analogueAsset}`}
                      </div>
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        P10–P90 · IQR (P25–P75) · Median · Mean ({analoguesQuery.data.analogues.length}{" "}
                        {isId ? "episode" : "episodes"})
                      </div>
                    </div>
                    <Badge variant="phi">
                      {isId ? "Arsip" : "Archive"}: {analoguesQuery.data.archiveCount}
                    </Badge>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={fanChartData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="horizon" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                        <YAxis
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          width={46}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(val) =>
                                typeof val === "number" ? `${formatSigned(val, 2)}%` : String(val)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                        <Area
                          type="monotone"
                          dataKey="outerBand"
                          name="P10–P90"
                          stroke="none"
                          fill="var(--accent-phi)"
                          fillOpacity={0.14}
                          tooltipType="none"
                          isAnimationActive={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="iqrBand"
                          name="P25–P75"
                          stroke="none"
                          fill="var(--accent-phi)"
                          fillOpacity={0.28}
                          tooltipType="none"
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="p90"
                          name="P90"
                          stroke="var(--semantic-profit)"
                          strokeDasharray="2 3"
                          strokeWidth={1.2}
                          dot={{ r: 2 }}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="p10"
                          name="P10"
                          stroke="var(--semantic-loss)"
                          strokeDasharray="2 3"
                          strokeWidth={1.2}
                          dot={{ r: 2 }}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="median"
                          name="Median"
                          stroke="var(--accent-phi)"
                          strokeWidth={2.4}
                          dot={{ r: 3 }}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="mean"
                          name={isId ? "Rata-rata" : "Mean"}
                          stroke="var(--ink-primary)"
                          strokeDasharray="4 3"
                          strokeWidth={1.4}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-2 rounded-[6px] border border-border bg-card p-3.5 lg:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-foreground">
                      {isId
                        ? "Distribusi Return Forward Lintas Aset (5D / 20D / 60D)"
                        : "Forward Return Distribution Across Assets (5D / 20D / 60D)"}
                    </div>
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      Median · IQR · Hit% · CVaR 5%
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-xs">
                      <thead>
                        <tr className="font-mono-num border-b border-border text-left text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="py-1.5 pr-2">{isId ? "Aset" : "Asset"}</th>
                          <th className="px-2 py-1.5 text-right">5D Med</th>
                          <th className="px-2 py-1.5 text-right">20D Med</th>
                          <th className="px-2 py-1.5 text-right">20D IQR</th>
                          <th className="px-2 py-1.5 text-right">20D Hit%</th>
                          <th className="px-2 py-1.5 text-right">20D CVaR5</th>
                          <th className="px-2 py-1.5 text-right">60D Med</th>
                          <th className="py-1.5 pl-2 text-right">60D Hit%</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {forwardRows.map(({ symbol, stats }) => {
                          const isPrimary = symbol === analogueAsset
                          const f5 = stats.fwd5
                          const f20 = stats.fwd20
                          const f60 = stats.fwd60
                          return (
                            <tr
                              key={symbol}
                              onClick={() => setAnalogueAsset(symbol)}
                              className={cn(
                                "cursor-pointer transition-colors hover:bg-secondary/50",
                                isPrimary && "bg-[var(--accent-phi-soft)]/35"
                              )}
                            >
                              <td className="py-1.5 pr-2 font-semibold text-foreground">
                                <span className="inline-flex items-center gap-1.5">
                                  <span>{symbol}</span>
                                  {isPrimary && (
                                    <span className="rounded-[2px] bg-[var(--accent-phi)] px-1 text-[9px] text-primary-foreground">
                                      FOCUS
                                    </span>
                                  )}
                                </span>
                              </td>
                              <td
                                className="px-2 py-1.5 text-right"
                                style={{
                                  color:
                                    f5.median !== null
                                      ? f5.median >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                      : "var(--ink-muted)"
                                }}
                              >
                                {f5.median !== null ? `${formatSigned(f5.median, 2)}%` : "—"}
                              </td>
                              <td
                                className="px-2 py-1.5 text-right font-semibold"
                                style={{
                                  color:
                                    f20.median !== null
                                      ? f20.median >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                      : "var(--ink-muted)"
                                }}
                              >
                                {f20.median !== null ? `${formatSigned(f20.median, 2)}%` : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                                {f20.iqr !== null ? `${formatNumber(f20.iqr, 2)}%` : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-right text-foreground">
                                {f20.hitRate !== null ? `${formatNumber(f20.hitRate, 0)}%` : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-right text-[var(--semantic-loss)]">
                                {f20.cvar5 !== null ? `${formatSigned(f20.cvar5, 2)}%` : "—"}
                              </td>
                              <td
                                className="px-2 py-1.5 text-right font-semibold"
                                style={{
                                  color:
                                    f60.median !== null
                                      ? f60.median >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                      : "var(--ink-muted)"
                                }}
                              >
                                {f60.median !== null ? `${formatSigned(f60.median, 2)}%` : "—"}
                              </td>
                              <td className="py-1.5 pl-2 text-right text-foreground">
                                {f60.hitRate !== null ? `${formatNumber(f60.hitRate, 0)}%` : "—"}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isId
                      ? `Top-${analoguesQuery.data.analogues.length} Episode Historis Non-Overlapping`
                      : `Top-${analoguesQuery.data.analogues.length} Non-Overlapping Historical Episodes`}
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {isId ? "Metrik" : "Metric"}: {metric.toUpperCase()} ·{" "}
                    {isId ? "Jeda Min" : "Min Gap"}: {minGapDays}D ·{" "}
                    {isId ? "Informativeness Target" : "Target Informativeness"}:{" "}
                    {formatNumber(analoguesQuery.data.targetInformativeness, 2)}
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {analoguesQuery.data.analogues.map((match, rankIdx) => {
                    const r5 = match.fwd5[analogueAsset]
                    const r20 = match.fwd20[analogueAsset]
                    const r60 = match.fwd60[analogueAsset]
                    return (
                      <div
                        key={match.ts}
                        className="space-y-2.5 rounded-[6px] border border-border bg-secondary/25 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono-num flex items-center gap-1.5 text-sm font-semibold text-foreground">
                              <span className="text-[var(--accent-phi)]">#{rankIdx + 1}</span>
                              <span>{match.ts}</span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {match.quadrant && (
                                <Badge variant={getQuadrantBadgeVariant(match.quadrant)}>
                                  {match.quadrant}
                                </Badge>
                              )}
                              {match.regimeLabel && (
                                <Badge variant="outline">{match.regimeLabel}</Badge>
                              )}
                            </div>
                          </div>
                          <div className="font-mono-num text-right text-[10px] text-[var(--ink-muted)]">
                            <div>
                              {metric === "rbp"
                                ? "Rel"
                                : metric === "cosine"
                                  ? "Cos"
                                  : "Dist"}{" "}
                              <strong className="text-foreground">
                                {metric === "mahalanobis"
                                  ? formatNumber(match.distance, 2)
                                  : formatSigned(match.score, 2)}
                              </strong>
                            </div>
                            <div>Cos {formatSigned(match.cosine, 2)}</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-6 gap-1">
                          {PILLAR_META.map((p, idx) => {
                            const zv = match.z[idx] ?? 0
                            return (
                              <div
                                key={p.id}
                                className="rounded-[3px] border border-border/60 bg-card px-1 py-1 text-center"
                              >
                                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                                  {p.id}
                                </div>
                                <div
                                  className="font-mono-num text-[10px] font-semibold"
                                  style={{
                                    color:
                                      zv > 0.25
                                        ? "var(--semantic-profit)"
                                        : zv < -0.25
                                          ? "var(--semantic-loss)"
                                          : "var(--ink-secondary)"
                                  }}
                                >
                                  {formatSigned(zv, 1)}
                                </div>
                              </div>
                            )
                          })}
                        </div>

                        <div className="font-mono-num flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => openAssetDeepDive(analogueAsset)}
                            className="cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                          >
                            {analogueAsset}
                          </button>
                          <div className="flex items-center gap-2.5">
                            <span>
                              5D{" "}
                              <strong
                                style={{
                                  color:
                                    typeof r5 === "number"
                                      ? r5 >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                      : "var(--ink-muted)"
                                }}
                              >
                                {typeof r5 === "number" ? `${formatSigned(r5, 1)}%` : "—"}
                              </strong>
                            </span>
                            <span>
                              20D{" "}
                              <strong
                                style={{
                                  color:
                                    typeof r20 === "number"
                                      ? r20 >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                      : "var(--ink-muted)"
                                }}
                              >
                                {typeof r20 === "number" ? `${formatSigned(r20, 1)}%` : "—"}
                              </strong>
                            </span>
                            <span>
                              60D{" "}
                              <strong
                                style={{
                                  color:
                                    typeof r60 === "number"
                                      ? r60 >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                      : "var(--ink-muted)"
                                }}
                              >
                                {typeof r60 === "number" ? `${formatSigned(r60, 1)}%` : "—"}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
