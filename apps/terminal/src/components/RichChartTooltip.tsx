import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { formatMetricValue, formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import type { ChartDataRow, OverlaySeriesOption, RawFoundationCardItem } from "./richChartMath"

export { RECHARTS_LINE_CURSOR }

interface TooltipEntry {
  readonly name?: string | number
  readonly dataKey?: string | number
  readonly value?: number | string | null
  readonly color?: string
  readonly stroke?: string
  readonly fill?: string
  readonly unit?: string
}

interface RichChartTooltipProps {
  readonly active?: boolean
  readonly label?: string | number
  readonly payload?: readonly TooltipEntry[]
  readonly valueFormatter?: (value: number | string, name: string) => string
  readonly labelFormatter?: (label: string | number) => string
  readonly isId?: boolean
  readonly overlayObsDateByTs?: ReadonlyMap<string, Readonly<Record<string, string>>>
  readonly overlayLatestAsOfByLabel?: ReadonlyMap<string, string>
}

export const INTERNAL_RECHARTS_TOOLTIP_KEYS = new Set<string>([
  "bandRange",
  "bandHi",
  "bandLo"
])

export function filterInternalTooltipPayload<T extends TooltipEntry>(
  payload: readonly T[] | undefined
): readonly T[] {
  if (!payload || payload.length === 0) return []
  return payload.filter((entry) => {
    const dk = entry.dataKey !== undefined && entry.dataKey !== null ? String(entry.dataKey) : ""
    const nm = entry.name !== undefined && entry.name !== null ? String(entry.name) : ""
    if (INTERNAL_RECHARTS_TOOLTIP_KEYS.has(dk) || INTERNAL_RECHARTS_TOOLTIP_KEYS.has(nm)) {
      return false
    }
    if (/^overlay\d+AsOf$/i.test(dk) || /^overlay\d+AsOf$/i.test(nm)) {
      return false
    }
    return true
  })
}

export function renderSigmaNormalCase(text: string) {
  if (!text.includes("σ")) return text
  const parts = text.split("σ")
  return parts.map((part, idx) => (
    <span key={idx}>
      {part}
      {idx < parts.length - 1 && <span className="normal-case">σ</span>}
    </span>
  ))
}

export function RichChartTooltip({
  active,
  label,
  payload,
  valueFormatter,
  labelFormatter,
  isId = false,
  overlayObsDateByTs,
  overlayLatestAsOfByLabel
}: RichChartTooltipProps) {
  const cleanPayload = filterInternalTooltipPayload(payload)
  if (!active || cleanPayload.length === 0) return null
  const labelStr = label !== undefined && label !== null ? String(label) : ""
  const obsMap = labelStr ? overlayObsDateByTs?.get(labelStr) : undefined

  const wrappedValueFormatter = (value: number | string, name: string) => {
    const base = valueFormatter
      ? valueFormatter(value, name)
      : typeof value === "number" && Number.isFinite(value)
        ? value.toLocaleString("en-US", { maximumFractionDigits: 3 })
        : String(value)
    const obsTs = obsMap?.[name] ?? overlayLatestAsOfByLabel?.get(name)
    if (obsTs) {
      return `${base} (${isId ? "per" : "as of"} ${obsTs})`
    }
    return base
  }

  return (
    <ChartTooltip
      active={active}
      label={label}
      payload={cleanPayload}
      valueFormatter={wrappedValueFormatter}
      labelFormatter={labelFormatter}
    />
  )
}

interface MobileOverlayLegendProps {
  readonly isId?: boolean
  readonly activeOverlays: readonly OverlaySeriesOption[]
  readonly overlayAsOfById?: ReadonlyMap<string, string>
  readonly latestRow: ChartDataRow | null
  readonly isRebasedActive: boolean
  readonly getOverlayColor: (ov: OverlaySeriesOption, idx: number) => string
}

export function RichChartMobileOverlayLegend({
  isId = false,
  activeOverlays,
  overlayAsOfById,
  latestRow,
  isRebasedActive,
  getOverlayColor
}: MobileOverlayLegendProps) {
  return (
    <div className="font-mono-num flex flex-wrap items-center gap-2 rounded-[4px] border border-border/70 bg-secondary/45 px-2.5 py-1.5 text-[10px]">
      {activeOverlays.map((ov, idx) => {
        const color = getOverlayColor(ov, idx)
        const plottedVal = latestRow?.[`overlay${idx}`]
        const rawVal = ov.points[ov.points.length - 1]?.[1]
        const asOf = overlayAsOfById?.get(ov.id) ?? ov.points[ov.points.length - 1]?.[0]?.slice(0, 10)
        const displayVal = isRebasedActive
          ? typeof plottedVal === "number"
            ? `${formatNumber(plottedVal, 1)} (idx)`
            : "—"
          : typeof rawVal === "number"
            ? formatMetricValue(rawVal, { unit: ov.unit, decimals: 2, seriesId: ov.id })
            : "—"
        return (
          <span key={ov.id} className="inline-flex items-center gap-1.5 text-foreground">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            <span className="max-w-[110px] truncate text-[var(--ink-secondary)]">{ov.label}:</span>
            <strong style={{ color }}>{displayVal}</strong>
            {asOf && (
              <span className="text-[9px] text-[var(--ink-muted)]">
                ({isId ? "per" : "as of"} {asOf})
              </span>
            )}
          </span>
        )
      })}
    </div>
  )
}

interface RichChartCorrPaneProps {
  readonly chartSyncId: string
  readonly isId: boolean
  readonly isMobile: boolean
  readonly isRebasedActive: boolean
  readonly activeOverlays: readonly OverlaySeriesOption[]
  readonly corrWindowLabel?: string
  readonly corrWindowCount?: number
  readonly corrObsUnitId?: string
  readonly corrObsUnitEn?: string
  readonly corrPaneData: {
    readonly rows: Record<string, string | number | undefined>[]
    readonly latest: (number | null)[]
    readonly hasAny: boolean
  }
  readonly getOverlayColor: (ov: OverlaySeriesOption, idx: number) => string
}

export function RichChartCorrPane({
  chartSyncId,
  isId,
  isMobile,
  isRebasedActive,
  activeOverlays,
  corrWindowLabel = "60D",
  corrWindowCount = 60,
  corrObsUnitId = "hari",
  corrObsUnitEn = "daily",
  corrPaneData,
  getOverlayColor
}: RichChartCorrPaneProps) {
  return (
    <div className="rounded-[5px] border border-border/80 bg-secondary/25 px-2.5 py-2">
      <div className="font-mono-num mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? `Korelasi Bergulir ${corrWindowLabel}` : `${corrWindowLabel} Rolling Correlation`}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {activeOverlays.map((ov, idx) => {
            const latestCorr = corrPaneData.latest[idx]
            const color = getOverlayColor(ov, idx)
            return (
              <span key={ov.id} className="inline-flex items-center gap-1.5 text-foreground">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="max-w-[110px] truncate text-[var(--ink-secondary)]">{ov.label}</span>
                <strong style={{ color }}>
                  {latestCorr !== null ? formatSigned(latestCorr, 2) : "—"}
                </strong>
              </span>
            )
          })}
        </div>
      </div>
      {corrPaneData.hasAny ? (
        <div className="h-24 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              syncId={chartSyncId}
              data={corrPaneData.rows}
              margin={{
                top: 4,
                right: activeOverlays.length > 0 && !isRebasedActive && !isMobile ? 62 : 8,
                left: 0,
                bottom: 0
              }}
            >
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="2 3" />
              <XAxis dataKey="ts" hide />
              <YAxis
                domain={[-1, 1]}
                ticks={[-1, 0, 1]}
                tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                width={isMobile ? 54 : 64}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    valueFormatter={(v) => (typeof v === "number" ? formatSigned(v, 2) : String(v))}
                  />
                }
                cursor={RECHARTS_LINE_CURSOR}
              />
              <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
              <ReferenceLine y={0.5} stroke="var(--border-subtle)" strokeDasharray="2 4" />
              <ReferenceLine y={-0.5} stroke="var(--border-subtle)" strokeDasharray="2 4" />
              {activeOverlays.map((ov, idx) => (
                <Line
                  key={ov.id}
                  type="monotone"
                  dataKey={`corr${idx}`}
                  name={`Corr ${corrWindowLabel} · ${ov.label}`}
                  stroke={getOverlayColor(ov, idx)}
                  strokeWidth={1.6}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="font-mono-num py-3 text-center text-[10px] text-[var(--ink-muted)]">
          {isId
            ? `Butuh minimal ${corrWindowCount} observasi ${corrObsUnitId} yang tumpang tindih untuk korelasi ${corrWindowLabel}.`
            : `Requires at least ${corrWindowCount} overlapping ${corrObsUnitEn} observations for ${corrWindowLabel} correlation.`}
        </div>
      )}
    </div>
  )
}

interface RichChartFoundationGridProps {
  readonly foundationCards: readonly RawFoundationCardItem[]
  readonly activeOverlayIds: readonly string[]
  readonly overlayOptions: readonly OverlaySeriesOption[]
  readonly onToggleOverlay: (id: string) => void
  readonly onOpenSeriesProvenance: (seriesId: string) => void
}

export function RichChartFoundationGrid({
  foundationCards,
  activeOverlayIds,
  overlayOptions,
  onToggleOverlay,
  onOpenSeriesProvenance
}: RichChartFoundationGridProps) {
  return (
    <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
      {foundationCards.map((fc) => {
        const isOverlayActive = Boolean(fc.overlayId && activeOverlayIds.includes(fc.overlayId))
        const canToggle = Boolean(
          fc.overlayId && overlayOptions.some((o) => o.id === fc.overlayId)
        )
        return (
          <button
            key={fc.id}
            type="button"
            onClick={() => {
              if (canToggle && fc.overlayId) onToggleOverlay(fc.overlayId)
              else if (fc.seriesId) onOpenSeriesProvenance(fc.seriesId)
            }}
            className={cn(
              "cursor-pointer rounded-[5px] border p-2.5 text-left transition-colors",
              isOverlayActive
                ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--ink-primary)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num truncate text-[10px] font-medium text-[var(--ink-secondary)] uppercase">
                {renderSigmaNormalCase(fc.label)}
              </span>
              {canToggle && (
                <span className="font-mono-num shrink-0 rounded-[3px] border border-[var(--accent-phi)]/35 bg-[var(--bg-surface)] px-1 py-0.2 text-[9px] font-semibold text-[var(--accent-phi)]">
                  {isOverlayActive ? "OVERLAY ON" : "+OVERLAY"}
                </span>
              )}
            </div>
            <div className="font-mono-num mt-1 text-sm font-semibold text-[var(--ink-primary)]">
              {fc.valueText}
            </div>
            <div className="font-mono-num mt-0.5 flex items-center justify-between gap-1 text-[10px]">
              {fc.deltaText ? (
                <span
                  style={{
                    color:
                      fc.deltaPositive === true
                        ? "var(--semantic-profit)"
                        : fc.deltaPositive === false
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                  }}
                >
                  {fc.deltaText}
                </span>
              ) : (
                <span className="text-[var(--ink-muted)]">—</span>
              )}
              {fc.ts && <span className="text-[var(--ink-muted)]">{fc.ts}</span>}
            </div>
          </button>
        )
      })}
    </div>
  )
}
