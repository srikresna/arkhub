import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  Broadcast,
  Crosshair,
  Gauge,
  GitBranch,
  Scales,
  ShieldWarning
} from "@phosphor-icons/react"
import type {
  TraceDriverDomain,
  TracePillarId,
  TracePipeId,
  WatchTransmissionTraceResponse
} from "@phark/shared"
import { watchApi } from "@/lib/api"
import type { PageId } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { TransmissionTraceRawStage } from "./TransmissionTraceRawStage"

export type TraceStepNumber = 5 | 4 | 3 | 2 | 1

export interface TransmissionReverseTracePanelProps {
  readonly symbol: string
  readonly auditAllMode: boolean
  readonly initialStep?: TraceStepNumber
  readonly initialPillar?: TracePillarId | null
  readonly isId: boolean
  readonly preloadedTrace?: WatchTransmissionTraceResponse | null
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
  readonly onOpenCatalogSeries?: (seriesId: string) => void
}

const TRACE_STEPS: readonly {
  readonly step: TraceStepNumber
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { step: 5, labelId: "5 · Hasil Akhir", labelEn: "5 · Final Outcome" },
  { step: 4, labelId: "4 · Gate & Flow", labelEn: "4 · Gates & Flow" },
  { step: 3, labelId: "3 · Driver & Pipa", labelEn: "3 · Drivers & Pipes" },
  { step: 2, labelId: "2 · Pilar & Rumus", labelEn: "2 · Pillars & Formulas" },
  { step: 1, labelId: "1 · Data Mentah", labelEn: "1 · Raw PG17 Data" }
]

const PIPE_META: Readonly<Record<TracePipeId, { readonly label: string; readonly color: string }>> = {
  l2_rates: { label: "TIPS / Rates", color: "var(--accent-phi)" },
  l2_liquidity: { label: "Liquidity", color: "var(--semantic-profit)" },
  l2_credit: { label: "Credit / Vol", color: "var(--semantic-loss)" },
  l2_fx: { label: "Broad USD", color: "var(--semantic-warn)" }
}

function fmtSigned(v: number | null, d = 1, sfx = ""): string {
  if (v === null || !Number.isFinite(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(d)}${sfx}`
}

export function TransmissionReverseTracePanel({
  symbol,
  auditAllMode,
  initialStep = 5,
  initialPillar = null,
  isId,
  preloadedTrace = null,
  onNavigatePage,
  onOpenAssetDeepDive,
  onOpenSeriesProvenance,
  onOpenCatalogSeries
}: TransmissionReverseTracePanelProps) {
  const [activeStep, setActiveStep] = useState<TraceStepNumber>(initialStep)
  const [driverTab, setDriverTab] = useState<TraceDriverDomain | "ALL">("ALL")
  const [highlightedPillar, setHighlightedPillar] = useState<TracePillarId | null>(initialPillar)
  const [highlightedSeries, setHighlightedSeries] = useState<string | null>(null)

  const traceQuery = useQuery({
    queryKey: ["watch", "transmission", "trace", symbol],
    queryFn: ({ signal }) => watchApi.transmissionTrace(symbol, signal),
    enabled: Boolean(symbol) && preloadedTrace === null,
    staleTime: 60_000,
    retry: 1
  })

  const trace = preloadedTrace ?? traceQuery.data ?? null

  if (!trace && traceQuery.isPending) {
    return (
      <div className="space-y-2 rounded-[6px] border border-border bg-secondary/20 p-4 text-xs text-[var(--ink-muted)]">
        <div className="font-mono-num flex items-center gap-2 font-semibold text-foreground">
          <Crosshair size={14} className="animate-pulse text-[var(--accent-phi)]" />
          <span>
            {isId
              ? `Menelusuri jalur ${symbol} dari hasil akhir ke data mentah PG17...`
              : `Reverse-tracing ${symbol} from final verdict down to raw PG17 records...`}
          </span>
        </div>
        <div className="h-16 animate-pulse rounded-[5px] bg-secondary/50" />
      </div>
    )
  }

  if (!trace) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/20 p-3 text-xs">
        <span className="text-foreground">
          {isId
            ? `Gagal memuat jejak data mentah untuk ${symbol}.`
            : `Failed to load reverse trace for ${symbol}.`}
        </span>
        <Button variant="outline" size="xs" onClick={() => void traceQuery.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </div>
    )
  }

  const show = (step: TraceStepNumber) => auditAllMode || activeStep === step
  const s5 = trace.stage5Outcome
  const s4 = trace.stage4GatesAndFlow
  const s3 = trace.stage3DriversAndPipes
  const s2 = trace.stage2PillarsAndFormulas
  const s1 = trace.stage1RawEvidence

  const stepOrder: readonly TraceStepNumber[] = [5, 4, 3, 2, 1]
  const curIdx = stepOrder.indexOf(activeStep)

  const allDrivers =
    driverTab === "ALL"
      ? [...s3.driversByDomain.MACRO, ...s3.driversByDomain.FLOW, ...s3.driversByDomain.INTEL]
      : s3.driversByDomain[driverTab]

  const verdictVariant =
    s5.verdict === "TAILWIND" ? "profit" : s5.verdict === "HEADWIND" ? "loss" : "warn"

  return (
    <div className="space-y-3 rounded-[6px] border border-[var(--accent-phi)]/35 bg-secondary/15 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <GitBranch size={15} className="text-[var(--accent-phi)]" />
          <span className="font-mono-num text-xs font-semibold text-foreground">
            {isId
              ? `Jejak Balik ${trace.symbol} (${trace.name}) · Hasil Akhir → Data Mentah`
              : `Reverse Trace ${trace.symbol} (${trace.name}) · Outcome → Raw Data`}
          </span>
          <Badge variant={verdictVariant}>
            {s5.verdict} {fmtSigned(s5.score, 0)}
          </Badge>
          {trace.isDisplayOnly && (
            <Badge variant="outline">{isId ? "Lanjutan 39-Aset" : "Extended 39-Asset"}</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="phi" size="xs" onClick={() => onOpenAssetDeepDive(trace.symbol)}>
            <span>{isId ? `Deep Dive ${trace.symbol}` : `${trace.symbol} Deep Dive`}</span>
            <ArrowRight size={12} />
          </Button>
        </div>
      </div>

      {!auditAllMode && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {TRACE_STEPS.map((st) => {
              const active = activeStep === st.step
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActiveStep(st.step)}
                  className={cn(
                    "font-mono-num min-h-8 cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10px] transition-colors sm:min-h-7",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-card/70 text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? st.labelId : st.labelEn}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="xs"
              disabled={curIdx <= 0}
              onClick={() => setActiveStep(stepOrder[Math.max(0, curIdx - 1)]!)}
            >
              <ArrowLeft size={11} />
              <span>{isId ? "Ke Hasil" : "Up"}</span>
            </Button>
            <Button
              variant="phi"
              size="xs"
              disabled={curIdx >= stepOrder.length - 1}
              onClick={() => setActiveStep(stepOrder[Math.min(stepOrder.length - 1, curIdx + 1)]!)}
            >
              <span>{isId ? "Telusuri Lebih Dalam" : "Trace Deeper"}</span>
              <ArrowRight size={11} />
            </Button>
          </div>
        </div>
      )}

      {show(5) && (
        <div className="space-y-2.5 rounded-[6px] border border-border bg-card/90 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Gauge size={14} className="text-[var(--accent-phi)]" />
              <span className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
                {isId ? "Tahap 5 · Hasil Akhir & Dekomposisi Skor" : "Stage 5 · Final Outcome & Score Waterfall"}
              </span>
            </div>
            {s5.closePrice !== null && (
              <span className="font-mono-num text-[10.5px] text-[var(--ink-secondary)]">
                EOD {s5.closePrice.toLocaleString("en-US", { maximumFractionDigits: 4 })} ({s5.priceAsOf ?? "—"}) · 20D{" "}
                {fmtSigned(s5.chg20dPct, 1, "%")}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-[5px] border border-border bg-secondary/20 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                {isId ? "Putusan & Action" : "Verdict & Action"}
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {s5.verdict} {fmtSigned(s5.score, 0)}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                {s5.actionBucket ?? "—"} · Risk {s5.maxRiskScalar !== null ? `${s5.maxRiskScalar.toFixed(2)}x` : "—"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/20 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                {isId ? "Waterfall Skor (M / F / I)" : "Score Waterfall (M / F / I)"}
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-1.5 text-xs font-semibold">
                <span className={s5.scoreWaterfall.macroContribution >= 0 ? "text-[var(--semantic-profit)]" : "text-[var(--semantic-loss)]"}>
                  M {fmtSigned(s5.scoreWaterfall.macroContribution, 0)}
                </span>
                <span className={s5.scoreWaterfall.flowContribution >= 0 ? "text-[var(--semantic-profit)]" : "text-[var(--semantic-loss)]"}>
                  F {fmtSigned(s5.scoreWaterfall.flowContribution, 0)}
                </span>
                <span className="text-[var(--accent-phi)]">
                  I {fmtSigned(s5.scoreWaterfall.intelContribution, 0)}
                </span>
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {s5.scoreWaterfall.activeDriverCount}/{s5.scoreWaterfall.totalDriverCount}{" "}
                {isId ? "driver aktif" : "active drivers"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/20 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                {isId ? "Daya Jelaskan Makro (R²)" : "Macro Explanatory R²"}
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {s5.macroR2Pct !== null ? `${s5.macroR2Pct.toFixed(1)}%` : "—"}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {s5.vetoActive
                  ? `VETO: ${s5.vetoReasons.join(", ") || "ACTIVE"}`
                  : isId
                    ? "Tanpa Veto Keras"
                    : "No Hard Veto"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/20 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                {isId ? "Vol & Tail-Risk (Wave C)" : "Vol & Tail-Risk (Wave C)"}
              </div>
              <div className="font-mono-num mt-0.5 text-xs font-semibold text-foreground">
                {s5.waveC.harVol5dPct !== null ? `HAR 5D ${s5.waveC.harVol5dPct.toFixed(1)}%` : "HAR —"}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                {s5.waveC.cjmJumpProbPct !== null
                  ? `Jump ${s5.waveC.cjmJumpProbPct.toFixed(0)}%`
                  : s5.waveC.oilPhysicalRegime ?? s5.waveC.bojRisk ?? s5.waveC.boeStance ?? "Normal"}
                {s5.waveC.straddleRvRatio !== null ? ` · IV/RV ${s5.waveC.straddleRvRatio.toFixed(2)}x` : ""}
              </div>
            </div>
          </div>
        </div>
      )}

      {show(4) && (
        <div className="space-y-2.5 rounded-[6px] border border-border bg-card/90 p-3">
          <div className="flex items-center gap-1.5">
            <ShieldWarning size={14} className="text-[var(--accent-phi)]" />
            <span className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? "Tahap 4 · 5 Gate Rezim, Konfirmasi Flow COT & Katalis Aktif"
                : "Stage 4 · 5 Regime Gates, COT Flow Confirmation & Active Catalysts"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {s4.gates.map((gate) => (
              <button
                key={gate.id}
                type="button"
                onClick={() => onNavigatePage(gate.jumpPageId as PageId)}
                className={cn(
                  "flex cursor-pointer flex-col justify-between gap-1 rounded-[5px] border p-2 text-left transition-colors hover:border-[var(--accent-phi)]",
                  gate.appliesToAsset ? "border-border bg-secondary/30" : "border-border/60 bg-secondary/10 opacity-75"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[9.5px] font-semibold text-foreground">{gate.shortLabel}</span>
                  <Badge variant={gate.status === "BREAK" ? "warn" : gate.status === "WATCH" ? "phi" : "profit"}>
                    {gate.status}
                  </Badge>
                </div>
                <div className="font-mono-num text-[11px] font-semibold text-foreground">{gate.metric}</div>
                <p className="text-[10px] leading-snug text-[var(--ink-secondary)]">
                  {isId ? gate.effectId : gate.effectEn}
                </p>
              </button>
            ))}
          </div>

          {s4.positioning.available && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/20 px-3 py-2 text-[10.5px]">
              <div className="flex items-center gap-2">
                <Scales size={14} className="shrink-0 text-[var(--accent-phi)]" />
                <div>
                  <div className="font-mono-num font-semibold text-foreground">
                    {isId ? "Konfirmasi COT Institusi vs Ritel" : "COT Institutional vs Retail Confirmation"} (
                    {s4.positioning.asOf ?? "—"})
                  </div>
                  <div className="text-[var(--ink-secondary)]">
                    {isId ? s4.positioning.summaryId : s4.positioning.summaryEn}
                  </div>
                </div>
              </div>
              <div className="font-mono-num flex flex-wrap gap-2 text-[10px]">
                <Badge variant="phi">
                  Inst {fmtSigned(s4.positioning.instScore, 0)} (z {fmtSigned(s4.positioning.smartMoneyZ52w, 2)})
                </Badge>
                <Badge variant="outline">
                  {isId ? "Ritel" : "Retail"} {fmtSigned(s4.positioning.retailScore, 0)}
                </Badge>
              </div>
            </div>
          )}

          {s4.activeCatalysts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <Broadcast size={12} className="text-[var(--accent-phi)]" />
              {s4.activeCatalysts.slice(0, 3).map((cat) => (
                <Badge
                  key={`${cat.archetype}-${cat.headline.slice(0, 18)}`}
                  variant={cat.matchesAsset ? "warn" : "outline"}
                  title={cat.headline}
                >
                  {cat.label}
                  {cat.empiricalD5Pct !== null ? ` (D+5 ${fmtSigned(cat.empiricalD5Pct, 1, "%")})` : ""}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {show(3) && (
        <div className="space-y-2.5 rounded-[6px] border border-border bg-card/90 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? "Tahap 3 · Pembobotan Pipa Transmisi & Semua Driver Aset"
                : "Stage 3 · Transmission Pipe Shares & Full Asset Drivers"}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {(["ALL", "MACRO", "FLOW", "INTEL"] as const).map((tab) => {
                const count =
                  tab === "ALL"
                    ? s3.driversByDomain.MACRO.length + s3.driversByDomain.FLOW.length + s3.driversByDomain.INTEL.length
                    : s3.driversByDomain[tab].length
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDriverTab(tab)}
                    className={cn(
                      "font-mono-num cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] transition-colors",
                      driverTab === tab
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                        : "border-border bg-secondary/30 text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    {tab} ({count})
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(["l2_rates", "l2_liquidity", "l2_credit", "l2_fx"] as const).map((pid) => (
              <div key={pid} className="rounded-[5px] border border-border bg-secondary/20 px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[9.5px] text-[var(--ink-muted)]">
                  <span className="font-mono-num font-semibold">{PIPE_META[pid].label}</span>
                  <span className="font-mono-num font-semibold text-foreground">{s3.pipeShares[pid].toFixed(0)}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, s3.pipeShares[pid])}%`, backgroundColor: PIPE_META[pid].color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
            {allDrivers.map((drv) => (
              <div
                key={`${drv.domain}-${drv.id}`}
                className="flex flex-col justify-between gap-1.5 rounded-[5px] border border-border bg-secondary/15 px-2.5 py-2 text-[10.5px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant="outline">{drv.domain}</Badge>
                      <span className="font-semibold text-foreground">{drv.label}</span>
                    </div>
                    <div className="font-mono-num mt-0.5 text-[10px] text-[var(--accent-phi)]">{drv.reading}</div>
                  </div>
                  <Badge variant={drv.impact > 0 ? "profit" : drv.impact < 0 ? "loss" : "outline"}>
                    {drv.signedContribution > 0 ? `+${drv.signedContribution}` : drv.signedContribution} (w{drv.weight})
                  </Badge>
                </div>
                <p className="text-[10px] leading-snug text-[var(--ink-secondary)]">
                  {isId ? drv.reasonId || drv.reasonEn : drv.reasonEn || drv.reasonId}
                </p>
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {drv.pillarIds.map((pid) => (
                    <button
                      key={`${drv.id}-p-${pid}`}
                      type="button"
                      onClick={() => {
                        setHighlightedPillar(pid)
                        if (!auditAllMode) setActiveStep(2)
                      }}
                      className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-card px-1.5 py-0.5 text-[9.5px] text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
                    >
                      {isId ? `Lihat Pilar ${pid}` : `Inspect Pillar ${pid}`} →
                    </button>
                  ))}
                  {drv.linkSeries && (
                    <button
                      type="button"
                      onClick={() => {
                        setHighlightedSeries(drv.linkSeries)
                        if (!auditAllMode) setActiveStep(1)
                      }}
                      className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/30 px-1.5 py-0.5 text-[9.5px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
                    >
                      {drv.linkSeries} →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <TransmissionTraceRawStage
        stage2={s2}
        stage1={s1}
        showStage2={show(2)}
        showStage1={show(1)}
        highlightedPillar={highlightedPillar}
        highlightedSeries={highlightedSeries}
        isId={isId}
        onSelectSeries={(sid) => {
          setHighlightedSeries(sid)
          if (!auditAllMode) setActiveStep(1)
        }}
        onOpenSeriesProvenance={onOpenSeriesProvenance}
        onOpenCatalogSeries={onOpenCatalogSeries}
      />
    </div>
  )
}
