import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { FlowI101CorpSovEtfCard } from "../flow/FlowI101CorpSovEtfCard"

interface HqmCreditCdsPayload {
  readonly as_of?: string | null
  readonly hqm_curve?: {
    readonly y2?: number | null
    readonly y5?: number | null
    readonly y10?: number | null
    readonly y20?: number | null
    readonly y30?: number | null
    readonly ts?: string | null
    readonly hqm_10y_spread_bps?: number | null
    readonly hqm_10y_spread_z?: number | null
    readonly history?: readonly {
      readonly ts: string
      readonly hqm10y?: number | null
      readonly hqm30y?: number | null
      readonly dgs10?: number | null
      readonly spread_10y_bps?: number | null
    }[]
  } | null
  readonly cds_aggregates?: {
    readonly release_date?: string | null
    readonly hy_gross_notional_b?: number | null
    readonly ig_gross_notional_b?: number | null
    readonly total_gross_notional_b?: number | null
    readonly total_net_notional_b?: number | null
    readonly top_entities?: readonly {
      readonly name: string
      readonly sector?: string | null
      readonly gross_b?: number | null
      readonly net_b?: number | null
      readonly date?: string | null
    }[]
    readonly history?: readonly {
      readonly ts: string
      readonly hy_gross_b?: number | null
      readonly ig_gross_b?: number | null
    }[]
  } | null
  readonly us_retail_plumbing?: {
    readonly retail_money_funds_b?: number | null
    readonly retail_mmf_ts?: string | null
    readonly cc_apr_banks_pct?: number | null
    readonly cc_apr_ts?: string | null
    readonly output_gap_pct?: number | null
    readonly gdp_b?: number | null
    readonly potential_gdp_b?: number | null
    readonly output_gap_ts?: string | null
  } | null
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

function fmtUsdB(v: number | null | undefined, digits = 1): string {
  if (!isFiniteNum(v)) return "—"
  return `$${v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })}B`
}

interface HqmCreditCdsCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function HqmCreditCdsCard({ isId, deepBundles, asOfUtc }: HqmCreditCdsCardProps) {
  const { theme, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)

  const data = (deepBundles?.hqm_credit_cds ?? null) as HqmCreditCdsPayload | null
  const hqm = data?.hqm_curve ?? null
  const cds = data?.cds_aggregates ?? null
  const retail = data?.us_retail_plumbing ?? null

  const hqmHistory = useMemo(() => [...(hqm?.history ?? [])], [hqm?.history])
  const cdsHistory = useMemo(() => [...(cds?.history ?? [])], [cds?.history])
  const topEntities = cds?.top_entities ?? []
  const hasNetNotional = isFiniteNum(cds?.total_net_notional_b)
  const isGrossOnlyCds = !hasNetNotional || topEntities.length === 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={
              isId
                ? "Kurva Obligasi Korporasi HQM (40T) & Spread 10Y vs Treasury"
                : "US Treasury HQM Corporate Curve (40Y) & 10Y Spread"
            }
            stage="LOCAL"
            glossaryKey="hqm_credit_curve"
            asOfUtc={hqm?.ts ?? data?.as_of ?? asOfUtc}
            headerRight={
              isFiniteNum(hqm?.hqm_10y_spread_bps) ? (
                <Badge
                  variant={
                    isFiniteNum(hqm?.hqm_10y_spread_z) && hqm.hqm_10y_spread_z >= 1.5
                      ? "loss"
                      : isFiniteNum(hqm?.hqm_10y_spread_z) && hqm.hqm_10y_spread_z <= -0.5
                        ? "profit"
                        : "outline"
                  }
                >
                  {fmtSigned(hqm.hqm_10y_spread_bps, 0, " bp")}
                  {isFiniteNum(hqm.hqm_10y_spread_z) ? ` · z ${fmtSigned(hqm.hqm_10y_spread_z, 1)}` : ""}
                </Badge>
              ) : undefined
            }
            beginnerSummary={
              isId
                ? "Kurva HQM US Treasury (AAA–A sejak 1984) mengukur biaya pendanaan obligasi korporasi investment-grade lintas 40 tahun tanpa pemotongan lisensi, disandingkan dengan spread 10Y terhadap DGS10."
                : "US Treasury HQM par curve (AAA–A since 1984) measures long-horizon investment-grade corporate borrowing costs and 10Y spread over US Treasuries."
            }
          >
            {hqm ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {[
                    { label: "HQM 2Y", val: hqm.y2, sid: "EODHD:HQM_PAR_2Y" },
                    { label: "HQM 5Y", val: hqm.y5, sid: "EODHD:HQM_PAR_5Y" },
                    { label: "HQM 10Y", val: hqm.y10, sid: "EODHD:HQM_PAR_10Y" },
                    { label: "HQM 20Y", val: hqm.y20, sid: null },
                    { label: "HQM 30Y", val: hqm.y30, sid: "EODHD:HQM_PAR_30Y" }
                  ].map((t) => {
                    const clickableSid = isFiniteNum(t.val) ? t.sid : null
                    return (
                    <button
                      key={t.label}
                      type="button"
                      disabled={!clickableSid}
                      onClick={clickableSid ? () => openSeriesProvenance(clickableSid) : undefined}
                      className="rounded-[4px] border border-border bg-secondary p-2 text-left enabled:cursor-pointer enabled:hover:border-[var(--accent-phi)] disabled:opacity-70"
                    >
                      <div className="text-[10px] text-[var(--ink-muted)]">{t.label}</div>
                      <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                        {fmtNum(t.val, 2, "%")}
                      </div>
                    </button>
                    )
                  })}
                </div>

                {hqmHistory.length > 1 ? (
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={hqmHistory} margin={{ left: 0, right: 8 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                        <YAxis yAxisId="y" unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                        <YAxis yAxisId="sp" orientation="right" unit="bp" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area yAxisId="sp" type="monotone" dataKey="spread_10y_bps" name="HQM 10Y Spread (bp)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.6} connectNulls isAnimationActive={false} />
                        <Line yAxisId="y" type="monotone" dataKey="hqm10y" name="HQM 10Y (%)" stroke={palette.violet} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                        <Line yAxisId="y" type="monotone" dataKey="dgs10" name="UST 10Y (%)" stroke={palette.blue} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Menunggu histori kurva HQM." : "Awaiting HQM curve history."}
                  </div>
                )}
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu data kurva kredit HQM." : "Awaiting HQM corporate credit curve data."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={
              isId
                ? "Notional CDS Korporasi CFTC (High Yield & Investment Grade)"
                : "CFTC Corporate CDS Notional Aggregates (HY & IG)"
            }
            stage="LOCAL"
            glossaryKey="cftc_cds_aggregates"
            asOfUtc={cds?.release_date ?? data?.as_of ?? asOfUtc}
            beginnerSummary={
              isId
                ? "Menampilkan eksposur notional bruto & bersih kontrak Credit Default Swap (CDX HY & IG) mingguan dari CFTC Swaps Report beserta entitas acuan terbesar."
                : "Displays weekly CFTC Swaps Report gross & net CDS notional across High Yield and Investment Grade indices plus top referenced entities."
            }
          >
            {cds ? (
              <div className="space-y-3 text-xs">
                <div className={hasNetNotional ? "grid grid-cols-2 gap-1.5 sm:grid-cols-4" : "grid grid-cols-1 gap-1.5 sm:grid-cols-3"}>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">HY Gross</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-loss)]">
                      {fmtUsdB(cds.hy_gross_notional_b, 1)}
                    </div>
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">IG Gross</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {fmtUsdB(cds.ig_gross_notional_b, 1)}
                    </div>
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Total Gross</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {fmtUsdB(cds.total_gross_notional_b, 1)}
                    </div>
                  </div>
                  {hasNetNotional && (
                    <div className="rounded-[4px] border border-border bg-secondary p-2">
                      <div className="text-[10px] text-[var(--ink-muted)]">Total Net</div>
                      <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
                        {fmtUsdB(cds.total_net_notional_b, 1)}
                      </div>
                    </div>
                  )}
                </div>

                {cdsHistory.length > 1 && (
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={cdsHistory} margin={{ left: 0, right: 10 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                        <YAxis unit="B" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={42} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area type="monotone" dataKey="ig_gross_b" name="IG Gross ($B)" stroke={palette.blue} fill={palette.blueFill} strokeWidth={1.8} connectNulls isAnimationActive={false} />
                        <Area type="monotone" dataKey="hy_gross_b" name="HY Gross ($B)" stroke={palette.rose} fill={palette.roseFill} strokeWidth={1.8} connectNulls isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {topEntities.length > 0 && (
                  <div className="overflow-x-auto rounded-[4px] border border-border">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2 py-1">{isId ? "Entitas CDS" : "Entity"}</th>
                          <th className="px-2 py-1">{isId ? "Sektor" : "Sector"}</th>
                          <th className="px-2 py-1 text-right">Gross</th>
                          <th className="px-2 py-1 text-right">Net</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {topEntities.slice(0, 10).map((e) => (
                          <tr key={`${e.name}-${e.date ?? ""}`}>
                            <td className="max-w-[160px] truncate px-2 py-1 font-sans font-medium text-foreground">
                              {e.name}
                            </td>
                            <td className="max-w-[100px] truncate px-2 py-1 font-sans text-[10px] text-[var(--ink-muted)]">
                              {e.sector ?? "—"}
                            </td>
                            <td className="px-2 py-1 text-right">
                              {fmtUsdB(e.gross_b, 1)}
                            </td>
                            <td className="px-2 py-1 text-right text-[var(--ink-secondary)]">
                              {fmtUsdB(e.net_b, 1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {isGrossOnlyCds && (
                  <div className="rounded-[4px] border border-border bg-secondary/50 px-2.5 py-2 text-[11px] text-[var(--ink-muted)]">
                    {isId
                      ? "Ringkasan mingguan CFTC hanya menyediakan Gross Notional."
                      : "CFTC weekly summary provides Gross Notional only."}
                  </div>
                )}
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu laporan mingguan CDS CFTC." : "Awaiting weekly CFTC CDS aggregates."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <FunnelPanel
        title={
          isId
            ? "Pipa Likuiditas Ritel AS, Bunga Kartu Kredit & Output Gap PDB Nominal"
            : "US Retail Money Funds, Credit Card APR & Nominal GDP Output Gap"
        }
        stage="LOCAL"
        glossaryKey="money_market_plumbing"
        asOfUtc={retail?.retail_mmf_ts ?? data?.as_of ?? asOfUtc}
        beginnerSummary={
          isId
            ? "Memantau cadangan dana ritel di reksa dana pasar uang (Retail MMF), beban suku bunga kartu kredit bank komersial, serta selisih PDB nominal aktual terhadap PDB potensial nominal CBO (Output Gap)."
            : "Monitors US retail money-market cash balances, commercial bank credit-card APRs, and the US Nominal GDP Output Gap versus CBO nominal potential output."
        }
      >
        {retail ? (
          <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
            <button
              type="button"
              onClick={() => openSeriesProvenance("FMP:RETAIL_MONEY_FUNDS")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                Retail Money Market Funds
              </div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                {fmtUsdB(retail.retail_money_funds_b, 1)}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                FMP:RETAIL_MONEY_FUNDS · {retail.retail_mmf_ts ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("FMP:CC_APR_BANKS")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Suku Bunga Kartu Kredit Bank" : "Commercial Bank Credit Card APR"}
              </div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-warn)]">
                {fmtNum(retail.cc_apr_banks_pct, 2, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                FMP:CC_APR_BANKS · {retail.cc_apr_ts ?? "—"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("FMP:NOMINAL_GDP")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "US Nominal GDP Output Gap" : "US Nominal GDP Output Gap"}
              </div>
              <div
                className="font-mono-num mt-1 text-lg font-semibold"
                style={{
                  color: isFiniteNum(retail.output_gap_pct)
                    ? retail.output_gap_pct > 0
                      ? "var(--semantic-profit)"
                      : retail.output_gap_pct < 0
                        ? "var(--semantic-loss)"
                        : "var(--ink-secondary)"
                    : "var(--ink-muted)"
                }}
              >
                {fmtSigned(retail.output_gap_pct, 2, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isFiniteNum(retail.gdp_b) && isFiniteNum(retail.potential_gdp_b)
                  ? `GDP ${fmtUsdB(retail.gdp_b, 0)} / Pot ${fmtUsdB(retail.potential_gdp_b, 0)} · ${retail.output_gap_ts ?? "—"}`
                  : retail.output_gap_ts ?? "—"}
              </div>
            </button>
          </div>
        ) : (
          <div className="hairline-subtle flex h-24 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Menunggu data Retail MMF, CC APR & Output Gap AS."
              : "Awaiting US Retail MMF, Credit Card APR & Output Gap data."}
          </div>
        )}
      </FunnelPanel>

      <FlowI101CorpSovEtfCard
        variant="sovereign"
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
      />
    </div>
  )
}
