import type { BundleMap } from "./macroHelpers"
import { MacroInflationPipelinePanel, MacroInflationSuiteRow } from "./MacroInflationSection"
import { MacroGrowthRecessionBlocks, MacroGrowthSurprisePanel } from "./MacroGrowthLaborSection"

export interface InflationGrowthChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly focus?: "inflation" | "growth" | "all"
}

export function MacroInflationGrowthChapter({
  isId,
  asOfUtc,
  bundles,
  deepBundles,
  focus = "all"
}: InflationGrowthChapterProps) {
  return (
    <div className="space-y-4">
      {focus !== "growth" && (
        <MacroInflationSuiteRow
          isId={isId}
          asOfUtc={asOfUtc}
          bundles={bundles}
          deepBundles={deepBundles}
        />
      )}

      {focus !== "inflation" && (
        <MacroGrowthRecessionBlocks
          isId={isId}
          bundles={bundles}
          deepBundles={deepBundles}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {focus !== "growth" && (
          <div className={focus === "inflation" ? "lg:col-span-12" : "lg:col-span-6"}>
            <MacroInflationPipelinePanel isId={isId} bundles={bundles} />
          </div>
        )}

        {focus !== "inflation" && (
          <div className={focus === "growth" ? "lg:col-span-12" : "lg:col-span-6"}>
            <MacroGrowthSurprisePanel
              isId={isId}
              bundles={bundles}
              deepBundles={deepBundles}
            />
          </div>
        )}
      </div>
    </div>
  )
}
