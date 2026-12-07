import { useMemo, useState } from "react"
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
import { ChartLineUp } from "@phosphor-icons/react"
import type { QuantEventBucketSlice } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { orderQuantAssets } from "./quantUiHelpers"

export interface QuantEventCarFanChartProps {
  readonly activeSlice: QuantEventBucketSlice | null
  readonly theme: "dark" | "light"
  readonly isId: boolean
  readonly carAsset?: string
  readonly onChangeCarAsset?: (symbol: string) => void
}

export function QuantEventCarFanChart({
  activeSlice,
  theme,
  isId,
  carAsset: controlledCarAsset,
  onChangeCarAsset
}: QuantEventCarFanChartProps) {
  const [internalCarAsset, setInternalCarAsset] = useState<string>("XAUUSD")
  const carAsset = controlledCarAsset ?? internalCarAsset
  const setCarAsset = onChangeCarAsset ?? setInternalCarAsset

  const selectableAssets = useMemo(
    () => orderQuantAssets(Object.keys(activeSlice?.assets ?? {})),
    [activeSlice?.assets]
  )

  const carLowSample = useMemo(() => {
    const rawCurve = activeSlice?.assets?.[carAsset]?.carCurve ?? []
    if (activeSlice?.lowSample || (activeSlice !== null && activeSlice.nEvents < 5)) return true
    if (rawCurve.length === 0) return false
    return rawCurve.every(
      (pt) =>
        pt.lowSample ||
        pt.n < 5 ||
        typeof pt.p25 !== "number" ||
        !Number.isFinite(pt.p25) ||
        typeof pt.p75 !== "number" ||
        !Number.isFinite(pt.p75)
    )
  }, [activeSlice, carAsset])

  const carFanData = useMemo(() => {
    const rawCurve = activeSlice?.assets?.[carAsset]?.carCurve ?? []
    return rawCurve.map((pt) => {
      const hasIqr =
        typeof pt.p25 === "number" &&
        Number.isFinite(pt.p25) &&
        typeof pt.p75 === "number" &&
        Number.isFinite(pt.p75)
      const hideBand = carLowSample || pt.lowSample || pt.n < 5 || !hasIqr
      return {
        t: pt.t,
        tLabel: pt.t > 0 ? `t+${pt.t}` : pt.t === 0 ? "t=0" : `t${pt.t}`,
        n: pt.n,
        median: typeof pt.median === "number" && Number.isFinite(pt.median) ? pt.median : null,
        mean: typeof pt.mean === "number" && Number.isFinite(pt.mean) ? pt.mean : null,
        p25: hideBand ? null : pt.p25,
        p75: hideBand ? null : pt.p75,
        iqrBand: !hideBand && hasIqr ? ([pt.p25 as number, pt.p75 as number] as const) : undefined
      }
    })
  }, [activeSlice, carAsset, carLowSample])

  const hasMeanSeries = useMemo(
    () => carFanData.some((pt) => typeof pt.mean === "number" && Number.isFinite(pt.mean)),
    [carFanData]
  )

  return (
    <div className="space-y-3 rounded-[6px] border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <ChartLineUp size={15} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? `Kurva Kumulatif Abnormal Return (CAR · t−5 → t+10) · ${carAsset}`
                : `Cumulative Abnormal Return (CAR Fan · t−5 → t+10) · ${carAsset}`}
            </span>
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {carLowSample
              ? isId
                ? "Sampel kecil (n < 5): pita kuartil disembunyikan untuk mencegah ilusi presisi"
                : "Small sample (n < 5): quartile band hidden to avoid false precision"
              : hasMeanSeries
                ? isId
                  ? "Basis 0.0% pada t−1 · Pita arsiran P25–P75 · Garis tebal Median · Garis putus Mean"
                  : "Rebased to 0.0% at t−1 · Shaded P25–P75 fan · Solid Median · Dashed Mean"
                : isId
                  ? "Basis 0.0% pada t−1 · Pita arsiran P25–P75 · Garis tebal Median"
                  : "Rebased to 0.0% at t−1 · Shaded P25–P75 fan · Solid Median"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-wrap gap-1">
            {(["XAUUSD", "ES1", "NQ1", "DXY", "BTCUSD", "CL1"] as const).map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setCarAsset(sym)}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] font-medium transition-colors",
                  carAsset === sym
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {sym}
              </button>
            ))}
          </div>
          <select
            value={carAsset}
            onChange={(e) => setCarAsset(e.target.value)}
            aria-label={isId ? "Pilih aset untuk kurva CAR" : "Select asset for CAR fan"}
            className="font-mono-num h-7 rounded-[4px] border border-border bg-secondary px-2 text-[11px] text-foreground"
          >
            {selectableAssets.map((sym) => (
              <option key={sym} value={sym}>
                {sym}
              </option>
            ))}
          </select>
        </div>
      </div>

      {carFanData.length > 1 ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={carFanData} margin={{ top: 10, right: 14, left: -8, bottom: 2 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis
                dataKey="t"
                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                tickFormatter={(v) => {
                  const num = Number(v)
                  return num > 0 ? `t+${num}` : num === 0 ? "t=0" : `t${num}`
                }}
              />
              <YAxis
                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                tickFormatter={(v) => `${v}%`}
                width={46}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    labelFormatter={(v) => {
                      const num = Number(v)
                      const found = carFanData.find((p) => p.t === num)
                      const tag = num > 0 ? `t+${num}` : num === 0 ? "t=0" : `t${num}`
                      return `${tag} (n=${found?.n ?? 0})`
                    }}
                    valueFormatter={(v) =>
                      typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)
                    }
                  />
                }
                cursor={RECHARTS_LINE_CURSOR}
              />
              <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
              <ReferenceLine
                x={0}
                stroke="var(--semantic-warn)"
                strokeDasharray="3 3"
                label={{
                  value: isId ? "Rilis" : "Release",
                  position: "insideTopRight",
                  fill: "var(--semantic-warn)",
                  fontSize: 10
                }}
              />
              {!carLowSample && (
                <Area
                  type="monotone"
                  dataKey="iqrBand"
                  name="P25–P75"
                  stroke="none"
                  fill="var(--accent-phi)"
                  fillOpacity={0.22}
                  tooltipType="none"
                  isAnimationActive={false}
                />
              )}
              {!carLowSample && (
                <Line
                  type="monotone"
                  dataKey="p75"
                  name="P75"
                  stroke="var(--semantic-profit)"
                  strokeOpacity={0.5}
                  strokeDasharray="2 3"
                  strokeWidth={1.1}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {!carLowSample && (
                <Line
                  type="monotone"
                  dataKey="p25"
                  name="P25"
                  stroke="var(--semantic-loss)"
                  strokeOpacity={0.5}
                  strokeDasharray="2 3"
                  strokeWidth={1.1}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {hasMeanSeries && (
                <Line
                  type="monotone"
                  dataKey="mean"
                  name={isId ? "Mean CAR (%)" : "Mean CAR (%)"}
                  stroke={theme === "dark" ? "#60a5fa" : "#1d4ed8"}
                  strokeDasharray="5 4"
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              <Line
                type="monotone"
                dataKey="median"
                name={isId ? "Median CAR (%)" : "Median CAR (%)"}
                stroke="var(--accent-phi)"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-56 items-center justify-center rounded-[4px] border border-dashed border-border bg-secondary/25 text-xs text-[var(--ink-muted)]">
          {isId
            ? `Kurva CAR untuk ${carAsset} belum tersedia pada kombinasi filter ini.`
            : `CAR curve for ${carAsset} is unavailable for this filter slice.`}
        </div>
      )}
    </div>
  )
}
