import { useMemo, useState } from "react"
import { MagnifyingGlass, X } from "@phosphor-icons/react"
import { getWatchGlossaryList } from "@phark/shared"
import { useTerminal, type WorkspaceId } from "@/context/TerminalContext"

interface CommandPaletteProps {
  readonly symbols: readonly { readonly symbol: string; readonly isRealtimePlaybook: boolean }[]
}

const WORKSPACES: readonly { readonly id: WorkspaceId; readonly label: string }[] = [
  { id: "DESK", label: "DESK — Intraday & Swing Realtime Execution" },
  { id: "MACRO", label: "MACRO — Regime Score, 6 Pillars, Curve & Liquidity" },
  { id: "FLOW", label: "FLOW — COT Full Anatomy, Futures Flow, FINRA & Crypto" },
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

  if (!commandOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20"
      style={{ background: "rgba(0, 0, 0, 0.58)" }}
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="floating-layer w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2 px-3.5 py-2.5"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <MagnifyingGlass size={16} style={{ color: "var(--ink-muted)" }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === "id"
                ? "Ketik simbol (XAUUSD, BTCUSD), workspace (COT, MACRO), atau glosarium..."
                : "Type symbol (XAUUSD, BTCUSD), workspace (COT, MACRO), or glossary..."
            }
            className="w-full bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="rounded-[4px] p-1"
            style={{ color: "var(--ink-muted)" }}
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-96 space-y-3 overflow-y-auto p-3 text-xs">
          {filteredSymbols.length > 0 && (
            <div>
              <div className="mb-1.5 font-mono-num text-[10px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                Symbols
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {filteredSymbols.map((s) => (
                  <button
                    key={s.symbol}
                    type="button"
                    onClick={() => {
                      setActiveSymbol(s.symbol)
                      setWorkspace("DESK")
                      setCommandOpen(false)
                    }}
                    className="hairline-subtle flex items-center justify-between px-2.5 py-1.5 text-left hover:opacity-80"
                  >
                    <span className="font-mono-num font-semibold">{s.symbol}</span>
                    <span
                      className="font-mono-num text-[9px]"
                      style={{
                        color: s.isRealtimePlaybook
                          ? "var(--semantic-profit)"
                          : "var(--ink-muted)"
                      }}
                    >
                      {s.isRealtimePlaybook ? "RT" : "10m"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredWorkspaces.length > 0 && (
            <div>
              <div className="mb-1.5 font-mono-num text-[10px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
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
                    className="hairline-subtle block w-full px-2.5 py-1.5 text-left hover:opacity-80"
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredGlossary.length > 0 && (
            <div>
              <div className="mb-1.5 font-mono-num text-[10px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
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
                    className="hairline-subtle block w-full px-2.5 py-1.5 text-left hover:opacity-80"
                  >
                    {locale === "id" ? g.titleId : g.titleEn}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
