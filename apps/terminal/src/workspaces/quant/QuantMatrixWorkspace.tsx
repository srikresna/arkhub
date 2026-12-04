import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import {
  ArrowSquareOut,
  ArrowsLeftRight,
  ChartBar,
  GridFour,
  Lightning,
  ShieldWarning,
  Warning
} from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS, type PortfolioPositionInput } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type WatchGoldSafeHavenParadox } from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ASSET_SHORT_NAMES,
  getHeatmapCellStyle,
  MACRO_FACTOR_SHORT_LABELS
} from "./quantUiHelpers"
import { QuantLeadLagInspector } from "./QuantLeadLagInspector"
import { QuantDiagnostics2025Section } from "./QuantDiagnostics2025Section"

type CorrWindowMode = "w20" | "w60" | "w252" | "delta"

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

function resolveGoldParadoxState(
  paradox: WatchGoldSafeHavenParadox,
  isId: boolean
): {
  readonly status: "EXPLOSIVE_PARADOX" | "CO_MOVING" | "NORMAL"
  readonly variant: "loss" | "warn" | "profit"
  readonly label: string
} {
  const status =
    paradox.status ??
    (paradox.severity === "PARADOX"
      ? "EXPLOSIVE_PARADOX"
      : paradox.severity === "WATCH" || paradox.severity === "ELEVATED"
        ? "CO_MOVING"
        : "NORMAL")
  if (status === "EXPLOSIVE_PARADOX") {
    return {
      status,
      variant: "loss",
      label: isId ? "EXPLOSIVE PARADOX" : "EXPLOSIVE PARADOX"
    }
  }
  if (status === "CO_MOVING") {
    return {
      status,
      variant: "warn",
      label: isId ? "CO-MOVING" : "CO-MOVING"
    }
  }
  return {
    status: "NORMAL",
    variant: "profit",
    label: "NORMAL"
  }
}

function toPositions(pctMap: Readonly<Record<string, number>>): PortfolioPositionInput[] {
  return QUANT_CORE_ASSETS.map((sym) => ({
    symbol: sym,
    weight: Number(((pctMap[sym] ?? 0) / 100).toFixed(4))
  })).filter((p) => Math.abs(p.weight) > 1e-6)
}

export function QuantMatrixWorkspace() {
  const { locale, timezone, theme } = useTerminal()
  const isId = locale === "id"

  const [corrMode, setCorrMode] = useState<CorrWindowMode>("w60")
  const [selectedPair, setSelectedPair] = useState<{
    readonly seriesA: string
    readonly seriesB: string
  }>({ seriesA: "DXY", seriesB: "XAUUSD" })
  const [weightsDraft, setWeightsDraft] = useState<Record<string, number>>(() =>
    buildWeightRecord(PORTFOLIO_PRESETS[1]!.weightsPct)
  )
  const [weightsApplied, setWeightsApplied] = useState<Record<string, number>>(() =>
    buildWeightRecord(PORTFOLIO_PRESETS[1]!.weightsPct)
  )

  const corrQuery = useQuery({
    queryKey: ["watch", "quant", "correlation"],
    queryFn: watchApi.quantCorrelation,
    staleTime: 60_000
  })

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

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

  const corrData = corrQuery.data
  const bsadfData = corrData?.bsadf ?? workbenchQuery.data?.diagnostics2025?.bsadf ?? null
  const fxHedgeData =
    corrData?.fxHedgeRebalancing ?? workbenchQuery.data?.diagnostics2025?.fxHedgeRebalancing ?? null
  const activeCorrMatrix = useMemo(() => {
    if (!corrData) return [] as readonly (readonly (number | null)[])[]
    if (corrMode === "w20") return corrData.correlations.w20
    if (corrMode === "w60") return corrData.correlations.w60
    if (corrMode === "w252") return corrData.correlations.w252
    return corrData.correlations.delta20vs252
  }, [corrData, corrMode])

  const spilloverBars = useMemo(() => {
    if (!corrData) return []
    return corrData.spillover.hubs.map((hub) => ({
      hub,
      to: corrData.spillover.to[hub] ?? 0,
      from: corrData.spillover.from[hub] ?? 0,
      net: corrData.spillover.net[hub] ?? 0
    }))
  }, [corrData])

  const netMacroBetaRows = useMemo(() => {
    const betas = stressQuery.data?.netMacroBetas ?? {}
    return Object.entries(betas).map(([factor, val]) => ({
      factor,
      label: MACRO_FACTOR_SHORT_LABELS[factor] ?? factor,
      value: val
    }))
  }, [stressQuery.data?.netMacroBetas])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId
                ? "Matriks Lintas Aset, Risiko Sistemik & Lab Portofolio"
                : "Cross-Asset Matrix, Systemic Risk & Portfolio Lab"}
            </h2>
            <Badge variant="phi">14×14</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Pantau pergeseran korelasi antar pasar, barometer kerapuhan sistemik, arus penularan 8 hub makro, dan uji stres portofolio multi-aset."
              : "Monitor cross-asset correlation regime breaks, systemic fragility gauges, 8-hub directional spillover, and multi-asset portfolio macro stress tests."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {corrData?.computedAtUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Per" : "As of"} {corrData.asOf ?? formatTimestamp(corrData.computedAtUtc, timezone)}
            </span>
          )}
          <a
            href={buildWikiUrl("/quant/cross-asset-systemic/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      {corrQuery.isPending ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : corrQuery.isError || !corrData ? (
        <Card>
          <CardContent className="p-6 text-center text-xs text-[var(--semantic-loss)]">
            {isId
              ? "Gagal memuat matriks korelasi & indikator sistemik."
              : "Unable to load cross-asset correlation & systemic gauges."}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader className="py-2.5">
                <CardTitle className="text-xs">
                  {isId ? "Rasio Absorpsi (AR)" : "Absorption Ratio (AR)"}
                </CardTitle>
                <Badge
                  variant={corrData.systemicRisk.absorptionRatio.fragilityAlert ? "loss" : "profit"}
                >
                  {corrData.systemicRisk.absorptionRatio.fragilityAlert
                    ? isId
                      ? "Waspada Rapuh"
                      : "Fragility Alert"
                    : isId
                      ? "Tersebar Normal"
                      : "Normal Dispersion"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 pt-3">
                <div className="font-mono-num flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-semibold text-foreground">
                    {corrData.systemicRisk.absorptionRatio.current !== null
                      ? `${(corrData.systemicRisk.absorptionRatio.current * 100).toFixed(1)}%`
                      : "—"}
                  </span>
                  <span
                    className="text-xs font-semibold"
                    style={{
                      color:
                        (corrData.systemicRisk.absorptionRatio.deltaArZ ?? 0) >= 1
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                    }}
                  >
                    ΔAR Z {formatSigned(corrData.systemicRisk.absorptionRatio.deltaArZ, 2)}σ
                  </span>
                </div>
                <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
                  <div>
                    15D Avg:{" "}
                    <strong className="text-foreground">
                      {corrData.systemicRisk.absorptionRatio.mean15d !== null
                        ? `${(corrData.systemicRisk.absorptionRatio.mean15d * 100).toFixed(1)}%`
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    252D Avg:{" "}
                    <strong className="text-foreground">
                      {corrData.systemicRisk.absorptionRatio.mean252d !== null
                        ? `${(corrData.systemicRisk.absorptionRatio.mean252d * 100).toFixed(1)}%`
                        : "—"}
                    </strong>
                  </div>
                </div>
                <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                  {isId
                    ? `Porsi varians 14 aset yang terserap oleh ${corrData.systemicRisk.absorptionRatio.topK} faktor utama; lonjakan cepat menandakan diversifikasi menyempit.`
                    : `Variance share absorbed by top ${corrData.systemicRisk.absorptionRatio.topK} eigenvectors; rapid spikes warn of tight cross-market coupling.`}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-2.5">
                <CardTitle className="text-xs">
                  {isId ? "Turbulensi Mahalanobis" : "Mahalanobis Turbulence"}
                </CardTitle>
                <Badge
                  variant={corrData.systemicRisk.turbulence.regimeShiftAlert ? "loss" : "secondary"}
                >
                  {corrData.systemicRisk.turbulence.regimeShiftAlert
                    ? isId
                      ? "Pergeseran Rezim"
                      : "Regime Shift"
                    : isId
                      ? "Tenang"
                      : "Contained"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 pt-3">
                <div className="font-mono-num flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-semibold text-foreground">
                    {corrData.systemicRisk.turbulence.percentile !== null
                      ? `P${formatNumber(corrData.systemicRisk.turbulence.percentile, 0)}`
                      : "—"}
                  </span>
                  <span className="text-xs text-[var(--ink-secondary)]">
                    dₜ {formatNumber(corrData.systemicRisk.turbulence.normalizedDt, 2)}
                  </span>
                </div>
                <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
                  <div>
                    Corr Surprise Cₜ:{" "}
                    <strong
                      style={{
                        color:
                          (corrData.systemicRisk.turbulence.correlationSurprise ?? 0) > 1.25
                            ? "var(--semantic-warn)"
                            : "var(--ink-primary)"
                      }}
                    >
                      {formatNumber(corrData.systemicRisk.turbulence.correlationSurprise, 2)}
                    </strong>
                  </div>
                  <div>
                    Mag Mₜ:{" "}
                    <strong className="text-foreground">
                      {formatNumber(corrData.systemicRisk.turbulence.magnitudeSurprise, 2)}
                    </strong>
                  </div>
                </div>
                <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                  {isId
                    ? "Mengukur kejanggalan pergerakan harian dan kejutan korelasi lintas aset dibanding kovarians normal."
                    : "Measures statistical unusualness of daily returns and correlation surprise versus trailing covariance."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="py-2.5">
                <CardTitle className="text-xs">
                  {isId ? "Beta Saham–Obligasi (CPV)" : "Stock–Bond Beta (CPV)"}
                </CardTitle>
                <Badge
                  variant={
                    corrData.stockBondBeta.regime === "INFLATION_SUPPLY"
                      ? "warn"
                      : corrData.stockBondBeta.regime === "GROWTH_HEDGE"
                        ? "profit"
                        : "secondary"
                  }
                >
                  {corrData.stockBondBeta.regime === "INFLATION_SUPPLY"
                    ? isId
                      ? "Inflasi / Suplai"
                      : "Inflation Supply"
                    : corrData.stockBondBeta.regime === "GROWTH_HEDGE"
                      ? isId
                        ? "Lindung Nilai Growth"
                        : "Growth Hedge"
                      : isId
                        ? "Netral"
                        : "Neutral"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 pt-3">
                <div className="font-mono-num flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-semibold text-foreground">
                    {formatSigned(corrData.stockBondBeta.beta60d, 2)}
                  </span>
                  <span className="text-xs text-[var(--ink-secondary)]">
                    252D {formatSigned(corrData.stockBondBeta.beta252d, 2)}
                  </span>
                </div>
                <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
                  <div>
                    Real β60D:{" "}
                    <strong className="text-foreground">
                      {formatSigned(corrData.stockBondBeta.realYieldBeta60d, 2)}
                    </strong>
                  </div>
                  <div>
                    BEI ρ60D:{" "}
                    <strong className="text-foreground">
                      {formatSigned(corrData.stockBondBeta.breakevenCorr60d, 2)}
                    </strong>
                  </div>
                </div>
                <p className="line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                  {isId ? corrData.stockBondBeta.summaryId : corrData.stockBondBeta.summaryEn}
                </p>
              </CardContent>
            </Card>

            {(() => {
              const gp = corrData.goldSafeHavenParadox
              const paradoxUi = resolveGoldParadoxState(gp, isId)
              const isPsy = gp.bsadfSource === "psy_2015"
              return (
                <Card>
                  <CardHeader className="py-2.5">
                    <CardTitle className="text-xs">
                      {isId ? "Paradoks Emas–Saham (BIS)" : "Gold–Equity Paradox (BIS)"}
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-1">
                      {isPsy ? (
                        <Badge variant="phi" className="text-[9px]">
                          PSY (2015) BSADF + GSADF
                        </Badge>
                      ) : (
                        <Badge variant="warn" className="text-[9px]">
                          PROXY
                        </Badge>
                      )}
                      {gp.etfVsCotDiverging && (
                        <Badge variant="warn" className="text-[9px]">
                          ETF ≠ COT
                        </Badge>
                      )}
                      <Badge variant={paradoxUi.variant}>{paradoxUi.label}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-3">
                    <div className="font-mono-num flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-semibold text-foreground">
                        {formatSigned(gp.corrXauEs1_60d, 2)}
                      </span>
                      <span className="text-xs text-[var(--ink-secondary)]">
                        20D {formatSigned(gp.corrXauEs1_20d, 2)} · 252D{" "}
                        {formatSigned(gp.corrXauEs1_252d, 2)}
                      </span>
                    </div>
                    <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-secondary)]">
                      <div>
                        XAU BSADF:{" "}
                        <strong
                          style={{
                            color: gp.bsadfXauExplosive
                              ? "var(--semantic-loss)"
                              : "var(--ink-primary)"
                          }}
                        >
                          {formatNumber(gp.bsadfXauStat ?? gp.bsadfProxyXau, 2)}
                        </strong>
                        {typeof gp.bsadfXauCv95 === "number" && (
                          <span className="text-[10px] text-[var(--ink-muted)]">
                            /{formatNumber(gp.bsadfXauCv95, 2)}
                          </span>
                        )}
                      </div>
                      <div>
                        ES1 BSADF:{" "}
                        <strong
                          style={{
                            color: gp.bsadfEs1Explosive
                              ? "var(--semantic-loss)"
                              : "var(--ink-primary)"
                          }}
                        >
                          {formatNumber(gp.bsadfEs1Stat ?? gp.bsadfProxyEs1, 2)}
                        </strong>
                        {typeof gp.bsadfEs1Cv95 === "number" && (
                          <span className="text-[10px] text-[var(--ink-muted)]">
                            /{formatNumber(gp.bsadfEs1Cv95, 2)}
                          </span>
                        )}
                      </div>
                    </div>
                    {typeof gp.bsadfXauGsadfStat === "number" && (
                      <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                        XAU GSADF (FW 95%):{" "}
                        <strong
                          style={{
                            color:
                              typeof gp.bsadfXauGsadfCv95 === "number" &&
                              gp.bsadfXauGsadfStat > gp.bsadfXauGsadfCv95
                                ? "var(--semantic-loss)"
                                : "var(--ink-primary)"
                          }}
                        >
                          {formatNumber(gp.bsadfXauGsadfStat, 2)}
                        </strong>
                        {typeof gp.bsadfXauGsadfCv95 === "number" && (
                          <span className="text-[var(--ink-muted)]">
                            /{formatNumber(gp.bsadfXauGsadfCv95, 2)}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                      {isId ? gp.noteId : gp.noteEn}
                    </p>
                  </CardContent>
                </Card>
              )
            })()}
          </div>

          <QuantDiagnostics2025Section
            bsadf={bsadfData}
            bsadfSource={corrData.goldSafeHavenParadox.bsadfSource}
            fxHedgeRebalancing={fxHedgeData}
          />

          <Card>
            <CardHeader>
              <div className="space-y-0.5">
                <CardTitle className="flex items-center gap-2">
                  <GridFour size={16} className="text-[var(--accent-phi)]" />
                  <span>
                    {isId
                      ? "Peta Panas Korelasi 14×14 & Deteksi Patah Rezim"
                      : "14×14 Cross-Asset Correlation Heatmap & Regime-Break Detector"}
                  </span>
                </CardTitle>
                <CardDescription>
                  {corrMode === "delta"
                    ? isId
                      ? "Selisih korelasi jangka pendek terhadap jangka panjang (Δρ = 20D − 252D). Sel berbingkai emas menandakan pergeseran struktural |Δρ| ≥ 0.40."
                      : "Short-vs-long correlation shift (Δρ = 20D − 252D). Highlighted cells mark structural flips where |Δρ| ≥ 0.40."
                    : isId
                      ? "Korelasi return harian bergulir lintas 14 pasar utama untuk mengidentifikasi klaster risiko dan diversifikasi."
                      : "Rolling daily return correlations across the 14 core markets to spot risk clusters and hedges."}
                </CardDescription>
              </div>
              <div className="inline-flex flex-wrap rounded-[4px] border border-border bg-secondary p-0.5">
                {(
                  [
                    { id: "w20", label: "20D" },
                    { id: "w60", label: "60D" },
                    { id: "w252", label: "252D" },
                    { id: "delta", label: "Δρ (20D−252D)" }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCorrMode(tab.id)}
                    className={cn(
                      "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                      corrMode === tab.id
                        ? "bg-card text-[var(--accent-phi)] shadow-xs"
                        : "text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border/80 bg-secondary/25 px-3 py-1.5 text-[11px] text-[var(--ink-secondary)]">
                <span>
                  {isId
                    ? "Klik sel mana saja untuk inspeksi Rolling Correlation & Lead–Lag ±20 hari"
                    : "Click any cell to inspect Rolling Correlation & ±20D Lead–Lag"}
                </span>
                <span className="font-semibold text-[var(--accent-phi)]">
                  {selectedPair.seriesA} × {selectedPair.seriesB}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-separate border-spacing-0.5 text-[10px]">
                  <thead>
                    <tr className="font-mono-num text-[var(--ink-muted)]">
                      <th className="sticky left-0 z-10 bg-card px-2 py-1 text-left font-semibold">
                        {isId ? "Aset" : "Asset"}
                      </th>
                      {corrData.assets.map((colSym) => (
                        <th key={colSym} className="px-1 py-1 text-center font-semibold">
                          {colSym}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="font-mono-num">
                    {corrData.assets.map((rowSym, rIdx) => (
                      <tr key={rowSym}>
                        <td className="sticky left-0 z-10 bg-card px-2 py-1 font-semibold text-foreground">
                          {rowSym}
                        </td>
                        {corrData.assets.map((colSym, cIdx) => {
                          const val = activeCorrMatrix[rIdx]?.[cIdx] ?? null
                          const isDiag = rIdx === cIdx
                          const isSelectedCell =
                            !isDiag &&
                            ((selectedPair.seriesA === rowSym && selectedPair.seriesB === colSym) ||
                              (selectedPair.seriesA === colSym && selectedPair.seriesB === rowSym))
                          const isBreak =
                            !isDiag &&
                            corrMode === "delta" &&
                            val !== null &&
                            Math.abs(val) >= 0.4
                          const cellStyle = isDiag
                            ? {
                                backgroundColor: "var(--bg-subtle)",
                                color: "var(--ink-muted)"
                              }
                            : getHeatmapCellStyle(val, theme, corrMode === "delta" ? 0.85 : 1)
                          return (
                            <td
                              key={`${rowSym}-${colSym}`}
                              title={`${rowSym} × ${colSym}: ${val !== null ? formatSigned(val, 2) : "—"}`}
                              onClick={() => {
                                if (!isDiag) {
                                  setSelectedPair({ seriesA: rowSym, seriesB: colSym })
                                }
                              }}
                              className={cn(
                                "rounded-[3px] px-1 py-1.5 text-center transition-all",
                                !isDiag && "cursor-pointer hover:ring-1 hover:ring-foreground/70",
                                isBreak && !isSelectedCell && "ring-1 ring-[var(--accent-phi)] font-bold",
                                isSelectedCell && "ring-2 ring-[var(--accent-phi)] font-bold"
                              )}
                              style={cellStyle}
                            >
                              {isDiag ? "1.00" : val !== null ? formatSigned(val, 2) : "—"}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {corrData.correlations.regimeBreaks.length > 0 && (
                <div className="space-y-2 rounded-[6px] border border-border bg-secondary/25 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Warning size={14} className="text-[var(--semantic-warn)]" />
                    <span>
                      {isId
                        ? `Pergeseran Korelasi Struktural Aktif (|Δρ| ≥ 0.40 · ${corrData.correlations.regimeBreaks.length} pasangan)`
                        : `Active Structural Correlation Breaks (|Δρ| ≥ 0.40 · ${corrData.correlations.regimeBreaks.length} pairs)`}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {corrData.correlations.regimeBreaks.slice(0, 6).map((brk) => (
                      <button
                        key={`${brk.assetA}-${brk.assetB}`}
                        type="button"
                        onClick={() =>
                          setSelectedPair({ seriesA: brk.assetA, seriesB: brk.assetB })
                        }
                        className="font-mono-num flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-border bg-card px-2.5 py-1.5 text-left text-[11px] transition-colors hover:border-[var(--accent-phi)]"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {brk.assetA} × {brk.assetB}
                          </span>
                          {brk.signFlip && <Badge variant="warn">FLIP</Badge>}
                        </div>
                        <div className="text-right">
                          <span
                            className="font-semibold"
                            style={{
                              color:
                                brk.delta >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                            }}
                          >
                            Δ {formatSigned(brk.delta, 2)}
                          </span>
                          <span className="ml-1.5 text-[10px] text-[var(--ink-muted)]">
                            ({formatSigned(brk.corr252, 2)} → {formatSigned(brk.corr20, 2)})
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <QuantLeadLagInspector
            seriesA={selectedPair.seriesA}
            seriesB={selectedPair.seriesB}
            onSwap={() =>
              setSelectedPair((prev) => ({
                seriesA: prev.seriesB,
                seriesB: prev.seriesA
              }))
            }
          />

          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader>
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2">
                    <ChartBar size={16} className="text-[var(--accent-phi)]" />
                    <span>
                      {isId
                        ? `Tabel Beta Faktor Makro 14×8 (${corrData.macroBetas.windowDays}D)`
                        : `14×8 Macro-Factor Rolling Beta Matrix (${corrData.macroBetas.windowDays}D)`}
                    </span>
                  </CardTitle>
                  <CardDescription>
                    {isId
                      ? "Sensitivitas OLS harian tiap aset terhadap 8 pendorong makro utama beserta nilai R²."
                      : "Rolling OLS sensitivities of each asset to the 8 macro risk factors with explanatory R²."}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-separate border-spacing-0.5 text-[10px]">
                    <thead>
                      <tr className="font-mono-num text-[var(--ink-muted)]">
                        <th className="sticky left-0 z-10 bg-card px-2 py-1 text-left font-semibold">
                          {isId ? "Aset" : "Asset"}
                        </th>
                        {corrData.macroBetas.factors.map((fac) => (
                          <th key={fac} className="px-1.5 py-1 text-center font-semibold">
                            {MACRO_FACTOR_SHORT_LABELS[fac] ?? fac}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {corrData.assets.map((sym, rIdx) => (
                        <tr key={sym}>
                          <td className="sticky left-0 z-10 bg-card px-2 py-1 font-semibold text-foreground">
                            {sym}
                          </td>
                          {corrData.macroBetas.factors.map((fac, cIdx) => {
                            const cell = corrData.macroBetas.cells[rIdx]?.[cIdx]
                            const beta = cell?.beta ?? null
                            const r2 = cell?.r2 ?? null
                            const style = getHeatmapCellStyle(beta, theme, 2.5)
                            const isSame = sym === fac
                            const isSelectedMacro =
                              !isSame &&
                              ((selectedPair.seriesA === fac && selectedPair.seriesB === sym) ||
                                (selectedPair.seriesA === sym && selectedPair.seriesB === fac))
                            return (
                              <td
                                key={`${sym}-${fac}`}
                                title={`${sym} vs ${fac}: β=${beta !== null ? formatSigned(beta, 3) : "—"}, R²=${r2 !== null ? `${(r2 * 100).toFixed(1)}%` : "—"} (n=${cell?.n ?? 0})`}
                                onClick={() => {
                                  if (!isSame) {
                                    setSelectedPair({ seriesA: fac, seriesB: sym })
                                  }
                                }}
                                className={cn(
                                  "rounded-[3px] px-1.5 py-1 text-center transition-all",
                                  !isSame && "cursor-pointer hover:ring-1 hover:ring-foreground/70",
                                  isSelectedMacro && "ring-2 ring-[var(--accent-phi)]"
                                )}
                                style={style}
                              >
                                <div className="font-semibold">
                                  {beta !== null ? formatSigned(beta, 2) : "—"}
                                </div>
                                <div className="text-[9px] opacity-75">
                                  {r2 !== null ? `R² ${(r2 * 100).toFixed(0)}%` : ""}
                                </div>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card className="xl:col-span-5">
              <CardHeader>
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2">
                    <ArrowsLeftRight size={16} className="text-[var(--accent-phi)]" />
                    <span>
                      {isId
                        ? "Penularan Terarah 8 Hub (Diebold–Yilmaz)"
                        : "Diebold–Yilmaz 8-Hub Directional Spillover"}
                    </span>
                  </CardTitle>
                  <CardDescription>
                    {isId
                      ? "Mengukur sumber pemancar (Net > 0) dan penerima guncangan (Net < 0) antar 8 hub makro inti."
                      : "Identifies net shock transmitters (Net > 0) versus receivers (Net < 0) across the 8 core macro hubs."}
                  </CardDescription>
                </div>
                <Badge variant="phi">
                  TCI {corrData.spillover.tci !== null ? `${formatNumber(corrData.spillover.tci, 1)}%` : "—"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[5px] border border-border bg-secondary/35 p-2">
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Pemancar Terbesar" : "Top Transmitter"}
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-profit)]">
                      {corrData.spillover.topTransmitter
                        ? `${corrData.spillover.topTransmitter.hub} (${formatSigned(corrData.spillover.topTransmitter.net, 1)}%)`
                        : "—"}
                    </div>
                  </div>
                  <div className="rounded-[5px] border border-border bg-secondary/35 p-2">
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Penerima Terbesar" : "Top Receiver"}
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-loss)]">
                      {corrData.spillover.topReceiver
                        ? `${corrData.spillover.topReceiver.hub} (${formatSigned(corrData.spillover.topReceiver.net, 1)}%)`
                        : "—"}
                    </div>
                  </div>
                </div>

                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={spilloverBars} margin={{ top: 6, right: 8, left: -12, bottom: 2 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="hub" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_BAR_CURSOR}
                      />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="net" name={isId ? "Spillover Bersih (%)" : "Net Spillover (%)"} isAnimationActive={false}>
                        {spilloverBars.map((entry) => (
                          <Cell
                            key={entry.hub}
                            fill={entry.net >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="font-mono-num border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="py-1 text-left">Hub</th>
                        <th className="py-1 text-right">To %</th>
                        <th className="py-1 text-right">From %</th>
                        <th className="py-1 text-right">Net %</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                      {spilloverBars.map((row) => (
                        <tr key={row.hub}>
                          <td className="py-1 font-semibold text-foreground">{row.hub}</td>
                          <td className="py-1 text-right text-[var(--ink-secondary)]">
                            {formatNumber(row.to, 1)}%
                          </td>
                          <td className="py-1 text-right text-[var(--ink-secondary)]">
                            {formatNumber(row.from, 1)}%
                          </td>
                          <td
                            className="py-1 text-right font-semibold"
                            style={{
                              color:
                                row.net >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
                            }}
                          >
                            {formatSigned(row.net, 1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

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
        </CardHeader>

        <CardContent className="space-y-5">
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
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-loss)]">
                    {stressQuery.data.historicalVar95Pct !== null
                      ? `${formatSigned(stressQuery.data.historicalVar95Pct, 2)}%`
                      : "—"}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    Param: {formatSigned(stressQuery.data.parametricVar95Pct, 2)}%
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Hist ES 95% (1D)
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-loss)]">
                    {stressQuery.data.historicalEs95Pct !== null
                      ? `${formatSigned(stressQuery.data.historicalEs95Pct, 2)}%`
                      : "—"}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    Param: {formatSigned(stressQuery.data.parametricEs95Pct, 2)}%
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Hist VaR 99% (1D)
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-loss)]">
                    {stressQuery.data.historicalVar99Pct !== null
                      ? `${formatSigned(stressQuery.data.historicalVar99Pct, 2)}%`
                      : "—"}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    Param: {formatSigned(stressQuery.data.parametricVar99Pct, 2)}%
                  </div>
                </div>
                <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Hist ES 99% (1D)
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-loss)]">
                    {stressQuery.data.historicalEs99Pct !== null
                      ? `${formatSigned(stressQuery.data.historicalEs99Pct, 2)}%`
                      : "—"}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    Param: {formatSigned(stressQuery.data.parametricEs99Pct, 2)}%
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
                              <div className="text-xs font-semibold text-foreground">{shock.label}</div>
                              <div className="text-[11px] text-[var(--ink-muted)]">{shock.shockDesc}</div>
                            </div>
                            <span
                              className="font-mono-num text-sm font-bold"
                              style={{
                                color:
                                  shock.portfolioPnlPct >= 0
                                    ? "var(--semantic-profit)"
                                    : "var(--semantic-loss)"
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
                                        pnl >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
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
                                  ep.portfolioReturnPct >= 0
                                    ? "var(--semantic-profit)"
                                    : "var(--semantic-loss)"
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
        </CardContent>
      </Card>
    </div>
  )
}
