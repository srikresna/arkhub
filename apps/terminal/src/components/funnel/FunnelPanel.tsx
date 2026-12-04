import { useState, type ReactNode } from "react"
import { ArrowSquareOut, BookOpen, ChartLineUp, GitBranch, Lightbulb, Table as TableIcon } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface FunnelPanelProps {
  readonly title: string
  readonly stage: "RAW" | "LOCAL" | "MAIN" | "AUDIT"
  readonly beginnerSummary?: string
  readonly glossaryKey?: string
  readonly provenanceBlock?: string
  readonly provenanceSeriesId?: string
  readonly wikiHref?: string
  readonly asOfUtc?: string | null
  readonly headerRight?: ReactNode
  readonly children: ReactNode
  readonly rawContent?: ReactNode
  readonly highlightBeam?: boolean
  readonly className?: string
}

export function FunnelPanel({
  title,
  stage,
  beginnerSummary,
  glossaryKey,
  provenanceBlock,
  provenanceSeriesId,
  wikiHref,
  asOfUtc,
  headerRight,
  children,
  rawContent,
  className
}: FunnelPanelProps) {
  const { timezone, locale, uiMode, openGlossary, openPillarProvenance, openSeriesProvenance } =
    useTerminal()
  const [tab, setTab] = useState<"visual" | "raw">("visual")
  const [guideOverride, setGuideOverride] = useState<boolean | null>(null)
  const isId = locale === "id"
  const showGuide = Boolean(beginnerSummary) && (guideOverride ?? uiMode === "beginner")

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader>
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="phi">{stage}</Badge>
          <CardTitle className="line-clamp-2 leading-snug">{title}</CardTitle>
          {beginnerSummary && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={showGuide ? "secondary" : "ghost"}
                  size="icon-xs"
                  onClick={() => setGuideOverride((prev) => !(prev ?? uiMode === "beginner"))}
                  aria-pressed={showGuide}
                  aria-label={isId ? "Tampilkan atau sembunyikan panduan baca" : "Toggle plain reading guide"}
                  className={cn(showGuide && "text-[var(--accent-phi)]")}
                >
                  <Lightbulb size={13} weight={showGuide ? "fill" : "regular"} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {isId ? "Cara Baca (Panduan Singkat)" : "Plain Guide (How to Read)"}
              </TooltipContent>
            </Tooltip>
          )}
          {glossaryKey && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => openGlossary(glossaryKey)}
                  aria-label={isId ? "Pelajari definisi dan rumus" : "Learn definition and formula"}
                >
                  <BookOpen size={13} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isId ? "Definisi & Rumus" : "Definition & Formula"}</TooltipContent>
            </Tooltip>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {rawContent && (
            <Tabs value={tab} onValueChange={(v) => setTab(v === "raw" ? "raw" : "visual")}>
              <TabsList className="h-7">
                <TabsTrigger value="visual" className="h-6 px-2.5 text-[11px]">
                  <ChartLineUp size={12} />
                  <span>Visual</span>
                </TabsTrigger>
                <TabsTrigger value="raw" className="h-6 px-2.5 text-[11px]">
                  <TableIcon size={12} />
                  <span>{isId ? "Tabel" : "Raw"}</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}

          {(provenanceBlock || provenanceSeriesId) && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="xs"
                  className="font-mono-num"
                  onClick={() => {
                    if (provenanceBlock) openPillarProvenance(provenanceBlock)
                    else if (provenanceSeriesId) openSeriesProvenance(provenanceSeriesId)
                  }}
                >
                  <GitBranch size={12} />
                  {isId ? "Audit Data" : "Data Audit"}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {isId ? "Audit alur data mentah hingga sinyal (L1–L4)" : "Inspect L1–L4 lineage"}
              </TooltipContent>
            </Tooltip>
          )}

          {wikiHref && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" asChild>
                  <a href={wikiHref} target="_blank" rel="noreferrer" aria-label="Research Wiki">
                    <ArrowSquareOut size={13} />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {isId ? "Buka metodologi di Research Wiki" : "Open methodology in Research Wiki"}
              </TooltipContent>
            </Tooltip>
          )}

          {headerRight}

          {asOfUtc && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {formatTimestamp(asOfUtc, timezone)}
            </span>
          )}
        </div>
      </CardHeader>

      {showGuide && beginnerSummary && (
        <div className="flex items-start gap-2 border-b border-border/70 bg-[var(--accent-phi-soft)]/25 px-4 py-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
          <span className="font-mono-num mt-0.5 shrink-0 rounded-[3px] border border-[var(--accent-phi)]/35 bg-card/80 px-1.5 py-0.2 text-[9px] font-semibold text-[var(--accent-phi)] uppercase">
            {isId ? "Cara Baca" : "Plain Guide"}
          </span>
          <p className="min-w-0 flex-1">{beginnerSummary}</p>
        </div>
      )}

      <CardContent>{tab === "raw" && rawContent ? rawContent : children}</CardContent>
    </Card>
  )
}
