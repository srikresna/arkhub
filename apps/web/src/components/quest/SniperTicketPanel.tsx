import { useMemo, type ReactNode } from "react"
import {
  getDictionary,
  validateSniperTicket,
  type Locale,
  type QuestAction,
  type QuestBlindPayload,
  type QuestOrderType
} from "@phark/shared"
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
  Lock,
  Minus,
  PauseCircle,
  Plus,
  WarningCircle
} from "@phosphor-icons/react"
import { Button, Field, Input, RangeSlider } from "@/components/ui/Primitives"
import { cn } from "@/lib/utils"

export const DEFAULT_SETUP_TAGS = [
  "Liquidity Sweep",
  "BOS / Retest",
  "HTF Continuation",
  "Range / Chop Trap",
  "Event Risk Pass"
] as const

export interface SniperTicketDraft {
  action: QuestAction
  orderType: QuestOrderType
  entryPriceRebased: number | null
  slPriceRebased: number | null
  tpPriceRebased: number | null
  confidencePct: number
  playbookTag: string
  invalidationNote: string
}

export interface SniperTicketPanelProps {
  blind: QuestBlindPayload
  draft: SniperTicketDraft
  onChange: (next: SniperTicketDraft) => void
  timeframesViewed: readonly string[]
  customPlaybookTitles?: readonly string[]
  submitting?: boolean
  disabled?: boolean
  submitDisabled?: boolean
  errorMessage?: string | null
  locale?: Locale
  footerSlot?: ReactNode
  onSubmit: () => void
  className?: string
}

export function buildDefaultTicketLevels(
  action: QuestAction,
  blind: QuestBlindPayload
): Pick<SniperTicketDraft, "entryPriceRebased" | "slPriceRebased" | "tpPriceRebased"> {
  const cutoff = blind.ltfBars[blind.ltfBars.length - 1]?.c ?? 100
  const atr = blind.atrLtfRebased > 0 ? blind.atrLtfRebased : 1
  if (action === "no_trade") {
    return {
      entryPriceRebased: null,
      slPriceRebased: null,
      tpPriceRebased: null
    }
  }
  if (action === "long") {
    return {
      entryPriceRebased: Number(cutoff.toFixed(2)),
      slPriceRebased: Number((cutoff - atr * 1.0).toFixed(2)),
      tpPriceRebased: Number((cutoff + atr * 2.0).toFixed(2))
    }
  }
  return {
    entryPriceRebased: Number(cutoff.toFixed(2)),
    slPriceRebased: Number((cutoff + atr * 1.0).toFixed(2)),
    tpPriceRebased: Number((cutoff - atr * 2.0).toFixed(2))
  }
}

export function SniperTicketPanel({
  blind,
  draft,
  onChange,
  timeframesViewed,
  customPlaybookTitles = [],
  submitting = false,
  disabled = false,
  submitDisabled = false,
  errorMessage = null,
  locale = "id",
  footerSlot,
  onSubmit,
  className
}: SniperTicketPanelProps) {
  const dict = getDictionary(locale).quest
  const cutoffClose = blind.ltfBars[blind.ltfBars.length - 1]?.c ?? 100
  const stepAmount = useMemo(() => {
    const base = blind.atrLtfRebased > 0 ? blind.atrLtfRebased * 0.1 : 0.1
    return Number(Math.max(0.05, base).toFixed(2))
  }, [blind.atrLtfRebased])

  const allTags = useMemo(() => {
    const seen = new Set<string>()
    const merged: string[] = []
    for (const tag of [...DEFAULT_SETUP_TAGS, ...customPlaybookTitles]) {
      const cleaned = tag.trim()
      if (!cleaned) continue
      const key = cleaned.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(cleaned)
    }
    return merged
  }, [customPlaybookTitles])

  const validation = useMemo(
    () =>
      validateSniperTicket(
        {
          action: draft.action,
          orderType: draft.action === "no_trade" ? null : draft.orderType,
          entryPriceRebased:
            draft.action === "no_trade"
              ? null
              : draft.orderType === "limit"
                ? draft.entryPriceRebased
                : cutoffClose,
          slPriceRebased: draft.action === "no_trade" ? null : draft.slPriceRebased,
          tpPriceRebased: draft.action === "no_trade" ? null : draft.tpPriceRebased,
          confidencePct: draft.confidencePct,
          playbookTag: draft.playbookTag.trim() || null,
          invalidationNote: draft.invalidationNote.trim() || null,
          timeframesViewed: [...timeframesViewed]
        },
        blind
      ),
    [blind, cutoffClose, draft, timeframesViewed]
  )

  const handleActionSelect = (nextAction: QuestAction) => {
    if (nextAction === draft.action) return
    const defaults = buildDefaultTicketLevels(nextAction, blind)
    onChange({
      ...draft,
      action: nextAction,
      ...defaults
    })
  }

  const handleOrderTypeSelect = (nextOrderType: QuestOrderType) => {
    onChange({
      ...draft,
      orderType: nextOrderType,
      entryPriceRebased:
        nextOrderType === "limit"
          ? (draft.entryPriceRebased ?? Number(cutoffClose.toFixed(2)))
          : Number(cutoffClose.toFixed(2))
    })
  }

  const updatePriceField = (
    field: "entryPriceRebased" | "slPriceRebased" | "tpPriceRebased",
    raw: string
  ) => {
    const parsed = Number(raw)
    if (raw.trim() === "") {
      onChange({ ...draft, [field]: null })
      return
    }
    if (!Number.isFinite(parsed)) return
    onChange({ ...draft, [field]: parsed })
  }

  const stepPriceField = (
    field: "entryPriceRebased" | "slPriceRebased" | "tpPriceRebased",
    direction: 1 | -1
  ) => {
    const current = draft[field] ?? cutoffClose
    onChange({
      ...draft,
      [field]: Number((current + direction * stepAmount).toFixed(2))
    })
  }

  const isDirectional = draft.action === "long" || draft.action === "short"
  const canSubmit = validation.ok && !submitting && !disabled && !submitDisabled

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5",
        className
      )}
    >
      <div
        role="radiogroup"
        aria-label="Direction action"
        className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
      >
        <button
          type="button"
          role="radio"
          aria-checked={draft.action === "long"}
          disabled={disabled}
          onClick={() => handleActionSelect("long")}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors",
            draft.action === "long"
              ? "bg-[var(--semantic-profit)] text-white"
              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          )}
        >
          <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
          <span>{dict.actionLong}</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={draft.action === "short"}
          disabled={disabled}
          onClick={() => handleActionSelect("short")}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors",
            draft.action === "short"
              ? "bg-[var(--semantic-loss)] text-white"
              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          )}
        >
          <ArrowDownRight size={15} weight="bold" aria-hidden="true" />
          <span>{dict.actionShort}</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={draft.action === "no_trade"}
          disabled={disabled}
          onClick={() => handleActionSelect("no_trade")}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors sm:text-xs",
            draft.action === "no_trade"
              ? "bg-[#C8A24A] text-[#0A0A0B]"
              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          )}
        >
          <PauseCircle size={15} weight="bold" aria-hidden="true" />
          <span className="truncate">{dict.actionNoTrade}</span>
        </button>
      </div>

      {isDirectional ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              {(["market", "limit"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={draft.orderType === mode}
                  disabled={disabled}
                  onClick={() => handleOrderTypeSelect(mode)}
                  className={cn(
                    "h-7 rounded-[6px] px-3 text-xs font-medium transition-colors",
                    draft.orderType === mode
                      ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {mode === "market" ? dict.orderMarket : dict.orderLimit}
                </button>
              ))}
            </div>
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {dict.cutoffLabel}: {cutoffClose.toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="quest-ticket-entry"
                className="block text-[11px] font-medium text-[var(--ink-secondary)]"
              >
                {dict.entryPrice}
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Decrease entry"
                  disabled={disabled || draft.orderType === "market"}
                  onClick={() => stepPriceField("entryPriceRebased", -1)}
                  className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <Minus size={12} aria-hidden="true" />
                </button>
                <Input
                  id="quest-ticket-entry"
                  type="number"
                  step={stepAmount}
                  disabled={disabled || draft.orderType === "market"}
                  value={
                    draft.orderType === "market"
                      ? cutoffClose.toFixed(2)
                      : (draft.entryPriceRebased ?? "")
                  }
                  onChange={(e) => updatePriceField("entryPriceRebased", e.target.value)}
                  className="font-mono-num h-9 px-2 text-center text-xs"
                />
                <button
                  type="button"
                  aria-label="Increase entry"
                  disabled={disabled || draft.orderType === "market"}
                  onClick={() => stepPriceField("entryPriceRebased", 1)}
                  className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <Plus size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="quest-ticket-sl"
                className="block text-[11px] font-medium text-[var(--semantic-loss)]"
              >
                {dict.stopLoss}
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Decrease stop loss"
                  disabled={disabled}
                  onClick={() => stepPriceField("slPriceRebased", -1)}
                  className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <Minus size={12} aria-hidden="true" />
                </button>
                <Input
                  id="quest-ticket-sl"
                  type="number"
                  step={stepAmount}
                  disabled={disabled}
                  value={draft.slPriceRebased ?? ""}
                  onChange={(e) => updatePriceField("slPriceRebased", e.target.value)}
                  className="font-mono-num h-9 px-2 text-center text-xs"
                />
                <button
                  type="button"
                  aria-label="Increase stop loss"
                  disabled={disabled}
                  onClick={() => stepPriceField("slPriceRebased", 1)}
                  className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <Plus size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="quest-ticket-tp"
                className="block text-[11px] font-medium text-[var(--semantic-profit)]"
              >
                {dict.takeProfit}
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Decrease take profit"
                  disabled={disabled}
                  onClick={() => stepPriceField("tpPriceRebased", -1)}
                  className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <Minus size={12} aria-hidden="true" />
                </button>
                <Input
                  id="quest-ticket-tp"
                  type="number"
                  step={stepAmount}
                  disabled={disabled}
                  value={draft.tpPriceRebased ?? ""}
                  onChange={(e) => updatePriceField("tpPriceRebased", e.target.value)}
                  className="font-mono-num h-9 px-2 text-center text-xs"
                />
                <button
                  type="button"
                  aria-label="Increase take profit"
                  disabled={disabled}
                  onClick={() => stepPriceField("tpPriceRebased", 1)}
                  className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-40"
                >
                  <Plus size={12} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
              validation.ok
                ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                : "border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
            )}
          >
            <div className="flex items-center gap-1.5 font-medium">
              {validation.ok ? (
                <CheckCircle size={15} weight="fill" aria-hidden="true" />
              ) : (
                <WarningCircle size={15} weight="fill" aria-hidden="true" />
              )}
              <span>
                {validation.ok
                  ? `${dict.ticketValid}${validation.plannedRr !== null ? ` · ${dict.plannedRr} ${validation.plannedRr.toFixed(2)}R` : ""}`
                  : validation.message}
              </span>
            </div>
            <span className="font-mono-num text-[10px] opacity-80">{dict.minSlHint}</span>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {dict.noTradeHint}
        </div>
      )}

      <div className="space-y-2">
        <span className="block text-xs font-medium text-[var(--ink-secondary)]">
          {dict.setupTagsLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((tag) => {
            const active = draft.playbookTag === tag
            return (
              <button
                key={tag}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    ...draft,
                    playbookTag: active ? "" : tag
                  })
                }
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-[#C8A24A] bg-[#C8A24A]/18 text-[var(--accent-phi)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                )}
              >
                {tag}
              </button>
            )
          })}
        </div>
      </div>

      <Field
        label={dict.invalidationLabel}
        htmlFor="quest-invalidation-note"
        meta={`${draft.invalidationNote.length}/200`}
      >
        <Input
          id="quest-invalidation-note"
          type="text"
          maxLength={200}
          disabled={disabled}
          value={draft.invalidationNote}
          onChange={(e) => onChange({ ...draft, invalidationNote: e.target.value })}
          placeholder={dict.invalidationPlaceholder}
        />
      </Field>

      <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            {dict.confidenceLabel}
          </span>
          <span className="font-mono-num rounded-md border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-phi)]">
            {draft.confidencePct}%
          </span>
        </div>
        <div
          aria-disabled={disabled}
          className={cn(disabled && "pointer-events-none opacity-50")}
        >
          <RangeSlider
            ariaLabel={dict.confidenceLabel}
            min={50}
            max={95}
            step={5}
            value={draft.confidencePct}
            onChange={(val) => {
              if (!disabled) {
                const snapped = Math.max(50, Math.min(95, Math.round(val / 5) * 5))
                onChange({ ...draft, confidencePct: snapped })
              }
            }}
          />
        </div>
        <div className="font-mono-num flex justify-between text-[10px] text-[var(--ink-muted)]">
          <span>50%</span>
          <span>65%</span>
          <span>80%</span>
          <span>95%</span>
        </div>
        <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
          {dict.confidenceHint}
        </p>
      </div>

      {footerSlot}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--semantic-loss)]"
        >
          {errorMessage}
        </div>
      ) : null}

      <Button
        type="button"
        variant="primary"
        size="lg"
        disabled={!canSubmit}
        onClick={onSubmit}
        className="w-full gap-2 bg-[#C8A24A] text-[#0A0A0B] hover:bg-[#B8923E]"
      >
        <Lock size={16} weight="bold" aria-hidden="true" />
        <span>{submitting ? dict.submitting : dict.lockAndReveal}</span>
      </Button>
    </div>
  )
}
