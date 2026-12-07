import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type QuantAlfredSeriesSummary } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

const DEFAULT_ALFRED_SERIES: readonly { readonly id: string; readonly label: string }[] = [
  { id: "FRED:PCEPILFE", label: "Core PCE Price Index" },
  { id: "FRED:CFNAIMA3", label: "Chicago Fed CFNAI (MA3)" },
  { id: "FRED:PAYEMS", label: "Nonfarm Payrolls" },
  { id: "FRED:INDPRO", label: "Industrial Production" },
  { id: "FRED:RSAFS", label: "Advance Retail Sales" },
  { id: "FRED:UNRATE", label: "US Unemployment Rate" },
  { id: "FRED:CPIAUCSL", label: "CPI All Urban Consumers" }
]

export interface RevisionWindowMeta {
  readonly startYear: string | null
  readonly endYear: string | null
  readonly pairedCount: number
  readonly badgeLabel: string
}

export function formatSummaryWindowBadge(nPaired: number, isId: boolean): string {
  const n = Number.isFinite(nPaired) && nPaired > 0 ? Math.round(nPaired) : 0
  return isId ? `Histori Penuh · n=${n}` : `Full Hist · n=${n}`
}

export function deriveDetailWindowMeta(
  points: readonly { readonly ts: string; readonly revision: number | null }[] | undefined,
  pairedCount: number,
  isId: boolean
): RevisionWindowMeta {
  const pairedPts = (points ?? []).filter((p) => p.revision !== null && p.ts.length >= 4)
  const startYear = pairedPts.length > 0 ? pairedPts[0]!.ts.slice(0, 4) : null
  const endYear = pairedPts.length > 0 ? pairedPts[pairedPts.length - 1]!.ts.slice(0, 4) : null
  const prefix = startYear ? `${startYear}+` : isId ? "Jendela Detail" : "Detail Window"
  const noun = isId ? "Pasangan" : "Paired"
  return {
    startYear,
    endYear,
    pairedCount,
    badgeLabel: `${prefix} ${noun} · n=${pairedCount}`
  }
}

export function formatWindowParityNote(
  summaryN: number | null | undefined,
  detailWindow: RevisionWindowMeta | null,
  isId: boolean
): string | null {
  if (!detailWindow || typeof summaryN !== "number" || summaryN <= 0) return null
  if (summaryN === detailWindow.pairedCount) return null
  const rangeLabel =
    detailWindow.startYear && detailWindow.endYear
      ? `${detailWindow.startYear}–${detailWindow.endYear}`
      : detailWindow.startYear
        ? `${detailWindow.startYear}+`
        : isId
          ? "jendela sinkronisasi"
          : "synced window"
  if (isId) {
    return `Perbandingan jendela: Statistik detail mencakup vintage tersinkron ${rangeLabel} (n=${detailWindow.pairedCount}), sedangkan kartu ringkasan atas mencerminkan arsip penuh ALFRED (n=${summaryN}).`
  }
  return `Window parity: Detail stats cover ${rangeLabel} synced vintages (n=${detailWindow.pairedCount}), while summary cards reflect the full historical ALFRED archive (n=${summaryN}).`
}

export interface QuantRevisionsTabProps {
  readonly alfredSummaryList: readonly QuantAlfredSeriesSummary[]
  readonly isActive: boolean
  readonly isId: boolean
}

const INVERTED_REVISION_PATTERN = /(PCE|CPI|UNRATE|PPI|ICSA|CCSA|INFL)/i

function isInvertedRevisionSeries(seriesId: string): boolean {
  return INVERTED_REVISION_PATTERN.test(seriesId)
}

function formatUnitSuffix(rawUnit: string | null | undefined): string {
  const u = (rawUnit ?? "").trim()
  if (!u) return ""
  const low = u.toLowerCase()
  if (low === "%" || low === "pct" || low === "percent") return "%"
  if (low === "k" || low === "thousands") return "K"
  if (low === "bp" || low === "bps") return " bp"
  return ` ${u}`
}

function getRevisionPolarityColor(
  val: number | null | undefined,
  inverted: boolean,
  favorableBarColor: string
): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "var(--ink-muted)"
  if (val === 0) return "var(--ink-secondary)"
  if (inverted) {
    return val > 0 ? "var(--semantic-loss)" : favorableBarColor
  }
  return val > 0 ? favorableBarColor : "var(--semantic-loss)"
}

export function QuantRevisionsTab({
  alfredSummaryList,
  isActive,
  isId
}: QuantRevisionsTabProps) {
  const { theme } = useTerminal()
  const [selectedRevisionSeries, setSelectedRevisionSeries] = useState("FRED:PCEPILFE")
  const firstPrintBlue = theme === "light" ? "#2563eb" : "#60a5fa"
  const invertedPolarity = isInvertedRevisionSeries(selectedRevisionSeries)

  const revisionsQuery = useQuery({
    queryKey: ["watch", "quant", "revisions", selectedRevisionSeries],
    queryFn: ({ signal }) => watchApi.quantRevisions(selectedRevisionSeries, signal),
    enabled: isActive && Boolean(selectedRevisionSeries),
    staleTime: 120_000
  })

  const revisionChartRows = useMemo(() => {
    const pts = revisionsQuery.data?.points ?? []
    return pts.slice(-160).map((p) => ({
      ts: p.ts.slice(0, 10),
      first: p.first,
      realtime: p.realtime,
      revision: p.revision
    }))
  }, [revisionsQuery.data])

  const revisionTableRows = useMemo(() => {
    const pts = revisionsQuery.data?.points ?? []
    return [...pts].filter((p) => p.first !== null || p.realtime !== null).reverse().slice(0, 30)
  }, [revisionsQuery.data])

  const activeSummary = useMemo(
    () => alfredSummaryList.find((s) => s.seriesId === selectedRevisionSeries) ?? null,
    [alfredSummaryList, selectedRevisionSeries]
  )

  const detailWindow = useMemo(
    () =>
      revisionsQuery.data
        ? deriveDetailWindowMeta(
            revisionsQuery.data.points,
            revisionsQuery.data.stats.pairedCount,
            isId
          )
        : null,
    [revisionsQuery.data, isId]
  )

  const windowParityNote = useMemo(
    () => formatWindowParityNote(activeSummary?.nPaired, detailWindow, isId),
    [activeSummary?.nPaired, detailWindow, isId]
  )

  const unitSuffix = formatUnitSuffix(revisionsQuery.data?.meta?.unit)
  const rawUnitLabel = revisionsQuery.data?.meta?.unit?.trim() || null

  return (
    <div className="space-y-4">
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {(alfredSummaryList.length > 0
          ? alfredSummaryList
          : DEFAULT_ALFRED_SERIES.map((s) => ({
              seriesId: s.id,
              name: s.label,
              nPaired: 0,
              revisionRatePct: 0,
              meanBias: null,
              mae: null,
              maxAbsRevision: null,
              latestDelta: null
            }))
        ).map((item) => {
          const active = selectedRevisionSeries === item.seriesId
          return (
            <button
              key={item.seriesId}
              type="button"
              onClick={() => setSelectedRevisionSeries(item.seriesId)}
              className={cn(
                "cursor-pointer rounded-[6px] border p-3 text-left transition-colors",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35"
                  : "border-border bg-card hover:border-[var(--border-strong)]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                  {item.seriesId}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {item.nPaired > 0 ? `${item.revisionRatePct}% rev` : ""}
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs font-semibold text-foreground">
                {item.name}
              </div>
              <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
                {formatSummaryWindowBadge(item.nPaired, isId)}
              </div>
              <div className="font-mono-num mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-secondary)]">
                <span>Bias {formatSigned(item.meanBias, 3)}</span>
                <span>MAE {formatNumber(item.mae, 3)}</span>
                <span>Δ {formatSigned(item.latestDelta, 3)}</span>
              </div>
            </button>
          )
        })}
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle>
              {revisionsQuery.data?.meta?.name ?? selectedRevisionSeries} ·{" "}
              {isId ? "Rilis Awal vs Aktual (" : "First Print vs Realtime ("}
              <GlossaryTerm termKey="alfred_vintage_revisions" label="ALFRED" />
              {")"}
            </CardTitle>
            <CardDescription>
              {isId
                ? "Membandingkan angka rilis pertama yang dilihat pasar saat itu dengan angka revisi terkini untuk mendeteksi bias revisi."
                : "Compares initial market-moving prints against current revised series to quantify systematic revision bias."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="phi">{selectedRevisionSeries}</Badge>
            {rawUnitLabel && <Badge variant="secondary">{rawUnitLabel}</Badge>}
            {invertedPolarity && (
              <Badge variant="warn">
                {isId ? "Revisi Naik = Stres / Inflasi" : "Upward Rev = Hotter / Stress"}
              </Badge>
            )}
            {detailWindow && <Badge variant="outline">{detailWindow.badgeLabel}</Badge>}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {revisionsQuery.isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : revisionsQuery.isError || !revisionsQuery.data ? (
            <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 p-6 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Data revisi vintage tidak tersedia untuk seri ini."
                : "Vintage revision data is unavailable for this series."}
            </div>
          ) : (
            <>
              {windowParityNote && (
                <div className="rounded-[5px] border border-border bg-secondary/25 px-3 py-1.5 text-[11px] text-[var(--ink-secondary)]">
                  {windowParityNote}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Pasangan Vintage" : "Paired Prints"}
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                    {revisionsQuery.data.stats.pairedCount}
                  </div>
                  {detailWindow?.startYear && (
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {detailWindow.endYear
                        ? `${detailWindow.startYear}–${detailWindow.endYear}`
                        : `${detailWindow.startYear}+`}
                    </div>
                  )}
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Mean Bias
                  </div>
                  <div
                    className="font-mono-num mt-1 text-base font-semibold"
                    style={{
                      color: getRevisionPolarityColor(
                        revisionsQuery.data.stats.meanBias,
                        invertedPolarity,
                        firstPrintBlue
                      )
                    }}
                  >
                    {revisionsQuery.data.stats.meanBias !== null
                      ? `${formatSigned(revisionsQuery.data.stats.meanBias, 4)}${unitSuffix}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    MAE
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                    {revisionsQuery.data.stats.mae !== null
                      ? `${formatNumber(revisionsQuery.data.stats.mae, 4)}${unitSuffix}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    RMSE
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                    {revisionsQuery.data.stats.rmse !== null
                      ? `${formatNumber(revisionsQuery.data.stats.rmse, 4)}${unitSuffix}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Max |Rev|
                  </div>
                  <div
                    className="font-mono-num mt-1 text-base font-semibold"
                    style={{
                      color:
                        revisionsQuery.data.stats.maxAbsRevision === null
                          ? "var(--ink-muted)"
                          : "var(--semantic-warn)"
                    }}
                  >
                    {revisionsQuery.data.stats.maxAbsRevision !== null
                      ? `${formatNumber(revisionsQuery.data.stats.maxAbsRevision, 4)}${unitSuffix}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Revisi Terbaru" : "Latest Delta"}
                  </div>
                  <div
                    className="font-mono-num mt-1 text-base font-semibold"
                    style={{
                      color: getRevisionPolarityColor(
                        revisionsQuery.data.stats.latestRevision,
                        invertedPolarity,
                        firstPrintBlue
                      )
                    }}
                  >
                    {revisionsQuery.data.stats.latestRevision !== null
                      ? `${formatSigned(revisionsQuery.data.stats.latestRevision, 4)}${unitSuffix}`
                      : "—"}
                  </div>
                </div>
              </div>

              {revisionChartRows.length > 1 && (
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3 lg:col-span-7">
                    <div className="text-xs font-semibold text-foreground">
                      {isId ? "Overlay Rilis Pertama vs Data Terkini" : "First Print vs Realtime Overlay"}
                    </div>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={revisionChartRows} margin={{ top: 8, right: 10, left: 0, bottom: 2 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={26} />
                          <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} domain={["auto", "auto"]} />
                          <Tooltip
                            content={
                              <ChartTooltip
                                valueFormatter={(v) =>
                                  typeof v === "number" ? `${formatNumber(v, 4)}${unitSuffix}` : String(v)
                                }
                              />
                            }
                            cursor={RECHARTS_LINE_CURSOR}
                          />
                          <Line
                            type="monotone"
                            dataKey="first"
                            name={isId ? "Rilis Awal (First)" : "First Print"}
                            stroke={firstPrintBlue}
                            strokeWidth={1.6}
                            strokeDasharray="4 2"
                            dot={false}
                            connectNulls
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="realtime"
                            name={isId ? "Terkini (Realtime)" : "Realtime"}
                            stroke="var(--accent-phi)"
                            strokeWidth={2}
                            dot={false}
                            connectNulls
                            isAnimationActive={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3 lg:col-span-5">
                    <div className="text-xs font-semibold text-foreground">
                      {isId ? "Delta Revisi (Realtime − First)" : "Revision Delta (Realtime − First)"}
                    </div>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={revisionChartRows} margin={{ top: 8, right: 10, left: 0, bottom: 2 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={26} />
                          <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} />
                          <Tooltip
                            content={
                              <ChartTooltip
                                valueFormatter={(v) =>
                                  typeof v === "number" ? `${formatSigned(v, 4)}${unitSuffix}` : String(v)
                                }
                              />
                            }
                            cursor={RECHARTS_LINE_CURSOR}
                          />
                          <ReferenceLine y={0} stroke="var(--border-strong)" />
                          <Bar dataKey="revision" name={isId ? "Revisi" : "Revision"} isAnimationActive={false}>
                            {revisionChartRows.map((r) => (
                              <Cell
                                key={r.ts}
                                fill={getRevisionPolarityColor(
                                  r.revision,
                                  invertedPolarity,
                                  firstPrintBlue
                                )}
                              />
                            ))}
                          </Bar>
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-[6px] border border-border">
                <table className="w-full min-w-[600px] border-collapse text-xs">
                  <thead>
                    <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-3 py-2 text-left">{isId ? "Periode" : "Observation"}</th>
                      <th className="px-2 py-2 text-left">{isId ? "Tanggal Rilis" : "Release Date"}</th>
                      <th className="px-2 py-2 text-right">
                        {isId ? "Rilis Awal" : "First Print"}
                        {rawUnitLabel ? ` (${rawUnitLabel})` : ""}
                      </th>
                      <th className="px-2 py-2 text-right">
                        {isId ? "Terkini" : "Realtime"}
                        {rawUnitLabel ? ` (${rawUnitLabel})` : ""}
                      </th>
                      <th className="px-3 py-2 text-right">
                        {isId ? "Delta Revisi" : "Revision Δ"}
                        {rawUnitLabel ? ` (${rawUnitLabel})` : ""}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                    {revisionTableRows.map((row) => (
                      <tr key={row.ts} className="hover:bg-secondary/35">
                        <td className="px-3 py-1.5 font-medium text-foreground">
                          {row.ts.slice(0, 10)}
                        </td>
                        <td className="px-2 py-1.5 text-[var(--ink-secondary)]">
                          {row.releaseTs ? row.releaseTs.slice(0, 10) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                          {row.first !== null ? `${formatNumber(row.first, 4)}${unitSuffix}` : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right font-medium text-foreground">
                          {row.realtime !== null ? `${formatNumber(row.realtime, 4)}${unitSuffix}` : "—"}
                        </td>
                        <td
                          className="px-3 py-1.5 text-right font-semibold"
                          style={{
                            color: getRevisionPolarityColor(
                              row.revision,
                              invertedPolarity,
                              firstPrintBlue
                            )
                          }}
                        >
                          {row.revision !== null ? `${formatSigned(row.revision, 4)}${unitSuffix}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
