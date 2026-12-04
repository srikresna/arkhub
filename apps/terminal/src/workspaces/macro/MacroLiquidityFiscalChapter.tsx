import type { WatchDataDisclosures, WatchDomainRawRow } from "@/lib/api"
import type { BundleMap } from "./macroHelpers"
import {
  MacroG3GlobalLiquidityPanel,
  MacroNetLiquidityPanel,
  MacroSomaHoldingsPanel,
  type LiquidityHistoryInput,
  type LiquiditySeriesInput
} from "./MacroLiquidityGlobalPanels"
import {
  MacroFinancialConditionsPanel,
  MacroMoneyMarketPlumbingPanel,
  MacroTreasuryFiscalPanel
} from "./MacroLiquidityPlumbingFiscalPanels"

export interface LiquidityFiscalChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly liquiditySeries: readonly LiquiditySeriesInput[]
  readonly liquidityHistory: readonly LiquidityHistoryInput[]
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly somaRaw: readonly WatchDomainRawRow[]
  readonly fiscalRaw: readonly WatchDomainRawRow[]
  readonly disclosures?: WatchDataDisclosures | null
  readonly focus?: "global" | "plumbing" | "fiscal" | "all"
}

export function MacroLiquidityFiscalChapter({
  isId,
  asOfUtc,
  liquiditySeries,
  liquidityHistory,
  bundles,
  deepBundles,
  somaRaw,
  fiscalRaw,
  disclosures,
  focus = "all"
}: LiquidityFiscalChapterProps) {
  return (
    <div className="space-y-4">
      {(focus === "all" || focus === "global" || focus === "plumbing") && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {(focus === "all" || focus === "global") && (
            <div className={focus === "global" ? "lg:col-span-12" : "lg:col-span-7"}>
              <MacroNetLiquidityPanel
                isId={isId}
                asOfUtc={asOfUtc}
                liquiditySeries={liquiditySeries}
                liquidityHistory={liquidityHistory}
                disclosures={disclosures}
              />
            </div>
          )}

          {(focus === "all" || focus === "plumbing") && (
            <div className={focus === "plumbing" ? "lg:col-span-12" : "lg:col-span-5"}>
              <MacroFinancialConditionsPanel isId={isId} bundles={bundles} />
            </div>
          )}
        </div>
      )}

      {(focus === "all" || focus === "global" || focus === "fiscal") && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {(focus === "all" || focus === "global") && (
            <div className={focus === "global" ? "lg:col-span-12" : "lg:col-span-6"}>
              <MacroSomaHoldingsPanel
                isId={isId}
                somaRaw={somaRaw}
                deepBundles={deepBundles}
              />
            </div>
          )}

          {(focus === "all" || focus === "fiscal") && (
            <div className={focus === "fiscal" ? "lg:col-span-12" : "lg:col-span-6"}>
              <MacroTreasuryFiscalPanel
                isId={isId}
                bundles={bundles}
                deepBundles={deepBundles}
                fiscalRaw={fiscalRaw}
              />
            </div>
          )}
        </div>
      )}

      {(focus === "all" || focus === "global" || focus === "plumbing") && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {(focus === "all" || focus === "global") && (
            <div className={focus === "global" ? "lg:col-span-12" : "lg:col-span-6"}>
              <MacroG3GlobalLiquidityPanel
                isId={isId}
                deepBundles={deepBundles}
                disclosures={disclosures}
              />
            </div>
          )}

          {(focus === "all" || focus === "plumbing") && (
            <div className={focus === "plumbing" ? "lg:col-span-12" : "lg:col-span-6"}>
              <MacroMoneyMarketPlumbingPanel isId={isId} deepBundles={deepBundles} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
