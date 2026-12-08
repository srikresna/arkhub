import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  ScatterChart,
  Scatter,
  CartesianGrid
} from "recharts"
import { ArrowRight, BookOpen, CheckCircle, GitBranch, Info, WarningCircle } from "@phosphor-icons/react"
import {
  PILLAR_IDS,
  WATCH_PRESETS,
  type CalcParams,
  type PillarId,
  type RecomputedMacroResult
} from "@phark/shared"
import { formatSigned } from "@/lib/format"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { buildDalioQuadrantReceipt, buildRegimeScoreReceipt } from "@/lib/auditReceipts"
import { buildWikiUrl, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { PresetControlBar } from "@/components/PresetControlBar"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { RegimeTimelineRibbon } from "@/components/RegimeTimelineRibbon"
import { LiquidityCycleGauge } from "@/components/LiquidityCycleGauge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tooltip as UiTooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { buildPillarConclusion } from "./macroSynthesis"
import {
  MacroDailyPulsePanel,
  type DailyLiquidityPulseData,
  type DailyPolicyPulseData
} from "./MacroDailyPulsePanel"
import { MacroDisclosurePill } from "./MacroDisclosurePill"
import { DALIO_QUADRANTS, PILLAR_LABELS } from "./macroWorkspaceConfig"
import type { MacroRegimePayload } from "./macroWorkspaceSelectors"

import { buildSymmetricAxisTicks } from "@/lib/i110TerminalHelpers"

export { buildSymmetricAxisTicks }

export function shouldShowPillarCWindowDisclosure(z: number, state: string): boolean {
  return z > 0 && /REACCEL/i.test(state)
}

export const PILLAR_TARGET_PAGES: Readonly<Record<PillarId, PageId>> = {
  A: "macro_rates",
  B: "macro_curve",
  C: "macro_inflation",
  D: "macro_growth",
  E: "liq_global",
  F: "risk_credit"
}

export const DALIO_CLICKABLE_TICKERS: readonly string[] = [
  "XAUUSD",
  "XAGUSD",
  "CL1",
  "BZ1",
  "HG1",
  "NQ1",
  "ES1",
  "YM1",
  "DXY",
  "BTCUSD",
  "ETHUSD"
]

const DALIO_TICKER_SPLIT_RE = /\b(XAUUSD|XAGUSD|CL1|BZ1|HG1|NQ1|ES1|YM1|DXY|BTCUSD|ETHUSD)\b/g
const DALIO_TICKER_SET = new Set<string>(DALIO_CLICKABLE_TICKERS)

export function parseDalioTickerSegments(
  text: string
): readonly { readonly text: string; readonly symbol: string | null }[] {
  return text
    .split(DALIO_TICKER_SPLIT_RE)
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      symbol: DALIO_TICKER_SET.has(part) ? part : null
    }))
}

interface MacroCompassViewProps {
  readonly locale: "id" | "en"
  readonly isId: boolean
  readonly modified: boolean
  readonly calcParams: CalcParams
  readonly regime: MacroRegimePayload | null
  readonly liveMacro: RecomputedMacroResult | null
  readonly isComputing: boolean
  readonly isComputeError: boolean
  readonly onRetryCompute: () => void
  readonly dailyPolicyPulse: DailyPolicyPulseData | null
  readonly dailyLiquidityPulse: DailyLiquidityPulseData | null
  readonly openGlossary: (key: string) => void
  readonly openPillarProvenance: (block: string) => void
}

export function MacroCompassView({
  locale,
  isId,
  modified,
  calcParams,
  regime,
  liveMacro,
  isComputing,
  isComputeError,
  onRetryCompute,
  dailyPolicyPulse,
  dailyLiquidityPulse,
  openGlossary,
  openPillarProvenance
}: MacroCompassViewProps) {
  const { theme, setPage, openAssetDeepDive } = useTerminal()
  const palette = useChartPalette(theme)
  const activeScore =
    modified && liveMacro
      ? liveMacro.regimeScore
      : (regime?.regime?.value ?? liveMacro?.regimeScore ?? null)
  const activeState =
    modified && liveMacro
      ? liveMacro.regimeLabel
      : (regime?.regime?.state ?? liveMacro?.regimeLabel ?? null)
  const activeQuad =
    modified && liveMacro
      ? liveMacro.quadrant
      : (regime?.quadrant?.current ?? liveMacro?.quadrant ?? "—")
  const regimeDeltaInfo = (() => {
    const unitSuffix = isId ? "h" : "d"
    if (modified && liveMacro && activeScore !== null) {
      const base =
        typeof regime?.regime?.value === "number"
          ? regime.regime.value
          : liveMacro.ghostBaseline.regimeScore
      return {
        value: Number((activeScore - base).toFixed(2)),
        windowLabel: "vs PIT"
      }
    }
    const wantShort = calcParams.deltaLookbackDays <= 5
    if (wantShort && typeof regime?.regime?.delta_5d === "number") {
      return {
        value: Number(regime.regime.delta_5d.toFixed(2)),
        windowLabel: `5${unitSuffix}`
      }
    }
    if (typeof regime?.regime?.delta_20d === "number") {
      return {
        value: Number(regime.regime.delta_20d.toFixed(2)),
        windowLabel: `20${unitSuffix}`
      }
    }
    if (typeof regime?.regime?.delta_5d === "number") {
      return {
        value: Number(regime.regime.delta_5d.toFixed(2)),
        windowLabel: `5${unitSuffix}`
      }
    }
    if (
      typeof regime?.regime?.value === "number" &&
      typeof regime?.regime?.prior_value === "number"
    ) {
      return {
        value: Number((regime.regime.value - regime.regime.prior_value).toFixed(2)),
        windowLabel: isId ? "sebelumnya" : "prior"
      }
    }
    return {
      value: null,
      windowLabel: `${calcParams.deltaLookbackDays}${unitSuffix}`
    }
  })()

  const pillarBars = PILLAR_IDS.map((blk: PillarId) => {
    const canon = regime?.pillars?.[blk]
    const liveP = liveMacro?.pillars[blk]
    const z =
      modified && liveP?.z !== null && liveP?.z !== undefined
        ? liveP.z
        : (typeof canon?.value === "number" ? canon.value : (liveP?.z ?? 0))
    const pitZ =
      typeof canon?.value === "number"
        ? canon.value
        : (liveMacro?.ghostBaseline.pillarScores[blk] ?? 0)
    const w = calcParams.pillarWeights[blk]
    const state = modified && liveP ? liveP.state : (canon?.state ?? liveP?.state ?? "N/A")
    return {
      block: blk,
      weightPct: Math.round(w * 100),
      z: Number(z.toFixed(2)),
      pitZ: Number(pitZ.toFixed(2)),
      contrib: Number((z * w).toFixed(3)),
      state,
      formula: canon?.lineage?.z_formula ?? "",
      conclusion: buildPillarConclusion(blk, z, state)
    }
  })

  const trail = regime?.quadrant?.trail_12m ?? []
  const rawGrowthMax = Math.max(2, ...trail.map((pt) => Math.abs(pt.growth_z)))
  const rawInflationMax = Math.max(2, ...trail.map((pt) => Math.abs(pt.inflation_heat)))
  const growthTicks = buildSymmetricAxisTicks(rawGrowthMax + 0.3)
  const inflationTicks = buildSymmetricAxisTicks(rawInflationMax + 0.3)
  const growthExtent = growthTicks[growthTicks.length - 1] ?? 3
  const inflationExtent = inflationTicks[inflationTicks.length - 1] ?? 3
  const currentQuadLow = String(activeQuad).toLowerCase()
  const disclosures = regime?.disclosures ?? null

  return (
    <div className="space-y-4">
      <PresetControlBar
        collapseInBeginner
        isComputing={isComputing}
        isError={isComputeError}
        onRetry={onRetryCompute}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="space-y-3 p-4 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Kompas Rezim Makro 6-Pilar (A–F)" : "6-Pillar Macro Regime Compass (A–F)"}
              </div>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span
                  className="font-mono-num text-3xl font-semibold"
                  style={{
                    color:
                      (activeScore ?? 0) > 0.3
                        ? "var(--semantic-profit)"
                        : (activeScore ?? 0) < -0.3
                          ? "var(--semantic-loss)"
                          : "var(--accent-phi)"
                  }}
                >
                  {activeScore !== null ? formatSigned(activeScore, 2) : "—"}
                </span>
                {activeState && (
                  <Badge
                    variant={
                      (activeScore ?? 0) > 0.3
                        ? "profit"
                        : (activeScore ?? 0) < -0.3
                          ? "loss"
                          : "phi"
                    }
                  >
                    {activeState}
                  </Badge>
                )}
                {modified && typeof regime?.regime?.value === "number" && (
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                    PIT: {formatSigned(regime.regime.value, 2)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <AuditMathButton
                receipt={buildRegimeScoreReceipt({
                  asOf: regime?.regime?.ts ?? "—",
                  score: activeScore,
                  quadrant: String(activeQuad),
                  pillars: pillarBars.map((p) => ({
                    code: p.block,
                    label: isId ? PILLAR_LABELS[p.block].id : PILLAR_LABELS[p.block].en,
                    z: p.z,
                    state: p.state,
                    weight: p.weightPct / 100
                  })),
                  notes: [
                    disclosures?.pillarEQtBaseline,
                    disclosures?.d032HyOas3yWindow
                  ].filter((x): x is string => Boolean(x))
                })}
              />
              <AuditExportMenu
                title="Master Macro Regime Score (A–F)"
                formula="RegimeScore = sum(w_i * z_i) / sum(w_i) (±3.0σ)"
                csvFilename="arkwatch-regime-pillars.csv"
                csvHeaders={["pillar", "weight_pct", "z_score", "pit_z", "contribution", "state", "formula"]}
                csvRows={pillarBars.map((p) => [p.block, p.weightPct, p.z, p.pitZ, p.contrib, p.state, p.formula])}
                seriesIds={["FRED:DGS2", "FRED:DFII10", "FRED:PCEPILFE", "FRED:CFNAIMA3", "FRED:WALCL", "FRED:BAMLH0A0HYM2"]}
              />
              <Button
                variant="secondary"
                size="xs"
                onClick={() => openGlossary("regime_score")}
                className="gap-1 border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                <BookOpen size={12} />
                <span>{isId ? "Rumus" : "Formula"}</span>
              </Button>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pillarBars} margin={{ left: 0, right: 8 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="block" tick={{ fill: "var(--ink-primary)", fontSize: 11 }} />
                <YAxis domain={[-3, 3]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                <ReferenceLine y={0} stroke="var(--border-strong)" />
                <Bar dataKey="z" name="Active Z" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {pillarBars.map((p) => (
                    <Cell
                      key={p.block}
                      fill={p.z > 0.2 ? palette.emerald : p.z < -0.2 ? palette.rose : palette.gold}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="space-y-3 p-4 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              {isId
                ? "4 Kuadran Dalio · Pertumbuhan × Inflasi"
                : "Dalio 4-Quadrant Growth × Inflation"}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <AuditMathButton
                ariaLabel={isId ? "Audit / Math Kuadran Dalio" : "Dalio Quadrant Audit / Math"}
                receipt={buildDalioQuadrantReceipt({
                  asOf: regime?.regime?.ts ?? "—",
                  quadrant: String(activeQuad),
                  growthZ: regime?.quadrant?.growth_z ?? pillarBars.find((p) => p.block === "D")?.z ?? null,
                  inflationZ: regime?.quadrant?.inflation_heat ?? (pillarBars.find((p) => p.block === "C") ? -pillarBars.find((p) => p.block === "C")!.z : null)
                })}
              />
              <Badge variant="phi">{activeQuad}</Badge>
            </div>
          </div>

          {trail.length > 0 && (
            <div className="relative h-48 w-full">
              <span className="font-mono-num pointer-events-none absolute top-2 left-11 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--semantic-loss)] uppercase">
                {isId ? "Stagflasi" : "Stagflation"}
              </span>
              <span className="font-mono-num pointer-events-none absolute top-2 right-4 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--semantic-warn)] uppercase">
                {isId ? "Reflasi" : "Reflation"}
              </span>
              <span className="font-mono-num pointer-events-none absolute bottom-7 left-11 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--ink-secondary)] uppercase">
                {isId ? "Deflasi" : "Deflation"}
              </span>
              <span className="font-mono-num pointer-events-none absolute right-4 bottom-7 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--semantic-profit)] uppercase">
                Goldilocks
              </span>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 6, right: 12, bottom: 6, left: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="growth_z"
                    name="Growth Z"
                    domain={[-growthExtent, growthExtent]}
                    ticks={[...growthTicks]}
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="inflation_heat"
                    name="Inflation Heat"
                    domain={[-inflationExtent, inflationExtent]}
                    ticks={[...inflationTicks]}
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={34}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <ReferenceLine x={0} stroke="var(--border-strong)" />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Scatter name="12M Trail" data={[...trail]} fill={palette.gold} isAnimationActive={false} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {DALIO_QUADRANTS.map((q) => {
              const isAct = q.matchKeys.some((k) => currentQuadLow.includes(k))
              return (
                <div
                  key={q.id}
                  className={cn(
                    "rounded-[5px] border p-2",
                    isAct
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
                      : "border-border bg-secondary/35"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <strong className="text-foreground">{isId ? q.titleId : q.titleEn}</strong>
                    <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                      {isId ? q.axesId : q.axesEn}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[10px] text-[var(--semantic-profit)]">
                    <span>▲</span>
                    {parseDalioTickerSegments(isId ? q.tailwindsId : q.tailwindsEn).map((seg, idx) =>
                      seg.symbol ? (
                        <button
                          key={`${q.id}-tw-${seg.symbol}-${idx}`}
                          type="button"
                          onClick={() => openAssetDeepDive(seg.symbol!)}
                          className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/30 px-1 py-0.2 font-semibold text-[var(--semantic-profit)] underline-offset-2 transition-colors hover:border-[var(--semantic-profit)] hover:underline"
                        >
                          {seg.symbol}
                        </button>
                      ) : (
                        <span key={`${q.id}-tw-t-${idx}`}>{seg.text}</span>
                      )
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[10px] text-[var(--semantic-loss)]">
                    <span>▼</span>
                    {parseDalioTickerSegments(isId ? q.headwindsId : q.headwindsEn).map((seg, idx) =>
                      seg.symbol ? (
                        <button
                          key={`${q.id}-hw-${seg.symbol}-${idx}`}
                          type="button"
                          onClick={() => openAssetDeepDive(seg.symbol!)}
                          className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)]/30 px-1 py-0.2 font-semibold text-[var(--semantic-loss)] underline-offset-2 transition-colors hover:border-[var(--semantic-loss)] hover:underline"
                        >
                          {seg.symbol}
                        </button>
                      ) : (
                        <span key={`${q.id}-hw-t-${idx}`}>{seg.text}</span>
                      )
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <LiveVerdictBanner
        input={{
          metricId: "MACRO_REGIME",
          lang: locale,
          value: activeScore,
          unit: "score",
          asOf: regime?.regime?.ts ?? null,
          freq: "D",
          delta: regimeDeltaInfo.value,
          deltaWindowLabel: regimeDeltaInfo.windowLabel,
          state: activeState,
          extra: { quadrant: activeQuad, regimeLabel: activeState },
          simulationMeta: modified
            ? {
                isCustom: true,
                presetLabel: WATCH_PRESETS[calcParams.presetId].shortLabel,
                baselineValue:
                  typeof regime?.regime?.value === "number"
                    ? formatSigned(regime.regime.value, 2)
                    : null
              }
            : null
        }}
      />

      <RegimeTimelineRibbon
        activeQuadrant={String(activeQuad)}
        activeRegimeScore={activeScore}
      />

      <LiquidityCycleGauge compact />

      <MacroDailyPulsePanel
        policy={dailyPolicyPulse}
        liquidity={dailyLiquidityPulse}
        isId={isId}
        openGlossary={openGlossary}
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {pillarBars.map((p) => {
          const meta = PILLAR_LABELS[p.block]
          const targetPage = PILLAR_TARGET_PAGES[p.block]
          return (
            <Card
              key={p.block}
              className="group space-y-1.5 p-3 text-xs transition-colors hover:border-[var(--accent-phi)]"
            >
              <button
                type="button"
                onClick={() => setPage(targetPage)}
                className="w-full cursor-pointer space-y-1.5 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground transition-colors group-hover:text-[var(--accent-phi)]">
                    {isId ? meta.id : meta.en}
                  </span>
                  <Badge variant={p.z > 0.2 ? "profit" : p.z < -0.2 ? "loss" : "phi"}>
                    z {formatSigned(p.z, 2)} · {p.weightPct}%
                  </Badge>
                </div>
                <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {isId ? p.conclusion.verdictId : p.conclusion.verdictEn}
                </p>
              </button>
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {p.state}
                  </span>
                  {p.block === "C" && shouldShowPillarCWindowDisclosure(p.z, p.state) && (
                    <UiTooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={isId ? "Pilar C · Basis 60M vs Momentum 3M" : "Pillar C · 60M Baseline vs 3M Momentum"}
                          className="font-mono-num inline-flex cursor-help items-center gap-1 rounded-full border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/55 px-2 py-0.5 text-[10px] font-medium tracking-wide text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]/70 hover:bg-[var(--accent-phi-soft)]"
                        >
                          <Info size={11} weight="bold" aria-hidden="true" />
                          <span>60M vs 3M</span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm space-y-1.5 p-2.5 text-[11px] leading-relaxed">
                        <div className="font-semibold text-foreground">
                          {isId ? "Pilar C · Basis 60M vs Momentum 3M" : "Pillar C · 60M Baseline vs 3M Momentum"}
                        </div>
                        <p className="text-[var(--ink-secondary)]">
                          {isId
                            ? "Skor Z Pilar C diukur terhadap jendela 60 bulan (lebih dingin dibanding puncak inflasi 5T), sedangkan Status REACCEL mencerminkan akselerasi 3 bulan terakhir."
                            : "Pillar C Z-score is measured against a 60-month baseline (cooler than the 5Y inflation peak), while REACCEL state reflects 3-month annualized momentum."}
                        </p>
                      </TooltipContent>
                    </UiTooltip>
                  )}
                  {p.block === "E" && (
                    <MacroDisclosurePill
                      kind="pillar_e"
                      isId={isId}
                      apiNote={disclosures?.pillarEQtBaseline}
                    />
                  )}
                  {p.block === "F" && (
                    <MacroDisclosurePill
                      kind="pillar_f"
                      isId={isId}
                      apiNote={disclosures?.d032HyOas3yWindow}
                    />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="xs" onClick={() => openPillarProvenance(p.block)}>
                    <GitBranch size={11} aria-hidden="true" />
                    {isId ? "Audit Data" : "Data Audit"}
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setPage(targetPage)}
                    className="font-mono-num gap-1 text-[var(--accent-phi)]"
                  >
                    <span>{isId ? "Buka" : "Open"}</span>
                    <ArrowRight size={10} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      <CollapsibleDeepDive
        title={isId ? "Audit Identitas Makro & Formula Z-Score Pilar A–F" : "Macro Identity Checks & Pillar A–F Formulas"}
        badge={`${regime?.identity_checks?.length ?? 0} checks`}
        wikiHref={buildWikiUrl("/models/master-compass/", locale)}
        isId={isId}
      >
        <div className="space-y-3 text-xs">
          {(regime?.identity_checks ?? []).length > 0 && (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {(regime?.identity_checks ?? []).map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 p-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      {chk.status.toUpperCase() === "PASS" || chk.status.toUpperCase() === "OK" ? (
                        <CheckCircle size={13} className="text-[var(--semantic-profit)]" />
                      ) : (
                        <WarningCircle size={13} className="text-[var(--semantic-warn)]" />
                      )}
                      <span>{chk.label}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{chk.detail}</p>
                  </div>
                  <Badge variant="outline">{chk.status}</Badge>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1">
            {pillarBars.map((p) => (
              <div
                key={p.block}
                className="font-mono-num flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/30 px-2.5 py-1.5 text-[11px]"
              >
                <span className="font-semibold text-[var(--accent-phi)]">Pillar {p.block}</span>
                <span className="text-[var(--ink-secondary)]">{p.formula || "—"}</span>
              </div>
            ))}
          </div>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
