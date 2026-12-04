import { useState } from "react"
import { ArrowCounterClockwise, CheckCircle, SlidersHorizontal, WarningCircle } from "@phosphor-icons/react"
import {
  countModifiedParams,
  isModifiedFromDefault,
  WATCH_PRESET_ORDER,
  WATCH_PRESETS
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface PresetControlBarProps {
  readonly compact?: boolean
  readonly collapseInBeginner?: boolean
  readonly isComputing?: boolean
  readonly isError?: boolean
  readonly onRetry?: () => void
  readonly className?: string
}

export function PresetControlBar({
  compact = false,
  collapseInBeginner = false,
  isComputing = false,
  isError = false,
  onRetry,
  className
}: PresetControlBarProps) {
  const { locale, uiMode, calcParams, selectPreset, setCustomLabOpen, resetParamsToPit } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const modCount = countModifiedParams(calcParams)
  const activeMeta = WATCH_PRESETS[calcParams.presetId]
  const [expandedInBeginner, setExpandedInBeginner] = useState(false)

  if (collapseInBeginner && uiMode === "beginner" && !expandedInBeginner) {
    return (
      <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpandedInBeginner(true)}
            className={cn(
              "font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors",
              modified
                ? "border-[var(--semantic-warn)]/50 bg-[var(--semantic-warn-soft)]/50 text-[var(--semantic-warn)]"
                : "border-border bg-card text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
            )}
          >
            {modified ? (
              <WarningCircle size={12} weight="fill" />
            ) : (
              <CheckCircle size={12} weight="fill" className="text-[var(--semantic-profit)]" />
            )}
            <span>
              {modified
                ? isId
                  ? `Mode: ${activeMeta.shortLabel} (${modCount})`
                  : `Mode: ${activeMeta.shortLabel} (${modCount})`
                : isId
                  ? "Mode: PIT Default"
                  : "Mode: PIT Default"}
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="font-semibold text-[var(--accent-phi)]">
              {isId ? "Ubah" : "Change"}
            </span>
          </button>

          {modified && (
            <Button
              variant="ghost"
              size="xs"
              onClick={resetParamsToPit}
              className="gap-1 text-[var(--ink-secondary)] hover:text-foreground"
            >
              <ArrowCounterClockwise size={11} />
              <span>Reset PIT</span>
            </Button>
          )}
          {isComputing && (
            <Badge variant="phi" className="gap-1.5">
              <span className="size-1.5 animate-pulse rounded-full bg-[var(--accent-phi)]" />
              <span>{isId ? "Menghitung..." : "Computing..."}</span>
            </Badge>
          )}
        </div>

        {isError && onRetry && (
          <Button variant="outline" size="xs" onClick={onRetry} className="gap-1 text-[var(--semantic-loss)]">
            <ArrowCounterClockwise size={11} />
            <span>{isId ? "Coba Lagi" : "Retry"}</span>
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className={cn(
          "relative flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-[6px] border bg-card px-3 py-2 transition-colors duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
          isError
            ? "border-[var(--semantic-loss)]/55"
            : modified
              ? "border-[var(--semantic-warn)]/45"
              : "border-border"
        )}
      >
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={isId ? "Preset Model" : "Model Presets"}>
          {!compact && (
            <span className="font-mono-num mr-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              Preset
            </span>
          )}
          {WATCH_PRESET_ORDER.map((pid) => {
            const meta = WATCH_PRESETS[pid]
            const active = calcParams.presetId === pid
            return (
              <button
                key={pid}
                type="button"
                aria-pressed={active}
                onClick={() => selectPreset(pid)}
                className={cn(
                  "font-mono-num inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] font-medium whitespace-nowrap transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] sm:min-h-7",
                  active
                    ? pid === "swing_20d_default" && !modified
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-[var(--semantic-warn)]/60 bg-[var(--semantic-warn-soft)] font-semibold text-[var(--semantic-warn)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                )}
              >
                {pid === "custom" && <SlidersHorizontal size={12} aria-hidden="true" />}
                <span>{meta.shortLabel}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isComputing && (
            <Badge variant="phi" className="gap-1.5">
              <span className="size-1.5 rounded-full bg-[var(--accent-phi)] animate-pulse" aria-hidden="true" />
              <span>{isId ? "Menghitung..." : "Computing..."}</span>
            </Badge>
          )}

          {!modified ? (
            <Badge variant="profit" className="gap-1">
              <CheckCircle size={11} weight="fill" aria-hidden="true" />
              <span>Calibrated Default · PIT</span>
            </Badge>
          ) : (
            <>
              <Badge variant="warn" className="gap-1">
                <WarningCircle size={11} weight="fill" aria-hidden="true" />
                <span>
                  {calcParams.presetId === "custom"
                    ? `Custom Simulation · Modified (${modCount})`
                    : isId
                      ? activeMeta.badgeId
                      : activeMeta.badgeEn}
                </span>
              </Badge>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setCustomLabOpen(true)}
                className="gap-1"
              >
                <SlidersHorizontal size={11} aria-hidden="true" />
                <span>{isId ? "Atur" : "Tune"}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={resetParamsToPit}
                className="gap-1 text-[var(--ink-secondary)] hover:text-foreground"
              >
                <ArrowCounterClockwise size={11} aria-hidden="true" />
                <span>Reset PIT</span>
              </Button>
            </>
          )}

          {collapseInBeginner && uiMode === "beginner" && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setExpandedInBeginner(false)}
              className="text-[10px] text-[var(--ink-muted)]"
            >
              {isId ? "Ringkas" : "Hide"}
            </Button>
          )}
        </div>

        {isComputing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-[var(--accent-phi-soft)]"
          >
            <div className="ark-compute-sweep h-full w-1/3 bg-[var(--accent-phi)]" />
          </div>
        )}
      </div>

      {isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/50 px-3 py-2 text-xs text-[var(--semantic-loss)]"
        >
          <div className="flex items-center gap-2">
            <WarningCircle size={14} weight="fill" aria-hidden="true" className="shrink-0" />
            <span>
              {isId
                ? "Perhitungan simulasi tidak dapat diperbarui saat ini. Angka yang tampil masih merujuk pada baseline PIT sebelumnya."
                : "Simulation recalculation could not complete right now. Displayed readings remain on the prior PIT baseline."}
            </span>
          </div>
          {onRetry && (
            <Button variant="outline" size="xs" onClick={onRetry} className="shrink-0 gap-1">
              <ArrowCounterClockwise size={11} aria-hidden="true" />
              <span>{isId ? "Coba Lagi" : "Retry"}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
