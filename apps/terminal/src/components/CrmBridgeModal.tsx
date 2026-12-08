import { ArrowSquareOut, ShieldWarning } from "@phosphor-icons/react"
import {
  CANONICAL_CONTRACT_MULTIPLIERS,
  computeAutoFxNotionalUsd,
  resolveCanonicalContractMultiplier,
  type PlanBias,
  type PlanPeriodType,
  type TradeDirection,
  type TradeWatchSnapshot
} from "@phark/shared"
import type { AssetImpactItem } from "@/lib/api"
import { formatNumber, formatSigned, humanizeStatusToken } from "@/lib/format"
import { buildHubUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"

export interface CrmBridgeSizingDraft {
  readonly entryPrice: string
  readonly stopLoss: string
  readonly takeProfit: string
  readonly riskAmount: string
  readonly positionSize: string
  readonly sizeUnit: string
  readonly contractMultiplier: string
  readonly accountEquityAtEntry: string
}

export const DEFAULT_CONTRACT_MULTIPLIERS: Readonly<Record<string, number>> =
  CANONICAL_CONTRACT_MULTIPLIERS

const G8_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD"])

export function getDefaultContractMultiplier(symbol: string): number {
  const key = symbol.trim().toUpperCase()
  const resolved = resolveCanonicalContractMultiplier(key)
  if (resolved !== 1) return resolved
  if (key in CANONICAL_CONTRACT_MULTIPLIERS) return CANONICAL_CONTRACT_MULTIPLIERS[key]
  if (
    key.length === 6 &&
    G8_CURRENCIES.has(key.slice(0, 3)) &&
    G8_CURRENCIES.has(key.slice(3, 6))
  ) {
    return 100_000
  }
  return 1
}

export function getDefaultSizeUnit(group: AssetImpactItem["group"]): string {
  if (group === "CRYPTO") return "coins"
  if (group === "INDICES" || group === "ENERGY") return "contracts"
  return "lots"
}

export const EMPTY_CRM_SIZING_DRAFT: CrmBridgeSizingDraft = {
  entryPrice: "",
  stopLoss: "",
  takeProfit: "",
  riskAmount: "",
  positionSize: "",
  sizeUnit: "lots",
  contractMultiplier: "1",
  accountEquityAtEntry: ""
}

export function parseOptionalNumInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

export interface CrmBridgeModalProps {
  readonly mode: "plan" | "journal" | null
  readonly onClose: () => void
  readonly isId: boolean
  readonly asset: AssetImpactItem
  readonly periodType: PlanPeriodType
  readonly onPeriodTypeChange: (value: PlanPeriodType) => void
  readonly bias: PlanBias
  readonly onBiasChange: (value: PlanBias) => void
  readonly direction: TradeDirection
  readonly onDirectionChange: (value: TradeDirection) => void
  readonly submitForReview: boolean
  readonly onSubmitForReviewChange: (value: boolean) => void
  readonly narrative: string
  readonly onNarrativeChange: (value: string) => void
  readonly keyLevels: string
  readonly onKeyLevelsChange: (value: string) => void
  readonly invalidation: string
  readonly onInvalidationChange: (value: string) => void
  readonly executionTrigger: string
  readonly onExecutionTriggerChange: (value: string) => void
  readonly sizing: CrmBridgeSizingDraft
  readonly onSizingChange: (patch: Partial<CrmBridgeSizingDraft>) => void
  readonly fxSpotRates?: Readonly<Record<string, number>> | null
  readonly watchSnapshot?: TradeWatchSnapshot | null
  readonly stopLossHint?: string | null
  readonly feedback: { readonly kind: "ok" | "err"; readonly msg: string } | null
  readonly isSubmitting: boolean
  readonly onSubmit: () => void
}

const SIZE_UNIT_OPTIONS = ["lots", "contracts", "units", "coins", "shares"] as const

export function CrmBridgeModal({
  mode,
  onClose,
  isId,
  asset,
  periodType,
  onPeriodTypeChange,
  bias,
  onBiasChange,
  direction,
  onDirectionChange,
  submitForReview,
  onSubmitForReviewChange,
  narrative,
  onNarrativeChange,
  keyLevels,
  onKeyLevelsChange,
  invalidation,
  onInvalidationChange,
  executionTrigger,
  onExecutionTriggerChange,
  sizing,
  onSizingChange,
  fxSpotRates,
  watchSnapshot,
  stopLossHint,
  feedback,
  isSubmitting,
  onSubmit
}: CrmBridgeModalProps) {
  const parsedEntry = parseOptionalNumInput(sizing.entryPrice)
  const parsedSize = parseOptionalNumInput(sizing.positionSize)
  const parsedMultiplier = parseOptionalNumInput(sizing.contractMultiplier)
  const effectiveMultiplier = parsedMultiplier !== null && parsedMultiplier > 0 ? parsedMultiplier : 1
  const parsedRisk = parseOptionalNumInput(sizing.riskAmount)
  const parsedEquity = parseOptionalNumInput(sizing.accountEquityAtEntry)

  const previewNotional =
    parsedEntry !== null && parsedEntry > 0 && parsedSize !== null && parsedSize > 0
      ? computeAutoFxNotionalUsd(asset.symbol, parsedEntry, parsedSize, effectiveMultiplier, null, fxSpotRates)
      : null
  const previewRiskPct =
    parsedRisk !== null && parsedRisk > 0 && parsedEquity !== null && parsedEquity > 0
      ? (parsedRisk / parsedEquity) * 100
      : null

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-xl flex-col overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-5 pt-5 pb-3 pr-12">
          <div className="flex items-center gap-2">
            <Badge variant="phi">ΦARK HUB BRIDGE</Badge>
            <Badge variant="outline">{asset.symbol}</Badge>
          </div>
          <DialogTitle className="mt-1">
            {mode === "plan"
              ? isId
                ? `Simpan ke Trading Plan (${asset.symbol})`
                : `Save to Trading Plan (${asset.symbol})`
              : isId
                ? `Log Trade + Konteks Makro (${asset.symbol})`
                : `Log Trade + Macro Context (${asset.symbol})`}
          </DialogTitle>
          <DialogDescription>
            {isId
              ? "Tinjau snapshot makro dari Watch sebelum meneruskannya ke meja eksekusi ΦARK Hub milikmu."
              : "Review the Watch macro snapshot before sending it to your ΦARK Hub execution desk."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-3 text-xs">
          {mode === "plan" ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Periode Plan" : "Plan Period"}
                </label>
                <select
                  value={periodType}
                  onChange={(e) => onPeriodTypeChange(e.target.value as PlanPeriodType)}
                  className="h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                >
                  <option value="weekly">Weekly Plan</option>
                  <option value="daily">Daily Plan</option>
                  <option value="monthly">Monthly Plan</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Bias
                </label>
                <select
                  value={bias}
                  onChange={(e) => onBiasChange(e.target.value as PlanBias)}
                  className="h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                >
                  <option value="bullish">Bullish</option>
                  <option value="neutral">Neutral</option>
                  <option value="bearish">Bearish</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Arah Posisi" : "Direction"}
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => onDirectionChange(e.target.value as TradeDirection)}
                    className="h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                  >
                    <option value="long">LONG</option>
                    <option value="short">SHORT</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={submitForReview}
                      onChange={(e) => onSubmitForReviewChange(e.target.checked)}
                      className="accent-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                    <span>{isId ? "Kirim untuk Review Mentor" : "Submit for Mentor Review"}</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2 rounded-[5px] border border-border/80 bg-secondary/25 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-secondary)] uppercase">
                    {isId
                      ? "Eksekusi & Position Sizing (Opsional)"
                      : "Execution & Position Sizing (Optional)"}
                  </span>
                  {(previewNotional !== null || previewRiskPct !== null) && (
                    <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--accent-phi)]">
                      {previewNotional !== null && (
                        <span>Notional: ${formatNumber(previewNotional, 2)}</span>
                      )}
                      {previewRiskPct !== null && (
                        <span>Risk: {formatNumber(previewRiskPct, 2)}%</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      Entry
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder={asset.price_eod ? String(asset.price_eod.close) : "0.00"}
                      value={sizing.entryPrice}
                      onChange={(e) => onSizingChange({ entryPrice: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      Stop Loss
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="SL"
                      value={sizing.stopLoss}
                      onChange={(e) => onSizingChange({ stopLoss: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                    {stopLossHint && (
                      <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                        {stopLossHint}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      Take Profit
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="TP"
                      value={sizing.takeProfit}
                      onChange={(e) => onSizingChange({ takeProfit: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Risk ($)" : "Risk ($)"}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="250"
                      value={sizing.riskAmount}
                      onChange={(e) => onSizingChange({ riskAmount: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Ukuran" : "Size"}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="1.0"
                      value={sizing.positionSize}
                      onChange={(e) => onSizingChange({ positionSize: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      Unit
                    </label>
                    <select
                      value={sizing.sizeUnit}
                      onChange={(e) => onSizingChange({ sizeUnit: e.target.value })}
                      className="h-7 w-full rounded-[4px] border border-border bg-secondary px-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    >
                      {SIZE_UNIT_OPTIONS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Pengali" : "Multiplier"}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder={String(getDefaultContractMultiplier(asset.symbol))}
                      value={sizing.contractMultiplier}
                      onChange={(e) => onSizingChange({ contractMultiplier: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Ekuitas ($)" : "Equity ($)"}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="25000"
                      value={sizing.accountEquityAtEntry}
                      onChange={(e) => onSizingChange({ accountEquityAtEntry: e.target.value })}
                      className="font-mono-num h-7 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                    />
                  </div>
                </div>
              </div>

              {watchSnapshot && (
                <div className="space-y-1.5 rounded-[5px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                      {isId
                        ? "watchSnapshot Terlampir (Atribusi Jurnal)"
                        : "Attached watchSnapshot (Journal Attribution)"}
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {watchSnapshot.alignmentStatus && (
                        <Badge
                          variant={
                            watchSnapshot.alignmentStatus === "ALIGNED"
                              ? "profit"
                              : watchSnapshot.alignmentStatus === "PULLBACK"
                                ? "warn"
                                : "loss"
                          }
                        >
                          {humanizeStatusToken(watchSnapshot.alignmentStatus)}
                        </Badge>
                      )}
                      {watchSnapshot.vetoActive && (
                        <Badge variant="loss" className="gap-0.5">
                          <ShieldWarning size={10} />
                          <span>VETO</span>
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="font-mono-num grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-[var(--ink-secondary)] sm:grid-cols-4">
                    <div>
                      20D:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.score20d !== null && watchSnapshot.score20d !== undefined
                          ? formatSigned(watchSnapshot.score20d, 0)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      1–5D:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.score1_5d !== null && watchSnapshot.score1_5d !== undefined
                          ? formatSigned(watchSnapshot.score1_5d, 0)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      Scale:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.recommendedScale !== null &&
                        watchSnapshot.recommendedScale !== undefined
                          ? `${watchSnapshot.recommendedScale.toFixed(2)}×`
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      Quad:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.quadrant ? humanizeStatusToken(watchSnapshot.quadrant) : "—"}
                      </strong>
                    </div>
                    <div>
                      FV Z:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.fairValueZ !== null && watchSnapshot.fairValueZ !== undefined
                          ? formatSigned(watchSnapshot.fairValueZ, 2)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      Stretch:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.stretch20Atr !== null && watchSnapshot.stretch20Atr !== undefined
                          ? `${formatSigned(watchSnapshot.stretch20Atr, 2)} ATR`
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      WF:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.walkforwardStatus
                          ? humanizeStatusToken(watchSnapshot.walkforwardStatus)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      Div:{" "}
                      <strong className="text-foreground">
                        {watchSnapshot.divergenceClass
                          ? humanizeStatusToken(watchSnapshot.divergenceClass)
                          : "—"}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1">
            <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              {isId
                ? "Narasi & Konteks Makro (Otomatis)"
                : "Macro Narrative & Snapshot (Auto-Filled)"}
            </label>
            <textarea
              rows={6}
              value={narrative}
              onChange={(e) => onNarrativeChange(e.target.value)}
              className="w-full rounded-[5px] border border-border bg-secondary/50 p-2.5 font-mono-num text-[11px] leading-relaxed text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            />
          </div>

          <div className="space-y-1">
            <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              {mode === "plan"
                ? isId
                  ? "Level Kunci (SMA / CME Walls)"
                  : "Key Levels (SMA / CME Walls)"
                : isId
                  ? "Confluence & Level Kunci"
                  : "Confluence & Key Levels"}
            </label>
            <input
              type="text"
              value={keyLevels}
              onChange={(e) => onKeyLevelsChange(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-border bg-secondary/50 px-2.5 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            />
          </div>

          {mode === "plan" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Invalidation
                </label>
                <input
                  type="text"
                  value={invalidation}
                  onChange={(e) => onInvalidationChange(e.target.value)}
                  className="h-8 w-full rounded-[4px] border border-border bg-secondary/50 px-2.5 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Execution Trigger
                </label>
                <input
                  type="text"
                  value={executionTrigger}
                  onChange={(e) => onExecutionTriggerChange(e.target.value)}
                  className="h-8 w-full rounded-[4px] border border-border bg-secondary/50 px-2.5 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                />
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={cn(
                "flex items-center justify-between gap-2 rounded-[5px] border px-3 py-2 text-xs",
                feedback.kind === "ok"
                  ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/50 text-[var(--semantic-profit)]"
                  : "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/50 text-[var(--semantic-loss)]"
              )}
            >
              <span>{feedback.msg}</span>
              {feedback.kind === "ok" && (
                <a
                  href={buildHubUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 underline"
                >
                  <span>ΦARK Hub</span>
                  <ArrowSquareOut size={11} />
                </a>
              )}
            </div>
          )}

        </div>

        <div className="sticky bottom-0 flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card px-5 py-3">
          <Button variant="outline" size="xs" onClick={onClose}>
            {isId ? "Tutup" : "Close"}
          </Button>
          <Button
            variant="phi"
            size="xs"
            disabled={isSubmitting || narrative.trim().length < 5}
            onClick={onSubmit}
          >
            {isSubmitting
              ? isId
                ? "Mengirim..."
                : "Submitting..."
              : mode === "plan"
                ? isId
                  ? "Kirim ke ΦARK Plan"
                  : "Save to ΦARK Plan"
                : isId
                  ? "Catat ke Jurnal ΦARK"
                  : "Log to ΦARK Journal"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
