import { useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import type { I096CryptoChartsBundle } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import {
  ChartTooltip,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { formatShortChartDate } from "./flowLabels"

interface FlowI096CryptoChartsProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

type CryptoChartTab = "dvol" | "mvrv" | "stablecoins"

function fmt(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v.toFixed(digits)}${suffix}` : "—"
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

export function FlowI096CryptoCharts({
  isId,
  deepBundles,
  asOfUtc
}: FlowI096CryptoChartsProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [tab, setTab] = useState<CryptoChartTab>("dvol")

  const data = (deepBundles?.i096_crypto_charts ?? null) as I096CryptoChartsBundle | null
  const dvolHistory = data?.dvol_history ?? []
  const mvrvHistory = data?.mvrv_history ?? []
  const stableHistory = data?.stablecoin_history ?? []

  const latestDvol = dvolHistory[dvolHistory.length - 1] ?? null
  const latestMvrv = mvrvHistory[mvrvHistory.length - 1] ?? null
  const latestStable = stableHistory[stableHistory.length - 1] ?? null

  const hasAny =
    dvolHistory.length > 0 || mvrvHistory.length > 0 || stableHistory.length > 0

  const mvrvDomain: [number, number] = (() => {
    let lo = -3
    let hi = 3
    for (const pt of mvrvHistory) {
      if (isNum(pt.btc_z365)) {
        if (pt.btc_z365 < lo) lo = Math.floor(pt.btc_z365 - 0.5)
        if (pt.btc_z365 > hi) hi = Math.ceil(pt.btc_z365 + 0.5)
      }
      if (isNum(pt.eth_z365)) {
        if (pt.eth_z365 < lo) lo = Math.floor(pt.eth_z365 - 0.5)
        if (pt.eth_z365 > hi) hi = Math.ceil(pt.eth_z365 + 0.5)
      }
    }
    return [lo, hi]
  })()

  return (
    <FunnelPanel
      title={
        isId
          ? "Grafik Historis Kripto Institusi: DVOL 365D, Rezim MVRV Z-Score & Pasokan Stablecoin"
          : "Crypto Institutional History: 365D DVOL, MVRV Z-Score Regime & Stablecoin Supply"
      }
      stage="LOCAL"
      glossaryKey="deribit_dvol_skew"
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Melacak rezim volatilitas tersirat 30-hari BTC/ETH (DVOL), siklus valuasi on-chain MVRV 365D z-score (+1.5σ menandakan zona overheating, −1.0σ menandakan zona diskon/kapitulasi), serta aliran pasokan 90-hari per-stablecoin (USDT/USDC/USDe/DAI)."
          : "Tracks BTC/ETH 30-day implied volatility regimes (DVOL), Coin Metrics 365D rolling MVRV z-score valuation cycles (+1.5σ marks euphoria, −1.0σ marks undervaluation/capitulation), and 90-day per-stablecoin supply expansion across USDT, USDC, USDe, and DAI."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: "dvol", labelId: "DVOL 365D", labelEn: "DVOL 365D" },
              { id: "mvrv", labelId: "MVRV Z-Score", labelEn: "MVRV Z-Score" },
              { id: "stablecoins", labelId: "Stablecoin 90D", labelEn: "Stablecoins 90D" }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] uppercase transition-colors sm:min-h-6"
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
            ? "Menunggu histori grafik Deribit DVOL, Coin Metrics MVRV & Stablecoin."
            : "Awaiting Deribit DVOL, Coin Metrics MVRV & Stablecoin history snapshot."}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          {tab === "dvol" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "Deribit BTC & ETH 365D DVOL (Volatilitas Tersirat 30-Hari)"
                    : "Deribit BTC & ETH 365D DVOL Trajectory (30-Day Implied Vol)"}
                </span>
                {latestDvol && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="phi">BTC DVOL {fmt(latestDvol.btc_dvol, 1)}</Badge>
                    <Badge variant="secondary">ETH DVOL {fmt(latestDvol.eth_dvol, 1)}</Badge>
                  </div>
                )}
              </div>
              {dvolHistory.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={[...dvolHistory]}
                      margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        minTickGap={28}
                        tickFormatter={(v) => formatShortChartDate(String(v))}
                      />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        width={42}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${v.toFixed(1)}` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="btc_dvol"
                        name="BTC DVOL"
                        stroke={palette.gold}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="eth_dvol"
                        name="ETH DVOL"
                        stroke={palette.cyan}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Data histori DVOL belum mencukupi." : "Insufficient DVOL history points."}
                </div>
              )}
            </div>
          )}

          {tab === "mvrv" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "Coin Metrics 365D MVRV Rolling Z-Score (+1.5σ / −1.0σ Rezim Valuasi)"
                    : "Coin Metrics 365D MVRV Rolling Z-Score Regime (+1.5σ / −1.0σ Bands)"}
                </span>
                {latestMvrv && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        isNum(latestMvrv.btc_z365)
                          ? latestMvrv.btc_z365 >= 1.5
                            ? "loss"
                            : latestMvrv.btc_z365 <= -1.0
                              ? "profit"
                              : "secondary"
                          : "outline"
                      }
                    >
                      BTC z {fmtSigned(latestMvrv.btc_z365, 2, "σ")} (MVRV {fmt(latestMvrv.btc_mvrv, 2)})
                    </Badge>
                    <Badge
                      variant={
                        isNum(latestMvrv.eth_z365)
                          ? latestMvrv.eth_z365 >= 1.5
                            ? "loss"
                            : latestMvrv.eth_z365 <= -1.0
                              ? "profit"
                              : "secondary"
                          : "outline"
                      }
                    >
                      ETH z {fmtSigned(latestMvrv.eth_z365, 2, "σ")} (MVRV {fmt(latestMvrv.eth_mvrv, 2)})
                    </Badge>
                  </div>
                )}
              </div>
              {mvrvHistory.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={[...mvrvHistory]}
                      margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        minTickGap={28}
                        tickFormatter={(v) => formatShortChartDate(String(v))}
                      />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        width={42}
                        domain={mvrvDomain}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${v > 0 ? "+" : ""}${v.toFixed(2)}σ` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine
                        y={1.5}
                        stroke="var(--semantic-loss)"
                        strokeDasharray="4 3"
                        label={{
                          value: "+1.5σ",
                          position: "insideTopRight",
                          fill: "var(--semantic-loss)",
                          fontSize: 9
                        }}
                      />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <ReferenceLine
                        y={-1.0}
                        stroke="var(--semantic-profit)"
                        strokeDasharray="4 3"
                        label={{
                          value: "−1.0σ",
                          position: "insideBottomRight",
                          fill: "var(--semantic-profit)",
                          fontSize: 9
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="btc_z365"
                        name="BTC MVRV Z (365D)"
                        stroke={palette.gold}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="eth_z365"
                        name="ETH MVRV Z (365D)"
                        stroke={palette.violet}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Data histori MVRV belum mencukupi." : "Insufficient MVRV history points."}
                </div>
              )}
            </div>
          )}

          {tab === "stablecoins" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "Pasokan Kumulatif 90D Per-Stablecoin (USDT · USDC · USDe · DAI · $B)"
                    : "90D Per-Stablecoin Stacked Supply Flow (USDT · USDC · USDe · DAI · $B)"}
                </span>
                {latestStable && isNum(latestStable.total_b) && (
                  <Badge variant="phi">
                    Total ${latestStable.total_b.toFixed(1)}B
                  </Badge>
                )}
              </div>
              {stableHistory.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={[...stableHistory]}
                      margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        minTickGap={24}
                        tickFormatter={(v) => formatShortChartDate(String(v))}
                      />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        width={52}
                        tickFormatter={(v) => `$${Number(v).toFixed(0)}B`}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `$${v.toFixed(2)}B` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area
                        type="monotone"
                        dataKey="usdt_b"
                        stackId="stables"
                        name="USDT ($B)"
                        stroke={palette.emerald}
                        fill={palette.emeraldFill}
                        strokeWidth={1.6}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="usdc_b"
                        stackId="stables"
                        name="USDC ($B)"
                        stroke={palette.blue}
                        fill={palette.blueFill}
                        strokeWidth={1.6}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="usde_b"
                        stackId="stables"
                        name="USDe ($B)"
                        stroke={palette.violet}
                        fill={palette.violetFill}
                        strokeWidth={1.6}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="dai_b"
                        stackId="stables"
                        name="DAI ($B)"
                        stroke={palette.amber}
                        fill={palette.amberFill}
                        strokeWidth={1.6}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId
                    ? "Data histori pasokan stablecoin belum mencukupi."
                    : "Insufficient stablecoin supply history points."}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
