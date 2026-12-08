import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowCounterClockwise,
  ArrowRight,
  ArrowsClockwise,
  Calculator,
  Flask,
  ShieldWarning,
  Warning
} from "@phosphor-icons/react"
import {
  simulateWhatIfMacroShock,
  WHAT_IF_SHOCK_PRESETS,
  ZERO_WHAT_IF_SHOCKS,
  type MultivariateMacroBetasResult,
  type WhatIfAssetBaseline,
  type WhatIfBaselineContext,
  type WhatIfShockVector
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type WatchQuantCorrelationResponse } from "@/lib/api"
import { buildWhatIfShockReceipt } from "@/lib/auditReceipts"
import { formatSigned } from "@/lib/format"
import { buildFxSpotRatesFromAssets } from "@/lib/fxSpotRates"
import { cn } from "@/lib/utils"
import { useCrmSync } from "@/components/CrmBridgeActions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  extractBaselinePillars,
  extractLiveNetLiqLevelB,
  extractLivePillarCHeatZ,
  resolveWeightsFromCrmTrades,
  WHAT_IF_SLIDER_SPECS,
  type CrmWeightResolution
} from "./quantWhatIfHelpers"

export interface QuantWhatIfShockLabProps {
  readonly isId: boolean
  readonly corrData?: WatchQuantCorrelationResponse | null
  readonly stressMultiBetas?: MultivariateMacroBetasResult | null
  readonly onRetryStress?: () => void
}

type WhatIfBetaMatrix = Omit<MultivariateMacroBetasResult, "method"> & {
  readonly method: "multivariate_ridge_ols" | "univariate_beta_fallback"
}

const STRESS_TIGHTENING_KEYS = new Set<keyof WhatIfShockVector>(["dfii10Bp", "hyOasBp", "vixPts"])

function getShockSliderColor(key: keyof WhatIfShockVector, val: number): string {
  if (val === 0) return "var(--ink-secondary)"
  if (STRESS_TIGHTENING_KEYS.has(key)) {
    return val < 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
  }
  if (key === "netLiqB") {
    return val > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
  }
  return "var(--accent-phi)"
}

function buildFallbackMultiBetas(
  corrData: WatchQuantCorrelationResponse | null
): WhatIfBetaMatrix | null {
  const mb = corrData?.macroBetas
  if (!mb || !Array.isArray(mb.matrix) || mb.matrix.length === 0) return null
  const assets = corrData?.assets ?? []
  const r2ByAsset: Record<string, number | null> = {}
  const nByAsset: Record<string, number> = {}
  for (let i = 0; i < assets.length; i += 1) {
    const sym = assets[i]!
    const rowCells = mb.cells?.[i] ?? []
    let maxR2: number | null = null
    let maxN = 0
    for (const cell of rowCells) {
      if (typeof cell?.r2 === "number" && Number.isFinite(cell.r2)) {
        maxR2 = maxR2 === null ? cell.r2 : Math.max(maxR2, cell.r2)
      }
      if (typeof cell?.n === "number" && cell.n > maxN) maxN = cell.n
    }
    r2ByAsset[sym] = maxR2
    nByAsset[sym] = maxN
  }
  return {
    method: "univariate_beta_fallback",
    lambda: 0,
    windowDays: mb.windowDays ?? 60,
    assets,
    factors: mb.factors,
    cells: mb.cells,
    matrix: mb.matrix,
    r2ByAsset,
    nByAsset
  }
}

export function QuantWhatIfShockLab({
  isId,
  corrData: corrProp,
  stressMultiBetas,
  onRetryStress
}: QuantWhatIfShockLabProps) {
  const { openCalculationReceipt } = useTerminal()
  const { openTrades, isLoading: crmLoading } = useCrmSync()

  const [shocks, setShocks] = useState<WhatIfShockVector>(ZERO_WHAT_IF_SHOCKS)
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [crmSynced, setCrmSynced] = useState<CrmWeightResolution | null>(null)

  const corrQuery = useQuery({
    queryKey: ["watch", "quant", "correlation"],
    queryFn: watchApi.quantCorrelation,
    enabled: !corrProp?.multivariateMacroBetas,
    staleTime: 60_000
  })

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact,
    staleTime: 60_000
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro,
    staleTime: 60_000
  })

  const corrData = corrProp ?? corrQuery.data ?? null
  const resolvedCorrMulti = corrData?.multivariateMacroBetas ?? corrQuery.data?.multivariateMacroBetas ?? null
  const fallbackUnivariateBetas = useMemo(
    () => buildFallbackMultiBetas(corrData ?? corrQuery.data ?? null),
    [corrData, corrQuery.data]
  )
  const multiBetas: WhatIfBetaMatrix | null = resolvedCorrMulti ?? stressMultiBetas ?? fallbackUnivariateBetas
  const isUnivariateFallback = multiBetas?.method === "univariate_beta_fallback"

  const baselineContext = useMemo<WhatIfBaselineContext>(() => {
    const impact = impactQuery.data?.impact
    const regime = macroQuery.data?.regime ?? impactQuery.data?.regime ?? null
    const assetBaselines: Record<string, WhatIfAssetBaseline> = {}
    let ebpLevel: number | null = null
    let g3Delta13wB: number | null = null

    for (const a of impact?.assets ?? []) {
      assetBaselines[a.symbol] = { score: a.score, verdict: a.verdict, group: a.group }
      if (ebpLevel === null && a.metals_regime_context?.ebp_pp !== undefined && a.metals_regime_context?.ebp_pp !== null) {
        ebpLevel = a.metals_regime_context.ebp_pp
      }
      if (g3Delta13wB === null && a.crypto_risk_context?.g3_delta_13w_b !== undefined && a.crypto_risk_context?.g3_delta_13w_b !== null) {
        g3Delta13wB = a.crypto_risk_context.g3_delta_13w_b
      }
    }

    return {
      pillars: extractBaselinePillars(regime),
      pillarCHeatZ: extractLivePillarCHeatZ(regime),
      netLiqLevelB: extractLiveNetLiqLevelB(macroQuery.data),
      quadrant: impact?.macro_backdrop?.quadrant ?? null,
      hyOasLevel: impact?.macro_backdrop?.hy_oas ?? 3.3,
      ebpLevel,
      g3Delta13wB,
      assetBaselines
    }
  }, [impactQuery.data, macroQuery.data])

  const simulation = useMemo(() => {
    if (!multiBetas) return null
    return simulateWhatIfMacroShock({
      shocks,
      multivariateMacroBetas: multiBetas as MultivariateMacroBetasResult,
      baseline: baselineContext,
      portfolioWeights: crmSynced?.weights
    })
  }, [multiBetas, shocks, baselineContext, crmSynced])

  const handleSliderChange = (key: keyof WhatIfShockVector, value: number) => {
    setActivePresetId(null)
    setShocks((prev) => ({ ...prev, [key]: value }))
  }

  const handleApplyPreset = (presetId: string, presetShocks: WhatIfShockVector) => {
    setActivePresetId(presetId)
    setShocks(presetShocks)
  }

  const handleReset = () => {
    setActivePresetId(null)
    setShocks(ZERO_WHAT_IF_SHOCKS)
  }

  const fxSpotRates = useMemo(
    () => buildFxSpotRatesFromAssets(impactQuery.data?.impact?.assets),
    [impactQuery.data?.impact?.assets]
  )

  const handleSyncCrm = () => {
    setCrmSynced(resolveWeightsFromCrmTrades(openTrades, fxSpotRates))
  }

  const weightingModeLabel =
    crmSynced?.mode === "notional"
      ? "Hub Notional Weights"
      : crmSynced?.mode === "risk"
        ? "Hub Risk Weights"
        : crmSynced?.mode === "equal_1r"
          ? "Equal 1R Fallback"
          : "Unweighted (14 Assets)"

  const handleOpenAudit = () => {
    if (!simulation || !multiBetas) return
    const baseReceipt = buildWhatIfShockReceipt({
      asOf: corrData?.asOf ?? "latest",
      windowDays: multiBetas.windowDays,
      lambda: multiBetas.lambda,
      weightingMode: weightingModeLabel,
      sim: simulation
    })
    if (multiBetas.method === "univariate_beta_fallback") {
      openCalculationReceipt({
        ...baseReceipt,
        title: "What-If Macro Shock Lab (Univariate Beta Fallback)",
        formula:
          "method = univariate_beta_fallback (pairwise OLS beta_i,f; no Ridge joint inversion); SimRet_i = sum_f(beta_uni[i,f] * delta_f); Veto gates: RQ-03, RQ-02, BIS-1380",
        params: baseReceipt.params.map((p) =>
          p.label === "Estimator"
            ? { label: "Estimator", value: "univariate_beta_fallback (Pairwise OLS)" }
            : p
        ),
        notes: [
          "Simulation Mode (not live PIT). Local scenario analysis does not mutate global TerminalContext.calcParams or write to ΦARK Hub.",
          "Fallback estimator active (method: univariate_beta_fallback): multivariate Ridge OLS beta matrix was unavailable, so pairwise univariate OLS betas are summed across factors and may double-count correlated macro shocks."
        ]
      })
      return
    }
    openCalculationReceipt(baseReceipt)
  }

  if (!multiBetas || !simulation) {
    const isActivelyLoading = corrQuery.isPending && !corrData
    return (
      <div className="space-y-3 rounded-[6px] border border-dashed border-border bg-secondary/30 p-6 text-center text-xs text-[var(--ink-muted)]">
        <div>
          {isActivelyLoading
            ? isId
              ? "Memuat matriks Multivariate Ridge OLS 14×8..."
              : "Loading 14×8 Multivariate Ridge OLS beta matrix..."
            : isId
              ? "Matriks beta makro 14×8 belum tersedia pada sesi ini. Muat ulang untuk menghitung ulang sensitivitas faktor."
              : "14×8 macro beta matrix is unavailable for this session. Retry to recompute factor sensitivities."}
        </div>
        {!isActivelyLoading && (
          <div className="flex justify-center">
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                void corrQuery.refetch()
                onRetryStress?.()
              }}
              className="min-h-[36px] gap-1.5"
            >
              <ArrowsClockwise size={12} />
              <span>{isId ? "Muat Ulang Matriks Beta" : "Retry Beta Matrix"}</span>
            </Button>
          </div>
        )}
      </div>
    )
  }

  const vetoList = [
    simulation.vetoes.rq03CryptoVeto,
    simulation.vetoes.rq02MetalsDefensiveOverlay,
    simulation.vetoes.bis1380GoldDashForCashVeto
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-warn)]/45 bg-[var(--semantic-warn-soft)] px-3.5 py-2 text-xs text-[var(--semantic-warn)]">
        <div className="flex flex-wrap items-center gap-2">
          <Warning size={15} weight="fill" className="shrink-0 text-[var(--semantic-warn)]" />
          <span className="font-mono-num font-bold tracking-wider uppercase text-[var(--semantic-warn)]">
            {isId ? "Mode Simulasi · Bukan Live PIT" : "Simulation Mode · Not Live PIT"}
          </span>
          {isUnivariateFallback && (
            <Badge variant="outline" className="font-mono-num text-[9px]">
              {isId ? "Univariate Beta Fallback" : "Univariate Beta Fallback"}
            </Badge>
          )}
          <span className="hidden text-[11px] text-[var(--ink-primary)] sm:inline">
            {isId
              ? "State lokal saja · tidak mengubah parameter global atau menulis ke ΦARK Hub."
              : "Local state only · never mutates live PIT parameters or writes to ΦARK Hub."}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="xs" variant="outline" onClick={handleReset} className="gap-1">
            <ArrowCounterClockwise size={12} />
            <span>Reset</span>
          </Button>
          <Button size="xs" variant="phi" onClick={handleOpenAudit} className="gap-1">
            <Calculator size={12} />
            <span>Audit / Math</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {WHAT_IF_SHOCK_PRESETS.map((p) => (
            <Button
              key={p.id}
              size="xs"
              variant={activePresetId === p.id ? "phi" : "outline"}
              onClick={() => handleApplyPreset(p.id, p.shocks)}
              title={isId ? p.descId : p.descEn}
            >
              <Flask size={11} />
              <span>{isId ? p.labelId : p.labelEn}</span>
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="xs"
            variant="secondary"
            disabled={crmLoading}
            onClick={handleSyncCrm}
            className="gap-1.5"
          >
            <ArrowsClockwise size={12} />
            <span>{isId ? `Sinkron Trade Aktif (${openTrades.length})` : `Sync Open Trades (${openTrades.length})`}</span>
          </Button>
          {crmSynced && (
            <Badge
              variant={
                crmSynced.mode === "notional" || crmSynced.mode === "risk"
                  ? "phi"
                  : crmSynced.mode === "equal_1r"
                    ? "warn"
                    : "secondary"
              }
            >
              {crmSynced.mode === "none"
                ? isId
                  ? "0 trade cocok"
                  : "0 matched trades"
                : `${weightingModeLabel} (${crmSynced.matchedCount}${
                    crmSynced.fallbackCount > 0 ? ` · ${crmSynced.fallbackCount} fallback` : ""
                  }${crmSynced.droppedCount > 0 ? ` · ${crmSynced.droppedCount} dropped` : ""})`}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {WHAT_IF_SLIDER_SPECS.map((spec) => {
          const val = Number(shocks[spec.key] ?? 0)
          return (
            <div key={spec.key} className="space-y-1.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[var(--ink-primary)]">{spec.label}</span>
                <span
                  className="font-mono-num font-semibold"
                  style={{ color: getShockSliderColor(spec.key, val) }}
                >
                  {val > 0 ? "+" : ""}
                  {val} {spec.unit}
                </span>
              </div>
              <input
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={val}
                onChange={(e) => handleSliderChange(spec.key, Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[var(--accent-phi)]"
              />
              <div className="font-mono-num flex justify-between text-[9px] text-[var(--ink-secondary)]">
                <span>{spec.min}{spec.unit}</span>
                <span>0</span>
                <span>+{spec.max}{spec.unit}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-12">
        <div className="space-y-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--ink-primary)]">
              {isId ? "Simulasi 6-Pilar A–F & Pergeseran Kuadran Dalio" : "Simulated 6-Pillar A–F & Dalio Quadrant Shift"}
            </span>
            <Badge variant={simulation.quadrantShifted ? "warn" : "outline"} className="gap-1">
              <span>{simulation.baselineQuadrantCode}</span>
              <ArrowRight size={10} />
              <span>{simulation.simulatedQuadrantCode}</span>
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {simulation.pillars.map((p) => (
              <div
                key={p.id}
                className="font-mono-num rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-center"
              >
                <div className="flex items-center justify-between text-[9px]">
                  <span className="font-bold text-[var(--ink-primary)]">P{p.id}</span>
                  <span
                    className={cn(
                      "rounded px-1 uppercase",
                      p.mappingKind === "direct"
                        ? "bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                    )}
                  >
                    {p.mappingKind}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                  {formatSigned(p.simulatedZ, 2)}
                  <span className="normal-case">σ</span>
                </div>
                <div
                  className="text-[10px]"
                  style={{
                    color:
                      p.deltaZ > 0.01
                        ? "var(--semantic-profit)"
                        : p.deltaZ < -0.01
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                  }}
                >
                  Δ {formatSigned(p.deltaZ, 2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
              <ShieldWarning size={14} className="text-[var(--accent-phi)]" />
              <span>{isId ? "Tripwire Veto Non-Linear" : "Non-Linear Risk Veto Switches"}</span>
            </span>
            {simulation.grossPortfolioWeight > 0 && (
              <span
                className="font-mono-num text-xs font-bold"
                style={{
                  color:
                    simulation.portfolioSimulatedPnlPct > 0
                      ? "var(--semantic-profit)"
                      : simulation.portfolioSimulatedPnlPct < 0
                        ? "var(--semantic-loss)"
                        : "var(--ink-secondary)"
                }}
              >
                Hub P&L {formatSigned(simulation.portfolioSimulatedPnlPct, 2)}%
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            {vetoList.map((v) => (
              <div
                key={v.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-[4px] border px-2.5 py-1.5 text-[11px]",
                  v.active
                    ? v.id === "RQ-02"
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--ink-primary)]"
                      : "border-[var(--semantic-loss)]/60 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                )}
              >
                <div className="min-w-0">
                  <div className="font-mono-num truncate font-semibold text-[var(--ink-primary)]">
                    {isId ? v.labelId : v.labelEn}
                  </div>
                  <div className="font-mono-num truncate text-[10px] text-[var(--ink-secondary)]">
                    {v.conditionDetail}
                  </div>
                </div>
                <Badge variant={v.active ? (v.id === "RQ-02" ? "phi" : "loss") : "secondary"}>
                  {v.active ? "ACTIVE" : "CLEAR"}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono-num text-[10px] text-[var(--ink-secondary)] uppercase">
              <th className="px-3 py-2">{isId ? "Aset" : "Asset"}</th>
              <th className="px-3 py-2 text-right">{isId ? "Sim Return" : "Sim Return"}</th>
              <th className="px-3 py-2 text-right">R²</th>
              {simulation.grossPortfolioWeight > 0 && (
                <th className="px-3 py-2 text-right">Hub Wt / P&L</th>
              )}
              <th className="px-3 py-2">Baseline → Sim Verdict</th>
              <th className="px-3 py-2">{isId ? "Veto / Status" : "Vetoes / Flip"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 font-mono-num">
            {simulation.assets.map((row) => (
              <tr
                key={row.symbol}
                className={cn(
                  "hover:bg-secondary/20",
                  row.verdictFlipped && "bg-[var(--semantic-warn-soft)]/45"
                )}
              >
                <td className="px-3 py-1.5">
                  <span className="font-semibold text-foreground">{row.symbol}</span>
                  <span className="ml-1.5 text-[10px] text-[var(--ink-muted)]">{row.group}</span>
                </td>
                <td
                  className="px-3 py-1.5 text-right font-semibold"
                  style={{
                    color:
                      row.simulatedReturnPct > 0.05
                        ? "var(--semantic-profit)"
                        : row.simulatedReturnPct < -0.05
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                  }}
                >
                  {formatSigned(row.simulatedReturnPct, 2)}%
                </td>
                <td className="px-3 py-1.5 text-right text-[11px] text-[var(--ink-secondary)]">
                  {row.r2 !== null ? `${(row.r2 * 100).toFixed(0)}%` : "-"}
                </td>
                {simulation.grossPortfolioWeight > 0 && (
                  <td className="px-3 py-1.5 text-right text-[11px]">
                    {row.portfolioWeight !== 0 ? (
                      <span>
                        {formatSigned(row.portfolioWeight * 100, 0)}% ·{" "}
                        <strong
                          style={{
                            color:
                              row.portfolioContributionPct > 0
                                ? "var(--semantic-profit)"
                                : row.portfolioContributionPct < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-secondary)"
                          }}
                        >
                          {formatSigned(row.portfolioContributionPct, 2)}%
                        </strong>
                      </span>
                    ) : (
                      <span className="text-[var(--ink-secondary)]">-</span>
                    )}
                  </td>
                )}
                <td className="px-3 py-1.5">
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="text-[var(--ink-secondary)]">{row.baselineVerdict}</span>
                    <ArrowRight size={10} className="text-[var(--ink-secondary)]" />
                    <Badge
                      variant={
                        row.simulatedVerdict === "TAILWIND"
                          ? "profit"
                          : row.simulatedVerdict === "HEADWIND"
                            ? "loss"
                            : "secondary"
                      }
                      className="text-[9px]"
                    >
                      {row.simulatedVerdict} ({formatSigned(row.simulatedScore, 0)})
                    </Badge>
                  </div>
                </td>
                <td className="px-3 py-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    {row.verdictFlipped && (
                      <Badge variant="warn" className="text-[9px]">
                        FLIP
                      </Badge>
                    )}
                    {row.activeVetoes.map((tag) => (
                      <Badge
                        key={tag}
                        variant={tag === "RQ-02" ? "phi" : "loss"}
                        className="text-[9px]"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
