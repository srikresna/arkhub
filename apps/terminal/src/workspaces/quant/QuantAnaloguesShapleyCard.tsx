import { useMemo } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { SlidersHorizontal } from "@phosphor-icons/react"
import type { QuantRollingShapleyBundle } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ASSET_SHORT_NAMES,
  DEFAULT_FACTOR_LABELS,
  FACTOR_PALETTE_DARK,
  FACTOR_PALETTE_LIGHT,
  orderQuantAssets
} from "./quantUiHelpers"

export type ShapleyHorizon = "1Y" | "3Y" | "5Y"
export type ShapleyViewMode = "r2" | "beta"

const SHAPLEY_WEEKS_MAP: Readonly<Record<ShapleyHorizon, number>> = {
  "1Y": 52,
  "3Y": 156,
  "5Y": 260
}

export interface QuantAnaloguesShapleyCardProps {
  readonly rollingShapley: QuantRollingShapleyBundle | null
  readonly isPending: boolean
  readonly shapleyAsset: string
  readonly shapleyHorizon: ShapleyHorizon
  readonly shapleyMode: ShapleyViewMode
  readonly theme: "dark" | "light"
  readonly isId: boolean
  readonly onChangeAsset: (asset: string) => void
  readonly onChangeHorizon: (horizon: ShapleyHorizon) => void
  readonly onChangeMode: (mode: ShapleyViewMode) => void
}

export function QuantAnaloguesShapleyCard({
  rollingShapley,
  isPending,
  shapleyAsset,
  shapleyHorizon,
  shapleyMode,
  theme,
  isId,
  onChangeAsset,
  onChangeHorizon,
  onChangeMode
}: QuantAnaloguesShapleyCardProps) {
  const factorPalette = theme === "light" ? FACTOR_PALETTE_LIGHT : FACTOR_PALETTE_DARK
  const selectableAssets = useMemo(
    () => orderQuantAssets(Object.keys(rollingShapley?.assets ?? {})),
    [rollingShapley?.assets]
  )
  const shapleyEntry = rollingShapley?.assets[shapleyAsset] ?? null

  const shapleyChart = useMemo(() => {
    const pts = shapleyEntry?.points ?? []
    if (pts.length === 0) {
      return { rows: [] as Record<string, string | number | null>[], factorIds: [] as string[] }
    }
    const maxWeeks = SHAPLEY_WEEKS_MAP[shapleyHorizon]
    const sliced = pts.slice(-maxWeeks)
    const factorSet = new Set<string>()
    for (const pt of sliced) {
      const source = shapleyMode === "r2" ? pt.shapleyR2 : pt.ewmaBeta
      for (const fid of Object.keys(source ?? {})) factorSet.add(fid)
    }
    const factorIds = Array.from(factorSet)
    const rows = sliced.map((pt) => {
      const row: Record<string, string | number | null> = {
        ts: pt.ts,
        totalR2Pct: Number((pt.totalR2 * 100).toFixed(1))
      }
      for (const fid of factorIds) {
        if (shapleyMode === "r2") {
          const v = pt.shapleyR2[fid]
          row[fid] = typeof v === "number" ? Number((v * 100).toFixed(2)) : 0
        } else {
          const v = pt.ewmaBeta[fid]
          row[fid] = typeof v === "number" ? Number(v.toFixed(3)) : null
        }
      }
      return row
    })
    return { rows, factorIds }
  }, [shapleyEntry, shapleyHorizon, shapleyMode])

  const factorDisplayLabel = (fid: string) => {
    const fallback = DEFAULT_FACTOR_LABELS[fid]
    if (fallback) return isId ? fallback.id : fallback.en
    return rollingShapley?.factor_labels[fid] ?? fid
  }

  return (
    <Card>
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId ? "Tren Pendorong Makro (" : "Rolling Macro Attribution ("}
              <GlossaryTerm termKey="active_drivers_shapley" label="Shapley R²" />
              {isId ? " & Sensitivitas β)" : " & EWMA β)"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Menunjukkan faktor makro mana yang mendominasi pergerakan aset dan bagaimana arah sensitivitasnya bergeser selama 1–5 tahun."
              : "Shows which macro factors dominate asset variance and how factor sensitivities evolve over 1Y–5Y windows."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={shapleyAsset}
            onChange={(e) => onChangeAsset(e.target.value)}
            aria-label={isId ? "Pilih aset Shapley" : "Select Shapley asset"}
            className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
          >
            {selectableAssets.map((sym) => (
              <option key={sym} value={sym}>
                {ASSET_SHORT_NAMES[sym] ? `${sym} · ${ASSET_SHORT_NAMES[sym]}` : sym}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            {(["1Y", "3Y", "5Y"] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onChangeHorizon(h)}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[11px] font-medium transition-colors",
                  shapleyHorizon === h
                    ? "bg-card text-[var(--accent-phi)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {h}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => onChangeMode("r2")}
              className={cn(
                "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                shapleyMode === "r2"
                  ? "bg-card text-[var(--accent-phi)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              Shapley R² %
            </button>
            <button
              type="button"
              onClick={() => onChangeMode("beta")}
              className={cn(
                "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                shapleyMode === "beta"
                  ? "bg-card text-[var(--accent-phi)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              EWMA β
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isPending ? (
          <Skeleton className="h-72 w-full" />
        ) : !shapleyEntry || shapleyChart.rows.length === 0 ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Data tren Shapley bergulir belum tersedia untuk aset ini."
              : "Rolling Shapley attribution data is not yet available for this asset."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Total R² Terbaru" : "Latest Total R²"}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {shapleyEntry.latest ? `${(shapleyEntry.latest.totalR2 * 100).toFixed(1)}%` : "—"}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Pendorong Dominan" : "Dominant Driver"}
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-[var(--accent-phi)]">
                  {shapleyEntry.latest?.topFactor
                    ? factorDisplayLabel(shapleyEntry.latest.topFactor)
                    : "—"}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Jendela & Half-Life" : "Window & Half-Life"}
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {rollingShapley?.window_days ?? 60}D · HL {rollingShapley?.half_life_days ?? 20}D
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Titik Mingguan" : "Weekly Samples"}
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {shapleyChart.rows.length} ({shapleyEntry.latest?.ts ?? "—"})
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {shapleyChart.factorIds.map((fid) => (
                <span
                  key={fid}
                  className="font-mono-num inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-secondary/50 px-2 py-0.5 text-[10px] text-foreground"
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: factorPalette[fid] ?? "var(--accent-phi)" }}
                  />
                  <span>{factorDisplayLabel(fid)}</span>
                </span>
              ))}
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  key={shapleyMode}
                  data={shapleyChart.rows}
                  margin={{ top: 8, right: 12, left: 0, bottom: 2 }}
                >
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} />
                  <YAxis
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={46}
                    domain={shapleyMode === "r2" ? [0, "auto"] : ["auto", "auto"]}
                    tickFormatter={(v) => (shapleyMode === "r2" ? `${v}%` : String(v))}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(val) =>
                          typeof val === "number"
                            ? shapleyMode === "r2"
                              ? `${val.toFixed(1)}%`
                              : formatSigned(val, 2)
                            : String(val)
                        }
                      />
                    }
                    cursor={RECHARTS_LINE_CURSOR}
                  />
                  {shapleyMode === "beta" && (
                    <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                  )}
                  {shapleyMode === "r2"
                    ? shapleyChart.factorIds.map((fid) => {
                        const color = factorPalette[fid] ?? "var(--accent-phi)"
                        return (
                          <Area
                            key={fid}
                            type="monotone"
                            stackId="shapley"
                            dataKey={fid}
                            name={factorDisplayLabel(fid)}
                            stroke={color}
                            fill={color}
                            fillOpacity={0.34}
                            strokeWidth={1.3}
                            isAnimationActive={false}
                          />
                        )
                      })
                    : shapleyChart.factorIds.map((fid) => {
                        const color = factorPalette[fid] ?? "var(--accent-phi)"
                        return (
                          <Line
                            key={fid}
                            type="monotone"
                            dataKey={fid}
                            name={factorDisplayLabel(fid)}
                            stroke={color}
                            strokeWidth={1.7}
                            dot={false}
                            connectNulls
                            isAnimationActive={false}
                          />
                        )
                      })}
                  {shapleyMode === "r2" && (
                    <Line
                      type="monotone"
                      dataKey="totalR2Pct"
                      name={isId ? "Total R² (%)" : "Total R² (%)"}
                      stroke="var(--ink-primary)"
                      strokeWidth={1.8}
                      strokeDasharray="3 2"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
