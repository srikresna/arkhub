import { useState, type ReactNode } from "react"
import { ArrowSquareOut, BookOpen, ChartLineUp, GitBranch, Table as TableIcon } from "@phosphor-icons/react"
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
  const { timezone, locale, openGlossary, openPillarProvenance, openSeriesProvenance } =
    useTerminal()
  const [tab, setTab] = useState<"visual" | "raw">("visual")
  const isId = locale === "id"

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader>
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="phi">{stage}</Badge>
          <CardTitle className="line-clamp-2 leading-snug">{title}</CardTitle>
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

      <CardContent>{tab === "raw" && rawContent ? rawContent : children}</CardContent>
    </Card>
  )
}
