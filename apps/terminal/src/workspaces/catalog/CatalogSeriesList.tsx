import { Database, MagnifyingGlass } from "@phosphor-icons/react"
import type { WatchCatalogResponse, WatchCatalogSeriesItem } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  CATEGORY_TABS,
  getSeriesSummary,
  type CategoryFilter
} from "./catalogMetadata"

interface CatalogFilterHeaderProps {
  readonly isId: boolean
  readonly catalog: WatchCatalogResponse | null
  readonly filteredCount: number
  readonly search: string
  readonly onSearchChange: (val: string) => void
  readonly freqFilter: string
  readonly onFreqFilterChange: (val: string) => void
  readonly category: CategoryFilter
  readonly onCategoryChange: (val: CategoryFilter) => void
}

export function CatalogFilterHeader({
  isId,
  catalog,
  filteredCount,
  search,
  onSearchChange,
  freqFilter,
  onFreqFilterChange,
  category,
  onCategoryChange
}: CatalogFilterHeaderProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Total Seri Katalog" : "Total Catalog Series"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-foreground">
            {catalog?.totalSeries ?? "—"}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            {catalog
              ? `${catalog.totalWithData} ${isId ? "aktif berisi data" : "with observations"}`
              : "—"}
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
            {filteredCount}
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
              onChange={(e) => onSearchChange(e.target.value)}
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
                onClick={() => onFreqFilterChange(fr)}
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
              onClick={() => onCategoryChange(tab.id)}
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
    </>
  )
}

interface CatalogSeriesListProps {
  readonly isId: boolean
  readonly items: readonly WatchCatalogSeriesItem[]
  readonly selectedSeriesId: string
  readonly onSelectSeries: (seriesId: string) => void
}

export function CatalogSeriesList({
  isId,
  items,
  selectedSeriesId,
  onSelectSeries
}: CatalogSeriesListProps) {
  return (
    <Card className="overflow-hidden lg:col-span-4">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Database size={14} className="text-[var(--accent-phi)]" />
          <span>{isId ? "Daftar Seri Data" : "Series Directory"}</span>
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{items.length}</span>
      </div>

      <ScrollArea className="h-[560px]">
        <div className="divide-y divide-border/70">
          {items.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--ink-muted)]">
              {isId ? "Tidak ada seri cocok dengan filter." : "No series match your filter."}
            </div>
          ) : (
            items.map((item) => {
              const active = item.seriesId === selectedSeriesId
              return (
                <button
                  key={item.seriesId}
                  type="button"
                  onClick={() => onSelectSeries(item.seriesId)}
                  className={cn(
                    "block w-full cursor-pointer px-3.5 py-2.5 text-left transition-colors",
                    active ? "bg-[var(--accent-phi-soft)]/55" : "hover:bg-secondary/50"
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
                  <div className="mt-0.5 truncate text-[11px] font-medium text-foreground">
                    {item.name}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-[10px] text-[var(--ink-secondary)]">
                    {getSeriesSummary(item, isId)}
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
  )
}
