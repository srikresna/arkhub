import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend,
  Cell
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { FmpEtfTrackerCard, type FmpEtfTrackerPayload } from "./FlowI092Panels"
import { padAxisMax, padAxisMin } from "./flowLabels"
import type { DomainSectionProps } from "./types"

function formatCompactShares(value: number): string {
  if (!Number.isFinite(value)) return "—"
  const abs = Math.abs(value)
  const sign = value < 0 ? "-" : ""
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(abs >= 1e8 ? 0 : 2)}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(0)}k`
  return `${sign}${abs.toFixed(0)}`
}

export type EtfAssetMetric = "btc" | "eth" | "gld" | "slv"

interface EtfFlowsSectionProps extends DomainSectionProps {
  readonly assetMetric?: EtfAssetMetric
  readonly onAssetMetricChange?: (metric: EtfAssetMetric) => void
}

export function EtfFlowsSection({
  summary,
  rawRows,
  asOfUtc,
  isId,
  assetMetric: controlledMetric,
  onAssetMetricChange
}: EtfFlowsSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [internalMetric, setInternalMetric] = useState<EtfAssetMetric>("btc")
  const assetMetric = controlledMetric ?? internalMetric
  const setAssetMetric = (next: EtfAssetMetric) => {
    setInternalMetric(next)
    onAssetMetricChange?.(next)
  }

  const etfSummary = summary as {
    readonly daily?: readonly {
      readonly date: string
      readonly btc_etf_musd?: number | null
      readonly eth_etf_musd?: number | null
      readonly gld_tonnes?: number | null
      readonly slv_shares?: number | null
      readonly cum_btc_musd?: number
      readonly cum_eth_musd?: number
    }[]
    readonly issuers_30d?: readonly {
      readonly etf: string
      readonly issuer: string
      readonly flow_30d_musd: number
    }[]
    readonly fmp_etf_tracker?: FmpEtfTrackerPayload | null
  } | null

  const dailySeries = useMemo(() => {
    const isStockMetric = assetMetric === "gld" || assetMetric === "slv"
    if (etfSummary?.daily && etfSummary.daily.length > 0) {
      if (!isStockMetric) {
        return etfSummary.daily.map((d) => {
          const raw = assetMetric === "btc" ? d.btc_etf_musd : d.eth_etf_musd
          return {
            date: d.date,
            flow: typeof raw === "number" && Number.isFinite(raw) ? raw : null,
            cum: assetMetric === "btc" ? (d.cum_btc_musd ?? null) : (d.cum_eth_musd ?? null)
          }
        })
      }
      let prevStock: number | null = null
      const out: { date: string; flow: number | null; cum: number | null }[] = []
      for (const d of etfSummary.daily) {
        const raw = assetMetric === "gld" ? d.gld_tonnes : d.slv_shares
        if (typeof raw !== "number" || !Number.isFinite(raw)) continue
        const delta = prevStock !== null ? Number((raw - prevStock).toFixed(2)) : null
        prevStock = raw
        out.push({
          date: d.date,
          flow: delta,
          cum: Number(raw.toFixed(2))
        })
      }
      return out
    }
    const fdRows = rawRows
      .filter((r) => r.source === "flows_daily" || r.subKey === "flows_daily")
      .sort((a, b) => a.recordTs.localeCompare(b.recordTs))
      .slice(-90)
    if (!isStockMetric) {
      let cum = 0
      return fdRows.map((r) => {
        const p = r.payloadJson
        const raw = assetMetric === "btc" ? p.btc_etf_musd : p.eth_etf_musd
        const val = typeof raw === "number" && Number.isFinite(raw) ? Number(raw.toFixed(2)) : null
        if (val !== null) {
          cum = Number((cum + val).toFixed(2))
        }
        return {
          date: r.recordTs,
          flow: val,
          cum
        }
      })
    }
    let prevStock: number | null = null
    const out: { date: string; flow: number | null; cum: number | null }[] = []
    for (const r of fdRows) {
      const p = r.payloadJson
      const raw = assetMetric === "gld" ? p.gld_tonnes : p.slv_shares
      const stock = typeof raw === "number" && Number.isFinite(raw) ? raw : null
      if (stock === null) continue
      const delta = prevStock !== null ? Number((stock - prevStock).toFixed(2)) : null
      prevStock = stock
      out.push({
        date: r.recordTs,
        flow: delta,
        cum: Number(stock.toFixed(2))
      })
    }
    return out
  }, [etfSummary, rawRows, assetMetric])

  const isCryptoEtf = assetMetric === "btc" || assetMetric === "eth"
  const slvTooltipFormatter = (value: number | string) => {
    const n = typeof value === "number" ? value : Number(value)
    return Number.isFinite(n) ? formatCompactShares(n) : String(value)
  }

  const issuerBars = useMemo(() => {
    if (!isCryptoEtf) return []
    if (etfSummary?.issuers_30d && etfSummary.issuers_30d.length > 0) {
      const targetEtf = assetMetric === "eth" ? "ETH" : "BTC"
      return etfSummary.issuers_30d
        .filter((r) => r.etf === targetEtf)
        .slice(0, 12)
        .map((r) => ({ issuer: r.issuer, flow: r.flow_30d_musd }))
    }
    const agg = new Map<string, number>()
    for (const r of rawRows) {
      if (r.source === "etf_flows_issuer" || r.subKey.startsWith("etf_flows_issuer")) {
        const etfTag = String(r.payloadJson.etf ?? "BTC").toUpperCase()
        if (etfTag !== assetMetric.toUpperCase()) continue
        const iss = String(r.payloadJson.issuer ?? r.subKey)
        const v = Number(r.payloadJson.flow_musd ?? 0)
        agg.set(iss, Number(((agg.get(iss) ?? 0) + v).toFixed(2)))
      }
    }
    return Array.from(agg.entries())
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .slice(0, 12)
      .map(([issuer, flow]) => ({ issuer, flow }))
  }, [etfSummary, rawRows, assetMetric, isCryptoEtf])

  const commodityRecentBars = useMemo(() => {
    if (isCryptoEtf) return []
    return dailySeries
      .filter((d): d is { date: string; flow: number; cum: number | null } => d.flow !== null)
      .slice(-10)
      .map((d) => ({
        date: d.date.slice(5),
        flow: Number(d.flow.toFixed(2))
      }))
  }, [dailySeries, isCryptoEtf])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <FunnelPanel
          title={isId ? `Chart 1 · Arus Harian & Kumulatif ETF (${assetMetric.toUpperCase()})` : `Chart 1 · Daily & Cumulative ETF Flows (${assetMetric.toUpperCase()})`}
          stage="LOCAL"
          glossaryKey="etf_flows"
          asOfUtc={asOfUtc}
          beginnerSummary={
            isId
              ? "Batang hijau = dana institusi masuk (inflow), batang merah = dana keluar (outflow). Garis emas adalah akumulasi kumulatif; tren naik konsisten menandakan permintaan spot yang kuat. Akhir pekan tanpa sesi ETF dibiarkan kosong."
              : "Green bars show net inflows, red bars show outflows; the gold line tracks cumulative capital absorption. Non-trading weekends remain blank rather than coerced to $0."
          }
          headerRight={
            <div className="flex items-center gap-1">
              {(["btc", "eth", "gld", "slv"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAssetMetric(m)}
                  className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] px-2.5 py-0.5 text-[10px] uppercase sm:min-h-6"
                  style={{
                    background: assetMetric === m ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: assetMetric === m ? "var(--accent-phi)" : "var(--ink-secondary)"
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          }
        >
          {dailySeries.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailySeries} margin={{ top: 12, left: 4, right: 12, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis
                    yAxisId="flow"
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={56}
                    tickFormatter={assetMetric === "slv" ? formatCompactShares : undefined}
                    domain={[padAxisMin, padAxisMax]}
                  />
                  <YAxis
                    yAxisId="cum"
                    orientation="right"
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={60}
                    tickFormatter={assetMetric === "slv" ? formatCompactShares : undefined}
                    domain={isCryptoEtf ? ["auto", padAxisMax] : ["auto", "auto"]}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={assetMetric === "slv" ? slvTooltipFormatter : undefined}
                      />
                    }
                    cursor={RECHARTS_BAR_CURSOR}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="flow" y={0} stroke="var(--border-strong)" />
                  <Bar
                    yAxisId="flow"
                    dataKey="flow"
                    name={
                      assetMetric === "gld"
                        ? "Daily Δ GLD (Tonnes)"
                        : assetMetric === "slv"
                          ? "Daily Δ SLV (Shares)"
                          : "Daily Flow ($M)"
                    }
                    isAnimationActive={false}
                  >
                    {dailySeries.map((entry) => (
                      <Cell
                        key={entry.date}
                        fill={
                          entry.flow === null || entry.flow === 0
                            ? "var(--ink-muted)"
                            : entry.flow > 0
                              ? palette.emerald
                              : palette.rose
                        }
                      />
                    ))}
                  </Bar>
                  <Line
                    yAxisId="cum"
                    type="monotone"
                    dataKey="cum"
                    name={
                      assetMetric === "gld"
                        ? "Total Holdings (Tonnes)"
                        : assetMetric === "slv"
                          ? "Total Holdings (Shares)"
                          : "Cumulative ($M)"
                    }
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
            <div className="hairline-subtle flex h-64 items-center justify-center px-4 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId
                ? `Belum ada arus harian ${assetMetric.toUpperCase()} pada rentang aktif. Pilih aset ETF lain di kanan atas atau tunggu sinkronisasi penutupan AS berikutnya.`
                : `No daily ${assetMetric.toUpperCase()} flow prints available yet. Switch ETF asset above or await the next US market close sync.`}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="lg:col-span-5">
        <FunnelPanel
          title={
            isCryptoEtf
              ? isId
                ? `Chart 2 · Breakdown Per Penerbit ${assetMetric.toUpperCase()} ETF (30 Hari · $M)`
                : `Chart 2 · Per-Issuer ${assetMetric.toUpperCase()} ETF Breakdown (30d · $M)`
              : isId
                ? `Chart 2 · Detail Arus ${assetMetric.toUpperCase()} 10 Hari Terakhir (${assetMetric === "gld" ? "Tonnes" : "Shares"})`
                : `Chart 2 · ${assetMetric.toUpperCase()} 10-Day Flow Detail (${assetMetric === "gld" ? "Tonnes" : "Shares"})`
          }
          stage="RAW"
          glossaryKey="etf_issuers_legend"
          beginnerSummary={
            isCryptoEtf
              ? isId
                ? "Menunjukkan penerbit mana yang paling agresif menyerap (mis. BlackRock IBIT, Fidelity FBTC) dan mana yang mengalami penarikan dana (mis. GBTC)."
                : "Separates structural accumulators (e.g. IBIT, FBTC) from legacy outflow products (e.g. GBTC)."
              : isId
                ? "GLD dan SLV merupakan trust tunggal (SPDR Gold / iShares Silver), sehingga detail yang ditampilkan adalah perubahan kepemilikan fisik harian terbaru."
                : "GLD and SLV are single-trust physical ETFs, so this panel displays recent daily physical holding changes."
          }
        >
          {isCryptoEtf ? (
            issuerBars.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={issuerBars} layout="vertical" margin={{ top: 10, left: 6, right: 20, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                      domain={[padAxisMin, padAxisMax]}
                    />
                    <YAxis type="category" dataKey="issuer" width={64} interval={0} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <ReferenceLine x={0} stroke="var(--border-strong)" />
                    <Bar dataKey="flow" name="Net Flow ($M)" radius={[2, 2, 2, 2]} isAnimationActive={false}>
                      {issuerBars.map((entry) => (
                        <Cell
                          key={entry.issuer}
                          fill={
                            entry.flow > 0
                              ? palette.emerald
                              : entry.flow < 0
                                ? palette.rose
                                : "var(--ink-muted)"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center px-4 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId
                  ? `Belum ada rincian per penerbit untuk ${assetMetric.toUpperCase()} ETF. Rilis penerbit diperbarui setelah data Farside/EOD AS masuk.`
                  : `No per-issuer ${assetMetric.toUpperCase()} ETF rows synced yet. Issuer breakdowns update after the daily US EOD release.`}
              </div>
            )
          ) : commodityRecentBars.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={commodityRecentBars} margin={{ top: 14, left: 4, right: 12, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={56}
                    tickFormatter={assetMetric === "slv" ? formatCompactShares : undefined}
                    domain={[padAxisMin, padAxisMax]}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={assetMetric === "slv" ? slvTooltipFormatter : undefined}
                      />
                    }
                    cursor={RECHARTS_BAR_CURSOR}
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Bar
                    dataKey="flow"
                    name={assetMetric === "gld" ? "Daily Δ GLD (Tonnes)" : "Daily Δ SLV (Shares)"}
                    radius={[2, 2, 0, 0]}
                    isAnimationActive={false}
                  >
                    {commodityRecentBars.map((entry) => (
                      <Cell
                        key={entry.date}
                        fill={
                          entry.flow > 0
                            ? palette.emerald
                            : entry.flow < 0
                              ? palette.rose
                              : "var(--ink-muted)"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center px-4 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId
                ? `Belum ada perubahan kepemilikan fisik ${assetMetric.toUpperCase()} terbaru. Data trust fisik diperbarui harian setelah laporan SPDR/iShares.`
                : `No recent ${assetMetric.toUpperCase()} physical holding changes synced yet. Trust inventories update daily after SPDR/iShares publication.`}
            </div>
          )}
        </FunnelPanel>
      </div>
      </div>

      <FmpEtfTrackerCard
        isId={isId}
        tracker={etfSummary?.fmp_etf_tracker}
        asOfUtc={asOfUtc}
      />
    </div>
  )
}
