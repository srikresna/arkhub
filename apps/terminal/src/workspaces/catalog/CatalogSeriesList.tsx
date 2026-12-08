import { useEffect, useState } from "react"
import { CaretLeft, CaretRight, Database, MagnifyingGlass } from "@phosphor-icons/react"
import type { WatchCatalogResponse, WatchCatalogSeriesItem } from "@/lib/api"
import { formatMetricValue } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  CATEGORY_TABS,
  cleanSeriesDisplayName,
  getSeriesSummary,
  type CategoryFilter
} from "./catalogMetadata"

const PAGE_SIZE = 48
const NON_FX_SIX_CHAR_RE = /^PRICE:(BTCUSD|ETHUSD|XAUUSD|XAGUSD)$/i
const FX_PAIR_PRICE_RE = /^PRICE:[A-Z]{6}$/i

export function formatCatalogSeriesValue(
  val: number,
  unit: string | null | undefined,
  seriesId: string
): string {
  if (!Number.isFinite(val)) return "—"
  const u = (unit ?? "").trim()
  if (/\bfraction\b/i.test(u) || (/^EODHD:CDS_/i.test(seriesId) && Math.abs(val) < 1)) {
    return `${(val * 10_000).toFixed(1)} bp`
  }
  if (FX_PAIR_PRICE_RE.test(seriesId) && !NON_FX_SIX_CHAR_RE.test(seriesId)) {
    const digits = Math.abs(val) < 20 ? 4 : 2
    return val.toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })
  }
  const decimals = Math.abs(val) > 0 && Math.abs(val) < 0.05 ? 4 : 2
  return formatMetricValue(val, {
    unit: u,
    decimals,
    seriesId
  })
}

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
  const numLocale = isId ? "id-ID" : "en-US"
  const formattedTotalSeries =
    typeof catalog?.totalSeries === "number"
      ? catalog.totalSeries.toLocaleString(numLocale)
      : "—"
  const formattedWithData =
    typeof catalog?.totalWithData === "number"
      ? catalog.totalWithData.toLocaleString(numLocale)
      : null
  const formattedFiltered = filteredCount.toLocaleString(numLocale)
  const searchPlaceholder =
    typeof catalog?.totalSeries === "number"
      ? isId
        ? `Cari di ${formattedTotalSeries} seri (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED...)`
        : `Search ${formattedTotalSeries} series (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED...)`
      : isId
        ? "Cari seri katalog (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED...)"
        : "Search catalog series (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED...)"

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Total Seri Katalog" : "Total Catalog Series"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-foreground">
            {formattedTotalSeries}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            {formattedWithData
              ? `${formattedWithData} ${isId ? "aktif berisi data" : "with observations"}`
              : "—"}
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Aset EOD Tersinkron" : "Synced EOD Assets"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--accent-phi)]">
            {catalog?.totalAssets ?? 39}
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
            {formattedFiltered}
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
              placeholder={searchPlaceholder}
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
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-8 sm:px-2",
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
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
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
  readonly autoFollowSelected?: boolean
  readonly onSelectSeries: (seriesId: string) => void
}

export function CatalogSeriesList({
  isId,
  items,
  selectedSeriesId,
  autoFollowSelected = false,
  onSelectSeries
}: CatalogSeriesListProps) {
  const [page, setPage] = useState(1)
  const [extraCount, setExtraCount] = useState(0)

  useEffect(() => {
    if (autoFollowSelected) {
      const idx = items.findIndex((item) => item.seriesId === selectedSeriesId)
      setPage(idx >= 0 ? Math.floor(idx / PAGE_SIZE) + 1 : 1)
    } else {
      setPage(1)
    }
    setExtraCount(0)
  }, [items, selectedSeriesId, autoFollowSelected])

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIdx = (safePage - 1) * PAGE_SIZE
  const endIdx = Math.min(items.length, startIdx + PAGE_SIZE + extraCount)
  const visibleItems = items.slice(startIdx, endIdx)
  const remainingAfterSlice = Math.max(0, items.length - endIdx)

  return (
    <Card className="overflow-hidden lg:col-span-4">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Database size={14} className="text-[var(--accent-phi)]" />
          <span>{isId ? "Daftar Seri Data" : "Series Directory"}</span>
        </div>
        <span className="font-mono-num whitespace-nowrap text-[10px] text-[var(--ink-muted)]">
          {items.length > 0 ? `${startIdx + 1}–${endIdx} / ${items.length}` : "0"}
        </span>
      </div>

      <ScrollArea className="h-[520px]">
        <div className="divide-y divide-border/70">
          {visibleItems.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--ink-muted)]">
              {isId ? "Tidak ada seri cocok dengan filter." : "No series match your filter."}
            </div>
          ) : (
            visibleItems.map((item) => {
              const active = item.seriesId === selectedSeriesId
              const cleanName = cleanSeriesDisplayName(item.name)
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
                    <span className="font-mono-num shrink-0 whitespace-nowrap text-[11px] font-semibold text-foreground">
                      {item.latestValue !== null
                        ? formatCatalogSeriesValue(item.latestValue, item.unit, item.seriesId)
                        : "—"}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-medium text-foreground">
                    {cleanName}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-[10px] text-[var(--ink-secondary)]">
                    {getSeriesSummary(item, isId)}
                  </div>
                  <div className="font-mono-num mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                    <span className="truncate">
                      {item.block} · {item.freq} · {item.primarySource}
                    </span>
                    <span className="shrink-0 whitespace-nowrap">{item.latestTs ?? "—"}</span>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </ScrollArea>

      {items.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/25 px-3 py-2">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1))
                setExtraCount(0)
              }}
              aria-label={isId ? "Halaman sebelumnya" : "Previous page"}
              className="min-h-[36px] gap-1 px-2 sm:min-h-7"
            >
              <CaretLeft size={12} />
              <span>{isId ? "Sebelumnya" : "Prev"}</span>
            </Button>
            <span className="font-mono-num px-1.5 text-[10px] whitespace-nowrap text-[var(--ink-secondary)]">
              {safePage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1))
                setExtraCount(0)
              }}
              aria-label={isId ? "Halaman berikutnya" : "Next page"}
              className="min-h-[36px] gap-1 px-2 sm:min-h-7"
            >
              <span>{isId ? "Berikutnya" : "Next"}</span>
              <CaretRight size={12} />
            </Button>
          </div>
          {remainingAfterSlice > 0 && (
            <Button
              type="button"
              variant="phi"
              size="xs"
              onClick={() => setExtraCount((c) => c + PAGE_SIZE)}
              className="min-h-[36px] text-[10px] sm:min-h-7"
            >
              {isId
                ? `Muat +${Math.min(PAGE_SIZE, remainingAfterSlice)}`
                : `Show +${Math.min(PAGE_SIZE, remainingAfterSlice)} more`}
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
