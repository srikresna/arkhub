import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { humanizeFlowToken, resolveFriendlyEtfName } from "./flowLabels"
import { FlowI101CorpSovEtfCard } from "./FlowI101CorpSovEtfCard"

interface OfacShadowFleetPayload {
  readonly as_of?: string | null
  readonly total_vessels?: number | null
  readonly tanker_count?: number | null
  readonly tanker_gross_tonnage_m?: number | null
  readonly delta_vessels_4w?: number | null
  readonly by_program?: readonly {
    readonly program: string
    readonly count?: number | null
    readonly tanker_count?: number | null
  }[]
  readonly by_flag?: readonly {
    readonly flag: string
    readonly count?: number | null
  }[]
  readonly history?: readonly {
    readonly ts: string
    readonly total_vessels?: number | null
    readonly tanker_count?: number | null
    readonly tanker_gt_m?: number | null
  }[]
}

interface F13EtfCrowdingItem {
  readonly symbol: string
  readonly report_date?: string | null
  readonly put_call_ratio?: number | null
  readonly total_put_val_b?: number | null
  readonly total_call_val_b?: number | null
  readonly total_invested_usd?: number | null
  readonly total_val_b?: number | null
  readonly inst_ownership_pct?: number | null
  readonly holders_count?: number | null
  readonly state?: string | null
}

interface F13EtfCrowdingPayload {
  readonly as_of?: string | null
  readonly items?: readonly F13EtfCrowdingItem[]
}

export interface FmpEtfTrackerPayload {
  readonly as_of?: string | null
  readonly shadow_calibration?: {
    readonly status?: string | null
    readonly days_collected?: number | null
    readonly target_days?: number | null
    readonly target_date?: string | null
    readonly slv_divergence_pct?: number | null
  } | null
  readonly etfs?: readonly {
    readonly symbol: string
    readonly name?: string | null
    readonly asset_class?: string | null
    readonly aum_b?: number | null
    readonly nav?: number | null
    readonly expense_ratio?: number | null
    readonly shares_out_m?: number | null
    readonly flow_1d_musd?: number | null
    readonly flow_5d_musd?: number | null
    readonly as_of?: string | null
  }[]
  readonly concentration?: {
    readonly spy_top10_pct?: number | null
    readonly qqq_top10_pct?: number | null
    readonly spy_holdings_count?: number | null
    readonly qqq_holdings_count?: number | null
    readonly spy_top10?: readonly { readonly asset: string; readonly name?: string | null; readonly weight_pct?: number | null }[]
    readonly qqq_top10?: readonly { readonly asset: string; readonly name?: string | null; readonly weight_pct?: number | null }[]
  } | null
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  if (!isFiniteNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function crowdVariant(
  state: string | null | undefined,
  pcr?: number | null
): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").toUpperCase()
  if (isFiniteNum(pcr) && pcr <= 0.65) {
    return "warn"
  }
  if (
    s.includes("CALL_CROWDED") ||
    s.includes("COMPLACENT") ||
    s.includes("CROWDED") ||
    s.includes("HIGH_INST_OWNERSHIP") ||
    s.includes("ELEVATED") ||
    s.includes("WATCH")
  ) {
    return "warn"
  }
  if (
    s.includes("HEAVY_HEDGING") ||
    s.includes("HEDGING") ||
    s.includes("PUT") ||
    s.includes("BEAR") ||
    s.includes("EXTREME")
  ) {
    return "loss"
  }
  if (s.includes("ACCUM")) return "profit"
  return "outline"
}

interface DeepBundlePanelProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function OfacShadowFleetCard({ isId, deepBundles, asOfUtc }: DeepBundlePanelProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)

  const data = (deepBundles?.ofac_shadow_fleet ?? null) as OfacShadowFleetPayload | null
  const history = useMemo(() => [...(data?.history ?? [])], [data?.history])
  const byProgram = data?.by_program ?? []
  const byFlag = data?.by_flag ?? []

  return (
    <FunnelPanel
      title={
        isId
          ? "Armada Bayangan Sanksi OFAC (Tanker, Tonase & Bendera)"
          : "OFAC Sanctioned Shadow Fleet (Tankers, Tonnage & Flags)"
      }
      stage="LOCAL"
      glossaryKey="ofac_shadow_fleet"
      asOfUtc={data?.as_of ?? asOfUtc}
      headerRight={
        isFiniteNum(data?.delta_vessels_4w) ? (
          <Badge variant={data.delta_vessels_4w > 0 ? "warn" : "outline"}>
            Δ4W {data.delta_vessels_4w >= 0 ? `+${data.delta_vessels_4w}` : data.delta_vessels_4w}
          </Badge>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? "Melacak kapal dan tanker dalam daftar sanksi OFAC Departemen Keuangan AS yang memperketat pasokan pengapalan minyak mentah fisik global."
          : "Tracks US Treasury OFAC SDN sanctioned vessels and crude/product tankers tightening compliant global oil shipping capacity."
      }
    >
      {!data ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu snapshot armada sanksi OFAC." : "Awaiting OFAC sanctioned shadow fleet snapshot."}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Total Kapal" : "Total Vessels"}
              </div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-foreground">
                {isFiniteNum(data.total_vessels) ? data.total_vessels.toLocaleString("en-US") : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="text-[10px] text-[var(--ink-muted)] uppercase">Tankers</div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--semantic-warn)]">
                {isFiniteNum(data.tanker_count) ? data.tanker_count.toLocaleString("en-US") : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="text-[10px] text-[var(--ink-muted)] uppercase">Tanker GT</div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-foreground">
                {isFiniteNum(data.tanker_gross_tonnage_m) ? `${data.tanker_gross_tonnage_m.toFixed(2)}M` : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="text-[10px] text-[var(--ink-muted)] uppercase">Δ 4W Vessels</div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--accent-phi)]">
                {isFiniteNum(data.delta_vessels_4w)
                  ? `${data.delta_vessels_4w >= 0 ? "+" : ""}${data.delta_vessels_4w}`
                  : "—"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {history.length > 1 && (
              <div className="h-44 w-full lg:col-span-6">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Area type="monotone" dataKey="tanker_count" name="Sanctioned Tankers" stroke={palette.amber} fill={palette.amberFill} strokeWidth={1.8} connectNulls isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className={history.length > 1 ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-6" : "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-12"}>
              <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Per Program Sanksi" : "By Sanctions Program"}
                </div>
                <div className="mt-1.5 space-y-1 font-mono-num text-[11px]">
                  {byProgram.slice(0, 6).map((p) => (
                    <div key={p.program} className="flex items-center justify-between gap-2">
                      <span className="truncate font-sans text-foreground">{p.program}</span>
                      <span className="shrink-0 text-[var(--ink-secondary)]">
                        {p.count ?? 0} ({p.tanker_count ?? 0}T)
                      </span>
                    </div>
                  ))}
                  {byProgram.length === 0 && <span className="text-[var(--ink-muted)]">—</span>}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Bendera Registrasi Terbanyak" : "Top Flag States"}
                </div>
                <div className="mt-1.5 space-y-1 font-mono-num text-[11px]">
                  {byFlag.slice(0, 6).map((f) => (
                    <div key={f.flag} className="flex items-center justify-between gap-2">
                      <span className="truncate font-sans text-foreground">{f.flag}</span>
                      <span className="shrink-0 text-[var(--ink-secondary)]">{f.count ?? 0}</span>
                    </div>
                  ))}
                  {byFlag.length === 0 && <span className="text-[var(--ink-muted)]">—</span>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}

export function resolveF13TotalValB(item: F13EtfCrowdingItem): number | null {
  if (isFiniteNum(item.total_val_b)) return item.total_val_b
  if (isFiniteNum(item.total_invested_usd)) return item.total_invested_usd / 1e9
  return null
}

export function resolveF13Columns(items: readonly F13EtfCrowdingItem[]): {
  readonly showPutCallCols: boolean
  readonly showTotalValCol: boolean
} {
  const showPutCallCols = items.some(
    (item) => isFiniteNum(item.total_put_val_b) || isFiniteNum(item.total_call_val_b)
  )
  const showTotalValCol = !showPutCallCols && items.some((item) => resolveF13TotalValB(item) !== null)
  return { showPutCallCols, showTotalValCol }
}

export function F13EtfCrowdingCard({ isId, deepBundles, asOfUtc }: DeepBundlePanelProps) {
  const data = (deepBundles?.f13_etf_crowding ?? null) as F13EtfCrowdingPayload | null
  const items = data?.items ?? []
  const { showPutCallCols, showTotalValCol } = resolveF13Columns(items)

  return (
    <div className="space-y-4">
      <FunnelPanel
      title={
        isId
          ? "SEC Form 13F · Kepadatan Opsi Put/Call & Kepemilikan Institusional ETF"
          : "SEC Form 13F · ETF Put/Call Value Crowding & Institutional Ownership"
      }
      stage="LOCAL"
      glossaryKey="f13_etf_crowding"
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Mengukur rasio nilai posisi opsi Put terhadap Call dan persentase kepemilikan manajer institusional (> $100M AUM) pada ETF utama. Rasio P/C ≤ 0.65 menandakan posisi Call padat (crowded/waspada, searah dengan Divergence)."
          : "Tracks institutional Put/Call dollar value ratios and ownership percentages across flagship ETFs from quarterly SEC Form 13F filings. P/C <= 0.65 flags crowded call positioning (cautious, aligned with Flow Divergence)."
      }
    >
      {items.length === 0 ? (
        <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu snapshot SEC Form 13F ETF crowding." : "Awaiting SEC Form 13F ETF crowding snapshot."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[4px] border border-border">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                <th className="px-2.5 py-1.5">ETF</th>
                <th className="px-2 py-1.5 text-right">P/C Ratio</th>
                {showPutCallCols && <th className="px-2 py-1.5 text-right">Put ($B)</th>}
                {showPutCallCols && <th className="px-2 py-1.5 text-right">Call ($B)</th>}
                {showTotalValCol && (
                  <th className="px-2 py-1.5 text-right">
                    {isId ? "Nilai 13F ($B)" : "13F Value ($B)"}
                  </th>
                )}
                <th className="px-2 py-1.5 text-right">{isId ? "Inst. Own" : "Inst. Own"}</th>
                <th className="px-2 py-1.5 text-right">{isId ? "Pemegang" : "Holders"}</th>
                <th className="px-2 py-1.5">{isId ? "Status" : "State"}</th>
                <th className="px-2 py-1.5 text-right">{isId ? "Laporan" : "Report"}</th>
              </tr>
            </thead>
            <tbody className="font-mono-num divide-y divide-border/60">
              {items.map((item) => {
                const totalValB = resolveF13TotalValB(item)
                return (
                  <tr key={`${item.symbol}-${item.report_date ?? ""}`}>
                    <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">{item.symbol}</td>
                    <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                      {isFiniteNum(item.put_call_ratio) ? `${item.put_call_ratio.toFixed(2)}x` : "—"}
                    </td>
                    {showPutCallCols && (
                      <td className="px-2 py-1.5 text-right text-[var(--semantic-loss)]">
                        {isFiniteNum(item.total_put_val_b) ? `$${item.total_put_val_b.toFixed(2)}B` : "—"}
                      </td>
                    )}
                    {showPutCallCols && (
                      <td className="px-2 py-1.5 text-right text-[var(--semantic-profit)]">
                        {isFiniteNum(item.total_call_val_b) ? `$${item.total_call_val_b.toFixed(2)}B` : "—"}
                      </td>
                    )}
                    {showTotalValCol && (
                      <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                        {isFiniteNum(totalValB) ? `$${totalValB.toFixed(2)}B` : "—"}
                      </td>
                    )}
                    <td className="px-2 py-1.5 text-right text-foreground">
                      {isFiniteNum(item.inst_ownership_pct) ? `${item.inst_ownership_pct.toFixed(1)}%` : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                      {isFiniteNum(item.holders_count) ? item.holders_count.toLocaleString("en-US") : "—"}
                    </td>
                    <td className="px-2 py-1.5">
                      {item.state ? (
                        <Badge variant={crowdVariant(item.state, item.put_call_ratio)}>
                          {humanizeFlowToken(item.state)}
                        </Badge>
                      ) : isFiniteNum(item.put_call_ratio) && item.put_call_ratio <= 0.65 ? (
                        <Badge variant="warn">{isId ? "Call Padat" : "Crowded Calls"}</Badge>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right text-[10px] text-[var(--ink-muted)]">
                      {item.report_date ?? "—"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </FunnelPanel>

      <FlowI101CorpSovEtfCard
        variant="etf"
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
      />
    </div>
  )
}

interface FmpEtfTrackerCardProps {
  readonly isId: boolean
  readonly tracker: FmpEtfTrackerPayload | null | undefined
  readonly asOfUtc?: string | null
}

export function FmpEtfTrackerCard({ isId, tracker, asOfUtc }: FmpEtfTrackerCardProps) {
  const [selectedClass, setSelectedClass] = useState<string>("ALL")

  const etfs = tracker?.etfs ?? []
  const shadow = tracker?.shadow_calibration ?? null
  const conc = tracker?.concentration ?? null

  const classes = useMemo(() => {
    const set = new Set<string>()
    for (const e of etfs) {
      if (e.asset_class) set.add(e.asset_class)
    }
    return ["ALL", ...Array.from(set).sort()]
  }, [etfs])

  const visibleEtfs = useMemo(() => {
    if (selectedClass === "ALL") return etfs
    return etfs.filter((e) => e.asset_class === selectedClass)
  }, [etfs, selectedClass])

  const shadowPct =
    isFiniteNum(shadow?.days_collected) && isFiniteNum(shadow?.target_days) && shadow.target_days > 0
      ? Math.min(100, Math.round((shadow.days_collected / shadow.target_days) * 100))
      : 0

  const etfCountTagId = etfs.length > 0 ? `${etfs.length} ETF` : "ETF"
  const etfCountTagEn = etfs.length > 0 ? `${etfs.length}-ETF` : "Multi-ETF"

  return (
    <FunnelPanel
      title={
        isId
          ? `Pelacak ${etfCountTagId} Lintas Aset, Arus Harian & Konsentrasi Top-10 SPY/QQQ`
          : `Cross-Asset ${etfCountTagEn} AUM & Flow Tracker + SPY/QQQ Top-10 Concentration`
      }
      stage="LOCAL"
      glossaryKey="etf_concentration_flows"
      asOfUtc={tracker?.as_of ?? asOfUtc}
      headerRight={
        shadow ? (
          <Badge variant={shadow.status === "READY" || shadow.status === "PASSED" ? "profit" : "warn"}>
            SLV Shadow {shadow.days_collected ?? 0}/{shadow.target_days ?? 14}d
            {shadow.target_date ? ` · ${shadow.target_date}` : ""}
          </Badge>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? `Menampilkan AUM, NAB, dan estimasi arus 1D/5D pada ${etfs.length > 0 ? `${etfs.length} ` : ""}ETF makro utama, status kalibrasi bayangan SLV 14 hari, serta porsi bobot 10 saham terbesar pada SPY dan QQQ.`
          : `Shows AUM, NAV, and 1D/5D estimated creation/redemption flows across ${etfs.length > 0 ? `${etfs.length} ` : ""}macro ETFs, the 14-day SLV shadow calibration status, and SPY/QQQ Top-10 holding weights.`
      }
    >
      {!tracker || (etfs.length === 0 && !conc && !shadow) ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu snapshot pelacak ETF lintas aset & konsentrasi indeks." : "Awaiting cross-asset ETF flow & concentration snapshot."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {shadow && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/50 px-3 py-2">
              <div className="space-y-0.5">
                <div className="font-mono-num text-[10px] font-semibold text-foreground uppercase">
                  {isId ? "Kalibrasi Bayangan SLV 14-Hari" : "14-Day SLV Shadow Calibration"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Status: {humanizeFlowToken(shadow.status ?? "COLLECTING")}
                  {shadow.target_date ? ` · Target: ${shadow.target_date}` : ""}
                  {isFiniteNum(shadow.slv_divergence_pct)
                    ? ` · Divergence ${shadow.slv_divergence_pct.toFixed(2)}%`
                    : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-28 overflow-hidden rounded-full bg-background">
                  <div
                    className="h-full rounded-full bg-[var(--accent-phi)]"
                    style={{ width: `${shadowPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] font-semibold text-foreground">
                  {shadow.days_collected ?? 0}/{shadow.target_days ?? 14}d
                </span>
              </div>
            </div>
          )}

          {conc && (isFiniteNum(conc.spy_top10_pct) || isFiniteNum(conc.qqq_top10_pct)) && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[
                {
                  label: "SPY Top-10 Concentration",
                  pct: conc.spy_top10_pct,
                  total: conc.spy_holdings_count,
                  rows: conc.spy_top10 ?? []
                },
                {
                  label: "QQQ Top-10 Concentration",
                  pct: conc.qqq_top10_pct,
                  total: conc.qqq_holdings_count,
                  rows: conc.qqq_top10 ?? []
                }
              ].map((item) => (
                <div key={item.label} className="rounded-[4px] border border-border bg-secondary p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-semibold text-foreground uppercase">
                      {item.label}
                    </span>
                    <span className="font-mono-num text-sm font-semibold text-[var(--accent-phi)]">
                      {isFiniteNum(item.pct) ? `${item.pct.toFixed(1)}%` : "—"}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-[var(--accent-phi)]"
                      style={{ width: `${Math.min(100, Math.max(0, item.pct ?? 0))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1 font-mono-num text-[9px] text-[var(--ink-secondary)]">
                    {item.rows.slice(0, 5).map((h) => (
                      <span key={h.asset} className="rounded-[2px] bg-background/70 px-1.5 py-0.5">
                        {h.asset} {isFiniteNum(h.weight_pct) ? `${h.weight_pct.toFixed(1)}%` : ""}
                      </span>
                    ))}
                    {isFiniteNum(item.total) && (
                      <span className="ml-auto text-[var(--ink-muted)]">{item.total} holdings</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {etfs.length > 0 && (
            <div className="space-y-2">
              {classes.length > 2 && (
                <div className="flex flex-wrap items-center gap-1">
                  {classes.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setSelectedClass(cls)}
                      className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] px-2.5 py-0.5 text-[10px] sm:min-h-6"
                      style={{
                        background: selectedClass === cls ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                        color: selectedClass === cls ? "var(--accent-phi)" : "var(--ink-secondary)"
                      }}
                    >
                      {cls === "ALL" ? (isId ? "Semua" : "All") : humanizeFlowToken(cls)}
                    </button>
                  ))}
                </div>
              )}

              <div className="max-h-72 overflow-auto rounded-[4px] border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-secondary">
                    <tr className="border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-2.5 py-1.5">ETF</th>
                      <th className="px-2 py-1.5">{isId ? "Kelas" : "Class"}</th>
                      <th className="px-2 py-1.5 text-right">AUM ($B)</th>
                      <th className="px-2 py-1.5 text-right">NAV</th>
                      <th className="px-2 py-1.5 text-right">1D ($M)</th>
                      <th className="px-2 py-1.5 text-right">5D ($M)</th>
                      <th className="px-2 py-1.5 text-right">ER</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60">
                    {visibleEtfs.map((e) => (
                      <tr key={e.symbol}>
                        <td className="px-2.5 py-1.5">
                          <div className="flex min-w-0 items-baseline gap-1.5">
                            <span className="shrink-0 font-semibold text-[var(--accent-phi)]">{e.symbol}</span>
                            {resolveFriendlyEtfName(e.symbol, e.name) && (
                              <span
                                title={resolveFriendlyEtfName(e.symbol, e.name)}
                                className="hidden max-w-[220px] truncate font-sans text-[10px] text-[var(--ink-muted)] sm:inline-block lg:max-w-[300px]"
                              >
                                {resolveFriendlyEtfName(e.symbol, e.name)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-1.5 text-[10px] text-[var(--ink-secondary)]">
                          {e.asset_class ? humanizeFlowToken(e.asset_class) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                          {isFiniteNum(e.aum_b) ? `$${e.aum_b.toFixed(1)}B` : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                          {isFiniteNum(e.nav) ? `$${e.nav.toFixed(2)}` : "—"}
                        </td>
                        <td
                          className="px-2 py-1.5 text-right"
                          style={{
                            color: isFiniteNum(e.flow_1d_musd)
                              ? e.flow_1d_musd === 0
                                ? "var(--ink-secondary)"
                                : e.flow_1d_musd > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                              : "var(--ink-muted)"
                          }}
                        >
                          {fmtSigned(e.flow_1d_musd, 1)}
                        </td>
                        <td
                          className="px-2 py-1.5 text-right font-semibold"
                          style={{
                            color: isFiniteNum(e.flow_5d_musd)
                              ? e.flow_5d_musd === 0
                                ? "var(--ink-secondary)"
                                : e.flow_5d_musd > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                              : "var(--ink-muted)"
                          }}
                        >
                          {fmtSigned(e.flow_5d_musd, 1)}
                        </td>
                        <td className="px-2 py-1.5 text-right text-[10px] text-[var(--ink-muted)]">
                          {isFiniteNum(e.expense_ratio) ? `${e.expense_ratio.toFixed(2)}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
