import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowSquareOut, MagnifyingGlass } from "@phosphor-icons/react"
import { getWatchGlossaryList } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { humanizeStatusToken } from "@/lib/format"
import {
  ALL_NAV_ITEMS,
  buildWikiUrl,
  isPageVisibleInUiMode,
  type NavLeafItem,
  type PageId
} from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"

export interface CommandPaletteAssetItem {
  readonly symbol: string
  readonly name?: string
  readonly verdict: string
}

const ASSET_SEARCH_ALIASES: Readonly<Record<string, string>> = {
  XAUUSD: "gold emas",
  XAGUSD: "silver perak",
  HG1: "copper tembaga",
  CL1: "wti crude oil minyak",
  BZ1: "brent crude oil minyak",
  ES1: "s&p 500 spx us500 saham",
  NQ1: "nasdaq tech",
  YM1: "dow jones",
  BTCUSD: "bitcoin kripto crypto",
  ETHUSD: "ethereum ether kripto crypto",
  DXY: "us dollar index dolar",
  EURUSD: "euro eur usd",
  GBPUSD: "british pound sterling cable gbp usd",
  USDJPY: "japanese yen usd jpy",
  AUDUSD: "australian dollar aussie aud usd",
  USDCAD: "canadian dollar loonie usd cad",
  USDCHF: "swiss franc swissy usd chf",
  NZDUSD: "new zealand dollar kiwi nzd usd"
}

export function filterCommandPaletteAssets(
  assets: readonly CommandPaletteAssetItem[],
  rawQuery: string
): readonly CommandPaletteAssetItem[] {
  const q = rawQuery.trim().toLowerCase()
  if (!q) return assets
  return assets.filter((a) => {
    const sym = a.symbol.toLowerCase()
    const name = (a.name ?? "").toLowerCase()
    const alias = ASSET_SEARCH_ALIASES[a.symbol.toUpperCase()] ?? ""
    return sym.includes(q) || name.includes(q) || alias.includes(q)
  })
}

export function filterCommandPalettePages(
  uiMode: "beginner" | "quant",
  rawQuery: string
): readonly NavLeafItem[] {
  const q = rawQuery.trim().toLowerCase()
  return ALL_NAV_ITEMS.filter(
    (item) =>
      isPageVisibleInUiMode(item.id, uiMode) &&
      (!q ||
        item.labelId.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        item.subtitleId.toLowerCase().includes(q) ||
        item.subtitleEn.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q))
  ).slice(0, 10)
}

interface CommandPaletteProps {
  readonly assets: readonly CommandPaletteAssetItem[]
}

type CommandItem =
  | { readonly id: string; readonly kind: "asset"; readonly symbol: string }
  | { readonly id: string; readonly kind: "page"; readonly pageId: PageId }
  | { readonly id: string; readonly kind: "glossary"; readonly key: string }

export function CommandPalette({ assets }: CommandPaletteProps) {
  const {
    commandOpen,
    setCommandOpen,
    setPage,
    openAssetDeepDive,
    openGlossary,
    locale,
    uiMode
  } = useTerminal()
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const listboxRef = useRef<HTMLDivElement>(null)
  const isId = locale === "id"

  const glossary = useMemo(() => getWatchGlossaryList(), [])
  const q = query.trim().toLowerCase()

  const filteredAssets = useMemo(
    () => filterCommandPaletteAssets(assets, q),
    [assets, q]
  )
  const filteredPages = useMemo(
    () => filterCommandPalettePages(uiMode, q),
    [q, uiMode]
  )
  const filteredGlossary = useMemo(
    () =>
      glossary
        .filter(
          (g) =>
            !q ||
            g.titleId.toLowerCase().includes(q) ||
            g.titleEn.toLowerCase().includes(q) ||
            (g.plainId ?? "").toLowerCase().includes(q) ||
            (g.plainEn ?? "").toLowerCase().includes(q) ||
            g.key.toLowerCase().includes(q)
        )
        .slice(0, 12),
    [glossary, q]
  )

  const flatItems = useMemo<readonly CommandItem[]>(() => {
    const items: CommandItem[] = []
    for (const a of filteredAssets) {
      items.push({ id: `cmd-asset-${a.symbol}`, kind: "asset", symbol: a.symbol })
    }
    for (const p of filteredPages) {
      items.push({ id: `cmd-page-${p.id}`, kind: "page", pageId: p.id })
    }
    for (const g of filteredGlossary) {
      items.push({ id: `cmd-glossary-${g.key}`, kind: "glossary", key: g.key })
    }
    return items
  }, [filteredAssets, filteredPages, filteredGlossary])

  useEffect(() => {
    setActiveIndex(0)
  }, [q, commandOpen])

  const clampedIndex = flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : -1
  const activeItem = clampedIndex >= 0 ? flatItems[clampedIndex] : null

  useEffect(() => {
    if (!activeItem || !listboxRef.current) return
    const el = listboxRef.current.querySelector<HTMLElement>(`[id="${CSS.escape(activeItem.id)}"]`)
    el?.scrollIntoView({ block: "nearest" })
  }, [activeItem])

  const executeItem = (item: CommandItem) => {
    if (item.kind === "asset") {
      openAssetDeepDive(item.symbol)
      setCommandOpen(false)
    } else if (item.kind === "page") {
      setPage(item.pageId)
      setCommandOpen(false)
    } else {
      setCommandOpen(false)
      openGlossary(item.key)
    }
  }

  const hasMatches = flatItems.length > 0

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent className="max-w-xl p-0">
        <DialogHeader className="border-b border-border px-4 py-3 pr-12">
          <DialogTitle className="sr-only">
            {isId ? "Navigasi Cepat" : "Quick Command"}
          </DialogTitle>
          <div className="flex items-center gap-2">
            <MagnifyingGlass size={16} className="shrink-0 text-[var(--ink-muted)]" />
            <Input
              autoFocus
              role="combobox"
              aria-expanded={true}
              aria-controls="command-palette-listbox"
              aria-activedescendant={activeItem?.id}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (flatItems.length === 0) return
                if (e.key === "ArrowDown") {
                  e.preventDefault()
                  setActiveIndex((prev) => (prev + 1) % flatItems.length)
                } else if (e.key === "ArrowUp") {
                  e.preventDefault()
                  setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length)
                } else if (e.key === "Enter" && activeItem) {
                  e.preventDefault()
                  executeItem(activeItem)
                }
              }}
              placeholder={
                uiMode === "beginner"
                  ? isId
                    ? `Cari ${assets.length || 39} aset (XAUUSD, BTCUSD), 5 menu harian, atau glosarium...`
                    : `Search ${assets.length || 39} assets (XAUUSD, BTCUSD), 5 core pages, or glossary...`
                  : isId
                    ? `Cari ${assets.length || 39} aset (XAUUSD, EURJPY, BTCUSD), halaman data (COT, Kurva, Likuiditas), atau glosarium...`
                    : `Search ${assets.length || 39} assets (XAUUSD, EURJPY, BTCUSD), data pages (COT, Curve, Liquidity), or glossary...`
              }
              className="border-0 bg-transparent px-1.5 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-0"
            />
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-96">
          <div
            ref={listboxRef}
            id="command-palette-listbox"
            role="listbox"
            aria-label={isId ? "Hasil pencarian" : "Search results"}
            className="space-y-4 p-4 text-xs"
          >
            {!hasMatches && (
              <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-8 text-center text-[var(--ink-muted)]">
                {isId
                  ? `Tidak ada hasil yang cocok untuk "${query.trim()}".`
                  : `No matches found for "${query.trim()}".`}
              </div>
            )}

            {filteredAssets.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? `Analisis Lengkap (${filteredAssets.length} Aset)`
                    : `Asset Analysis (${filteredAssets.length} Assets)`}
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {filteredAssets.map((a) => {
                    const itemId = `cmd-asset-${a.symbol}`
                    const isSelected = activeItem?.id === itemId
                    return (
                      <button
                        key={a.symbol}
                        id={itemId}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => executeItem({ id: itemId, kind: "asset", symbol: a.symbol })}
                        className={cn(
                          "flex cursor-pointer items-center justify-between rounded-[4px] border px-2.5 py-1.5 text-left transition-colors",
                          isSelected
                            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50 ring-1 ring-[var(--accent-phi)]/50"
                            : "border-border bg-secondary hover:border-[var(--border-strong)]"
                        )}
                      >
                        <div className="min-w-0 pr-1.5">
                          <div className="font-mono-num truncate font-semibold">{a.symbol}</div>
                          {a.name && (
                            <div className="truncate text-[10px] text-[var(--ink-muted)]">
                              {a.name}
                            </div>
                          )}
                        </div>
                        <Badge
                          variant={
                            a.verdict === "TAILWIND"
                              ? "profit"
                              : a.verdict === "HEADWIND"
                                ? "loss"
                                : "warn"
                          }
                        >
                          {humanizeStatusToken(a.verdict)}
                        </Badge>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {filteredPages.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Halaman Data (Umum → Khusus)" : "Data Pages (Broad → Specific)"}
                </div>
                <div className="space-y-1">
                  {filteredPages.map((item) => {
                    const itemId = `cmd-page-${item.id}`
                    const isSelected = activeItem?.id === itemId
                    return (
                      <button
                        key={item.id}
                        id={itemId}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => executeItem({ id: itemId, kind: "page", pageId: item.id })}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-2.5 py-1.5 text-left transition-colors",
                          isSelected
                            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50 ring-1 ring-[var(--accent-phi)]/50"
                            : "border-border bg-secondary hover:border-[var(--border-strong)]"
                        )}
                      >
                        <span className="font-medium text-foreground">
                          {isId ? item.labelId : item.labelEn}
                        </span>
                        <span className="truncate text-[10px] text-[var(--ink-muted)]">
                          {isId ? item.subtitleId : item.subtitleEn}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {filteredGlossary.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Glosarium & Rumus" : "Glossary & Formulas"}
                </div>
                <div className="space-y-1">
                  {filteredGlossary.map((g) => {
                    const itemId = `cmd-glossary-${g.key}`
                    const isSelected = activeItem?.id === itemId
                    return (
                      <button
                        key={g.key}
                        id={itemId}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => executeItem({ id: itemId, kind: "glossary", key: g.key })}
                        className={cn(
                          "block w-full cursor-pointer rounded-[4px] border px-2.5 py-1.5 text-left transition-colors",
                          isSelected
                            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50 ring-1 ring-[var(--accent-phi)]/50"
                            : "border-border bg-secondary hover:border-[var(--border-strong)]"
                        )}
                      >
                        {isId ? g.titleId : g.titleEn}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="border-t border-border pt-2">
              <a
                href={buildWikiUrl("/", locale)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-[4px] border border-border bg-secondary/50 px-2.5 py-2 text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
              >
                <span className="font-medium">
                  {isId ? "Buka Research Wiki & Dokumentasi Metodologi" : "Open Research Wiki & Methodology Docs"}
                </span>
                <ArrowSquareOut size={13} />
              </a>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}