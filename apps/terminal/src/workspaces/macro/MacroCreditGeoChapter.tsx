import type { WatchDataDisclosures } from "@/lib/api"
import type { BundleMap } from "./macroHelpers"
import { MacroCorporateCreditRow, MacroFedCreditPanel } from "./MacroCreditSection"
import {
  MacroCrossVolBreadthPanel,
  MacroVolDollarGeoRow,
  type VolCurveInput
} from "./MacroVolGeoSection"
import { HqmCreditCdsCard } from "./MacroI092Panels"
import { MacroCrossAssetRatiosCard } from "./MacroCrossAssetRatiosCard"

export interface CreditGeoChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly volCurve: readonly VolCurveInput[]
  readonly volRatio: { readonly ratio: number | null; readonly state: string | null }
  readonly vixVix3mRatio?: number | null
  readonly dollarHistory: readonly { readonly ts: string; readonly value: number }[]
  readonly dollarLatest: number | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles?: Record<string, unknown> | null
  readonly disclosures?: WatchDataDisclosures | null
  readonly focus?: "credit" | "vol" | "all"
}

export function MacroCreditGeoChapter({
  isId,
  asOfUtc,
  volCurve,
  volRatio,
  vixVix3mRatio,
  dollarHistory,
  dollarLatest,
  bundles,
  deepBundles,
  disclosures,
  focus = "all"
}: CreditGeoChapterProps) {
  return (
    <div className="space-y-4">
      {focus !== "vol" && (
        <MacroCorporateCreditRow
          isId={isId}
          asOfUtc={asOfUtc}
          bundles={bundles}
          disclosures={disclosures}
        />
      )}

      {focus !== "credit" && (
        <MacroVolDollarGeoRow
          isId={isId}
          volCurve={volCurve}
          volRatio={volRatio}
          vixVix3mRatio={vixVix3mRatio}
          dollarHistory={dollarHistory}
          dollarLatest={dollarLatest}
          bundles={bundles}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {focus !== "vol" && (
          <div className={focus === "credit" ? "lg:col-span-12" : "lg:col-span-6"}>
            <MacroFedCreditPanel isId={isId} deepBundles={deepBundles} />
          </div>
        )}

        {focus !== "credit" && (
          <div className={focus === "vol" ? "lg:col-span-12" : "lg:col-span-6"}>
            <MacroCrossVolBreadthPanel isId={isId} deepBundles={deepBundles} />
          </div>
        )}
      </div>

      {focus !== "vol" && (
        <HqmCreditCdsCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
        />
      )}

      {focus !== "vol" && (
        <MacroCrossAssetRatiosCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
        />
      )}
    </div>
  )
}
