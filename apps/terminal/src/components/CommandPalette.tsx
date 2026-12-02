import { useMemo, useState } from "react"
import { MagnifyingGlass } from "@phosphor-icons/react"
import { getWatchGlossaryList } from "@phark/shared"
import { useTerminal, type WorkspaceId } from "@/context/TerminalContext"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"

interface CommandPaletteProps {
  readonly assets: readonly { readonly symbol: string; readonly verdict: string }[]
}

const WORKSPACES: readonly { readonly id: WorkspaceId; readonly label: string }[] = [
  { id: "IMPACT", label: "IMPACT — Cross-Asset Macro & Flow Compass" },
  { id: "MACRO", label: "MACRO — 6-Chapter Top-Down Macro Intelligence" },
  { id: "FLOW", label: "FLOW — COT, CME Futures, FINRA, ETF, Crypto & Insider" },
  { id: "INTEL", label: "INTEL — AI News Sentiment Radar & Macro Calendar" },
  { id: "RESEARCH", label: "RESEARCH — Glass-Box Wiki, Model Registry, PIT Backtest & Decisions" },
  { id: "AUDIT", label: "AUDIT — CQRS Pipeline Health & System Alerts" }
]

export function CommandPalette({ assets }: CommandPaletteProps) {
  const { commandOpen, setCommandOpen, setWorkspace, setActiveSymbol, openGlossary, locale } =
    useTerminal()
  const [query, setQuery] = useState("")

  const glossary = useMemo(() => getWatchGlossaryList(), [])
  const q = query.trim().toLowerCase()

  const filteredAssets = useMemo(
    () => assets.filter((a) => !q || a.symbol.toLowerCase().includes(q)).slice(0, 14),
    [assets, q]
  )
  const filteredWorkspaces = useMemo(
    () => WORKSPACES.filter((w) => !q || w.label.toLowerCase().includes(q)),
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
        .slice(0, 8),
    [glossary, q]
  )

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent className="max-w-xl p-0">
        <DialogHeader className="border-b border-border px-4 py-3 pr-12">
          <DialogTitle className="sr-only">
            {locale === "id" ? "Navigasi Cepat" : "Quick Command"}
          </DialogTitle>
          <div className="flex items-center gap-2">
            <MagnifyingGlass size={16} className="shrink-0 text-[var(--ink-muted)]" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === "id"
                  ? "Ketik aset (XAUUSD, BTCUSD, NQ1), workspace (MACRO, FLOW), atau glosarium..."
                  : "Type asset (XAUUSD, BTCUSD, NQ1), workspace (MACRO, FLOW), or glossary..."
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
                  Assets
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {filteredAssets.map((a) => (
                    <button
                      key={a.symbol}
                      type="button"
                      onClick={() => {
                        setActiveSymbol(a.symbol)
                        setWorkspace("IMPACT")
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

            {filteredWorkspaces.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  Workspaces
                </div>
                <div className="space-y-1">
                  {filteredWorkspaces.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setWorkspace(w.id)
                        setCommandOpen(false)
                      }}
                      className="block w-full cursor-pointer rounded-[4px] border border-border bg-secondary px-2.5 py-1.5 text-left transition-colors hover:border-[var(--border-strong)]"
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredGlossary.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {locale === "id" ? "Glosarium Pemula" : "Glossary"}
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
                      {locale === "id" ? g.titleId : g.titleEn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
