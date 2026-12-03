import { useState, type ReactNode } from "react"
import { ArrowSquareOut, CaretRight, DownloadSimple, Table as TableIcon } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface CollapsibleDeepDiveProps {
  readonly title: string
  readonly badge?: string
  readonly defaultOpen?: boolean
  readonly wikiHref?: string
  readonly wikiLabel?: string
  readonly csvFilename?: string
  readonly csvRows?: readonly Record<string, unknown>[]
  readonly isId?: boolean
  readonly className?: string
  readonly children: ReactNode
}

function downloadCsv(filename: string, rows: readonly Record<string, unknown>[]) {
  if (rows.length === 0) return
  const headers = Array.from(
    rows.reduce((acc, r) => {
      for (const k of Object.keys(r)) acc.add(k)
      return acc
    }, new Set<string>())
  )
  const escape = (val: unknown): string => {
    if (val === null || val === undefined) return ""
    const str = typeof val === "object" ? JSON.stringify(val) : String(val)
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))
  ]
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function CollapsibleDeepDive({
  title,
  badge,
  defaultOpen = false,
  wikiHref,
  wikiLabel,
  csvFilename,
  csvRows,
  isId = true,
  className,
  children
}: CollapsibleDeepDiveProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [hasOpened, setHasOpened] = useState(defaultOpen)

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev
      if (next) setHasOpened(true)
      return next
    })
  }

  return (
    <div className={cn("overflow-hidden rounded-[6px] border border-border bg-card", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={open}
          className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[4px] text-left transition-colors duration-150 hover:text-[var(--accent-phi)] sm:min-h-7"
        >
          <CaretRight
            size={14}
            aria-hidden="true"
            className={cn(
              "shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
              open ? "rotate-90 text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"
            )}
          />
          <TableIcon size={14} aria-hidden="true" className="shrink-0 text-[var(--ink-muted)]" />
          <span className="truncate text-xs font-semibold text-foreground">{title}</span>
          {badge && (
            <span className="font-mono-num shrink-0 rounded-[3px] border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
              {badge}
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {csvFilename && csvRows && csvRows.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => downloadCsv(csvFilename, csvRows)}
              className="font-mono-num text-[10px]"
            >
              <DownloadSimple size={12} aria-hidden="true" />
              CSV
            </Button>
          )}
          {wikiHref && (
            <Button variant="ghost" size="xs" asChild className="text-[11px] text-[var(--accent-phi)]">
              <a href={wikiHref} target="_blank" rel="noreferrer">
                {wikiLabel ?? (isId ? "Pelajari metodologi" : "Methodology")}
                <ArrowSquareOut size={11} aria-hidden="true" />
              </a>
            </Button>
          )}
        </div>
      </div>

      <div
        aria-hidden={!open}
        inert={!open ? true : undefined}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          {hasOpened && <div className="border-t border-border p-3.5">{children}</div>}
        </div>
      </div>
    </div>
  )
}
