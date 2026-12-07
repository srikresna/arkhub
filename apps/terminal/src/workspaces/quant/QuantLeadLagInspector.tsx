import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { ArrowsLeftRight, ChartLineUp } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { getWatchQuantLeadLag } from "@/lib/api"
import { buildLeadLagReceipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { SeriesPickerAutocomplete } from "@/components/SeriesPickerAutocomplete"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ASSET_SHORT_NAMES, MACRO_FACTOR_SHORT_LABELS } from "./quantUiHelpers"

function formatPairLabel(code: string): string {
  return MACRO_FACTOR_SHORT_LABELS[code] ?? ASSET_SHORT_NAMES[code] ?? code
}

function formatStepUnitBadge(
  stepUnit: "trading_days" | "weeks" | "calendar_days" | undefined,
  isId: boolean
): { readonly badge: string; readonly unitSingular: string; readonly unitPlural: string } {
  if (stepUnit === "weeks") {
    return {
      badge: isId ? "Minggu" : "Weeks",
      unitSingular: isId ? "minggu" : "week",
      unitPlural: isId ? "minggu" : "weeks"
    }
  }
  if (stepUnit === "calendar_days") {
    return {
      badge: isId ? "Hari Kalender" : "Calendar Days",
      unitSingular: isId ? "hari kalender" : "calendar day",
      unitPlural: isId ? "hari kalender" : "calendar days"
    }
  }
  return {
    badge: isId ? "Hari Bursa" : "Trading Days",
    unitSingular: isId ? "hari bursa" : "trading day",
    unitPlural: isId ? "hari bursa" : "trading days"
  }
}

function formatPValue(p: number | null | undefined): string {
  if (p === null || p === undefined || !Number.isFinite(p)) return "—"
  if (p < 0.0001) return "<0.0001"
  if (p < 0.01) return p.toFixed(4)
  return p.toFixed(3)
}

const WEEKLY_SERIES_PATTERN = /^(MOF_BOJ:|STABLE:|CFTC:|COT:|FRED:WALCL|FRED:WDTGAL)/i

const MAX_LAG_OPTIONS = [10, 20, 40, 60] as const

const INSTITUTIONAL_PAIR_PRESETS: readonly {
  readonly label: string
  readonly seriesA: string
  readonly seriesB: string
}[] = [
  { label: "OFR:FSI_TOTAL ↔ ES1", seriesA: "OFR:FSI_TOTAL", seriesB: "PRICE:ES1" },
  { label: "CBOE:VVIX ↔ ES1", seriesA: "CBOE:VVIX", seriesB: "PRICE:ES1" },
  { label: "MoF Bonds ↔ USDJPY", seriesA: "MOF_BOJ:JP_OUTWARD_BONDS", seriesB: "PRICE:USDJPY" },
  { label: "Fiat Stables ↔ BTC", seriesA: "STABLE:FIAT_USD_B", seriesB: "PRICE:BTCUSD" }
]

export function QuantLeadLagInspector({
  seriesA,
  seriesB,
  onSwap,
  onChangeSeriesA,
  onChangeSeriesB
}: {
  readonly seriesA: string
  readonly seriesB: string
  readonly onSwap: () => void
  readonly onChangeSeriesA?: (seriesId: string) => void
  readonly onChangeSeriesB?: (seriesId: string) => void
}) {
  const { locale, theme } = useTerminal()
  const isId = locale === "id"
  const [maxLag, setMaxLag] = useState<number>(20)

  const leadLagQuery = useQuery({
    queryKey: ["watch", "quant", "lead-lag", seriesA, seriesB, maxLag],
    queryFn: ({ signal }) => getWatchQuantLeadLag(seriesA, seriesB, maxLag, signal),
    enabled: Boolean(seriesA && seriesB && seriesA !== seriesB),
    staleTime: 60_000
  })

  const data = leadLagQuery.data
  const isWeeklyPair =
    data?.stepUnit === "weeks" ||
    WEEKLY_SERIES_PATTERN.test(seriesA) ||
    WEEKLY_SERIES_PATTERN.test(seriesB)
  const stepMeta = formatStepUnitBadge(
    data?.stepUnit ?? (isWeeklyPair ? "weeks" : undefined),
    isId
  )
  const rollShortTag = isWeeklyPair ? "60W" : isId ? "60H" : "60D"
  const rollLongTag = isWeeklyPair ? "252W" : isId ? "252H" : "252D"

  const crit95 = data?.crit95 ?? data?.bestLag?.crit95 ?? null
  const critBonf95 = data?.critBonf95 ?? data?.bestLag?.critBonf95 ?? null

  const lagBars = useMemo(() => {
    if (!data) return []
    const bestSignificant =
      data.bestLag !== null &&
      data.bestLag.leader !== "NONE" &&
      data.bestLag.significant !== false
    return data.lags.map((pt) => ({
      k: pt.k,
      kLabel: pt.k > 0 ? `+${pt.k}` : String(pt.k),
      corr: pt.corr,
      n: pt.n,
      pValue: pt.pValue ?? null,
      bonfPValue: pt.bonfPValue ?? null,
      significant: pt.significant ?? false,
      isBest: bestSignificant && data.bestLag !== null && pt.k === data.bestLag.k
    }))
  }, [data])

  const rollingSeries = useMemo(() => {
    if (!data) return []
    const byDate = new Map<string, { ts: string; r60: number | null; r252: number | null }>()
    for (const [ts, val] of data.rolling60) {
      const existing = byDate.get(ts) ?? { ts, r60: null, r252: null }
      existing.r60 = val
      byDate.set(ts, existing)
    }
    for (const [ts, val] of data.rolling252) {
      const existing = byDate.get(ts) ?? { ts, r60: null, r252: null }
      existing.r252 = val
      byDate.set(ts, existing)
    }
    return Array.from(byDate.values()).sort((a, b) => a.ts.localeCompare(b.ts))
  }, [data])

  const bestIsSignificant = Boolean(
    data?.bestLag && data.bestLag.leader !== "NONE" && data.bestLag.significant !== false
  )

  const verdictText = useMemo(() => {
    if (!data?.bestLag || data.bestLag.corr === null) {
      return isId
        ? "Data tidak mencukupi untuk menentukan hubungan pemimpin–pengikut."
        : "Insufficient overlapping observations to determine lead–lag leadership."
    }
    const best = data.bestLag
    if (best.leader === "NONE" || best.significant === false) {
      return isId
        ? "Tidak ada hubungan lead–lag yang signifikan secara statistik (di bawah ambang Bonferroni 95%)"
        : "No statistically significant lead–lag relationship (below 95% Bonferroni threshold)"
    }
    const absK = Math.abs(best.k)
    const unitWord = absK === 1 ? stepMeta.unitSingular : stepMeta.unitPlural
    const rStr = formatSigned(best.corr, 2)
    if (best.leader === "SYNC" || absK === 0) {
      return isId
        ? `${seriesA} & ${seriesB} bergerak serempak (k = 0, r = ${rStr})`
        : `${seriesA} & ${seriesB} move synchronously (k = 0, r = ${rStr})`
    }
    if (best.leader === "A") {
      return isId
        ? `${seriesA} memimpin ${seriesB} sebesar ${absK} ${unitWord} (r = ${rStr})`
        : `${seriesA} leads ${seriesB} by ${absK} ${unitWord} (r = ${rStr})`
    }
    return isId
      ? `${seriesB} memimpin ${seriesA} sebesar ${absK} ${unitWord} (r = ${rStr})`
      : `${seriesB} leads ${seriesA} by ${absK} ${unitWord} (r = ${rStr})`
  }, [data?.bestLag, isId, seriesA, seriesB, stepMeta.unitPlural, stepMeta.unitSingular])

  return (
    <Card className="border-[var(--accent-phi)]/35">
      <CardHeader>
        <div className="space-y-1">
          <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
            <ChartLineUp size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId ? "Inspektor " : "Pair "}
              <GlossaryTerm termKey="granger_lead_lag" label="Lead–Lag" />
              {isId
                ? ` (±${data?.maxLag ?? 20} ${stepMeta.badge}) & Korelasi Bergulir`
                : ` (±${data?.maxLag ?? 20} ${stepMeta.badge}) & Rolling Correlation Inspector`}
            </span>
            <Badge variant="outline" className="font-mono-num text-[10px]">
              {stepMeta.badge}
            </Badge>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Klik sel mana saja pada matriks korelasi 14×14 atau tabel beta makro 14×8 di atas untuk memeriksa hubungan waktu, ambang signifikansi Bartlett/Bonferroni, dan stabilitas korelasi."
              : "Click any cell in the 14×14 correlation heatmap or 14×8 macro beta matrix above to inspect lead–lag timing, Bartlett/Bonferroni significance bands, and rolling stability."}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="font-mono-num flex items-center gap-1.5 rounded-[5px] border border-border bg-secondary/45 px-2.5 py-1 text-xs">
            <span className="font-semibold text-[var(--accent-phi)]">{seriesA}</span>
            <span className="text-[var(--ink-muted)]">({formatPairLabel(seriesA)})</span>
            <span className="text-[var(--ink-muted)]">vs</span>
            <span className="font-semibold text-foreground">{seriesB}</span>
            <span className="text-[var(--ink-muted)]">({formatPairLabel(seriesB)})</span>
          </div>
          <Button type="button" variant="outline" size="xs" onClick={onSwap} className="gap-1">
            <ArrowsLeftRight size={12} />
            <span>{isId ? "Tukar A ↔ B" : "Swap A ↔ B"}</span>
          </Button>
          {data && <AuditMathButton receipt={buildLeadLagReceipt(data)} />}
          {data && (
            <AuditExportMenu
              title={`Lead-Lag ${seriesA} vs ${seriesB}`}
              formula="rho(k) = corr(r_A(t), r_B(t + k))"
              csvFilename={`arkwatch-leadlag-${seriesA}-${seriesB}.csv`}
              csvHeaders={["lag_k", "corr", "n", "p_value", "bonf_p_value", "significant"]}
              csvRows={data.lags.map((l) => [l.k, l.corr ?? "", l.n, l.pValue ?? "", l.bonfPValue ?? "", l.significant ? "1" : "0"])}
              seriesIds={[data.resolvedSeriesA, data.resolvedSeriesB]}
            />
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2 rounded-[6px] border border-border bg-secondary/25 p-2.5">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="font-mono-num mb-1 text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Seri A (Pemimpin jika k > 0)" : "Series A (Leader when k > 0)"}
              </div>
              <SeriesPickerAutocomplete
                mode="single"
                compact
                isId={isId}
                value={seriesA}
                onSelect={(sid) => onChangeSeriesA?.(sid)}
                placeholder="Series A (e.g. OFR:FSI_TOTAL)"
              />
            </div>
            <div className="md:col-span-5">
              <div className="font-mono-num mb-1 text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Seri B (Target / Pengikut)" : "Series B (Target / Follower)"}
              </div>
              <SeriesPickerAutocomplete
                mode="single"
                compact
                isId={isId}
                value={seriesB}
                onSelect={(sid) => onChangeSeriesB?.(sid)}
                placeholder="Series B (e.g. PRICE:ES1)"
              />
            </div>
            <div className="md:col-span-2">
              <div className="font-mono-num mb-1 text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                Max Lag
              </div>
              <select
                value={maxLag}
                onChange={(e) => setMaxLag(Number(e.target.value))}
                aria-label="Max Lag"
                className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
              >
                {MAX_LAG_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    ±{v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Preset Institusi:" : "Institutional Presets:"}
            </span>
            {INSTITUTIONAL_PAIR_PRESETS.map((pr) => {
              const active = seriesA === pr.seriesA && seriesB === pr.seriesB
              return (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => {
                    onChangeSeriesA?.(pr.seriesA)
                    onChangeSeriesB?.(pr.seriesB)
                  }}
                  className="font-mono-num cursor-pointer rounded-[3px] border px-2 py-0.5 text-[10px] transition-colors"
                  style={{
                    background: active ? "var(--accent-phi-soft)" : "var(--bg-surface)",
                    color: active ? "var(--accent-phi)" : "var(--ink-secondary)",
                    borderColor: active ? "var(--accent-phi)" : "var(--border-subtle)"
                  }}
                >
                  {pr.label}
                </button>
              )
            })}
          </div>
        </div>

        {leadLagQuery.isPending ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : leadLagQuery.isError || !data ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/30 p-6 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Gagal menghitung korelasi silang lead–lag untuk pasangan ini."
              : "Unable to compute lead–lag cross-correlation for this pair."}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[6px] border border-border bg-secondary/25 px-3.5 py-2.5">
              <div
                className={
                  bestIsSignificant
                    ? "text-xs font-semibold text-foreground"
                    : "text-xs font-medium text-[var(--ink-secondary)]"
                }
              >
                {verdictText}
              </div>
              <div className="font-mono-num flex flex-wrap items-center gap-1.5 text-[11px]">
                <Badge variant="secondary">
                  Sync (k=0): {data.syncCorr !== null ? formatSigned(data.syncCorr, 2) : "—"}
                </Badge>
                <Badge variant={bestIsSignificant ? "phi" : "secondary"}>
                  Best Lag:{" "}
                  {data.bestLag && data.bestLag.corr !== null
                    ? `k = ${data.bestLag.k > 0 ? `+${data.bestLag.k}` : data.bestLag.k} (${formatSigned(data.bestLag.corr, 2)})`
                    : "—"}
                </Badge>
                {data.bestLag && (data.bestLag.pValue !== undefined || data.bestLag.bonfPValue !== undefined) && (
                  <Badge variant={bestIsSignificant ? "profit" : "outline"}>
                    p-val {formatPValue(data.bestLag.pValue)} · Bonf. p{" "}
                    {formatPValue(data.bestLag.bonfPValue)}
                  </Badge>
                )}
                <Badge variant="outline">
                  n = {formatNumber(data.alignedObs, 0)} {stepMeta.unitPlural}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isId
                      ? `Korelasi Silang Lead–Lag (k = −${data.maxLag} s.d. +${data.maxLag} ${stepMeta.unitPlural})`
                      : `Lead–Lag Cross-Correlation (k = −${data.maxLag} to +${data.maxLag} ${stepMeta.unitPlural})`}
                  </div>
                  <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                    {crit95 !== null && (
                      <span>±95% ({formatNumber(crit95, 2)})</span>
                    )}
                    {critBonf95 !== null && (
                      <span style={{ color: theme === "dark" ? "#fbbf24" : "#b45309" }}>
                        ±Bonf ({formatNumber(critBonf95, 2)})
                      </span>
                    )}
                    <span>
                      k &gt; 0: {seriesA} {isId ? "memimpin" : "leads"}
                    </span>
                  </div>
                </div>
                {lagBars.length > 0 ? (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={lagBars} margin={{ top: 8, right: 8, left: -14, bottom: 2 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="k"
                          tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                          interval={3}
                          tickFormatter={(v) => (Number(v) > 0 ? `+${v}` : String(v))}
                        />
                        <YAxis
                          domain={[-1, 1]}
                          ticks={[-1, -0.5, 0, 0.5, 1]}
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              labelFormatter={(k) => {
                                const num = Number(k)
                                const found = lagBars.find((b) => b.k === num)
                                const pPart =
                                  found && found.bonfPValue !== null
                                    ? ` · p=${formatPValue(found.pValue)} · Bonf.p=${formatPValue(found.bonfPValue)}`
                                    : ""
                                return `Lag k = ${num > 0 ? `+${num}` : num} ${stepMeta.unitPlural}${pPart}`
                              }}
                              valueFormatter={(v) =>
                                typeof v === "number" ? `r = ${formatSigned(v, 3)}` : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_BAR_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" />
                        <ReferenceLine x={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                        {crit95 !== null && crit95 > 0 && crit95 < 1 && (
                          <ReferenceLine
                            y={crit95}
                            stroke="var(--ink-muted)"
                            strokeOpacity={0.65}
                            strokeDasharray="4 4"
                          />
                        )}
                        {crit95 !== null && crit95 > 0 && crit95 < 1 && (
                          <ReferenceLine
                            y={-crit95}
                            stroke="var(--ink-muted)"
                            strokeOpacity={0.65}
                            strokeDasharray="4 4"
                          />
                        )}
                        {critBonf95 !== null && critBonf95 > 0 && critBonf95 < 1 && (
                          <ReferenceLine
                            y={critBonf95}
                            stroke={theme === "dark" ? "#fbbf24" : "#b45309"}
                            strokeWidth={1.3}
                            strokeDasharray="2 3"
                          />
                        )}
                        {critBonf95 !== null && critBonf95 > 0 && critBonf95 < 1 && (
                          <ReferenceLine
                            y={-critBonf95}
                            stroke={theme === "dark" ? "#fbbf24" : "#b45309"}
                            strokeWidth={1.3}
                            strokeDasharray="2 3"
                          />
                        )}
                        <Bar
                          dataKey="corr"
                          name={isId ? "Korelasi (r)" : "Correlation (r)"}
                          isAnimationActive={false}
                        >
                          {lagBars.map((entry) => (
                            <Cell
                              key={entry.k}
                              fill={
                                entry.corr === null
                                  ? "var(--ink-muted)"
                                  : entry.isBest
                                    ? "var(--accent-phi)"
                                    : entry.corr > 0
                                      ? theme === "dark"
                                        ? "#38bdf8"
                                        : "#0284c7"
                                      : entry.corr < 0
                                        ? theme === "dark"
                                          ? "#c084fc"
                                          : "#7e22ce"
                                        : "var(--ink-muted)"
                              }
                              fillOpacity={entry.isBest ? 1 : entry.significant ? 0.85 : 0.45}
                              stroke={entry.isBest ? "var(--ink-primary)" : "none"}
                              strokeWidth={entry.isBest ? 1.5 : 0}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Data lag belum tersedia." : "Lead–lag data unavailable."}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isId
                      ? `Korelasi Bergulir (${rollShortTag} & ${rollLongTag})`
                      : `Rolling Correlation (${rollShortTag} & ${rollLongTag})`}
                  </div>
                  <div className="font-mono-num flex items-center gap-2 text-[10px]">
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: theme === "dark" ? "#60a5fa" : "#1d4ed8" }}
                    >
                      ● {rollShortTag}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--accent-phi)]">
                      ● {rollLongTag}
                    </span>
                  </div>
                </div>
                {rollingSeries.length > 1 ? (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={rollingSeries}
                        margin={{ top: 8, right: 8, left: -14, bottom: 2 }}
                      >
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="ts"
                          tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                          minTickGap={30}
                          tickFormatter={(v) => String(v).slice(0, 7)}
                        />
                        <YAxis
                          domain={[-1, 1]}
                          ticks={[-1, -0.5, 0, 0.5, 1]}
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(v) =>
                                typeof v === "number" ? formatSigned(v, 3) : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                        <Line
                          type="monotone"
                          dataKey="r60"
                          name={isId ? `Korelasi ${rollShortTag}` : `${rollShortTag} Correlation`}
                          stroke={theme === "dark" ? "#60a5fa" : "#1d4ed8"}
                          strokeWidth={1.8}
                          dot={false}
                          connectNulls
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="r252"
                          name={isId ? `Korelasi ${rollLongTag}` : `${rollLongTag} Correlation`}
                          stroke="var(--accent-phi)"
                          strokeWidth={2}
                          dot={false}
                          connectNulls
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Histori korelasi bergulir belum mencukupi."
                      : "Insufficient history for rolling correlation."}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
