import { useMemo } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { Warning } from "@phosphor-icons/react"
import type { RegimeAnalogueMetric } from "@phark/shared"
import type { WatchQuantAnaloguesResponse } from "@/lib/api"
import type { CalculationReceiptData } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { getQuadrantBadgeVariant, orderQuantAssets, PILLAR_META } from "./quantUiHelpers"

function hasAnyForwardReturn(match: {
  readonly fwd5?: Readonly<Record<string, number | null>>
  readonly fwd20?: Readonly<Record<string, number | null>>
  readonly fwd60?: Readonly<Record<string, number | null>>
}): boolean {
  const buckets = [match.fwd5, match.fwd20, match.fwd60]
  for (const b of buckets) {
    if (!b) continue
    for (const v of Object.values(b)) {
      if (typeof v === "number" && Number.isFinite(v)) return true
    }
  }
  return false
}

export interface QuantAnaloguesResultsProps {
  readonly data: WatchQuantAnaloguesResponse | undefined
  readonly isPending: boolean
  readonly isError: boolean
  readonly analogueAsset: string
  readonly metric: RegimeAnalogueMetric
  readonly minGapDays: number
  readonly isId: boolean
  readonly onSelectAsset: (symbol: string) => void
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function QuantAnaloguesResults({
  data,
  isPending,
  isError,
  analogueAsset,
  metric,
  minGapDays,
  isId,
  onSelectAsset,
  onOpenAssetDeepDive
}: QuantAnaloguesResultsProps) {
  const fanChartData = useMemo(() => {
    const summary = data?.forwardSummary[analogueAsset]
    const rawFan = summary?.fan ?? data?.primaryFan ?? []
    return rawFan.map((pt) => ({
      horizon: pt.horizonDays === 0 ? "T+0" : `T+${pt.horizonDays}D`,
      outerBand:
        pt.p10 !== null && pt.p90 !== null ? ([pt.p10, pt.p90] as const) : undefined,
      iqrBand:
        pt.p25 !== null && pt.p75 !== null ? ([pt.p25, pt.p75] as const) : undefined,
      median: pt.median,
      mean: pt.mean,
      p10: pt.p10,
      p90: pt.p90
    }))
  }, [data, analogueAsset])

  const validAnalogues = useMemo(
    () => (data?.analogues ?? []).filter((m) => hasAnyForwardReturn(m)),
    [data?.analogues]
  )

  const forwardRows = useMemo(() => {
    const summary = data?.forwardSummary ?? {}
    const orderedAll = orderQuantAssets(Object.keys(summary))
    const orderedSyms = [
      analogueAsset,
      ...orderedAll.filter((s) => s !== analogueAsset)
    ]
    return orderedSyms
      .filter((sym) => Boolean(summary[sym]))
      .map((sym) => ({
        symbol: sym,
        stats: summary[sym]!
      }))
  }, [data, analogueAsset])

  const focusSummary = data?.forwardSummary[analogueAsset]
  const focusN20 = focusSummary?.fwd20.n ?? 0
  const focusN60 = focusSummary?.fwd60.n ?? 0
  const focusLowSample = focusN20 < 5 || focusN60 < 5

  const analogueReceipt = useMemo<CalculationReceiptData | null>(() => {
    if (!data || validAnalogues.length === 0) return null
    const f20 = focusSummary?.fwd20
    const f60 = focusSummary?.fwd60
    return {
      id: `quant-analogues-${analogueAsset}-${metric}`,
      title: `Historical Regime Analogues · ${analogueAsset}`,
      subtitle: `${metric.toUpperCase()} · Top-${validAnalogues.length} (Gap ≥ ${minGapDays}D · Archive ${data.archiveCount})`,
      headlineValue: `20D Med ${f20?.median !== null && f20?.median !== undefined ? `${formatSigned(f20.median, 2)}%` : "—"} (n=${focusN20})`,
      asOf: validAnalogues[0]?.ts ?? "latest",
      formula:
        metric === "mahalanobis"
          ? "d_M(z, z_t) = sqrt((z - z_t)' Sigma^-1 (z - z_t)); forward stats over non-overlapping episodes"
          : metric === "cosine"
            ? "cos(z, z_t) = (z · z_t) / (||z|| ||z_t||); forward stats over non-overlapping episodes"
            : "RBP Relevance = Similarity(z, z_t) + Informativeness(z, z_t); forward stats over non-overlapping episodes",
      params: [
        { label: "Focus Asset", value: analogueAsset },
        { label: "Metric", value: metric.toUpperCase() },
        { label: "Min Gap", value: `${minGapDays}D` },
        { label: "Asset Sample n (20D/60D)", value: `${focusN20} / ${focusN60} (of ${validAnalogues.length} matched)` }
      ],
      steps: validAnalogues.slice(0, 10).map((m, idx) => ({
        label: `#${idx + 1} ${m.ts}${m.quadrant ? ` · ${m.quadrant}` : ""}`,
        rawValue:
          metric === "mahalanobis"
            ? `Dist ${formatNumber(m.distance, 2)}`
            : `Score ${formatSigned(m.score, 2)}`,
        transformed: `Cos ${formatSigned(m.cosine, 2)}`,
        contribution:
          typeof m.fwd20[analogueAsset] === "number"
            ? `20D ${formatSigned(m.fwd20[analogueAsset], 2)}%`
            : "20D —",
        asOf: m.ts
      })),
      notes: [
        focusLowSample
          ? `Low sample warning: ${analogueAsset} has n=${focusN20} (20D) and n=${focusN60} (60D) valid observations across ${validAnalogues.length} matched episodes (n < 5).`
          : `Sample coverage verified: ${analogueAsset} has n=${focusN20} (20D) and n=${focusN60} (60D) valid observations.`,
        f60?.median !== null && f60?.median !== undefined
          ? `60D Median: ${formatSigned(f60.median, 2)}%, Hit Rate: ${f60.hitRate !== null ? `${formatNumber(f60.hitRate, 0)}%` : "—"}.`
          : "60D median unavailable for current asset history."
      ],
      exportSeriesIds: [`PRICE:${analogueAsset}`, "SIGNAL:REGIME_SCORE"]
    }
  }, [data, validAnalogues, focusSummary, analogueAsset, metric, minGapDays, focusN20, focusN60, focusLowSample])

  if (isPending) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] p-4 text-xs text-[var(--semantic-loss)]">
        {isId
          ? "Gagal memuat hasil pencarian analog rezim. Coba ulangi beberapa saat lagi."
          : "Failed to run regime analogue query. Please retry in a moment."}
      </div>
    )
  }

  if (!data?.archiveAvailable || validAnalogues.length === 0) {
    return (
      <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Arsip rezim historis 1973–2026 belum tersedia atau tidak ada episode yang cocok dengan filter."
          : "The 1973–2026 historical regime archive is not populated yet or returned no matching episodes."}
      </div>
    )
  }

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 max-w-full space-y-2 rounded-[6px] border border-border bg-card p-3.5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-foreground">
                {isId
                  ? `Kipas Return Forward · ${analogueAsset}`
                  : `Forward Return Fan (t=0 Rebased) · ${analogueAsset}`}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                P10–P90 · IQR (P25–P75) · Median · Mean ·{" "}
                <strong className={focusLowSample ? "text-[var(--semantic-warn)]" : "text-foreground"}>
                  n={focusN20} (20D) / {focusN60} (60D)
                </strong>{" "}
                ({isId ? `dari ${validAnalogues.length} episode cocok` : `of ${validAnalogues.length} matched`})
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="phi">
                {isId ? "Arsip" : "Archive"}: {data.archiveCount}
              </Badge>
              {analogueReceipt && <AuditMathButton receipt={analogueReceipt} />}
              <AuditExportMenu
                title={`Historical Analogues ${analogueAsset} (${metric.toUpperCase()})`}
                formula={`${metric.toUpperCase()} top-${validAnalogues.length} non-overlapping (gap >= ${minGapDays}D)`}
                csvFilename={`arkwatch-analogues-${analogueAsset}-${metric}.csv`}
                csvHeaders={["rank", "date", "quadrant", "score", "distance", "cosine", "fwd5_pct", "fwd20_pct", "fwd60_pct"]}
                csvRows={validAnalogues.map((m, idx) => [
                  idx + 1,
                  m.ts,
                  m.quadrant ?? "",
                  m.score,
                  m.distance,
                  m.cosine,
                  m.fwd5[analogueAsset] ?? "",
                  m.fwd20[analogueAsset] ?? "",
                  m.fwd60[analogueAsset] ?? ""
                ])}
                seriesIds={[`PRICE:${analogueAsset}`, "SIGNAL:REGIME_SCORE"]}
              />
            </div>
          </div>

          {focusLowSample && (
            <div className="flex items-start gap-2 rounded-[5px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)] px-2.5 py-1.5 text-[11px] leading-snug text-[var(--semantic-warn)]">
              <Warning size={14} className="mt-0.5 shrink-0" />
              <span>
                {isId
                  ? `Sampel tipis untuk ${analogueAsset}: hanya n=${focusN20} (20D) dan n=${focusN60} (60D) dari ${validAnalogues.length} episode cocok yang memiliki histori harga (n < 5). Gunakan pita persentil secara hati-hati.`
                  : `Low sample caveat for ${analogueAsset}: only n=${focusN20} (20D) and n=${focusN60} (60D) of ${validAnalogues.length} matched episodes have price history (n < 5). Treat percentile bands as illustrative.`}
              </span>
            </div>
          )}

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={fanChartData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="horizon" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  width={46}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val) =>
                        typeof val === "number" ? `${formatSigned(val, 2)}%` : String(val)
                      }
                    />
                  }
                  cursor={RECHARTS_LINE_CURSOR}
                />
                <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="outerBand"
                  name="P10–P90"
                  stroke="none"
                  fill="var(--accent-phi)"
                  fillOpacity={0.14}
                  tooltipType="none"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="iqrBand"
                  name="P25–P75"
                  stroke="none"
                  fill="var(--accent-phi)"
                  fillOpacity={0.28}
                  tooltipType="none"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="p90"
                  name="P90"
                  stroke="var(--semantic-profit)"
                  strokeDasharray="2 3"
                  strokeWidth={1.2}
                  dot={{ r: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="p10"
                  name="P10"
                  stroke="var(--semantic-loss)"
                  strokeDasharray="2 3"
                  strokeWidth={1.2}
                  dot={{ r: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="median"
                  name="Median"
                  stroke="var(--accent-phi)"
                  strokeWidth={2.4}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="mean"
                  name={isId ? "Rata-rata" : "Mean"}
                  stroke="var(--ink-primary)"
                  strokeDasharray="4 3"
                  strokeWidth={1.4}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 max-w-full space-y-2 rounded-[6px] border border-border bg-card p-3.5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-foreground">
              {isId
                ? "Distribusi Return Forward Lintas Aset (5D / 20D / 60D)"
                : "Forward Return Distribution Across Assets (5D / 20D / 60D)"}
            </div>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              Median · IQR · Hit% · <GlossaryTerm termKey="cvar_expected_shortfall" label="CVaR 5%" />
            </span>
          </div>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-xs">
              <thead>
                <tr className="font-mono-num border-b border-border text-left text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="py-1.5 pr-1.5 whitespace-nowrap">{isId ? "Aset" : "Asset"}</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">n (20D/60D)</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">5D Med</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">20D Med</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">20D IQR</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">20D Hit%</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">20D CVaR5</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">60D Med</th>
                  <th className="py-1.5 pl-1.5 text-right whitespace-nowrap">60D Hit%</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {forwardRows.map(({ symbol, stats }) => {
                  const isPrimary = symbol === analogueAsset
                  const f5 = stats.fwd5
                  const f20 = stats.fwd20
                  const f60 = stats.fwd60
                  const rowLowN = f20.n < 5 || f60.n < 5
                  return (
                    <tr
                      key={symbol}
                      tabIndex={0}
                      role="button"
                      onClick={() => onSelectAsset(symbol)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          onSelectAsset(symbol)
                        }
                      }}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]",
                        isPrimary && "bg-[var(--accent-phi-soft)]/35"
                      )}
                    >
                      <td className="py-1.5 pr-2 font-semibold text-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{symbol}</span>
                          {isPrimary && (
                            <span className="rounded-[2px] bg-[var(--accent-phi)] px-1 text-[9px] text-primary-foreground">
                              FOCUS
                            </span>
                          )}
                        </span>
                      </td>
                      <td
                        className={cn(
                          "px-1.5 py-1.5 text-right text-[10px] whitespace-nowrap",
                          rowLowN ? "font-semibold text-[var(--semantic-warn)]" : "text-[var(--ink-secondary)]"
                        )}
                        title={
                          rowLowN
                            ? isId
                              ? `Sampel tipis (n < 5): 20D n=${f20.n}, 60D n=${f60.n}`
                              : `Low sample (n < 5): 20D n=${f20.n}, 60D n=${f60.n}`
                            : `20D n=${f20.n}, 60D n=${f60.n}`
                        }
                      >
                        {f20.n}/{f60.n}
                        {rowLowN ? " !" : ""}
                      </td>
                      <td
                        className="px-2 py-1.5 text-right"
                        style={{
                          color:
                            f5.median === null
                              ? "var(--ink-muted)"
                              : f5.median > 0
                                ? "var(--semantic-profit)"
                                : f5.median < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                        }}
                      >
                        {f5.median !== null ? `${formatSigned(f5.median, 2)}%` : "—"}
                      </td>
                      <td
                        className="px-2 py-1.5 text-right font-semibold"
                        style={{
                          color:
                            f20.median === null
                              ? "var(--ink-muted)"
                              : f20.median > 0
                                ? "var(--semantic-profit)"
                                : f20.median < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                        }}
                      >
                        {f20.median !== null ? `${formatSigned(f20.median, 2)}%` : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                        {f20.iqr !== null ? `${formatNumber(f20.iqr, 2)}%` : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right text-foreground">
                        {f20.hitRate !== null ? `${formatNumber(f20.hitRate, 0)}%` : "—"}
                      </td>
                      <td
                        className="px-2 py-1.5 text-right font-semibold"
                        style={{
                          color:
                            f20.cvar5 === null
                              ? "var(--ink-muted)"
                              : f20.cvar5 < 0
                                ? "var(--semantic-loss)"
                                : f20.cvar5 > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--ink-secondary)"
                        }}
                      >
                        {f20.cvar5 !== null ? `${formatSigned(f20.cvar5, 2)}%` : "—"}
                      </td>
                      <td
                        className="px-2 py-1.5 text-right font-semibold"
                        style={{
                          color:
                            f60.median === null
                              ? "var(--ink-muted)"
                              : f60.median > 0
                                ? "var(--semantic-profit)"
                                : f60.median < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                        }}
                      >
                        {f60.median !== null ? `${formatSigned(f60.median, 2)}%` : "—"}
                      </td>
                      <td className="py-1.5 pl-2 text-right text-foreground">
                        {f60.hitRate !== null ? `${formatNumber(f60.hitRate, 0)}%` : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-foreground">
            {isId
              ? `Top-${validAnalogues.length} Episode Historis Non-Overlapping`
              : `Top-${validAnalogues.length} Non-Overlapping Historical Episodes`}
          </div>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Metrik" : "Metric"}: {metric.toUpperCase()} ·{" "}
            {isId ? "Jeda Min" : "Min Gap"}: {minGapDays}D ·{" "}
            {isId ? "Informativeness Target" : "Target Informativeness"}:{" "}
            {formatNumber(data.targetInformativeness, 2)}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {validAnalogues.map((match, rankIdx) => {
            const r5 = match.fwd5[analogueAsset]
            const r20 = match.fwd20[analogueAsset]
            const r60 = match.fwd60[analogueAsset]
            return (
              <div
                key={match.ts}
                className="space-y-2.5 rounded-[6px] border border-border bg-secondary/25 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-num flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <span className="text-[var(--accent-phi)]">#{rankIdx + 1}</span>
                      <span>{match.ts}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {match.quadrant && (
                        <Badge variant={getQuadrantBadgeVariant(match.quadrant)}>
                          {match.quadrant}
                        </Badge>
                      )}
                      {match.regimeLabel && (
                        <Badge variant="outline">{match.regimeLabel}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="font-mono-num text-right text-[10px] text-[var(--ink-muted)]">
                    <div>
                      {metric === "rbp"
                        ? "Rel"
                        : metric === "cosine"
                          ? "Cos"
                          : "Dist"}{" "}
                      <strong className="text-foreground">
                        {metric === "mahalanobis"
                          ? formatNumber(match.distance, 2)
                          : formatSigned(match.score, 2)}
                      </strong>
                    </div>
                    <div>Cos {formatSigned(match.cosine, 2)}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-6">
                  {PILLAR_META.map((p, idx) => {
                    const zv = match.z[idx] ?? 0
                    return (
                      <div
                        key={p.id}
                        className="rounded-[3px] border border-border/60 bg-card px-1 py-1 text-center"
                      >
                        <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                          {p.id}
                        </div>
                        <div
                          className="font-mono-num text-[10px] font-semibold"
                          style={{
                            color:
                              zv > 0.25
                                ? "var(--semantic-profit)"
                                : zv < -0.25
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                          }}
                        >
                          {formatSigned(zv, 1)}
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="font-mono-num flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onOpenAssetDeepDive(analogueAsset)}
                    className="cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                  >
                    {analogueAsset}
                  </button>
                  <div className="flex items-center gap-2.5">
                    <span>
                      5D{" "}
                      <strong
                        style={{
                          color:
                            typeof r5 === "number"
                              ? r5 > 0
                                ? "var(--semantic-profit)"
                                : r5 < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                              : "var(--ink-muted)"
                        }}
                      >
                        {typeof r5 === "number" ? `${formatSigned(r5, 1)}%` : "—"}
                      </strong>
                    </span>
                    <span>
                      20D{" "}
                      <strong
                        style={{
                          color:
                            typeof r20 === "number"
                              ? r20 > 0
                                ? "var(--semantic-profit)"
                                : r20 < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                              : "var(--ink-muted)"
                        }}
                      >
                        {typeof r20 === "number" ? `${formatSigned(r20, 1)}%` : "—"}
                      </strong>
                    </span>
                    <span>
                      60D{" "}
                      <strong
                        style={{
                          color:
                            typeof r60 === "number"
                              ? r60 > 0
                                ? "var(--semantic-profit)"
                                : r60 < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                              : "var(--ink-muted)"
                        }}
                      >
                        {typeof r60 === "number" ? `${formatSigned(r60, 1)}%` : "—"}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
