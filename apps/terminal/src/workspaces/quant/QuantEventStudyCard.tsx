import { useMemo, useState } from "react"
import {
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
import { CalendarCheck } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import type { QuantEventStudiesBundle, QuantGlobalEventStudiesBundle } from "@/lib/api"
import { buildEventStudyReceipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { QuantEventCarFanChart } from "./QuantEventCarFanChart"
import { QuantEventStudyTables } from "./QuantEventStudyTables"
import {
  CONDITION_OPTIONS,
  EVENT_TYPE_OPTIONS,
  getEventBucketOptions,
  type EventHorizonKey,
  type EventTypeKey,
  type SliceConditionKey,
  type SurpriseBucketKey
} from "./quantEventConfig"

const GLOBAL_COUNTRY_CCY: Readonly<Record<string, string>> = {
  EU: "EUR", DE: "EUR", UK: "GBP", GB: "GBP", JP: "JPY", AU: "AUD", CA: "CAD", CH: "CHF", NZ: "NZD", CN: "CNY"
}

export interface QuantEventStudyCardProps {
  readonly eventStudies: QuantEventStudiesBundle | null
  readonly globalEventStudies?: QuantGlobalEventStudiesBundle | null
  readonly isPending: boolean
  readonly theme: "dark" | "light"
  readonly isId: boolean
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
}

export function QuantEventStudyCard({
  eventStudies,
  globalEventStudies = null,
  isPending,
  theme,
  isId,
  onOpenAssetDeepDive,
  onOpenSeriesProvenance
}: QuantEventStudyCardProps) {
  const [region, setRegion] = useState<"US" | "GLOBAL">("US")
  const [economyFilter, setEconomyFilter] = useState<string>("ALL")
  const [globalFamily, setGlobalFamily] = useState<string>("EU_CPI")
  const [eventType, setEventType] = useState<EventTypeKey>("CPI")
  const [bucket, setBucket] = useState<SurpriseBucketKey>("ALL")
  const [condition, setCondition] = useState<SliceConditionKey>("ALL")
  const [eventHorizon, setEventHorizon] = useState<EventHorizonKey>("D+1")
  const [carAsset, setCarAsset] = useState<string>("XAUUSD")

  const globalStudiesEntries = useMemo(
    () => Object.values(globalEventStudies?.studies ?? {}),
    [globalEventStudies]
  )
  const globalEconomies = useMemo(() => {
    const raw = globalEventStudies?.economies ?? []
    return raw.length > 0 ? raw : Array.from(new Set(globalStudiesEntries.map((s) => s.country)))
  }, [globalEventStudies?.economies, globalStudiesEntries])
  const filteredGlobalFamilies = useMemo(
    () => (economyFilter === "ALL" ? globalStudiesEntries : globalStudiesEntries.filter((s) => s.country === economyFilter)),
    [globalStudiesEntries, economyFilter]
  )
  const activeGlobalStudy = useMemo(
    () => filteredGlobalFamilies.find((s) => s.family === globalFamily) ?? filteredGlobalFamilies[0] ?? null,
    [filteredGlobalFamilies, globalFamily]
  )
  const globalBarData = useMemo(() => {
    if (!activeGlobalStudy) return []
    return (activeGlobalStudy.targetAssets ?? [])
      .map((sym) => {
        const entry = activeGlobalStudy.assets?.[sym]
        const h = entry?.byBucket?.[bucket]?.[eventHorizon]
        const med = typeof h?.median === "number" && Number.isFinite(h.median) ? h.median : null
        return {
          symbol: sym,
          median: med,
          hitRate: typeof h?.hitRate === "number" && Number.isFinite(h.hitRate) ? h.hitRate : null,
          iqr: typeof h?.iqr === "number" && Number.isFinite(h.iqr) ? h.iqr : null,
          n: h?.n ?? 0,
          slope: typeof entry?.pooled?.reactionSlope === "number" ? entry.pooled.reactionSlope : null,
          cont: typeof entry?.continuationRatePct === "number" ? entry.continuationRatePct : null
        }
      })
      .filter((r) => r.median !== null)
  }, [activeGlobalStudy, bucket, eventHorizon])

  const mpPosColor = theme === "light" ? "#b42318" : "#f87171"
  const mpNegColor = theme === "light" ? "#146c43" : "#34d399"
  const cbiPosColor = theme === "light" ? "#0369a1" : "#38bdf8"
  const cbiNegColor = theme === "light" ? "#b45309" : "#fbbf24"
  const fomcBarOpacity = theme === "light" ? 0.78 : 0.68

  const activeStudy = eventStudies?.studies?.[eventType] ?? null

  const activeSlice = useMemo(() => {
    if (!activeStudy) return null
    if (condition === "ALL") {
      return activeStudy.byBucket?.[bucket] ?? null
    }
    if (condition.startsWith("Q:")) {
      const q = condition.slice(2)
      return activeStudy.byQuadrant?.[q]?.[bucket] ?? null
    }
    const jk = condition.slice(3)
    return activeStudy.byJkShock?.[jk]?.[bucket] ?? null
  }, [activeStudy, bucket, condition])

  const eventBarData = useMemo(() => {
    if (!activeSlice) return []
    const extraSymbols = Object.keys(activeSlice.assets ?? {}).filter(
      (s) => !(QUANT_CORE_ASSETS as readonly string[]).includes(s)
    )
    const orderedSymbols = [...QUANT_CORE_ASSETS, ...extraSymbols]
    return orderedSymbols
      .map((sym) => {
        const h = activeSlice.assets?.[sym]?.[eventHorizon]
        const med = typeof h?.median === "number" && Number.isFinite(h.median) ? h.median : null
        return {
          symbol: sym,
          median: med,
          hitRate: typeof h?.hitRate === "number" && Number.isFinite(h.hitRate) ? h.hitRate : null,
          iqr: typeof h?.iqr === "number" && Number.isFinite(h.iqr) ? h.iqr : null,
          n: h?.n ?? 0
        }
      })
      .filter((r) => r.median !== null)
  }, [activeSlice, eventHorizon])

  const activeBucketOptions = getEventBucketOptions(eventType, activeStudy?.polarity)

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

  return (
    <Card>
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2">
            <CalendarCheck size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId ? "Studi Kejutan Event Makro (" : "Macro Surprise "}
              <GlossaryTerm termKey="event_study_car" label="Event-Study CAR" />
              {isId ? ") & Dekomposisi FOMC" : " Viewer"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Saring reaksi harga D0 / D+1 / D+5 berdasarkan jenis rilis, besaran kejutan (±1σ), kuadran rezim, atau jenis guncangan bank sentral (Moneter Murni vs Informasi)."
              : "Filter D0 / D+1 / D+5 returns by release type, surprise bucket (±1σ), macro quadrant, or Jarociński–Karadi shock type (Pure Monetary vs CB Info)."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-[36px]">
          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => setRegion("US")}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-[11px] font-semibold transition-colors",
                region === "US" ? "bg-card text-[var(--accent-phi)] shadow-xs" : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              <CurrencyFlagBadge currency="USD" size="xs" />
              <span>{isId ? "AS (12 Event)" : "US (12 Events)"}</span>
            </button>
            <button
              type="button"
              onClick={() => setRegion("GLOBAL")}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-[11px] font-semibold transition-colors",
                region === "GLOBAL" ? "bg-card text-[var(--accent-phi)] shadow-xs" : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              <CurrencyFlagBadge currency="EUR" size="xs" />
              <span>{isId ? `Global G8+CN (${globalStudiesEntries.length || 22} Event)` : `Global G8+CN (${globalStudiesEntries.length || 22} Events)`}</span>
            </button>
          </div>
          {region === "US" && activeStudy && (
            <AuditMathButton
              receipt={buildEventStudyReceipt({
                eventType,
                bucket,
                symbol: carAsset,
                study: activeStudy,
                slice: activeSlice ?? undefined
              })}
            />
          )}
          {region === "US" && (
            <AuditExportMenu
              title={`${eventType} Event-Study CAR`}
              formula="CAR(t) = (Price(t_0 + t) / Price(t_0 - 1) - 1) * 100"
              csvFilename={`arkwatch-event-study-${eventType.toLowerCase()}.csv`}
              csvHeaders={["event_type", "bucket", "horizon", "symbol", "median_pct", "hit_rate_pct", "iqr_pct", "n"]}
              csvRows={eventBarData.map((r) => [eventType, bucket, eventHorizon, r.symbol, r.median, r.hitRate, r.iqr, r.n])}
              ledgerKind="events"
              ledgerEventType={eventType}
            />
          )}
          {region === "US" && (
            <div className="inline-flex flex-wrap gap-0.5 rounded-[4px] border border-border bg-secondary p-0.5">
              {EVENT_TYPE_OPTIONS.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setEventType(ev.id)}
                  className={cn(
                    "font-mono-num min-h-[36px] cursor-pointer rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                    eventType === ev.id
                      ? "bg-card text-[var(--accent-phi)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? ev.labelId : ev.labelEn}
                </button>
              ))}
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {region === "GLOBAL" ? (
          isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : !globalEventStudies || globalStudiesEntries.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
              {isId ? "Bundel studi event Global G8+CN belum tersedia pada sinkronisasi terbaru." : "Global G8+CN event-study bundle is not yet populated."}
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEconomyFilter("ALL")}
                  className={cn(
                    "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[11px] font-medium",
                    economyFilter === "ALL" ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]" : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
                  )}
                >
                  {isId ? `Semua (${globalStudiesEntries.length})` : `All (${globalStudiesEntries.length})`}
                </button>
                {globalEconomies.map((ec) => (
                  <button
                    key={ec}
                    type="button"
                    onClick={() => setEconomyFilter(ec)}
                    className={cn(
                      "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium",
                      economyFilter === ec ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]" : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
                    )}
                  >
                    <CurrencyFlagBadge currency={GLOBAL_COUNTRY_CCY[ec] ?? "EUR"} size="xs" title={ec} />
                    <span>{ec}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filteredGlobalFamilies.map((st) => (
                  <button
                    key={st.family}
                    type="button"
                    onClick={() => setGlobalFamily(st.family)}
                    className={cn(
                      "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      activeGlobalStudy?.family === st.family
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-border bg-card text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    <CurrencyFlagBadge currency={GLOBAL_COUNTRY_CCY[st.country] ?? "EUR"} size="xs" />
                    <span>{st.label}</span>
                    <span className="text-[10px] text-[var(--ink-muted)]">n={st.totalEvents}</span>
                  </button>
                ))}
              </div>

              {activeGlobalStudy && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-secondary/25 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={bucket}
                        onChange={(e) => setBucket(e.target.value as SurpriseBucketKey)}
                        aria-label={isId ? "Kelompok kejutan global" : "Global surprise bucket"}
                        className="font-mono-num min-h-[36px] rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
                      >
                        {getEventBucketOptions("CPI").map((b) => (
                          <option key={b.id} value={b.id}>{isId ? b.labelId : b.labelEn}</option>
                        ))}
                      </select>
                      <div className="inline-flex rounded-[4px] border border-border bg-card p-0.5">
                        {(["D0", "D+1", "D+5"] as const).map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => setEventHorizon(h)}
                            className={cn(
                              "font-mono-num min-h-[36px] cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium sm:min-h-0",
                              eventHorizon === h ? "bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]" : "text-[var(--ink-secondary)]"
                            )}
                          >
                            {h}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="font-mono-num flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                      <Badge variant="phi">n = {activeGlobalStudy.totalEvents}</Badge>
                      {activeGlobalStudy.dateRange && (
                        <span>{activeGlobalStudy.dateRange[0]} → {activeGlobalStudy.dateRange[1]}</span>
                      )}
                    </div>
                  </div>

                  {globalBarData.length > 0 && (
                    <div className="w-full max-w-full overflow-x-auto rounded-[6px] border border-border bg-card p-3">
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CurrencyFlagBadge currency={GLOBAL_COUNTRY_CCY[activeGlobalStudy.country] ?? "EUR"} size="xs" />
                          <span>{activeGlobalStudy.label} ({bucket} · {eventHorizon})</span>
                        </span>
                        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">%</span>
                      </div>
                      <div className="h-56" style={{ minWidth: Math.max(420, globalBarData.length * 56) }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={globalBarData} margin={{ top: 8, right: 8, left: -8, bottom: 8 }}>
                            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                            <XAxis dataKey="symbol" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                            <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} tickFormatter={(v) => `${v}%`} />
                            <Tooltip content={<ChartTooltip valueFormatter={(v) => typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)} />} cursor={RECHARTS_BAR_CURSOR} />
                            <ReferenceLine y={0} stroke="var(--border-strong)" />
                            <Bar dataKey="median" name={`Median ${eventHorizon} (%)`} isAnimationActive={false}>
                              {globalBarData.map((row) => (
                                <Cell key={row.symbol} fill={row.median !== null && row.median > 0 ? "var(--semantic-profit)" : row.median !== null && row.median < 0 ? "var(--semantic-loss)" : "var(--ink-secondary)"} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full min-w-[620px] border-collapse text-xs">
                      <thead>
                        <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-3 py-2 text-left">{isId ? "Aset Target" : "Target Asset"}</th>
                          <th className="px-2 py-2 text-right">n</th>
                          <th className="px-2 py-2 text-right">D0 Med</th>
                          <th className="px-2 py-2 text-right">D+1 Med</th>
                          <th className="px-2 py-2 text-right">D+5 Med</th>
                          <th className="px-2 py-2 text-right">Hit% ({eventHorizon})</th>
                          <th className="px-2 py-2 text-right">β Pooled</th>
                          <th className="px-3 py-2 text-right">Cont%</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {(activeGlobalStudy.targetAssets ?? []).map((sym) => {
                          const ae = activeGlobalStudy.assets?.[sym]
                          const bkt = ae?.byBucket?.[bucket]
                          const d0 = bkt?.D0?.median ?? null
                          const d1 = bkt?.["D+1"]?.median ?? null
                          const d5 = bkt?.["D+5"]?.median ?? null
                          const hStats = bkt?.[eventHorizon]
                          const slope = ae?.pooled?.reactionSlope ?? null
                          return (
                            <tr key={sym} className="hover:bg-secondary/25">
                              <td className="px-3 py-1.5 font-semibold text-foreground">
                                <button type="button" onClick={() => onOpenAssetDeepDive(sym)} className="cursor-pointer hover:text-[var(--accent-phi)] hover:underline">{sym}</button>
                              </td>
                              <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">{hStats?.n ?? 0}</td>
                              {[d0, d1, d5].map((v, idx) => (
                                <td key={idx} className="px-2 py-1.5 text-right" style={{ color: v === null ? "var(--ink-muted)" : v > 0 ? "var(--semantic-profit)" : v < 0 ? "var(--semantic-loss)" : "var(--ink-secondary)" }}>
                                  {v !== null ? `${formatSigned(v, 2)}%` : "-"}
                                </td>
                              ))}
                              <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">{typeof hStats?.hitRate === "number" ? `${formatNumber(hStats.hitRate, 0)}%` : "-"}</td>
                              <td className="px-2 py-1.5 text-right text-foreground">{typeof slope === "number" ? `${formatSigned(slope, 2)}%/σ` : "-"}</td>
                              <td className="px-3 py-1.5 text-right text-[var(--ink-secondary)]">{typeof ae?.continuationRatePct === "number" ? `${formatNumber(ae.continuationRatePct, 0)}%` : "-"}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )
        ) : (
          <div className="space-y-4">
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
                    "font-mono-num min-h-[36px] cursor-pointer rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:min-h-0 sm:py-1",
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

        {isPending ? (
          <Skeleton className="h-72 w-full" />
        ) : !eventStudies || !activeStudy ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Bundel studi event makro belum tersedia."
              : "Macro event-study bundle is not yet available."}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 xl:grid-cols-12">
              <div className="min-w-0 space-y-2 rounded-[6px] border border-border bg-card p-3.5 xl:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isId
                      ? `Return Median Lintas ${eventBarData.length} Aset (${eventType} · ${eventHorizon})`
                      : `${eventBarData.length}-Asset Median Reaction (${eventType} · ${eventHorizon})`}
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {isId ? "Satuan: %" : "Unit: %"}
                  </span>
                </div>
                {eventBarData.length > 0 ? (
                  <div className="w-full max-w-full overflow-x-auto pb-1">
                    <div
                      className="h-64"
                      style={{ minWidth: Math.max(520, eventBarData.length * 30) }}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={eventBarData} margin={{ top: 8, right: 8, left: -8, bottom: 28 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis dataKey="symbol" interval={0} angle={-35} textAnchor="end" height={52} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                          <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} tickFormatter={(v) => `${v}%`} />
                          <Tooltip
                            content={
                              <ChartTooltip
                                valueFormatter={(v, name) =>
                                  typeof v === "number" ? (name.includes("Hit") ? `${v.toFixed(1)}%` : `${formatSigned(v, 2)}%`) : String(v)
                                }
                              />
                            }
                            cursor={RECHARTS_BAR_CURSOR}
                          />
                          <ReferenceLine y={0} stroke="var(--border-strong)" />
                          <Bar dataKey="median" name={`Median ${eventHorizon} (%)`} isAnimationActive={false}>
                            {eventBarData.map((row) => (
                              <Cell
                                key={row.symbol}
                                fill={row.median === null ? "var(--ink-muted)" : row.median > 0 ? "var(--semantic-profit)" : row.median < 0 ? "var(--semantic-loss)" : "var(--ink-secondary)"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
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
                {Array.isArray(eventStudies.jkCumulativeFomc) && eventStudies.jkCumulativeFomc.length > 0 ? (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={[...eventStudies.jkCumulativeFomc]} margin={{ top: 8, right: 10, left: -8, bottom: 2 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} minTickGap={22} />
                        <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} tickFormatter={(v) => `${v}bp`} />
                        <Tooltip content={<ChartTooltip valueFormatter={(v) => typeof v === "number" ? `${formatSigned(v, 1)} bp` : String(v)} />} cursor={RECHARTS_LINE_CURSOR} />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                        <Bar dataKey="mpPmBp" name="MP (Meeting bp)" fill={mpPosColor} fillOpacity={fomcBarOpacity} isAnimationActive={false}>
                          {eventStudies.jkCumulativeFomc.map((pt, idx) => (
                            <Cell key={`mp-${pt.ts ?? idx}`} fill={typeof pt.mpPmBp !== "number" || pt.mpPmBp === 0 ? "var(--ink-muted)" : pt.mpPmBp > 0 ? mpPosColor : mpNegColor} />
                          ))}
                        </Bar>
                        <Bar dataKey="cbiPmBp" name="CBI (Meeting bp)" fill={cbiPosColor} fillOpacity={fomcBarOpacity} isAnimationActive={false}>
                          {eventStudies.jkCumulativeFomc.map((pt, idx) => (
                            <Cell key={`cbi-${pt.ts ?? idx}`} fill={typeof pt.cbiPmBp !== "number" || pt.cbiPmBp === 0 ? "var(--ink-muted)" : pt.cbiPmBp > 0 ? cbiPosColor : cbiNegColor} />
                          ))}
                        </Bar>
                        <Line type="monotone" dataKey="cumMpPmBp" name={isId ? "Kumulatif MP (bp)" : "Cumulative MP (bp)"} stroke={mpPosColor} strokeWidth={2} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey="cumCbiPmBp" name={isId ? "Kumulatif CBI (bp)" : "Cumulative CBI (bp)"} stroke={cbiPosColor} strokeWidth={2} dot={false} isAnimationActive={false} />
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

            <QuantEventCarFanChart
              activeSlice={activeSlice}
              theme={theme}
              isId={isId}
              carAsset={carAsset}
              onChangeCarAsset={setCarAsset}
            />

            <QuantEventStudyTables
              eventType={eventType}
              activeSlice={activeSlice}
              recentPrints={recentPrints}
              isId={isId}
              onOpenAssetDeepDive={onOpenAssetDeepDive}
              onOpenSeriesProvenance={onOpenSeriesProvenance}
            />
          </div>
        )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
