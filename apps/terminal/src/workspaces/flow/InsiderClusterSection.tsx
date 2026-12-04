import { useMemo } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import type { DomainSectionProps } from "./types"

export function SecInsiderSection({ summary, rawRows, asOfUtc, isId }: DomainSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const ins = summary as {
    readonly breadth?: {
      readonly buyers_count?: number
      readonly sellers_count?: number
      readonly buy_sell_ratio?: number
      readonly total_bought_usd?: number
      readonly total_sold_usd?: number
    }
    readonly clusters?: readonly {
      readonly ticker?: string
      readonly officer_count?: number
      readonly officers?: readonly { readonly filer_name?: string; readonly officer_title?: string | null }[]
      readonly total_value_usd?: number
    }[]
    readonly daily_timeline?: readonly {
      readonly date: string
      readonly buy_cnt: number
      readonly sell_cnt: number
      readonly buy_musd: number
      readonly sell_musd: number
    }[]
  } | null

  const timeline = useMemo(() => {
    if (ins?.daily_timeline && ins.daily_timeline.length > 0) return [...ins.daily_timeline]
    const todayPlusOne = new Date(Date.now() + 86400_000).toISOString().slice(0, 10)
    const byDt = new Map<string, { buy_cnt: number; sell_cnt: number; buy_musd: number; sell_musd: number }>()
    for (const r of rawRows) {
      if (r.recordTs > todayPlusOne) continue
      const code = String(r.payloadJson.transaction_code ?? "")
      const usd = Number(r.payloadJson.total_value_usd ?? 0) / 1_000_000
      const slot = byDt.get(r.recordTs) ?? { buy_cnt: 0, sell_cnt: 0, buy_musd: 0, sell_musd: 0 }
      if (code === "P") {
        slot.buy_cnt += 1
        slot.buy_musd = Number((slot.buy_musd + usd).toFixed(2))
      } else if (code === "S") {
        slot.sell_cnt += 1
        slot.sell_musd = Number((slot.sell_musd + usd).toFixed(2))
      }
      byDt.set(r.recordTs, slot)
    }
    return Array.from(byDt.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-20)
      .map(([date, v]) => ({ date, ...v }))
  }, [ins, rawRows])

  const clusterBars = useMemo(
    () =>
      (ins?.clusters ?? []).slice(0, 12).map((c) => ({
        ticker: String(c.ticker ?? "—"),
        officers: c.officer_count ?? c.officers?.length ?? 0,
        boughtM: Number(((c.total_value_usd ?? 0) / 1_000_000).toFixed(2))
      })),
    [ins?.clusters]
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Form 4 Buyers (7d)</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--semantic-profit)" }}>
            {ins?.breadth?.buyers_count ?? "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Form 4 Sellers (7d)</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--semantic-loss)" }}>
            {ins?.breadth?.sellers_count ?? "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Buy / Sell Ratio</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--accent-phi)" }}>
            {typeof ins?.breadth?.buy_sell_ratio === "number" && Number.isFinite(ins.breadth.buy_sell_ratio)
              ? ins.breadth.buy_sell_ratio.toFixed(2)
              : "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Open-Market Bought</div>
          <div className="font-mono-num mt-1 text-lg font-semibold">
            ${formatNumber((ins?.breadth?.total_bought_usd ?? 0) / 1_000_000, 1)}M
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? "Chart 1 · Aktivitas Beli (P) vs Jual (S) Orang Dalam Harian (SEC Form 4)" : "Chart 1 · Daily SEC Form 4 Open-Market Buys vs Sells"}
            stage="LOCAL"
            glossaryKey="sec_insider"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Fokus utama adalah batang hijau (pembelian pasar terbuka dengan uang pribadi eksekutif). Catatan: saat ini aktif untuk SEC Form 4; Form 13F & 8-K belum termasuk cakupan."
                : "Focus on green open-market insider purchases with personal cash. Scope note: active for SEC Form 4; Form 13F & 8-K are not yet included."
            }
          >
            {timeline.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeline} margin={{ left: 2, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={18} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="buy_cnt" name="Open-Market Buys (P)" fill={palette.emerald} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="sell_cnt" name="Open-Market Sells (S)" fill={palette.rose} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu histori transaksi Form 4." : "Awaiting Form 4 transaction timeline."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Chart 2 · Cluster Buying Eksekutif (Nilai Beli $M)" : "Chart 2 · Executive Cluster Buying ($M Bought)"}
            stage="LOCAL"
            glossaryKey="sec_insider"
            beginnerSummary={
              isId
                ? "Cluster Buying terjadi saat beberapa eksekutif/direktur di satu perusahaan yang sama kompak membeli sahamnya secara bersamaan."
                : "Cluster buying highlights tickers where multiple executives simultaneously bought shares on the open market."
            }
          >
            {clusterBars.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={clusterBars} layout="vertical" margin={{ left: 6, right: 16 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis type="category" dataKey="ticker" width={54} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Bar dataKey="boughtM" name="Bought ($M)" fill={palette.emerald} radius={[0, 2, 2, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Tidak ada cluster buying signifikan dalam 7 hari terakhir." : "No multi-officer buy clusters in the past 7 days."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>
    </div>
  )
}
