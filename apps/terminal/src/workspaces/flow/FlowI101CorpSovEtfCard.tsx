import { useMacroExpansionData } from "../macro/useMacroExpansionData"
import { FlowI101EquitySection } from "./FlowI101EquitySection"
import { FlowI101EtfIntradaySection } from "./FlowI101EtfIntradaySection"
import { FlowI101SovereignSection } from "./FlowI101SovereignSection"

export type FlowI101CardVariant = "equity" | "etf" | "sovereign"

interface FlowI101CorpSovEtfCardProps {
  readonly variant: FlowI101CardVariant
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function FlowI101CorpSovEtfCard({
  variant,
  isId,
  deepBundles,
  asOfUtc
}: FlowI101CorpSovEtfCardProps) {
  const { paid, free, asOfUtc: expAsOf, isLoading } = useMacroExpansionData(deepBundles)
  const resolvedAsOf = expAsOf ?? asOfUtc

  if (variant === "equity") {
    return (
      <FlowI101EquitySection
        isId={isId}
        forwardErp={paid?.forwardErp}
        sellside={paid?.sellsideConsensus}
        sectorRev={paid?.sectorEpsRevisions}
        asOfUtc={resolvedAsOf}
        isLoading={isLoading}
      />
    )
  }

  if (variant === "etf") {
    return (
      <FlowI101EtfIntradaySection
        isId={isId}
        globalEtf={paid?.globalEmEtfFlows}
        ici={free?.iciWeeklyFlows}
        intraday={paid?.intradayJumpStats}
        asOfUtc={resolvedAsOf}
        isLoading={isLoading}
      />
    )
  }

  return (
    <FlowI101SovereignSection
      isId={isId}
      sovereignCds={paid?.sovereignCds}
      gbondExt={paid?.gbondExtended}
      asOfUtc={resolvedAsOf}
      isLoading={isLoading}
    />
  )
}
