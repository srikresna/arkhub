import { useMemo, useState } from "react"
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
import { useChartPalette } from "@/lib/chartPalette"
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
  readonly fedwatchHistory?: Readonly<
    Record<
      string,
      readonly {
        readonly date: string
        readonly ease: number
        readonly hold: number
        readonly hike: number
        readonly impliedRate: number | null
      }[]
    >
  >
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly focus?: "rates" | "curve" | "all"
}

export function MacroPolicyRatesChapter({
  isId,
  asOfUtc,
  nominalCurve,
  realAndSpreads,
  fedwatchMeetings,
  fedwatchHistory = {},
  bundles,
  deepBundles,
  focus = "all"
}: PolicyRatesChapterProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)
  const historyMeetings = useMemo(
    () => Object.keys(fedwatchHistory).filter((k) => (fedwatchHistory[k]?.length ?? 0) >= 2).sort(),
    [fedwatchHistory]
  )
  const [selectedFwMeeting, setSelectedFwMeeting] = useState<string>("")
  const activeFwMeeting =
    historyMeetings.includes(selectedFwMeeting) ? selectedFwMeeting : (historyMeetings[0] ?? "")
  const activeFwSeries = useMemo(
    () => (activeFwMeeting ? [...(fedwatchHistory[activeFwMeeting] ?? [])] : []),
    [fedwatchHistory, activeFwMeeting]
  )

  const policyRates = useMemo(() => {
    const boeSid = bundleLatest(bundles, "GLOBAL:POLICY_BOE") ? "GLOBAL:POLICY_BOE" : "EODHD:POLICY_BOE"
    const specs: readonly (readonly [string, string, string])[] = [
      ["FRED:DFF", "Fed Funds", palette.gold],
      ["FRED:IORB", "IORB", palette.blue],
      ["FRED:SOFR", "SOFR", palette.cyan],
      ["FRED:ECBDFR", "ECB Deposit", palette.violet],
      [boeSid, "BoE Bank", palette.emerald],
      ["GLOBAL:POLICY_BOJ", "BoJ Policy", palette.amber]
    ]
    return specs
      .map(([sid, label, color]) => {
        const l = bundleLatest(bundles, sid)
        return l ? { seriesId: sid, label, value: Number(l.value.toFixed(2)), ts: l.ts, color } : null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [bundles, palette])

  const globalYieldDiffs = useMemo(() => {
    const raw = (deepBundles?.global_yield_diffs as {
      readonly spreads_2y?: readonly {
        readonly id: string
        readonly label: string
        readonly fx_pair: string
        readonly series_id: string
        readonly ts: string
        readonly us_2y: number
        readonly foreign_2y: number
        readonly spread_bp: number
        readonly chg_20d_bp: number
      }[]
    } | null)?.spreads_2y
    return Array.isArray(raw) ? raw : []
  }, [deepBundles])

  const fedComms = useMemo(() => {
    const raw = deepBundles?.fed_communications
    return Array.isArray(raw)
      ? (raw as readonly {
          readonly kind: string
          readonly label: string
          readonly ts: string
          readonly tone_score: number | null
          readonly stance: string
          readonly summary?: string | null
          readonly bias_note?: string | null
        }[])
      : []
  }, [deepBundles])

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
      {focus !== "curve" && (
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
                  <BarChart data={[...fedwatchMeetings]} margin={{ left: 2, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="meeting" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="ease" name="Ease / Cut (%)" stackId="fw" fill={palette.emerald} isAnimationActive={false} />
                    <Bar dataKey="hold" name="Hold (%)" stackId="fw" fill={palette.blue} isAnimationActive={false} />
                    <Bar dataKey="hike" name="Hike (%)" stackId="fw" fill={palette.rose} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu snapshot FedWatch terbaru." : "Awaiting FedWatch snapshot."}
              </div>
            )}
            {activeFwSeries.length >= 2 && (
              <div className="mt-4 border-t border-border/70 pt-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {isId
                      ? `Histori Probabilitas FedWatch (${activeFwSeries.length} hari)`
                      : `FedWatch Probability History (${activeFwSeries.length}D)`}
                  </span>
                  <select
                    value={activeFwMeeting}
                    onChange={(e) => setSelectedFwMeeting(e.target.value)}
                    className="font-mono-num rounded-[4px] border border-border bg-secondary px-2 py-0.5 text-[11px] text-foreground"
                  >
                    {historyMeetings.map((md) => (
                      <option key={md} value={md}>
                        FOMC {md}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={activeFwSeries} margin={{ left: 2, right: 10 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="ease" name="Ease / Cut (%)" stroke={palette.emerald} strokeWidth={2} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="hold" name="Hold (%)" stroke={palette.blue} strokeWidth={2} dot={false} isAnimationActive={false} />
                      <Line type="monotone" dataKey="hike" name="Hike (%)" stroke={palette.rose} strokeWidth={1.6} dot={false} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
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
                      <Bar dataKey="value" name="Policy Rate (%)" radius={[0, 3, 3, 0]} isAnimationActive={false}>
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
                      <Line type="monotone" dataKey="dot" name="FOMC Median Dot (%)" stroke={palette.gold} strokeWidth={2.2} dot={{ r: 4 }} isAnimationActive={false} />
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
      )}

      {focus !== "rates" && (
      <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Kurva Yield Nominal Treasury AS Penuh (O/N s.d. 30Y · Hari Ini vs 1B vs 1T)" : "Full US Treasury Nominal Yield Curve (O/N to 30Y · Today vs 1M vs 1Y)"}
            stage="LOCAL"
            glossaryKey="yield_curve"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Menampilkan seluruh tenor yang tersedia (EFFR, 1.5M, 3M*, 2Y, 7Y, 10Y, 20Y, 30Y). Klik baris tenor mana saja di bawah grafik untuk audit sumber data."
                : "Displays every available maturity (EFFR, 1.5M, 3M*, 2Y, 7Y, 10Y, 20Y, 30Y). Click any tenor below to audit source provenance."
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
                      <Line type="monotone" dataKey="today" name={isId ? "Hari Ini (%)" : "Today (%)"} stroke={palette.gold} strokeWidth={2.4} dot={{ r: 3 }} isAnimationActive={false} />
                      <Line type="monotone" dataKey="ago1m" name={isId ? "1 Bulan Lalu (%)" : "1M Ago (%)"} stroke={palette.blue} strokeWidth={1.6} strokeDasharray="5 3" connectNulls isAnimationActive={false} />
                      <Line type="monotone" dataKey="ago1y" name={isId ? "1 Tahun Lalu (%)" : "1Y Ago (%)"} stroke={palette.slate} strokeWidth={1.4} strokeDasharray="2 3" connectNulls isAnimationActive={false} />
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
                ? "Menampilkan TIPS 5Y & 10Y, Breakeven 5Y/10Y/5Y5Y, serta spread 10Y−3M, 2s10s, 2s30s, dan 10s30s. Klik kartu di bawah grafik untuk melihat histori dan sumber data."
                : "Exposes 5Y/10Y TIPS real yields, 5Y/10Y/5Y5Y breakevens, and 10Y−3M, 2s10s, 2s30s, 10s30s spreads. Click any tile for source provenance."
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
                      <Bar dataKey="value" name="Rate / Spread (%)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {realAndSpreads.map((entry) => (
                          <Cell
                            key={`${entry.label}-${entry.seriesId}`}
                            fill={
                              entry.kind === "Spread"
                                ? entry.value >= 0
                                  ? palette.emerald
                                  : palette.rose
                                : entry.kind === "TIPS"
                                  ? palette.violet
                                  : palette.gold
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
                ? "Term Premium adalah premi ekstra yang diminta investor untuk memegang obligasi jangka panjang (terkait defisit fiskal dan ketidakpastian inflasi). Klik tenor di bawah untuk audit sumber data."
                : "Extra compensation investors demand to hold longer-dated Treasuries; click any maturity below for source provenance."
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
                      <Bar dataKey="premium" name="ACM Term Premium (%)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {acmCurve.map((entry) => (
                          <Cell key={entry.seriesId} fill={entry.premium >= 0 ? palette.gold : palette.blue} />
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
                ? "Jika suku bunga riil berada jauh di atas R-Star (bunga netral), kebijakan The Fed bersifat restriktif. Semua kartu dapat diklik untuk audit sumber data."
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
      </>
      )}

      {focus !== "curve" && (globalYieldDiffs.length > 0 || fedComms.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <FunnelPanel
              title={isId ? "Selisih Yield Obligasi 2Y Global (US–DE · US–JP · US–UK · Penggerak FX)" : "Global 2Y Sovereign Yield Differentials (US–DE · US–JP · US–UK)"}
              stage="LOCAL"
              glossaryKey="global_2y_spreads"
              beginnerSummary={
                isId
                  ? "Selisih imbal hasil obligasi pemerintah 2Y AS vs Jerman (Bund), Jepang (JGB), dan Inggris (Gilt) adalah penggerak fundamental utama tren EURUSD, USDJPY, dan GBPUSD."
                  : "Two-year sovereign yield spreads (US vs Bund, JGB, Gilt) are the primary institutional driver of G10 FX trends."
              }
            >
              {globalYieldDiffs.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {globalYieldDiffs.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => openSeriesProvenance(s.series_id)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-[10px] text-[var(--accent-phi)]">{s.fx_pair}</span>
                        <span className="font-mono-num text-[10px]" style={{ color: s.chg_20d_bp > 0 ? "var(--semantic-profit)" : s.chg_20d_bp < 0 ? "var(--semantic-loss)" : "var(--ink-muted)" }}>
                          {s.chg_20d_bp >= 0 ? `+${s.chg_20d_bp}` : s.chg_20d_bp}bp/20d
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-[var(--ink-secondary)]">{s.label}</div>
                      <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                        {s.spread_bp >= 0 ? `+${s.spread_bp}` : s.spread_bp} bp
                      </div>
                      <div className="font-mono-num mt-1 text-[9px] text-[var(--ink-muted)]">
                        US {s.us_2y.toFixed(2)}% vs {s.foreign_2y.toFixed(2)}% · {s.ts}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Menunggu sinkronisasi seri yield 2Y global." : "Awaiting global 2Y sovereign yield series."}
                </div>
              )}
            </FunnelPanel>
          </div>

          <div className="lg:col-span-6">
            <FunnelPanel
              title={isId ? "Nada Komunikasi & Survei Kualitatif The Fed (Beige Book · SLOOS · Minutes · FSR)" : "Fed Qualitative Communications & Survey Tone"}
              stage="LOCAL"
              glossaryKey="fed_communications"
              beginnerSummary={
                isId
                  ? "Skor sentimen kuantitatif (−100 dovish s.d. +100 hawkish) dari Beige Book, SLOOS, SCOOS, Financial Stability Report, dan Risalah FOMC."
                  : "Quantitative hawkish/dovish tone scores extracted from official Federal Reserve Beige Book, SLOOS, SCOOS, FSR, and FOMC Minutes."
              }
            >
              {fedComms.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {fedComms.map((fc) => (
                    <div key={fc.kind} className="rounded-[4px] border border-border bg-secondary p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-mono-num text-[10px] font-semibold text-foreground">{fc.label}</span>
                        <Badge variant={fc.stance === "HAWKISH_TIGHT" ? "loss" : fc.stance === "DOVISH_SOFT" ? "profit" : "outline"}>
                          {fc.tone_score !== null ? (fc.tone_score > 0 ? `+${fc.tone_score}` : fc.tone_score) : fc.stance}
                        </Badge>
                      </div>
                      <div className="font-mono-num mt-1 text-[9px] text-[var(--ink-muted)]">{fc.ts}{fc.bias_note ? ` · ${fc.bias_note}` : ""}</div>
                      {fc.summary && (
                        <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-[var(--ink-secondary)]">
                          {fc.summary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Menunggu skor NLP fedsurvey terbaru." : "Awaiting Fed survey NLP tone rows."}
                </div>
              )}
            </FunnelPanel>
          </div>
        </div>
      )}
    </div>
  )
}

interface InflationGrowthChapterProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly focus?: "inflation" | "growth" | "all"
}

export function MacroInflationGrowthChapter({
  isId,
  asOfUtc,
  bundles,
  deepBundles,
  focus = "all"
}: InflationGrowthChapterProps) {
  const { openSeriesProvenance, openGlossary, theme } = useTerminal()
  const palette = useChartPalette(theme)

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
    { sid: "NYFED:ESMS_HEADLINE", label: "Empire State Mfg", unit: "" },
    { sid: "FRED:GACDFSA066MSFRBPHI", label: "Philly Fed Mfg", unit: "" },
    { sid: "FRED:UMCSENT", label: "UMich Sentiment", unit: "" },
    { sid: "FRED:DEXCHUS", label: "USD/CNY China FX", unit: "" }
  ]

  const stickyFlexTimeline = useMemo(() => {
    return mergeMonthlyTimelines(
      [
        { key: "sticky", points: bundlePoints(bundles, "FRED:STICKCPIM158SFRBATL") },
        { key: "flex", points: bundlePoints(bundles, "FRED:FLEXCPIM158SFRBATL") },
        { key: "median", points: bundlePoints(bundles, "FRED:MEDCPIM158SFRBCLE") }
      ],
      48
    )
  }, [bundles])

  const pipelineCards = [
    { sid: "FRED:MEDCPIM158SFRBCLE", label: "Cleveland Median CPI", unit: "%" },
    { sid: "FRED:STICKCPIM158SFRBATL", label: "Atlanta Sticky CPI", unit: "%" },
    { sid: "FRED:FLEXCPIM158SFRBATL", label: "Atlanta Flexible CPI", unit: "%" },
    { sid: "FRED:PPIFIS", label: "PPI Final Demand", unit: "" },
    { sid: "FRED:WPSFD49507", label: "PPI Core Goods/Svc", unit: "" },
    { sid: "FRED:PPCDFSA066MSFRBPHI", label: "Philly Prices Paid", unit: "" },
    { sid: "FRED:PMAIZMTUSDM", label: "Global Corn ($/mt)", unit: "" },
    { sid: "FRED:PWHEAMTUSDM", label: "Global Wheat ($/mt)", unit: "" }
  ]

  const wageGrowthCards = [
    { sid: "FRED:FRBATLWGT3MMAWMHWGO", label: "Atlanta Wage Tracker", unit: "%" },
    { sid: "FRED:CES0500000003", label: "Avg Hourly Earnings ($)", unit: "" },
    { sid: "FRED:JTSJOL", label: "JOLTS Openings (K)", unit: "" },
    { sid: "FRED:DGORDER", label: "Durable Goods ($M)", unit: "" },
    { sid: "FRED:ADXTNO", label: "Core Durable Ex-Trans ($M)", unit: "" },
    { sid: "FRED:BOPGSTB", label: "US Trade Balance ($M)", unit: "" }
  ]

  const esiBundle = (deepBundles?.economic_surprise ?? null) as {
    readonly latest?: { readonly ts: string; readonly value: number; readonly state: string } | null
    readonly history?: readonly { readonly ts: string; readonly value: number }[]
    readonly sigma_snapshot?: { readonly as_of: string; readonly n_indicators: number; readonly high_conf_count: number } | null
    readonly recent_surprises?: readonly {
      readonly ts: string
      readonly name: string
      readonly actual?: number | null
      readonly consensus?: number | null
      readonly surprise_z: number
    }[]
  } | null

  const cuAuBundle = (deepBundles?.copper_gold_ratio ?? null) as {
    readonly latest?: { readonly ts: string; readonly ratio: number; readonly chg_20d_pct: number; readonly state: string } | null
    readonly history?: readonly { readonly ts: string; readonly ratio: number; readonly dgs10?: number | null }[]
  } | null

  const ebpRecProb = (deepBundles?.bank_credit as {
    readonly ebp_recprob_pct?: { readonly ts: string; readonly value: number } | null
  } | null)?.ebp_recprob_pct ?? bundleLatest(bundles, "FEDBOARD:EBP_RECPROB")

  return (
    <div className="space-y-4">
      {focus !== "growth" && (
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
                    <Line type="monotone" dataKey="cpi_yoy" name="CPI YoY (%)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="core_cpi" name="Core CPI (%)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="core_pce" name="Core PCE (%)" stroke={palette.blue} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="dallas_trim" name="Dallas Trim 12M" stroke={palette.violet} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="nyfed_mct" name="NY Fed MCT" stroke={palette.emerald} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Memuat histori seri inflasi..." : "Loading inflation series history..."}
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
                    <Area type="monotone" dataKey="gscpi" name="NY Fed GSCPI (σ)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} isAnimationActive={false} />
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
      )}

      {focus !== "inflation" && (
      <>
      <FunnelPanel
        title={isId ? "Triangulasi Resesi AS (4 Indikator Independen: Kurva · Survei · Tenaga Kerja · Kredit EBP)" : "US Recession Triangulation (Curve · Survey · Labor · Credit EBP)"}
        stage="MAIN"
        glossaryKey="pillar_d"
        beginnerSummary={
          isId
            ? "Satu indikator bisa salah, tetapi jika beberapa indikator independen ini (Model Kurva Yield, Survei Ekonom Philly Fed, Aturan Sahm ≥ 0.50, dan Fed Excess Bond Premium) menyala merah bersamaan, risiko resesi tinggi."
            : "Triangulates four independent recession gauges: yield-curve model, professional forecasters' survey, the Sahm labor rule, and the Federal Reserve EBP credit recession model."
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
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

          <button
            type="button"
            onClick={() => openSeriesProvenance("FEDBOARD:EBP_RECPROB")}
            className="cursor-pointer rounded-[6px] border border-border bg-secondary p-3.5 text-left hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">4 · Fed EBP Credit</span>
              <Badge variant={ebpRecProb && ebpRecProb.value >= 30 ? "loss" : "profit"}>
                {ebpRecProb && ebpRecProb.value >= 30 ? "ELEVATED" : "CALM"}
              </Badge>
            </div>
            <div className="font-mono-num mt-2 text-2xl font-semibold">
              {ebpRecProb ? `${ebpRecProb.value.toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              Gilchrist–Zakrajšek EBP 12M Recession Prob
            </div>
            <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
              FEDBOARD:EBP_RECPROB · {ebpRecProb?.ts ?? "—"}
            </div>
          </button>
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
                    <Line yAxisId="left" type="monotone" dataKey="icsa_k" name="Initial Claims (K)" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line yAxisId="right" type="monotone" dataKey="ccsa_k" name="Continued Claims (K)" stroke={palette.blue} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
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
                    <Line type="monotone" dataKey="unrate" name="U3 Unemp (%)" stroke={palette.emerald} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="u6" name="U6 Broad (%)" stroke={palette.rose} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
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
      </>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {focus !== "growth" && (
        <div className={focus === "inflation" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Pipeline Inflasi & Dekomposisi Sticky vs Flexible CPI" : "Inflation Pipeline & Sticky vs Flexible CPI"}
            stage="LOCAL"
            glossaryKey="inflation_pipeline"
            beginnerSummary={
              isId
                ? "Sticky CPI & Cleveland Median CPI menangkap inflasi jasa membandel (persisten), sedangkan Flexible CPI, PPI, dan harga gandum/jagung memantau tekanan hulu."
                : "Separates persistent Sticky/Median inflation from volatile Flexible CPI, producer prices (PPI), and global agricultural pipeline costs."
            }
          >
            {stickyFlexTimeline.length > 1 && (
              <div className="mb-3 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stickyFlexTimeline} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={2} stroke="var(--semantic-profit)" strokeDasharray="4 3" />
                    <Line type="monotone" dataKey="sticky" name="Sticky CPI (%)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="median" name="Median CPI (%)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="flex" name="Flexible CPI (%)" stroke={palette.blue} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {pipelineCards.map((c) => {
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
        )}

        {focus !== "inflation" && (
        <div className={focus === "growth" ? "lg:col-span-12" : "lg:col-span-6"}>
          <FunnelPanel
            title={isId ? "Economic Surprise Index (ESI) & Barometer Copper/Gold + Upah" : "Economic Surprise Index (ESI), Copper/Gold Ratio & Wage Pulse"}
            stage="LOCAL"
            glossaryKey="economic_surprise"
            headerRight={
              esiBundle?.latest ? (
                <Badge variant={esiBundle.latest.value >= 0.35 ? "profit" : esiBundle.latest.value <= -0.35 ? "loss" : "outline"}>
                  ESI {esiBundle.latest.value >= 0 ? `+${esiBundle.latest.value.toFixed(2)}` : esiBundle.latest.value.toFixed(2)}σ · {esiBundle.latest.state}
                </Badge>
              ) : undefined
            }
            beginnerSummary={
              isId
                ? "ESI mengukur kejutan data makro AS terhadap konsensus ekonom (τ=90 hari); Rasio Copper/Gold (HG1/XAUUSD) memantau selera pertumbuhan siklikal global; Atlanta Wage Tracker memantau tekanan upah riil."
                : "ESI tracks standardized US macro surprises vs consensus; Copper/Gold gauges cyclical growth vs safe-haven demand; Atlanta Wage Tracker monitors persistent wage pressure."
            }
          >
            <div className="space-y-3">
              {cuAuBundle?.history && cuAuBundle.history.length > 2 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono-num text-[var(--ink-muted)] uppercase">
                      Copper / Gold Ratio (HG1×1000 / XAUUSD) · {cuAuBundle.latest?.ratio.toFixed(3)} ({cuAuBundle.latest && cuAuBundle.latest.chg_20d_pct >= 0 ? `+${cuAuBundle.latest.chg_20d_pct}` : cuAuBundle.latest?.chg_20d_pct}%/20d)
                    </span>
                    <button
                      type="button"
                      onClick={() => openGlossary("copper_gold_ratio")}
                      className="cursor-pointer text-[var(--accent-phi)] hover:underline"
                    >
                      <BookOpen size={12} />
                    </button>
                  </div>
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={[...cuAuBundle.history]} margin={{ left: 0, right: 12 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                        <YAxis yAxisId="left" domain={["auto", "auto"]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                        <YAxis yAxisId="right" orientation="right" domain={["auto", "auto"]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <Line yAxisId="left" type="monotone" dataKey="ratio" name="Cu/Au Ratio" stroke={palette.gold} strokeWidth={2} dot={false} isAnimationActive={false} />
                        <Line yAxisId="right" type="monotone" dataKey="dgs10" name="US 10Y Yield (%)" stroke={palette.blue} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {wageGrowthCards.map((c) => {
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
                        {l ? `${l.value.toLocaleString("en-US", { maximumFractionDigits: 2 })}${c.unit}` : "—"}
                      </div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{l?.ts ?? "—"}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          </FunnelPanel>
        </div>
        )}
      </div>
    </div>
  )
}
