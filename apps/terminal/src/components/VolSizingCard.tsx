import { useEffect, useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowRight, Scales, ShieldCheck, ShieldWarning } from "@phosphor-icons/react"
import {
  computeCanonicalPositionSizing,
  type CanonicalSizingCap,
  type TradeDirection
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactItem, WatchBootstrapResponse } from "@/lib/api"
import { formatNumber, formatPrice, humanizeStatusToken } from "@/lib/format"
import { useLiveFxSpotRates } from "@/lib/fxSpotRates"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CrmBridgeActions, mapWatchGroupToMarket, type CrmBridgeSizingPrefill } from "@/components/CrmBridgeActions"
import type { NormalizedActionSheetRow } from "@/workspaces/overview/dailyActionSheetHelpers"
import type { OhlcBar } from "./volSizingMath"

interface VolSizingCardProps {
  readonly asset: AssetImpactItem
  readonly pricePoints: readonly (readonly [string, number])[]
  readonly ohlcBars?: readonly OhlcBar[] | null
  readonly liveVerdict?: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly riskGateOverridden?: boolean
  readonly actionRow?: NormalizedActionSheetRow | null
  readonly currentBookHeatPct?: number | null
  readonly maxCorrWithOpenBook?: number | null
  readonly defaultEquityUsd?: number | null
  readonly fxSpotRates?: Readonly<Record<string, number>> | null
}

const RISK_PRESETS = [0.5, 1, 1.5, 2] as const
const EQUITY_STORAGE_KEY = "phark_watch_sizing_equity_usd"
const RISK_STORAGE_KEY = "phark_watch_sizing_risk_pct"

function readStoredNumber(key: string, fallback: number): string {
  if (typeof window === "undefined") return String(fallback)
  try {
    const raw = window.localStorage.getItem(key)
    if (raw) {
      const n = Number(raw)
      if (Number.isFinite(n) && n > 0) return String(n)
    }
  } catch {
    return String(fallback)
  }
  return String(fallback)
}

function capVariant(cap: CanonicalSizingCap): "loss" | "warn" | "outline" {
  if (cap.multiplier === 0 || cap.capValue === 0) return "loss"
  if (
    cap.code === "WALKFORWARD_UNDERPERFORMING_HAIRCUT" ||
    cap.code === "OPEN_BOOK_CORR_HAIRCUT" ||
    cap.code === "RQ03_HEADWIND_SHORT_CAP" ||
    cap.code === "CONFLICT_RULEBOOK_SCALAR"
  ) {
    return "warn"
  }
  return "outline"
}

function unitLabelForGroup(group: AssetImpactItem["group"]): string {
  if (group === "CRYPTO") return "coins"
  if (group === "INDICES" || group === "ENERGY") return "contracts"
  return "lots"
}

export function VolSizingCard({
  asset,
  pricePoints,
  ohlcBars,
  liveVerdict,
  riskGateOverridden = false,
  actionRow = null,
  currentBookHeatPct = null,
  maxCorrWithOpenBook = null,
  defaultEquityUsd = null,
  fxSpotRates: explicitFxSpotRates = null
}: VolSizingCardProps) {
  const { locale, setPage } = useTerminal()
  const isId = locale === "id"
  const queryClient = useQueryClient()
  const fxSpotRates = useLiveFxSpotRates(explicitFxSpotRates)
  const cachedBootstrap = queryClient.getQueryData<WatchBootstrapResponse>(["watch", "bootstrap"])
  const cachedRegimeObj = (cachedBootstrap?.regime ?? null) as {
    readonly regime?: { readonly value?: number | null } | null
    readonly quadrant?: { readonly current?: string | null } | null
  } | null
  const cachedRegimeScore =
    typeof cachedRegimeObj?.regime?.value === "number" && Number.isFinite(cachedRegimeObj.regime.value)
      ? cachedRegimeObj.regime.value
      : null
  const cachedQuadrant =
    typeof cachedRegimeObj?.quadrant?.current === "string" ? cachedRegimeObj.quadrant.current : null

  const actionRowHardFlat = Boolean(
    actionRow &&
      !riskGateOverridden &&
      (actionRow.direction === "FLAT" || actionRow.maxRiskScalar <= 0 || actionRow.vetoActive)
  )

  const resolvedDefaultDir: "LONG" | "SHORT" =
    actionRowHardFlat
      ? "LONG"
      : actionRow?.direction === "SHORT"
        ? "SHORT"
        : actionRow?.direction === "LONG"
          ? "LONG"
          : (liveVerdict ?? asset.verdict) === "HEADWIND"
            ? "SHORT"
            : "LONG"

  const [direction, setDirection] = useState<"LONG" | "SHORT">(resolvedDefaultDir)
  const [equityInput, setEquityInput] = useState<string>(() =>
    readStoredNumber(EQUITY_STORAGE_KEY, defaultEquityUsd && defaultEquityUsd > 0 ? defaultEquityUsd : 25_000)
  )
  const [riskPctInput, setRiskPctInput] = useState<string>(() => readStoredNumber(RISK_STORAGE_KEY, 1))

  useEffect(() => {
    setDirection(resolvedDefaultDir)
  }, [asset.symbol, resolvedDefaultDir])

  useEffect(() => {
    if (defaultEquityUsd && defaultEquityUsd > 0) {
      setEquityInput((prev) => {
        const stored = typeof window !== "undefined" ? window.localStorage.getItem(EQUITY_STORAGE_KEY) : null
        return stored ? prev : String(Math.round(defaultEquityUsd))
      })
    }
  }, [defaultEquityUsd])

  const handleEquityChange = (val: string) => {
    setEquityInput(val)
    const n = Number(val)
    if (typeof window !== "undefined" && Number.isFinite(n) && n > 0) {
      try {
        window.localStorage.setItem(EQUITY_STORAGE_KEY, String(n))
      } catch {
        return
      }
    }
  }

  const handleRiskChange = (val: string) => {
    setRiskPctInput(val)
    const n = Number(val)
    if (typeof window !== "undefined" && Number.isFinite(n) && n > 0 && n <= 20) {
      try {
        window.localStorage.setItem(RISK_STORAGE_KEY, String(n))
      } catch {
        return
      }
    }
  }

  const latestClose = useMemo(() => {
    const valid = pricePoints.filter((p) => Number.isFinite(p[1]) && p[1] > 0)
    if (valid.length > 0) return valid[valid.length - 1]![1]
    if (typeof asset.price_eod?.close === "number" && asset.price_eod.close > 0) {
      return asset.price_eod.close
    }
    return 0
  }, [pricePoints, asset.price_eod?.close])

  const effectiveConflictScalar = useMemo(() => {
    if (!actionRow) return null
    if (actionRowHardFlat) return 0
    if (actionRow.maxRiskScalar >= 1) return null
    const rule = actionRow.ruleFired.toUpperCase()
    if (
      rule.startsWith("HARD_VETO_RQ03") ||
      rule.startsWith("HARD_VETO_RQ02") ||
      rule === "WALKFORWARD_DECAY_HAIRCUT" ||
      rule === "NEUTRAL_20D_BAND"
    ) {
      return null
    }
    return actionRow.maxRiskScalar
  }, [actionRow, actionRowHardFlat])

  const sizing = useMemo(() => {
    if (latestClose <= 0) return null
    const parsedEquity = Number(equityInput)
    const parsedRisk = Number(riskPctInput)
    const equityUsd = Number.isFinite(parsedEquity) && parsedEquity > 0 ? parsedEquity : 25_000
    const riskBudgetPct = Number.isFinite(parsedRisk) && parsedRisk > 0 ? parsedRisk : 1.0
    const candidateBars = ohlcBars && ohlcBars.length > 0 ? ohlcBars : (asset.price_eod?.ohlc_30d ?? null)

    return computeCanonicalPositionSizing({
      accountEquityUsd: equityUsd,
      riskBudgetPct,
      entryPrice: latestClose,
      direction,
      assetSymbol: asset.symbol,
      assetGroup: asset.group,
      stopAtrMultiple: 1.5,
      ohlcBars: candidateBars,
      pricePoints,
      canonicalAtr14: asset.price_eod?.atr_14 ?? null,
      verdict: liveVerdict ?? asset.verdict,
      cryptoRiskContext: asset.crypto_risk_context ?? null,
      metalsDefensiveOverlay: asset.metals_regime_context
        ? {
            active: asset.metals_regime_context.defensive_long_overlay_active,
            reason: isId
              ? asset.metals_regime_context.summary_id
              : asset.metals_regime_context.summary_en
          }
        : null,
      walkforwardStatus: actionRow?.walkforwardStatus ?? null,
      conflictScalar: effectiveConflictScalar,
      maxCorrWithOpenBook,
      currentBookHeatPct,
      riskGateOverridden,
      fxSpotRates
    })
  }, [
    latestClose,
    equityInput,
    riskPctInput,
    ohlcBars,
    asset,
    direction,
    pricePoints,
    liveVerdict,
    isId,
    actionRow?.walkforwardStatus,
    effectiveConflictScalar,
    maxCorrWithOpenBook,
    currentBookHeatPct,
    riskGateOverridden,
    fxSpotRates
  ])

  if (!sizing) return null

  const hasHardVeto = sizing.effectiveRiskScalar === 0 || sizing.appliedCaps.some((c) => c.multiplier === 0)
  const scalarBadgeVariant: "loss" | "warn" | "phi" = hasHardVeto
    ? "loss"
    : sizing.effectiveRiskScalar < 0.75
      ? "warn"
      : "phi"
  const heatColor =
    sizing.projectedBookHeatPct >= 6
      ? "var(--semantic-loss)"
      : sizing.projectedBookHeatPct >= 4
        ? "var(--semantic-warn)"
        : "var(--semantic-profit)"
  const sizeUnit = unitLabelForGroup(asset.group)
  const displayQty = asset.group === "CRYPTO" ? sizing.units : sizing.lots
  const marketLabel = mapWatchGroupToMarket(asset.group)
  const parsedEquityVal = Number(equityInput)
  const resolvedEquityUsd = Number.isFinite(parsedEquityVal) && parsedEquityVal > 0 ? parsedEquityVal : 25_000
  const isHeatElevated = sizing.projectedBookHeatPct >= 4
  const isHeatCritical = sizing.projectedBookHeatPct >= 6
  const sizingPrefill: CrmBridgeSizingPrefill = {
    direction: (direction === "SHORT" ? "short" : "long") as TradeDirection,
    entryPrice: latestClose,
    stopLoss: sizing.stopPrice,
    riskAmount: sizing.riskUsd,
    positionSize: displayQty,
    sizeUnit,
    contractMultiplier: sizing.contractMultiplier,
    accountEquityAtEntry: resolvedEquityUsd
  }

  return (
    <Card className="space-y-3 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Scales size={15} className="text-[var(--accent-phi)]" />
          <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
            {isId
              ? `Kalkulator Position Sizing Kanonik (${asset.symbol})`
              : `Canonical True-ATR Position Sizing (${asset.symbol})`}
          </span>
          <Badge variant="outline">{humanizeStatusToken(marketLabel)}</Badge>
          <Badge variant="outline">√{sizing.annDays}</Badge>
          {sizing.isCloseOnlyFallback ? (
            <Badge variant="warn">
              {isId ? "Close-Only Proxy (Tanpa OHLC)" : "Close-Only Proxy (No OHLC)"}
            </Badge>
          ) : (
            <Badge variant="secondary">
              {sizing.atrMethod === "wilder_tr" ? "Wilder True-Range ATR(14)" : "Canonical ATR(14)"}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={scalarBadgeVariant}>
            {`${sizing.effectiveRiskScalar.toFixed(2)}× ${isId ? "Skala Efektif" : "Eff. Scalar"} · ${sizing.targetVolPct}% Vol`}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-[5px] border border-border/80 bg-secondary/25 p-2.5 sm:grid-cols-12">
        <div className="space-y-1 sm:col-span-3">
          <div className="font-mono-num flex items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)] uppercase">
            <span>{isId ? "Arah Posisi" : "Direction"}</span>
            {actionRowHardFlat && (
              <Badge variant="loss" className="px-1 py-0 text-[9px]">
                FLAT · 0.00×
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(["LONG", "SHORT"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                className={cn(
                  "font-mono-num min-h-[32px] cursor-pointer rounded-[4px] border px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]",
                  actionRowHardFlat
                    ? "border-border bg-secondary/40 text-[var(--ink-muted)]"
                    : direction === dir
                      ? dir === "LONG"
                        ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                        : "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                      : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {dir}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1 sm:col-span-4">
          <label
            htmlFor="vol-sizing-equity"
            className="font-mono-num block text-[10px] text-[var(--ink-muted)] uppercase"
          >
            {isId ? "Ekuitas Akun ($)" : "Account Equity ($)"}
          </label>
          <input
            id="vol-sizing-equity"
            type="number"
            min="100"
            step="500"
            value={equityInput}
            onChange={(e) => handleEquityChange(e.target.value)}
            className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-secondary/60 px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)] focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
          />
        </div>

        <div className="space-y-1 sm:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="vol-sizing-risk-pct"
              className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase"
            >
              {isId ? "Anggaran Risiko (%R)" : "Base Risk Budget (%R)"}
            </label>
            <div className="flex items-center gap-1">
              {RISK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleRiskChange(String(preset))}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[3px] border px-1.5 py-0.5 text-[10px]",
                    Number(riskPctInput) === preset
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "border-border bg-secondary/50 text-[var(--ink-muted)] hover:text-foreground"
                  )}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>
          <input
            id="vol-sizing-risk-pct"
            type="number"
            min="0.1"
            max="10"
            step="0.25"
            value={riskPctInput}
            onChange={(e) => handleRiskChange(e.target.value)}
            className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-secondary/60 px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)] focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Risiko Efektif ($)" : "Effective Risk ($)"}
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{
              color: hasHardVeto ? "var(--semantic-loss)" : "var(--accent-phi)"
            }}
          >
            ${formatNumber(sizing.riskUsd, 2)}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {formatNumber(sizing.effectiveRiskPct, 2)}% R · {sizing.effectiveRiskScalar.toFixed(2)}×
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Notional ($)" : "Notional ($)"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            ${formatNumber(sizing.notionalUsd, 0)}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {formatNumber(sizing.marginLeverageRatio, 2)}× {isId ? "ekuitas" : "equity"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Ukuran Posisi" : "Size (Lots / Units)"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            {formatNumber(displayQty, asset.group === "CRYPTO" ? 4 : 3)} {sizeUnit}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            M={sizing.contractMultiplier.toLocaleString("en-US")} · {formatNumber(sizing.units, 2)}u
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Harga Stop (1.5× ATR)" : "1.5× True-ATR Stop"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-warn)]">
            {formatPrice(sizing.stopPrice, latestClose)}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            ±{formatNumber(sizing.stopDistancePct, 2)}% (±{formatPrice(sizing.stopDistancePrice, latestClose)})
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            ATR(14) · 20D Vol
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            {formatPrice(sizing.atr14, latestClose)}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {formatNumber(sizing.atr14Pct, 2)}% · RV {sizing.realizedVol20dPct !== null ? `${formatNumber(sizing.realizedVol20dPct, 1)}%` : "—"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Proyeksi Book Heat" : "Projected Book Heat"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: heatColor }}>
            {formatNumber(sizing.projectedBookHeatPct, 2)}%
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Saat ini" : "Current"} {formatNumber(currentBookHeatPct ?? 0, 2)}%
          </div>
        </div>
      </div>

      {sizing.appliedCaps.length > 0 ? (
        <div className="space-y-1.5 rounded-[4px] border border-border/80 bg-secondary/20 p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Audit Batasan & Haircut Aktif:" : "Applied Risk Caps & Haircuts:"}
            </span>
            {sizing.appliedCaps.map((cap) => (
              <Badge key={cap.code} variant={capVariant(cap)} title={cap.detail}>
                {cap.label}
              </Badge>
            ))}
          </div>
          {hasHardVeto && (
            <div className="flex items-start gap-2 rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/35 px-2.5 py-1.5 text-[11px] text-[var(--semantic-loss)]">
              <ShieldWarning size={14} className="mt-0.5 shrink-0" />
              <span>
                {sizing.appliedCaps.find((c) => c.multiplier === 0)?.detail ??
                  (isId
                    ? "Gerbang risiko aktif menahan ukuran posisi pada 0.00×."
                    : "Active risk guardrail holds position size at 0.00×.")}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--semantic-profit)]">
          <ShieldCheck size={14} />
          <span>
            {isId
              ? `Semua gerbang risiko bersih · Raw Vol Scalar ${sizing.rawVolScalar.toFixed(2)}× diterapkan penuh.`
              : `All risk gates clear · Raw Vol Scalar ${sizing.rawVolScalar.toFixed(2)}× applied in full.`}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
        <CrmBridgeActions
          asset={asset}
          liveScore={actionRow?.score20d ?? asset.score}
          liveVerdict={liveVerdict ?? asset.verdict}
          regimeScore={cachedRegimeScore}
          quadrant={cachedQuadrant}
          actionRow={actionRow}
          compactJournalOnly
          sizingPrefill={sizingPrefill}
          fxSpotRates={fxSpotRates}
          triggerLabelId="Catat Trade dengan Sizing Ini"
          triggerLabelEn="Log Trade with This Sizing"
          triggerVariant={hasHardVeto ? "outline" : "phi"}
        />
        <Button
          type="button"
          variant={isHeatElevated ? "outline" : "secondary"}
          size="xs"
          onClick={() => setPage("quant_matrix")}
          className={cn(
            "min-h-[32px] gap-1 whitespace-nowrap sm:min-h-7",
            isHeatCritical
              ? "border-[var(--semantic-loss)]/60 bg-[var(--semantic-loss-soft)]/50 font-semibold text-[var(--semantic-loss)]"
              : isHeatElevated
                ? "border-[var(--semantic-warn)]/60 bg-[var(--semantic-warn-soft)]/50 font-semibold text-[var(--semantic-warn)]"
                : ""
          )}
        >
          <span>{isId ? "Simulasikan di CRO →" : "Simulate in CRO →"}</span>
          <ArrowRight size={12} aria-hidden="true" />
        </Button>
      </div>
    </Card>
  )
}
