import { useEffect, useRef, useState } from "react"
import { ArrowSquareOut, Calculator, Check, Code, DownloadSimple, FileCsv, FileText } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  buildAuditLedgerUrl,
  buildPythonVerifyScript,
  downloadTextFile,
  rowsToCsv,
  type AuditLedgerKind,
  type CalculationReceiptData
} from "@/lib/auditReceipts"

export function AuditMathButton({
  onClick,
  receipt,
  label
}: {
  readonly onClick?: () => void
  readonly receipt?: CalculationReceiptData | null
  readonly label?: string
}) {
  const { locale, openCalculationReceipt } = useTerminal()
  const isId = locale === "id"
  const handleClick = () => {
    if (onClick) {
      onClick()
      return
    }
    if (receipt) openCalculationReceipt(receipt)
  }
  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium transition-opacity hover:opacity-85"
      style={{
        background: "var(--accent-phi-soft)",
        border: "1px solid var(--border-strong)",
        color: "var(--accent-phi)"
      }}
    >
      <Calculator size={12} />
      <span>{label ?? (isId ? "Audit / Math" : "Audit / Math")}</span>
    </button>
  )
}

export interface AuditExportMenuProps {
  readonly title: string
  readonly formula?: string
  readonly csvFilename: string
  readonly csvHeaders?: readonly string[]
  readonly csvRows?: readonly (readonly (string | number | null | undefined)[])[]
  readonly getCsvContent?: () => string
  readonly ledgerKind?: AuditLedgerKind
  readonly ledgerSymbol?: string
  readonly ledgerEventType?: string
  readonly seriesIds?: readonly string[]
  readonly pythonSnippet?: string
  readonly compact?: boolean
}

export function AuditExportMenu({
  title,
  formula,
  csvFilename,
  csvHeaders,
  csvRows,
  getCsvContent,
  ledgerKind,
  ledgerSymbol,
  ledgerEventType,
  seriesIds,
  pythonSnippet,
  compact = true
}: AuditExportMenuProps) {
  const { locale, setPage } = useTerminal()
  const isId = locale === "id"
  const [open, setOpen] = useState(false)
  const [copiedPy, setCopiedPy] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("mousedown", onPointerDown)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("mousedown", onPointerDown)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const handleDownloadCsv = () => {
    const content = getCsvContent
      ? getCsvContent()
      : rowsToCsv(csvHeaders ?? ["metric", "value"], csvRows ?? [])
    downloadTextFile(
      csvFilename.endsWith(".csv") ? csvFilename : `${csvFilename}.csv`,
      content,
      "text/csv;charset=utf-8"
    )
    setOpen(false)
  }

  const handleCopyPython = () => {
    const script =
      pythonSnippet ??
      buildPythonVerifyScript({
        title,
        formula: formula ?? title,
        seriesIds,
        ledgerKind,
        symbol: ledgerSymbol,
        eventType: ledgerEventType
      })
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(script).catch(() => {})
    }
    setCopiedPy(true)
    setTimeout(() => setCopiedPy(false), 1600)
    setOpen(false)
  }

  const ledgerCsvUrl = ledgerKind
    ? buildAuditLedgerUrl(ledgerKind, "csv", { symbol: ledgerSymbol, eventType: ledgerEventType })
    : null
  const ledgerJsonlUrl = ledgerKind
    ? buildAuditLedgerUrl(ledgerKind, "jsonl", { symbol: ledgerSymbol, eventType: ledgerEventType })
    : null

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={isId ? "Menu Ekspor & Audit Data" : "Export & Audit Menu"}
        className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium transition-opacity hover:opacity-85"
        style={{
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
          color: "var(--ink-secondary)"
        }}
      >
        {copiedPy ? <Check size={12} style={{ color: "var(--semantic-profit)" }} /> : <DownloadSimple size={12} />}
        <span>{compact ? (isId ? "Ekspor" : "Export") : (isId ? "Ekspor & Audit" : "Export & Audit")}</span>
      </button>

      {open && (
        <div
          className="floating-layer absolute right-0 top-full z-40 mt-1 w-56 rounded-[6px] p-1.5 text-[11px] shadow-lg"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-strong)"
          }}
        >
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-left hover:opacity-85"
            style={{ color: "var(--ink-primary)" }}
          >
            <FileCsv size={13} style={{ color: "var(--accent-phi)" }} />
            <span>{isId ? "Unduh CSV Tabel Ini" : "Download CSV"}</span>
          </button>

          {ledgerCsvUrl && (
            <a
              href={ledgerCsvUrl}
              download
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left hover:opacity-85"
              style={{ color: "var(--ink-primary)" }}
            >
              <DownloadSimple size={13} style={{ color: "var(--accent-phi)" }} />
              <span>{isId ? "Unduh Audit Ledger (CSV)" : "Download Audit Ledger (CSV)"}</span>
            </a>
          )}

          {ledgerJsonlUrl && (
            <a
              href={ledgerJsonlUrl}
              download
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left hover:opacity-85"
              style={{ color: "var(--ink-primary)" }}
            >
              <FileText size={13} style={{ color: "var(--ink-secondary)" }} />
              <span>{isId ? "Unduh Audit Ledger (JSONL)" : "Download Audit Ledger (JSONL)"}</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleCopyPython}
            className="flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-left hover:opacity-85"
            style={{ color: "var(--ink-primary)" }}
          >
            <Code size={13} style={{ color: "var(--ink-secondary)" }} />
            <span>{isId ? "Salin Skrip Python Verify" : "Copy Python Verify Script"}</span>
          </button>

          <div className="my-1" style={{ borderTop: "1px solid var(--border-subtle)" }} />

          <button
            type="button"
            onClick={() => {
              setPage("quant_formula_api")
              setOpen(false)
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-left hover:opacity-85"
            style={{ color: "var(--accent-phi)" }}
          >
            <ArrowSquareOut size={13} />
            <span>{isId ? "Buka di Quant Export API" : "Open in Quant Export"}</span>
          </button>
        </div>
      )}
    </div>
  )
}
