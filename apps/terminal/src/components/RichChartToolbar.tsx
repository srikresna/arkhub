import {
  ArrowSquareOut,
  DownloadSimple,
  GitBranch,
  Info,
  Plus,
  X
} from "@phosphor-icons/react"
import { formatMetricDelta, formatMetricValue } from "@/lib/format"
import { getDeltaToneColor } from "@/lib/seriesPolarity"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  RANGE_KEYS,
  type ChartBandMode,
  type ChartRangeKey,
  type OverlaySeriesOption
} from "./richChartMath"

interface SeriesGuideInfo {
  readonly explainsId: string
  readonly explainsEn: string
  readonly readId: string
  readonly readEn: string
}

interface RichChartHeaderProps {
  readonly title: string
  readonly subtitle?: string
  readonly seriesId?: string
  readonly unit: string
  readonly decimals: number
  readonly isId: boolean
  readonly uiMode: string
  readonly headerBadge: {
    readonly label: string
    readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary"
  } | null
  readonly seriesGuide: SeriesGuideInfo | null
  readonly latestPoint: readonly [string, number] | null
  readonly delta5d: { readonly abs: number; readonly pct: number | null } | null
  readonly delta20d: { readonly abs: number; readonly pct: number | null } | null
  readonly deltaShortLabel?: string
  readonly deltaLongLabel?: string
  readonly onOpenSeriesProvenance: (seriesId: string) => void
}

export function RichChartHeader({
  title,
  subtitle,
  seriesId,
  unit,
  decimals,
  isId,
  uiMode,
  headerBadge,
  seriesGuide,
  latestPoint,
  delta5d,
  delta20d,
  deltaShortLabel = "1W",
  deltaLongLabel = "4W",
  onOpenSeriesProvenance
}: RichChartHeaderProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground sm:text-base">{title}</h2>
          {headerBadge && <Badge variant={headerBadge.variant}>{headerBadge.label}</Badge>}
          {seriesId && (
            <button
              type="button"
              onClick={() => onOpenSeriesProvenance(seriesId)}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
            >
              <GitBranch size={10} />
              <span>{seriesId}</span>
            </button>
          )}
          {seriesGuide && (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={isId ? `Panduan seri ${title}` : `Series guide for ${title}`}
                  className="inline-flex min-h-[32px] min-w-[32px] size-7 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary/70 text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] sm:min-h-7 sm:min-w-7 sm:size-7"
                >
                  <Info size={13} />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80 space-y-2 text-xs leading-relaxed">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  {isId ? "Apa yang Diukur" : "What It Measures"}
                </div>
                <p className="text-foreground">
                  {isId ? seriesGuide.explainsId : seriesGuide.explainsEn}
                </p>
                <div className="font-mono-num pt-1 text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                  {isId ? "Cara Membaca" : "How to Read"}
                </div>
                <p className="text-[var(--ink-secondary)]">
                  {isId ? seriesGuide.readId : seriesGuide.readEn}
                </p>
              </PopoverContent>
            </Popover>
          )}
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{subtitle}</p>}
        {uiMode === "beginner" && seriesGuide && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
            <span className="font-mono-num mr-1.5 font-semibold text-[var(--accent-phi)] uppercase">
              {isId ? "Cara Baca:" : "Guide:"}
            </span>
            {isId ? seriesGuide.readId : seriesGuide.readEn}
          </p>
        )}
      </div>

      <div className="shrink-0 text-left sm:text-right">
        <div className="font-mono-num text-xl font-semibold text-foreground sm:text-2xl">
          {latestPoint
            ? formatMetricValue(latestPoint[1], { unit, decimals, seriesId })
            : "—"}
        </div>
        <div className="font-mono-num mt-0.5 flex flex-wrap items-center justify-start gap-2 text-[11px] text-[var(--ink-muted)] sm:justify-end">
          {delta5d && (
            <span>
              {deltaShortLabel}{" "}
              <strong style={{ color: getDeltaToneColor(seriesId, delta5d.abs) }}>
                {formatMetricDelta(delta5d.abs, { unit, decimals, seriesId })}
              </strong>
            </span>
          )}
          {delta20d && (
            <span>
              {deltaLongLabel}{" "}
              <strong style={{ color: getDeltaToneColor(seriesId, delta20d.abs) }}>
                {formatMetricDelta(delta20d.abs, { unit, decimals, seriesId })}
              </strong>
            </span>
          )}
          {latestPoint && (
            <span className="whitespace-nowrap">
              {isId ? "per" : "as of"} {latestPoint[0]}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

interface RichChartToolbarProps {
  readonly isId: boolean
  readonly range: ChartRangeKey
  readonly onRangeChange: (range: ChartRangeKey) => void
  readonly bandMode: ChartBandMode
  readonly onCycleBandMode: () => void
  readonly enableTechnicalLevels: boolean
  readonly showSma20: boolean
  readonly onToggleSma20: () => void
  readonly showSma50: boolean
  readonly onToggleSma50: () => void
  readonly showSma200: boolean
  readonly onToggleSma200: () => void
  readonly showKeyHighLow: boolean
  readonly onToggleKeyHighLow: () => void
  readonly referenceLevelsCount: number
  readonly showRefLevels: boolean
  readonly onToggleRefLevels: () => void
  readonly overlayOptions: readonly OverlaySeriesOption[]
  readonly activeOverlays: readonly OverlaySeriesOption[]
  readonly availableOverlayOptions: readonly OverlaySeriesOption[]
  readonly overlayAsOfById?: ReadonlyMap<string, string>
  readonly corrWindowLabel?: string
  readonly getOverlayColor: (ov: OverlaySeriesOption, idx: number) => string
  readonly onAddOverlay: (id: string) => void
  readonly onRemoveOverlay: (id: string) => void
  readonly showCorrPane: boolean
  readonly onToggleCorrPane: () => void
  readonly canRebase: boolean
  readonly onToggleRebased: () => void
  readonly autoRebasedNotice: boolean
  readonly isRebasedActive: boolean
  readonly hasChartData: boolean
  readonly onExportCsv: () => void
  readonly wikiHref?: string
}

export function RichChartToolbar({
  isId,
  range,
  onRangeChange,
  bandMode,
  onCycleBandMode,
  enableTechnicalLevels,
  showSma20,
  onToggleSma20,
  showSma50,
  onToggleSma50,
  showSma200,
  onToggleSma200,
  showKeyHighLow,
  onToggleKeyHighLow,
  referenceLevelsCount,
  showRefLevels,
  onToggleRefLevels,
  overlayOptions,
  activeOverlays,
  availableOverlayOptions,
  overlayAsOfById,
  corrWindowLabel = "60D",
  getOverlayColor,
  onAddOverlay,
  onRemoveOverlay,
  showCorrPane,
  onToggleCorrPane,
  canRebase,
  onToggleRebased,
  autoRebasedNotice,
  isRebasedActive,
  hasChartData,
  onExportCsv,
  wikiHref
}: RichChartToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border/80 py-2">
      <div className="flex flex-wrap items-center gap-1">
        {RANGE_KEYS.map((rk) => (
          <button
            key={rk}
            type="button"
            onClick={() => onRangeChange(rk)}
            className={cn(
              "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[11px] font-medium transition-colors",
              range === rk
                ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                : "border-transparent bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
            )}
          >
            {rk}
          </button>
        ))}

        <button
          type="button"
          onClick={onCycleBandMode}
          className={cn(
            "font-mono-num ml-1 min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
            bandMode !== "none"
              ? "border-[var(--border-strong)] bg-secondary text-foreground"
              : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
          )}
        >
          {bandMode === "p20_p80" ? (
            "Band: P20–P80"
          ) : bandMode === "sigma1" ? (
            <span>
              Band: ±1<span className="normal-case">σ</span>
            </span>
          ) : (
            "Band: Off"
          )}
        </button>

        {enableTechnicalLevels && (
          <>
            <button
              type="button"
              onClick={onToggleSma20}
              className={cn(
                "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                showSma20
                  ? "border-sky-600/60 bg-sky-500/15 font-semibold text-sky-800 dark:border-[#38bdf8] dark:bg-[#38bdf8]/15 dark:text-[#38bdf8]"
                  : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              SMA20
            </button>
            <button
              type="button"
              onClick={onToggleSma50}
              className={cn(
                "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                showSma50
                  ? "border-amber-600/60 bg-amber-500/15 font-semibold text-amber-800 dark:border-[#f59e0b] dark:bg-[#f59e0b]/15 dark:text-[#f59e0b]"
                  : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              SMA50
            </button>
            <button
              type="button"
              onClick={onToggleSma200}
              className={cn(
                "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                showSma200
                  ? "border-purple-600/60 bg-purple-500/15 font-semibold text-purple-800 dark:border-[#c084fc] dark:bg-[#c084fc]/15 dark:text-[#c084fc]"
                  : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              SMA200
            </button>
            <button
              type="button"
              onClick={onToggleKeyHighLow}
              className={cn(
                "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                showKeyHighLow
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              20D/52W H-L
            </button>
          </>
        )}

        {referenceLevelsCount > 0 && (
          <button
            type="button"
            onClick={onToggleRefLevels}
            className={cn(
              "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
              showRefLevels
                ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] font-semibold text-[var(--semantic-profit)]"
                : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
            )}
          >
            CME OI Walls ({referenceLevelsCount})
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {overlayOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <Plus size={12} className="text-[var(--ink-muted)]" />
            <select
              value=""
              disabled={activeOverlays.length >= 2}
              onChange={(e) => onAddOverlay(e.target.value)}
              aria-label={isId ? "Bandingkan overlay" : "Compare overlay"}
              className="font-mono-num min-h-9 sm:min-h-7 rounded-[4px] border border-border bg-secondary px-2 text-[11px] text-foreground disabled:opacity-50"
            >
              <option value="">
                {activeOverlays.length >= 2
                  ? isId
                    ? "Maks 2 Overlay"
                    : "Max 2 Overlays"
                  : isId
                    ? "+ Bandingkan Overlay"
                    : "+ Compare Overlay"}
              </option>
              {availableOverlayOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            {activeOverlays.map((ov, idx) => {
              const color = getOverlayColor(ov, idx)
              const asOf = overlayAsOfById?.get(ov.id)
              return (
                <span
                  key={ov.id}
                  title={asOf ? `${ov.label} (${isId ? "per" : "as of"} ${asOf})` : ov.label}
                  className="font-mono-num inline-flex min-h-9 sm:min-h-7 items-center gap-1.5 rounded-[4px] border border-border bg-secondary/80 pl-2 pr-1 text-[10px] text-foreground"
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="max-w-[120px] truncate">{ov.label}</span>
                  {asOf && (
                    <span className="hidden text-[9px] text-[var(--ink-muted)] md:inline">
                      · {asOf}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveOverlay(ov.id)}
                    className="inline-flex min-h-[32px] min-w-[32px] size-7 cursor-pointer items-center justify-center rounded-[3px] text-[var(--ink-muted)] hover:bg-muted hover:text-foreground sm:min-h-7 sm:min-w-7 sm:size-7"
                    aria-label={`Remove ${ov.label}`}
                  >
                    <X size={11} />
                  </button>
                </span>
              )
            })}

            {activeOverlays.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onToggleCorrPane}
                  className={cn(
                    "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px]",
                    showCorrPane
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-secondary text-[var(--ink-secondary)]"
                  )}
                >
                  Corr {corrWindowLabel}
                </button>
                <button
                  type="button"
                  disabled={!canRebase}
                  onClick={onToggleRebased}
                  title={
                    canRebase
                      ? undefined
                      : isId
                        ? "Base 100 tidak tersedia saat nilai awal seri = 0"
                        : "Base 100 unavailable when starting series value is 0"
                  }
                  className={cn(
                    "font-mono-num min-h-9 sm:min-h-7 rounded-[4px] border px-2 text-[10px]",
                    canRebase ? "cursor-pointer" : "cursor-not-allowed opacity-50",
                    isRebasedActive
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "border-border bg-secondary text-[var(--ink-secondary)]"
                  )}
                >
                  {isRebasedActive ? "Base 100" : "Dual Axis"}
                </button>
                {autoRebasedNotice && isRebasedActive && (
                  <span className="font-mono-num rounded-[3px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/50 px-1.5 py-0.5 text-[9px] text-[var(--accent-phi)]">
                    {isId ? "Auto Base 100 · beda unit" : "Auto Base 100 · mixed units"}
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {hasChartData && (
          <Button
            variant="ghost"
            size="xs"
            onClick={onExportCsv}
            className="font-mono-num min-h-9 sm:min-h-7 text-[10px]"
          >
            <DownloadSimple size={12} />
            CSV
          </Button>
        )}

        {wikiHref && (
          <Button
            variant="ghost"
            size="xs"
            asChild
            className="min-h-9 sm:min-h-7 text-[11px] text-[var(--accent-phi)]"
          >
            <a href={wikiHref} target="_blank" rel="noreferrer">
              <span>Wiki</span>
              <ArrowSquareOut size={11} />
            </a>
          </Button>
        )}
      </div>
    </div>
  )
}
