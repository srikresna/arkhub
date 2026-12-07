import { useMemo, useState } from "react"
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import type { I096PlumbingEnergyChartsBundle } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import {
  eiaWowPolarityTone,
  formatEiaInventoryValue,
  formatEiaWowChange,
  isFiniteNum as isNum,
  scaleEiaValue
} from "@/lib/i096Format"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR
} from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

interface FlowI096EnergyChartProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

interface EiaSeriesSpec {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly rawUnit: "MBBL" | "BCF"
  readonly displayUnit: "M bbl" | "BCF"
}

const EIA_SERIES_SPECS: readonly EiaSeriesSpec[] = [
  {
    id: "WCESTUS1",
    labelId: "Minyak Mentah AS (ex-SPR)",
    labelEn: "US Crude ex-SPR",
    rawUnit: "MBBL",
    displayUnit: "M bbl"
  },
  {
    id: "W_EPC0_SAX_YCUOK_MBBL",
    labelId: "Cushing OK",
    labelEn: "Cushing OK",
    rawUnit: "MBBL",
    displayUnit: "M bbl"
  },
  {
    id: "WCSSTUS1",
    labelId: "Cadangan Strategis (SPR)",
    labelEn: "US SPR",
    rawUnit: "MBBL",
    displayUnit: "M bbl"
  },
  {
    id: "WGTSTUS1",
    labelId: "Bensin (Gasoline)",
    labelEn: "Gasoline",
    rawUnit: "MBBL",
    displayUnit: "M bbl"
  },
  {
    id: "WDISTUS1",
    labelId: "Distilat (Diesel/Heating)",
    labelEn: "Distillates",
    rawUnit: "MBBL",
    displayUnit: "M bbl"
  },
  {
    id: "NW2_EPG0_SWO_R48_BCF",
    labelId: "Gas Alam Lower-48",
    labelEn: "Lower-48 NatGas",
    rawUnit: "BCF",
    displayUnit: "BCF"
  }
]

export function FlowI096EnergyChart({
  isId,
  deepBundles,
  asOfUtc
}: FlowI096EnergyChartProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [selectedId, setSelectedId] = useState<string>(EIA_SERIES_SPECS[0].id)
  const [lookbackWeeks, setLookbackWeeks] = useState<26 | 52 | 104>(52)

  const data = (deepBundles?.i096_plumbing_energy_charts ??
    null) as I096PlumbingEnergyChartsBundle | null
  const eiaMap = data?.eia_weekly_history ?? null

  const activeSpec =
    EIA_SERIES_SPECS.find((s) => s.id === selectedId) ?? EIA_SERIES_SPECS[0]

  const { rows, latestRaw, hasSeasonalBand, totalPoints } = useMemo(() => {
    const rawList = eiaMap?.[activeSpec.id] ?? []
    const sliced = rawList.slice(-lookbackWeeks)
    let seasonalFound = false
    const mapped = sliced.map((pt) => {
      const p25 = scaleEiaValue(pt.seasonal_p25, activeSpec.rawUnit)
      const p75 = scaleEiaValue(pt.seasonal_p75, activeSpec.rawUnit)
      const med = scaleEiaValue(pt.seasonal_median, activeSpec.rawUnit)
      if (isNum(p25) && isNum(p75)) seasonalFound = true
      return {
        ts: pt.ts.slice(0, 10),
        level: scaleEiaValue(pt.value, activeSpec.rawUnit),
        wow: scaleEiaValue(pt.wow_change, activeSpec.rawUnit),
        seasonalMedian: med,
        seasonalBand: isNum(p25) && isNum(p75) ? ([p25, p75] as [number, number]) : null
      }
    })
    return {
      rows: mapped,
      latestRaw: rawList[rawList.length - 1] ?? null,
      hasSeasonalBand: seasonalFound,
      totalPoints: rawList.length
    }
  }, [eiaMap, activeSpec, lookbackWeeks])

  const hasAnySeries = Boolean(
    eiaMap && Object.values(eiaMap).some((arr) => Array.isArray(arr) && arr.length > 0)
  )

  const isSpr = activeSpec.id === "WCSSTUS1"
  const wowTone = eiaWowPolarityTone(
    isSpr && isNum(latestRaw?.wow_change) ? -latestRaw.wow_change : latestRaw?.wow_change
  )

  return (
    <FunnelPanel
      title={
        isId
          ? `EIA Inventaris Energi Mingguan AS, Pita Musiman 5Y & WoW (M bbl / BCF)`
          : `US EIA Energy Inventory, 5Y Seasonal Band (P25–P75) & Weekly Build/Draw`
      }
      stage="LOCAL"
      glossaryKey={
        (WATCH_GLOSSARY as Readonly<Record<string, unknown>>).eia_weekly_inventory
          ? "eia_weekly_inventory"
          : "cme_rnsk_basis_momentum"
      }
      asOfUtc={latestRaw?.ts ?? data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? isSpr
            ? "Cadangan Strategis AS (SPR / WCSSTUS1) memiliki polaritas terbalik terhadap stok komersial: pelepasan SPR (−, merah) menambah pasokan minyak ke pasar (bearish), sedangkan pengisian ulang SPR (+, hijau) menyerap pasokan pasar (bullish)."
            : "Menampilkan tren stok fisik energi AS dibandingkan pita musiman 5 tahun (P25–P75 & Median) serta batang perubahan mingguan WoW. Penambahan stok komersial (+ Build, merah) cenderung bearish untuk harga energi; penarikan stok (− Draw, hijau) cenderung bullish."
          : isSpr
            ? "US Strategic Petroleum Reserve (SPR / WCSSTUS1) carries inverted market polarity vs commercial stocks: SPR release (−, red) adds market supply (bearish), while SPR refill (+, green) absorbs open-market supply (bullish)."
            : "Plots official US EIA physical energy inventories against 5-year same-week seasonal bands (P25–P75 & Median) and weekly build/draw bars. Commercial inventory builds (+, red) are typically bearish for energy prices while draws (−, green) are bullish."
      }
      headerRight={
        latestRaw ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="phi">
              {formatEiaInventoryValue(latestRaw.value, activeSpec.rawUnit)}
            </Badge>
            <Badge variant={wowTone === "loss" ? "loss" : wowTone === "profit" ? "profit" : "outline"}>
              WoW {formatEiaWowChange(latestRaw.wow_change, activeSpec.rawUnit)}
            </Badge>
            {isNum(latestRaw.pctile_5y) && (
              <Badge
                variant={
                  isSpr
                    ? "secondary"
                    : latestRaw.pctile_5y <= 25
                      ? "profit"
                      : latestRaw.pctile_5y >= 75
                        ? "loss"
                        : "secondary"
                }
              >
                5Y P{Math.round(latestRaw.pctile_5y)}
              </Badge>
            )}
          </div>
        ) : undefined
      }
    >
      {!hasAnySeries ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu riwayat 26-minggu inventaris mingguan EIA API v2."
            : "Awaiting 26-week EIA Open Data API v2 weekly inventory history."}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {EIA_SERIES_SPECS.map((s) => {
                const count = eiaMap?.[s.id]?.length ?? 0
                const active = s.id === activeSpec.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] uppercase transition-colors sm:min-h-6"
                    style={{
                      background: active ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                      color: active ? "var(--accent-phi)" : "var(--ink-secondary)",
                      borderColor: active ? "var(--accent-phi)" : "var(--border-subtle)"
                    }}
                  >
                    {isId ? s.labelId : s.labelEn}
                    {count > 0 ? ` (${count})` : ""}
                  </button>
                )
              })}
            </div>
            {totalPoints > 26 && (
              <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
                {([26, 52, ...(totalPoints > 52 ? ([104] as const) : [])] as readonly (26 | 52 | 104)[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setLookbackWeeks(w)}
                    className="font-mono-num min-h-[36px] cursor-pointer rounded-[3px] px-2 py-0.5 text-[10px] sm:min-h-6"
                    style={{
                      background: lookbackWeeks === w ? "var(--bg-surface)" : "transparent",
                      color: lookbackWeeks === w ? "var(--accent-phi)" : "var(--ink-muted)"
                    }}
                  >
                    {w}W
                  </button>
                ))}
              </div>
            )}
          </div>

          {rows.length > 1 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={rows}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="ts"
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    minTickGap={22}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={54}
                    domain={["auto", "auto"]}
                    tickFormatter={(v) =>
                      activeSpec.rawUnit === "MBBL"
                        ? `${Number(v).toFixed(1)}`
                        : `${Number(v).toFixed(0)}`
                    }
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={46}
                    domain={["auto", "auto"]}
                    tickFormatter={(v) =>
                      activeSpec.rawUnit === "MBBL"
                        ? `${Number(v) > 0 ? "+" : ""}${Number(v).toFixed(1)}`
                        : `${Number(v) > 0 ? "+" : ""}${Number(v).toFixed(0)}`
                    }
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(v, name) => {
                          if (typeof v !== "number") return String(v)
                          const isWow = name.toLowerCase().includes("wow")
                          if (activeSpec.rawUnit === "MBBL") {
                            return `${isWow && v > 0 ? "+" : ""}${v.toFixed(2)} M bbl`
                          }
                          return `${isWow && v > 0 ? "+" : ""}${Math.round(v).toLocaleString("en-US")} BCF`
                        }}
                      />
                    }
                    cursor={RECHARTS_BAR_CURSOR}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="right" y={0} stroke="var(--border-strong)" />
                  {hasSeasonalBand && (
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="seasonalBand"
                      name={isId ? "Pita 5Y (P25–P75)" : "5Y P25–P75 Band"}
                      stroke="none"
                      fill={palette.blue}
                      fillOpacity={0.14}
                      tooltipType="none"
                      connectNulls
                      isAnimationActive={false}
                    />
                  )}
                  {hasSeasonalBand && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="seasonalMedian"
                      name={isId ? "Median Musiman 5Y" : "5Y Seasonal Median"}
                      stroke={palette.blue}
                      strokeWidth={1.4}
                      strokeDasharray="4 3"
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  )}
                  <Bar
                    yAxisId="right"
                    dataKey="wow"
                    name={`WoW (${activeSpec.displayUnit})`}
                    fill={palette.slate}
                    isAnimationActive={false}
                  >
                    {rows.map((entry) => (
                      <Cell
                        key={entry.ts}
                        fill={
                          !isNum(entry.wow) || entry.wow === 0
                            ? palette.slate
                            : isSpr
                              ? entry.wow > 0
                                ? palette.emerald
                                : palette.rose
                              : entry.wow > 0
                                ? palette.rose
                                : palette.emerald
                        }
                      />
                    ))}
                  </Bar>
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="level"
                    name={`${isId ? activeSpec.labelId : activeSpec.labelEn} (${activeSpec.displayUnit})`}
                    stroke={palette.gold}
                    strokeWidth={2.2}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId
                ? `Belum ada cukup observasi mingguan untuk ${activeSpec.labelId}.`
                : `Insufficient weekly observations for ${activeSpec.labelEn}.`}
            </div>
          )}

          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isSpr
              ? isId
                ? "SPR (WCSSTUS1 · Polaritas Terbalik): Batang Merah (−) = SPR Release menambah pasokan pasar (Bearish) · Batang Hijau (+) = SPR Refill menyerap pasokan (Bullish)"
                : "SPR (WCSSTUS1 · Inverted Polarity): Red Bar (−) = SPR release adds market supply (Bearish) · Green Bar (+) = SPR refill absorbs market supply (Bullish)"
              : isId
                ? "1 MBBL = 1.000 bbl (dikonversi ke Million Barrels · BCF untuk NatGas) · Batang Merah (+) = Build (Bearish) · Batang Hijau (−) = Draw (Bullish)"
                : "1 MBBL = 1,000 bbl (converted to Million Barrels · BCF for NatGas) · Red Bar (+) = Build (Bearish) · Green Bar (−) = Draw (Bullish)"}
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
