import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import type { I096PlumbingEnergyChartsBundle } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import {
  isFiniteNum as isNum,
  resolveLatestOfrRepoSpread
} from "@/lib/i096Format"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

export type PlumbingChartTab = "repo" | "auctions"

interface MacroI096PlumbingChartsProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly defaultTab?: PlumbingChartTab
}

type AuctionTenorFilter = "10Y" | "30Y"

function fmtBpValue(bp: number | null | undefined): string {
  if (!isNum(bp)) return "—"
  return `${bp > 0 ? "+" : ""}${bp.toFixed(1)} bp`
}

export function MacroI096PlumbingCharts({
  isId,
  deepBundles,
  asOfUtc,
  defaultTab = "repo"
}: MacroI096PlumbingChartsProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [tab, setTab] = useState<PlumbingChartTab>(defaultTab)
  const [tenor, setTenor] = useState<AuctionTenorFilter>("10Y")

  const data = (deepBundles?.i096_plumbing_energy_charts ??
    null) as I096PlumbingEnergyChartsBundle | null
  const repoHistory = data?.ofr_repo_history ?? []
  const auctionHistory = data?.auction_allotments_history ?? []

  const dvpSpread = useMemo(
    () => resolveLatestOfrRepoSpread(repoHistory, "dvp_rate", "sofr_rate"),
    [repoHistory]
  )
  const gcfSpread = useMemo(
    () => resolveLatestOfrRepoSpread(repoHistory, "gcf_rate", "sofr_rate"),
    [repoHistory]
  )
  const triSpread = useMemo(
    () => resolveLatestOfrRepoSpread(repoHistory, "tri_rate", "sofr_rate"),
    [repoHistory]
  )
  const hasRepoSpreads =
    dvpSpread.spreadBp !== null || gcfSpread.spreadBp !== null || triSpread.spreadBp !== null
  const staggeredSpreadTs = dvpSpread.isStaggered
    ? dvpSpread.ts
    : gcfSpread.isStaggered
      ? gcfSpread.ts
      : triSpread.isStaggered
        ? triSpread.ts
        : null

  const filteredAuctions = useMemo(() => {
    const matched = auctionHistory.filter((a) => a.tenor.toUpperCase() === tenor)
    return matched.slice(-12).map((a) => ({
      ...a,
      label: a.ts.slice(0, 10)
    }))
  }, [auctionHistory, tenor])

  const hasAny = repoHistory.length > 0 || auctionHistory.length > 0

  return (
    <FunnelPanel
      title={
        isId
          ? "Grafik Plumbing & Lelang: 90D OFR Repo Trio vs SOFR & Alokasi Investor Lelang 10Y/30Y"
          : "Plumbing & Auction Charts: 90D OFR Repo Trio vs SOFR & 10Y/30Y Auction Investor Demand"
      }
      stage="LOCAL"
      glossaryKey={tab === "auctions" ? "fiscal_mts_allotments" : "ofr_stfm_fsi"}
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Memantau selisih harian antara suku bunga repo DVP, GCF, dan Tri-Party terhadap SOFR (lonjakan spread menandakan kelangkaan kolateral/pendanaan dolar) serta porsi penyerapan Indirect/Asing, Direct, dan Primary Dealer pada 12 lelang UST 10Y & 30Y terakhir."
          : "Monitors daily spreads of OFR DVP, GCF, and Tri-Party repo rates against SOFR (widening spreads flag funding/collateral stress) alongside Indirect/Foreign, Direct, and Primary Dealer take-down shares across the last 12 10Y and 30Y Treasury auctions."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: "repo", labelId: "Repo vs SOFR 90D", labelEn: "Repo vs SOFR 90D" },
              { id: "auctions", labelId: "Lelang 10Y/30Y", labelEn: "10Y/30Y Auctions" }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="font-mono-num min-h-6 cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] uppercase transition-colors"
              style={{
                background: tab === t.id ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                color: tab === t.id ? "var(--accent-phi)" : "var(--ink-secondary)",
                borderColor: tab === t.id ? "var(--accent-phi)" : "var(--border-subtle)"
              }}
            >
              {isId ? t.labelId : t.labelEn}
            </button>
          ))}
        </div>
      }
    >
      {!hasAny ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu data historis OFR Repo & Alokasi Lelang Treasury."
            : "Awaiting OFR Repo & Treasury Auction Allotment history snapshot."}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          {tab === "repo" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "90 Hari Kerja OFR Repo Trio (DVP / GCF / Tri-Party) vs SOFR (% · 2 Desimal)"
                    : "90D OFR Repo Trio (DVP / GCF / Tri-Party) vs SOFR (% · 2 Decimals)"}
                </span>
                {hasRepoSpreads && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        isNum(dvpSpread.spreadBp) && dvpSpread.spreadBp >= 10
                          ? "loss"
                          : "secondary"
                      }
                    >
                      DVP−SOFR {fmtBpValue(dvpSpread.spreadBp)}
                    </Badge>
                    <span className="sr-only">, </span>
                    <Badge
                      variant={
                        isNum(gcfSpread.spreadBp) && gcfSpread.spreadBp >= 10
                          ? "loss"
                          : "secondary"
                      }
                    >
                      GCF−SOFR {fmtBpValue(gcfSpread.spreadBp)}
                    </Badge>
                    <span className="sr-only">, </span>
                    <Badge variant="outline">
                      Tri−SOFR {fmtBpValue(triSpread.spreadBp)}
                    </Badge>
                    {staggeredSpreadTs && (
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        ({isId ? "selaras" : "aligned"} {staggeredSpreadTs})
                      </span>
                    )}
                  </div>
                )}
              </div>
              {repoHistory.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={[...repoHistory]}
                      margin={{ top: 8, right: 14, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        minTickGap={24}
                        tickFormatter={(v) => String(v).slice(0, 10)}
                      />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        width={50}
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => `${Number(v).toFixed(2)}%`}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${v.toFixed(2)}%` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="dvp_rate"
                        name="OFR DVP"
                        stroke={palette.gold}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="gcf_rate"
                        name="OFR GCF"
                        stroke={palette.rose}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="tri_rate"
                        name="OFR Tri-Party"
                        stroke={palette.cyan}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="sofr_rate"
                        name="NY Fed SOFR"
                        stroke={palette.emerald}
                        strokeWidth={1.8}
                        strokeDasharray="4 2"
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Data histori OFR Repo 90D belum mencukupi." : "Insufficient 90D OFR Repo history points."}
                </div>
              )}
            </div>
          )}

          {tab === "auctions" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? `Alokasi Kelas Investor Lelang UST ${tenor} (12 Lelang Terakhir · %)`
                    : `UST ${tenor} Auction Investor Class Demand (Last 12 Auctions · %)`}
                </span>
                <div className="flex items-center gap-1">
                  {(["10Y", "30Y"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTenor(k)}
                      className="font-mono-num cursor-pointer rounded-[3px] border px-2.5 py-0.5 text-[10px] uppercase"
                      style={{
                        background: tenor === k ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                        color: tenor === k ? "var(--accent-phi)" : "var(--ink-secondary)",
                        borderColor: tenor === k ? "var(--accent-phi)" : "var(--border-subtle)"
                      }}
                    >
                      UST {k}
                    </button>
                  ))}
                </div>
              </div>
              {filteredAuctions.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={filteredAuctions}
                      margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        width={42}
                        domain={[0, 100]}
                        tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${v.toFixed(1)}%` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_BAR_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="indirect_pct"
                        stackId="allot"
                        name={isId ? "Indirect / Asing (%)" : "Indirect / Foreign (%)"}
                        fill={palette.emerald}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="direct_pct"
                        stackId="allot"
                        name={isId ? "Direct / Domestik (%)" : "Direct / Domestic (%)"}
                        fill={palette.blue}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="dealer_pct"
                        stackId="allot"
                        name={isId ? "Primary Dealer (%)" : "Primary Dealer (%)"}
                        fill={palette.rose}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId
                    ? `Belum ada riwayat alokasi lelang UST ${tenor}.`
                    : `No UST ${tenor} auction allotment history populated yet.`}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
