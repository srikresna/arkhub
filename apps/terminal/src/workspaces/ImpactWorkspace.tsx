import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  Minus,
  ShieldCheck,
  ShieldWarning,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import {
  isModifiedFromDefault,
  WATCH_GLOSSARY,
  WATCH_PRESETS,
  type RecomputedAssetImpact
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi, type AssetImpactItem } from "@/lib/api"
import { formatNumber, formatPrice, formatSigned } from "@/lib/format"
import { ASSET_GROUPS_ORDER, buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { isDeltaFavorable } from "@/lib/seriesPolarity"
import { cn } from "@/lib/utils"
import { PresetControlBar } from "@/components/PresetControlBar"
import {
  RichMetricChart,
  type OverlaySeriesOption,
  type RawFoundationCardItem
} from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"

const ASSET_MACRO_OVERLAY_IDS = [
  "FRED:DFII10",
  "FRED:DTWEXBGS",
  "FRED:DGS2",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "FRED:T10Y3M",
  "PRICE:CL1",
  "PRICE:HG1"
] as const

function canonicalAssetToRecomputed(asset: AssetImpactItem): RecomputedAssetImpact {
  return {
    symbol: asset.symbol,
    name: asset.name,
    group: asset.group,
    presetId: "swing_20d_default",
    isModified: false,
    modifiedCount: 0,
    score: asset.score,
    verdict: asset.verdict,
    baselineScore: asset.score,
    baselineVerdict: asset.verdict,
    deltaFromBaseline: 0,
    tailwindCount: asset.tailwind_count,
    headwindCount: asset.headwind_count,
    verdictId: asset.verdict_id,
    verdictEn: asset.verdict_en,
    riskGateOverridden: false,
    baselineRiskGateActive: Boolean(
      asset.crypto_risk_context?.veto_active ||
        asset.metals_regime_context?.defensive_long_overlay_active
    ),
    overriddenGates: [],
    drivers: asset.drivers.map((d) => ({
      id: d.id,
      domain: d.domain,
      label: d.label,
      reading: d.reading,
      impact: d.impact > 0 ? 1 : d.impact < 0 ? -1 : 0,
      baseWeight: d.weight,
      effectiveWeight: d.weight,
      disabled: false,
      recomputedFromRaw: false,
      riskGateOverridden: false,
      reasonId: d.reason_id,
      reasonEn: d.reason_en,
      linkSeries: d.link_series ?? null,
      linkWorkspace: d.link_workspace ?? null
    }))
  }
}

function verdictVariant(verdict: AssetImpactItem["verdict"]): "profit" | "loss" | "warn" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  return "warn"
}

function resolveDriverPage(
  linkWorkspace: string | null | undefined,
  linkSeries: string | null | undefined,
  domain: string
): PageId | null {
  const sid = (linkSeries ?? "").toUpperCase()
  if (sid.includes("DFII") || sid.includes("T10Y") || sid.includes("ACMTP")) return "macro_curve"
  if (sid.includes("DGS2") || sid.includes("DFF") || sid.includes("FEDWATCH")) return "macro_rates"
  if (sid.includes("CPI") || sid.includes("PCE") || sid.includes("GSCPI") || sid.includes("COPPER")) return "macro_inflation"
  if (sid.includes("ICSA") || sid.includes("CFNAI") || sid.includes("SAHM") || sid.includes("UNRATE")) return "macro_growth"
  if (sid.includes("WALCL") || sid.includes("WRESBAL") || sid.includes("RRP") || sid.includes("NET_LIQ")) return "liq_global"
  if (sid.includes("SOFR") || sid.includes("IORB") || sid.includes("ANFCI") || sid.includes("SRF")) return "liq_plumbing"
  if (sid.includes("TGA") || sid.includes("DEBT") || sid.includes("AUCTION")) return "liq_fiscal"
  if (sid.includes("BAML") || sid.includes("OAS") || sid.includes("CMDI") || sid.includes("EBP")) return "risk_credit"
  if (sid.includes("VIX") || sid.includes("MOVE") || sid.includes("SKEW") || sid.includes("GPRD") || sid.includes("DTWEX")) return "risk_vol"
  if (sid.includes("COT")) return "flow_cot"
  if (sid.includes("CME") || sid.includes("CVOL")) return "flow_cme"
  if (sid.includes("ETF") || sid.includes("PBOC") || sid.includes("LBMA") || sid.includes("LME")) return "flow_etf"
  if (sid.includes("FINRA") || sid.includes("BREADTH") || sid.includes("INSIDER")) return "flow_equity"
  if (sid.includes("OKX") || sid.includes("FUNDING") || sid.includes("CRYPTO")) return "flow_crypto"

  const dom = domain.toLowerCase()
  if (dom === "cot") return "flow_cot"
  if (dom === "futures_flow" || dom === "cme") return "flow_cme"
  if (dom === "etf_flows" || dom === "sovereign") return "flow_etf"
  if (dom === "finra" || dom === "insider" || dom === "breadth") return "flow_equity"
  if (dom === "crypto_deriv") return "flow_crypto"
  if (dom === "calendar") return "events_calendar"
  if (dom === "news") return "events_news"

  const ws = (linkWorkspace ?? "").toUpperCase()
  if (ws === "MACRO") return "macro_compass"
  if (ws === "FLOW") return "flow_cot"
  if (ws === "INTEL") return "events_news"
  return null
}

export function ImpactWorkspace() {
  const {
    locale,
    activeSymbol,
    setActiveSymbol,
    setPage,
    openGlossary,
    openSeriesProvenance,
    calcParams,
    updateCalcParams
  } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const [groupFilter, setGroupFilter] = useState<string>("ALL")

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact
  })

  const assets = impactQuery.data?.impact?.assets ?? []
  const selectedAsset = useMemo(
    () => assets.find((a) => a.symbol === activeSymbol) ?? assets[0] ?? null,
    [assets, activeSymbol]
  )

  const priceSeriesId = selectedAsset ? `PRICE:${selectedAsset.symbol}` : "PRICE:XAUUSD"

  const batchIds = useMemo(() => {
    const set = new Set<string>([priceSeriesId, ...ASSET_MACRO_OVERLAY_IDS])
    return Array.from(set)
  }, [priceSeriesId])

  const batchQuery = useQuery({
    queryKey: ["watch", "series-batch", "asset", priceSeriesId],
    queryFn: () => watchApi.seriesBatch(batchIds, "MAX"),
    enabled: Boolean(selectedAsset)
  })

  const isCustomShapleyWindow =
    calcParams.shapleyWindowDays !== 90 || calcParams.shapleyHalfLifeDays !== 18

  const {
    data: computeData,
    isComputing,
    isError: isComputeError,
    refetch: refetchCompute
  } = useWatchCompute({
    symbol: selectedAsset?.symbol ?? null,
    forceEnabled: Boolean(selectedAsset && (!selectedAsset.active_drivers_now || isCustomShapleyWindow))
  })

  const recomputed = useMemo(() => {
    if (!selectedAsset) return null
    if (modified && computeData) {
      const matched = computeData.assets.find((a) => a.symbol === selectedAsset.symbol)
      if (matched) return matched
    }
    return canonicalAssetToRecomputed(selectedAsset)
  }, [selectedAsset, modified, computeData])

  const pricePoints = useMemo(() => {
    const fromBatch = batchQuery.data?.series[priceSeriesId]?.points ?? []
    if (fromBatch.length >= 2) return fromBatch
    return selectedAsset?.price_eod?.sparkline_30d ?? []
  }, [batchQuery.data?.series, priceSeriesId, selectedAsset])

  const overlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const batch = batchQuery.data?.series
    if (!batch) return []
    const labels: Record<string, string> = {
      "FRED:DFII10": "10Y Real Yield (TIPS %)",
      "FRED:DTWEXBGS": "Broad USD Index",
      "FRED:DGS2": "US 2Y Treasury (%)",
      "FRED:BAMLH0A0HYM2": "HY Credit OAS (%)",
      "FRED:VIXCLS": "CBOE VIX",
      "FRED:T10Y3M": "10Y−3M Yield Curve (%)",
      "PRICE:CL1": "WTI Crude Oil (CL1)",
      "PRICE:HG1": "Copper Futures (HG1)"
    }
    const out: OverlaySeriesOption[] = []
    for (const id of ASSET_MACRO_OVERLAY_IDS) {
      if (id === priceSeriesId) continue
      const entry = batch[id]
      if (!entry || entry.points.length < 2) continue
      out.push({
        id,
        label: labels[id] ?? entry.meta?.name ?? id,
        unit: entry.meta?.unit ?? "",
        points: entry.points
      })
    }
    return out
  }, [batchQuery.data?.series, priceSeriesId])

  const foundationCards = useMemo<RawFoundationCardItem[]>(() => {
    const batch = batchQuery.data?.series
    if (!batch) return []
    const picks: readonly (readonly [string, string, string])[] = [
      ["FRED:DFII10", "10Y Real Yield", "%"],
      ["FRED:DTWEXBGS", "Broad USD", ""],
      ["FRED:BAMLH0A0HYM2", "HY Credit OAS", "%"],
      ["FRED:VIXCLS", "VIX Volatility", ""]
    ]
    return picks
      .map(([sid, label, unit]) => {
        const entry = batch[sid]
        const pts = entry?.points ?? []
        if (pts.length === 0) return null
        const latest = pts[pts.length - 1]
        const prev = pts[Math.max(0, pts.length - 21)]
        const diff = latest[1] - prev[1]
        return {
          id: sid,
          seriesId: sid,
          overlayId: sid,
          label,
          valueText: `${formatNumber(latest[1], 2)}${unit}`,
          deltaText: `20D ${formatSigned(diff, 2)}${unit}`,
          deltaPositive: isDeltaFavorable(sid, diff),
          ts: latest[0]
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [batchQuery.data?.series])

  const serverShapley =
    computeData?.shapley && computeData.shapley.symbol === selectedAsset?.symbol
      ? computeData.shapley.result
      : null

  const shapleyView = useMemo(() => {
    if (isCustomShapleyWindow && serverShapley) {
      return {
        source: "SIMULATED" as const,
        totalR2Pct: serverShapley.totalR2Pct,
        windowDays: serverShapley.windowDays,
        halfLifeDays: serverShapley.halfLifeDays,
        excludedOwnVol: serverShapley.excludedOwnVol,
        factors: serverShapley.factors.map((f) => ({
          id: f.id,
          label: f.label,
          shapleyR2Pct: f.shapleyR2Pct,
          ewmaBeta: f.ewmaBeta,
          rank: f.rank
        }))
      }
    }
    const canon = selectedAsset?.active_drivers_now
    if (canon) {
      return {
        source: "PIT" as const,
        totalR2Pct: canon.total_r2_pct,
        windowDays: canon.window_days,
        halfLifeDays: canon.half_life_days,
        excludedOwnVol: canon.excluded_own_vol,
        factors: canon.factors.map((f) => ({
          id: f.id,
          label: f.label,
          shapleyR2Pct: f.shapley_r2_pct,
          ewmaBeta: f.ewma_beta,
          rank: f.rank
        }))
      }
    }
    if (serverShapley) {
      return {
        source: "SIMULATED" as const,
        totalR2Pct: serverShapley.totalR2Pct,
        windowDays: serverShapley.windowDays,
        halfLifeDays: serverShapley.halfLifeDays,
        excludedOwnVol: serverShapley.excludedOwnVol,
        factors: serverShapley.factors.map((f) => ({
          id: f.id,
          label: f.label,
          shapleyR2Pct: f.shapleyR2Pct,
          ewmaBeta: f.ewmaBeta,
          rank: f.rank
        }))
      }
    }
    return null
  }, [selectedAsset, serverShapley, isCustomShapleyWindow])

  const toggleDriverDisabled = (driverId: string) => {
    const set = new Set(calcParams.disabledDrivers)
    if (set.has(driverId)) set.delete(driverId)
    else set.add(driverId)
    updateCalcParams({ disabledDrivers: Array.from(set) })
  }

  const setDriverWeight = (driverId: string, weight: number, baseWeight: number) => {
    const next = { ...calcParams.driverWeightOverrides }
    if (weight === baseWeight) {
      delete next[driverId]
    } else {
      next[driverId] = weight
    }
    updateCalcParams({ driverWeightOverrides: next })
  }

  const visiblePickerAssets = useMemo(
    () =>
      groupFilter === "ALL"
        ? assets
        : assets.filter((a) => a.group === groupFilter),
    [assets, groupFilter]
  )

  if (impactQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  if (impactQuery.isError) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[var(--semantic-loss)]">
            {isId ? "Gagal memuat data 14 aset" : "Failed to load 14-asset impact data"}
          </div>
          <div className="text-[var(--ink-secondary)]">
            {isId
              ? "Periksa koneksi API terminal lalu coba muat ulang."
              : "Check terminal API connectivity and retry."}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void impactQuery.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </Card>
    )
  }

  if (!selectedAsset || !recomputed) {
    return (
      <Card className="p-8 text-center text-xs text-[var(--ink-muted)]">
        {isId ? "Data 14 aset belum tersedia." : "14-asset data is not available yet."}
      </Card>
    )
  }

  const posDrivers = recomputed.drivers.filter((d) => !d.disabled && d.impact > 0)
  const negDrivers = recomputed.drivers.filter((d) => !d.disabled && d.impact < 0)
  const neutralOrOffDrivers = recomputed.drivers.filter((d) => d.disabled || d.impact === 0)

  return (
    <div className="space-y-4">
      <Card className="space-y-2.5 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setGroupFilter("ALL")}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px]",
                groupFilter === "ALL"
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
              )}
            >
              {isId ? "Semua (14)" : "All (14)"}
            </button>
            {ASSET_GROUPS_ORDER.map((g) => (
              <button
                key={g.group}
                type="button"
                onClick={() => setGroupFilter(g.group)}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px]",
                  groupFilter === g.group
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
                )}
              >
                {isId ? g.labelId : g.labelEn}
              </button>
            ))}
          </div>

          <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
            {selectedAsset.name} · EOD {selectedAsset.price_eod?.as_of ?? "—"}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visiblePickerAssets.map((a) => {
            const active = a.symbol === selectedAsset.symbol
            return (
              <button
                key={a.symbol}
                type="button"
                onClick={() => setActiveSymbol(a.symbol)}
                className={cn(
                  "font-mono-num inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-xs transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                )}
              >
                <span>{a.symbol}</span>
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    a.verdict === "TAILWIND"
                      ? "bg-[var(--semantic-profit)]"
                      : a.verdict === "HEADWIND"
                        ? "bg-[var(--semantic-loss)]"
                        : "bg-[var(--semantic-warn)]"
                  )}
                />
              </button>
            )
          })}
        </div>
      </Card>

      <PresetControlBar
        isComputing={isComputing}
        isError={isComputeError}
        onRetry={() => void refetchCompute()}
      />

      <RichMetricChart
        title={`${selectedAsset.symbol} · ${selectedAsset.name}`}
        subtitle={
          selectedAsset.price_eod
            ? `EOD Close ${formatPrice(selectedAsset.price_eod.close)} · 1D ${formatSigned(selectedAsset.price_eod.chg_1d_pct, 2)}% · 5D ${formatSigned(selectedAsset.price_eod.chg_5d_pct, 2)}% · 20D ${formatSigned(selectedAsset.price_eod.chg_20d_pct, 2)}% · 52W Pos ${selectedAsset.price_eod.range_52w_pos_pct.toFixed(0)}%`
            : undefined
        }
        seriesId={priceSeriesId}
        decimals={
          selectedAsset.price_eod && Math.abs(selectedAsset.price_eod.close) < 20
            ? 4
            : 2
        }
        points={pricePoints}
        defaultRange="1Y"
        overlayOptions={overlayOptions}
        foundationCards={foundationCards}
        headerBadge={{
          label: `${recomputed.verdict} (${formatSigned(recomputed.score, 0)})`,
          variant: verdictVariant(recomputed.verdict)
        }}
        wikiHref={buildWikiUrl("/models/impact-matrix/", locale)}
        height={320}
      />

      <LiveVerdictBanner
        label={
          isId
            ? `Kesimpulan Live · ${selectedAsset.symbol} (Skor ${formatSigned(recomputed.score, 0)} · ▲${recomputed.tailwindCount} / ▼${recomputed.headwindCount})`
            : `Live Verdict · ${selectedAsset.symbol} (Score ${formatSigned(recomputed.score, 0)} · ▲${recomputed.tailwindCount} / ▼${recomputed.headwindCount})`
        }
        input={{
          metricId: "ASSET_IMPACT",
          label: selectedAsset.symbol,
          lang: locale,
          value: recomputed.score,
          unit: "score",
          asOf: selectedAsset.price_eod?.as_of ?? null,
          freq: "D",
          delta: selectedAsset.price_eod?.chg_20d_pct ?? null,
          deltaWindowLabel: `${calcParams.deltaLookbackDays}${isId ? "h" : "d"}`,
          state: recomputed.verdict,
          extra: {
            symbol: selectedAsset.symbol,
            verdict: recomputed.verdict,
            tailwindCount: recomputed.tailwindCount,
            headwindCount: recomputed.headwindCount,
            topDriver: posDrivers[0]?.label ?? negDrivers[0]?.label ?? null
          },
          simulationMeta:
            modified || recomputed.riskGateOverridden
              ? {
                  isCustom: modified,
                  presetLabel: WATCH_PRESETS[calcParams.presetId].shortLabel,
                  baselineValue: `${formatSigned(recomputed.baselineScore, 0)} (${recomputed.baselineVerdict})`,
                  riskGateOverridden: recomputed.riskGateOverridden
                }
              : null
        }}
      />

      {recomputed.riskGateOverridden && (
        <div className="flex items-center gap-2 rounded-[6px] border border-[var(--semantic-warn)]/50 bg-[var(--semantic-warn-soft)] px-3.5 py-2.5 text-xs text-[var(--semantic-warn)]">
          <ShieldWarning size={16} className="shrink-0" />
          <span>
            {isId
              ? `Simulasi menonaktifkan gerbang risiko PIT (${recomputed.overriddenGates.join(", ")}). Baseline PIT tetap mempertahankan proteksi risiko.`
              : `Simulation disabled PIT risk gates (${recomputed.overriddenGates.join(", ")}). Canonical PIT baseline retains risk protection.`}
          </span>
        </div>
      )}

      {(selectedAsset.crypto_risk_context || selectedAsset.metals_regime_context) && (
        <div className="grid grid-cols-1 gap-3">
          {selectedAsset.crypto_risk_context && (
            <Card className="space-y-2 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase">
                  {selectedAsset.crypto_risk_context.veto_active ? (
                    <ShieldWarning size={15} className="text-[var(--semantic-loss)]" />
                  ) : (
                    <ShieldCheck size={15} className="text-[var(--accent-phi)]" />
                  )}
                  <span>
                    {isId
                      ? "Gerbang Risiko PIT Kripto (RQ-03 · Target Vol 40%)"
                      : "Crypto PIT Risk Gate (RQ-03 · 40% Target Vol)"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      selectedAsset.crypto_risk_context.veto_active
                        ? "loss"
                        : selectedAsset.crypto_risk_context.posture === "LONG_VOL_SCALED"
                          ? "profit"
                          : "warn"
                    }
                  >
                    {selectedAsset.crypto_risk_context.posture}
                  </Badge>
                  <button
                    type="button"
                    onClick={() =>
                      openGlossary(WATCH_GLOSSARY.crypto_risk_gate ? "crypto_risk_gate" : "pillar_f")
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Crypto PIT Risk Gate (RQ-03)"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>
              <p className="text-[var(--ink-secondary)]">
                {isId
                  ? selectedAsset.crypto_risk_context.summary_id
                  : selectedAsset.crypto_risk_context.summary_en}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">20D Vol</div>
                  <div className="font-mono-num font-semibold">
                    {selectedAsset.crypto_risk_context.realized_vol_20d_pct !== null
                      ? `${selectedAsset.crypto_risk_context.realized_vol_20d_pct.toFixed(1)}%`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">TV 40% Scale</div>
                  <div className="font-mono-num font-semibold text-[var(--accent-phi)]">
                    {selectedAsset.crypto_risk_context.veto_active
                      ? "0.00× (VETO)"
                      : selectedAsset.crypto_risk_context.vol_scale !== null
                        ? `${selectedAsset.crypto_risk_context.vol_scale.toFixed(2)}×`
                        : "—"}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">Pillar F</div>
                  <div className="font-mono-num font-semibold">
                    {selectedAsset.crypto_risk_context.pillar_f_z !== null
                      ? `${formatSigned(selectedAsset.crypto_risk_context.pillar_f_z, 2)} · ${selectedAsset.crypto_risk_context.pillar_f_veto ? "VETO" : "CLEAR"}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">G3 Δ13W</div>
                  <div className="font-mono-num font-semibold">
                    {selectedAsset.crypto_risk_context.g3_delta_13w_b !== null
                      ? `${formatSigned(selectedAsset.crypto_risk_context.g3_delta_13w_b, 0)}B`
                      : "—"}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {selectedAsset.metals_regime_context && (
            <Card className="space-y-2 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase">
                  <ShieldCheck size={15} className="text-[var(--accent-phi)]" />
                  <span>
                    {isId
                      ? "Overlay Rezim Defensif Logam (RQ-02)"
                      : "Metals Defensive Regime Overlay (RQ-02)"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      selectedAsset.metals_regime_context.defensive_long_overlay_active
                        ? "phi"
                        : "secondary"
                    }
                  >
                    {selectedAsset.metals_regime_context.defensive_long_overlay_active
                      ? isId
                        ? "OVERLAY AKTIF"
                        : "OVERLAY ACTIVE"
                      : "BASELINE"}
                  </Badge>
                  <Badge variant="outline">{selectedAsset.metals_regime_context.quadrant}</Badge>
                  <button
                    type="button"
                    onClick={() =>
                      openGlossary(
                        WATCH_GLOSSARY.metals_defensive_overlay
                          ? "metals_defensive_overlay"
                          : "dalio_quadrant"
                      )
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Metals Defensive Regime Overlay (RQ-02)"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>
              <p className="text-[var(--ink-secondary)]">
                {isId
                  ? selectedAsset.metals_regime_context.summary_id
                  : selectedAsset.metals_regime_context.summary_en}
              </p>
            </Card>
          )}
        </div>
      )}

      {(shapleyView || selectedAsset.fast_daily_bias) && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {shapleyView && (
            <Card className="space-y-2.5 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num text-[11px] font-semibold uppercase">
                  Exact Shapley R² ({shapleyView.windowDays}D · HL {shapleyView.halfLifeDays}D)
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant="phi">R² {shapleyView.totalR2Pct.toFixed(1)}%</Badge>
                  {shapleyView.source === "SIMULATED" && (
                    <Badge variant="warn">{isId ? "Simulasi" : "Simulated"}</Badge>
                  )}
                  <button
                    type="button"
                    onClick={() => openGlossary("active_drivers_shapley")}
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Shapley"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {shapleyView.factors.map((fac) => (
                  <div
                    key={fac.id}
                    className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/35 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium text-foreground">{fac.label}</span>
                      <Badge
                        variant={
                          fac.rank === "ACTIVE_DOMINANT"
                            ? "phi"
                            : fac.rank === "SECONDARY"
                              ? "secondary"
                              : "outline"
                        }
                        className="text-[9px]"
                      >
                        {fac.rank === "ACTIVE_DOMINANT" ? "DOMINANT" : fac.rank}
                      </Badge>
                    </div>
                    <div className="font-mono-num shrink-0 text-[11px]">
                      <strong className="text-foreground">{fac.shapleyR2Pct.toFixed(1)}%</strong>
                      <span className="ml-1.5 text-[10px] text-[var(--ink-muted)]">
                        β {formatSigned(fac.ewmaBeta, 2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {selectedAsset.fast_daily_bias && (
            <Card className="space-y-2.5 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num text-[11px] font-semibold uppercase">
                  {isId ? "Fast Daily Bias (1–5H)" : "Fast Daily Bias (1–5D)"}
                </div>
                <div className="flex items-center gap-1">
                  <Badge
                    variant={
                      selectedAsset.fast_daily_bias.verdict === "BULLISH_1_5D"
                        ? "profit"
                        : selectedAsset.fast_daily_bias.verdict === "BEARISH_1_5D"
                          ? "loss"
                          : "warn"
                    }
                  >
                    {selectedAsset.fast_daily_bias.verdict} (
                    {formatSigned(selectedAsset.fast_daily_bias.score, 0)})
                  </Badge>
                  <button
                    type="button"
                    onClick={() => openGlossary("fast_daily_bias")}
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Fast Daily Bias"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {selectedAsset.fast_daily_bias.drivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="flex items-start justify-between gap-2 rounded-[4px] border border-border bg-secondary/35 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{drv.label}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {isId ? drv.note_id : drv.note_en}
                      </div>
                    </div>
                    <div className="font-mono-num shrink-0 text-right text-[11px]">
                      <div className="font-semibold text-foreground">{drv.value}</div>
                      <Badge
                        variant={drv.impact > 0 ? "profit" : drv.impact < 0 ? "loss" : "outline"}
                        className="mt-0.5 text-[9px]"
                      >
                        {drv.impact > 0 ? "+1" : drv.impact < 0 ? "−1" : "0"} · w{drv.weight}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <CollapsibleDeepDive
        title={
          isId
            ? `Rincian Driver Makro & Flow (${recomputed.drivers.length} Faktor · Toggle Simulasi)`
            : `Macro & Flow Driver Breakdown (${recomputed.drivers.length} Factors · Simulation Toggles)`
        }
        badge={`▲${posDrivers.length} · ▼${negDrivers.length}`}
        wikiHref={buildWikiUrl("/models/impact-matrix/", locale)}
        isId={isId}
        defaultOpen
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                <TrendUp size={14} />
                <span>{isId ? "Tailwinds (Positif)" : "Tailwinds (Positive)"} ({posDrivers.length})</span>
              </div>
              {posDrivers.map((d) => {
                const targetPage = resolveDriverPage(d.linkWorkspace, d.linkSeries, d.domain)
                const sliderMax = Math.max(30, d.baseWeight * 2)
                return (
                  <div
                    key={d.id}
                    className="space-y-1.5 rounded-[5px] border border-[var(--semantic-profit)]/25 bg-[var(--semantic-profit-soft)]/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{d.label}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="profit">{d.domain}</Badge>
                        <Switch
                          checked={!d.disabled}
                          onCheckedChange={() => toggleDriverDisabled(d.id)}
                          aria-label={`Toggle ${d.label}`}
                        />
                      </div>
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--semantic-profit)]">{d.reading}</div>
                    <p className="text-[11px] text-[var(--ink-secondary)]">
                      {isId ? d.reasonId : d.reasonEn}
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                        w: {d.effectiveWeight}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={sliderMax}
                        step={1}
                        disabled={d.disabled}
                        value={d.effectiveWeight}
                        onChange={(e) => setDriverWeight(d.id, Number(e.target.value), d.baseWeight)}
                        aria-label={`${d.label} weight`}
                        className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {d.linkSeries && (
                        <Button variant="outline" size="xs" onClick={() => openSeriesProvenance(d.linkSeries!)}>
                          <GitBranch size={11} aria-hidden="true" />
                          {isId ? "Audit Data" : "Data Audit"}
                        </Button>
                      )}
                      {targetPage && (
                        <Button variant="ghost" size="xs" onClick={() => setPage(targetPage)}>
                          {isId ? findNavItem(targetPage).labelId : findNavItem(targetPage).labelEn}
                          <ArrowRight size={11} />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="space-y-2">
              <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                <TrendDown size={14} />
                <span>{isId ? "Headwinds (Negatif)" : "Headwinds (Negative)"} ({negDrivers.length})</span>
              </div>
              {negDrivers.map((d) => {
                const targetPage = resolveDriverPage(d.linkWorkspace, d.linkSeries, d.domain)
                const sliderMax = Math.max(30, d.baseWeight * 2)
                return (
                  <div
                    key={d.id}
                    className="space-y-1.5 rounded-[5px] border border-[var(--semantic-loss)]/25 bg-[var(--semantic-loss-soft)]/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{d.label}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="loss">{d.domain}</Badge>
                        <Switch
                          checked={!d.disabled}
                          onCheckedChange={() => toggleDriverDisabled(d.id)}
                          aria-label={`Toggle ${d.label}`}
                        />
                      </div>
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--semantic-loss)]">{d.reading}</div>
                    <p className="text-[11px] text-[var(--ink-secondary)]">
                      {isId ? d.reasonId : d.reasonEn}
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                        w: {d.effectiveWeight}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={sliderMax}
                        step={1}
                        disabled={d.disabled}
                        value={d.effectiveWeight}
                        onChange={(e) => setDriverWeight(d.id, Number(e.target.value), d.baseWeight)}
                        aria-label={`${d.label} weight`}
                        className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {d.linkSeries && (
                        <Button variant="outline" size="xs" onClick={() => openSeriesProvenance(d.linkSeries!)}>
                          <GitBranch size={11} aria-hidden="true" />
                          {isId ? "Audit Data" : "Data Audit"}
                        </Button>
                      )}
                      {targetPage && (
                        <Button variant="ghost" size="xs" onClick={() => setPage(targetPage)}>
                          {isId ? findNavItem(targetPage).labelId : findNavItem(targetPage).labelEn}
                          <ArrowRight size={11} />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {neutralOrOffDrivers.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num flex items-center gap-1 text-[10px] text-[var(--ink-muted)] uppercase">
                <Minus size={12} />
                <span>{isId ? "Netral / Dinonaktifkan" : "Neutral / Disabled"} ({neutralOrOffDrivers.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {neutralOrOffDrivers.map((d) => {
                  const sliderMax = Math.max(30, d.baseWeight * 2)
                  return (
                    <div
                      key={d.id}
                      className={cn(
                        "space-y-1.5 rounded-[4px] border border-border bg-secondary/40 px-2.5 py-2 text-xs",
                        d.disabled && "opacity-60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">{d.label}</div>
                          <div className="font-mono-num truncate text-[10px] text-[var(--ink-muted)]">
                            {d.reading}
                          </div>
                        </div>
                        <Switch
                          checked={!d.disabled}
                          onCheckedChange={() => toggleDriverDisabled(d.id)}
                          aria-label={`Toggle ${d.label}`}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                          w: {d.effectiveWeight}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={sliderMax}
                          step={1}
                          disabled={d.disabled}
                          value={d.effectiveWeight}
                          onChange={(e) => setDriverWeight(d.id, Number(e.target.value), d.baseWeight)}
                          aria-label={`${d.label} weight`}
                          className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
