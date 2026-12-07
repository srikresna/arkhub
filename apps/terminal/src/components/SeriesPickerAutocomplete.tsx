import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { MagnifyingGlass, X } from "@phosphor-icons/react"
import { watchApi, type WatchCatalogSeriesItem } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

export type SeriesPickerDomainChip =
  | "ALL"
  | "PRICE"
  | "MACRO"
  | "PLUMBING"
  | "GLOBAL"
  | "CRYPTO"
  | "COMMODITIES"
  | "COT_CME"
  | "SIGNAL"

const DOMAIN_CHIPS: readonly {
  readonly id: SeriesPickerDomainChip
  readonly label: string
}[] = [
  { id: "ALL", label: "ALL" },
  { id: "PRICE", label: "PRICE" },
  { id: "MACRO", label: "MACRO" },
  { id: "PLUMBING", label: "PLUMBING" },
  { id: "GLOBAL", label: "GLOBAL" },
  { id: "CRYPTO", label: "CRYPTO" },
  { id: "COMMODITIES", label: "COMMODITIES" },
  { id: "COT_CME", label: "COT/CME" },
  { id: "SIGNAL", label: "SIGNAL" }
]

export interface CatalogPickerItem extends WatchCatalogSeriesItem {
  readonly category: string
}

function matchesDomainChip(item: CatalogPickerItem, chip: SeriesPickerDomainChip): boolean {
  if (chip === "ALL") return true
  const sid = item.seriesId.toUpperCase()
  const cat = item.category.toUpperCase()
  if (chip === "PRICE") return sid.startsWith("PRICE:") || cat === "PRICE"
  if (chip === "SIGNAL") return sid.startsWith("SIGNAL:") || cat === "SIGNAL"
  if (chip === "CRYPTO") {
    return (
      cat === "CRYPTO_INST" ||
      sid.startsWith("DERIBIT:") ||
      sid.startsWith("STABLE:") ||
      sid.startsWith("ONCHAIN:")
    )
  }
  if (chip === "COMMODITIES") {
    return (
      cat === "COMMODITIES" ||
      sid.startsWith("COMEX:") ||
      sid.startsWith("EIA:") ||
      sid.startsWith("LME:")
    )
  }
  if (chip === "COT_CME") {
    return (
      cat === "COT" ||
      cat === "DERIVATIVES" ||
      sid.startsWith("COT:") ||
      sid.startsWith("CME:") ||
      sid.startsWith("CBOE:")
    )
  }
  if (chip === "GLOBAL") {
    return (
      cat === "FX_XCCY" ||
      sid.startsWith("ECB:") ||
      sid.startsWith("MOF_BOJ:") ||
      sid.startsWith("TIC:") ||
      sid.startsWith("IMF:") ||
      sid.startsWith("GLOBAL:") ||
      sid.startsWith("XCCY:") ||
      sid.startsWith("EODHD:GBOND_")
    )
  }
  if (chip === "PLUMBING") {
    return (
      cat === "PLUMBING" ||
      cat === "LIQUIDITY" ||
      sid.startsWith("OFR:") ||
      sid.startsWith("PD:") ||
      sid.startsWith("NYFED:") ||
      sid.startsWith("FISCAL:")
    )
  }
  return (
    cat === "MACRO" ||
    cat === "RISK" ||
    cat === "BREADTH" ||
    sid.startsWith("FRED:") ||
    sid.startsWith("CLEVE:") ||
    sid.startsWith("PHILLY:") ||
    sid.startsWith("GEO:")
  )
}

export interface SeriesPickerAutocompleteProps {
  readonly mode?: "single" | "multi" | "insert"
  readonly value?: string
  readonly selectedIds?: readonly string[]
  readonly onSelect?: (seriesId: string, item?: CatalogPickerItem) => void
  readonly onChangeSelected?: (ids: string[]) => void
  readonly placeholder?: string
  readonly isId?: boolean
  readonly maxItems?: number
  readonly compact?: boolean
  readonly className?: string
}

export function SeriesPickerAutocomplete({
  mode = "single",
  value = "",
  selectedIds = [],
  onSelect,
  onChangeSelected,
  placeholder,
  isId = false,
  maxItems = 50,
  compact = false,
  className
}: SeriesPickerAutocompleteProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [chip, setChip] = useState<SeriesPickerDomainChip>("ALL")
  const [activeIdx, setActiveIdx] = useState(0)

  const catalogQuery = useQuery({
    queryKey: ["watch", "catalog"],
    queryFn: watchApi.catalog,
    staleTime: 10 * 60_000
  })

  const allItems = useMemo<readonly CatalogPickerItem[]>(() => {
    const groups = catalogQuery.data?.groups ?? []
    return groups.flatMap((g) =>
      g.items.map((item) => ({
        ...item,
        category: g.category
      }))
    )
  }, [catalogQuery.data])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches: CatalogPickerItem[] = []
    for (const item of allItems) {
      if (!matchesDomainChip(item, chip)) continue
      if (mode === "multi" && selectedSet.has(item.seriesId)) continue
      if (q) {
        const hit =
          item.seriesId.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.primarySource.toLowerCase().includes(q) ||
          item.block.toLowerCase().includes(q)
        if (!hit) continue
      }
      matches.push(item)
      if (matches.length >= 40) break
    }
    return matches
  }, [allItems, chip, mode, query, selectedSet])

  useEffect(() => {
    setActiveIdx(0)
  }, [query, chip, open])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [open])

  const handleChoose = (item: CatalogPickerItem) => {
    if (mode === "multi") {
      if (selectedIds.length < maxItems && !selectedSet.has(item.seriesId)) {
        onChangeSelected?.([...selectedIds, item.seriesId])
      }
      setQuery("")
      return
    }
    onSelect?.(item.seriesId, item)
    setQuery("")
    setOpen(false)
  }

  const clampedIdx = filtered.length > 0 ? Math.min(activeIdx, filtered.length - 1) : -1
  const displayValue = open ? query : mode === "single" ? value : query
  const defaultPlaceholder =
    mode === "insert"
      ? isId
        ? "Sisipkan seri (900+ katalog)..."
        : "Insert series token (900+ catalog)..."
      : mode === "multi"
        ? isId
          ? "Tambah seri ke ekspor..."
          : "Add series to export..."
        : isId
          ? "Cari 900+ seri..."
          : "Search 900+ series..."

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {mode === "multi" && selectedIds.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {selectedIds.map((sid) => (
            <span
              key={sid}
              className="font-mono-num inline-flex items-center gap-1 rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/30 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
            >
              <span>{sid}</span>
              <button
                type="button"
                aria-label={`Remove ${sid}`}
                onClick={() => onChangeSelected?.(selectedIds.filter((x) => x !== sid))}
                className="cursor-pointer text-[var(--ink-muted)] hover:text-[var(--semantic-loss)]"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative flex items-center">
        <MagnifyingGlass
          size={13}
          className="pointer-events-none absolute left-2.5 text-[var(--ink-muted)]"
        />
        <input
          type="text"
          value={displayValue}
          onFocus={() => {
            setOpen(true)
            setQuery("")
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!open) setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false)
              return
            }
            if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
              setOpen(true)
              return
            }
            if (e.key === "ArrowDown" && filtered.length > 0) {
              e.preventDefault()
              setActiveIdx((prev) => (prev + 1) % filtered.length)
            } else if (e.key === "ArrowUp" && filtered.length > 0) {
              e.preventDefault()
              setActiveIdx((prev) => (prev - 1 + filtered.length) % filtered.length)
            } else if (e.key === "Enter" && clampedIdx >= 0 && filtered[clampedIdx]) {
              e.preventDefault()
              handleChoose(filtered[clampedIdx])
            }
          }}
          placeholder={placeholder ?? defaultPlaceholder}
          className={cn(
            "font-mono-num w-full rounded-[4px] border border-border bg-card pr-2 pl-7 text-xs text-foreground transition-colors focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]",
            compact ? "h-8" : "h-9"
          )}
        />
      </div>

      {open && (
        <div className="floating-layer absolute left-0 right-0 z-50 mt-1 w-full rounded-[6px] border border-[var(--border-strong)] bg-card p-2 shadow-xl sm:min-w-[300px]">
          <div className="mb-1.5 flex flex-wrap gap-1 border-b border-border/70 pb-1.5">
            {DOMAIN_CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setChip(c.id)}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] border px-2 py-1 text-[10px] font-semibold uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] sm:px-1.5 sm:py-0.5 sm:text-[9px]",
                  chip === c.id
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-muted)] hover:text-foreground"
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-[var(--ink-muted)]">
                {allItems.length === 0
                  ? isId
                    ? "Memuat katalog seri..."
                    : "Loading series catalog..."
                  : isId
                    ? "Tidak ada seri yang cocok."
                    : "No matching series."}
              </div>
            ) : (
              <div className="space-y-0.5">
                {filtered.map((item, idx) => (
                  <button
                    key={item.seriesId}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleChoose(item)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11px] transition-colors",
                      idx === clampedIdx
                        ? "bg-[var(--accent-phi-soft)]/55 text-foreground"
                        : "hover:bg-secondary/70"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono-num truncate font-semibold text-[var(--accent-phi)]">
                        {item.seriesId}
                      </div>
                      <div className="truncate text-[10px] text-[var(--ink-secondary)]">
                        {item.name}
                      </div>
                    </div>
                    <div className="font-mono-num shrink-0 text-right text-[10px]">
                      <div className="font-semibold text-foreground">
                        {item.latestValue !== null ? formatNumber(item.latestValue, 2) : "—"}
                        {item.unit ? ` ${item.unit}` : ""}
                      </div>
                      <div className="text-[9px] text-[var(--ink-muted)]">
                        {item.freq} · {item.primarySource}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
