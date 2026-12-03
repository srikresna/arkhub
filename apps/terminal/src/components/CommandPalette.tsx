import { useMemo, useState } from "react"
import { ArrowSquareOut, MagnifyingGlass } from "@phosphor-icons/react"
import { getWatchGlossaryList } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { ALL_NAV_ITEMS, buildWikiUrl } from "@/lib/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"

interface CommandPaletteProps {
  readonly assets: readonly { readonly symbol: string; readonly verdict: string }[]
}

export function CommandPalette({ assets }: CommandPaletteProps) {
  const {
    commandOpen,
    setCommandOpen,
    setPage,
    openAssetDeepDive,
    openGlossary,
    locale
  } = useTerminal()
  const [query, setQuery] = useState("")
  const isId = locale === "id"

  const glossary = useMemo(() => getWatchGlossaryList(), [])
  const q = query.trim().toLowerCase()

  const filteredAssets = useMemo(
    () => assets.filter((a) => !q || a.symbol.toLowerCase().includes(q)).slice(0, 14),
    [assets, q]
  )
  const filteredPages = useMemo(
    () =>
      ALL_NAV_ITEMS.filter(
        (item) =>
          !q ||
          item.labelId.toLowerCase().includes(q) ||
          item.labelEn.toLowerCase().includes(q) ||
          item.subtitleId.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q)
      ).slice(0, 10),
    [q]
  )
  const filteredGlossary = useMemo(
    () =>
      glossary
        .filter(
          (g) =>
            !q ||
            g.titleId.toLowerCase().includes(q) ||
            g.titleEn.toLowerCase().includes(q) ||
            g.key.toLowerCase().includes(q)
        )
        .slice(0, 6),
    [glossary, q]
  )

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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isId
                  ? "Cari 14 aset (XAUUSD, BTCUSD), halaman data (COT, Kurva, Likuiditas), atau glosarium..."
                  : "Search 14 assets (XAUUSD, BTCUSD), data pages (COT, Curve, Liquidity), or glossary..."
              }
              className="border-0 bg-transparent px-0 focus-visible:ring-0"
            />
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-96">
          <div className="space-y-4 p-4 text-xs">
            {filteredAssets.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Bedah Aset (14 Aset)" : "Asset Deep Dive (14 Assets)"}
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {filteredAssets.map((a) => (
                    <button
                      key={a.symbol}
                      type="button"
                      onClick={() => {
                        openAssetDeepDive(a.symbol)
                        setCommandOpen(false)
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-1.5 text-left transition-colors hover:border-[var(--border-strong)]"
                    >
                      <span className="font-mono-num font-semibold">{a.symbol}</span>
                      <Badge
                        variant={
                          a.verdict === "TAILWIND"
                            ? "profit"
                            : a.verdict === "HEADWIND"
                              ? "loss"
                              : "warn"
                        }
                      >
                        {a.verdict}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredPages.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Halaman Data (Umum → Khusus)" : "Data Pages (Broad → Specific)"}
                </div>
                <div className="space-y-1">
                  {filteredPages.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setPage(item.id)
                        setCommandOpen(false)
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary px-2.5 py-1.5 text-left transition-colors hover:border-[var(--border-strong)]"
                    >
                      <span className="font-medium text-foreground">
                        {isId ? item.labelId : item.labelEn}
                      </span>
                      <span className="truncate text-[10px] text-[var(--ink-muted)]">
                        {isId ? item.subtitleId : item.subtitleEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredGlossary.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Glosarium & Rumus" : "Glossary & Formulas"}
                </div>
                <div className="space-y-1">
                  {filteredGlossary.map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => {
                        setCommandOpen(false)
                        openGlossary(g.key)
                      }}
                      className="block w-full cursor-pointer rounded-[4px] border border-border bg-secondary px-2.5 py-1.5 text-left transition-colors hover:border-[var(--border-strong)]"
                    >
                      {isId ? g.titleId : g.titleEn}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-border pt-2">
              <a
                href={buildWikiUrl("/")}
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
