import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
  Cell
} from "recharts"
import type { WatchDomainRawRow } from "@/lib/api"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  mergeDateTimelines,
  mergeMonthlyTimelines,
  parseFiscalFallback,
  parseSomaSummary,
  type BundleMap
} from "./macroHelpers"

interface LiquidityFiscalChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly liquiditySeries: readonly {
    readonly series_id?: string
    readonly latest?: { readonly ts?: string; readonly value?: number } | null
  }[]
  readonly liquidityHistory: readonly {
    readonly ts: string
    readonly walcl_b: number
    readonly tga_b: number
    readonly rrp_b: number
    readonly net_liquidity_b: number
  }[]
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly somaRaw: readonly WatchDomainRawRow[]
  readonly fiscalRaw: readonly WatchDomainRawRow[]
  readonly focus?: "global" | "plumbing" | "fiscal" | "all"
}

export function MacroLiquidityFiscalChapter({
  isId,
  asOfUtc,
  liquiditySeries,
  liquidityHistory,
  bundles,
  deepBundles,
  somaRaw,
  fiscalRaw,
  focus = "all"
}: LiquidityFiscalChapterProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const somaParsed = useMemo(() => parseSomaSummary(somaRaw), [somaRaw])
  const fiscalParsed = useMemo(() => parseFiscalFallback(fiscalRaw), [fiscalRaw])

  const anfciTimeline = useMemo(() => {
    return bundlePoints(bundles, "FRED:ANFCI")
      .slice(-80)
      .map(([ts, v]) => ({ ts: ts.slice(0, 10), anfci: Number(v.toFixed(3)) }))
  }, [bundles])

  const repoDispersion = useMemo(() => {
    return mergeDateTimelines(
      [
        { key: "p1", points: bundlePoints(bundles, "NYFED:SOFR_P1") },
        { key: "p25", points: bundlePoints(bundles, "NYFED:SOFR_P25") },
        { key: "p75", points: bundlePoints(bundles, "NYFED:SOFR_P75") },
        { key: "p99", points: bundlePoints(bundles, "NYFED:SOFR_P99") }
      ],
      45
    )
  }, [bundles])

  const dealers = useMemo(() => {
    const raw = deepBundles?.dealers
    return Array.isArray(raw)
      ? (raw as {
          readonly keyid: string
          readonly label: string
          readonly as_of?: string | null
          readonly inventory_b: number | null
          readonly delta_4w_pct: number | null
          readonly z_score: number | null
        }[])
      : []
  }, [deepBundles])

  const auctionTerms = useMemo(() => {
    const raw = deepBundles?.auctions
    return Array.isArray(raw)
      ? (raw as {
          readonly term: string
          readonly issue_date?: string
          readonly bid_to_cover?: number | null
          readonly percentile?: number | null
          readonly state?: string | null
        }[])
      : []
  }, [deepBundles])

  const debtTotal = bundleLatest(bundles, "FISCAL:DEBT_TOTAL")
  const wresbal = bundleLatest(bundles, "FRED:WRESBAL")
  const m2 = bundleLatest(bundles, "FRED:M2SL")
  const srf = bundleLatest(bundles, "NYFED:SRF_TOTAL")
  const fedInterestSaar = bundleLatest(bundles, "FRED:A091RC1Q027SBEA")
  const deficitPctGdp = bundleLatest(bundles, "FRED:FYFSGDA188S")

  const g4Liq = (deepBundles?.g4_liquidity ?? null) as {
    readonly latest?: {
      readonly ts: string
      readonly fed_usd_t: number
      readonly ecb_usd_t?: number | null
      readonly boj_usd_t?: number | null
      readonly g3_total_usd_t: number
      readonly delta_13w_b: number
      readonly delta_13w_pct: number
      readonly state: string
    } | null
    readonly history?: readonly {
      readonly ts: string
      readonly g3_total_usd_t: number
      readonly fed_usd_t: number
      readonly ecb_usd_t?: number | null
      readonly boj_usd_t?: number | null
    }[]
  } | null

  const plumbing = (deepBundles?.money_market_plumbing ?? null) as {
    readonly spreads?: readonly {
      readonly series_id: string
      readonly label: string
      readonly ts: string
      readonly value_bp: number
    }[]
    readonly sofr_iorb_bp?: number | null
    readonly sofr_dpcredit_bp?: number | null
    readonly commercial_paper_b?: { readonly ts: string; readonly value: number } | null
    readonly primary_credit_rate_pct?: { readonly ts: string; readonly value: number } | null
    readonly srf_total_m?: { readonly ts: string; readonly value: number } | null
    readonly stress_flag?: boolean
  } | null

  const xccy = (deepBundles?.xccy_eurusd ?? null) as {
    readonly front_contract: string
    readonly imm_date: string
    readonly basis_bps: number
    readonly r_us: number
    readonly r_eu: number
    readonly state: string
    readonly strip?: readonly { readonly contract: string; readonly basis_bps: number }[]
  } | null

  const somaAgencyOps = (deepBundles?.soma_agency_ops ?? null) as {
    readonly agency_summary?: {
      readonly as_of_date: string
      readonly mbs_b: number
      readonly cmbs_b: number
      readonly agency_debts_b: number
      readonly total_b: number
      readonly delta_wk_b?: number | null
    } | null
    readonly fed_operations?: readonly {
      readonly date: string
      readonly family: string
      readonly direction: string
      readonly amount_b: number
    }[]
    readonly net_issuance_7d?: {
      readonly record_date: string
      readonly net_7d_b: number
      readonly n_days: number
    } | null
  } | null

  return (
    <div className="space-y-4">
      {(focus === "all" || focus === "global" || focus === "plumbing") && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {(focus === "all" || focus === "global") && (
        <div className={focus === "global" ? "lg:col-span-12" : "lg:col-span-7"}>
          <FunnelPanel
            title={isId ? "Likuiditas Bersih The Fed (WALCL − TGA − RRP · Miliar USD)" : "Fed Net Liquidity (WALCL − TGA − RRP · $B)"}
            stage="LOCAL"
            glossaryKey="pillar_e"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Uang bersih yang benar-benar mengalir ke pasar modal = Neraca The Fed dikurangi kas Departemen Keuangan (TGA) dan dana parkir bank (RRP). Jika naik, biasanya menjadi bahan bakar saham, emas & kripto."
                : "Effective market liquidity equals Fed Assets minus Treasury General Account minus Reverse Repo take-up."
            }
          >
            {liquidityHistory.length > 1 && (
              <div className="mb-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={[...liquidityHistory]} margin={{ left: 4, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="net_liquidity_b" name="Net Liquidity ($B)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={2} isAnimationActive={false} />
                    <Line type="monotone" dataKey="walcl_b" name="Fed WALCL ($B)" stroke={palette.blue} strokeWidth={1.6} dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {liquiditySeries.map((s) => {
                const rawVal = s.latest?.value
                const sid = s.series_id ?? ""
                const isMillions = sid === "FRED:WALCL" || sid === "FISCAL:TGA_DAILY"
                const displayVal =
                  rawVal !== undefined
                    ? isMillions
                      ? `$${(rawVal / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}B`
                      : `$${rawVal.toLocaleString("en-US", { maximumFractionDigits: 2 })}B`
                    : "—"
                const rawSub =
                  rawVal !== undefined
                    ? isMillions
                      ? `${rawVal.toLocaleString("en-US", { maximumFractionDigits: 0 })} $M`
                      : `${rawVal.toLocaleString("en-US", { maximumFractionDigits: 2 })} $B`
                    : ""
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => sid && openSeriesProvenance(sid)}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">
                      {sid.replace(/^[^:]+:/, "")}
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold">
                      {displayVal}
                    </div>
                    <div className="font-mono-num flex items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                      <span>{s.latest?.ts ?? "—"}</span>
                      {rawSub && <span className="truncate">{rawSub}</span>}
                    </div>
                  </button>
                )
              })}
            </div>
          </FunnelPanel>
        </div>
        )}

        {(focus === "all" || focus === "plumbing") && (
        <div className={focus === "plumbing" ? "lg:col-span-12" : "lg:col-span-5"}>
          <FunnelPanel
            title={isId ? "Kondisi Finansial (ANFCI) & Pipa Repo SOFR (P1–P99)" : "Financial Conditions (ANFCI) & SOFR Repo Dispersion"}
            stage="LOCAL"
            glossaryKey="pillar_f"
            beginnerSummary={
              isId
                ? "ANFCI < 0 = kondisi finansial longgar; > 0 = ketat. Jika SOFR P99 (persentil tertinggi) melompat jauh di atas P25, terjadi perebutan uang tunai di pasar repo perbankan."
                : "Negative ANFCI indicates loose financial conditions; widening SOFR P99–P1 spread warns of repo funding stress."
            }
          >
            {anfciTimeline.length > 1 && (
              <div className="mb-3 h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={anfciTimeline} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Area type="monotone" dataKey="anfci" name="Chicago Fed ANFCI" stroke={palette.emerald} fill={palette.emeraldFill} strokeWidth={1.8} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {repoDispersion.length > 1 && (
              <div className="mb-3 h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={repoDispersion} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={18} />
                    <YAxis domain={["auto", "auto"]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Line type="monotone" dataKey="p99" name="SOFR P99 (%)" stroke={palette.rose} strokeWidth={1.6} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="p75" name="SOFR P75 (%)" stroke={palette.gold} strokeWidth={1.3} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="p1" name="SOFR P1 (%)" stroke={palette.blue} strokeWidth={1.3} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => openSeriesProvenance("FRED:WRESBAL")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="text-[10px] text-[var(--ink-muted)]">Reserves</div>
                <div className="font-mono-num font-semibold">
                  {wresbal ? `$${(wresbal.value / 1000).toFixed(0)}B` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{wresbal?.ts ?? "—"}</div>
              </button>
              <button
                type="button"
                onClick={() => openSeriesProvenance("FRED:M2SL")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="text-[10px] text-[var(--ink-muted)]">M2 Supply</div>
                <div className="font-mono-num font-semibold">
                  {m2 ? `$${(m2.value / 1000).toFixed(2)}T` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{m2?.ts ?? "—"}</div>
              </button>
              <button
                type="button"
                onClick={() => openSeriesProvenance("NYFED:SRF_TOTAL")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="text-[10px] text-[var(--ink-muted)]">Fed SRF</div>
                <div className="font-mono-num font-semibold">
                  {srf
                    ? srf.value >= 1e9
                      ? `$${(srf.value / 1e9).toFixed(2)}B`
                      : srf.value >= 1e6
                        ? `$${(srf.value / 1e6).toFixed(1)}M`
                        : `$${srf.value.toFixed(0)}`
                    : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{srf?.ts ?? "—"}</div>
              </button>
            </div>
          </FunnelPanel>
        </div>
        )}
      </div>
      )}

      {(focus === "all" || focus === "global" || focus === "fiscal") && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {(focus === "all" || focus === "global") && (
        <div className={focus === "global" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Portofolio SOMA The Fed & Tren Jatuh Tempo (WAM)" : "Fed SOMA Holdings & Weighted Average Maturity (WAM)"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Menunjukkan isi obligasi milik The Fed (Bills, Notes/Bonds, TIPS, MBS) dan berapa banyak yang akan jatuh tempo dalam 30–90 hari ke depan (kecepatan QT)."
                : "Breaks down Fed SOMA security holdings, upcoming 30d/90d roll-off supply, and portfolio maturity profile."
            }
          >
            <div className="space-y-3">
              {somaParsed.totals && (
                <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Total Par</div>
                    <div className="font-mono-num font-semibold">${somaParsed.totals.totalParB.toLocaleString("en-US")}B</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{somaParsed.latestDate ?? "—"}</div>
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Roll-off 30D</div>
                    <div className="font-mono-num font-semibold text-[var(--semantic-warn)]">${somaParsed.totals.roll30B.toLocaleString("en-US")}B</div>
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Roll-off 90D</div>
                    <div className="font-mono-num font-semibold text-[var(--semantic-loss)]">${somaParsed.totals.roll90B.toLocaleString("en-US")}B</div>
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">WAM / CUSIPs</div>
                    <div className="font-mono-num font-semibold">
                      {somaParsed.totals.avgMaturityYears !== null ? `${somaParsed.totals.avgMaturityYears}y` : "—"}
                    </div>
                    {somaParsed.totals.nCusips !== null && (
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{somaParsed.totals.nCusips} CUSIP</div>
                    )}
                  </div>
                </div>
              )}

              {somaParsed.breakdown.length > 0 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={somaParsed.breakdown} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="type" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="parB" name="Total Par ($B)" fill={palette.gold} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Menunggu sinkronisasi SOMA." : "Awaiting SOMA summary."}
                </div>
              )}

              {somaParsed.wamHistory.length > 1 && (
                <div className="h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={somaParsed.wamHistory} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                      <YAxis domain={["auto", "auto"]} unit="y" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Line type="monotone" dataKey="wamYears" name="SOMA WAM (Years)" stroke={palette.blue} strokeWidth={1.8} dot={false} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {somaAgencyOps?.agency_summary && (
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Agency MBS</div>
                    <div className="font-mono-num font-semibold">${somaAgencyOps.agency_summary.mbs_b.toLocaleString("en-US")}B</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{somaAgencyOps.agency_summary.as_of_date}</div>
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Total Agency</div>
                    <div className="font-mono-num font-semibold">${somaAgencyOps.agency_summary.total_b.toLocaleString("en-US")}B</div>
                    {somaAgencyOps.agency_summary.delta_wk_b !== null && somaAgencyOps.agency_summary.delta_wk_b !== undefined && (
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        Δ1w {somaAgencyOps.agency_summary.delta_wk_b >= 0 ? `+${somaAgencyOps.agency_summary.delta_wk_b}` : somaAgencyOps.agency_summary.delta_wk_b}B
                      </div>
                    )}
                  </div>
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">Fed Desk Ops</div>
                    <div className="font-mono-num font-semibold">
                      {somaAgencyOps.fed_operations?.[0]
                        ? `${somaAgencyOps.fed_operations[0].family.toUpperCase()} $${somaAgencyOps.fed_operations[0].amount_b.toFixed(2)}B`
                        : "—"}
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                      {somaAgencyOps.fed_operations?.[0]?.date ?? "—"}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </FunnelPanel>
        </div>
        )}

        {(focus === "all" || focus === "fiscal") && (
        <div className={focus === "fiscal" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Lelang Obligasi Treasury AS, Beban Bunga & Inventori Primary Dealer" : "US Treasury Auctions, Debt Cost & Primary Dealer Inventory"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Persentil lelang (Bid-to-Cover 50 tahun) mengukur kuat tidaknya permintaan pasar terhadap utang AS. Jika persentil rendah (< 25%), yield berisiko melonjak."
                : "50-year bid-to-cover percentiles measure real-money Treasury demand alongside debt service costs and Primary Dealer capacity."
            }
            headerRight={
              debtTotal ? (
                <button
                  type="button"
                  onClick={() => openSeriesProvenance("FISCAL:DEBT_TOTAL")}
                  className="cursor-pointer"
                >
                  <Badge variant="warn">US Debt ${(debtTotal.value / 1e12).toFixed(2)}T · {debtTotal.ts}</Badge>
                </button>
              ) : undefined
            }
          >
            <div className="space-y-3 text-xs">
              {auctionTerms.length > 0 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={auctionTerms} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="term" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <ReferenceLine y={25} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                      <Bar dataKey="percentile" name="50Y Bid-to-Cover Pctl (%)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {auctionTerms.map((a) => (
                          <Cell
                            key={a.term}
                            fill={(a.percentile ?? 50) < 25 ? palette.rose : (a.percentile ?? 50) >= 75 ? palette.emerald : palette.gold}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : fiscalParsed.avgRates.length > 0 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={fiscalParsed.avgRates} layout="vertical" margin={{ left: 10, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis type="number" unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis type="category" dataKey="desc" width={110} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <Bar dataKey="rate" name="Avg Treasury Rate (%)" fill={palette.gold} radius={[0, 3, 3, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}

              {dealers.length > 0 && (
                <div>
                  <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                    NY Fed Primary Dealer Net Positions ($B)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {dealers.map((d) => (
                      <div key={d.keyid} className="rounded-[4px] border border-border bg-secondary p-2">
                        <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{d.label}</div>
                        <div className="font-mono-num font-semibold">
                          {d.inventory_b !== null ? `$${d.inventory_b.toFixed(1)}B` : "—"}
                        </div>
                        <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                          z {d.z_score !== null ? d.z_score.toFixed(1) : "—"}
                        </div>
                        {d.as_of && (
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{d.as_of}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fiscalParsed.interestExpenses.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {fiscalParsed.interestExpenses.slice(0, 3).map((e, idx) => (
                    <div key={`${e.rawCategory}-${idx}`} className="rounded-[4px] border border-border bg-secondary p-2">
                      <div className="truncate text-[10px] text-[var(--ink-muted)]" title={e.rawCategory}>
                        {e.category}
                      </div>
                      <div className="font-mono-num mt-0.5 font-semibold text-foreground">
                        FYTD ${e.fytdB.toFixed(1)}B
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {somaAgencyOps?.net_issuance_7d && (
                  <div className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">7D Net Marketable Iss</div>
                    <div className="font-mono-num font-semibold text-foreground">
                      {somaAgencyOps.net_issuance_7d.net_7d_b >= 0 ? "+" : ""}${somaAgencyOps.net_issuance_7d.net_7d_b.toFixed(1)}B
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                      {somaAgencyOps.net_issuance_7d.record_date} · {somaAgencyOps.net_issuance_7d.n_days}d
                    </div>
                  </div>
                )}
                {fedInterestSaar && (
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance("FRED:A091RC1Q027SBEA")}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="text-[10px] text-[var(--ink-muted)]">Fed Interest SAAR</div>
                    <div className="font-mono-num font-semibold text-foreground">${fedInterestSaar.value.toFixed(0)}B</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{fedInterestSaar.ts}</div>
                  </button>
                )}
                {deficitPctGdp && (
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance("FRED:FYFSGDA188S")}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="text-[10px] text-[var(--ink-muted)]">US Deficit % GDP</div>
                    <div className="font-mono-num font-semibold text-[var(--semantic-loss)]">{deficitPctGdp.value.toFixed(2)}%</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{deficitPctGdp.ts}</div>
                  </button>
                )}
              </div>
            </div>
          </FunnelPanel>
        </div>
        )}
      </div>
      )}

      {(focus === "all" || focus === "global" || focus === "plumbing") && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {(focus === "all" || focus === "global") && (
        <div className={focus === "global" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Likuiditas Bank Sentral Global dalam USD (Fed + ECB + BoJ)" : "Global Central Bank Liquidity in USD (Fed + ECB + BoJ)"}
            stage="LOCAL"
            glossaryKey="g4_global_liquidity"
            headerRight={
              g4Liq?.latest ? (
                <Badge variant={g4Liq.latest.delta_13w_b > 150 ? "profit" : g4Liq.latest.delta_13w_b < -150 ? "loss" : "outline"}>
                  ${g4Liq.latest.g3_total_usd_t.toFixed(2)}T · Δ13w {g4Liq.latest.delta_13w_b >= 0 ? `+${g4Liq.latest.delta_13w_b}` : g4Liq.latest.delta_13w_b}B
                </Badge>
              ) : undefined
            }
            beginnerSummary={
              isId
                ? "Menggabungkan neraca The Fed, ECB, dan Bank of Japan yang dikonversi ke USD menggunakan kurs harian H.10 untuk mengukur aliran likuiditas dolar global lintas negara."
                : "Aggregates Fed, ECB, and Bank of Japan balance sheets normalized into USD via daily H.10 FX rates."
            }
          >
            {g4Liq?.history && g4Liq.history.length > 1 ? (
              <div className="space-y-2.5">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={[...g4Liq.history]} margin={{ left: 0, right: 10 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                      <YAxis domain={["auto", "auto"]} unit="T" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Area type="monotone" dataKey="g3_total_usd_t" name="G3 Total ($T)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={2} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                {g4Liq.latest && (
                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    <button type="button" onClick={() => openSeriesProvenance("FRED:WALCL")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                      <div className="text-[10px] text-[var(--ink-muted)]">Fed (USD)</div>
                      <div className="font-mono-num font-semibold">${g4Liq.latest.fed_usd_t.toFixed(2)}T</div>
                    </button>
                    <button type="button" onClick={() => openSeriesProvenance("FRED:ECBASSETSW")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                      <div className="text-[10px] text-[var(--ink-muted)]">ECB (USD)</div>
                      <div className="font-mono-num font-semibold">{g4Liq.latest.ecb_usd_t != null ? `$${g4Liq.latest.ecb_usd_t.toFixed(2)}T` : "—"}</div>
                    </button>
                    <button type="button" onClick={() => openSeriesProvenance("FRED:JPNASSETS")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                      <div className="text-[10px] text-[var(--ink-muted)]">BoJ (USD)</div>
                      <div className="font-mono-num font-semibold">{g4Liq.latest.boj_usd_t != null ? `$${g4Liq.latest.boj_usd_t.toFixed(2)}T` : "—"}</div>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu sinkronisasi neraca ECB & BoJ." : "Awaiting ECB & BoJ balance sheet series."}
              </div>
            )}
          </FunnelPanel>
        </div>
        )}

        {(focus === "all" || focus === "plumbing") && (
        <div className={focus === "plumbing" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Pipa Pasar Uang (Funding Spreads) & Offshore USD (EUR/USD xccy Basis)" : "Money-Market Plumbing & Offshore USD (EUR/USD xccy Basis)"}
            stage="LOCAL"
            glossaryKey="money_market_plumbing"
            headerRight={
              xccy ? (
                <Badge variant={xccy.state === "USD_SHORTAGE" ? "loss" : xccy.state === "TIGHT" ? "warn" : "profit"}>
                  xccy {xccy.front_contract}: {xccy.basis_bps >= 0 ? `+${xccy.basis_bps}` : xccy.basis_bps} bp
                </Badge>
              ) : undefined
            }
            beginnerSummary={
              isId
                ? "Memantau spread pasar uang overnight AS (SOFR−IORB, EFFR−SOFR, TGCR−BGCR), Commercial Paper, Primary Credit Rate (plafon Discount Window), take-up SRF, dan deviasi CIP EUR/USD Cross-Currency Basis."
                : "Monitors US overnight funding spreads, Commercial Paper, Discount Window Primary Credit Rate ceiling, SRF take-up, and EUR/USD Cross-Currency Basis (offshore dollar scarcity)."
            }
          >
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {plumbing?.sofr_iorb_bp !== null && plumbing?.sofr_iorb_bp !== undefined && (
                  <button type="button" onClick={() => openSeriesProvenance("FRED:SOFR")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                    <div className="text-[10px] text-[var(--ink-muted)]">SOFR − IORB</div>
                    <div className="font-mono-num font-semibold">{plumbing.sofr_iorb_bp >= 0 ? `+${plumbing.sofr_iorb_bp}` : plumbing.sofr_iorb_bp} bp</div>
                  </button>
                )}
                {plumbing?.commercial_paper_b && (
                  <button type="button" onClick={() => openSeriesProvenance("FRED:COMPOUT")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                    <div className="text-[10px] text-[var(--ink-muted)]">Comm Paper Out</div>
                    <div className="font-mono-num font-semibold">${plumbing.commercial_paper_b.value.toLocaleString("en-US")}B</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{plumbing.commercial_paper_b.ts}</div>
                  </button>
                )}
                {plumbing?.primary_credit_rate_pct && (
                  <button type="button" onClick={() => openSeriesProvenance("FRED:DPCREDIT")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                    <div className="text-[10px] text-[var(--ink-muted)]">Primary Credit Rate</div>
                    <div className="font-mono-num font-semibold">{plumbing.primary_credit_rate_pct.value.toFixed(2)}%</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{plumbing.primary_credit_rate_pct.ts}</div>
                  </button>
                )}
                {plumbing?.srf_total_m && (
                  <button type="button" onClick={() => openSeriesProvenance("NYFED:SRF_TOTAL")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                    <div className="text-[10px] text-[var(--ink-muted)]">NY Fed SRF Take-Up</div>
                    <div className="font-mono-num font-semibold">${plumbing.srf_total_m.value.toLocaleString("en-US")}M</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{plumbing.srf_total_m.ts}</div>
                  </button>
                )}
                {(plumbing?.spreads ?? []).slice(0, 6).map((sp) => (
                  <button key={sp.series_id} type="button" onClick={() => openSeriesProvenance(sp.series_id)} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                    <div className="truncate text-[10px] text-[var(--ink-muted)]">{sp.label}</div>
                    <div className="font-mono-num font-semibold">{sp.value_bp >= 0 ? `+${sp.value_bp}` : sp.value_bp} bp</div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{sp.ts}</div>
                  </button>
                ))}
              </div>
              {xccy && (
                <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                      EUR/USD CIP Basis · {xccy.front_contract} (IMM {xccy.imm_date})
                    </span>
                    <span className="font-mono-num text-xs font-semibold">
                      {xccy.basis_bps >= 0 ? `+${xccy.basis_bps}` : xccy.basis_bps} bp · r_US {xccy.r_us}% / r_EU {xccy.r_eu}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          </FunnelPanel>
        </div>
        )}
      </div>
      )}
    </div>
  )
}

interface CreditGeoChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly volCurve: readonly {
    readonly seriesId: string
    readonly tenor: string
    readonly value: number
    readonly ts?: string | null
  }[]
  readonly volRatio: { readonly ratio: number | null; readonly state: string | null }
  readonly dollarHistory: readonly { readonly ts: string; readonly value: number }[]
  readonly dollarLatest: number | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles?: Record<string, unknown> | null
  readonly focus?: "credit" | "vol" | "all"
}

export function MacroCreditGeoChapter({
  isId,
  asOfUtc,
  volCurve,
  volRatio,
  dollarHistory,
  dollarLatest,
  bundles,
  deepBundles,
  focus = "all"
}: CreditGeoChapterProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const bankCredit = (deepBundles?.bank_credit ?? null) as {
    readonly sloos_latest?: { readonly ts: string; readonly value: number } | null
    readonly sloos_history?: readonly { readonly ts: string; readonly value: number }[]
    readonly bank_credit_yoy_pct?: number | null
    readonly bank_loans_yoy_pct?: number | null
    readonly bank_credit_ts?: string | null
    readonly ebp_latest?: { readonly ts: string; readonly value: number } | null
    readonly gz_spread_latest?: { readonly ts: string; readonly value: number } | null
    readonly ebp_history?: readonly { readonly ts: string; readonly ebp: number }[]
    readonly fcig_3y_latest?: { readonly ts: string; readonly value: number } | null
    readonly fcig_1y_latest?: { readonly ts: string; readonly value: number } | null
    readonly fcig_history?: readonly { readonly ts: string; readonly fcig_3y: number }[]
    readonly bis_credit_gap?: { readonly ts: string; readonly value: number } | null
  } | null

  const crossVol = (deepBundles?.cross_asset_vol ?? null) as {
    readonly items?: readonly {
      readonly series_id: string
      readonly label: string
      readonly group: string
      readonly ts: string
      readonly value: number
      readonly chg_20d: number
    }[]
    readonly vxn_vix_ratio?: number | null
  } | null

  const eqBreadth = (deepBundles?.equity_breadth ?? null) as {
    readonly latest?: {
      readonly ts_utc: string
      readonly advances: number
      readonly declines: number
      readonly unchanged: number
      readonly pct_advancing: number
      readonly equal_weight_pct?: number | null
      readonly cap_weight_pct?: number | null
      readonly ew_cw_spread_bp?: number | null
      readonly state: string
    } | null
    readonly leaders?: readonly { readonly symbol: string; readonly change_pct: number }[]
    readonly laggards?: readonly { readonly symbol: string; readonly change_pct: number }[]
  } | null

  const cnnFg = ((deepBundles?.sovereign_physical as {
    readonly cnn_fear_greed?: {
      readonly latest?: { readonly period: string; readonly value: number } | null
      readonly state?: string | null
    } | null
  } | null)?.cnn_fear_greed ?? null)

  const creditTimeline = useMemo(() => {
    return mergeDateTimelines(
      [
        { key: "hy_oas", points: bundlePoints(bundles, "FRED:BAMLH0A0HYM2") },
        { key: "ig_oas", points: bundlePoints(bundles, "FRED:BAMLC0A0CM") }
      ],
      90
    )
  }, [bundles])

  const cmdiMarket = bundleLatest(bundles, "EODHD:CMDI")
  const cmdiIg = bundleLatest(bundles, "EODHD:CMDI_IG")
  const cmdiHy = bundleLatest(bundles, "EODHD:CMDI_HY")

  const hhdcTimeline = useMemo(() => {
    return mergeMonthlyTimelines(
      [
        { key: "cc", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_CC") },
        { key: "auto", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_AUTO") },
        { key: "mortgage", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_MORTGAGE") },
        { key: "student", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_STUDENT") }
      ],
      32
    )
  }, [bundles])

  const gprTimeline = useMemo(() => {
    return mergeDateTimelines(
      [
        { key: "gprd", points: bundlePoints(bundles, "GEO:GPRD") },
        { key: "gpr", points: bundlePoints(bundles, "GEO:GPR") }
      ],
      80
    )
  }, [bundles])

  const shippingCards = [
    { sid: "EODHD:BDI", label: "Baltic Dry Index (BDI)" },
    { sid: "GEO:HARPEX", label: "HARPEX Container Shipping" },
    { sid: "LME:CA_STOCKS", label: "LME Copper Stocks (t)" }
  ]

  return (
    <div className="space-y-4">
      {focus !== "vol" && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Stres Kredit Korporasi (HY OAS, IG OAS & NY Fed CMDI)" : "Corporate Credit Stress (HY OAS, IG OAS & NY Fed CMDI)"}
            stage="LOCAL"
            glossaryKey="cmdi_distress"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "HY OAS adalah premi risiko obligasi korporasi non-IG harian, sementara NY Fed CMDI (sejak 2005) mengukur dislokasi pasar obligasi primer dan sekunder lintas siklus (bobot 35% Pilar F). Klik kartu di bawah untuk audit sumber data."
                : "Pairs daily HY/IG OAS with the 20-year NY Fed Corporate Market Distress Index (CMDI, 35% weight in Pillar F). Click any card for data provenance."
            }
          >
            {creditTimeline.length > 1 ? (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={creditTimeline} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="hy_oas" name="HY OAS (%)" stroke={palette.rose} fill={palette.roseFill} strokeWidth={2} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="ig_oas" name="IG OAS (%)" stroke={palette.blue} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-48 items-center justify-center text-xs text-[var(--ink-muted)]">
                No credit spread timeline
              </div>
            )}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-xs">
              {[
                { sid: "EODHD:CMDI", label: "NY Fed CMDI (Mkt)", item: cmdiMarket },
                { sid: "EODHD:CMDI_IG", label: "CMDI Inv. Grade", item: cmdiIg },
                { sid: "EODHD:CMDI_HY", label: "CMDI High Yield", item: cmdiHy }
              ].map((c) => (
                <button
                  key={c.sid}
                  type="button"
                  onClick={() => openSeriesProvenance(c.sid)}
                  className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                >
                  <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                  <div className="font-mono-num mt-0.5 text-sm font-semibold">
                    {c.item ? c.item.value.toFixed(2) : "—"}
                  </div>
                  <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{c.item?.ts ?? "—"}</div>
                </button>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Tunggakan Utang Rumah Tangga 90+ Hari (NY Fed HHDC · %)" : "US Household 90+ Day Delinquency Flows (NY Fed HHDC · %)"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Menunjukkan persentase warga AS yang mulai telat bayar Kartu Kredit, Cicilan Mobil, KPR, dan Pinjaman Pendidikan > 90 hari sebagai indikator langsung kesehatan konsumen."
                : "Tracks consumer balance-sheet strain across Credit Cards, Auto Loans, Mortgages, and Student Debt."
            }
          >
            {hhdcTimeline.length > 1 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hhdcTimeline} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                    <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="cc" name="Credit Card (%)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="auto" name="Auto Loan (%)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="mortgage" name="Mortgage (%)" stroke={palette.emerald} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="student" name="Student (%)" stroke={palette.violet} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu seri NY Fed HHDC." : "Awaiting NY Fed HHDC series."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>
      )}

      {focus !== "credit" && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FunnelPanel
            title={
              isId
                ? `Struktur Term Volatilitas (VIX9D · VIX · VIX3M)${volRatio.ratio !== null ? ` · Rasio ${volRatio.ratio}` : ""}`
                : `Volatility Term Structure (VIX9D · VIX · VIX3M)${volRatio.ratio !== null ? ` · Ratio ${volRatio.ratio}` : ""}`
            }
            stage="LOCAL"
            glossaryKey="pillar_f"
            beginnerSummary={
              isId
                ? "Kurva menanjak (Contango) = pasar tenang. Jika VIX9D melompat di atas VIX (Backwardation, rasio ≥ 1.0), terjadi kepanikan hedging jangka pendek."
                : "Upward Contango reflects calm markets; Backwardation (ratio ≥ 1.0) signals acute hedging panic."
            }
            headerRight={
              volRatio.state ? (
                <Badge variant={volRatio.state === "BACKWARDATION" ? "loss" : "profit"}>
                  {volRatio.state}
                </Badge>
              ) : undefined
            }
          >
            {volCurve.length > 0 ? (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[...volCurve]} margin={{ left: 2, right: 14 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Line type="monotone" dataKey="value" name="Implied Vol" stroke={palette.rose} strokeWidth={2.4} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-48 items-center justify-center text-xs text-[var(--ink-muted)]">
                Awaiting VIX curve
              </div>
            )}
            <div className="mt-2 grid grid-cols-3 gap-2">
              {volCurve.map((v) => (
                <button
                  key={v.seriesId}
                  type="button"
                  onClick={() => openSeriesProvenance(v.seriesId)}
                  className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left text-xs hover:border-[var(--accent-phi)]"
                >
                  <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">{v.tenor}</div>
                  <div className="font-mono-num font-semibold">{v.value.toFixed(2)}</div>
                  <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{v.ts ?? "—"}</div>
                </button>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-7">
          <FunnelPanel
            title={
              isId
                ? `Dollar Smile (Broad USD · ${dollarLatest ? dollarLatest.toFixed(2) : "—"}) & Risiko Geopolitik / Pengiriman Global`
                : `Dollar Smile (Broad USD · ${dollarLatest ? dollarLatest.toFixed(2) : "—"}) & Geopolitical / Global Trade Risk`
            }
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Dolar AS menguat baik saat ekonomi AS super kuat maupun saat krisis global (Dollar Smile). Di sebelahnya, Indeks GPR mengukur lonjakan ketegangan geopolitik global."
                : "Tracks the Fed Trade-Weighted Broad Dollar alongside Caldara-Iacoviello Geopolitical Risk (GPR) and shipping indices."
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="h-44 w-full">
                {dollarHistory.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={[...dollarHistory]} margin={{ left: 0, right: 8 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                      <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Area type="monotone" dataKey="value" name="Broad USD (DTWEXBGS)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="hairline-subtle flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
                    No Broad USD history
                  </div>
                )}
              </div>

              <div className="h-44 w-full">
                {gprTimeline.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={gprTimeline} margin={{ left: 0, right: 8 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Area type="monotone" dataKey="gprd" name="Geopolitical Risk (GPRD)" stroke={palette.rose} fill={palette.roseFill} strokeWidth={1.8} connectNulls isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="hairline-subtle flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
                    No GPR timeline
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {shippingCards.map((c) => {
                const l = bundleLatest(bundles, c.sid)
                return (
                  <button
                    key={c.sid}
                    type="button"
                    onClick={() => openSeriesProvenance(c.sid)}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold">
                      {l ? l.value.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"}
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{l?.ts ?? "—"}</div>
                  </button>
                )
              })}
            </div>
          </FunnelPanel>
        </div>
      </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {focus !== "vol" && (
        <div className={focus === "credit" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Fed Excess Bond Premium (EBP), FCI-G, Kredit Bank (SLOOS & H.8) & BIS Gap" : "Fed EBP, FCI-G GDP Impulse, Bank Credit (SLOOS & H.8) & BIS Credit Gap"}
            stage="LOCAL"
            glossaryKey="fed_ebp"
            beginnerSummary={
              isId
                ? "EBP (Gilchrist–Zakrajšek, sejak 1973) mengukur premi risiko kredit korporasi murni; FCI-G mengukur rem/dorongan pasar keuangan ke PDB (pp); SLOOS & H.8 memantau pengetatan kredit bank; BIS Credit Gap memantau leverage makroprudensial Basel III."
                : "Combines Federal Reserve EBP credit risk premium (since 1973), FCI-G GDP impulse, SLOOS lending standards + H.8 bank credit growth, and Basel III BIS Credit-to-GDP Gap."
            }
          >
            {bankCredit?.ebp_history && bankCredit.ebp_history.length > 2 && (
              <div className="mb-3 h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[...bankCredit.ebp_history]} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                    <YAxis unit="pp" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <ReferenceLine y={0.5} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                    <Area type="monotone" dataKey="ebp" name="Fed EBP (pp)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-3">
              <button type="button" onClick={() => openSeriesProvenance("FEDBOARD:EBP")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">Fed EBP (pp)</div>
                <div className="font-mono-num font-semibold">
                  {bankCredit?.ebp_latest ? `${bankCredit.ebp_latest.value >= 0 ? "+" : ""}${bankCredit.ebp_latest.value.toFixed(2)}` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.ebp_latest?.ts ?? "—"}</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("FEDBOARD:FCIG_3YR")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">Fed FCI-G (3Y pp)</div>
                <div className="font-mono-num font-semibold">
                  {bankCredit?.fcig_3y_latest ? `${bankCredit.fcig_3y_latest.value >= 0 ? "+" : ""}${bankCredit.fcig_3y_latest.value.toFixed(2)}` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.fcig_3y_latest?.ts ?? "—"}</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("FRED:DRTSCILM")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">SLOOS Tightening</div>
                <div className="font-mono-num font-semibold">
                  {bankCredit?.sloos_latest ? `${bankCredit.sloos_latest.value.toFixed(1)}%` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.sloos_latest?.ts ?? "—"}</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("FRED:TOTBKCR")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">H.8 Bank Credit YoY</div>
                <div className="font-mono-num font-semibold">
                  {bankCredit?.bank_credit_yoy_pct !== null && bankCredit?.bank_credit_yoy_pct !== undefined ? `${bankCredit.bank_credit_yoy_pct >= 0 ? "+" : ""}${bankCredit.bank_credit_yoy_pct.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.bank_credit_ts ?? "—"}</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("FRED:TOTLL")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">H.8 Loans YoY</div>
                <div className="font-mono-num font-semibold">
                  {bankCredit?.bank_loans_yoy_pct !== null && bankCredit?.bank_loans_yoy_pct !== undefined ? `${bankCredit.bank_loans_yoy_pct >= 0 ? "+" : ""}${bankCredit.bank_loans_yoy_pct.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.bank_credit_ts ?? "—"}</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("GLOBAL:BIS_CREDIT_GAP_US")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">BIS Credit Gap</div>
                <div className="font-mono-num font-semibold">
                  {bankCredit?.bis_credit_gap ? `${bankCredit.bis_credit_gap.value >= 0 ? "+" : ""}${bankCredit.bis_credit_gap.value.toFixed(1)}pp` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.bis_credit_gap?.ts ?? "—"}</div>
              </button>
            </div>
          </FunnelPanel>
        </div>
        )}

        {focus !== "credit" && (
        <div className={focus === "vol" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Volatilitas Lintas Aset (MOVE · SKEW · VXN · GVZ · OVX) & Equity Breadth S&P 500" : "Cross-Asset Volatility (MOVE · SKEW · VXN · GVZ · OVX) & S&P 500 Breadth"}
            stage="LOCAL"
            glossaryKey="move_skew_vol"
            headerRight={
              eqBreadth?.latest ? (
                <Badge variant={eqBreadth.latest.state === "BROAD_RALLY" ? "profit" : eqBreadth.latest.state === "MIXED" ? "outline" : "loss"}>
                  S&P Breadth {eqBreadth.latest.pct_advancing.toFixed(1)}% · {eqBreadth.latest.state}
                </Badge>
              ) : undefined
            }
            beginnerSummary={
              isId
                ? "Memantau ICE BofA MOVE (volatilitas obligasi Treasury), CBOE SKEW (tail risk), VXN/GVZ/OVX, sentimen CNN Fear & Greed, serta partisipasi konstituen S&P 500 (Advance/Decline & Equal-Weight vs Cap-Weight)."
                : "Monitors ICE BofA MOVE bond vol, CBOE SKEW tail risk, VXN/GVZ/OVX cross-asset vol, CNN Fear & Greed, and S&P 500 constituent breadth."
            }
          >
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {(crossVol?.items ?? [])
                  .filter((i) => ["YAHOO:MOVE", "CBOE:SKEW", "FRED:VXNCLS", "FRED:GVZCLS", "FRED:OVXCLS", "CBOE:VIX6M"].includes(i.series_id))
                  .map((v) => (
                    <button
                      key={v.series_id}
                      type="button"
                      onClick={() => openSeriesProvenance(v.series_id)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="truncate text-[10px] text-[var(--ink-muted)]">{v.label}</div>
                      <div className="font-mono-num mt-0.5 text-sm font-semibold">{v.value.toFixed(2)}</div>
                      <div className="font-mono-num flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                        <span>{v.ts}</span>
                        <span>{v.chg_20d >= 0 ? `+${v.chg_20d}` : v.chg_20d}</span>
                      </div>
                    </button>
                  ))}
              </div>

              {eqBreadth?.latest && (
                <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                      S&P 500 Breadth ({eqBreadth.latest.advances} Adv / {eqBreadth.latest.declines} Dec)
                    </span>
                    <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                      EW {eqBreadth.latest.equal_weight_pct !== null && eqBreadth.latest.equal_weight_pct !== undefined ? `${eqBreadth.latest.equal_weight_pct >= 0 ? "+" : ""}${eqBreadth.latest.equal_weight_pct.toFixed(2)}%` : "—"} vs CW {eqBreadth.latest.cap_weight_pct !== null && eqBreadth.latest.cap_weight_pct !== undefined ? `${eqBreadth.latest.cap_weight_pct >= 0 ? "+" : ""}${eqBreadth.latest.cap_weight_pct.toFixed(2)}%` : "—"}
                    </span>
                  </div>
                  {(eqBreadth.leaders?.length || eqBreadth.laggards?.length) ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-num text-[10px]">
                      {(eqBreadth.leaders ?? []).slice(0, 4).map((l) => (
                        <span key={l.symbol} className="rounded-[2px] bg-background/60 px-1.5 py-0.5 text-[var(--semantic-profit)]">
                          {l.symbol} +{l.change_pct.toFixed(1)}%
                        </span>
                      ))}
                      {(eqBreadth.laggards ?? []).slice(0, 4).map((l) => (
                        <span key={l.symbol} className="rounded-[2px] bg-background/60 px-1.5 py-0.5 text-[var(--semantic-loss)]">
                          {l.symbol} {l.change_pct.toFixed(1)}%
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}

              {cnnFg?.latest && (
                <div className="flex items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-2">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    CNN Fear & Greed ({cnnFg.latest.period})
                  </span>
                  <Badge variant={cnnFg.latest.value <= 30 ? "loss" : cnnFg.latest.value >= 70 ? "profit" : "outline"}>
                    {cnnFg.latest.value.toFixed(0)} · {cnnFg.state ?? "NEUTRAL"}
                  </Badge>
                </div>
              )}
            </div>
          </FunnelPanel>
        </div>
        )}
      </div>
    </div>
  )
}
