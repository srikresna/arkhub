import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  Database,
  GitBranch,
  MagnifyingGlass
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type WatchCatalogSeriesItem } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { buildWikiUrl, type PageId } from "@/lib/navigation"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { cn } from "@/lib/utils"
import { RichMetricChart, type OverlaySeriesOption } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { PresetControlBar } from "@/components/PresetControlBar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"

type CategoryFilter = "ALL" | "MACRO" | "LIQUIDITY" | "RISK" | "PRICE" | "BREADTH" | "OTHER"

const CATEGORY_TABS: readonly { readonly id: CategoryFilter; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "ALL", labelId: "Semua", labelEn: "All" },
  { id: "MACRO", labelId: "Makro", labelEn: "Macro" },
  { id: "LIQUIDITY", labelId: "Likuiditas", labelEn: "Liquidity" },
  { id: "RISK", labelId: "Kredit & Risiko", labelEn: "Credit & Risk" },
  { id: "PRICE", labelId: "Harga 14 Aset", labelEn: "14 Asset Prices" },
  { id: "BREADTH", labelId: "Breadth", labelEn: "Breadth" },
  { id: "OTHER", labelId: "Lainnya", labelEn: "Other" }
]

const BENCHMARK_OVERLAY_IDS = [
  "FRED:DFII10",
  "FRED:DTWEXBGS",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "PRICE:XAUUSD",
  "PRICE:ES1",
  "PRICE:BTCUSD"
] as const

const DOMAIN_TO_PAGE: Readonly<Record<string, PageId>> = {
  cot: "flow_cot",
  futures_flow: "flow_cme",
  etf_flows: "flow_etf",
  finra: "flow_equity",
  insider: "flow_equity",
  crypto_deriv: "flow_crypto",
  calendar: "events_calendar",
  news: "events_news",
  soma: "liq_global",
  fiscal: "liq_fiscal"
}

export function CatalogWorkspace() {
  const {
    locale,
    calcParams,
    activeCatalogSeries,
    setActiveCatalogSeries,
    openSeriesProvenance,
    setPage
  } = useTerminal()
  const isId = locale === "id"
  const [category, setCategory] = useState<CategoryFilter>("ALL")
  const [freqFilter, setFreqFilter] = useState<string>("ALL")
  const [search, setSearch] = useState("")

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
        category: g.category,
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
    return filteredItems[0]?.seriesId ?? allItems[0]?.seriesId ?? "FRED:DFII10"
  }, [activeCatalogSeries, allItems, filteredItems])

  const selectedItem: WatchCatalogSeriesItem | null = useMemo(
    () => allItems.find((i) => i.seriesId === selectedSeriesId) ?? null,
    [allItems, selectedSeriesId]
  )

  const batchIds = useMemo(() => {
    const set = new Set<string>([selectedSeriesId])
    for (const id of BENCHMARK_OVERLAY_IDS) {
      if (set.size < 10) set.add(id)
    }
    return Array.from(set)
  }, [selectedSeriesId])

  const batchQuery = useQuery({
    queryKey: ["watch", "series-batch", "catalog", selectedSeriesId],
    queryFn: () => watchApi.seriesBatch(batchIds, "MAX"),
    enabled: Boolean(selectedSeriesId)
  })

  const selectedPoints = batchQuery.data?.series[selectedSeriesId]?.points ?? []

  const overlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const map = batchQuery.data?.series
    if (!map) return []
    const out: OverlaySeriesOption[] = []
    for (const id of BENCHMARK_OVERLAY_IDS) {
      if (id === selectedSeriesId) continue
      const entry = map[id]
      if (!entry || entry.points.length < 2) continue
      out.push({
        id,
        label: entry.meta?.name ? `${id} · ${entry.meta.name.slice(0, 26)}` : id,
        unit: entry.meta?.unit ?? "",
        points: entry.points
      })
    }
    return out
  }, [batchQuery.data?.series, selectedSeriesId])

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
        params: calcParams
      }),
    [selectedSeriesId, selectedItem, selectedPoints, locale, calcParams]
  )

  const tableRows = useMemo(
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
      <PresetControlBar compact />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Total Seri Katalog" : "Total Catalog Series"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-foreground">
            {catalog?.totalSeries ?? "—"}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            {catalog ? `${catalog.totalWithData} ${isId ? "aktif berisi data" : "with observations"}` : "—"}
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Aset EOD Tersinkron" : "Synced EOD Assets"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--accent-phi)]">
            {catalog?.totalAssets ?? 14}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            PRICE:* · FMP / EODHD / Yahoo
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Domain Flow & Intel" : "Flow & Intel Domains"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-foreground">
            {catalog?.totalDomains ?? "—"}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            COT · CME · ETF · FINRA · OKX · News
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Hasil Filter Saat Ini" : "Matching Series"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--semantic-profit)]">
            {filteredItems.length}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            {isId ? "Klik seri untuk grafik & verdict" : "Click any series for chart & verdict"}
          </div>
        </Card>
      </div>

      <Card className="space-y-2.5 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <MagnifyingGlass
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isId
                  ? "Cari seri (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED, BREADTH...)"
                  : "Search series (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED, BREADTH...)"
              }
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {["ALL", "D", "W", "M", "Q"].map((fr) => (
              <button
                key={fr}
                type="button"
                onClick={() => setFreqFilter(fr)}
                className={cn(
                  "font-mono-num h-8 cursor-pointer rounded-[4px] border px-2 text-[11px]",
                  freqFilter === fr
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {fr === "ALL" ? (isId ? "Semua Frek" : "All Freq") : fr}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px]",
                category === tab.id
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {isId ? tab.labelId : tab.labelEn}
            </button>
          ))}
        </div>
      </Card>

      {catalogQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-[540px] lg:col-span-4" />
          <Skeleton className="h-[540px] lg:col-span-8" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Database size={14} className="text-[var(--accent-phi)]" />
                <span>{isId ? "Daftar Seri Data" : "Series Directory"}</span>
              </div>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {filteredItems.length}
              </span>
            </div>

            <ScrollArea className="h-[560px]">
              <div className="divide-y divide-border/70">
                {filteredItems.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Tidak ada seri cocok dengan filter." : "No series match your filter."}
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const active = item.seriesId === selectedSeriesId
                    return (
                      <button
                        key={item.seriesId}
                        type="button"
                        onClick={() => setActiveCatalogSeries(item.seriesId)}
                        className={cn(
                          "block w-full cursor-pointer px-3.5 py-2.5 text-left transition-colors",
                          active
                            ? "bg-[var(--accent-phi-soft)]/55"
                            : "hover:bg-secondary/50"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "font-mono-num truncate text-[11px] font-semibold",
                              active ? "text-[var(--accent-phi)]" : "text-foreground"
                            )}
                          >
                            {item.seriesId}
                          </span>
                          <span className="font-mono-num shrink-0 text-[11px] font-semibold text-foreground">
                            {item.latestValue !== null ? formatNumber(item.latestValue, 2) : "—"}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[var(--ink-secondary)]">
                          {item.name}
                        </div>
                        <div className="font-mono-num mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                          <span>
                            {item.block} · {item.freq} · {item.primarySource}
                          </span>
                          <span>{item.latestTs ?? "—"}</span>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </Card>

          <div className="space-y-3 lg:col-span-8">
            <RichMetricChart
              title={selectedItem?.name ?? selectedSeriesId}
              subtitle={
                selectedItem
                  ? `${selectedItem.block} · ${selectedItem.primarySource} · ${selectedItem.freq} · ${selectedItem.obsCount.toLocaleString("en-US")} obs`
                  : undefined
              }
              seriesId={selectedSeriesId}
              unit={selectedItem?.unit ?? ""}
              points={selectedPoints}
              defaultRange="1Y"
              overlayOptions={overlayOptions}
              wikiHref={buildWikiUrl("/governance/data-catalog/")}
              height={320}
            />

            <LiveVerdictBanner
              input={verdictInput}
              label={
                isId
                  ? `Kesimpulan Live · ${selectedSeriesId}`
                  : `Live Verdict · ${selectedSeriesId}`
              }
            />

            <CollapsibleDeepDive
              title={
                isId
                  ? `Tabel Observasi Mentah · ${selectedSeriesId}`
                  : `Raw Observations Table · ${selectedSeriesId}`
              }
              badge={`${selectedPoints.length} obs`}
              csvFilename={selectedSeriesId}
              csvRows={tableRows}
              wikiHref={buildWikiUrl("/governance/data-catalog/")}
              isId={isId}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                    {selectedItem?.firstTs ? `Range: ${selectedItem.firstTs} → ${selectedItem.latestTs ?? "—"}` : ""}
                  </div>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => openSeriesProvenance(selectedSeriesId)}
                    className="gap-1"
                  >
                    <GitBranch size={12} />
                    <span>{isId ? "Audit Provenance L1→L4 & Vintage" : "Inspect L1→L4 & Vintage"}</span>
                  </Button>
                </div>

                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[var(--ink-muted)]">
                        <th className="py-1.5 pr-3">{isId ? "Tanggal" : "Date"}</th>
                        <th className="py-1.5 pr-3">{isId ? "Nilai" : "Value"}</th>
                        <th className="py-1.5">{isId ? "Unit" : "Unit"}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {tableRows.slice(0, 60).map((r) => (
                        <tr key={r.date} className="border-b border-border/60">
                          <td className="py-1.5 pr-3">{r.date}</td>
                          <td className="py-1.5 pr-3 font-semibold">{formatNumber(r.value, 4)}</td>
                          <td className="py-1.5 text-[var(--ink-muted)]">{r.unit || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </CollapsibleDeepDive>
          </div>
        </div>
      )}

      {catalog && catalog.domains.length > 0 && (
        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground uppercase">
              {isId ? "Domain Data Institusi & Intelijen Terkoleksi" : "Collected Institutional Flow & Intel Domains"}
            </h3>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {catalog.domains.length} domains
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {catalog.domains.map((dom) => {
              const target = DOMAIN_TO_PAGE[dom.domain]
              return (
                <button
                  key={dom.domain}
                  type="button"
                  onClick={() => target && setPage(target)}
                  className="flex cursor-pointer flex-col justify-between rounded-[5px] border border-border bg-secondary/35 p-3 text-left transition-colors hover:border-[var(--accent-phi)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {isId ? dom.labelId : dom.labelEn}
                    </span>
                    <Badge variant="outline">{dom.category}</Badge>
                  </div>
                  <div className="font-mono-num mt-2 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                    <span>
                      {dom.rowCount.toLocaleString("en-US")} rows · {dom.entityCount} ent
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[var(--accent-phi)]">
                      {dom.latestTs ?? "—"}
                      {target && <ArrowRight size={10} />}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </Card>
      )}
    </div>
  )
}
