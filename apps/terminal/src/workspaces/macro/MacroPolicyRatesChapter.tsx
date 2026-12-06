import type { BundleMap } from "./macroHelpers"
import {
  MacroFedWatchRatesRow,
  MacroGlobalDiffsCommsRow,
  type FedWatchHistoryInput,
  type FedWatchMeetingInput
} from "./MacroPolicyRatesSection"
import {
  MacroYieldCurveSection,
  type NominalCurveInput,
  type RealSpreadInput
} from "./MacroYieldCurveSection"
import { GlobalSovereignYieldsCard } from "./MacroI092Panels"
import { MacroGlobal39CbMatrixCard } from "./MacroGlobal39CbMatrixCard"

export interface PolicyRatesChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly nominalCurve: readonly NominalCurveInput[]
  readonly realAndSpreads: readonly RealSpreadInput[]
  readonly fedwatchMeetings: readonly FedWatchMeetingInput[]
  readonly ecbMeetings?: readonly FedWatchMeetingInput[]
  readonly ecbAsOfDate?: string | null
  readonly fedwatchHistory?: Readonly<Record<string, readonly FedWatchHistoryInput[]>>
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly focus?: "rates" | "curve" | "all"
}

export function MacroPolicyRatesChapter({
  isId,
  asOfUtc,
  nominalCurve,
  realAndSpreads,
  fedwatchMeetings,
  ecbMeetings = [],
  ecbAsOfDate = null,
  fedwatchHistory = {},
  bundles,
  deepBundles,
  focus = "all"
}: PolicyRatesChapterProps) {
  return (
    <div className="space-y-4">
      {focus !== "curve" && (
        <MacroFedWatchRatesRow
          isId={isId}
          asOfUtc={asOfUtc}
          fedwatchMeetings={fedwatchMeetings}
          ecbMeetings={ecbMeetings}
          ecbAsOfDate={ecbAsOfDate}
          fedwatchHistory={fedwatchHistory}
          bundles={bundles}
        />
      )}

      {focus !== "rates" && (
        <MacroYieldCurveSection
          isId={isId}
          asOfUtc={asOfUtc}
          nominalCurve={nominalCurve}
          realAndSpreads={realAndSpreads}
          bundles={bundles}
          deepBundles={deepBundles}
        />
      )}

      {focus !== "curve" && (
        <MacroGlobalDiffsCommsRow isId={isId} deepBundles={deepBundles} />
      )}

      {focus !== "curve" && (
        <GlobalSovereignYieldsCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
        />
      )}

      {focus !== "curve" && (
        <MacroGlobal39CbMatrixCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
        />
      )}
    </div>
  )
}
