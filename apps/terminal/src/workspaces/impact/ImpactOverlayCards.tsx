import {
  ArrowRight,
  BookOpen,
  CalendarBlank,
  Scales,
  ShieldCheck,
  ShieldWarning
} from "@phosphor-icons/react"
import { WATCH_GLOSSARY, type RecomputedAssetImpact } from "@phark/shared"
import type {
  AssetImpactItem,
  QuantFxHedgeRebalancing,
  QuantSeasonalityAssetEntry,
  QuantSeasonalityMonthStats,
  QuantSeasonalityWindowSlice
} from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { buildShapleyBiasReceipt } from "@/lib/auditReceipts"
import type { PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  humanizeImpactText,
  humanizeImpactToken,
  type ShapleyViewData
} from "./impactHelpers"
import { FxRiskOverlayCard } from "./FxRiskOverlayCard"

export { FxRiskOverlayCard, evaluateFxRiskOverlayStatus } from "./FxRiskOverlayCard"

interface ImpactSeasonalAndFxCardsProps {
  readonly isId: boolean
  readonly symbol: string
  readonly seasonalAsset: QuantSeasonalityAssetEntry | null
  readonly seasonal15y: QuantSeasonalityWindowSlice | null
  readonly seasonalCurrentMonth: QuantSeasonalityMonthStats | null
  readonly fxHedgeData: QuantFxHedgeRebalancing | null
  readonly onOpenSeasonality: (symbol: string) => void
  readonly onNavigatePage: (page: PageId) => void
}

export function ImpactSeasonalAndFxCards({
  isId,
  symbol,
  seasonalAsset,
  seasonal15y,
  seasonalCurrentMonth,
  fxHedgeData,
  onOpenSeasonality,
  onNavigatePage
}: ImpactSeasonalAndFxCardsProps) {
  return (
    <>
      {seasonalAsset && seasonal15y && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--accent-phi)]/30 bg-secondary/25 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              <CalendarBlank size={13} />
              <span>
                {isId
                  ? `Konteks Musiman (15Y · n=${seasonal15y.nYears}Y)`
                  : `Seasonal Context (15Y · n=${seasonal15y.nYears}Y)`}
              </span>
            </div>
            <div className="font-mono-num flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span className="text-[var(--ink-secondary)]">
                {seasonalCurrentMonth?.label ?? "M"}{" "}
                <strong className="text-foreground">
                  {seasonalCurrentMonth?.winRatePct !== null &&
                  seasonalCurrentMonth?.winRatePct !== undefined
                    ? `${formatNumber(seasonalCurrentMonth.winRatePct, 0)}% Win`
                    : "—"}
                </strong>
                {seasonalCurrentMonth?.medianPct !== null &&
                  seasonalCurrentMonth?.medianPct !== undefined && (
                    <span
                      className="ml-1 font-semibold"
                      style={{
                        color:
                          seasonalCurrentMonth.medianPct > 0
                            ? "var(--semantic-profit)"
                            : seasonalCurrentMonth.medianPct < 0
                              ? "var(--semantic-loss)"
                              : "var(--ink-secondary)"
                      }}
                    >
                      ({formatSigned(seasonalCurrentMonth.medianPct, 2)}%)
                    </span>
                  )}
              </span>
              <span className="text-[var(--ink-secondary)]">
                YTD{" "}
                <strong
                  style={{
                    color:
                      seasonal15y.ytdCurrentPct === null || seasonal15y.ytdCurrentPct === 0
                        ? "var(--ink-secondary)"
                        : seasonal15y.ytdCurrentPct > 0
                          ? "var(--semantic-profit)"
                          : "var(--semantic-loss)"
                  }}
                >
                  {seasonal15y.ytdCurrentPct !== null
                    ? `${formatSigned(seasonal15y.ytdCurrentPct, 2)}%`
                    : "—"}
                </strong>{" "}
                vs 15Y Med{" "}
                <strong className="text-foreground">
                  {seasonal15y.seasonalYtdMedianPct !== null
                    ? `${formatSigned(seasonal15y.seasonalYtdMedianPct, 2)}%`
                    : "—"}
                </strong>
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => onOpenSeasonality(symbol)}
            className="min-h-[36px] gap-1 text-[11px] sm:min-h-7"
          >
            <span>{isId ? `Buka Musiman ${symbol}` : `Open ${symbol} Seasonality`}</span>
            <ArrowRight size={11} />
          </Button>
        </Card>
      )}

      {fxHedgeData && (
        <Card
          className={cn(
            "space-y-2 p-3.5 text-xs",
            fxHedgeData.state === "HEDGE_REBALANCING"
              ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/20"
              : fxHedgeData.state === "RATE_DRIVEN"
                ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/15"
                : "border-border bg-secondary/25"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase">
              <Scales size={14} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Diagnostik BIS-105 · Rebalancing Rasio Lindung Nilai FX"
                  : "BIS-105 Diagnostic · FX Hedge-Ratio Rebalancing"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={
                  fxHedgeData.state === "HEDGE_REBALANCING"
                    ? "loss"
                    : fxHedgeData.state === "RATE_DRIVEN"
                      ? "profit"
                      : "secondary"
                }
              >
                {humanizeImpactToken(fxHedgeData.state)}
              </Badge>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => onNavigatePage("quant_matrix")}
                className="min-h-[36px] gap-1 text-[11px] text-[var(--accent-phi)] sm:min-h-7"
              >
                <span>{isId ? "Lihat Grafik 60H" : "Inspect 60D Chart"}</span>
                <ArrowRight size={11} />
              </Button>
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
            {isId ? fxHedgeData.summaryId : fxHedgeData.summaryEn}
          </p>
          <div className="font-mono-num grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">DXY 20D / 60D</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.dxyRet20dPct !== null ? `${formatSigned(fxHedgeData.dxyRet20dPct, 2)}%` : "—"}{" "}
                /{" "}
                {fxHedgeData.dxyRet60dPct !== null ? `${formatSigned(fxHedgeData.dxyRet60dPct, 2)}%` : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">US−G3 2Y Spread</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.spread2yBp !== null ? `${formatNumber(fxHedgeData.spread2yBp, 0)}bp` : "—"} (
                {fxHedgeData.spread2yChg20dBp !== null
                  ? `${formatSigned(fxHedgeData.spread2yChg20dBp, 0)}bp`
                  : "—"}
                )
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">CBOE VIX</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.vixLevel !== null ? formatNumber(fxHedgeData.vixLevel, 1) : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">EUR/USD XCCY</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.xccyEurUsdBp !== null ? `${formatSigned(fxHedgeData.xccyEurUsdBp, 1)}bp` : "—"}
              </div>
            </div>
          </div>
        </Card>
      )}
    </>
  )
}

interface ImpactOverlayCardsProps {
  readonly isId: boolean
  readonly selectedAsset: AssetImpactItem
  readonly recomputed: RecomputedAssetImpact
  readonly shapleyView: ShapleyViewData | null
  readonly openGlossary: (key: string) => void
}

export function ImpactOverlayCards({
  isId,
  selectedAsset,
  recomputed,
  shapleyView,
  openGlossary
}: ImpactOverlayCardsProps) {
  return (
    <>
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

      {(selectedAsset.crypto_risk_context ||
        selectedAsset.metals_regime_context ||
        selectedAsset.fx_risk_context) && (
        <div className="grid grid-cols-1 gap-3">
          {selectedAsset.fx_risk_context && (
            <FxRiskOverlayCard
              isId={isId}
              fxRiskContext={selectedAsset.fx_risk_context}
              openGlossary={openGlossary}
            />
          )}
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
                      ? "Proteksi Risiko Kripto (Target Vol 40%)"
                      : "Crypto Risk Guardrail (40% Target Vol)"}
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
                    {humanizeImpactToken(selectedAsset.crypto_risk_context.posture)}
                  </Badge>
                  <button
                    type="button"
                    onClick={() =>
                      openGlossary(WATCH_GLOSSARY.crypto_risk_gate ? "crypto_risk_gate" : "pillar_f")
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Crypto Risk Guardrail"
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
                  <span>{isId ? "Overlay Defensif Logam" : "Metals Defensive Overlay"}</span>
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
                  <Badge variant="outline">
                    {humanizeImpactToken(selectedAsset.metals_regime_context.quadrant)}
                  </Badge>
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
                    aria-label="Glossary Metals Defensive Overlay"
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
                  Exact <MicroGlossaryTerm term="Shapley R²" /> ({shapleyView.windowDays}D · HL{" "}
                  {shapleyView.halfLifeDays}D)
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant="phi">R² {shapleyView.totalR2Pct.toFixed(1)}%</Badge>
                  {shapleyView.source === "SIMULATED" && (
                    <Badge variant="warn">{isId ? "Simulasi" : "Simulated"}</Badge>
                  )}
                  <AuditMathButton
                    receipt={buildShapleyBiasReceipt({
                      symbol: selectedAsset.symbol,
                      asOf: selectedAsset.price_eod?.as_of ?? selectedAsset.active_drivers_now?.as_of ?? "—",
                      activeDrivers: selectedAsset.active_drivers_now,
                      fastBias: selectedAsset.fast_daily_bias
                    })}
                  />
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
                        {humanizeImpactToken(fac.rank)}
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
                    {humanizeImpactToken(selectedAsset.fast_daily_bias.verdict)} (
                    {formatSigned(selectedAsset.fast_daily_bias.score, 0)})
                  </Badge>
                  <AuditMathButton
                    receipt={buildShapleyBiasReceipt({
                      symbol: selectedAsset.symbol,
                      asOf: selectedAsset.price_eod?.as_of ?? selectedAsset.active_drivers_now?.as_of ?? "—",
                      activeDrivers: selectedAsset.active_drivers_now,
                      fastBias: selectedAsset.fast_daily_bias
                    })}
                  />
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
                      <div className="font-semibold text-foreground">
                        {humanizeImpactText(drv.value)}
                      </div>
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
    </>
  )
}
