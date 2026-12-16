import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Lightning, Pulse, ShieldWarning } from "@phosphor-icons/react"
import type { WaveCHarRsvCjmAsset, WaveCIntelBundle } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { isImpactAssetSymbol } from "./quantUiHelpers"

type HarFilter = "all" | "stress" | "elevated" | "calm"

export interface QuantHarCjmCardProps {
  readonly dataOverride?: WaveCIntelBundle | null
  readonly isLoadingOverride?: boolean
}

function isFin(val: number | null | undefined): val is number {
  return typeof val === "number" && Number.isFinite(val)
}

function fmtPct(val: number | null | undefined, digits = 1): string {
  return isFin(val) ? `${val.toFixed(digits)}%` : "—"
}

function fmtJumpProb(val: number | null | undefined): string {
  if (!isFin(val)) return "—"
  const pct = val <= 1 ? val * 100 : val
  const clamped = Math.max(0, Math.min(100, pct))
  return `${Math.round(clamped)}%`
}

function fmtDays(val: number | null | undefined): string {
  return isFin(val) ? `${Math.max(0, Math.round(val))}d` : "—"
}

function fmtLambda(val: number | null | undefined): string {
  return isFin(val) ? `${Number.isInteger(val) ? val : val.toFixed(1)}` : "—"
}

function volRegimeVariant(regime: string): "profit" | "warn" | "loss" | "secondary" {
  const up = regime.toUpperCase()
  if (up === "STRESS") return "loss"
  if (up === "ELEVATED") return "warn"
  if (up === "CALM") return "profit"
  return "secondary"
}

function cjmStateVariant(state: string): "profit" | "loss" | "secondary" {
  const up = state.toUpperCase()
  if (up === "STRESS_JUMP") return "loss"
  if (up === "RISK_ON") return "profit"
  return "secondary"
}

export function QuantHarCjmCard({ dataOverride, isLoadingOverride }: QuantHarCjmCardProps) {
  const { locale, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const [filter, setFilter] = useState<HarFilter>("all")

  const query = useQuery({
    queryKey: ["watch", "quant", "wave-c"],
    queryFn: ({ signal }) => watchApi.quantWaveC(signal),
    staleTime: 120_000,
    retry: false,
    enabled: dataOverride === undefined && !isLoadingOverride
  })

  const bundle = dataOverride !== undefined ? dataOverride : query.data ?? null
  const loading = isLoadingOverride ?? (dataOverride === undefined && query.isLoading)
  const harBundle = bundle?.har_rsv_cjm ?? null
  const assets = useMemo<readonly WaveCHarRsvCjmAsset[]>(
    () => (Array.isArray(harBundle?.assets) ? harBundle.assets : []),
    [harBundle?.assets]
  )

  const summary = useMemo(() => {
    let stressJumpCount = 0
    let riskOnCount = 0
    let stressVolCount = 0
    let dsSum = 0
    let dsCount = 0
    let topVolAsset: WaveCHarRsvCjmAsset | null = null
    let topVolVal = -1
    let lambdaVal: number | null = null

    for (const row of assets) {
      const cjm = String(row.cjm_state ?? "").toUpperCase()
      const vol = String(row.vol_regime ?? "").toUpperCase()
      if (cjm === "STRESS_JUMP") stressJumpCount += 1
      else if (cjm === "RISK_ON") riskOnCount += 1
      if (vol === "STRESS") stressVolCount += 1
      if (isFin(row.downside_share_pct)) {
        dsSum += row.downside_share_pct
        dsCount += 1
      }
      if (isFin(row.har_rsv_forecast_1d_pct) && row.har_rsv_forecast_1d_pct > topVolVal) {
        topVolVal = row.har_rsv_forecast_1d_pct
        topVolAsset = row
      }
      if (lambdaVal === null && isFin(row.cjm_jump_penalty)) {
        lambdaVal = row.cjm_jump_penalty
      }
    }

    return {
      total: assets.length,
      stressJumpCount,
      riskOnCount,
      stressVolCount,
      avgDownsidePct: dsCount > 0 ? dsSum / dsCount : null,
      topVolAsset,
      lambdaVal
    }
  }, [assets])

  const filteredAssets = useMemo(() => {
    if (filter === "all") return assets
    return assets.filter((row) => {
      const vol = String(row.vol_regime ?? "").toUpperCase()
      const cjm = String(row.cjm_state ?? "").toUpperCase()
      if (filter === "stress") return vol === "STRESS" || cjm === "STRESS_JUMP"
      if (filter === "elevated") return vol === "ELEVATED"
      return vol === "CALM" && cjm !== "STRESS_JUMP"
    })
  }, [assets, filter])

  return (
    <FunnelPanel
      className="min-w-0 max-w-full overflow-x-clip"
      title={
        isId
          ? "Semivarians HAR-RSV & Model Lompatan Kontinu 2-Status (RQ-11)"
          : "HAR-RSV Semivariance & 2-State Continuous Jump Model (RQ-11)"
      }
      stage="LOCAL"
      asOfUtc={harBundle?.as_of ?? bundle?.as_of_utc ?? null}
      beginnerSummary={
        isId
          ? "Memisahkan volatilitas turun (RSV-) vs naik (RSV+) dan mendeteksi perpindahan rezim antara RISK_ON dan STRESS_JUMP dengan penalti lompatan λ. Porsi RSV- di atas 60% atau status STRESS_JUMP menandakan risiko ekor meningkat."
          : "Separates downside (RSV-) from upside (RSV+) realized semivariance and tracks 2-state jump regime switches between RISK_ON and STRESS_JUMP under jump penalty λ. Downside shares above 60% or STRESS_JUMP flag elevated tail-risk regimes."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="phi">RQ-11</Badge>
          <Badge variant="outline">DISPLAY_ONLY</Badge>
          {summary.stressJumpCount > 0 && (
            <Badge variant="loss">
              <Lightning size={10} aria-hidden="true" />
              <span>{summary.stressJumpCount} STRESS_JUMP</span>
            </Badge>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Skeleton className="h-16 w-full rounded-[5px]" />
            <Skeleton className="h-16 w-full rounded-[5px]" />
            <Skeleton className="h-16 w-full rounded-[5px]" />
            <Skeleton className="h-16 w-full rounded-[5px]" />
          </div>
          <Skeleton className="h-44 w-full rounded-[5px]" />
        </div>
      ) : assets.length === 0 ? (
        <div className="hairline-subtle flex h-32 items-center justify-center rounded-[5px] px-4 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Snapshot HAR-RSV & 2-State CJM (quant:wave_c_intel) menunggu publikasi pipeline."
            : "Awaiting HAR-RSV & 2-State CJM snapshot (quant:wave_c_intel) from quant pipeline."}
        </div>
      ) : (
        <div className="min-w-0 space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num flex items-center gap-1 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                <ShieldWarning size={12} aria-hidden="true" />
                <span>{isId ? "Rezim CJM" : "CJM Mix"}</span>
              </div>
              <div className="font-mono-num mt-1 flex items-baseline gap-1.5 text-sm font-semibold">
                <span className="text-[var(--semantic-loss)]">{summary.stressJumpCount}</span>
                <span className="text-[11px] font-normal text-[var(--ink-muted)]">JUMP</span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="text-[var(--semantic-profit)]">{summary.riskOnCount}</span>
                <span className="text-[11px] font-normal text-[var(--ink-muted)]">ON</span>
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-secondary)]">
                {summary.stressVolCount}/{summary.total} {isId ? "Vol Stres" : "Stress Vol"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Rata-Rata RSV- %" : "Avg Downside %"}
              </div>
              <div
                className="font-mono-num mt-1 text-base font-semibold"
                style={{
                  color:
                    isFin(summary.avgDownsidePct) && summary.avgDownsidePct >= 60
                      ? "var(--semantic-loss)"
                      : isFin(summary.avgDownsidePct) && summary.avgDownsidePct <= 45
                        ? "var(--semantic-profit)"
                        : "var(--ink-primary)"
                }}
              >
                {fmtPct(summary.avgDownsidePct, 1)}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-secondary)]">
                {isId ? "Porsi semivarians turun" : "Downside semivar share"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num flex items-center gap-1 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                <Pulse size={12} aria-hidden="true" />
                <span>{isId ? "Puncak Vol 1D" : "Peak 1D Forecast"}</span>
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                {summary.topVolAsset ? fmtPct(summary.topVolAsset.har_rsv_forecast_1d_pct, 1) : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--accent-phi)]">
                {summary.topVolAsset?.symbol ?? "—"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Penalti Lompatan λ" : "Jump Penalty λ"}
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold text-[var(--accent-phi)]">
                λ = {fmtLambda(summary.lambdaVal)}
              </div>
              <div className="font-mono-num mt-0.5 truncate text-[10px] text-[var(--ink-secondary)]">
                {harBundle?.model || "HAR_RSV_HARQ_CJM_2STATE"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", labelId: `Semua (${assets.length})`, labelEn: `All (${assets.length})` },
                  { id: "stress", labelId: "Stress / Jump", labelEn: "Stress / Jump" },
                  { id: "elevated", labelId: "Elevated", labelEn: "Elevated" },
                  { id: "calm", labelId: "Calm", labelEn: "Calm" }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    "font-mono-num min-h-[30px] cursor-pointer rounded-[4px] border px-2.5 py-0.5 text-[10px] font-semibold transition-colors",
                    filter === item.id
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? item.labelId : item.labelEn}
                </button>
              ))}
            </div>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Strict PIT · Vol Tahunan (%)" : "Strict PIT · Annualized Vol (%)"}
            </span>
          </div>

          <div className="max-w-full overflow-x-auto rounded-[5px] border border-border">
            <table className="font-mono-num w-full min-w-[740px] text-left text-[11px]">
              <thead className="bg-secondary/60 text-[9.5px] text-[var(--ink-muted)] uppercase">
                <tr className="border-b border-border">
                  <th className="px-2.5 py-2">{isId ? "Aset" : "Asset"}</th>
                  <th className="px-2 py-2 text-right">RSV−</th>
                  <th className="px-2 py-2 text-right">RSV+</th>
                  <th className="px-2.5 py-2 text-right">{isId ? "Downside %" : "Downside %"}</th>
                  <th className="px-2 py-2 text-right">1D / 5D Fcst</th>
                  <th className="px-2 py-2 text-center">{isId ? "Rezim Vol" : "Vol Regime"}</th>
                  <th className="px-2 py-2 text-center">CJM State</th>
                  <th className="px-2 py-2 text-right">Jump Prob</th>
                  <th className="px-2 py-2 text-right">{isId ? "Durasi" : "Run"}</th>
                  <th className="px-2 py-2 text-right">λ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/55">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-3 py-5 text-center text-xs text-[var(--ink-muted)]">
                      {isId ? "Tidak ada aset pada filter ini." : "No assets match this filter."}
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((row) => {
                    const dsBar = isFin(row.downside_share_pct)
                      ? Math.max(0, Math.min(100, row.downside_share_pct))
                      : 0
                    const canDeepDive = isImpactAssetSymbol(row.symbol)
                    return (
                      <tr key={row.symbol} className="transition-colors hover:bg-secondary/35">
                        <td className="px-2.5 py-2 font-semibold">
                          {canDeepDive ? (
                            <button
                              type="button"
                              onClick={() => openAssetDeepDive(row.symbol)}
                              className="cursor-pointer text-[var(--accent-phi)] hover:underline"
                            >
                              {row.symbol}
                            </button>
                          ) : (
                            <span className="text-foreground">{row.symbol}</span>
                          )}
                          <div className="text-[9px] font-normal text-[var(--ink-muted)]">
                            RV {fmtPct(row.rv_ann_pct, 1)}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right font-semibold text-[var(--semantic-loss)]">
                          {fmtPct(row.rsv_down_ann_pct, 1)}
                        </td>
                        <td className="px-2 py-2 text-right font-semibold text-[var(--semantic-profit)]">
                          {fmtPct(row.rsv_up_ann_pct, 1)}
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-semibold text-foreground">
                              {fmtPct(row.downside_share_pct, 1)}
                            </span>
                            <div className="h-1.5 w-16 overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                              <div
                                className="h-full"
                                style={{
                                  width: `${dsBar}%`,
                                  backgroundColor:
                                    dsBar >= 60
                                      ? "var(--semantic-loss)"
                                      : dsBar <= 45
                                        ? "var(--semantic-profit)"
                                        : "var(--accent-phi)"
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right">
                          <span className="font-semibold text-foreground">
                            {fmtPct(row.har_rsv_forecast_1d_pct, 1)}
                          </span>
                          <span className="text-[var(--ink-muted)]"> / </span>
                          <span className="text-[var(--ink-secondary)]">
                            {fmtPct(row.har_rsv_forecast_5d_pct, 1)}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <Badge variant={volRegimeVariant(row.vol_regime)} className="text-[9px]">
                            {row.vol_regime || "—"}
                          </Badge>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <Badge variant={cjmStateVariant(row.cjm_state)} className="text-[9px]">
                            {row.cjm_state || "—"}
                          </Badge>
                        </td>
                        <td
                          className="px-2 py-2 text-right font-semibold"
                          style={{
                            color:
                              isFin(row.cjm_jump_prob) && (row.cjm_jump_prob <= 1 ? row.cjm_jump_prob * 100 : row.cjm_jump_prob) >= 50
                                ? "var(--semantic-loss)"
                                : "var(--ink-primary)"
                          }}
                        >
                          {fmtJumpProb(row.cjm_jump_prob)}
                        </td>
                        <td className="px-2 py-2 text-right text-[var(--ink-secondary)]">
                          {fmtDays(row.cjm_run_length_days)}
                        </td>
                        <td className="px-2 py-2 text-right text-[var(--ink-muted)]">
                          {fmtLambda(row.cjm_jump_penalty)}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
