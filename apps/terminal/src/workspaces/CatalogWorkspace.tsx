import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RESET_TO_DEFAULT } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type WatchCatalogDomainItem, type WatchCatalogSeriesItem } from "@/lib/api"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import type { OverlaySeriesOption } from "@/components/RichMetricChart"
import { getSeriesBeginnerGuide } from "@/components/funnel/seriesEducation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  BENCHMARK_OVERLAY_IDS,
  cleanSeriesDisplayName,
  resolveCatalogItemCategory,
  type CategoryFilter
} from "./catalog/catalogMetadata"
import {
  CatalogFilterHeader,
  CatalogSeriesList
} from "./catalog/CatalogSeriesList"
import {
  CatalogDomainsCard,
  CatalogSeriesDetail,
  type CatalogTableRow
} from "./catalog/CatalogSeriesDetail"
import { CatalogDomainDrawer } from "./catalog/CatalogDomainDrawer"

export function CatalogWorkspace() {
  const {
    locale,
    activeCatalogSeries,
    setActiveCatalogSeries,
    openSeriesProvenance,
    openGlossary,
    setPage
  } = useTerminal()
  const isId = locale === "id"
  const [category, setCategory] = useState<CategoryFilter>("ALL")
  const [freqFilter, setFreqFilter] = useState<string>("ALL")
  const [search, setSearch] = useState("")
  const [inspectedDomain, setInspectedDomain] = useState<WatchCatalogDomainItem | null>(null)
  const [userPickedSeries, setUserPickedSeries] = useState(false)

  const catalogQuery = useQuery({
    queryKey: ["watch", "catalog"],
    queryFn: watchApi.catalog
  })

  const catalog = catalogQuery.data ?? null

  const allItems = useMemo(() => {
    if (!catalog) return []
    return catalog.groups.flatMap((g) =>
      g.items.map((item) => ({
        ...item,
        category: resolveCatalogItemCategory(item, g.category),
        groupLabelId: g.labelId,
        groupLabelEn: g.labelEn
      }))
    )
  }, [catalog])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allItems.filter((item) => {
      if (category !== "ALL" && item.category !== category) return false
      if (freqFilter !== "ALL" && item.freq.toUpperCase() !== freqFilter) return false
      if (q) {
        return (
          item.seriesId.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.primarySource.toLowerCase().includes(q) ||
          item.block.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [allItems, category, freqFilter, search])

  const selectedSeriesId = useMemo(() => {
    if (activeCatalogSeries && allItems.some((i) => i.seriesId === activeCatalogSeries)) {
      return activeCatalogSeries
    }
    if (!userPickedSeries && allItems.some((i) => i.seriesId === "FRED:DFII10")) {
      return "FRED:DFII10"
    }
    return filteredItems[0]?.seriesId ?? allItems[0]?.seriesId ?? "FRED:DFII10"
  }, [activeCatalogSeries, allItems, filteredItems, userPickedSeries])

  const selectedItem: WatchCatalogSeriesItem | null = useMemo(
    () => allItems.find((i) => i.seriesId === selectedSeriesId) ?? null,
    [allItems, selectedSeriesId]
  )

  const isBenchmarkSelected = (BENCHMARK_OVERLAY_IDS as readonly string[]).includes(selectedSeriesId)

  const selectedSeriesQuery = useQuery({
    queryKey: ["watch", "series-batch", "catalog-series", selectedSeriesId],
    queryFn: () => watchApi.seriesBatch([selectedSeriesId], "MAX"),
    enabled: Boolean(selectedSeriesId) && !isBenchmarkSelected
  })

  const benchmarksQuery = useQuery({
    queryKey: ["watch", "series-batch", "catalog-benchmarks"],
    queryFn: () => watchApi.seriesBatch(BENCHMARK_OVERLAY_IDS, "MAX"),
    staleTime: 10 * 60_000
  })

  const activeSeriesQuery = isBenchmarkSelected ? benchmarksQuery : selectedSeriesQuery
  const isSeriesPending = activeSeriesQuery.isPending || (activeSeriesQuery.isFetching && !activeSeriesQuery.data)
  const selectedPoints =
    (isBenchmarkSelected
      ? benchmarksQuery.data?.series[selectedSeriesId]?.points
      : selectedSeriesQuery.data?.series[selectedSeriesId]?.points) ?? []

  const selectedGuide = useMemo(
    () =>
      getSeriesBeginnerGuide(selectedSeriesId, {
        name: selectedItem?.name,
        block: selectedItem?.block,
        unit: selectedItem?.unit,
        freq: selectedItem?.freq
      }),
    [selectedSeriesId, selectedItem]
  )

  const overlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const map = benchmarksQuery.data?.series
    if (!map) return []
    const out: OverlaySeriesOption[] = []
    for (const id of BENCHMARK_OVERLAY_IDS) {
      if (id === selectedSeriesId) continue
      const entry = map[id]
      if (!entry || entry.points.length < 2) continue
      const cleanLabel = entry.meta?.name ? cleanSeriesDisplayName(entry.meta.name) : ""
      out.push({
        id,
        label: cleanLabel ? `${id} · ${cleanLabel.slice(0, 26)}` : id,
        unit: entry.meta?.unit ?? "",
        points: entry.points
      })
    }
    return out
  }, [benchmarksQuery.data?.series, selectedSeriesId])

  const verdictInput = useMemo(
    () =>
      buildSeriesVerdictInput({
        metricId: selectedSeriesId,
        label: selectedItem?.name ?? selectedSeriesId,
        unit: selectedItem?.unit ?? "",
        freq: selectedItem?.freq ?? "D",
        block: selectedItem?.block ?? "",
        points: selectedPoints,
        lang: locale,
        params: RESET_TO_DEFAULT
      }),
    [selectedSeriesId, selectedItem, selectedPoints, locale]
  )

  const tableRows = useMemo<CatalogTableRow[]>(
    () =>
      [...selectedPoints]
        .reverse()
        .slice(0, 120)
        .map(([ts, value]) => ({
          date: ts,
          series_id: selectedSeriesId,
          value,
          unit: selectedItem?.unit ?? ""
        })),
    [selectedPoints, selectedSeriesId, selectedItem?.unit]
  )

  return (
    <div className="space-y-4">
      <CatalogFilterHeader
        isId={isId}
        catalog={catalog}
        filteredCount={filteredItems.length}
        search={search}
        onSearchChange={setSearch}
        freqFilter={freqFilter}
        onFreqFilterChange={setFreqFilter}
        category={category}
        onCategoryChange={setCategory}
      />

      {catalogQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-[540px] lg:col-span-4" />
          <Skeleton className="h-[540px] lg:col-span-8" />
        </div>
      ) : catalogQuery.isError ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
          <div className="space-y-1">
            <div className="font-semibold text-[var(--semantic-loss)]">
              {isId ? "Gagal memuat katalog seri data" : "Failed to load data catalog"}
            </div>
            <div className="text-[var(--ink-secondary)]">
              {isId
                ? "Periksa koneksi API terminal lalu coba muat ulang."
                : "Check terminal API connectivity and retry."}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void catalogQuery.refetch()}>
            {isId ? "Coba Lagi" : "Retry"}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <CatalogSeriesList
            isId={isId}
            items={filteredItems}
            selectedSeriesId={selectedSeriesId}
            autoFollowSelected={userPickedSeries || Boolean(activeCatalogSeries && activeCatalogSeries !== "FRED:DFII10")}
            onSelectSeries={(sid) => {
              setUserPickedSeries(true)
              setActiveCatalogSeries(sid)
            }}
          />

          <CatalogSeriesDetail
            locale={locale}
            isId={isId}
            selectedSeriesId={selectedSeriesId}
            selectedItem={selectedItem}
            selectedPoints={selectedPoints}
            isSeriesLoading={isSeriesPending}
            isSeriesError={activeSeriesQuery.isError}
            onRetrySeries={() => void activeSeriesQuery.refetch()}
            selectedGuide={selectedGuide}
            overlayOptions={overlayOptions}
            verdictInput={verdictInput}
            tableRows={tableRows}
            onOpenSeriesProvenance={openSeriesProvenance}
            onOpenGlossary={openGlossary}
          />
        </div>
      )}

      {catalog && (
        <CatalogDomainsCard
          isId={isId}
          domains={catalog.domains}
          onInspectDomain={setInspectedDomain}
          onNavigatePage={setPage}
        />
      )}

      <CatalogDomainDrawer
        domain={inspectedDomain}
        isId={isId}
        onClose={() => setInspectedDomain(null)}
        onNavigatePage={setPage}
      />
    </div>
  )
}
