import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { ChartBar, Pulse, Target } from "@phosphor-icons/react"
import type { QuantWalkforwardAuditBundle, QuantWalkforwardHorizonMetrics } from "@/lib/api"
import { buildWalkForwardReceipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { orderQuantAssets } from "./quantUiHelpers"

type AuditWindowKey = "30D" | "90D" | "252D"
type AuditHorizonKey = "5D" | "20D"
type CostTierKey = "gross" | "5bp" | "10bp" | "25bp"

function isLowSampleAudit(m: QuantWalkforwardHorizonMetrics | undefined): boolean {
  if (!m) return true
  if (m.lowSample === true) return true
  if (m.nSignals < 15) return true
  return (
    m.grossSharpe === null &&
    m.netSharpe5bp === null &&
    m.netSharpe10bp === null &&
    m.netSharpe25bp === null &&
    (m.sharpe === undefined || m.sharpe === null)
  )
}

function pickSharpeByTier(m: QuantWalkforwardHorizonMetrics, tier: CostTierKey): number | null {
  if (isLowSampleAudit(m)) return null
  if (tier === "5bp") return m.netSharpe5bp
  if (tier === "10bp") return m.netSharpe10bp
  if (tier === "25bp") return m.netSharpe25bp
  return m.grossSharpe ?? m.sharpe ?? null
}

function formatEffectiveBets(m: QuantWalkforwardHorizonMetrics | undefined, isId: boolean): string | null {
  const val = m?.effectiveIndependentBets
  if (typeof val !== "number" || !Number.isFinite(val)) return null
  const formatted = val.toFixed(1).replace(/\.0$/, "")
  return isId ? `~${formatted} periode indep.` : `~${formatted} indep. periods`
}

function renderLowSampleBadge(isId: boolean, isExplicitLowSample: boolean) {
  return (
    <span className="inline-flex whitespace-nowrap rounded-[3px] border border-border bg-secondary/50 px-1.5 py-0.5 text-[9px] font-medium text-[var(--ink-muted)]">
      {isExplicitLowSample
        ? isId
          ? "N/A (<6 periode)"
          : "N/A (<6 periods)"
        : "N/A (<15)"}
    </span>
  )
}

function renderSharpeCell(
  val: number | null | undefined,
  lowSample: boolean,
  isExplicitLowSample: boolean,
  isId: boolean
) {
  if (isExplicitLowSample || lowSample || val === null || val === undefined) {
    return renderLowSampleBadge(isId, isExplicitLowSample)
  }
  return formatSigned(val, 2)
}

function renderHitRateCell(
  val: number | null | undefined,
  lowSample: boolean,
  isExplicitLowSample: boolean,
  isId: boolean
) {
  if (isExplicitLowSample || lowSample) {
    return renderLowSampleBadge(isId, isExplicitLowSample)
  }
  return val !== null && val !== undefined ? `${formatNumber(val, 1)}%` : "-"
}

function resolveSliceStatus(
  liveSharpe: number | null,
  baseSharpe: number | null | undefined,
  lowSample: boolean,
  isExplicitLowSample: boolean
): "OUTPERFORMING" | "UNDERPERFORMING" | "IN_LINE" | "LOW_SAMPLE" {
  if (isExplicitLowSample || lowSample || liveSharpe === null) return "LOW_SAMPLE"
  if (typeof baseSharpe === "number" && Number.isFinite(baseSharpe)) {
    const delta = liveSharpe - baseSharpe
    if (delta >= 0.25) return "OUTPERFORMING"
    if (delta <= -0.25) return "UNDERPERFORMING"
    return "IN_LINE"
  }
  if (liveSharpe >= 0.35) return "OUTPERFORMING"
  if (liveSharpe <= -0.15) return "UNDERPERFORMING"
  return "IN_LINE"
}

function renderIcCell(
  val: number | null | undefined,
  isExplicitLowSample: boolean,
  isId: boolean
) {
  if (isExplicitLowSample) {
    return renderLowSampleBadge(isId, true)
  }
  return val !== null && val !== undefined ? formatSigned(val, 3) : "-"
}

function statusBadgeVariant(status: string): "profit" | "loss" | "phi" | "secondary" {
  if (status === "OUTPERFORMING") return "profit"
  if (status === "UNDERPERFORMING") return "loss"
  if (status === "IN_LINE") return "phi"
  return "secondary"
}

function formatAuditStatus(status: string, isId: boolean): string {
  if (status === "OUTPERFORMING") return isId ? "Unggul" : "Outperforming"
  if (status === "UNDERPERFORMING") return isId ? "Di Bawah Baseline" : "Decay Watch"
  if (status === "IN_LINE") return isId ? "Sesuai Baseline" : "In-Line"
  return isId ? "Sampel Minim" : "Low Sample"
}

export interface QuantWalkForwardCardProps {
  readonly audit: QuantWalkforwardAuditBundle | null
  readonly isPending: boolean
  readonly isId: boolean
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function QuantWalkForwardCard({
  audit,
  isPending,
  isId,
  onOpenAssetDeepDive
}: QuantWalkForwardCardProps) {
  const [auditWindow, setAuditWindow] = useState<AuditWindowKey>("252D")
  const [auditHorizon, setAuditHorizon] = useState<AuditHorizonKey>("20D")
  const [costTier, setCostTier] = useState<CostTierKey>("10bp")

  const regimeAuditRows = useMemo(() => {
    if (!audit?.regime) return []
    return Object.entries(audit.regime).map(([sym, entry]) => ({
      symbol: sym,
      metrics: entry?.windows?.[auditWindow]?.[auditHorizon],
      baseline: entry?.baseline1973_2026,
      vsBaseline: entry?.vsBaseline
    }))
  }, [audit, auditWindow, auditHorizon])

  const assetAuditRows = useMemo(() => {
    if (!audit?.assets) return []
    const ordered = orderQuantAssets(Object.keys(audit.assets))
    return ordered
      .map((sym) => {
        const entry = audit.assets[sym]
        if (!entry) return null
        return {
          symbol: sym,
          group: entry.group,
          metrics: entry.windows?.[auditWindow]?.[auditHorizon],
          baseline: entry.baseline1973_2026,
          vsBaseline: entry.vsBaseline
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
  }, [audit, auditWindow, auditHorizon])

  const sharpeCompareData = useMemo(
    () =>
      assetAuditRows.map((row) => ({
        symbol: row.symbol,
        liveSharpe: row.metrics ? pickSharpeByTier(row.metrics, costTier) : null,
        baselineSharpe:
          auditHorizon === "5D"
            ? (row.baseline?.sharpe5d ?? null)
            : (row.baseline?.sharpe20d ?? null)
      })),
    [assetAuditRows, costTier, auditHorizon]
  )

  return (
    <Card className="min-w-0 max-w-full overflow-hidden">
      <CardHeader className="min-w-0">
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2">
            <Target size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId ? "Audit Sinyal Live " : "Live "}
              <GlossaryTerm termKey="walk_forward_ic_sharpe" label="Walk-Forward" />
              {isId ? " & Pelacak Peluruhan (Decay)" : " Signal Audit & Decay Tracker"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Bandingkan IC Spearman, tingkat akurasi, dan Sharpe bersih setelah biaya transaksi (5/10/25 bps) terhadap tolok ukur PIT 1973–2026."
              : "Tracks realized Spearman IC, hit-rate, and gross vs net-of-cost Sharpe (5/10/25 bps) against 1973–2026 historical baselines."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-[36px]">
          {audit && (
            <AuditMathButton
              receipt={buildWalkForwardReceipt({
                asOf: audit.as_of ?? "—",
                window: auditWindow,
                horizon: auditHorizon,
                costModel: audit.costModel ?? "BPS_TIER",
                regime: audit.regime ?? {},
                assets: audit.assets ?? {}
              })}
            />
          )}
          <AuditExportMenu
            title={`Walk-Forward Audit (${auditWindow} · ${auditHorizon})`}
            formula="NetSharpe = (mean(r_net) / sqrt(LRV_NW_Bartlett(r_net, lag=H-1))) * sqrt(252)"
            csvFilename={`arkwatch-walkforward-${auditWindow}-${auditHorizon}.csv`}
            csvHeaders={["symbol", "window", "horizon", "n_signals", "ic", "hit_rate", "gross_sharpe", "net_5bp", "net_10bp", "net_25bp"]}
            csvRows={assetAuditRows.map((r) => [
              r.symbol,
              auditWindow,
              auditHorizon,
              r.metrics?.nSignals ?? 0,
              r.metrics?.ic ?? "",
              r.metrics?.hitRate ?? "",
              r.metrics?.grossSharpe ?? "",
              r.metrics?.netSharpe5bp ?? "",
              r.metrics?.netSharpe10bp ?? "",
              r.metrics?.netSharpe25bp ?? ""
            ])}
            ledgerKind="walkforward"
          />
          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            {(["30D", "90D", "252D"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setAuditWindow(w)}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[11px] font-medium transition-colors",
                  auditWindow === w
                    ? "bg-card text-[var(--accent-phi)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {w}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            {(["5D", "20D"] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setAuditHorizon(h)}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                  auditHorizon === h
                    ? "bg-card text-[var(--accent-phi)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {h}
              </button>
            ))}
          </div>

          <select
            value={costTier}
            onChange={(e) => setCostTier(e.target.value as CostTierKey)}
            aria-label={isId ? "Pilih biaya transaksi" : "Select transaction cost tier"}
            className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
          >
            <option value="gross">{isId ? "Sharpe Kotor (0 bps)" : "Gross Sharpe (0 bps)"}</option>
            <option value="5bp">{isId ? "Sharpe Bersih (−5 bps)" : "Net Sharpe (−5 bps)"}</option>
            <option value="10bp">{isId ? "Sharpe Bersih (−10 bps)" : "Net Sharpe (−10 bps)"}</option>
            <option value="25bp">{isId ? "Sharpe Bersih (−25 bps)" : "Net Sharpe (−25 bps)"}</option>
          </select>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-5">
        {isPending ? (
          <Skeleton className="h-80 w-full" />
        ) : !audit ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Data audit sinyal walk-forward belum tersedia."
              : "Walk-forward signal audit data is not yet available."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Total Baris Buku Sinyal" : "Total Ledger Records"}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {(audit.ledger?.totalRows ?? 0).toLocaleString("en-US")}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Sinyal Live vs Replay Historis" : "Live Emit vs Historical Replay"}
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {(audit.ledger?.liveEmitRows ?? 0).toLocaleString("en-US")} /{" "}
                  {(audit.ledger?.pitBackfillRows ?? 0).toLocaleString("en-US")}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Rentang Audit" : "Audit Coverage"}
                </div>
                <div className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                  {audit.ledger?.dateRange
                    ? `${audit.ledger.dateRange[0]} → ${audit.ledger.dateRange[1]}`
                    : "-"}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Evaluasi Aktif" : "Active Slice"}
                </div>
                <div className="font-mono-num mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--accent-phi)]">
                  <span>
                    {auditWindow} · {auditHorizon} · {costTier.toUpperCase()}
                  </span>
                  {(auditWindow === "90D" || auditWindow === "252D") && (
                    <Badge variant="outline" className="text-[9px]">
                      Newey–West HAC
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Pulse size={14} className="text-[var(--accent-phi)]" />
                <span>
                  {isId
                    ? "Audit Kompas Rezim Utama (5 Aset Acuan)"
                    : "Master Compass Regime Audit (5 Benchmark Markets)"}
                </span>
              </div>
              <div className="w-full max-w-full overflow-x-auto rounded-[6px] border border-border">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-secondary)] uppercase">
                      <th className="px-2 py-1.5 text-left whitespace-nowrap">{isId ? "Aset" : "Asset"}</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">n Sig</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">IC</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Hit%</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Gross</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">5bp</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">10bp</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">25bp</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Base</th>
                      <th className="px-2 py-1.5 text-right whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                    {regimeAuditRows.map((row) => {
                      const m = row.metrics
                      const explicitLow = m?.lowSample === true
                      const lowN = isLowSampleAudit(m)
                      const effBets = formatEffectiveBets(m, isId)
                      const bSh =
                        auditHorizon === "5D"
                          ? (row.baseline?.sharpe5d ?? row.baseline?.sharpe20d)
                          : row.baseline?.sharpe20d
                      const chosenLive = m ? pickSharpeByTier(m, costTier) : null
                      const effectiveStatus = resolveSliceStatus(chosenLive, bSh, lowN, explicitLow)
                      return (
                        <tr key={row.symbol} className="hover:bg-secondary/35">
                          <td className="px-2 py-1.5 font-semibold whitespace-nowrap text-foreground">{row.symbol}</td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            <div>{m?.nSignals ?? 0}</div>
                            {effBets && (
                              <div className="text-[9px] text-[var(--ink-muted)]">{effBets}</div>
                            )}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-foreground">
                            {renderIcCell(m?.ic, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-foreground">
                            {renderHitRateCell(m?.hitRate, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-semibold whitespace-nowrap text-foreground">
                            {renderSharpeCell(m?.grossSharpe ?? m?.sharpe, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            {renderSharpeCell(m?.netSharpe5bp, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            {renderSharpeCell(m?.netSharpe10bp, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            {renderSharpeCell(m?.netSharpe25bp, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--accent-phi)]">
                            {typeof bSh === "number" ? formatSigned(bSh, 2) : "-"}
                          </td>
                          <td className="px-2 py-1.5 text-right whitespace-nowrap">
                            <Badge variant={statusBadgeVariant(effectiveStatus)}>
                              {formatAuditStatus(effectiveStatus, isId)}
                            </Badge>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <ChartBar size={14} className="text-[var(--accent-phi)]" />
                <span>
                  {isId
                    ? `Perbandingan Sharpe Live (${costTier.toUpperCase()}) vs Baseline PIT 1973–2026 (${assetAuditRows.length} Aset)`
                    : `Live Sharpe (${costTier.toUpperCase()}) vs 1973–2026 PIT Baseline Across ${assetAuditRows.length} Assets`}
                </span>
              </div>
              <div className="w-full max-w-full overflow-x-auto rounded-[6px] border border-border bg-card p-2">
                <div
                  className="h-64"
                  style={{ minWidth: Math.max(640, sharpeCompareData.length * 32) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sharpeCompareData} margin={{ top: 8, right: 10, left: -12, bottom: 24 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="symbol"
                        interval={0}
                        angle={-35}
                        textAnchor="end"
                        height={48}
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                      />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? formatSigned(v, 2) : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_BAR_CURSOR}
                      />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar
                        dataKey="liveSharpe"
                        name={isId ? `Live (${costTier})` : `Live (${costTier})`}
                        fill="var(--accent-phi)"
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="baselineSharpe"
                        name="PIT 1973–2026"
                        fill="var(--ink-muted)"
                        fillOpacity={0.45}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="w-full max-w-full overflow-x-auto rounded-[6px] border border-border">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-secondary)] uppercase">
                      <th className="px-2 py-1.5 text-left whitespace-nowrap">{isId ? "Aset" : "Asset"}</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">n Sig</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">IC</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Hit%</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Gross</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">5bp</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">10bp</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">25bp</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Base</th>
                      <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Δ Sh</th>
                      <th className="px-2 py-1.5 text-right whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                    {assetAuditRows.map((row) => {
                      const m = row.metrics
                      const explicitLow = m?.lowSample === true
                      const lowN = isLowSampleAudit(m)
                      const effBets = formatEffectiveBets(m, isId)
                      const baseSh =
                        auditHorizon === "5D"
                          ? row.baseline?.sharpe5d
                          : row.baseline?.sharpe20d
                      const chosenLive = m ? pickSharpeByTier(m, costTier) : null
                      const delta =
                        !explicitLow && !lowN && chosenLive !== null && typeof baseSh === "number"
                          ? chosenLive - baseSh
                          : null
                      const effectiveStatus = resolveSliceStatus(chosenLive, baseSh, lowN, explicitLow)
                      return (
                        <tr key={row.symbol} className="hover:bg-secondary/35">
                          <td className="px-2 py-1.5 font-semibold whitespace-nowrap text-foreground">
                            <button
                              type="button"
                              onClick={() => onOpenAssetDeepDive(row.symbol)}
                              className="cursor-pointer hover:text-[var(--accent-phi)] hover:underline"
                            >
                              {row.symbol}
                            </button>
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            <div>{m?.nSignals ?? 0}</div>
                            {effBets && (
                              <div className="text-[9px] text-[var(--ink-muted)]">{effBets}</div>
                            )}
                          </td>
                          <td
                            className="px-1.5 py-1.5 text-right whitespace-nowrap"
                            style={{
                              color:
                                !explicitLow && m?.ic !== null && m?.ic !== undefined
                                  ? m.ic > 0
                                    ? "var(--semantic-profit)"
                                    : m.ic < 0
                                      ? "var(--semantic-loss)"
                                      : "var(--ink-secondary)"
                                  : "var(--ink-muted)"
                            }}
                          >
                            {renderIcCell(m?.ic, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-foreground">
                            {renderHitRateCell(m?.hitRate, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-semibold whitespace-nowrap text-foreground">
                            {renderSharpeCell(m?.grossSharpe ?? m?.sharpe, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            {renderSharpeCell(m?.netSharpe5bp, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            {renderSharpeCell(m?.netSharpe10bp, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                            {renderSharpeCell(m?.netSharpe25bp, lowN, explicitLow, isId)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right whitespace-nowrap text-[var(--accent-phi)]">
                            {typeof baseSh === "number" ? formatSigned(baseSh, 2) : "-"}
                          </td>
                          <td
                            className="px-1.5 py-1.5 text-right font-semibold whitespace-nowrap"
                            style={{
                              color:
                                delta !== null
                                  ? delta > 0
                                    ? "var(--semantic-profit)"
                                    : delta < 0
                                      ? "var(--semantic-loss)"
                                      : "var(--ink-secondary)"
                                  : "var(--ink-muted)"
                            }}
                          >
                            {delta !== null ? formatSigned(delta, 2) : "-"}
                          </td>
                          <td className="px-2 py-1.5 text-right whitespace-nowrap">
                            <Badge variant={statusBadgeVariant(effectiveStatus)}>
                              {formatAuditStatus(effectiveStatus, isId)}
                            </Badge>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
