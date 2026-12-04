import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Area,
  Bar,
  BarChart,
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
import { ArrowSquareOut, CalendarCheck, ChartBar, ChartLineUp, Pulse, Target } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type QuantWalkforwardHorizonMetrics } from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getQuadrantBadgeVariant } from "./quantUiHelpers"

type EventTypeKey = "CPI" | "NFP" | "CORE_PCE" | "FOMC" | "UST_AUCTION"
type SurpriseBucketKey = "ALL" | "BELOW_1SIGMA" | "IN_LINE" | "ABOVE_1SIGMA"
type SliceConditionKey =
  | "ALL"
  | "Q:GOLDILOCKS"
  | "Q:REFLATION"
  | "Q:STAGFLATION"
  | "Q:DEFLATION"
  | "JK:PURE_MONETARY"
  | "JK:CB_INFO"
type EventHorizonKey = "D0" | "D+1" | "D+5"
type AuditWindowKey = "30D" | "90D" | "252D"
type AuditHorizonKey = "5D" | "20D"
type CostTierKey = "gross" | "5bp" | "10bp" | "25bp"

const EVENT_TYPE_OPTIONS: readonly { readonly id: EventTypeKey; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "CPI", labelId: "CPI (Inflasi)", labelEn: "CPI Inflation" },
  { id: "NFP", labelId: "NFP (Tenaga Kerja)", labelEn: "NFP Payrolls" },
  { id: "CORE_PCE", labelId: "Core PCE", labelEn: "Core PCE" },
  { id: "FOMC", labelId: "Keputusan FOMC", labelEn: "FOMC Decision" },
  { id: "UST_AUCTION", labelId: "Lelang Obligasi AS", labelEn: "UST Auction" }
]

const BUCKET_OPTIONS: readonly { readonly id: SurpriseBucketKey; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "ALL", labelId: "Semua Kejutan", labelEn: "All Prints" },
  { id: "BELOW_1SIGMA", labelId: "Di Bawah −1σ (Miss)", labelEn: "Below −1σ (Miss)" },
  { id: "IN_LINE", labelId: "Sesuai Konsensus", labelEn: "In-Line" },
  { id: "ABOVE_1SIGMA", labelId: "Di Atas +1σ (Beat)", labelEn: "Above +1σ (Beat)" }
]

const AUCTION_BUCKET_OPTIONS: readonly {
  readonly id: SurpriseBucketKey
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "ALL", labelId: "Semua Lelang", labelEn: "All Auctions" },
  {
    id: "BELOW_1SIGMA",
    labelId: "Permintaan Lelang Lemah (Yield Hawkish)",
    labelEn: "Weak Auction Demand (Hawkish Yield)"
  },
  { id: "IN_LINE", labelId: "Permintaan Lelang Normal", labelEn: "In-Line Auction Demand" },
  {
    id: "ABOVE_1SIGMA",
    labelId: "Permintaan Lelang Kuat (Yield Dovish)",
    labelEn: "Strong Auction Demand (Dovish Yield)"
  }
]

const CONDITION_OPTIONS: readonly { readonly id: SliceConditionKey; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "ALL", labelId: "Semua Rezim / Shock", labelEn: "All Regimes / Shocks" },
  { id: "Q:GOLDILOCKS", labelId: "Kuadran: Goldilocks", labelEn: "Quadrant: Goldilocks" },
  { id: "Q:REFLATION", labelId: "Kuadran: Reflation", labelEn: "Quadrant: Reflation" },
  { id: "Q:STAGFLATION", labelId: "Kuadran: Stagflation", labelEn: "Quadrant: Stagflation" },
  { id: "Q:DEFLATION", labelId: "Kuadran: Deflation", labelEn: "Quadrant: Deflation" },
  { id: "JK:PURE_MONETARY", labelId: "JK Shock: Moneter Murni", labelEn: "JK Shock: Pure Monetary" },
  { id: "JK:CB_INFO", labelId: "JK Shock: Info Bank Sentral", labelEn: "JK Shock: Central Bank Info" }
]

function isLowSampleAudit(m: QuantWalkforwardHorizonMetrics | undefined): boolean {
  if (!m) return true
  if (m.lowSample) return true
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

function renderSharpeCell(
  val: number | null | undefined,
  lowSample: boolean
) {
  if (lowSample || val === null || val === undefined) {
    return (
      <span className="inline-flex rounded-[3px] border border-border bg-secondary/50 px-1.5 py-0.5 text-[9px] font-medium text-[var(--ink-muted)]">
        N/A (&lt;15)
      </span>
    )
  }
  return formatSigned(val, 2)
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

export function QuantEventsAuditWorkspace() {
  const { locale, timezone, theme, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"

  const [eventType, setEventType] = useState<EventTypeKey>("CPI")
  const [bucket, setBucket] = useState<SurpriseBucketKey>("ALL")
  const [condition, setCondition] = useState<SliceConditionKey>("ALL")
  const [eventHorizon, setEventHorizon] = useState<EventHorizonKey>("D+1")
  const [carAsset, setCarAsset] = useState<string>("XAUUSD")

  const [auditWindow, setAuditWindow] = useState<AuditWindowKey>("252D")
  const [auditHorizon, setAuditHorizon] = useState<AuditHorizonKey>("20D")
  const [costTier, setCostTier] = useState<CostTierKey>("10bp")

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const eventStudies = workbenchQuery.data?.eventStudies ?? null
  const activeStudy = eventStudies?.studies[eventType] ?? null

  const activeSlice = useMemo(() => {
    if (!activeStudy) return null
    if (condition === "ALL") {
      return activeStudy.byBucket[bucket] ?? null
    }
    if (condition.startsWith("Q:")) {
      const q = condition.slice(2)
      return activeStudy.byQuadrant[q]?.[bucket] ?? null
    }
    const jk = condition.slice(3)
    return activeStudy.byJkShock[jk]?.[bucket] ?? null
  }, [activeStudy, bucket, condition])

  const eventBarData = useMemo(() => {
    if (!activeSlice) return []
    return QUANT_CORE_ASSETS.map((sym) => {
      const h = activeSlice.assets[sym]?.[eventHorizon]
      return {
        symbol: sym,
        median: h?.median ?? null,
        hitRate: h?.hitRate ?? null,
        iqr: h?.iqr ?? null,
        n: h?.n ?? 0
      }
    }).filter((r) => r.median !== null)
  }, [activeSlice, eventHorizon])

  const isAuctionEvent =
    eventType === "UST_AUCTION" || activeStudy?.polarity === "DOVISH_ON_BEAT"
  const activeBucketOptions = isAuctionEvent ? AUCTION_BUCKET_OPTIONS : BUCKET_OPTIONS

  const carLowSample = useMemo(() => {
    const rawCurve = activeSlice?.assets[carAsset]?.carCurve ?? []
    if (activeSlice?.lowSample || (activeSlice !== null && activeSlice.nEvents < 5)) return true
    if (rawCurve.length === 0) return false
    return rawCurve.every((pt) => pt.lowSample || pt.n < 5 || pt.p25 === null || pt.p75 === null)
  }, [activeSlice, carAsset])

  const carFanData = useMemo(() => {
    const rawCurve = activeSlice?.assets[carAsset]?.carCurve ?? []
    return rawCurve.map((pt) => {
      const hideBand = carLowSample || pt.lowSample || pt.n < 5 || pt.p25 === null || pt.p75 === null
      return {
        t: pt.t,
        tLabel: pt.t > 0 ? `t+${pt.t}` : pt.t === 0 ? "t=0" : `t${pt.t}`,
        n: pt.n,
        median: pt.median,
        mean: pt.mean,
        p25: hideBand ? null : pt.p25,
        p75: hideBand ? null : pt.p75,
        iqrBand: !hideBand && pt.p25 !== null && pt.p75 !== null ? ([pt.p25, pt.p75] as const) : undefined
      }
    })
  }, [activeSlice, carAsset, carLowSample])

  const recentPrints = useMemo(() => {
    const raw = activeStudy?.recentPrints ?? []
    return [...raw]
      .filter((p) => {
        if (bucket !== "ALL" && p.bucket !== bucket) return false
        if (condition.startsWith("Q:") && p.quadrant !== condition.slice(2)) return false
        if (condition.startsWith("JK:") && p.jkGroup !== condition.slice(3)) return false
        return true
      })
      .reverse()
  }, [activeStudy, bucket, condition])

  const audit = workbenchQuery.data?.walkforwardAudit ?? null

  const regimeAuditRows = useMemo(() => {
    if (!audit) return []
    return Object.entries(audit.regime).map(([sym, entry]) => ({
      symbol: sym,
      metrics: entry.windows[auditWindow]?.[auditHorizon],
      baseline: entry.baseline1973_2026,
      vsBaseline: entry.vsBaseline
    }))
  }, [audit, auditWindow, auditHorizon])

  const assetAuditRows = useMemo(() => {
    if (!audit) return []
    return QUANT_CORE_ASSETS.map((sym) => {
      const entry = audit.assets[sym]
      if (!entry) return null
      return {
        symbol: sym,
        group: entry.group,
        metrics: entry.windows[auditWindow]?.[auditHorizon],
        baseline: entry.baseline1973_2026,
        vsBaseline: entry.vsBaseline
      }
    }).filter((x): x is NonNullable<typeof x> => Boolean(x))
  }, [audit, auditWindow, auditHorizon])

  const sharpeCompareData = useMemo(
    () =>
      assetAuditRows.map((row) => ({
        symbol: row.symbol,
        liveSharpe: row.metrics ? pickSharpeByTier(row.metrics, costTier) : null,
        baselineSharpe:
          auditHorizon === "5D"
            ? (row.baseline.sharpe5d ?? null)
            : (row.baseline.sharpe20d ?? null)
      })),
    [assetAuditRows, costTier, auditHorizon]
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId ? "Studi Event Makro & Audit Sinyal Hidup" : "Macro Event Studies & Live Signal Audit"}
            </h2>
            <Badge variant="phi">JK + Walk-Forward</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Analisis reaksi pasar pasca rilis CPI, NFP, Core PCE, FOMC, dan lelang Treasury, serta pantau stabilitas performa sinyal hidup terhadap baseline historis."
              : "Analyze post-release market reactions across CPI, NFP, Core PCE, FOMC, and Treasury auctions, and audit live signal IC/Sharpe against 1973–2026 baselines."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {workbenchQuery.data?.walkforwardAuditAsOfUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Pembaruan" : "Updated"}{" "}
              {formatTimestamp(workbenchQuery.data.walkforwardAuditAsOfUtc, timezone)}
            </span>
          )}
          <a
            href={buildWikiUrl("/quant/events-audit-stress/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
          <a
            href={buildWikiUrl("/backtest/results/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
          >
            <span>{isId ? "Hasil Backtest 1973–2026" : "1973–2026 Backtest Results"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId ? "Studi Kejutan Event Makro & Dekomposisi FOMC" : "Macro Surprise Event-Study Viewer"}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Saring reaksi harga D0 / D+1 / D+5 berdasarkan jenis rilis, besaran kejutan (±1σ), kuadran rezim, atau jenis guncangan bank sentral (Moneter Murni vs Informasi)."
                : "Filter D0 / D+1 / D+5 returns by release type, surprise bucket (±1σ), macro quadrant, or Jarociński–Karadi shock type (Pure Monetary vs CB Info)."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-[4px] border border-border bg-secondary p-0.5">
              {EVENT_TYPE_OPTIONS.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setEventType(ev.id)}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[11px] font-medium transition-colors",
                    eventType === ev.id
                      ? "bg-card text-[var(--accent-phi)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? ev.labelId : ev.labelEn}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-secondary/25 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bucket}
                onChange={(e) => setBucket(e.target.value as SurpriseBucketKey)}
                aria-label={isId ? "Pilih kelompok kejutan" : "Select surprise bucket"}
                className="font-mono-num h-8 rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
              >
                {activeBucketOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isId ? b.labelId : b.labelEn}
                  </option>
                ))}
              </select>

              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as SliceConditionKey)}
                aria-label={isId ? "Pilih kondisi rezim atau JK shock" : "Select regime or JK shock filter"}
                className="font-mono-num h-8 rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isId ? c.labelId : c.labelEn}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-[4px] border border-border bg-card p-0.5">
                {(["D0", "D+1", "D+5"] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setEventHorizon(h)}
                    className={cn(
                      "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                      eventHorizon === h
                        ? "bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {activeStudy && (
              <div className="font-mono-num flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                <Badge variant="phi">
                  n = {activeSlice?.nEvents ?? 0} / {activeStudy.totalEvents}
                </Badge>
                {activeStudy.dateRange && (
                  <span>
                    {activeStudy.dateRange[0]} → {activeStudy.dateRange[1]}
                  </span>
                )}
              </div>
            )}
          </div>

          {workbenchQuery.isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : !eventStudies || !activeStudy ? (
            <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Bundel studi event makro belum tersedia."
                : "Macro event-study bundle is not yet available."}
            </div>
          ) : (
            <>
              <div className="grid gap-4 xl:grid-cols-12">
                <div className="space-y-2 rounded-[6px] border border-border bg-card p-3.5 xl:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-foreground">
                      {isId
                        ? `Return Median Lintas 14 Aset (${eventType} · ${eventHorizon})`
                        : `14-Asset Median Reaction (${eventType} · ${eventHorizon})`}
                    </div>
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Satuan: %" : "Unit: %"}
                    </span>
                  </div>
                  {eventBarData.length > 0 ? (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={eventBarData} margin={{ top: 8, right: 8, left: -8, bottom: 2 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis dataKey="symbol" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                          <YAxis
                            tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <Tooltip
                            content={
                              <ChartTooltip
                                valueFormatter={(v, name) =>
                                  typeof v === "number"
                                    ? name.includes("Hit")
                                      ? `${v.toFixed(1)}%`
                                      : `${formatSigned(v, 2)}%`
                                    : String(v)
                                }
                              />
                            }
                            cursor={RECHARTS_BAR_CURSOR}
                          />
                          <ReferenceLine y={0} stroke="var(--border-strong)" />
                          <Bar
                            dataKey="median"
                            name={isId ? `Median ${eventHorizon} (%)` : `Median ${eventHorizon} (%)`}
                            isAnimationActive={false}
                          >
                            {eventBarData.map((row) => (
                              <Cell
                                key={row.symbol}
                                fill={
                                  (row.median ?? 0) >= 0
                                    ? "var(--semantic-profit)"
                                    : "var(--semantic-loss)"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="flex h-60 items-center justify-center rounded-[4px] border border-dashed border-border bg-secondary/25 text-xs text-[var(--ink-muted)]">
                      {isId
                        ? "Tidak ada observasi event pada kombinasi filter ini."
                        : "No event observations match this filter combination."}
                    </div>
                  )}
                </div>

                <div className="space-y-2 rounded-[6px] border border-border bg-card p-3.5 xl:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-foreground">
                        {isId
                          ? "Kumulatif FOMC: Moneter Murni (MP) vs Info Bank Sentral (CBI)"
                          : "Cumulative FOMC Shocks: Pure Monetary (MP) vs CB Info (CBI)"}
                      </div>
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        Jarociński–Karadi Poor Man&apos;s Decomposition (bps)
                      </div>
                    </div>
                  </div>
                  {eventStudies.jkCumulativeFomc.length > 0 ? (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                          data={[...eventStudies.jkCumulativeFomc]}
                          margin={{ top: 8, right: 10, left: -8, bottom: 2 }}
                        >
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} minTickGap={22} />
                          <YAxis
                            tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                            tickFormatter={(v) => `${v}bp`}
                          />
                          <Tooltip
                            content={
                              <ChartTooltip
                                valueFormatter={(v) =>
                                  typeof v === "number" ? `${formatSigned(v, 1)} bp` : String(v)
                                }
                              />
                            }
                            cursor={RECHARTS_LINE_CURSOR}
                          />
                          <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                          <Bar
                            dataKey="mpPmBp"
                            name="MP (Meeting bp)"
                            fill="#f87171"
                            fillOpacity={0.35}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="cbiPmBp"
                            name="CBI (Meeting bp)"
                            fill="#34d399"
                            fillOpacity={0.35}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="cumMpPmBp"
                            name={isId ? "Kumulatif MP (bp)" : "Cumulative MP (bp)"}
                            stroke="var(--semantic-loss)"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="cumCbiPmBp"
                            name={isId ? "Kumulatif CBI (bp)" : "Cumulative CBI (bp)"}
                            stroke="var(--semantic-profit)"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="flex h-60 items-center justify-center rounded-[4px] border border-dashed border-border bg-secondary/25 text-xs text-[var(--ink-muted)]">
                      {isId ? "Data kumulatif FOMC belum tersedia." : "FOMC cumulative shock history unavailable."}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3 rounded-[6px] border border-border bg-card p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <ChartLineUp size={15} className="text-[var(--accent-phi)]" />
                      <span>
                        {isId
                          ? `Kurva Kumulatif Abnormal Return (CAR · t−5 → t+10) · ${carAsset}`
                          : `Cumulative Abnormal Return (CAR Fan · t−5 → t+10) · ${carAsset}`}
                      </span>
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {carLowSample
                        ? isId
                          ? "Sampel kecil (n < 5) — pita kuartil disembunyikan untuk mencegah ilusi presisi"
                          : "Small sample (n < 5) — quartile band hidden to avoid false precision"
                        : isId
                          ? "Basis 0.0% pada t−1 · Pita arsiran P25–P75 · Garis tebal Median · Garis putus Mean"
                          : "Rebased to 0.0% at t−1 · Shaded P25–P75 fan · Solid Median · Dashed Mean"}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex flex-wrap gap-1">
                      {(["XAUUSD", "ES1", "NQ1", "DXY", "BTCUSD", "CL1"] as const).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => setCarAsset(sym)}
                          className={cn(
                            "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] font-medium transition-colors",
                            carAsset === sym
                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                              : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                          )}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                    <select
                      value={carAsset}
                      onChange={(e) => setCarAsset(e.target.value)}
                      aria-label={isId ? "Pilih aset untuk kurva CAR" : "Select asset for CAR fan"}
                      className="font-mono-num h-7 rounded-[4px] border border-border bg-secondary px-2 text-[11px] text-foreground"
                    >
                      {QUANT_CORE_ASSETS.map((sym) => (
                        <option key={sym} value={sym}>
                          {sym}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {carFanData.length > 1 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={carFanData}
                        margin={{ top: 10, right: 14, left: -8, bottom: 2 }}
                      >
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="t"
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickFormatter={(v) => {
                            const num = Number(v)
                            return num > 0 ? `t+${num}` : num === 0 ? "t=0" : `t${num}`
                          }}
                        />
                        <YAxis
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickFormatter={(v) => `${v}%`}
                          width={46}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              labelFormatter={(v) => {
                                const num = Number(v)
                                const found = carFanData.find((p) => p.t === num)
                                const tag = num > 0 ? `t+${num}` : num === 0 ? "t=0" : `t${num}`
                                return `${tag} (n=${found?.n ?? 0})`
                              }}
                              valueFormatter={(v) =>
                                typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                        <ReferenceLine
                          x={0}
                          stroke="var(--semantic-warn)"
                          strokeDasharray="3 3"
                          label={{
                            value: isId ? "Rilis" : "Release",
                            position: "insideTopRight",
                            fill: "var(--semantic-warn)",
                            fontSize: 10
                          }}
                        />
                        {!carLowSample && (
                          <>
                            <Area
                              type="monotone"
                              dataKey="iqrBand"
                              name="P25–P75"
                              stroke="none"
                              fill="var(--accent-phi)"
                              fillOpacity={0.22}
                              tooltipType="none"
                              isAnimationActive={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="p75"
                              name="P75"
                              stroke="var(--semantic-profit)"
                              strokeOpacity={0.5}
                              strokeDasharray="2 3"
                              strokeWidth={1.1}
                              dot={false}
                              isAnimationActive={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="p25"
                              name="P25"
                              stroke="var(--semantic-loss)"
                              strokeOpacity={0.5}
                              strokeDasharray="2 3"
                              strokeWidth={1.1}
                              dot={false}
                              isAnimationActive={false}
                            />
                          </>
                        )}
                        <Line
                          type="monotone"
                          dataKey="mean"
                          name={isId ? "Mean CAR (%)" : "Mean CAR (%)"}
                          stroke={theme === "dark" ? "#60a5fa" : "#1d4ed8"}
                          strokeDasharray="5 4"
                          strokeWidth={1.8}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="median"
                          name={isId ? "Median CAR (%)" : "Median CAR (%)"}
                          stroke="var(--accent-phi)"
                          strokeWidth={2.5}
                          dot={{ r: 2.5 }}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-56 items-center justify-center rounded-[4px] border border-dashed border-border bg-secondary/25 text-xs text-[var(--ink-muted)]">
                    {isId
                      ? `Kurva CAR untuk ${carAsset} belum tersedia pada kombinasi filter ini.`
                      : `CAR curve for ${carAsset} is unavailable for this filter slice.`}
                  </div>
                )}
              </div>

              {activeSlice && Object.keys(activeSlice.assets).length > 0 && (
                <div className="overflow-x-auto rounded-[6px] border border-border">
                  <table className="w-full min-w-[700px] border-collapse text-xs">
                    <thead>
                      <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-3 py-2 text-left">{isId ? "Aset" : "Asset"}</th>
                        <th className="px-2 py-2 text-right">D0 Med</th>
                        <th className="px-2 py-2 text-right">D0 Hit%</th>
                        <th className="px-2 py-2 text-right">D+1 Med</th>
                        <th className="px-2 py-2 text-right">D+1 Hit%</th>
                        <th className="px-2 py-2 text-right">D+5 Med</th>
                        <th className="px-2 py-2 text-right">D+5 IQR</th>
                        <th className="px-3 py-2 text-right">D+5 Hit%</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60">
                      {QUANT_CORE_ASSETS.filter((sym) => Boolean(activeSlice.assets[sym])).map((sym) => {
                        const row = activeSlice.assets[sym]!
                        return (
                          <tr key={sym} className="hover:bg-secondary/35">
                            <td className="px-3 py-1.5 font-semibold text-foreground">
                              <button
                                type="button"
                                onClick={() => openAssetDeepDive(sym)}
                                className="cursor-pointer hover:text-[var(--accent-phi)] hover:underline"
                              >
                                {sym}
                              </button>
                            </td>
                            {(["D0", "D+1"] as const).map((h) => {
                              const st = row[h]
                              return (
                                <td key={`${sym}-${h}-med`} className="px-2 py-1.5 text-right" colSpan={1}>
                                  <span
                                    style={{
                                      color:
                                        st.median !== null
                                          ? st.median >= 0
                                            ? "var(--semantic-profit)"
                                            : "var(--semantic-loss)"
                                          : "var(--ink-muted)"
                                    }}
                                  >
                                    {st.median !== null ? `${formatSigned(st.median, 2)}%` : "—"}
                                  </span>
                                </td>
                              )
                            }).flatMap((medCell, idx) => {
                              const h = idx === 0 ? "D0" : "D+1"
                              const st = row[h]
                              return [
                                medCell,
                                <td
                                  key={`${sym}-${h}-hit`}
                                  className="px-2 py-1.5 text-right text-[var(--ink-secondary)]"
                                >
                                  {st.hitRate !== null ? `${formatNumber(st.hitRate, 0)}%` : "—"}
                                </td>
                              ]
                            })}
                            <td
                              className="px-2 py-1.5 text-right font-semibold"
                              style={{
                                color:
                                  row["D+5"].median !== null
                                    ? row["D+5"].median >= 0
                                      ? "var(--semantic-profit)"
                                      : "var(--semantic-loss)"
                                    : "var(--ink-muted)"
                              }}
                            >
                              {row["D+5"].median !== null ? `${formatSigned(row["D+5"].median, 2)}%` : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {row["D+5"].iqr !== null ? `${formatNumber(row["D+5"].iqr, 2)}%` : "—"}
                            </td>
                            <td className="px-3 py-1.5 text-right text-foreground">
                              {row["D+5"].hitRate !== null ? `${formatNumber(row["D+5"].hitRate, 0)}%` : "—"}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-foreground">
                  {isId ? `Rilis Terbaru (${eventType})` : `Recent Releases (${eventType})`}
                </div>
                {recentPrints.length === 0 ? (
                  <div className="rounded-[4px] border border-dashed border-border bg-secondary/25 px-3 py-4 text-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Tidak ada rilis terbaru yang cocok dengan filter." : "No recent releases match the active filter."}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full min-w-[780px] border-collapse text-xs">
                      <thead>
                        <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-2 text-left">{isId ? "Tanggal" : "Date"}</th>
                          <th className="px-2 py-2 text-right">{isId ? "Aktual" : "Actual"}</th>
                          <th className="px-2 py-2 text-right">{isId ? "Konsensus" : "Cons."}</th>
                          <th className="px-2 py-2 text-right">Z</th>
                          <th className="px-2 py-2 text-left">{isId ? "Kuadran" : "Quadrant"}</th>
                          <th className="px-2 py-2 text-left">JK Shock</th>
                          <th className="px-2 py-2 text-right">ES1 D0</th>
                          <th className="px-2 py-2 text-right">XAU D0</th>
                          <th className="px-2 py-2 text-right">DXY D0</th>
                          <th className="px-2.5 py-2 text-right">BTC D+5</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                        {recentPrints.slice(0, 12).map((pr) => {
                          const es0 = pr.returns.ES1?.d0 ?? null
                          const xau0 = pr.returns.XAUUSD?.d0 ?? null
                          const dxy0 = pr.returns.DXY?.d0 ?? null
                          const btc5 = pr.returns.BTCUSD?.d5 ?? null
                          return (
                            <tr key={`${pr.date}-${pr.indicatorKey}`} className="hover:bg-secondary/35">
                              <td className="px-2.5 py-1.5 font-medium text-foreground">{pr.date}</td>
                              <td className="px-2 py-1.5 text-right text-foreground">
                                {pr.actual !== null ? formatNumber(pr.actual, 2) : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                                {pr.consensus !== null ? formatNumber(pr.consensus, 2) : "—"}
                              </td>
                              <td
                                className="px-2 py-1.5 text-right font-semibold"
                                style={{
                                  color:
                                    pr.surpriseZ > 1
                                      ? "var(--semantic-profit)"
                                      : pr.surpriseZ < -1
                                        ? "var(--semantic-loss)"
                                        : "var(--ink-secondary)"
                                }}
                              >
                                {formatSigned(pr.surpriseZ, 2)}σ
                              </td>
                              <td className="px-2 py-1.5">
                                <Badge variant={getQuadrantBadgeVariant(pr.quadrant)}>
                                  {pr.quadrant}
                                </Badge>
                              </td>
                              <td className="px-2 py-1.5">
                                <Badge
                                  variant={
                                    pr.jkGroup === "PURE_MONETARY"
                                      ? "loss"
                                      : pr.jkGroup === "CB_INFO"
                                        ? "profit"
                                        : "secondary"
                                  }
                                >
                                  {pr.jkGroup === "PURE_MONETARY"
                                    ? "MP"
                                    : pr.jkGroup === "CB_INFO"
                                      ? "CBI"
                                      : "QUIET"}
                                </Badge>
                              </td>
                              {[es0, xau0, dxy0, btc5].map((val, idx) => (
                                <td
                                  key={idx}
                                  className="px-2 py-1.5 text-right"
                                  style={{
                                    color:
                                      val !== null
                                        ? val >= 0
                                          ? "var(--semantic-profit)"
                                          : "var(--semantic-loss)"
                                        : "var(--ink-muted)"
                                  }}
                                >
                                  {val !== null ? `${formatSigned(val, 2)}%` : "—"}
                                </td>
                              ))}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <Target size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Audit Sinyal Walk-Forward & Pelacak Peluruhan (Decay)"
                  : "Live Walk-Forward Signal Audit & Decay Tracker"}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Bandingkan IC Spearman, tingkat akurasi, dan Sharpe bersih setelah biaya transaksi (5/10/25 bps) terhadap tolok ukur PIT 1973–2026."
                : "Tracks realized Spearman IC, hit-rate, and gross vs net-of-cost Sharpe (5/10/25 bps) against 1973–2026 historical baselines."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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

        <CardContent className="space-y-5">
          {workbenchQuery.isPending ? (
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
                    {audit.ledger.totalRows.toLocaleString("en-US")}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Emisi Hidup vs Replay Historis" : "Live Emit vs Historical Replay"}
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                    {audit.ledger.liveEmitRows.toLocaleString("en-US")} /{" "}
                    {audit.ledger.pitBackfillRows.toLocaleString("en-US")}
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Rentang Audit" : "Audit Coverage"}
                  </div>
                  <div className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                    {audit.ledger.dateRange
                      ? `${audit.ledger.dateRange[0]} → ${audit.ledger.dateRange[1]}`
                      : "—"}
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
                <div className="overflow-x-auto rounded-[6px] border border-border">
                  <table className="w-full min-w-[740px] border-collapse text-xs">
                    <thead>
                      <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-3 py-2 text-left">{isId ? "Aset" : "Asset"}</th>
                        <th className="px-2 py-2 text-right">n Sig</th>
                        <th className="px-2 py-2 text-right">IC</th>
                        <th className="px-2 py-2 text-right">Hit%</th>
                        <th className="px-2 py-2 text-right">Gross Sh</th>
                        <th className="px-2 py-2 text-right">Net 5bp</th>
                        <th className="px-2 py-2 text-right">Net 10bp</th>
                        <th className="px-2 py-2 text-right">Net 25bp</th>
                        <th className="px-2 py-2 text-right">Base 1973–26</th>
                        <th className="px-3 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                      {regimeAuditRows.map((row) => {
                        const m = row.metrics
                        const lowN = isLowSampleAudit(m)
                        return (
                          <tr key={row.symbol} className="hover:bg-secondary/35">
                            <td className="px-3 py-1.5 font-semibold text-foreground">{row.symbol}</td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {m?.nSignals ?? 0}
                            </td>
                            <td className="px-2 py-1.5 text-right text-foreground">
                              {m?.ic !== null && m?.ic !== undefined ? formatSigned(m.ic, 3) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right text-foreground">
                              {m?.hitRate !== null && m?.hitRate !== undefined
                                ? `${formatNumber(m.hitRate, 1)}%`
                                : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                              {renderSharpeCell(m?.grossSharpe ?? m?.sharpe, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {renderSharpeCell(m?.netSharpe5bp, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {renderSharpeCell(m?.netSharpe10bp, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {renderSharpeCell(m?.netSharpe25bp, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--accent-phi)]">
                              {typeof row.baseline.sharpe20d === "number"
                                ? formatSigned(row.baseline.sharpe20d, 2)
                                : "—"}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <Badge variant={statusBadgeVariant(row.vsBaseline.status)}>
                                {formatAuditStatus(row.vsBaseline.status, isId)}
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
                      ? `Perbandingan Sharpe Hidup (${costTier.toUpperCase()}) vs Baseline PIT 1973–2026 (14 Aset)`
                      : `Live Sharpe (${costTier.toUpperCase()}) vs 1973–2026 PIT Baseline Across 14 Assets`}
                  </span>
                </div>
                <div className="h-56 w-full rounded-[6px] border border-border bg-card p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sharpeCompareData} margin={{ top: 8, right: 10, left: -12, bottom: 2 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="symbol" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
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
                        name={isId ? `Hidup (${costTier})` : `Live (${costTier})`}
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

                <div className="overflow-x-auto rounded-[6px] border border-border">
                  <table className="w-full min-w-[780px] border-collapse text-xs">
                    <thead>
                      <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-3 py-2 text-left">{isId ? "Aset" : "Asset"}</th>
                        <th className="px-2 py-2 text-right">n Sig</th>
                        <th className="px-2 py-2 text-right">IC</th>
                        <th className="px-2 py-2 text-right">Hit%</th>
                        <th className="px-2 py-2 text-right">Gross Sh</th>
                        <th className="px-2 py-2 text-right">Net 5bp</th>
                        <th className="px-2 py-2 text-right">Net 10bp</th>
                        <th className="px-2 py-2 text-right">Net 25bp</th>
                        <th className="px-2 py-2 text-right">Base Sh</th>
                        <th className="px-2 py-2 text-right">Δ Sh</th>
                        <th className="px-3 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                      {assetAuditRows.map((row) => {
                        const m = row.metrics
                        const lowN = isLowSampleAudit(m)
                        const baseSh =
                          auditHorizon === "5D"
                            ? row.baseline.sharpe5d
                            : row.baseline.sharpe20d
                        const chosenLive = m ? pickSharpeByTier(m, costTier) : null
                        const delta =
                          chosenLive !== null && typeof baseSh === "number"
                            ? chosenLive - baseSh
                            : lowN
                              ? null
                              : row.vsBaseline.deltaSharpe20d
                        return (
                          <tr key={row.symbol} className="hover:bg-secondary/35">
                            <td className="px-3 py-1.5 font-semibold text-foreground">
                              <button
                                type="button"
                                onClick={() => openAssetDeepDive(row.symbol)}
                                className="cursor-pointer hover:text-[var(--accent-phi)] hover:underline"
                              >
                                {row.symbol}
                              </button>
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {m?.nSignals ?? 0}
                            </td>
                            <td
                              className="px-2 py-1.5 text-right"
                              style={{
                                color:
                                  m?.ic !== null && m?.ic !== undefined
                                    ? m.ic >= 0
                                      ? "var(--semantic-profit)"
                                      : "var(--semantic-loss)"
                                    : "var(--ink-muted)"
                              }}
                            >
                              {m?.ic !== null && m?.ic !== undefined ? formatSigned(m.ic, 3) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right text-foreground">
                              {m?.hitRate !== null && m?.hitRate !== undefined
                                ? `${formatNumber(m.hitRate, 1)}%`
                                : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                              {renderSharpeCell(m?.grossSharpe ?? m?.sharpe, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {renderSharpeCell(m?.netSharpe5bp, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {renderSharpeCell(m?.netSharpe10bp, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {renderSharpeCell(m?.netSharpe25bp, lowN)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--accent-phi)]">
                              {typeof baseSh === "number" ? formatSigned(baseSh, 2) : "—"}
                            </td>
                            <td
                              className="px-2 py-1.5 text-right font-semibold"
                              style={{
                                color:
                                  delta !== null && delta !== undefined
                                    ? delta >= 0
                                      ? "var(--semantic-profit)"
                                      : "var(--semantic-loss)"
                                    : "var(--ink-muted)"
                              }}
                            >
                              {delta !== null && delta !== undefined ? formatSigned(delta, 2) : "—"}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <Badge variant={statusBadgeVariant(row.vsBaseline.status)}>
                                {formatAuditStatus(row.vsBaseline.status, isId)}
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
    </div>
  )
}
