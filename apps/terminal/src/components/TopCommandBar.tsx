import {
  MagnifyingGlass,
  Moon,
  Sun,
  ArrowSquareOut,
  Broadcast,
  Clock
} from "@phosphor-icons/react"
import type { WatchTimezone } from "@phark/shared"
import { useTerminal, type WorkspaceId } from "@/context/TerminalContext"
import { formatAgeShort, formatSigned, getActiveSessionLabel } from "@/lib/format"

interface TopCommandBarProps {
  readonly regimeScore: number | null
  readonly regimeState: string | null
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
}

const TABS: readonly WorkspaceId[] = ["DESK", "MACRO", "FLOW", "INTEL", "AUDIT"]
const TIMEZONES: readonly WatchTimezone[] = ["WIB", "ET", "UTC"]

export function TopCommandBar({
  regimeScore,
  regimeState,
  sseConnected,
  lastSyncUtc
}: TopCommandBarProps) {
  const {
    workspace,
    setWorkspace,
    theme,
    toggleTheme,
    locale,
    toggleLocale,
    uiMode,
    setUiMode,
    timezone,
    setTimezone,
    setCommandOpen
  } = useTerminal()

  const regimeColor =
    regimeScore !== null && regimeScore > 0.5
      ? "var(--semantic-profit)"
      : regimeScore !== null && regimeScore < -0.5
        ? "var(--semantic-loss)"
        : "var(--accent-phi)"

  return (
    <header
      className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 py-2"
      style={{
        background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-subtle)"
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-xl font-semibold tracking-tight" style={{ color: "var(--accent-phi)" }}>
            ΦARK
          </span>
          <span className="font-mono-num text-[11px] font-semibold uppercase tracking-widest">
            WATCH
          </span>
        </div>

        <nav className="flex items-center gap-1">
          {TABS.map((t) => {
            const active = workspace === t
            return (
              <button
                key={t}
                type="button"
                onClick={() => setWorkspace(t)}
                className="font-mono-num rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors"
                style={{
                  background: active ? "var(--accent-phi-soft)" : "transparent",
                  color: active ? "var(--accent-phi)" : "var(--ink-secondary)",
                  border: active ? "1px solid var(--border-strong)" : "1px solid transparent"
                }}
              >
                {t}
              </button>
            )
          })}
        </nav>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="hairline-subtle inline-flex items-center gap-1.5 px-2.5 py-1 text-xs hover:opacity-80"
          style={{ color: "var(--ink-secondary)" }}
        >
          <MagnifyingGlass size={13} />
          <span className="hidden sm:inline">{locale === "id" ? "Cari..." : "Jump..."}</span>
          <kbd className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setWorkspace("MACRO")}
          className="font-mono-num inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-semibold"
          style={{
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            color: regimeColor
          }}
        >
          <span>◈ REGIME {formatSigned(regimeScore, 2)}</span>
          {regimeState && <span style={{ color: "var(--ink-secondary)" }}>· {regimeState}</span>}
        </button>

        <span
          className="font-mono-num hidden items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] lg:inline-flex"
          style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
        >
          <Clock size={12} />
          {getActiveSessionLabel()}
        </span>

        <div
          className="inline-flex rounded-[4px] p-0.5 text-[11px]"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => setUiMode("beginner")}
            className="rounded-[3px] px-2 py-0.5 font-medium"
            style={{
              background: uiMode === "beginner" ? "var(--bg-surface)" : "transparent",
              color: uiMode === "beginner" ? "var(--accent-phi)" : "var(--ink-muted)"
            }}
          >
            {locale === "id" ? "Pemula" : "Guided"}
          </button>
          <button
            type="button"
            onClick={() => setUiMode("quant")}
            className="rounded-[3px] px-2 py-0.5 font-medium"
            style={{
              background: uiMode === "quant" ? "var(--bg-surface)" : "transparent",
              color: uiMode === "quant" ? "var(--ink-primary)" : "var(--ink-muted)"
            }}
          >
            Quant
          </button>
        </div>

        <select
          value={timezone}
          onChange={(e) => setTimezone(e.target.value as WatchTimezone)}
          className="font-mono-num rounded-[4px] px-1.5 py-1 text-[11px]"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          {TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={toggleLocale}
          className="font-mono-num rounded-[4px] px-2 py-1 text-[11px] font-semibold uppercase"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          {locale}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-[4px] p-1.5"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
          title="Toggle theme"
        >
          {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        <span
          className="font-mono-num inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[10px]"
          style={{
            background: sseConnected ? "var(--semantic-profit-soft)" : "var(--semantic-warn-soft)",
            color: sseConnected ? "var(--semantic-profit)" : "var(--semantic-warn)"
          }}
          title={lastSyncUtc ? `Last sync: ${lastSyncUtc}` : "SSE status"}
        >
          <Broadcast size={12} />
          {sseConnected ? `LIVE · ${formatAgeShort(lastSyncUtc)}` : "POLL"}
        </span>

        <a
          href="https://ark.srikresna.tech"
          className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] hover:opacity-80"
          style={{ border: "1px solid var(--border-subtle)", color: "var(--ink-secondary)" }}
        >
          CRM
          <ArrowSquareOut size={12} />
        </a>
      </div>
    </header>
  )
}
