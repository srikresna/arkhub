import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Flask, Lightning, ShieldWarning } from "@phosphor-icons/react"
import {
  QUANT_CORE_ASSETS,
  type MultivariateMacroBetasResult,
  type PortfolioPositionInput
} from "@phark/shared"
import { watchApi, type WatchQuantCorrelationResponse } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ASSET_SHORT_NAMES, humanizeMacroLabel, MACRO_FACTOR_SHORT_LABELS } from "./quantUiHelpers"
import { QuantWhatIfShockLab } from "./QuantWhatIfShockLab"

interface PortfolioPreset {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly weightsPct: Readonly<Record<string, number>>
}

const PORTFOLIO_PRESETS: readonly PortfolioPreset[] = [
  {
    id: "60_40",
    labelId: "60/40 Ekuitas & Defensif",
    labelEn: "60/40 Equity & Defensive",
    weightsPct: { ES1: 45, YM1: 15, XAUUSD: 25, DXY: 15 }
  },
  {
    id: "all_weather",
    labelId: "Macro All-Weather",
    labelEn: "Macro All-Weather",
    weightsPct: { ES1: 25, XAUUSD: 25, CL1: 15, HG1: 10, EURUSD: 15, BTCUSD: 10 }
  },
  {
    id: "gold_btc_hedge",
    labelId: "Gold + BTC Hedge (Long/Short)",
    labelEn: "Gold + BTC Hedge (Long/Short)",
    weightsPct: { XAUUSD: 40, BTCUSD: 25, XAGUSD: 15, ES1: -20 }
  }
]

function buildWeightRecord(pctMap: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const sym of QUANT_CORE_ASSETS) {
    out[sym] = pctMap[sym] ?? 0
  }
  return out
}

function formatLossMagnitudePct(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const abs = Math.abs(val)
  if (abs < 0.005) return "0.00%"
  return `-${formatNumber(abs, 2)}%`
}

function toPositions(pctMap: Readonly<Record<string, number>>): PortfolioPositionInput[] {
  return QUANT_CORE_ASSETS.map((sym) => ({
    symbol: sym,
    weight: Number(((pctMap[sym] ?? 0) / 100).toFixed(4))
  })).filter((p) => Math.abs(p.weight) > 1e-6)
}

export interface QuantPortfolioStressCardProps {
  readonly isId: boolean
  readonly corrData?: WatchQuantCorrelationResponse | null
}

export function QuantPortfolioStressCard({ isId, corrData }: QuantPortfolioStressCardProps) {
  const [activeTab, setActiveTab] = useState<"live_stress" | "what_if">("live_stress")
  const [weightsDraft, setWeightsDraft] = useState<Record<string, number>>(() =>
    buildWeightRecord(PORTFOLIO_PRESETS[1]!.weightsPct)
  )
  const [weightsApplied, setWeightsApplied] = useState<Record<string, number>>(() =>
    buildWeightRecord(PORTFOLIO_PRESETS[1]!.weightsPct)
  )

  const appliedPositions = useMemo(() => toPositions(weightsApplied), [weightsApplied])
  const positionsKey = useMemo(
    () => appliedPositions.map((p) => `${p.symbol}:${p.weight}`).join("|"),
    [appliedPositions]
  )

  const stressQuery = useQuery({
    queryKey: ["watch", "quant", "portfolio-stress", positionsKey],
    queryFn: () => watchApi.quantPortfolioStress(appliedPositions),
    enabled: appliedPositions.length > 0,
    staleTime: 60_000
  })

  const draftGrossPct = useMemo(
    () => Object.values(weightsDraft).reduce((acc, v) => acc + Math.abs(v || 0), 0),
    [weightsDraft]
  )
  const draftNetPct = useMemo(
    () => Object.values(weightsDraft).reduce((acc, v) => acc + (v || 0), 0),
    [weightsDraft]
  )

  const isWeightsDirty = useMemo(
    () => QUANT_CORE_ASSETS.some((s) => (weightsDraft[s] ?? 0) !== (weightsApplied[s] ?? 0)),
    [weightsDraft, weightsApplied]
  )

  const applyPreset = (preset: PortfolioPreset) => {
    const next = buildWeightRecord(preset.weightsPct)
    setWeightsDraft(next)
    setWeightsApplied(next)
  }

  const handleRunStress = () => {
    if (toPositions(weightsDraft).length === 0) return
    setWeightsApplied({ ...weightsDraft })
  }

  const stressMultiBetas =
    (
      stressQuery.data as
        | { readonly multivariateMacroBetas?: MultivariateMacroBetasResult | null }
        | undefined
    )?.multivariateMacroBetas ?? null

  const netMacroBetaRows = useMemo(() => {
    const betas = stressQuery.data?.netMacroBetas ?? {}
    return Object.entries(betas).map(([factor, val]) => ({
      factor,
      label: MACRO_FACTOR_SHORT_LABELS[factor] ?? factor,
      value: val
    }))
  }, [stressQuery.data?.netMacroBetas])

  return (
    <Card>
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2">
            <ShieldWarning size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? "Simulator Beta Makro & Uji Stres Portofolio Multi-Aset"
                : "Multi-Asset Portfolio Macro Beta & Stress-Test Simulator"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Atur bobot long/short (%) di 14 aset untuk melihat volatilitas eks-ante, VaR/ES, eksposur faktor makro, guncangan parametrik, dan replay krisis historis."
              : "Set long/short portfolio weights (%) across 14 markets to compute ex-ante volatility, VaR/ES, net macro betas, parametric shocks, and historical episode replays."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-[5px] border border-border bg-secondary/50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("live_stress")}
              className={cn(
                "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "live_stress"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              <ShieldWarning size={13} />
              <span>{isId ? "Live Portfolio Stress" : "Live Portfolio Stress"}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("what_if")}
              className={cn(
                "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "what_if"
                  ? "bg-card text-[var(--accent-phi)] shadow-sm"
                  : "text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              <Flask size={13} />
              <span>What-If Shock Lab</span>
            </button>
          </div>
          {activeTab === "live_stress" && (
            <div className="flex flex-wrap items-center gap-1.5">
              {PORTFOLIO_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  size="xs"
                  variant="outline"
                  onClick={() => applyPreset(preset)}
                >
                  {isId ? preset.labelId : preset.labelEn}
                </Button>
              ))}
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {activeTab === "what_if" ? (
          <QuantWhatIfShockLab
            isId={isId}
            corrData={corrData}
            stressMultiBetas={stressMultiBetas}
            onRetryStress={() => void stressQuery.refetch()}
          />
        ) : (
        <>
        <div className="space-y-3 rounded-[6px] border border-border bg-secondary/25 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num flex flex-wrap items-center gap-3 text-xs">
              <span className="text-[var(--ink-secondary)]">
                Gross: <strong className="text-foreground">{formatNumber(draftGrossPct, 0)}%</strong>
              </span>
              <span className="text-[var(--ink-secondary)]">
                Net:{" "}
                <strong
                  style={{
                    color:
                      draftNetPct > 0
                        ? "var(--semantic-profit)"
                        : draftNetPct < 0
                          ? "var(--semantic-loss)"
                          : "var(--ink-primary)"
                  }}
                >
                  {formatSigned(draftNetPct, 0)}%
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setWeightsDraft(buildWeightRecord({}))}
              >
                {isId ? "Kosongkan" : "Clear"}
              </Button>
              <Button
                size="xs"
                variant={isWeightsDirty ? "phi" : "secondary"}
                disabled={draftGrossPct <= 0}
                onClick={handleRunStress}
              >
                <Lightning size={12} />
                <span>{isId ? "Hitung Uji Stres" : "Run Stress Test"}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {QUANT_CORE_ASSETS.map((sym) => {
              const val = weightsDraft[sym] ?? 0
              return (
                <label
                  key={sym}
                  className={cn(
                    "flex flex-col gap-1 rounded-[4px] border bg-card px-2 py-1.5",
                    val !== 0 ? "border-[var(--accent-phi)]/60" : "border-border"
                  )}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-mono-num font-semibold text-foreground">{sym}</span>
                    <span className="truncate text-[9px] text-[var(--ink-muted)]">
                      {ASSET_SHORT_NAMES[sym]}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step={5}
                      min={-200}
                      max={200}
                      value={val}
                      onChange={(e) => {
                        const num = Number(e.target.value)
                        setWeightsDraft((prev) => ({
                          ...prev,
                          [sym]: Number.isFinite(num) ? Math.max(-200, Math.min(200, num)) : 0
                        }))
                      }}
                      className="font-mono-num h-7 w-full rounded-[3px] border border-border bg-secondary px-1.5 text-right text-xs text-foreground"
                    />
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">%</span>
                  </div>
                </label>
              )
            })}
          </div>
        </div>

        {stressQuery.isPending ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : stressQuery.isError || !stressQuery.data ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 p-6 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Masukkan minimal satu bobot aset non-nol lalu klik Hitung Uji Stres."
              : "Enter at least one non-zero asset weight and run the stress test."}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Volatilitas Tahunan" : "Annualized Vol"}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {stressQuery.data.annualizedVolPct !== null
                    ? `${formatNumber(stressQuery.data.annualizedVolPct, 2)}%`
                    : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {stressQuery.data.observationDays}D obs
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Hist VaR 95% (1D)
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color:
                      stressQuery.data.historicalVar95Pct === null
                        ? "var(--ink-muted)"
                        : "var(--semantic-loss)"
                  }}
                >
                  {formatLossMagnitudePct(stressQuery.data.historicalVar95Pct)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Param: {formatLossMagnitudePct(stressQuery.data.parametricVar95Pct)}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Hist ES 95% (1D)
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color:
                      stressQuery.data.historicalEs95Pct === null
                        ? "var(--ink-muted)"
                        : "var(--semantic-loss)"
                  }}
                >
                  {formatLossMagnitudePct(stressQuery.data.historicalEs95Pct)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Param: {formatLossMagnitudePct(stressQuery.data.parametricEs95Pct)}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Hist VaR 99% (1D)
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color:
                      stressQuery.data.historicalVar99Pct === null
                        ? "var(--ink-muted)"
                        : "var(--semantic-loss)"
                  }}
                >
                  {formatLossMagnitudePct(stressQuery.data.historicalVar99Pct)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Param: {formatLossMagnitudePct(stressQuery.data.parametricVar99Pct)}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Hist ES 99% (1D)
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color:
                      stressQuery.data.historicalEs99Pct === null
                        ? "var(--ink-muted)"
                        : "var(--semantic-loss)"
                  }}
                >
                  {formatLossMagnitudePct(stressQuery.data.historicalEs99Pct)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Param: {formatLossMagnitudePct(stressQuery.data.parametricEs99Pct)}
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-[6px] border border-border bg-card p-3">
              <div className="text-xs font-semibold text-foreground">
                {isId ? "Eksposur Beta Makro Bersih Portofolio" : "Portfolio Net Macro Factor Betas"}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                {netMacroBetaRows.map((item) => (
                  <div
                    key={item.factor}
                    className="font-mono-num rounded-[4px] border border-border/70 bg-secondary/35 px-2 py-1.5 text-center"
                  >
                    <div className="text-[10px] text-[var(--ink-muted)]">{item.label}</div>
                    <div
                      className="mt-0.5 text-xs font-semibold"
                      style={{
                        color:
                          item.value > 0.05
                            ? "var(--semantic-profit)"
                            : item.value < -0.05
                              ? "var(--semantic-loss)"
                              : "var(--ink-primary)"
                      }}
                    >
                      {formatSigned(item.value, 3)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2.5 rounded-[6px] border border-border bg-card p-3.5">
                <div className="text-xs font-semibold text-foreground">
                  {isId ? "Skenario Guncangan Parametrik" : "Parametric Macro Shock Scenarios"}
                </div>
                <div className="space-y-2">
                  {stressQuery.data.parametricShocks.map((shock) => {
                    const topContribs = Object.entries(shock.assetContributions)
                      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                      .slice(0, 4)
                    return (
                      <div
                        key={shock.id}
                        className="rounded-[5px] border border-border/70 bg-secondary/25 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-foreground">{humanizeMacroLabel(shock.label)}</div>
                            <div className="text-[11px] text-[var(--ink-muted)]">{humanizeMacroLabel(shock.shockDesc)}</div>
                          </div>
                          <span
                            className="font-mono-num text-sm font-bold"
                            style={{
                              color:
                                shock.portfolioPnlPct > 0
                                  ? "var(--semantic-profit)"
                                  : shock.portfolioPnlPct < 0
                                    ? "var(--semantic-loss)"
                                    : "var(--ink-secondary)"
                            }}
                          >
                            {formatSigned(shock.portfolioPnlPct, 2)}%
                          </span>
                        </div>
                        {topContribs.length > 0 && (
                          <div className="font-mono-num mt-2 flex flex-wrap gap-1.5 text-[10px]">
                            {topContribs.map(([sym, pnl]) => (
                              <span
                                key={sym}
                                className="rounded-[3px] border border-border bg-card px-1.5 py-0.5 text-[var(--ink-secondary)]"
                              >
                                {sym}{" "}
                                <strong
                                  style={{
                                    color:
                                      pnl > 0
                                        ? "var(--semantic-profit)"
                                        : pnl < 0
                                          ? "var(--semantic-loss)"
                                          : "var(--ink-secondary)"
                                  }}
                                >
                                  {formatSigned(pnl, 2)}%
                                </strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2.5 rounded-[6px] border border-border bg-card p-3.5">
                <div className="text-xs font-semibold text-foreground">
                  {isId ? "Replay Episode Krisis Historis" : "Historical Crisis Episode Replays"}
                </div>
                <div className="space-y-2">
                  {stressQuery.data.historicalEpisodes.map((ep) => (
                    <div
                      key={ep.id}
                      className="rounded-[5px] border border-border/70 bg-secondary/25 p-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-foreground">{ep.label}</span>
                            <Badge variant={ep.source === "historical" ? "phi" : "secondary"}>
                              {ep.source === "historical"
                                ? isId
                                  ? "Historis"
                                  : "Historical"
                                : "Proxy"}
                            </Badge>
                          </div>
                          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                            {ep.startDate} → {ep.endDate}
                          </div>
                        </div>
                        <div className="font-mono-num text-right">
                          <div
                            className="text-sm font-bold"
                            style={{
                              color:
                                ep.portfolioReturnPct > 0
                                  ? "var(--semantic-profit)"
                                  : ep.portfolioReturnPct < 0
                                    ? "var(--semantic-loss)"
                                    : "var(--ink-secondary)"
                            }}
                          >
                            {formatSigned(ep.portfolioReturnPct, 2)}%
                          </div>
                          <div className="text-[10px] text-[var(--semantic-loss)]">
                            Max DD {formatNumber(ep.maxDrawdownPct, 2)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        </>
        )}
      </CardContent>
    </Card>
  )
}
