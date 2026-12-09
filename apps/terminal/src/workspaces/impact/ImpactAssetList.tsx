import { Star } from "@phosphor-icons/react"
import type { RecomputedAssetImpact } from "@phark/shared"
import type { AssetImpactItem, AssetImpactPayload } from "@/lib/api"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { CrmBridgeActions } from "@/components/CrmBridgeActions"
import { CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import {
  PreEventExposureBadge,
  type NextHighImpactInfo
} from "@/components/SwingChecklistAndCountdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { NormalizedActionSheetRow } from "@/workspaces/overview/dailyActionSheetHelpers"

interface ImpactAssetListProps {
  readonly isId: boolean
  readonly totalAssetCount?: number
  readonly isDisplayOnlyRq09?: boolean
  readonly groupFilter: string
  readonly onGroupFilterChange: (group: string) => void
  readonly visiblePickerAssets: readonly AssetImpactItem[]
  readonly selectedAsset: AssetImpactItem
  readonly recomputed: RecomputedAssetImpact
  readonly macroBackdrop: AssetImpactPayload["macro_backdrop"] | null
  readonly actionRow?: NormalizedActionSheetRow | null
  readonly keyLevelsHint: string | null
  readonly nextHighImpact: NextHighImpactInfo | null
  readonly watchlist: readonly string[]
  readonly onSelectSymbol: (symbol: string) => void
  readonly onToggleWatchlist: (symbol: string) => void
}

export function ImpactAssetList({
  isId,
  totalAssetCount,
  isDisplayOnlyRq09 = false,
  groupFilter,
  onGroupFilterChange,
  visiblePickerAssets,
  selectedAsset,
  recomputed,
  macroBackdrop,
  actionRow,
  keyLevelsHint,
  nextHighImpact,
  watchlist,
  onSelectSymbol,
  onToggleWatchlist
}: ImpactAssetListProps) {
  const isWatched = watchlist.includes(selectedAsset.symbol)

  return (
    <Card className="space-y-2.5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onGroupFilterChange("ALL")}
            className={cn(
              "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7 sm:px-2",
              groupFilter === "ALL"
                ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
            )}
          >
            {isId
              ? `Semua (${totalAssetCount ?? visiblePickerAssets.length})`
              : `All (${totalAssetCount ?? visiblePickerAssets.length})`}
          </button>
          {ASSET_GROUPS_ORDER.map((g) => (
            <button
              key={g.group}
              type="button"
              onClick={() => onGroupFilterChange(g.group)}
              className={cn(
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7 sm:px-2",
                groupFilter === g.group
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
              )}
            >
              {isId ? g.labelId : g.labelEn}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
            <CurrencyPairFlag symbol={selectedAsset.symbol} size="xs" />
            <span>
              {selectedAsset.name} · EOD {selectedAsset.price_eod?.as_of ?? "—"}
            </span>
          </span>
          {isDisplayOnlyRq09 && (
            <Badge variant="warn" className="text-[10px]">
              {selectedAsset.fx_risk_context?.empirical_status === "DISPLAY_ONLY_RQ09_V2" ||
              selectedAsset.drivers.some((d) => d.calibration_status === "DISPLAY_ONLY_RQ09_V2")
                ? "DISPLAY ONLY (RQ-09v2)"
                : "DISPLAY ONLY (RQ-09)"}
            </Badge>
          )}
          <PreEventExposureBadge symbol={selectedAsset.symbol} nextEvent={nextHighImpact} />
          <Button
            variant={isWatched ? "phi" : "outline"}
            size="xs"
            onClick={() => onToggleWatchlist(selectedAsset.symbol)}
            className="min-h-[36px] gap-1 sm:min-h-7"
          >
            <Star size={11} weight={isWatched ? "fill" : "regular"} />
            <span>{isWatched ? "Watched" : "Watch"}</span>
          </Button>
        </div>
      </div>

      <div
        className={cn(
          visiblePickerAssets.length > 7
            ? "grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7"
            : "flex flex-wrap gap-1.5"
        )}
      >
        {visiblePickerAssets.map((a) => {
          const active = a.symbol === selectedAsset.symbol
          return (
            <button
              key={a.symbol}
              type="button"
              onClick={() => onSelectSymbol(a.symbol)}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center justify-between gap-1.5 rounded-[4px] border px-2.5 text-xs transition-colors sm:min-h-8",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <CurrencyPairFlag symbol={a.symbol} size="xs" />
                <span className="truncate">{a.symbol}</span>
              </span>
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  a.verdict === "TAILWIND"
                    ? "bg-[var(--semantic-profit)]"
                    : a.verdict === "HEADWIND"
                      ? "bg-[var(--semantic-loss)]"
                      : "bg-[var(--semantic-warn)]"
                )}
              />
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
          <span>{isId ? "Istilah kunci:" : "Key terms:"}</span>
          <MicroGlossaryTerm term="TIPS" />
          <MicroGlossaryTerm term="OAS" />
          <MicroGlossaryTerm term="COT" />
          <MicroGlossaryTerm term="Shapley R²" />
        </div>
        <CrmBridgeActions
          asset={selectedAsset}
          liveScore={recomputed.score}
          liveVerdict={recomputed.verdict}
          regimeScore={macroBackdrop?.regime_score ?? null}
          quadrant={macroBackdrop?.quadrant ?? null}
          actionRow={actionRow}
          keyLevelsHint={keyLevelsHint}
        />
      </div>
    </Card>
  )
}
