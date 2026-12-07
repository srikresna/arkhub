import { useEffect, useMemo, useState } from "react"
import {
  Bar,
  BarChart,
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
import type { I096GlobalCurvesFlowsBundle } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

export type GlobalCurvesChartTab = "curves" | "mof" | "tic"

interface MacroI096GlobalCurvesChartsProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly defaultTab?: GlobalCurvesChartTab
}

function fmtSpreadBp(a: number | null | undefined, b: number | null | undefined): string {
  if (!isNum(a) || !isNum(b)) return "—"
  const bp = (a - b) * 100
  return `${bp > 0 ? "+" : ""}${bp.toFixed(0)} bp`
}

export function MacroI096GlobalCurvesCharts({
  isId,
  deepBundles,
  asOfUtc,
  defaultTab = "curves"
}: MacroI096GlobalCurvesChartsProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [tab, setTab] = useState<GlobalCurvesChartTab>(defaultTab)
  const [mofSide, setMofSide] = useState<"outward" | "inward">("outward")

  useEffect(() => {
    setTab(defaultTab)
  }, [defaultTab])

  const data = (deepBundles?.i096_global_curves_flows ?? null) as I096GlobalCurvesFlowsBundle | null
  const curves = data?.sovereign_curves ?? []
  const mofHistory = data?.mof_weekly_history ?? []
  const ticHistory = data?.tic_net_history ?? []

  const tenYearRow = useMemo(
    () => curves.find((c) => c.tenor.toUpperCase() === "10Y") ?? null,
    [curves]
  )

  const latestTic = ticHistory[ticHistory.length - 1] ?? null
  const hasAny = curves.length > 0 || mofHistory.length > 0 || ticHistory.length > 0

  return (
    <FunnelPanel
      title={
        isId
          ? "Kurva Yield Sovereign G4 (2Y–30Y), Arus Mingguan MoF Jepang (52W) & Arus TIC AS (48M)"
          : "G4 Sovereign Yield Curves (2Y–30Y), 52W Japan MoF Flows & 48M US TIC Net Purchases"
      }
      stage="LOCAL"
      glossaryKey={tab === "mof" ? "mof_jp_weekly_flows" : tab === "tic" ? "tic_capital_flows" : "ofr_stfm_fsi"}
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Membandingkan kurva imbal hasil obligasi pemerintah AS, Inggris, Jerman, dan Jepang (2Y hingga 30Y), tren mingguan arus modal Jepang (MoF dalam ¥B), serta arus beli bersih US Treasury asing Resmi vs Swasta (TIC 48 bulan)."
          : "Overlays official 2Y–30Y sovereign curves across US, UK, Germany, and Japan alongside 52-week Japan MoF cross-border bond/equity flows (¥B) and 48-month US Treasury TIC official vs private net purchases ($B)."
      }
      headerRight={
        <div
          role="tablist"
          aria-label={isId ? "Grafik kurva dan arus global" : "Global curves and flows views"}
          className="flex flex-wrap items-center gap-1"
        >
          {(
            [
              { id: "curves", labelId: "Kurva G4", labelEn: "G4 Curves" },
              { id: "mof", labelId: "MoF 52W (¥B)", labelEn: "MoF 52W (¥B)" },
              { id: "tic", labelId: "TIC 48M ($B)", labelEn: "TIC 48M ($B)" }
            ] as const
          ).map((t) => {
            const isActive = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-state={isActive ? "active" : "inactive"}
                onClick={() => setTab(t.id)}
                className={
                  isActive
                    ? "font-mono-num min-h-6 cursor-pointer rounded-[4px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] uppercase focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]/50"
                    : "font-mono-num min-h-6 cursor-pointer rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] uppercase hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]/50"
                }
              >
                {isId ? t.labelId : t.labelEn}
              </button>
            )
          })}
        </div>
      }
    >
      {!hasAny ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu data historis kurva sovereign G4, MoF Jepang & TIC AS."
            : "Awaiting G4 sovereign curve, Japan MoF & US TIC history snapshot."}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          {tab === "curves" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "Overlay Kurva Yield Sovereign 4-Negara (2Y → 30Y · %)"
                    : "4-Nation Sovereign Yield Curve Overlay (2Y → 30Y · %)"}
                </span>
                {tenYearRow && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="phi">US−DE 10Y {fmtSpreadBp(tenYearRow.us, tenYearRow.de)}</Badge>
                    <span className="sr-only">, </span>
                    <Badge variant="secondary">US−UK 10Y {fmtSpreadBp(tenYearRow.us, tenYearRow.uk)}</Badge>
                    <span className="sr-only">, </span>
                    <Badge variant="secondary">US−JP 10Y {fmtSpreadBp(tenYearRow.us, tenYearRow.jp)}</Badge>
                  </div>
                )}
              </div>
              {curves.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={[...curves]}
                      margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="tenor" tick={{ fill: "var(--ink-primary)", fontSize: 11 }} />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        width={46}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                        domain={["auto", "auto"]}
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
                        dataKey="us"
                        name="US Treasury"
                        stroke={palette.gold}
                        strokeWidth={2.2}
                        dot={{ r: 3 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="uk"
                        name="UK Gilt"
                        stroke={palette.violet}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="de"
                        name="Germany Bund"
                        stroke={palette.blue}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="jp"
                        name="Japan JGB"
                        stroke={palette.rose}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Data kurva sovereign belum tersedia." : "Sovereign curve points not yet populated."}
                </div>
              )}
            </div>
          )}

          {tab === "mof" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "Arus Obligasi & Ekuitas Mingguan MoF Jepang (52 Minggu · ¥B)"
                    : "52-Week Japan MoF Foreign Bond & Equity Net Flows (¥B)"}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={mofSide === "outward"}
                    data-state={mofSide === "outward" ? "active" : "inactive"}
                    onClick={() => setMofSide("outward")}
                    className={
                      mofSide === "outward"
                        ? "font-mono-num cursor-pointer rounded-[3px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] uppercase focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]/50"
                        : "font-mono-num cursor-pointer rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] uppercase hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]/50"
                    }
                  >
                    {isId ? "Outward (JP → Asing)" : "Outward (JP → Foreign)"}
                  </button>
                  <button
                    type="button"
                    aria-pressed={mofSide === "inward"}
                    data-state={mofSide === "inward" ? "active" : "inactive"}
                    onClick={() => setMofSide("inward")}
                    className={
                      mofSide === "inward"
                        ? "font-mono-num cursor-pointer rounded-[3px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] uppercase focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]/50"
                        : "font-mono-num cursor-pointer rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] uppercase hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]/50"
                    }
                  >
                    {isId ? "Inward (Asing → JP)" : "Inward (Foreign → JP)"}
                  </button>
                </div>
              </div>
              {mofHistory.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...mofHistory]}
                      margin={{ top: 8, right: 12, left: 6, bottom: 4 }}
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
                        width={56}
                        tickFormatter={(v) => `¥${Number(v).toFixed(0)}B`}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number"
                                ? `${v > 0 ? "+" : v < 0 ? "-" : ""}¥${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}B`
                                : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_BAR_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      {mofSide === "outward" && (
                        <Bar
                          dataKey="outward_bonds_b_jpy"
                          name={isId ? "Outward Obligasi (¥B)" : "Outward Bonds (¥B)"}
                          fill={palette.blue}
                          isAnimationActive={false}
                        />
                      )}
                      {mofSide === "outward" && (
                        <Bar
                          dataKey="outward_equities_b_jpy"
                          name={isId ? "Outward Ekuitas (¥B)" : "Outward Equities (¥B)"}
                          fill={palette.amber}
                          isAnimationActive={false}
                        />
                      )}
                      {mofSide === "inward" && (
                        <Bar
                          dataKey="inward_bonds_b_jpy"
                          name={isId ? "Inward Obligasi (¥B)" : "Inward Bonds (¥B)"}
                          fill={palette.emerald}
                          isAnimationActive={false}
                        />
                      )}
                      {mofSide === "inward" && (
                        <Bar
                          dataKey="inward_equities_b_jpy"
                          name={isId ? "Inward Ekuitas (¥B)" : "Inward Equities (¥B)"}
                          fill={palette.violet}
                          isAnimationActive={false}
                        />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Data histori MoF 52W belum mencukupi." : "Insufficient 52W MoF history points."}
                </div>
              )}
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId
                  ? "Konvensi MoF: Outward − = Investor JP jual aset asing → Inflow/Bullish JPY · Outward + = Beli aset asing → Outflow JPY · Inward + = Asing beli aset JP → Inflow JPY"
                  : "MoF Sign: Outward − = JP Net Sell Foreign → JPY Inflow/Bullish · Outward + = JP Net Buy Foreign → JPY Outflow · Inward + = Foreign Buy JP → JPY Inflow"}
              </div>
            </div>
          )}

          {tab === "tic" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "US Treasury TIC 48-Bulan: Pembelian Bersih Resmi vs Swasta ($B)"
                    : "48-Month US TIC Official vs Private Net UST Purchases ($B)"}
                </span>
                {latestTic && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={!isNum(latestTic.net_official_b) || latestTic.net_official_b === 0 ? "outline" : latestTic.net_official_b < 0 ? "loss" : "profit"}>
                      Official {isNum(latestTic.net_official_b) ? `${latestTic.net_official_b > 0 ? "+" : latestTic.net_official_b < 0 ? "-" : ""}$${Math.abs(latestTic.net_official_b).toFixed(1)}B` : "—"}
                    </Badge>
                    <Badge variant={!isNum(latestTic.net_private_b) || latestTic.net_private_b === 0 ? "outline" : latestTic.net_private_b < 0 ? "loss" : "profit"}>
                      Private {isNum(latestTic.net_private_b) ? `${latestTic.net_private_b > 0 ? "+" : latestTic.net_private_b < 0 ? "-" : ""}$${Math.abs(latestTic.net_private_b).toFixed(1)}B` : "—"}
                    </Badge>
                  </div>
                )}
              </div>
              {ticHistory.length > 1 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={[...ticHistory]}
                      margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        minTickGap={24}
                        tickFormatter={(v) => String(v).slice(0, 7)}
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
                              typeof v === "number"
                                ? `${v > 0 ? "+" : v < 0 ? "-" : ""}$${Math.abs(v).toFixed(1)}B`
                                : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_BAR_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar
                        dataKey="net_official_b"
                        name={isId ? "Resmi / Bank Sentral ($B)" : "Foreign Official ($B)"}
                        fill={palette.rose}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="net_private_b"
                        name={isId ? "Swasta Asing ($B)" : "Foreign Private ($B)"}
                        fill={palette.emerald}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="net_total_b"
                        name={isId ? "Total Net UST ($B)" : "Total Net UST ($B)"}
                        stroke={palette.gold}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Data histori TIC 48M belum mencukupi." : "Insufficient 48M TIC history points."}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
