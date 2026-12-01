import { useMemo } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
  Cell
} from "recharts"
import { BookOpen } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  computeYoYSeries,
  mergeDateTimelines,
  mergeMonthlyTimelines,
  type BundleMap
} from "./macroHelpers"

interface PolicyRatesChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly nominalCurve: readonly {
    readonly seriesId: string
    readonly tenor: string
    readonly today: number
    readonly ago1m: number | null
    readonly ago1y: number | null
    readonly ts?: string | null
    readonly sourceLabel?: string
    readonly pillarTag?: string | null
    readonly derived?: boolean
  }[]
  readonly realAndSpreads: readonly {
    readonly seriesId: string
    readonly label: string
    readonly kind: string
    readonly value: number
    readonly ts?: string | null
    readonly sourceTag?: string
    readonly derived?: boolean
  }[]
  readonly fedwatchMeetings: readonly {
    readonly meeting: string
    readonly ease: number
    readonly hold: number
    readonly hike: number
    readonly impliedRate?: number | null
  }[]
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function MacroPolicyRatesChapter({
  isId,
  asOfUtc,
  nominalCurve,
  realAndSpreads,
  fedwatchMeetings,
  bundles,
  deepBundles
}: PolicyRatesChapterProps) {
  const { openSeriesProvenance } = useTerminal()

  const policyRates = useMemo(() => {
    const specs: readonly (readonly [string, string, string])[] = [
      ["FRED:DFF", "Fed Funds", "#d4b26a"],
      ["FRED:IORB", "IORB", "#60a5fa"],
      ["FRED:SOFR", "SOFR", "#38bdf8"],
      ["FRED:ECBDFR", "ECB Deposit", "#a78bfa"],
      ["EODHD:POLICY_BOE", "BoE Bank", "#34d399"]
    ]
    return specs
      .map(([sid, label, color]) => {
        const l = bundleLatest(bundles, sid)
        return l ? { seriesId: sid, label, value: Number(l.value.toFixed(2)), ts: l.ts, color } : null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [bundles])

  const dotPlot = useMemo(() => {
    const specs: readonly (readonly [string, string])[] = [
      ["CAL:FOMC_DOT_2026", "2026"],
      ["CAL:FOMC_DOT_2027", "2027"],
      ["CAL:FOMC_DOT_2028", "2028"],
      ["CAL:FOMC_DOT_2029", "2029"],
      ["CAL:FOMC_LONGER", "Long-Run"]
    ]
    return specs
      .map(([sid, year]) => {
        const l = bundleLatest(bundles, sid)
        return l ? { seriesId: sid, year, dot: Number(l.value.toFixed(2)) } : null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [bundles])

  const acmCurve = useMemo(() => {
    const specs: readonly (readonly [string, string])[] = [
      ["NYFED:ACMTP01", "1Y"],
      ["NYFED:ACMTP02", "2Y"],
      ["NYFED:ACMTP05", "5Y"],
      ["NYFED:ACMTP10", "10Y"]
    ]
    return specs
      .map(([sid, tenor]) => {
        const l = bundleLatest(bundles, sid)
        return l ? { seriesId: sid, tenor, premium: Number(l.value.toFixed(2)), ts: l.ts } : null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [bundles])

  const expData = (deepBundles?.expectations ?? null) as {
    readonly irp_10y_bp?: number | null
    readonly irp_model_10y_bp?: number | null
    readonly tips_liq_10y_bp?: number | null
    readonly expinf_1y?: number | null
    readonly expinf_10y?: number | null
    readonly model_ts?: string | null
  } | null

  const lwRstar = bundleLatest(bundles, "NYFED:LW_RSTAR")
  const hlwRstar = bundleLatest(bundles, "NYFED:HLW_RSTAR")
  const kimWright10y = bundleLatest(bundles, "FRED:THREEFYTP10")
  const realModel1y = bundleLatest(bundles, "CLEVE:REALRATE_1Y")
  const realModel10y = bundleLatest(bundles, "CLEVE:REALRATE_10Y")
  const irpModel10y = bundleLatest(bundles, "CLEVE:IRP_10Y_MODEL")
  const rrpModel10y = bundleLatest(bundles, "CLEVE:RRP_10Y_MODEL")
  const exp1y = expData?.expinf_1y ?? bundleLatest(bundles, "CLEVE:EXPINF_1Y")?.value ?? null
  const exp10y = expData?.expinf_10y ?? bundleLatest(bundles, "CLEVE:EXPINF_10Y")?.value ?? null
  const irpDisplayBp =
    expData?.irp_10y_bp ??
    expData?.irp_model_10y_bp ??
    (irpModel10y ? Number((irpModel10y.value * 100).toFixed(1)) : null)
  const rrpOrLiqBp =
    expData?.tips_liq_10y_bp ??
    (rrpModel10y ? Number((rrpModel10y.value * 100).toFixed(1)) : null)
  const irpModelTs = expData?.model_ts ?? irpModel10y?.ts ?? null

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "CME FedWatch · Probabilitas Rapat FOMC (%)" : "CME FedWatch · FOMC Rate Probabilities (%)"}
            stage="LOCAL"
            glossaryKey="fedwatch"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Pasar kontrak futures mematok peluang The Fed memangkas bunga (hijau), menahan (biru), atau menaikkan (merah) pada rapat-rapat FOMC mendatang."
                : "Implied probabilities of Fed cuts (green), holds (blue), or hikes (red) priced by Fed Funds Futures."
            }
          >
            {fedwatchMeetings.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...fedwatchMeetings]} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="meeting" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="ease" name="Ease / Cut (%)" stackId="fw" fill="#34d399" />
                    <Bar dataKey="hold" name="Hold (%)" stackId="fw" fill="#60a5fa" />
                    <Bar dataKey="hike" name="Hike (%)" stackId="fw" fill="#f87171" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu snapshot FedWatch terbaru." : "Awaiting FedWatch snapshot."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Suku Bunga Bank Sentral Global & Jalur FOMC Dot Plot" : "Global Central Bank Policy Rates & FOMC Dot Plot"}
            stage="LOCAL"
            glossaryKey="pillar_a"
            beginnerSummary={
              isId
                ? "Membandingkan suku bunga acuan AS (Fed Funds, SOFR) melawan ECB & BoE untuk melihat selisih yield penggerak FX, serta proyeksi Dot Plot resmi FOMC."
                : "Compares US policy rates against ECB and BoE alongside the official FOMC median Dot Plot path."
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="h-56 w-full">
                {policyRates.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={policyRates} layout="vertical" margin={{ left: 10, right: 14 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis type="number" unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis type="category" dataKey="label" width={68} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <Bar dataKey="value" name="Policy Rate (%)" radius={[0, 3, 3, 0]}>
                        {policyRates.map((r) => (
                          <Cell key={r.seriesId} fill={r.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="hairline-subtle flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
                    No policy rate series
                  </div>
                )}
              </div>

              <div className="h-56 w-full">
                {dotPlot.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dotPlot} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="year" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis domain={["auto", "auto"]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Line type="monotone" dataKey="dot" name="FOMC Median Dot (%)" stroke="#d4b26a" strokeWidth={2.2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="hairline-subtle flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Dot Plot menunggu rilis SEP FOMC." : "Awaiting FOMC SEP Dot Plot."}
                  </div>
                )}
              </div>
            </div>
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Kurva Yield Nominal Treasury AS Penuh (O/N s.d. 30Y · Hari Ini vs 1B vs 1T)" : "Full US Treasury Nominal Yield Curve (O/N to 30Y · Today vs 1M vs 1Y)"}
            stage="LOCAL"
            glossaryKey="yield_curve"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Menampilkan seluruh tenor yang tersedia di database (EFFR, 1.5M, 3M*, 2Y, 7Y, 10Y, 20Y, 30Y). Klik baris tenor mana saja di bawah grafik untuk audit seri mentah L1→L4."
                : "Displays every maturity stored in the database (EFFR, 1.5M, 3M*, 2Y, 7Y, 10Y, 20Y, 30Y). Click any tenor below to audit L1→L4 provenance."
            }
          >
            {nominalCurve.length > 0 ? (
              <div className="space-y-3">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={[...nominalCurve]} margin={{ left: 2, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} domain={["auto", "auto"]} unit="%" />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="today" name={isId ? "Hari Ini (%)" : "Today (%)"} stroke="#d4b26a" strokeWidth={2.4} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="ago1m" name={isId ? "1 Bulan Lalu (%)" : "1M Ago (%)"} stroke="#60a5fa" strokeWidth={1.6} strokeDasharray="5 3" connectNulls />
                      <Line type="monotone" dataKey="ago1y" name={isId ? "1 Tahun Lalu (%)" : "1Y Ago (%)"} stroke="#9898a2" strokeWidth={1.4} strokeDasharray="2 3" connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {nominalCurve.map((c) => {
                    const deltaBp = c.ago1m !== null ? Math.round((c.today - c.ago1m) * 100) : null
                    return (
                      <button
                        key={`${c.tenor}-${c.seriesId}`}
                        type="button"
                        onClick={() => openSeriesProvenance(c.seriesId)}
                        className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">{c.tenor}</span>
                          {c.pillarTag && (
                            <span className="font-mono-num rounded-[2px] bg-background/70 px-1 text-[9px] text-[var(--ink-secondary)]">
                              {c.pillarTag}
                            </span>
                          )}
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                          {c.today.toFixed(2)}%
                        </div>
                        <div className="font-mono-num flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                          <span>{c.ts ?? "—"}</span>
                          {deltaBp !== null && (
                            <span style={{ color: deltaBp > 0 ? "var(--semantic-loss)" : deltaBp < 0 ? "var(--semantic-profit)" : "var(--ink-muted)" }}>
                              {deltaBp >= 0 ? `+${deltaBp}` : deltaBp}bp
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Snapshot kurva yield belum tersedia." : "Yield curve snapshot unavailable."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Real Yield (TIPS), Breakeven Inflasi & Spread Kurva Penuh" : "Real Yields (TIPS), Breakevens & Full Curve Spreads"}
            stage="LOCAL"
            glossaryKey="pillar_b"
            beginnerSummary={
              isId
                ? "Menampilkan TIPS 5Y & 10Y, Breakeven 5Y/10Y/5Y5Y, serta spread 10Y−3M, 2s10s, 2s30s, dan 10s30s. Klik kartu di bawah grafik untuk melihat histori & sumber L1→L4."
                : "Exposes 5Y/10Y TIPS real yields, 5Y/10Y/5Y5Y breakevens, and 10Y−3M, 2s10s, 2s30s, 10s30s spreads. Click any tile for L1→L4 provenance."
            }
          >
            {realAndSpreads.length > 0 ? (
              <div className="space-y-3">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[...realAndSpreads]} margin={{ left: 2, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} interval={0} angle={-14} textAnchor="end" height={42} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} unit="%" />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="value" name="Rate / Spread (%)" radius={[3, 3, 0, 0]}>
                        {realAndSpreads.map((entry) => (
                          <Cell
                            key={`${entry.label}-${entry.seriesId}`}
                            fill={
                              entry.kind === "Spread"
                                ? entry.value >= 0
                                  ? "#34d399"
                                  : "#f87171"
                                : entry.kind === "TIPS"
                                  ? "#a78bfa"
                                  : "#d4b26a"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {realAndSpreads.map((entry) => (
                    <button
                      key={`${entry.label}-${entry.seriesId}`}
                      type="button"
                      onClick={() => openSeriesProvenance(entry.seriesId)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-medium text-[var(--ink-secondary)]">{entry.label}</span>
                        <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">{entry.kind}</span>
                      </div>
                      <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                        {entry.kind === "Spread" && entry.value > 0 ? `+${entry.value.toFixed(2)}%` : `${entry.value.toFixed(2)}%`}
                      </div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        {entry.sourceTag ?? entry.seriesId} · {entry.ts ?? "—"}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs text-[var(--ink-muted)]">
                No TIPS/Breakeven data
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "NY Fed ACM Term Premium (1Y–10Y) & Pembanding Kim-Wright" : "NY Fed ACM Term Premium Curve (1Y–10Y) & Kim-Wright"}
            stage="LOCAL"
            glossaryKey="acm_term_premium"
            beginnerSummary={
              isId
                ? "Term Premium adalah premi ekstra yang diminta investor untuk memegang obligasi jangka panjang (terkait defisit fiskal & ketidakpastian inflasi). Klik tenor di bawah untuk audit L1→L4."
                : "Extra compensation investors demand to hold longer-dated Treasuries; click any maturity below for L1→L4 provenance."
            }
          >
            {acmCurve.length > 0 ? (
              <div className="space-y-3">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={acmCurve} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                      <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="premium" name="ACM Term Premium (%)" radius={[3, 3, 0, 0]}>
                        {acmCurve.map((entry) => (
                          <Cell key={entry.seriesId} fill={entry.premium >= 0 ? "#d4b26a" : "#60a5fa"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {acmCurve.map((a) => (
                    <button
                      key={a.seriesId}
                      type="button"
                      onClick={() => openSeriesProvenance(a.seriesId)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">ACM {a.tenor}</div>
                      <div className="font-mono-num text-sm font-semibold">{a.premium >= 0 ? `+${a.premium.toFixed(2)}%` : `${a.premium.toFixed(2)}%`}</div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{a.ts}</div>
                    </button>
                  ))}
                  {kimWright10y && (
                    <button
                      type="button"
                      onClick={() => openSeriesProvenance("FRED:THREEFYTP10")}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">KW 10Y</div>
                      <div className="font-mono-num text-sm font-semibold">{kimWright10y.value >= 0 ? `+${kimWright10y.value.toFixed(2)}%` : `${kimWright10y.value.toFixed(2)}%`}</div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{kimWright10y.ts}</div>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="hairline-subtle flex h-52 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu data NY Fed ACM Term Premium." : "Awaiting NY Fed ACM Term Premium."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "R-Star (Suku Bunga Netral) & Model Real Rate / IRP Cleveland Fed" : "Neutral Rate (R-Star) & Cleveland Fed Real Rate / IRP Model"}
            stage="LOCAL"
            glossaryKey="r_star"
            beginnerSummary={
              isId
                ? "Jika suku bunga riil berada jauh di atas R-Star (bunga netral), kebijakan The Fed bersifat restriktif. Semua kartu dapat diklik untuk audit seri mentah L1→L4."
                : "Compares policy stance against natural neutral R-Star and decomposes market breakevens into expected inflation, model real rates, and IRP."
            }
          >
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
              <button
                type="button"
                onClick={() => openSeriesProvenance("NYFED:LW_RSTAR")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">NYFED LW R-STAR</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--accent-phi)]">
                  {lwRstar ? `${lwRstar.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{lwRstar?.ts ?? "—"}</div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("NYFED:HLW_RSTAR")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">NYFED HLW R-STAR</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {hlwRstar ? `${hlwRstar.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{hlwRstar?.ts ?? "—"} · Pilar A</div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:EXPINF_10Y")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">CLEVE EXPINF 1Y/10Y</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {exp1y !== null ? `${exp1y.toFixed(2)}%` : "—"} / {exp10y !== null ? `${exp10y.toFixed(2)}%` : "—"}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Ekspektasi inflasi model" : "Model expected inflation"}
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:IRP_10Y_MODEL")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {expData?.tips_liq_10y_bp !== null && expData?.tips_liq_10y_bp !== undefined
                    ? "IRP 10Y / TIPS LIQ"
                    : "IRP 10Y / REAL RP"}
                </div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {irpDisplayBp !== null ? `${irpDisplayBp > 0 ? "+" : ""}${irpDisplayBp} bp` : "—"} /{" "}
                  {rrpOrLiqBp !== null ? `${rrpOrLiqBp > 0 ? "+" : ""}${rrpOrLiqBp} bp` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {irpModelTs ?? "—"} · Cleveland Fed
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:REALRATE_1Y")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">MODEL REAL 1Y</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {realModel1y ? `${realModel1y.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{realModel1y?.ts ?? "—"}</div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:REALRATE_10Y")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">MODEL REAL 10Y</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {realModel10y ? `${realModel10y.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{realModel10y?.ts ?? "—"}</div>
              </button>
            </div>
          </FunnelPanel>
        </div>
      </div>
    </div>
  )
}

interface InflationGrowthChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function MacroInflationGrowthChapter({
  isId,
  asOfUtc,
  bundles,
  deepBundles
}: InflationGrowthChapterProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()

  const inflationTimeline = useMemo(() => {
    const cpiYoy = computeYoYSeries(bundlePoints(bundles, "FRED:CPIAUCSL"))
    const coreCpiYoy = computeYoYSeries(bundlePoints(bundles, "FRED:CPILFESL"))
    const corePceYoy = computeYoYSeries(bundlePoints(bundles, "FRED:PCEPILFE"))
    const trim12 = bundlePoints(bundles, "FRED:DALLAS_TRIM_12M")
    const mct = bundlePoints(bundles, "NYFED:MCT")
    return mergeMonthlyTimelines(
      [
        { key: "cpi_yoy", points: cpiYoy },
        { key: "core_cpi", points: coreCpiYoy },
        { key: "core_pce", points: corePceYoy },
        { key: "dallas_trim", points: trim12 },
        { key: "nyfed_mct", points: mct }
      ],
      48
    )
  }, [bundles])

  const gscpiTimeline = useMemo(() => {
    return bundlePoints(bundles, "NYFED:GSCPI")
      .slice(-48)
      .map(([ts, v]) => ({ ts: ts.slice(0, 7), gscpi: Number(v.toFixed(2)) }))
  }, [bundles])

  const energyCards = [
    { sid: "FRED:DCOILWTICO", label: "WTI Crude ($/bbl)" },
    { sid: "FRED:DCOILBRENTEU", label: "Brent Crude ($/bbl)" },
    { sid: "FRED:DHHNGSP", label: "Henry Hub NatGas" },
    { sid: "FRED:GASREGW", label: "US Retail Gasoline" },
    { sid: "FRED:MICH", label: "UMich Infl Exp (%)" },
    { sid: "FRED:CORESTICKM159SFRBATL", label: "Atlanta Sticky CPI (%)" }
  ]

  const recSnap = (deepBundles?.recession ?? null) as {
    readonly model_pct?: number | null
    readonly anxious_pct?: number | null
    readonly sahm?: number | null
  } | null
  const recProbEntry = bundleLatest(bundles, "CLEVE:RECPROB")
  const anxiousEntry = bundleLatest(bundles, "PHILLY:ANXIOUS")
  const sahmEntry = bundleLatest(bundles, "FRED:SAHMREALTIME")
  const modelPct = recSnap?.model_pct ?? recProbEntry?.value ?? null
  const anxiousPct = recSnap?.anxious_pct ?? anxiousEntry?.value ?? null
  const sahmVal = recSnap?.sahm ?? sahmEntry?.value ?? null

  const claimsTimeline = useMemo(() => {
    const icsa = bundlePoints(bundles, "FRED:ICSA").map(([ts, v]) => [ts, Number((v / 1000).toFixed(1))] as const)
    const ccsa = bundlePoints(bundles, "FRED:CCSA").map(([ts, v]) => [ts, Number((v / 1000).toFixed(1))] as const)
    return mergeDateTimelines(
      [
        { key: "icsa_k", points: icsa },
        { key: "ccsa_k", points: ccsa }
      ],
      80
    )
  }, [bundles])

  const laborTimeline = useMemo(() => {
    return mergeMonthlyTimelines(
      [
        { key: "unrate", points: bundlePoints(bundles, "FRED:UNRATE") },
        { key: "u6", points: bundlePoints(bundles, "FRED:U6RATE") }
      ],
      48
    )
  }, [bundles])

  const activityCards = [
    { sid: "FRED:CFNAIMA3", label: "Chicago Fed CFNAI (85)", unit: "" },
    { sid: "FRED:GDPNOW", label: "Atlanta GDPNow (%)", unit: "%" },
    { sid: "FRED:INDPRO", label: "Industrial Prod Idx", unit: "" },
    { sid: "FRED:HOUST", label: "Housing Starts (K)", unit: "K" },
    { sid: "FRED:MORTGAGE30US", label: "30Y Mortgage (%)", unit: "%" },
    { sid: "NYFED:ESMS_HEADLINE", label: "Empire State Mfg", unit: "" }
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? "Inflasi AS Multi-Indikator vs Target 2% The Fed (YoY %)" : "US Inflation Suite vs 2% Fed Target (YoY %)"}
            stage="LOCAL"
            glossaryKey="pillar_c"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "The Fed menargetkan inflasi di garis putus-putus 2.0%. Bandingkan CPI utama, Core PCE (favorit The Fed), Dallas Trimmed, dan NY Fed MCT untuk membedakan lonjakan sementara vs inflasi membandel."
                : "Compares Headline CPI, Core CPI, Core PCE (Fed's preferred gauge), Dallas Trimmed, and NY Fed MCT against the 2.0% target."
            }
          >
            {inflationTimeline.length > 1 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={inflationTimeline} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={2} stroke="var(--semantic-profit)" strokeDasharray="4 3" />
                    <Line type="monotone" dataKey="cpi_yoy" name="CPI YoY (%)" stroke="#f87171" strokeWidth={2} dot={false} connectNulls />
                    <Line type="monotone" dataKey="core_cpi" name="Core CPI (%)" stroke="#d4b26a" strokeWidth={1.8} dot={false} connectNulls />
                    <Line type="monotone" dataKey="core_pce" name="Core PCE (%)" stroke="#60a5fa" strokeWidth={2} dot={false} connectNulls />
                    <Line type="monotone" dataKey="dallas_trim" name="Dallas Trim 12M" stroke="#a78bfa" strokeWidth={1.5} dot={false} connectNulls />
                    <Line type="monotone" dataKey="nyfed_mct" name="NY Fed MCT" stroke="#34d399" strokeWidth={1.5} dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Memuat seri histori inflasi dari PostgreSQL..." : "Loading inflation series history..."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Tekanan Rantai Pasok (GSCPI) & Energi/Ekspektasi" : "Supply Chain Pressure (GSCPI) & Energy/Expectations"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "GSCPI di atas +1 menandakan kemacetan logistik global (memicu inflasi barang); di bawah 0 berarti rantai pasok lancar. Klik kartu di bawah untuk audit seri aslinya."
                : "NY Fed GSCPI tracks global supply-chain bottlenecks alongside energy prices and consumer inflation expectations."
            }
          >
            {gscpiTimeline.length > 1 && (
              <div className="mb-3 h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={gscpiTimeline} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Area type="monotone" dataKey="gscpi" name="NY Fed GSCPI (σ)" stroke="#d4b26a" fill="rgba(212,178,106,0.16)" strokeWidth={1.8} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {energyCards.map((c) => {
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
                      {l ? l.value.toFixed(2) : "—"}
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{l?.ts ?? "—"}</div>
                  </button>
                )
              })}
            </div>
          </FunnelPanel>
        </div>
      </div>

      <FunnelPanel
        title={isId ? "Triangulasi Resesi AS (3 Indikator Independen: Model · Survei · Tenaga Kerja)" : "US Recession Triangulation (Model · Survey · Labor Rule)"}
        stage="MAIN"
        glossaryKey="pillar_d"
        beginnerSummary={
          isId
            ? "Satu indikator bisa salah, tetapi jika 2 dari 3 indikator independen ini (Model Kurva Yield, Survei Ekonom Philly Fed, dan Aturan Sahm ≥ 0.50) menyala merah bersamaan, risiko resesi tinggi."
            : "Triangulates three independent recession gauges: yield-curve model, professional forecasters' survey, and the Sahm labor rule."
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={() => openSeriesProvenance("CLEVE:RECPROB")}
            className="cursor-pointer rounded-[6px] border border-border bg-secondary p-3.5 text-left hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">1 · Yield-Curve Model</span>
              <Badge variant={modelPct !== null && modelPct >= 30 ? "loss" : "profit"}>
                {modelPct !== null && modelPct >= 30 ? "ELEVATED" : "CALM"}
              </Badge>
            </div>
            <div className="font-mono-num mt-2 text-2xl font-semibold">
              {modelPct !== null ? `${modelPct.toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              Cleveland Fed 12M Recession Prob (Alert ≥ 30%)
            </div>
            <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
              CLEVE:RECPROB · {recProbEntry?.ts ?? "—"}
            </div>
          </button>

          <button
            type="button"
            onClick={() => openSeriesProvenance("PHILLY:ANXIOUS")}
            className="cursor-pointer rounded-[6px] border border-border bg-secondary p-3.5 text-left hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">2 · Forecaster Survey</span>
              <Badge variant={anxiousPct !== null && anxiousPct >= 30 ? "loss" : "profit"}>
                {anxiousPct !== null && anxiousPct >= 30 ? "ELEVATED" : "CALM"}
              </Badge>
            </div>
            <div className="font-mono-num mt-2 text-2xl font-semibold">
              {anxiousPct !== null ? `${anxiousPct.toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              Philly Fed Anxious Index Next-Q GDP Contraction
            </div>
            <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
              PHILLY:ANXIOUS · {anxiousEntry?.ts ?? "—"}
            </div>
          </button>

          <div className="rounded-[6px] border border-border bg-secondary p-3.5 text-left transition-colors hover:border-[var(--accent-phi)]">
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">3 · Sahm Labor Rule</span>
              <div className="flex items-center gap-1">
                <Badge variant={sahmVal !== null && sahmVal >= 0.5 ? "loss" : "profit"}>
                  {sahmVal !== null && sahmVal >= 0.5 ? "TRIGGERED" : "SAFE"}
                </Badge>
                <button
                  type="button"
                  onClick={() => openGlossary("sahm_rule")}
                  className="cursor-pointer rounded-[3px] p-0.5 text-[var(--ink-muted)] hover:text-[var(--accent-phi)]"
                  aria-label="Glossary Sahm Rule"
                >
                  <BookOpen size={13} />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:SAHMREALTIME")}
              className="mt-2 block w-full cursor-pointer text-left"
            >
              <div className="font-mono-num text-2xl font-semibold">
                {sahmVal !== null ? `${sahmVal.toFixed(2)} pp` : "—"}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                Canonical Recession Onset Trigger ≥ 0.50 pp
              </div>
              <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
                FRED:SAHMREALTIME · {sahmEntry?.ts ?? "—"}
              </div>
            </button>
          </div>
        </div>
      </FunnelPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Klaim Pengangguran Mingguan AS (ICSA & CCSA · Ribu)" : "US Weekly Jobless Claims (ICSA & CCSA · Thousands)"}
            stage="LOCAL"
            glossaryKey="pillar_d"
            beginnerSummary={
              isId
                ? "ICSA adalah PHK baru mingguan (paling cepat mendeteksi pelemahan ekonomi). Jika garis ini melonjak tajam, pertumbuhan ekonomi sedang melambat."
                : "Initial (ICSA) and Continued (CCSA) claims are the highest-frequency labor market early warning gauges."
            }
          >
            {claimsTimeline.length > 1 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={claimsTimeline} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis yAxisId="left" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line yAxisId="left" type="monotone" dataKey="icsa_k" name="Initial Claims (K)" stroke="#d4b26a" strokeWidth={2} dot={false} connectNulls />
                    <Line yAxisId="right" type="monotone" dataKey="ccsa_k" name="Continued Claims (K)" stroke="#60a5fa" strokeWidth={1.6} dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                No claims history available
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Pengangguran (U3 vs U6) & Denyut Aktivitas/Perumahan" : "Unemployment Slack (U3 vs U6) & Activity/Housing Pulse"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "U3 adalah tingkat pengangguran resmi; U6 mencakup pekerja paruh waktu terpaksa. Panel bawah memantau GDPNow, sektor manufaktur, dan perumahan (sangat sensitif bunga)."
                : "Tracks U3 vs U6 labor slack alongside real-time GDPNow, industrial output, housing, and Empire State Manufacturing."
            }
          >
            {laborTimeline.length > 1 && (
              <div className="mb-3 h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={laborTimeline} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="unrate" name="U3 Unemp (%)" stroke="#34d399" strokeWidth={1.8} dot={false} connectNulls />
                    <Line type="monotone" dataKey="u6" name="U6 Broad (%)" stroke="#f87171" strokeWidth={1.6} dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {activityCards.map((c) => {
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
                      {l ? `${l.value.toFixed(2)}${c.unit}` : "—"}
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
