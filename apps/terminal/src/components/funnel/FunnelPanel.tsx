import { useState, type ReactNode } from "react"
import { BookOpen, GitBranch, Table as TableIcon, ChartLineUp } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatTimestamp } from "@/lib/format"

interface FunnelPanelProps {
  readonly title: string
  readonly stage: "RAW" | "LOCAL" | "MAIN" | "AUDIT"
  readonly beginnerSummary?: string
  readonly glossaryKey?: string
  readonly provenanceBlock?: string
  readonly provenanceSeriesId?: string
  readonly asOfUtc?: string | null
  readonly headerRight?: ReactNode
  readonly children: ReactNode
  readonly rawContent?: ReactNode
}

export function FunnelPanel({
  title,
  stage,
  beginnerSummary,
  glossaryKey,
  provenanceBlock,
  provenanceSeriesId,
  asOfUtc,
  headerRight,
  children,
  rawContent
}: FunnelPanelProps) {
  const { uiMode, timezone, locale, openGlossary, openPillarProvenance, openSeriesProvenance } =
    useTerminal()
  const [tab, setTab] = useState<"visual" | "raw">("visual")

  return (
    <section className="hairline-panel flex flex-col">
      <header
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="font-mono-num rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase"
            style={{
              background: "var(--accent-phi-soft)",
              color: "var(--accent-phi)",
              border: "1px solid var(--border-subtle)"
            }}
          >
            {stage}
          </span>
          <h2 className="truncate text-sm font-semibold tracking-tight">{title}</h2>
          {glossaryKey && (
            <button
              type="button"
              onClick={() => openGlossary(glossaryKey)}
              className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] transition-colors hover:opacity-80"
              style={{
                border: "1px solid var(--border-subtle)",
                color: "var(--ink-muted)"
              }}
              title={locale === "id" ? "Pelajari dari nol" : "Learn from zero"}
            >
              <BookOpen size={12} weight="regular" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rawContent && (
            <div
              className="inline-flex rounded-[4px] p-0.5 text-[11px]"
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)"
              }}
            >
              <button
                type="button"
                onClick={() => setTab("visual")}
                className="inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 font-medium"
                style={{
                  background: tab === "visual" ? "var(--bg-surface)" : "transparent",
                  color: tab === "visual" ? "var(--ink-primary)" : "var(--ink-muted)"
                }}
              >
                <ChartLineUp size={12} />
                {locale === "id" ? "Chart & Inti" : "Visual"}
              </button>
              <button
                type="button"
                onClick={() => setTab("raw")}
                className="inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 font-medium"
                style={{
                  background: tab === "raw" ? "var(--bg-surface)" : "transparent",
                  color: tab === "raw" ? "var(--ink-primary)" : "var(--ink-muted)"
                }}
              >
                <TableIcon size={12} />
                {locale === "id" ? "Data Asli" : "Raw Data"}
              </button>
            </div>
          )}

          {(provenanceBlock || provenanceSeriesId) && (
            <button
              type="button"
              onClick={() => {
                if (provenanceBlock) openPillarProvenance(provenanceBlock)
                else if (provenanceSeriesId) openSeriesProvenance(provenanceSeriesId)
              }}
              className="font-mono-num inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] transition-opacity hover:opacity-80"
              style={{
                border: "1px solid var(--border-subtle)",
                color: "var(--ink-secondary)"
              }}
            >
              <GitBranch size={12} />
              L1→L4
            </button>
          )}

          {headerRight}

          {asOfUtc && (
            <span className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
              {formatTimestamp(asOfUtc, timezone)}
            </span>
          )}
        </div>
      </header>

      {beginnerSummary && uiMode === "beginner" && (
        <div
          className="px-4 py-2 text-xs leading-relaxed"
          style={{
            background: "var(--bg-subtle)",
            borderBottom: "1px solid var(--border-subtle)",
            color: "var(--ink-secondary)"
          }}
        >
          <span className="font-semibold" style={{ color: "var(--accent-phi)" }}>
            ◇ {locale === "id" ? "Ringkasan Pemula:" : "Plain Meaning:"}{" "}
          </span>
          {beginnerSummary}
        </div>
      )}

      <div className="p-4">{tab === "raw" && rawContent ? rawContent : children}</div>
    </section>
  )
}
