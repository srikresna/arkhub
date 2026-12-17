import { useEffect, useMemo, useRef, useState } from "react"
import { CaretDown, Crosshair, MagnifyingGlass, X } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import type { TransmissionCoreAssetRow } from "./transmissionTypes"

export interface TransmissionAssetPickerProps {
  readonly assets: readonly TransmissionCoreAssetRow[]
  readonly selectedSymbol: string
  readonly isId: boolean
  readonly onSelectSymbol: (symbol: string) => void
}

export function TransmissionAssetPicker({
  assets,
  selectedSymbol,
  isId,
  onSelectSymbol
}: TransmissionAssetPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false)
      }
    }
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false)
    }
    window.addEventListener("mousedown", handleOutside)
    window.addEventListener("keydown", handleKey)
    return () => {
      window.removeEventListener("mousedown", handleOutside)
      window.removeEventListener("keydown", handleKey)
    }
  }, [open])

  const selectedRow = useMemo(
    () => assets.find((a) => a.symbol === selectedSymbol) ?? assets[0] ?? null,
    [assets, selectedSymbol]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return assets
    return assets.filter(
      (a) =>
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    )
  }, [assets, query])

  const verdictTone = (verdict: TransmissionCoreAssetRow["verdict"]) =>
    verdict === "TAILWIND"
      ? "text-[var(--semantic-profit)]"
      : verdict === "HEADWIND"
        ? "text-[var(--semantic-loss)]"
        : "text-[var(--semantic-warn)]"

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className="font-mono-num inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[5px] border border-[var(--accent-phi)]/55 bg-[var(--accent-phi-soft)]/35 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-[var(--accent-phi)]"
      >
        <Crosshair size={13} className="shrink-0 text-[var(--accent-phi)]" />
        <span className="text-[var(--ink-muted)]">{isId ? "Lacak:" : "Trace:"}</span>
        <span>{selectedRow?.symbol ?? selectedSymbol}</span>
        {selectedRow?.score !== null && selectedRow?.score !== undefined && (
          <span className={verdictTone(selectedRow.verdict)}>
            {selectedRow.score > 0 ? `+${selectedRow.score.toFixed(0)}` : selectedRow.score.toFixed(0)}
          </span>
        )}
        <CaretDown size={11} className={cn("shrink-0 text-[var(--ink-muted)] transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={isId ? "Pilih aset untuk dilacak ke data mentah" : "Select asset to reverse-trace to raw data"}
          className="absolute right-0 z-40 mt-1.5 w-[310px] max-w-[90vw] rounded-[6px] border border-border bg-card p-2.5 shadow-xl sm:w-[360px]"
        >
          <div className="mb-2 flex items-center gap-1.5">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={12}
                className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isId ? `Cari dari ${assets.length} aset...` : `Search ${assets.length} assets...`}
                className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/40 pr-2 pl-7 text-[11px] text-foreground placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-phi)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isId ? "Tutup pemilih aset" : "Close asset picker"}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] border border-border text-[var(--ink-muted)] hover:text-foreground"
            >
              <X size={12} />
            </button>
          </div>

          <div className="max-h-[260px] space-y-1 overflow-y-auto pr-0.5">
            {filtered.map((row) => {
              const active = row.symbol === selectedSymbol
              return (
                <button
                  key={row.symbol}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onSelectSymbol(row.symbol)
                    setOpen(false)
                    setQuery("")
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-2 py-1.5 text-left transition-colors",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/40"
                      : "border-transparent bg-secondary/20 hover:border-border hover:bg-secondary/50"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-[11px] font-semibold text-foreground">{row.symbol}</span>
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">{row.group}</span>
                    </div>
                    <div className="truncate text-[10px] text-[var(--ink-secondary)]">{row.name}</div>
                  </div>
                  <div className="font-mono-num shrink-0 text-right text-[10px]">
                    <div className={cn("font-semibold", verdictTone(row.verdict))}>
                      {row.verdict} {row.score !== null ? (row.score > 0 ? `+${row.score.toFixed(0)}` : row.score.toFixed(0)) : "—"}
                    </div>
                    <div className="text-[9px] text-[var(--ink-muted)]">
                      R² {row.macroR2Pct !== null ? `${row.macroR2Pct.toFixed(0)}%` : "—"}
                    </div>
                  </div>
                </button>
              )
            })}
            {filtered.length === 0 && (
              <div className="py-4 text-center text-[11px] text-[var(--ink-muted)]">
                {isId ? "Tidak ada aset yang cocok." : "No matching assets."}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
