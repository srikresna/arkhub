import { Flame, Star } from "@phosphor-icons/react"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import type { NewsVelocityTopicItem } from "./intelHelpers"

const CORE_AND_FX_MAJORS = [
  "ALL",
  "XAUUSD",
  "XAGUSD",
  "HG1",
  "CL1",
  "BZ1",
  "ES1",
  "NQ1",
  "YM1",
  "DXY",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "BTCUSD",
  "ETHUSD"
] as const

const FX_CROSS_SYMBOLS =
  ASSET_GROUPS_ORDER.find((g) => g.group === "FX_CROSS")?.symbols ?? []

const ALL_KNOWN_ASSETS = new Set<string>(ASSET_GROUPS_ORDER.flatMap((g) => g.symbols))

interface IntelNewsToolbarProps {
  readonly isId: boolean
  readonly assetFilter: string
  readonly topicFilter?: string
  readonly watchlistNewsOnly: boolean
  readonly watchlistCount: number
  readonly articleCount: number
  readonly velocityTopics: readonly NewsVelocityTopicItem[]
  readonly onToggleWatchlistOnly: () => void
  readonly onSelectAsset: (sym: string) => void
  readonly onSelectTopic?: (topic: string) => void
}

export function IntelNewsToolbar({
  isId,
  assetFilter,
  topicFilter = "ALL",
  watchlistNewsOnly,
  watchlistCount,
  articleCount,
  velocityTopics,
  onToggleWatchlistOnly,
  onSelectAsset,
  onSelectTopic
}: IntelNewsToolbarProps) {
  const isFxCrossFilter = FX_CROSS_SYMBOLS.includes(assetFilter)

  return (
    <>
      <Card className="flex-row flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onToggleWatchlistOnly}
            className={cn(
              "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] sm:min-h-7 sm:px-2",
              watchlistNewsOnly
                ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
            )}
          >
            <Star size={11} weight={watchlistNewsOnly ? "fill" : "regular"} />
            <span>
              {isId ? `Watchlist Saya (${watchlistCount})` : `My Watchlist (${watchlistCount})`}
            </span>
          </button>
          {CORE_AND_FX_MAJORS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => onSelectAsset(a)}
              className={cn(
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7 sm:px-2",
                !watchlistNewsOnly && assetFilter === a
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {a}
            </button>
          ))}
          {FX_CROSS_SYMBOLS.length > 0 && (
            <select
              value={isFxCrossFilter ? assetFilter : ""}
              aria-label={isId ? "Filter FX Crosses" : "Filter FX Crosses"}
              onChange={(e) => {
                if (e.target.value) onSelectAsset(e.target.value)
              }}
              className={cn(
                "font-mono-num h-9 rounded-[4px] border px-2 text-[11px] sm:h-7",
                !watchlistNewsOnly && isFxCrossFilter
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-card text-[var(--ink-secondary)]"
              )}
            >
              <option value="">{isId ? "FX Crosses (21)" : "FX Crosses (21)"}</option>
              {FX_CROSS_SYMBOLS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          )}
        </div>
        <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
          {articleCount}{" "}
          {isId ? "artikel · klik baris untuk detail" : "articles · click row to expand"}
        </span>
      </Card>

      {velocityTopics.length > 0 && (
        <Card className="px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num mr-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              <Flame size={12} weight="fill" />
              {isId ? "Kecepatan Topik Berita" : "News Topic Velocity"}
            </span>
            {velocityTopics.map((vt) => {
              const isSelected =
                !watchlistNewsOnly &&
                ((vt.topic === "ALL" && topicFilter === "ALL" && assetFilter === "ALL") ||
                  topicFilter === vt.topic ||
                  (ALL_KNOWN_ASSETS.has(vt.topic) && assetFilter === vt.topic))
              const isSmallSample = vt.recentCount > 0 && vt.recentCount < 5
              const variant =
                vt.state === "NEWS_SPIKE"
                  ? isSmallSample
                    ? "warn"
                    : "loss"
                  : vt.state === "ELEVATED"
                    ? "warn"
                    : vt.state === "QUIET"
                      ? "outline"
                      : "secondary"
              return (
                <button
                  key={vt.topic}
                  type="button"
                  title={
                    isSmallSample
                      ? isId
                        ? `Sampel kecil (n=${vt.recentCount} < 5): rasio kecepatan sensitif terhadap tambahan 1–2 artikel.`
                        : `Small sample (n=${vt.recentCount} < 5): velocity ratio is sensitive to 1–2 extra articles.`
                      : undefined
                  }
                  onClick={() => {
                    if (onSelectTopic) {
                      onSelectTopic(vt.topic)
                    } else if (vt.topic === "ALL" || ALL_KNOWN_ASSETS.has(vt.topic)) {
                      onSelectAsset(vt.topic)
                    }
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-[4px] transition-opacity hover:opacity-85",
                    isSelected && "ring-1 ring-[var(--accent-phi)]"
                  )}
                >
                  <Badge variant={variant} className="font-mono-num gap-1 text-[10px]">
                    <span>{vt.topic}</span>
                    <span>{vt.velocityRatio.toFixed(1)}×</span>
                    <span className="opacity-75">
                      ({vt.recentCount}
                      {isSmallSample ? " · n<5" : ""})
                    </span>
                  </Badge>
                </button>
              )
            })}
          </div>
          {velocityTopics.some(
            (vt) =>
              vt.recentCount > 0 &&
              vt.recentCount < 5 &&
              (vt.state === "NEWS_SPIKE" || vt.state === "ELEVATED")
          ) && (
            <div className="mt-1.5 font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId
                ? "Catatan sampel kecil (n<5): rasio kecepatan berita pada topik dengan kurang dari 5 artikel sensitif terhadap tambahan 1–2 berita baru."
                : "Small-sample caveat (n<5): velocity ratios on topics with fewer than 5 articles are sensitive to 1–2 extra headlines."}
            </div>
          )}
        </Card>
      )}
    </>
  )
}
