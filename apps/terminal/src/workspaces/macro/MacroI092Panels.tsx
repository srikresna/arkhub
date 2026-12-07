import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"

export { HqmCreditCdsCard } from "./MacroI092HqmCdsPanel"

interface SovereignSpreadMetric {
  readonly value_bps?: number | null
  readonly ts?: string | null
  readonly z_60d?: number | null
  readonly state?: string | null
}

interface GlobalSovereignYieldsPayload {
  readonly as_of?: string | null
  readonly yields?: readonly {
    readonly country: string
    readonly label?: string | null
    readonly tenors?: { readonly y2?: number | null; readonly y10?: number | null } | null
    readonly ts_2y?: string | null
    readonly ts_10y?: string | null
  }[]
  readonly spreads?: {
    readonly btp_bund_10y_bps?: SovereignSpreadMetric | null
    readonly oat_bund_10y_bps?: SovereignSpreadMetric | null
    readonly us_au_2y_bps?: SovereignSpreadMetric | null
    readonly us_ca_2y_bps?: SovereignSpreadMetric | null
    readonly us_de_10y_bps?: SovereignSpreadMetric | null
    readonly us_jp_10y_bps?: SovereignSpreadMetric | null
    readonly us_uk_10y_bps?: SovereignSpreadMetric | null
  } | null
  readonly history?: readonly {
    readonly ts: string
    readonly btp_bund_bps?: number | null
    readonly us_au_2y_bps?: number | null
    readonly us_ca_2y_bps?: number | null
    readonly de10y?: number | null
    readonly jp10y?: number | null
    readonly uk10y?: number | null
    readonly it10y?: number | null
  }[]
  readonly real_estate_yoy?: readonly {
    readonly country: string
    readonly series_id: string
    readonly value_pct?: number | null
    readonly ts?: string | null
    readonly prev_pct?: number | null
  }[]
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function fmtNum(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isFiniteNum(v)) return "—"
  return `${v.toFixed(digits)}${suffix}`
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  if (!isFiniteNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function spreadBadgeVariant(state: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").toUpperCase()
  if (s.includes("STRESS") || s.includes("WIDE") || s.includes("ELEVATED") || s.includes("RISK_OFF")) return "loss"
  if (s.includes("WATCH") || s.includes("TIGHTENING")) return "warn"
  if (s.includes("CALM") || s.includes("COMPRESSED") || s.includes("NORMAL") || s.includes("FAVORABLE")) return "profit"
  return "outline"
}

const COUNTRY_10Y_SERIES: Readonly<Record<string, string>> = {
  DE: "EODHD:GBOND_DE10Y",
  JP: "EODHD:GBOND_JP10Y",
  UK: "EODHD:GBOND_UK10Y",
  GB: "EODHD:GBOND_UK10Y",
  AU: "EODHD:GBOND_AU10Y",
  CA: "EODHD:GBOND_CA10Y",
  CH: "EODHD:GBOND_CH10Y",
  IT: "EODHD:GBOND_IT10Y",
  FR: "EODHD:GBOND_FR10Y",
  CN: "EODHD:GBOND_CN10Y",
  ID: "EODHD:GBOND_ID10Y",
  US: "FRED:DGS10"
}

interface MacroI092Props {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function GlobalSovereignYieldsCard({ isId, deepBundles, asOfUtc }: MacroI092Props) {
  const { theme, openGlossary, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)
  const [chartTab, setChartTab] = useState<"spreads" | "yields">("spreads")

  const data = (deepBundles?.global_sovereign_yields ?? null) as GlobalSovereignYieldsPayload | null
  const yields = data?.yields ?? []
  const history = useMemo(() => [...(data?.history ?? [])], [data?.history])
  const realEstate = data?.real_estate_yoy ?? []

  const spreadPills = useMemo(() => {
    const sp = data?.spreads
    if (!sp) return []
    const specs: readonly {
      readonly id: string
      readonly label: string
      readonly sub: string
      readonly glossary?: string
      readonly item: SovereignSpreadMetric | null | undefined
    }[] = [
      { id: "btp_bund", label: "BTP − Bund 10Y", sub: "EU Sovereign Risk", glossary: "btp_bund_spread", item: sp.btp_bund_10y_bps },
      { id: "oat_bund", label: "OAT − Bund 10Y", sub: "FR Fiscal Spread", glossary: "btp_bund_spread", item: sp.oat_bund_10y_bps },
      { id: "us_au_2y", label: "US − AU 2Y", sub: "AUDUSD Carry", item: sp.us_au_2y_bps },
      { id: "us_ca_2y", label: "US − CA 2Y", sub: "USDCAD Carry", item: sp.us_ca_2y_bps },
      { id: "us_de_10y", label: "US − DE 10Y", sub: "EURUSD Long-End", item: sp.us_de_10y_bps },
      { id: "us_jp_10y", label: "US − JP 10Y", sub: "USDJPY Long-End", item: sp.us_jp_10y_bps },
      { id: "us_uk_10y", label: "US − UK 10Y", sub: "GBPUSD Long-End", item: sp.us_uk_10y_bps }
    ]
    return specs.filter((x) => x.item && isFiniteNum(x.item.value_bps))
  }, [data?.spreads])

  const hasContent = yields.length > 0 || spreadPills.length > 0 || history.length > 0 || realEstate.length > 0

  return (
    <FunnelPanel
      title={
        isId
          ? "Yield Sovereign G10, Spread Carry & Properti Riil BIS"
          : "G10 Sovereign Yields, Carry Spreads & BIS Real Property"
      }
      stage="LOCAL"
      glossaryKey="global_sovereign_yields"
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Memantau kurva obligasi 2Y/10Y negara G10, premi risiko Eropa (BTP−Bund & OAT−Bund), carry AUDUSD/USDCAD (US−AU & US−CA 2Y), serta pertumbuhan tahunan harga properti riil BIS."
          : "Tracks G10 2Y/10Y sovereign yields, Eurozone risk spreads (BTP−Bund & OAT−Bund), AUDUSD/USDCAD 2Y carry differentials, and BIS real residential property YoY growth."
      }
      headerRight={
        history.length > 1 ? (
          <div className="flex items-center gap-1">
            {(["spreads", "yields"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setChartTab(tab)}
                className="font-mono-num min-h-6 cursor-pointer rounded-[4px] px-2 py-0.5 text-[10px] uppercase"
                style={{
                  background: chartTab === tab ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                  color: chartTab === tab ? "var(--accent-phi)" : "var(--ink-secondary)"
                }}
              >
                {tab === "spreads" ? (isId ? "Spread" : "Spreads") : "10Y G10"}
              </button>
            ))}
          </div>
        ) : undefined
      }
    >
      {!hasContent ? (
        <div className="hairline-subtle flex h-36 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu sinkronisasi data yield sovereign G10 & properti riil BIS."
            : "Awaiting G10 sovereign yield and BIS real property snapshot."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {spreadPills.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
              {spreadPills.map((p) => {
                const item = p.item!
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openGlossary(p.glossary ?? "global_sovereign_yields")}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-mono-num text-[10px] font-semibold text-foreground">
                        {p.label}
                      </span>
                      {item.state && (
                        <Badge variant={spreadBadgeVariant(item.state)}>{item.state}</Badge>
                      )}
                    </div>
                    <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                      {fmtSigned(item.value_bps, 0, " bp")}
                    </div>
                    <div className="font-mono-num mt-0.5 flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                      <span>{p.sub}</span>
                      <span>{isFiniteNum(item.z_60d) ? `z ${fmtSigned(item.z_60d, 1)}` : item.ts ?? "—"}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {yields.length > 0 ? (
                <div className="max-w-full overflow-x-auto rounded-[4px] border border-border">
                  <table className="w-full min-w-[380px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-2.5 py-1.5">{isId ? "Negara" : "Country"}</th>
                        <th className="px-2 py-1.5 text-right">2Y</th>
                        <th className="px-2 py-1.5 text-right">10Y</th>
                        <th className="px-2 py-1.5 text-right">2s10s</th>
                        <th className="px-2 py-1.5 text-right">{isId ? "Tgl" : "Date"}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60">
                      {yields.map((row) => {
                        const y2 = row.tenors?.y2
                        const y10 = row.tenors?.y10
                        const slope = isFiniteNum(y2) && isFiniteNum(y10) ? (y10 - y2) * 100 : null
                        const sid = COUNTRY_10Y_SERIES[row.country.toUpperCase()]
                        return (
                          <tr
                            key={row.country}
                            tabIndex={sid ? 0 : undefined}
                            onClick={sid ? () => openSeriesProvenance(sid) : undefined}
                            onKeyDown={
                              sid
                                ? (e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault()
                                      openSeriesProvenance(sid)
                                    }
                                  }
                                : undefined
                            }
                            className={
                              sid
                                ? "cursor-pointer hover:bg-secondary/50 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                                : undefined
                            }
                          >
                            <td className="px-2.5 py-1.5 font-sans">
                              <span className="font-mono-num mr-1.5 font-semibold text-[var(--accent-phi)]">
                                {row.country}
                              </span>
                              <span className="text-[11px] text-[var(--ink-secondary)]">
                                {row.label ?? ""}
                              </span>
                            </td>
                            <td className="px-2 py-1.5 text-right">{fmtNum(y2, 2, "%")}</td>
                            <td className="px-2 py-1.5 text-right font-semibold">{fmtNum(y10, 2, "%")}</td>
                            <td
                              className="px-2 py-1.5 text-right"
                              style={{
                                color:
                                  slope === null
                                    ? "var(--ink-muted)"
                                    : slope < 0
                                      ? "var(--semantic-loss)"
                                      : slope > 0
                                        ? "var(--semantic-profit)"
                                        : "var(--ink-secondary)"
                              }}
                            >
                              {slope !== null ? fmtSigned(slope, 0, "bp") : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[10px] text-[var(--ink-muted)]">
                              {(row.ts_10y ?? row.ts_2y ?? "—").slice(0, 10)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="hairline-subtle flex h-52 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Belum ada tabel yield G10." : "No G10 yield table available."}
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              {history.length > 1 ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartTab === "spreads" ? (
                      <LineChart data={history} margin={{ left: 2, right: 12 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                        <YAxis unit="bp" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <ReferenceLine y={0} stroke="var(--border-strong)" />
                        <Line type="monotone" dataKey="btp_bund_bps" name="BTP−Bund 10Y (bp)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                        <Line type="monotone" dataKey="us_au_2y_bps" name="US−AU 2Y (bp)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                        <Line type="monotone" dataKey="us_ca_2y_bps" name="US−CA 2Y (bp)" stroke={palette.cyan} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                      </LineChart>
                    ) : (
                      <LineChart data={history} margin={{ left: 2, right: 12 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                        <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="de10y" name="DE 10Y (%)" stroke={palette.blue} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                        <Line type="monotone" dataKey="uk10y" name="UK 10Y (%)" stroke={palette.emerald} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                        <Line type="monotone" dataKey="it10y" name="IT 10Y (%)" stroke={palette.rose} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                        <Line type="monotone" dataKey="jp10y" name="JP 10Y (%)" stroke={palette.amber} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                      </LineChart>
                    )}
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-60 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Menunggu histori spread & yield G10." : "Awaiting G10 spread & yield history."}
                </div>
              )}
            </div>
          </div>

          {realEstate.length > 0 && (
            <div className="space-y-1.5 border-t border-border/70 pt-3">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "BIS Harga Properti Riil YoY (%)" : "BIS Real Residential Property Prices YoY (%)"}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {realEstate.map((re) => {
                  const delta =
                    isFiniteNum(re.value_pct) && isFiniteNum(re.prev_pct)
                      ? re.value_pct - re.prev_pct
                      : null
                  return (
                    <button
                      key={`${re.country}-${re.series_id}`}
                      type="button"
                      onClick={() => openSeriesProvenance(re.series_id)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                          {re.country}
                        </span>
                        {delta !== null && (
                          <span
                            className="font-mono-num text-[9px]"
                            style={{
                              color:
                                delta > 0
                                  ? "var(--semantic-profit)"
                                  : delta < 0
                                    ? "var(--semantic-loss)"
                                    : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(delta, 1)}pp
                          </span>
                        )}
                      </div>
                      <div
                        className="font-mono-num mt-0.5 text-sm font-semibold"
                        style={{
                          color: isFiniteNum(re.value_pct)
                            ? re.value_pct > 0
                              ? "var(--semantic-profit)"
                              : re.value_pct < 0
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                            : "var(--ink-muted)"
                        }}
                      >
                        {fmtSigned(re.value_pct, 1, "%")}
                      </div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        {re.ts ?? "—"}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
