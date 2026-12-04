import { Star } from "@phosphor-icons/react"
import type { RecomputedAssetImpact } from "@phark/shared"
import type { AssetImpactItem, AssetImpactPayload } from "@/lib/api"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { CrmBridgeActions } from "@/components/CrmBridgeActions"
import { MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import {
  PreEventExposureBadge,
  type NextHighImpactInfo
} from "@/components/SwingChecklistAndCountdown"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

interface ImpactAssetListProps {
  readonly isId: boolean
  readonly groupFilter: string
  readonly onGroupFilterChange: (group: string) => void
  readonly visiblePickerAssets: readonly AssetImpactItem[]
  readonly selectedAsset: AssetImpactItem
  readonly recomputed: RecomputedAssetImpact
  readonly macroBackdrop: AssetImpactPayload["macro_backdrop"] | null
  readonly keyLevelsHint: string | null
  readonly nextHighImpact: NextHighImpactInfo | null
  readonly watchlist: readonly string[]
  readonly onSelectSymbol: (symbol: string) => void
  readonly onToggleWatchlist: (symbol: string) => void
}

export function ImpactAssetList({
  isId,
  groupFilter,
  onGroupFilterChange,
  visiblePickerAssets,
  selectedAsset,
  recomputed,
  macroBackdrop,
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
              "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px]",
              groupFilter === "ALL"
                ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
            )}
          >
            {isId ? "Semua (14)" : "All (14)"}
          </button>
          {ASSET_GROUPS_ORDER.map((g) => (
            <button
              key={g.group}
              type="button"
              onClick={() => onGroupFilterChange(g.group)}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px]",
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
          <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
            {selectedAsset.name} · EOD {selectedAsset.price_eod?.as_of ?? "—"}
          </span>
          <PreEventExposureBadge symbol={selectedAsset.symbol} nextEvent={nextHighImpact} />
          <Button
            variant={isWatched ? "phi" : "outline"}
            size="xs"
            onClick={() => onToggleWatchlist(selectedAsset.symbol)}
            className="gap-1"
          >
            <Star size={11} weight={isWatched ? "fill" : "regular"} />
            <span>{isWatched ? "Watched" : "Watch"}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visiblePickerAssets.map((a) => {
          const active = a.symbol === selectedAsset.symbol
          return (
            <button
              key={a.symbol}
              type="button"
              onClick={() => onSelectSymbol(a.symbol)}
              className={cn(
                "font-mono-num inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-xs transition-colors",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
              )}
            >
              <span>{a.symbol}</span>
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
          keyLevelsHint={keyLevelsHint}
        />
      </div>
    </Card>
  )
}
