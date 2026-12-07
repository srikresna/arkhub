import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, GitDiff, Info, Play, TerminalWindow } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { QuantApiExportTab } from "./QuantApiExportTab"
import { QuantFormulaLabTab } from "./QuantFormulaLabTab"
import { QuantRevisionsTab } from "./QuantRevisionsTab"

export function QuantFormulaApiWorkspace() {
  const { locale, timezone, uiMode } = useTerminal()
  const isId = locale === "id"

  const [activeTab, setActiveTab] = useState("formula")
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [copyFeedback, setCopyFeedback] = useState<{
    readonly ok: boolean
    readonly message: string
  } | null>(null)

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setCopyFeedback({
        ok: true,
        message: isId ? "Tersalin ke clipboard." : "Copied to clipboard."
      })
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
      window.setTimeout(() => setCopyFeedback(null), 2600)
    } catch {
      setCopyFeedback({
        ok: false,
        message: isId
          ? "Gagal menyalin otomatis. Salin teks secara manual dari kolom di bawah."
          : "Clipboard permission blocked. Please copy the text manually."
      })
      window.setTimeout(() => setCopyFeedback(null), 3600)
    }
  }

  const alfredSummaryList = workbenchQuery.data?.alfredRevisions?.series ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId
                ? "Pembuat Formula, Revisi ALFRED & Quant API"
                : "Formula Builder, ALFRED Revisions & Quant API"}
            </h2>
            <Badge variant="phi">PRO LAB</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Racik rasio atau spread makro kustom, audit bias revisi data rilis awal vs aktual, serta tarik data historis PIT penuh ke Python/Parquet."
              : "Build custom macro ratios and spreads, audit first-print vs realtime data revisions, and pull full point-in-time datasets via Parquet or Quant API."}
          </p>
        </div>
        <a
          href={buildWikiUrl("/quant/formula-api-alerts/", locale)}
          target="_blank"
          rel="noreferrer"
          className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
        >
          <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
          <ArrowSquareOut size={12} aria-hidden="true" />
        </a>
      </div>

      {uiMode === "beginner" && (
        <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/35 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          <Info size={16} className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
          <div className="space-y-0.5">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId
                ? "Panduan Mode Pemula · Formula, Revisi & API"
                : "Beginner Guide · Formula, Revisions & API"}
            </div>
            <p>
              {isId ? (
                <>
                  Gunakan tab Pembuat Formula untuk menghitung rasio atau spread makro kustom dari katalog seri. Tab Revisi{" "}
                  <GlossaryTerm termKey="alfred_vintage_revisions" label="ALFRED" /> menunjukkan seberapa sering data makro direvisi setelah rilis awal, sedangkan tab Quant API memungkinkan ekspor CSV/Parquet dan kueri Point-in-Time ke Python.
                </>
              ) : (
                <>
                  Use the Formula Builder to compute custom macro ratios and spreads from catalog series. The{" "}
                  <GlossaryTerm termKey="alfred_vintage_revisions" label="ALFRED" /> Revision tab shows how often macro prints get revised after first release, and Quant API exports CSV/Parquet and strict Point-in-Time queries to Python.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {copyFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "fixed right-4 bottom-4 z-50 rounded-[6px] border px-3 py-2 text-xs shadow-md",
            copyFeedback.ok
              ? "border-[var(--semantic-profit)]/45 bg-card text-[var(--semantic-profit)]"
              : "border-[var(--semantic-warn)]/45 bg-card text-[var(--semantic-warn)]"
          )}
        >
          {copyFeedback.message}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full flex-wrap justify-start">
          <TabsTrigger value="formula" className="gap-1.5">
            <Play size={13} />
            <span>{isId ? "Pembuat Formula & Spread" : "Formula & Spread Builder"}</span>
          </TabsTrigger>
          <TabsTrigger value="revisions" className="gap-1.5">
            <GitDiff size={13} />
            <span>{isId ? "Revisi Data ALFRED" : "ALFRED Revision Workbench"}</span>
          </TabsTrigger>
          <TabsTrigger value="api" className="gap-1.5">
            <TerminalWindow size={13} />
            <span>{isId ? "Quant API & Ekspor Parquet" : "Quant API & Parquet Export"}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="formula" className="space-y-4">
          <QuantFormulaLabTab isId={isId} />
        </TabsContent>

        <TabsContent value="revisions" className="space-y-4">
          <QuantRevisionsTab
            alfredSummaryList={alfredSummaryList}
            isActive={activeTab === "revisions"}
            isId={isId}
          />
        </TabsContent>

        <TabsContent value="api" className="space-y-4">
          <QuantApiExportTab
            isActive={activeTab === "api"}
            isId={isId}
            timezone={timezone}
            copiedKey={copiedKey}
            onCopyText={copyText}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
