import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, ClockCountdown } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { QuantEventIntelligenceCard } from "./QuantEventIntelligenceCard"
import { QuantEventStudyCard } from "./QuantEventStudyCard"
import { QuantIntradayEventDrawer } from "./QuantIntradayEventDrawer"
import { QuantWalkForwardCard } from "./QuantWalkForwardCard"
import { QuantGexCtaRvPanel } from "./QuantGexCtaRvPanel"

export function QuantEventsAuditWorkspace() {
  const { locale, timezone, theme, openAssetDeepDive, openSeriesProvenance } = useTerminal()
  const isId = locale === "id"
  const [intradayOpen, setIntradayOpen] = useState(false)

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId ? "Studi Event Makro & Audit Sinyal Hidup" : "Macro Event Studies & Live Signal Audit"}
            </h2>
            <Badge variant="phi">JK + Walk-Forward</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Analisis reaksi pasar pasca rilis CPI, NFP, Core PCE, FOMC, dan lelang Treasury, serta pantau stabilitas performa sinyal hidup terhadap baseline historis."
              : "Analyze post-release market reactions across CPI, NFP, Core PCE, FOMC, and Treasury auctions, and audit live signal IC/Sharpe against 1973–2026 baselines."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {workbenchQuery.data?.walkforwardAuditAsOfUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Pembaruan" : "Updated"}{" "}
              {formatTimestamp(workbenchQuery.data.walkforwardAuditAsOfUtc, timezone)}
            </span>
          )}
          <Button
            variant="outline"
            size="xs"
            onClick={() => setIntradayOpen(true)}
            className="font-mono-num min-h-[36px] border-[var(--accent-phi)]/45 px-2.5 text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
          >
            <ClockCountdown size={13} />
            <span>{isId ? "Reaksi Intraday 08:30 ET" : "08:30 ET Intraday Reactions"}</span>
          </Button>
          <a
            href={buildWikiUrl("/quant/events-audit-stress/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex min-h-[36px] items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
          <a
            href={buildWikiUrl("/backtest/results/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex min-h-[36px] items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
          >
            <span>{isId ? "Hasil Backtest 1973–2026" : "1973–2026 Backtest Results"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      <QuantEventIntelligenceCard
        eventIntelligence={workbenchQuery.data?.eventIntelligence ?? null}
        asOfUtc={workbenchQuery.data?.eventIntelligenceAsOfUtc ?? null}
        isPending={workbenchQuery.isPending}
        isId={isId}
        onOpenAssetDeepDive={openAssetDeepDive}
      />

      <QuantEventStudyCard
        eventStudies={workbenchQuery.data?.eventStudies ?? null}
        isPending={workbenchQuery.isPending}
        theme={theme}
        isId={isId}
        onOpenAssetDeepDive={openAssetDeepDive}
        onOpenSeriesProvenance={openSeriesProvenance}
      />

      <QuantWalkForwardCard
        audit={workbenchQuery.data?.walkforwardAudit ?? null}
        isPending={workbenchQuery.isPending}
        isId={isId}
        onOpenAssetDeepDive={openAssetDeepDive}
      />

      <QuantGexCtaRvPanel />

      <QuantIntradayEventDrawer
        open={intradayOpen}
        onOpenChange={setIntradayOpen}
        intradayExtended={workbenchQuery.data?.eventStudies?.intradayExtended ?? null}
      />
    </div>
  )
}
