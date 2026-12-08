import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { bundleLatest, type BundleMap } from "./macroHelpers"
import { MacroI101G7CbMatrixCard } from "./MacroI101G7CbMatrixCard"
import { MacroI106DollarSmileCard } from "./MacroI106DollarSmileCard"

export interface FedWatchMeetingInput {
  readonly meeting: string
  readonly ease: number
  readonly hold: number
  readonly hike: number
  readonly impliedRate?: number | null
}

export interface FedWatchHistoryInput {
  readonly date: string
  readonly ease: number
  readonly hold: number
  readonly hike: number
  readonly impliedRate: number | null
}

interface MacroFedWatchRatesRowProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly fedwatchMeetings: readonly FedWatchMeetingInput[]
  readonly ecbMeetings?: readonly FedWatchMeetingInput[]
  readonly ecbAsOfDate?: string | null
  readonly fedwatchHistory: Readonly<Record<string, readonly FedWatchHistoryInput[]>>
  readonly bundles: BundleMap | undefined
}

import { normalizeMeetingProbabilities } from "@/lib/i110TerminalHelpers"

export { normalizeMeetingProbabilities }

export function MacroFedWatchRatesRow({
  isId,
  asOfUtc,
  fedwatchMeetings,
  ecbMeetings = [],
  ecbAsOfDate = null,
  fedwatchHistory,
  bundles
}: MacroFedWatchRatesRowProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [watchBank, setWatchBank] = useState<"fomc" | "ecb">("fomc")
  const activeBank = watchBank === "ecb" && ecbMeetings.length > 0 ? "ecb" : "fomc"
  const activeMeetings = useMemo(
    () => normalizeMeetingProbabilities(activeBank === "ecb" ? ecbMeetings : fedwatchMeetings),
    [activeBank, ecbMeetings, fedwatchMeetings]
  )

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

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-6">
        <FunnelPanel
          title={
            activeBank === "ecb"
              ? isId
                ? "ECB €STR Watch · Probabilitas Rapat ECB (%)"
                : "ECB €STR Watch · ECB Meeting Probabilities (%)"
              : isId
                ? "CME FedWatch · Probabilitas Rapat FOMC (%)"
                : "CME FedWatch · FOMC Rate Probabilities (%)"
          }
          stage="LOCAL"
          glossaryKey="fedwatch"
          asOfUtc={activeBank === "ecb" ? (ecbAsOfDate ?? asOfUtc) : asOfUtc}
          headerRight={
            ecbMeetings.length > 0 ? (
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "fomc", label: `FOMC (${fedwatchMeetings.length})` },
                    { id: "ecb", label: `ECB (${ecbMeetings.length})` }
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWatchBank(t.id)}
                    className="font-mono-num min-h-6 cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] uppercase transition-colors"
                    style={{
                      background: activeBank === t.id ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                      color: activeBank === t.id ? "var(--accent-phi)" : "var(--ink-secondary)",
                      borderColor: activeBank === t.id ? "var(--accent-phi)" : "var(--border-subtle)"
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : undefined
          }
          beginnerSummary={
            activeBank === "ecb"
              ? isId
                ? "Pasar kontrak €STR mematok peluang ECB memangkas bunga (hijau), menahan (biru), atau menaikkan (merah) pada rapat Dewan Gubernur ECB mendatang."
                : "Implied probabilities of ECB cuts (green), holds (blue), or hikes (red) priced by €STR futures."
              : isId
                ? "Pasar kontrak futures mematok peluang The Fed memangkas bunga (hijau), menahan (biru), atau menaikkan (merah) pada rapat-rapat FOMC mendatang."
                : "Implied probabilities of Fed cuts (green), holds (blue), or hikes (red) priced by Fed Funds Futures."
          }
        >
          {activeMeetings.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[...activeMeetings]} margin={{ left: 2, right: 10 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="meeting" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis
                    domain={[0, 100]}
                    allowDataOverflow
                    ticks={[0, 25, 50, 75, 100]}
                    unit="%"
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={48}
                  />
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
          {activeBank === "ecb" && ecbMeetings.length > 0 && (
            <div className="mt-3 max-h-44 max-w-full overflow-x-auto overflow-y-auto rounded-[4px] border border-border">
              <table className="w-full min-w-[360px] text-left font-mono-num text-[11px]">
                <thead className="sticky top-0 bg-secondary">
                  <tr className="border-b border-border text-[9px] text-[var(--ink-muted)] uppercase">
                    <th className="px-2 py-1">{isId ? "Rapat ECB" : "ECB Meeting"}</th>
                    <th className="px-2 py-1 text-right">{isId ? "Implisit" : "Implied"}</th>
                    <th className="px-2 py-1 text-right text-[var(--semantic-profit)]">Ease</th>
                    <th className="px-2 py-1 text-right text-[var(--ink-secondary)]">Hold</th>
                    <th className="px-2 py-1 text-right text-[var(--semantic-loss)]">Hike</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {ecbMeetings.map((m) => (
                    <tr key={m.meeting}>
                      <td className="px-2 py-1 text-foreground">{m.meeting}</td>
                      <td className="px-2 py-1 text-right font-semibold text-foreground">
                        {typeof m.impliedRate === "number" && Number.isFinite(m.impliedRate) ? `${m.impliedRate.toFixed(2)}%` : "—"}
                      </td>
                      <td className="px-2 py-1 text-right text-[var(--semantic-profit)]">{m.ease.toFixed(1)}%</td>
                      <td className="px-2 py-1 text-right text-[var(--ink-secondary)]">{m.hold.toFixed(1)}%</td>
                      <td className="px-2 py-1 text-right text-[var(--semantic-loss)]">{m.hike.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {activeBank === "fomc" && activeFwSeries.length >= 2 && (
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

      <div className="min-w-0 lg:col-span-6">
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
  )
}

interface MacroGlobalDiffsCommsRowProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function cleanFedCopy(raw: string | null | undefined): string {
  if (!raw) return ""
  return raw
    .replace(/\u00e2\u20ac\u201d|\u00e2\u20ac\u2014|\u00e2\u0080\u0094/g, "—")
    .replace(/\u00e2\u20ac\u201c|\u00e2\u20ac\u2013|\u00e2\u0080\u0093/g, "–")
    .replace(/\u00e2\u20ac\u2122|\u00e2\u0080\u0099/g, "'")
    .replace(/\u00e2\u20ac\u02dc|\u00e2\u0080\u0098/g, "'")
    .replace(/\u00e2\u20ac\u0153|\u00e2\u0080\u009c/g, '"')
    .replace(/\u00e2\u20ac\u009d|\u00e2\u0080\u009d/g, '"')
    .replace(/\u00e2\u20ac\u00a6|\u00e2\u0080\u00a6/g, "…")
    .replace(/\u00c2\u00a0/g, " ")
    .replace(/\s*\(truncated[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim()
}

function humanizeFedStance(raw: string | null | undefined, isId: boolean): string {
  const up = (raw ?? "").trim().toUpperCase()
  if (up === "HAWKISH_TIGHT") return isId ? "Hawkish / Ketat" : "Hawkish / Tight"
  if (up === "DOVISH_SOFT") return isId ? "Dovish / Longgar" : "Dovish / Soft"
  if (up === "NEUTRAL" || up === "BALANCED") return isId ? "Netral" : "Neutral"
  return up
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ") || "—"
}

export function MacroGlobalDiffsCommsRow({ isId, deepBundles }: MacroGlobalDiffsCommsRowProps) {
  const { openSeriesProvenance } = useTerminal()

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

  return (
    <div className="space-y-4">
      <MacroI101G7CbMatrixCard isId={isId} deepBundles={deepBundles} />
      <MacroI106DollarSmileCard isId={isId} deepBundles={deepBundles} />

      {(globalYieldDiffs.length > 0 || fedComms.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-6">
        <FunnelPanel
          title={isId ? "Selisih Yield Obligasi 2Y Global (US–DE · US–JP · US–UK · Penggerak FX)" : "Global 2Y Sovereign Yield Differentials (US–DE · US–JP · US–UK)"}
          stage="LOCAL"
          glossaryKey="global_2y_spreads"
          beginnerSummary={
            isId
              ? "Selisih imbal hasil obligasi pemerintah 2Y AS dikurangi negara mitra (Jerman, Jepang, Inggris). Melebarnya spread US−Mitra mendukung USD (bullish USDJPY, menekan EURUSD dan GBPUSD)."
              : "Two-year US minus foreign sovereign yield spreads (Bund, JGB, Gilt). Widening US spreads support USD (bullish USDJPY, bearish EURUSD and GBPUSD)."
          }
        >
          {globalYieldDiffs.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {globalYieldDiffs.map((s) => {
                const isUsdQuote = s.fx_pair.toUpperCase().endsWith("USD")
                const pairBias = isUsdQuote ? -s.chg_20d_bp : s.chg_20d_bp
                const biasColor =
                  pairBias > 0
                    ? "var(--semantic-profit)"
                    : pairBias < 0
                      ? "var(--semantic-loss)"
                      : "var(--ink-muted)"
                const pairHint =
                  pairBias > 0
                    ? isId
                      ? `Dukung ${s.fx_pair}`
                      : `${s.fx_pair} +`
                    : pairBias < 0
                      ? isId
                        ? `Tekan ${s.fx_pair}`
                        : `${s.fx_pair} -`
                      : isId
                        ? "Netral"
                        : "Flat"
                return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openSeriesProvenance(s.series_id)}
                  className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--accent-phi)]">{s.fx_pair}</span>
                    <span className="font-mono-num text-[10px]" style={{ color: biasColor }}>
                      {s.chg_20d_bp > 0 ? `+${s.chg_20d_bp}` : s.chg_20d_bp}bp/20d ({pairHint})
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-[var(--ink-secondary)]">{s.label}</div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                    {s.spread_bp > 0 ? `+${s.spread_bp}` : s.spread_bp} bp
                  </div>
                  <div className="font-mono-num mt-1 text-[9px] text-[var(--ink-muted)]">
                    US {s.us_2y.toFixed(2)}% vs {s.foreign_2y.toFixed(2)}% · {s.ts}
                  </div>
                </button>
                )
              })}
            </div>
          ) : (
            <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Menunggu sinkronisasi seri yield 2Y global." : "Awaiting global 2Y sovereign yield series."}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="min-w-0 lg:col-span-6">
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
              {fedComms.map((fc) => {
                const cleanedLabel = cleanFedCopy(fc.label)
                const cleanedNote = cleanFedCopy(fc.bias_note)
                const cleanedSummary = cleanFedCopy(fc.summary)
                return (
                <div key={fc.kind} className="rounded-[4px] border border-border bg-secondary p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-mono-num text-[10px] font-semibold text-foreground" title={cleanedLabel}>{cleanedLabel}</span>
                    <Badge variant={fc.stance === "HAWKISH_TIGHT" ? "loss" : fc.stance === "DOVISH_SOFT" ? "profit" : "outline"}>
                      {fc.tone_score !== null ? (fc.tone_score > 0 ? `+${fc.tone_score}` : fc.tone_score) : humanizeFedStance(fc.stance, isId)}
                    </Badge>
                  </div>
                  <div className="font-mono-num mt-1 text-[9px] text-[var(--ink-muted)]">{fc.ts}{cleanedNote ? ` · ${cleanedNote}` : ""}</div>
                  {cleanedSummary && (
                    <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-[var(--ink-secondary)]">
                      {cleanedSummary}
                    </p>
                  )}
                </div>
                )
              })}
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
