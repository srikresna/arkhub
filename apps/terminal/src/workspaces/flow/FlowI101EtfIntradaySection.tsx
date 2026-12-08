import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { resolveFriendlyEtfName } from "./flowLabels"
import {
  fmtFixed,
  fmtSigned,
  humanizeCode,
  isNum,
  type GlobalEmEtfFlowsPayload,
  type IciWeeklyFlowsPayload,
  type IntradayJumpStatsPayload
} from "../macro/useMacroExpansionData"

const ETF_CAT_ORDER = ["FX", "China", "EM", "Developed ex-US"] as const
const ICI_ORDER = ["total", "eqDom", "eqWorld", "bondTaxable", "bondMuni", "hybrid", "commodity"] as const

function flowColor(v: number | null | undefined): string {
  if (!isNum(v) || v === 0) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function behaviorBadge(
  raw: string | null | undefined,
  movePct: number | null | undefined
): "profit" | "loss" | "warn" | "outline" {
  const s = (raw ?? "").toUpperCase()
  if (s === "FOLLOW_THROUGH" || s === "FADE") {
    if (isNum(movePct)) {
      if (movePct > 0) return "profit"
      if (movePct < 0) return "loss"
    }
    return "outline"
  }
  if (s === "CONSOLIDATION") return "warn"
  return "outline"
}

interface FlowI101EtfIntradaySectionProps {
  readonly isId: boolean
  readonly globalEtf: GlobalEmEtfFlowsPayload | null | undefined
  readonly ici: IciWeeklyFlowsPayload | null | undefined
  readonly intraday: IntradayJumpStatsPayload | null | undefined
  readonly asOfUtc?: string | null
  readonly isLoading: boolean
}

export function FlowI101EtfIntradaySection({
  isId,
  globalEtf,
  ici,
  intraday,
  asOfUtc,
  isLoading
}: FlowI101EtfIntradaySectionProps) {
  const { theme, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)
  const [selectedCat, setSelectedCat] = useState<string>("ALL")
  const [selectedEventIdx, setSelectedEventIdx] = useState<number>(0)

  const etfs = globalEtf?.etfs ?? []
  const byCategory = globalEtf?.byCategory ?? {}
  const iciCats = ici?.categories ?? {}
  const iciHist = useMemo(() => [...(ici?.history ?? [])].slice(-20), [ici?.history])
  const jumpEvents = intraday?.events ?? []
  const activeEvent = jumpEvents[selectedEventIdx] ?? jumpEvents[0] ?? null
  const jumpSummary = intraday?.summary ?? null

  const visibleEtfs = useMemo(() => {
    if (selectedCat === "ALL") return etfs
    return etfs.filter((e) => e.category === selectedCat)
  }, [etfs, selectedCat])

  const orderedCategories = useMemo(() => {
    const keys = Object.keys(byCategory)
    const known = ETF_CAT_ORDER.filter((k) => keys.includes(k))
    const extra = keys.filter((k) => !ETF_CAT_ORDER.includes(k as (typeof ETF_CAT_ORDER)[number]))
    return [...known, ...extra]
  }, [byCategory])

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? `Arus Harian ${etfs.length > 0 ? `${etfs.length} ` : ""}ETF Global/FX/EM (FX · Tiongkok · EM · Developed ex-US)`
            : `${etfs.length > 0 ? `${etfs.length} ` : ""}Global, FX & EM ETF Daily Flows (FX · China · EM · Developed ex-US)`
        }
        stage="LOCAL"
        glossaryKey="etf_concentration_flows"
        asOfUtc={globalEtf?.asOf ?? asOfUtc}
        beginnerSummary={
          isId
            ? `Memantau arus modal harian dan 5-hari lintas ${etfs.length > 0 ? etfs.length : "sejumlah"} ETF mata uang (FXE/FXY/FXB/FXA), Tiongkok (FXI/KWEB/MCHI), Emerging Markets (EEM), serta pasar maju di luar AS (EZU/EWJ/EWG/EWU/EWA/EWC).`
            : `Tracks daily and 5-day creation/redemption flows across ${etfs.length > 0 ? etfs.length : "tracked"} global FX (FXE/FXY/FXB/FXA), China (FXI/KWEB/MCHI), EM (EEM), and Developed ex-US (EZU/EWJ/EWG/EWU/EWA/EWC) ETFs.`
        }
      >
        {isLoading ? (
          <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId ? "Memuat arus ETF Global/FX/EM..." : "Loading Global/FX/EM ETF flows..."}
          </div>
        ) : etfs.length === 0 ? (
          <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId ? "Menunggu snapshot arus ETF Global/FX/EM." : "Awaiting Global/FX/EM ETF flows snapshot."}
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {orderedCategories.map((cat) => {
                const slot = byCategory[cat]
                const isActive = selectedCat === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCat(isActive ? "ALL" : cat)}
                    className="cursor-pointer rounded-[4px] border bg-secondary p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
                    style={{ borderColor: isActive ? "var(--accent-phi)" : "var(--border-subtle)" }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-[10px] font-semibold text-foreground uppercase">{cat}</span>
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">{slot.count} ETF</span>
                    </div>
                    <div className="font-mono-num mt-1 flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold" style={{ color: flowColor(slot.flow5dMusd) }}>
                        5D {fmtSigned(slot.flow5dMusd, 1, "M")}
                      </span>
                      <span className="text-[10px]" style={{ color: flowColor(slot.flow1dMusd) }}>
                        1D {fmtSigned(slot.flow1dMusd, 1)}
                      </span>
                    </div>
                    <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
                      AUM ${fmtFixed(slot.totalAumB, 1, "B")}
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {["ALL", ...orderedCategories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCat(cat)}
                  className="font-mono-num min-h-6 cursor-pointer rounded-[4px] px-2.5 py-0.5 text-[10px]"
                  style={{
                    background: selectedCat === cat ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: selectedCat === cat ? "var(--accent-phi)" : "var(--ink-secondary)"
                  }}
                >
                  {cat === "ALL" ? (isId ? `Semua (${etfs.length})` : `All (${etfs.length})`) : cat}
                </button>
              ))}
            </div>

            <div className="max-h-72 overflow-auto rounded-[4px] border border-border">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="sticky top-0 bg-secondary">
                  <tr className="border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="px-2.5 py-1.5">ETF</th>
                    <th className="px-2 py-1.5">{isId ? "Kategori" : "Category"}</th>
                    <th className="px-2 py-1.5">{isId ? "Wilayah" : "Region"}</th>
                    <th className="px-2 py-1.5 text-right">AUM ($B)</th>
                    <th className="px-2 py-1.5 text-right">NAV</th>
                    <th className="px-2 py-1.5 text-right">1D ($M)</th>
                    <th className="px-2.5 py-1.5 text-right">5D ($M)</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-border/60">
                  {visibleEtfs.map((e) => (
                    <tr key={e.symbol}>
                      <td className="px-2.5 py-1.5">
                        <span className="font-semibold text-[var(--accent-phi)]">{e.symbol}</span>{" "}
                        <span className="hidden font-sans text-[10px] text-[var(--ink-muted)] sm:inline">
                          {resolveFriendlyEtfName(e.symbol, e.name)}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-[var(--ink-secondary)]">{e.category}</td>
                      <td className="px-2 py-1.5 text-[10px] text-[var(--ink-muted)]">{e.region}</td>
                      <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                        {isNum(e.aumB) ? `$${e.aumB.toFixed(1)}B` : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                        {isNum(e.nav) ? `$${e.nav.toFixed(2)}` : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right" style={{ color: flowColor(e.flow1dMusd) }}>
                        {fmtSigned(e.flow1dMusd, 1)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-semibold" style={{ color: flowColor(e.flow5dMusd) }}>
                        {fmtSigned(e.flow5dMusd, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? "Arus Gabungan Mingguan Reksa Dana & ETF AS · ICI ($M)"
            : "ICI Weekly Combined Mutual Fund & ETF Flows ($M)"
        }
        stage="RAW"
        glossaryKey="ici_weekly_flows"
        asOfUtc={ici?.asOf ?? asOfUtc}
        beginnerSummary={
          isId
            ? "Laporan mingguan resmi Investment Company Institute (ICI) yang menggabungkan arus bersih reksa dana dan ETF AS (Ekuitas Domestik, Dunia, Obligasi Kena Pajak, Muni, Hybrid, Komoditas) beserta akumulasi 4 minggu."
            : "Official Investment Company Institute weekly estimated combined US mutual fund and ETF net flows across Domestic Equity, World Equity, Taxable Bond, Muni, Hybrid, and Commodity categories with 4-week rolling sums."
        }
      >
        {Object.keys(iciCats).length === 0 ? (
          <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId ? "Menunggu laporan mingguan arus ICI." : "Awaiting ICI weekly combined fund flows report."}
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {ICI_ORDER.map((key) => {
                const c = iciCats[key]
                if (!c) return null
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => openSeriesProvenance(c.seriesId)}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="truncate text-[10px] text-[var(--ink-muted)]" title={c.label}>
                      {c.label}
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: flowColor(c.latestM) }}>
                      {fmtSigned(c.latestM, 0, "M")}
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                      4W {fmtSigned(c.sum4wM, 0, "M")}
                    </div>
                  </button>
                )
              })}
            </div>

            {iciHist.length >= 2 && (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={iciHist} margin={{ left: 2, right: 10, top: 4, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={18} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Bar dataKey="eqDom" name="US Equity ($M)" fill={palette.blue} isAnimationActive={false} />
                    <Bar dataKey="eqWorld" name="World Equity ($M)" fill={palette.gold} isAnimationActive={false} />
                    <Bar dataKey="bondTaxable" name="Taxable Bond ($M)" fill={palette.emerald} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? "Dekomposisi Lonjakan Rilis Intraday 08:30 / 14:00 ET (Pre-Drift · 15m Jump · Fade/Follow-Through)"
            : "Intraday 08:30 / 14:00 ET Event Jump Decomposition (Pre-Drift · 15m Jump · Fade / Follow-Through)"
        }
        stage="LOCAL"
        glossaryKey="economic_surprise"
        asOfUtc={intraday?.asOf ?? asOfUtc}
        headerRight={
          intraday?.status ? (
            <Badge variant={intraday.status === "OK" ? "profit" : intraday.status === "PARTIAL" ? "warn" : "outline"}>
              {intraday.status}
            </Badge>
          ) : undefined
        }
        beginnerSummary={
          isId
            ? "Memecah reaksi intraday rilis CPI/NFP (08:30 ET) dan FOMC (14:00 ET) menjadi Pre-Drift (−30m), Lonjakan 15 menit pertama, dan pergerakan lanjutan (Follow-Through vs Fade) untuk membantu timing entri pasca-rilis."
            : "Decomposes CPI/NFP (08:30 ET) and FOMC (14:00 ET) event reactions into pre-release drift, initial 15-minute jump, and post-jump follow-through vs fade behavior."
        }
      >
        {jumpEvents.length === 0 && !isNum(jumpSummary?.n_decomposed) ? (
          <div className="hairline-subtle flex h-24 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Menunggu statistik dekomposisi lonjakan intraday (CPI/NFP/FOMC)."
              : "Awaiting intraday 08:30/14:00 ET event jump decomposition stats."}
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-[4px] border border-border bg-secondary p-2">
                <div className="text-[10px] text-[var(--ink-muted)]">Decomposed</div>
                <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                  {jumpSummary?.n_decomposed ?? 0}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary p-2">
                <div className="text-[10px] text-[var(--ink-muted)]">Med |15m Jump|</div>
                <div className="font-mono-num mt-0.5 text-base font-semibold text-[var(--accent-phi)]">
                  {fmtFixed(jumpSummary?.median_abs_jump_15m_pct, 2, "%")}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary p-2">
                <div className="text-[10px] text-[var(--ink-muted)]">Med Jump Share</div>
                <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                  {fmtFixed(jumpSummary?.median_jump_share_pct, 1, "%")}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary p-2">
                <div className="text-[10px] text-[var(--ink-muted)]">Follow-Through</div>
                <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                  {fmtFixed(jumpSummary?.follow_through_pct, 1, "%")}
                </div>
              </div>
              <div className="col-span-2 rounded-[4px] border border-border bg-secondary p-2 sm:col-span-1">
                <div className="text-[10px] text-[var(--ink-muted)]">Post Fade</div>
                <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                  {fmtFixed(jumpSummary?.fade_pct, 1, "%")}
                </div>
              </div>
            </div>

            {jumpEvents.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {jumpEvents.map((ev, idx) => (
                    <button
                      key={`${ev.event_type}-${ev.release_date}`}
                      type="button"
                      onClick={() => setSelectedEventIdx(idx)}
                      className="font-mono-num cursor-pointer rounded-[4px] border px-2 py-1 text-[10px]"
                      style={{
                        background: idx === selectedEventIdx ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                        color: idx === selectedEventIdx ? "var(--accent-phi)" : "var(--ink-secondary)",
                        borderColor: idx === selectedEventIdx ? "var(--accent-phi)" : "var(--border-subtle)"
                      }}
                    >
                      {ev.event_type} · {ev.release_date} {ev.release_time_et ? `(${ev.release_time_et.slice(0, 5)} ET)` : ""}
                    </button>
                  ))}
                </div>

                {activeEvent && (activeEvent.assets?.length ?? 0) > 0 && (
                  <div className="overflow-x-auto rounded-[4px] border border-border">
                    <table className="w-full min-w-[580px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-1.5">Asset</th>
                          <th className="px-2 py-1.5 text-right">Pre-Drift</th>
                          <th className="px-2 py-1.5 text-right">15m Jump</th>
                          <th className="px-2 py-1.5 text-right">Post Move</th>
                          <th className="px-2 py-1.5 text-right">Jump Share</th>
                          <th className="px-2 py-1.5 text-right">Fade Ratio</th>
                          <th className="px-2.5 py-1.5">{isId ? "Perilaku" : "Behavior"}</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {(activeEvent.assets ?? []).map((a) => (
                          <tr key={`${activeEvent.release_date}-${a.symbol}`}>
                            <td className="px-2.5 py-1.5 font-semibold text-foreground">{a.symbol}</td>
                            <td className="px-2 py-1.5 text-right" style={{ color: flowColor(a.pre_drift_pct) }}>
                              {fmtSigned(a.pre_drift_pct, 2, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold" style={{ color: flowColor(a.jump_15m_pct) }}>
                              {fmtSigned(a.jump_15m_pct, 2, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right" style={{ color: flowColor(a.post_move_pct) }}>
                              {fmtSigned(a.post_move_pct, 2, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {fmtFixed(a.jump_share_pct, 1, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {fmtFixed(a.fade_ratio, 2, "x")}
                            </td>
                            <td className="px-2.5 py-1.5">
                              {a.post_behavior ? (
                                <Badge variant={behaviorBadge(a.post_behavior, a.post_move_pct ?? a.jump_15m_pct)}>
                                  {humanizeCode(a.post_behavior)}
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </FunnelPanel>
    </div>
  )
}
