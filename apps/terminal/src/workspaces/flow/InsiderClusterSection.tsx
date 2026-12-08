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

export function formatInsiderBuySellRatio(
  buyers: number | null | undefined,
  sellers: number | null | undefined,
  ratio: number | null | undefined,
  isId = false
): string {
  if (
    typeof buyers === "number" &&
    buyers > 0 &&
    typeof sellers === "number" &&
    sellers === 0
  ) {
    return isId ? "∞ (Beli Saja)" : "∞ (Buy-Only)"
  }
  if (ratio === Number.POSITIVE_INFINITY) {
    return isId ? "∞ (Beli Saja)" : "∞ (Buy-Only)"
  }
  if (typeof ratio === "number" && Number.isFinite(ratio)) {
    return ratio.toFixed(2)
  }
  return "—"
}

export function SecInsiderSection({ summary, rawRows, activeEntity, asOfUtc, isId }: DomainSectionProps) {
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

  const targetTicker = (activeEntity ?? "").trim().toUpperCase()
  const isFiltered = targetTicker.length > 0

  const scopedRows = useMemo(() => {
    if (!isFiltered) return rawRows
    return rawRows.filter((r) => String(r.entityKey ?? "").trim().toUpperCase() === targetTicker)
  }, [rawRows, isFiltered, targetTicker])

  const timeline = useMemo(() => {
    if (!isFiltered && ins?.daily_timeline && ins.daily_timeline.length > 0) {
      return [...ins.daily_timeline]
    }
    const todayPlusOne = new Date(Date.now() + 86400_000).toISOString().slice(0, 10)
    const byDt = new Map<string, { buy_cnt: number; sell_cnt: number; buy_musd: number; sell_musd: number }>()
    for (const r of scopedRows) {
      const dateKey = String(r.recordTs ?? "").slice(0, 10)
      if (!dateKey || dateKey > todayPlusOne) continue
      const payload = r.payloadJson ?? {}
      const code = String(payload.transaction_code ?? "").toUpperCase()
      const rawUsd = Number(payload.total_value_usd ?? 0)
      const usd = Number.isFinite(rawUsd) ? rawUsd / 1_000_000 : 0
      const slot = byDt.get(dateKey) ?? { buy_cnt: 0, sell_cnt: 0, buy_musd: 0, sell_musd: 0 }
      if (code === "P") {
        slot.buy_cnt += 1
        slot.buy_musd = Number((slot.buy_musd + usd).toFixed(2))
      } else if (code === "S") {
        slot.sell_cnt += 1
        slot.sell_musd = Number((slot.sell_musd + usd).toFixed(2))
      }
      byDt.set(dateKey, slot)
    }
    return Array.from(byDt.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-20)
      .map(([date, v]) => ({ date, ...v }))
  }, [ins, scopedRows, isFiltered])

  const clusterBars = useMemo(() => {
    const base = ins?.clusters ?? []
    const matched = isFiltered
      ? base.filter((c) => String(c.ticker ?? "").trim().toUpperCase() === targetTicker)
      : base
    return matched.slice(0, 12).map((c) => {
      const rawVal = Number(c.total_value_usd ?? 0)
      return {
        ticker: String(c.ticker ?? "—"),
        officers: c.officer_count ?? c.officers?.length ?? 0,
        boughtM: Number.isFinite(rawVal) ? Number((rawVal / 1_000_000).toFixed(2)) : 0
      }
    })
  }, [ins?.clusters, isFiltered, targetTicker])

  const effectiveBreadth = useMemo(() => {
    if (!isFiltered) return ins?.breadth ?? null
    if (scopedRows.length === 0) return null
    let buyers = 0
    let sellers = 0
    let boughtUsd = 0
    let soldUsd = 0
    for (const r of scopedRows) {
      const payload = r.payloadJson ?? {}
      const code = String(payload.transaction_code ?? "").toUpperCase()
      const rawUsd = Number(payload.total_value_usd ?? 0)
      const val = Number.isFinite(rawUsd) ? rawUsd : 0
      if (code === "P") {
        buyers += 1
        boughtUsd += val
      } else if (code === "S") {
        sellers += 1
        soldUsd += val
      }
    }
    const ratio = sellers > 0 ? buyers / sellers : buyers > 0 ? Number.POSITIVE_INFINITY : 0
    return {
      buyers_count: buyers,
      sellers_count: sellers,
      buy_sell_ratio: ratio,
      total_bought_usd: boughtUsd,
      total_sold_usd: soldUsd
    }
  }, [ins?.breadth, isFiltered, scopedRows])

  const hasBreadth = Boolean(
    effectiveBreadth &&
      (typeof effectiveBreadth.buyers_count === "number" ||
        typeof effectiveBreadth.sellers_count === "number" ||
        typeof effectiveBreadth.buy_sell_ratio === "number" ||
        typeof effectiveBreadth.total_bought_usd === "number")
  )
  const hasAnyData = hasBreadth || timeline.length > 0 || clusterBars.length > 0

  if (!hasAnyData) {
    return (
      <FunnelPanel
        title={isId ? "SEC Form 4 · Aktivitas Orang Dalam (Insiders)" : "SEC Form 4 · Open-Market Insider Activity"}
        stage="LOCAL"
        glossaryKey="sec_insider"
        asOfUtc={asOfUtc}
      >
        <div className="hairline-subtle flex flex-col items-center justify-center gap-1.5 px-4 py-10 text-center text-xs">
          <div className="font-semibold text-foreground">
            {isId
              ? "Belum ada transaksi SEC Form 4 yang tersedia untuk filter ini."
              : "No SEC Form 4 open-market filings available for this filter."}
          </div>
          <div className="max-w-md text-[11px] text-[var(--ink-muted)]">
            {isId
              ? "Pipeline SEC EDGAR Form 4 hanya mencatat pembelian (P) dan penjualan (S) pasar terbuka terbaru. Coba pilih 'Semua Entitas' atau cek kembali setelah jadwal sinkronisasi berikutnya."
              : "The SEC EDGAR Form 4 pipeline tracks recent open-market purchases (P) and sales (S). Select 'All Entities' or check back after the next filing sync."}
          </div>
        </div>
      </FunnelPanel>
    )
  }

  const totalBoughtUsd =
    typeof effectiveBreadth?.total_bought_usd === "number" && Number.isFinite(effectiveBreadth.total_bought_usd)
      ? effectiveBreadth.total_bought_usd
      : null

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
            {isFiltered ? `${targetTicker} Form 4 Buyers` : "Form 4 Buyers (7d)"}
          </div>
          <div
            className="font-mono-num mt-1 text-lg font-semibold"
            style={{
              color:
                typeof effectiveBreadth?.buyers_count === "number" && effectiveBreadth.buyers_count > 0
                  ? "var(--semantic-profit)"
                  : "var(--ink-muted)"
            }}
          >
            {effectiveBreadth?.buyers_count ?? "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
            {isFiltered ? `${targetTicker} Form 4 Sellers` : "Form 4 Sellers (7d)"}
          </div>
          <div
            className="font-mono-num mt-1 text-lg font-semibold"
            style={{
              color:
                typeof effectiveBreadth?.sellers_count === "number" && effectiveBreadth.sellers_count > 0
                  ? "var(--semantic-loss)"
                  : "var(--ink-muted)"
            }}
          >
            {effectiveBreadth?.sellers_count ?? "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Buy / Sell Ratio</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--accent-phi)" }}>
            {formatInsiderBuySellRatio(
              effectiveBreadth?.buyers_count,
              effectiveBreadth?.sellers_count,
              effectiveBreadth?.buy_sell_ratio,
              isId
            )}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Open-Market Bought</div>
          <div className="font-mono-num mt-1 text-lg font-semibold">
            {totalBoughtUsd !== null ? `$${formatNumber(totalBoughtUsd / 1_000_000, 1)}M` : "—"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={
              isId
                ? `Chart 1 · Aktivitas Beli (P) vs Jual (S) Orang Dalam Harian${isFiltered ? ` (${targetTicker})` : " (SEC Form 4)"}`
                : `Chart 1 · Daily SEC Form 4 Open-Market Buys vs Sells${isFiltered ? ` (${targetTicker})` : ""}`
            }
            stage="LOCAL"
            glossaryKey="sec_insider"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Fokus utama adalah batang hijau (pembelian pasar terbuka dengan uang pribadi eksekutif) dari laporan SEC Form 4. Kepemilikan institusional SEC Form 13F tersedia pada tab Arus Spot ETF & Divergensi."
                : "Focus on green open-market insider purchases with personal cash from SEC Form 4 filings. Institutional SEC Form 13F holdings are tracked in Spot ETF Flows and Divergence."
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
                {isId ? "Tidak ada histori transaksi Form 4 pada jendela ini." : "No Form 4 daily transactions in this window."}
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
                ? "Cluster Buying terjadi saat beberapa eksekutif atau direktur di satu perusahaan yang sama membeli saham secara serentak di pasar terbuka."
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
