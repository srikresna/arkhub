import { useMemo } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend,
  Cell
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import type { DomainSectionProps } from "./types"

export function FinraSection({ summary, rawRows, activeEntity, asOfUtc, isId }: DomainSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const finraSummary = summary as {
    readonly rows?: readonly {
      readonly symbol?: string
      readonly short_ratio?: number
      readonly short_volume?: number
      readonly total_volume?: number
      readonly z_20d?: number | null
    }[]
  } | null

  const topRanked = useMemo(() => {
    const src = finraSummary?.rows ?? []
    if (src.length > 0) {
      return src.slice(0, 15).map((r) => ({
        symbol: String(r.symbol ?? "—"),
        shortRatioPct: Number(((r.short_ratio ?? 0) * 100).toFixed(1)),
        totalVolM: Number(((r.total_volume ?? 0) / 1_000_000).toFixed(2))
      }))
    }
    const bySym = new Map<string, { sv: number; tv: number }>()
    for (const r of rawRows) {
      const slot = bySym.get(r.entityKey) ?? { sv: 0, tv: 0 }
      slot.sv += Number(r.payloadJson.short_volume ?? 0)
      slot.tv += Number(r.payloadJson.total_volume ?? 0)
      bySym.set(r.entityKey, slot)
    }
    return Array.from(bySym.entries())
      .sort((a, b) => b[1].tv - a[1].tv)
      .slice(0, 15)
      .map(([symbol, v]) => ({
        symbol,
        shortRatioPct: v.tv > 0 ? Number(((v.sv / v.tv) * 100).toFixed(1)) : 0,
        totalVolM: Number((v.tv / 1_000_000).toFixed(2))
      }))
  }, [finraSummary, rawRows])

  const targetSym = activeEntity || topRanked[0]?.symbol || rawRows[0]?.entityKey
  const isFallbackTopTicker = !activeEntity && Boolean(targetSym)

  const dailyTimeline = useMemo(() => {
    const filtered = targetSym ? rawRows.filter((r) => r.entityKey === targetSym) : rawRows
    const byDate = new Map<string, { shortVol: number; totalVol: number }>()
    for (const r of filtered) {
      const sv = typeof r.payloadJson.short_volume === "number" ? r.payloadJson.short_volume : 0
      const tv = typeof r.payloadJson.total_volume === "number" ? r.payloadJson.total_volume : 0
      const slot = byDate.get(r.recordTs) ?? { shortVol: 0, totalVol: 0 }
      slot.shortVol += sv
      slot.totalVol += tv
      byDate.set(r.recordTs, slot)
    }
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([date, v]) => ({
        date,
        shortVolK: Math.round(v.shortVol / 1000),
        longVolK: Math.round(Math.max(0, v.totalVol - v.shortVol) / 1000),
        shortRatioPct: v.totalVol > 0 ? Number(((v.shortVol / v.totalVol) * 100).toFixed(1)) : 0
      }))
  }, [rawRows, targetSym])

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <FunnelPanel
          title={
            isId
              ? `Chart 1 · Volume Dark Pool & Rasio Short (${targetSym || "Top"}${isFallbackTopTicker ? " · Top Volume" : ""})`
              : `Chart 1 · Off-Exchange Volume & Short Ratio % (${targetSym || "Top"}${isFallbackTopTicker ? " · Top Volume" : ""})`
          }
          stage="LOCAL"
          glossaryKey="finra_short"
          asOfUtc={asOfUtc}
          beginnerSummary={
            isId
              ? `${isFallbackTopTicker ? `Saat filter 'Semua Entitas' aktif, grafik harian ini menampilkan emiten bervolume terbesar (${targetSym}). ` : ""}Garis emas menunjukkan persentase volume short di luar bursa (dark pool). Nilai ≤ 44% tergolong rendah, kisaran 44–55% netral, dan lonjakan ≥ 55% menandakan tekanan short/hedging institusi tinggi.`
              : `${isFallbackTopTicker ? `When 'All Entities' is active, this timeline displays the highest-volume ticker (${targetSym}). ` : ""}The gold line tracks daily off-exchange short ratio %. Readings <= 44% are low, 44–55% neutral, and >= 55% elevated hedging or distribution.`
          }
        >
          {dailyTimeline.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyTimeline} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                  <YAxis yAxisId="vol" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                  <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <Legend
                    wrapperStyle={{ fontSize: 11, color: "var(--ink-secondary)" }}
                    formatter={(value) => <span style={{ color: "var(--ink-secondary)" }}>{value}</span>}
                  />
                  <ReferenceLine yAxisId="pct" y={55} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                  <ReferenceLine yAxisId="pct" y={44} stroke="var(--semantic-profit)" strokeDasharray="3 3" />
                  <Bar yAxisId="vol" dataKey="shortVolK" name="Short Vol (k)" stackId="a" fill={palette.rose} isAnimationActive={false} />
                  <Bar yAxisId="vol" dataKey="longVolK" name="Other Vol (k)" stackId="a" fill={palette.emerald} fillOpacity={0.35} isAnimationActive={false} />
                  <Line yAxisId="pct" type="monotone" dataKey="shortRatioPct" name="Short Ratio %" stroke={palette.gold} strokeWidth={2} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Pilih ticker FINRA di kanan atas untuk melihat tren harian." : "Select a FINRA ticker above for daily short trends."}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="lg:col-span-5">
        <FunnelPanel
          title={isId ? "Chart 2 · Top-15 Tekanan Short Institusi (% Volume)" : "Chart 2 · Top-15 Institutional Short Pressure (%)"}
          stage="RAW"
          glossaryKey="finra_short"
          beginnerSummary={
            isId
              ? "Perbandingan rasio short harian pada 15 saham/ETF bervolume paling besar. Batang merah berarti ≥ 55% (tinggi), kuning 44–55% (netral), dan hijau ≤ 44% (rendah)."
              : "Short volume ratio across the 15 most actively traded tickers; red bars >= 55% (elevated), gold 44–55% (neutral), and green <= 44% (low)."
          }
        >
          {topRanked.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topRanked} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis type="category" dataKey="symbol" width={54} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <ReferenceLine x={55} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                  <ReferenceLine x={44} stroke="var(--semantic-profit)" strokeDasharray="3 3" />
                  <Bar dataKey="shortRatioPct" name="Short Ratio %" radius={[0, 2, 2, 0]} isAnimationActive={false}>
                    {topRanked.map((entry) => (
                      <Cell
                        key={entry.symbol}
                        fill={
                          entry.shortRatioPct >= 55
                            ? palette.rose
                            : entry.shortRatioPct <= 44
                              ? palette.emerald
                              : palette.gold
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Menunggu ringkasan FINRA." : "Awaiting FINRA summary."}
            </div>
          )}
        </FunnelPanel>
      </div>
    </div>
  )
}
