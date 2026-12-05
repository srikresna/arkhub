import { useState } from "react"
import { ArrowRight, Check, Code, Copy, DownloadSimple, FileCsv, FileText, Info } from "@phosphor-icons/react"
import {
  buildAuditLedgerUrl,
  downloadTextFile,
  receiptToCsv,
  receiptToMarkdown,
  type CalculationReceiptData
} from "@/lib/auditReceipts"

interface CalculationReceiptViewProps {
  readonly receipt: CalculationReceiptData
  readonly isId: boolean
  readonly onOpenSeries: (seriesId: string) => void
}

function dedupePillarLabel(raw: string): string {
  return raw.replace(/\b(Pill?ar\s+[A-F])\s*[·:\-]\s*Pill?ar\s+([A-F])\b/gi, (m, a: string, b: string) =>
    a.slice(-1).toUpperCase() === b.toUpperCase() ? a : m
  )
}

export function CalculationReceiptView({
  receipt,
  isId,
  onOpenSeries
}: CalculationReceiptViewProps) {
  const [copiedMode, setCopiedMode] = useState<"json" | "md" | "py" | null>(null)

  const copyText = (mode: "json" | "md" | "py", text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {})
    }
    setCopiedMode(mode)
    setTimeout(() => setCopiedMode((prev) => (prev === mode ? null : prev)), 1800)
  }

  const handleDownloadCsv = () => {
    const csv = receiptToCsv(receipt)
    downloadTextFile(`arkwatch-receipt-${receipt.id}.csv`, csv, "text/csv;charset=utf-8")
  }

  const ledgerCsvUrl = receipt.ledgerKind
    ? buildAuditLedgerUrl(receipt.ledgerKind, "csv", {
        symbol: receipt.ledgerSymbol,
        eventType: receipt.ledgerEventType
      })
    : null

  return (
    <div className="mt-4 space-y-4">
      <div className="hairline-subtle space-y-2 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold" style={{ color: "var(--ink-primary)" }}>
              {receipt.title}
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
              {receipt.subtitle}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono-num text-sm font-bold" style={{ color: "var(--accent-phi)" }}>
              {receipt.headlineValue}
            </div>
            <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
              {isId ? "per" : "as of"} {receipt.asOf}
            </div>
          </div>
        </div>

        <div
          className="font-mono-num overflow-x-auto rounded-[4px] px-2.5 py-2 text-[11px]"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            color: "var(--accent-phi)"
          }}
        >
          {receipt.formula}
        </div>

        {receipt.params.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {receipt.params.map((p) => (
              <span
                key={`${p.label}-${p.value}`}
                className="font-mono-num inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 text-[10px]"
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--ink-secondary)"
                }}
              >
                <span style={{ color: "var(--ink-muted)" }}>{p.label}:</span>
                <strong style={{ color: "var(--ink-primary)" }}>{p.value}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => copyText("json", JSON.stringify(receipt, null, 2))}
          className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-medium hover:opacity-85"
          style={{
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            color: "var(--ink-primary)"
          }}
        >
          {copiedMode === "json" ? <Check size={12} style={{ color: "var(--semantic-profit)" }} /> : <Copy size={12} />}
          <span>{copiedMode === "json" ? (isId ? "JSON Disalin" : "JSON Copied") : (isId ? "Salin JSON" : "Copy JSON")}</span>
        </button>

        <button
          type="button"
          onClick={() => copyText("md", receiptToMarkdown(receipt))}
          className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-medium hover:opacity-85"
          style={{
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            color: "var(--ink-primary)"
          }}
        >
          {copiedMode === "md" ? <Check size={12} style={{ color: "var(--semantic-profit)" }} /> : <FileText size={12} />}
          <span>{copiedMode === "md" ? (isId ? "Markdown Disalin" : "MD Copied") : (isId ? "Salin Markdown" : "Copy Markdown")}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-medium hover:opacity-85"
          style={{
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            color: "var(--ink-primary)"
          }}
        >
          <FileCsv size={12} />
          <span>{isId ? "Unduh Steps CSV" : "Download Steps CSV"}</span>
        </button>

        {ledgerCsvUrl && (
          <a
            href={ledgerCsvUrl}
            download
            className="inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-semibold hover:opacity-85"
            style={{
              background: "var(--accent-phi-soft)",
              border: "1px solid var(--border-strong)",
              color: "var(--accent-phi)"
            }}
          >
            <DownloadSimple size={12} />
            <span>{isId ? "Unduh Full Audit Ledger (CSV)" : "Download Full Audit Ledger (CSV)"}</span>
          </a>
        )}

        {receipt.pythonSnippet && (
          <button
            type="button"
            onClick={() => copyText("py", receipt.pythonSnippet ?? "")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-medium hover:opacity-85"
            style={{
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
              color: "var(--ink-primary)"
            }}
          >
            {copiedMode === "py" ? <Check size={12} style={{ color: "var(--semantic-profit)" }} /> : <Code size={12} />}
            <span>{copiedMode === "py" ? (isId ? "Python Disalin" : "Python Copied") : (isId ? "Salin Python Verify" : "Copy Python Verify")}</span>
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
          {isId
            ? `Langkah Aritmetika & Input (${receipt.steps.length})`
            : `Arithmetic Steps & Inputs (${receipt.steps.length})`}
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                <th className="py-1.5 pr-2">{isId ? "Komponen / Seri" : "Component / Series"}</th>
                <th className="py-1.5 pr-2">{isId ? "Nilai Mentah" : "Raw Value"}</th>
                <th className="py-1.5 pr-2">{isId ? "Transformasi" : "Transformed"}</th>
                <th className="py-1.5 pr-2">{isId ? "Bobot" : "Weight"}</th>
                <th className="py-1.5 pr-2">{isId ? "Kontribusi" : "Contribution"}</th>
                <th className="py-1.5">{isId ? "Tanggal" : "As Of"}</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {receipt.steps.map((step, idx) => (
                <tr
                  key={`${step.label}-${idx}`}
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <td className="py-2 pr-2 font-sans">
                    <div className="font-medium" style={{ color: "var(--ink-primary)" }}>
                      {dedupePillarLabel(step.label)}
                    </div>
                    {step.seriesId && (
                      <button
                        type="button"
                        onClick={() => onOpenSeries(step.seriesId!)}
                        className="font-mono-num mt-0.5 inline-flex cursor-pointer items-center gap-1 text-[10px] underline hover:opacity-80"
                        style={{ color: "var(--accent-phi)" }}
                      >
                        <span>{step.seriesId}</span>
                        <ArrowRight size={10} />
                      </button>
                    )}
                  </td>
                  <td className="py-2 pr-2 whitespace-nowrap">{step.rawValue}</td>
                  <td className="py-2 pr-2 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                    {step.transformed ?? "—"}
                  </td>
                  <td className="py-2 pr-2 whitespace-nowrap" style={{ color: "var(--ink-muted)" }}>
                    {step.weight ?? "—"}
                  </td>
                  <td className="py-2 pr-2 font-semibold whitespace-nowrap" style={{ color: "var(--accent-phi)" }}>
                    {step.contribution}
                  </td>
                  <td className="py-2 whitespace-nowrap text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {step.asOf ?? receipt.asOf}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {receipt.notes && receipt.notes.length > 0 && (
        <div
          className="space-y-1 rounded-[4px] p-2.5 text-[11px]"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: "var(--ink-primary)" }}>
            <Info size={13} style={{ color: "var(--accent-phi)" }} />
            <span>{isId ? "Catatan Audit & Keterbatasan" : "Audit Notes & Disclosures"}</span>
          </div>
          {receipt.notes.map((n, i) => (
            <div key={i} style={{ color: "var(--ink-secondary)" }}>
              • {n}
            </div>
          ))}
        </div>
      )}

      {receipt.pythonSnippet && (
        <details
          className="rounded-[4px] p-2.5 text-[11px]"
          style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
        >
          <summary className="cursor-pointer font-semibold" style={{ color: "var(--ink-primary)" }}>
            {isId ? "Skrip Verifikasi Python (Reproduksi Independen)" : "Python Verification Script (Independent Repro)"}
          </summary>
          <pre
            className="font-mono-num mt-2 overflow-x-auto text-[10px] leading-relaxed"
            style={{ color: "var(--ink-secondary)" }}
          >
            {receipt.pythonSnippet}
          </pre>
        </details>
      )}
    </div>
  )
}
