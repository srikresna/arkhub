import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import {
  RichMetricChart,
  type ChartRangeKey,
  type OverlaySeriesOption
} from "@/components/RichMetricChart"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { joinDeskSub } from "./deskFormat"

export interface DeskSeriesOption {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly unit?: string
  readonly decimals?: number
  readonly referenceZero?: boolean
}

const BENCHMARK_ASSET_OVERLAYS: readonly { readonly id: string; readonly label: string }[] = [
  { id: "PRICE:ES1", label: "S&P 500 (ES1)" },
  { id: "PRICE:XAUUSD", label: "Gold (XAUUSD)" },
  { id: "PRICE:BTCUSD", label: "Bitcoin (BTCUSD)" },
  { id: "PRICE:CL1", label: "WTI Crude (CL1)" },
  { id: "PRICE:DXY", label: "US Dollar (DXY)" },
  { id: "PRICE:USDJPY", label: "USD/JPY" },
  { id: "FRED:DFII10", label: "10Y Real Yield (TIPS)" }
]

interface DeskRichChartSelectorProps {
  readonly deskKey: string
  readonly titleId: string
  readonly titleEn: string
  readonly seriesOptions: readonly DeskSeriesOption[]
  readonly defaultRange?: ChartRangeKey
  readonly wikiSlug?: string
}

export function DeskRichChartSelector({
  deskKey,
  titleId,
  titleEn,
  seriesOptions,
  defaultRange = "1Y",
  wikiSlug
}: DeskRichChartSelectorProps) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const [activeId, setActiveId] = useState<string>(seriesOptions[0]?.id ?? "")

  const allSeriesIds = useMemo(() => seriesOptions.map((s) => s.id), [seriesOptions])
  const benchmarkIds = useMemo(() => BENCHMARK_ASSET_OVERLAYS.map((b) => b.id), [])

  const deskBatchQuery = useQuery({
    queryKey: ["watch", "series-batch", "desk", deskKey, allSeriesIds.join(",")],
    queryFn: () => watchApi.seriesBatch(allSeriesIds, "MAX"),
    enabled: allSeriesIds.length > 0,
    staleTime: 5 * 60_000
  })

  const overlayQuery = useQuery({
    queryKey: ["watch", "series-batch", "desk-benchmarks"],
    queryFn: () => watchApi.seriesBatch(benchmarkIds, "MAX"),
    staleTime: 10 * 60_000
  })

  const activeSpec =
    seriesOptions.find((s) => s.id === activeId) ?? seriesOptions[0] ?? null

  const activeEntry = activeSpec ? deskBatchQuery.data?.series[activeSpec.id] : undefined
  const activePoints = activeEntry?.points ?? []

  const overlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const map = overlayQuery.data?.series
    if (!map) return []
    const out: OverlaySeriesOption[] = []
    for (const b of BENCHMARK_ASSET_OVERLAYS) {
      if (b.id === activeSpec?.id) continue
      const entry = map[b.id]
      if (!entry || entry.points.length < 2) continue
      out.push({
        id: b.id,
        label: b.label,
        unit: entry.meta?.unit ?? "",
        points: entry.points
      })
    }
    return out
  }, [overlayQuery.data?.series, activeSpec?.id])

  if (!activeSpec) return null

  return (
    <Card className="space-y-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? titleId : titleEn}
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId ? "Pilih seri untuk grafik interaktif penuh, overlay 7 aset & ekspor CSV" : "Select any series for full interactive chart, 7 asset overlays & CSV export"}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {seriesOptions.map((opt) => {
          const entry = deskBatchQuery.data?.series[opt.id]
          const hasData = (entry?.points?.length ?? 0) > 0
          const selected = opt.id === activeSpec.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setActiveId(opt.id)}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[11px] transition-colors",
                selected
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground",
                !deskBatchQuery.isPending && !hasData && !selected && "opacity-70"
              )}
            >
              <span>{isId ? opt.labelId : opt.labelEn}</span>
            </button>
          )
        })}
      </div>

      {deskBatchQuery.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : deskBatchQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/15 px-3.5 py-3 text-xs text-[var(--semantic-loss)]">
          <span>
            {isId
              ? "Gagal memuat data grafik historis desk. Periksa koneksi atau coba muat ulang."
              : "Failed to load desk historical chart series. Please try again."}
          </span>
          <button
            type="button"
            onClick={() => void deskBatchQuery.refetch()}
            className="font-mono-num min-h-[32px] cursor-pointer rounded-[4px] border border-[var(--semantic-loss)]/50 bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-[var(--accent-phi)]"
          >
            {isId ? "Coba Lagi" : "Retry"}
          </button>
        </div>
      ) : (
        <RichMetricChart
          key={activeSpec.id}
          title={`${isId ? activeSpec.labelId : activeSpec.labelEn} (${activeSpec.id})`}
          subtitle={
            activeEntry?.meta
              ? joinDeskSub(
                  activeEntry.meta.primarySource,
                  activeEntry.meta.freq,
                  `${activePoints.length.toLocaleString("en-US")} obs`
                )
              : activeSpec.id
          }
          seriesId={activeSpec.id}
          unit={activeSpec.unit ?? activeEntry?.meta?.unit ?? ""}
          decimals={activeSpec.decimals ?? 2}
          points={activePoints}
          defaultRange={defaultRange}
          bandMode="p20_p80"
          overlayOptions={overlayOptions}
          referenceZero={activeSpec.referenceZero}
          wikiHref={wikiSlug ? buildWikiUrl(wikiSlug, locale) : undefined}
          height={300}
          className="border-0 p-0"
        />
      )}
    </Card>
  )
}
