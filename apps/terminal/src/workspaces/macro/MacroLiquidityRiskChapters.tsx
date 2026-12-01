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
}

export function MacroLiquidityFiscalChapter({
  isId,
  asOfUtc,
  liquiditySeries,
  liquidityHistory,
  bundles,
  deepBundles,
  somaRaw,
  fiscalRaw
}: LiquidityFiscalChapterProps) {
  const { openSeriesProvenance } = useTerminal()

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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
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
                    <Area type="monotone" dataKey="net_liquidity_b" name="Net Liquidity ($B)" stroke="#d4b26a" fill="rgba(212, 178, 106, 0.16)" strokeWidth={2} />
                    <Line type="monotone" dataKey="walcl_b" name="Fed WALCL ($B)" stroke="#60a5fa" strokeWidth={1.6} dot={false} />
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

        <div className="lg:col-span-5">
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
                    <Area type="monotone" dataKey="anfci" name="Chicago Fed ANFCI" stroke="#34d399" fill="rgba(52,211,153,0.14)" strokeWidth={1.8} />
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
                    <Line type="monotone" dataKey="p99" name="SOFR P99 (%)" stroke="#f87171" strokeWidth={1.6} dot={false} />
                    <Line type="monotone" dataKey="p75" name="SOFR P75 (%)" stroke="#d4b26a" strokeWidth={1.3} dot={false} />
                    <Line type="monotone" dataKey="p1" name="SOFR P1 (%)" stroke="#60a5fa" strokeWidth={1.3} dot={false} />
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
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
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
                      <Bar dataKey="parB" name="Total Par ($B)" fill="#d4b26a" radius={[3, 3, 0, 0]} />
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
                      <Line type="monotone" dataKey="wamYears" name="SOMA WAM (Years)" stroke="#60a5fa" strokeWidth={1.8} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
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
                      <Bar dataKey="percentile" name="50Y Bid-to-Cover Pctl (%)" radius={[3, 3, 0, 0]}>
                        {auctionTerms.map((a) => (
                          <Cell
                            key={a.term}
                            fill={(a.percentile ?? 50) < 25 ? "#f87171" : (a.percentile ?? 50) >= 75 ? "#34d399" : "#d4b26a"}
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
                      <Bar dataKey="rate" name="Avg Treasury Rate (%)" fill="#d4b26a" radius={[0, 3, 3, 0]} />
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
                  {fiscalParsed.interestExpenses.slice(0, 3).map((e) => (
                    <div key={e.category} className="rounded-[4px] border border-border bg-secondary p-2">
                      <div className="truncate text-[10px] text-[var(--ink-muted)]" title={e.category}>
                        {e.category}
                      </div>
                      <div className="font-mono-num mt-0.5 font-semibold text-foreground">
                        FYTD ${e.fytdB.toFixed(1)}B
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </FunnelPanel>
        </div>
      </div>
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
}

export function MacroCreditGeoChapter({
  isId,
  asOfUtc,
  volCurve,
  volRatio,
  dollarHistory,
  dollarLatest,
  bundles
}: CreditGeoChapterProps) {
  const { openSeriesProvenance } = useTerminal()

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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Stres Kredit Korporasi (HY OAS, IG OAS & NY Fed CMDI)" : "Corporate Credit Stress (HY OAS, IG OAS & NY Fed CMDI)"}
            stage="LOCAL"
            glossaryKey="cmdi_distress"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "HY OAS adalah premi risiko obligasi korporasi non-IG harian, sementara NY Fed CMDI (sejak 2005) mengukur dislokasi pasar obligasi primer+sekunder lintas siklus (bobot 35% Pilar F). Klik kartu di bawah untuk L1→L4."
                : "Pairs daily HY/IG OAS with the 20-year NY Fed Corporate Market Distress Index (CMDI, 35% weight in Pillar F). Click any card for L1→L4 provenance."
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
                    <Area type="monotone" dataKey="hy_oas" name="HY OAS (%)" stroke="#f87171" fill="rgba(248,113,113,0.14)" strokeWidth={2} connectNulls />
                    <Line type="monotone" dataKey="ig_oas" name="IG OAS (%)" stroke="#60a5fa" strokeWidth={1.8} dot={false} connectNulls />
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
                ? "Menunjukkan persentase warga AS yang mulai telat bayar Kartu Kredit, Cicilan Mobil, KPR, dan Pinjaman Pendidikan > 90 hari — indikator langsung kesehatan konsumen."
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
                    <Line type="monotone" dataKey="cc" name="Credit Card (%)" stroke="#f87171" strokeWidth={2} dot={false} connectNulls />
                    <Line type="monotone" dataKey="auto" name="Auto Loan (%)" stroke="#d4b26a" strokeWidth={1.8} dot={false} connectNulls />
                    <Line type="monotone" dataKey="mortgage" name="Mortgage (%)" stroke="#34d399" strokeWidth={1.6} dot={false} connectNulls />
                    <Line type="monotone" dataKey="student" name="Student (%)" stroke="#a78bfa" strokeWidth={1.4} dot={false} connectNulls />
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
                    <Line type="monotone" dataKey="value" name="Implied Vol" stroke="#f87171" strokeWidth={2.4} />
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
                      <Area type="monotone" dataKey="value" name="Broad USD (DTWEXBGS)" stroke="#d4b26a" fill="rgba(212,178,106,0.16)" strokeWidth={1.8} />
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
                      <Area type="monotone" dataKey="gprd" name="Geopolitical Risk (GPRD)" stroke="#f87171" fill="rgba(248,113,113,0.14)" strokeWidth={1.8} connectNulls />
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
    </div>
  )
}
