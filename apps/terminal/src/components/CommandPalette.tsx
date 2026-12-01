import { useMemo, useState } from "react"
import { MagnifyingGlass } from "@phosphor-icons/react"
import { getWatchGlossaryList } from "@phark/shared"
import { useTerminal, type WorkspaceId } from "@/context/TerminalContext"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"

interface CommandPaletteProps {
  readonly symbols: readonly { readonly symbol: string; readonly isRealtimePlaybook: boolean }[]
}

const WORKSPACES: readonly { readonly id: WorkspaceId; readonly label: string }[] = [
  { id: "DESK", label: "DESK — Intraday & Swing Realtime Execution" },
  { id: "MACRO", label: "MACRO — 6-Chapter Top-Down Macro Intelligence" },
  { id: "FLOW", label: "FLOW — COT, CME Futures, FINRA, ETF, Crypto & Insider" },
  { id: "INTEL", label: "INTEL — AI News Sentiment Radar & Macro Calendar" },
  { id: "AUDIT", label: "AUDIT — Playbook Accountability & Data Health" }
]

export function CommandPalette({ symbols }: CommandPaletteProps) {
  const { commandOpen, setCommandOpen, setWorkspace, setActiveSymbol, openGlossary, locale } =
    useTerminal()
  const [query, setQuery] = useState("")

  const glossary = useMemo(() => getWatchGlossaryList(), [])
  const q = query.trim().toLowerCase()

  const filteredSymbols = useMemo(
    () => symbols.filter((s) => !q || s.symbol.toLowerCase().includes(q)).slice(0, 12),
    [symbols, q]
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
                  ? "Ketik simbol (XAUUSD, BTCUSD), workspace (MACRO, FLOW), atau glosarium..."
                  : "Type symbol (XAUUSD, BTCUSD), workspace (MACRO, FLOW), or glossary..."
              }
              className="border-0 bg-transparent px-0 focus-visible:ring-0"
            />
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-96">
          <div className="space-y-4 p-4 text-xs">
            {filteredSymbols.length > 0 && (
              <div>
                <div className="font-mono-num mb-1.5 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  Symbols
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {filteredSymbols.map((s) => (
                    <button
                      key={s.symbol}
                      type="button"
                      onClick={() => {
                        setActiveSymbol(s.symbol)
                        setWorkspace("DESK")
                        setCommandOpen(false)
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-1.5 text-left transition-colors hover:border-[var(--border-strong)]"
                    >
                      <span className="font-mono-num font-semibold">{s.symbol}</span>
                      <Badge variant={s.isRealtimePlaybook ? "profit" : "outline"}>
                        {s.isRealtimePlaybook ? "RT" : "10m"}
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
