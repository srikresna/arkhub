import { useEffect, useMemo, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import {
  getDictionary,
  type Locale,
  type QuestAction,
  type QuestCandle
} from "@phark/shared"
import { FastForward, Pause, Play, Warning } from "@phosphor-icons/react"
import { Button, RangeSlider } from "@/components/ui/Primitives"
import { cn } from "@/lib/utils"
import { shouldInstantReveal } from "./questFlowState"

export interface ReplayRevealControlsProps {
  futureLtfBars: readonly QuestCandle[]
  replayIndex: number
  onReplayIndexChange: (nextIndex: number) => void
  onReplayComplete?: () => void
  action: QuestAction
  fillPriceRebased?: number | null
  slPriceRebased?: number | null
  finalMaeR?: number | null
  autoStart?: boolean
  prefersReducedMotion?: boolean
  locale?: Locale
  className?: string
}

export function ReplayRevealControls({
  futureLtfBars,
  replayIndex,
  onReplayIndexChange,
  onReplayComplete,
  action,
  fillPriceRebased = null,
  slPriceRebased = null,
  finalMaeR = null,
  autoStart = true,
  prefersReducedMotion,
  locale = "id",
  className
}: ReplayRevealControlsProps) {
  const dict = getDictionary(locale).quest
  const systemReduced = Boolean(useReducedMotion())
  const reducedMotion = prefersReducedMotion ?? systemReduced
  const instant = shouldInstantReveal(reducedMotion)
  const totalBars = futureLtfBars.length

  const [isPlaying, setIsPlaying] = useState<boolean>(() => autoStart && !instant && totalBars > 0)
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1)
  const completedFiredRef = useRef<boolean>(false)
  const instantAppliedRef = useRef<boolean>(false)
  const replayIndexRef = useRef<number>(replayIndex)

  useEffect(() => {
    replayIndexRef.current = replayIndex
  }, [replayIndex])

  useEffect(() => {
    instantAppliedRef.current = false
    completedFiredRef.current = false
  }, [futureLtfBars, totalBars])

  useEffect(() => {
    if (!instant || instantAppliedRef.current) return
    instantAppliedRef.current = true
    setIsPlaying(false)
    if (totalBars > 0 && replayIndexRef.current < totalBars) {
      onReplayIndexChange(totalBars)
    }
  }, [instant, futureLtfBars, totalBars, onReplayIndexChange])

  useEffect(() => {
    if (totalBars === 0 || replayIndex >= totalBars) {
      setIsPlaying(false)
      if (!completedFiredRef.current) {
        completedFiredRef.current = true
        onReplayComplete?.()
      }
    }
  }, [replayIndex, totalBars, onReplayComplete])

  useEffect(() => {
    if (!isPlaying || instant || totalBars === 0) return
    const intervalMs = speedMultiplier === 2 ? 100 : 200
    const timer = window.setInterval(() => {
      const current = replayIndexRef.current
      if (current >= totalBars) {
        setIsPlaying(false)
        return
      }
      const next = Math.min(totalBars, current + 1)
      replayIndexRef.current = next
      onReplayIndexChange(next)
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [isPlaying, instant, speedMultiplier, totalBars, onReplayIndexChange])

  const liveMaeR = useMemo(() => {
    if (totalBars === 0 || replayIndex <= 0) return 0
    if (replayIndex >= totalBars && typeof finalMaeR === "number" && Number.isFinite(finalMaeR)) {
      return Math.max(0, finalMaeR)
    }
    if (
      (action !== "long" && action !== "short") ||
      fillPriceRebased === null ||
      slPriceRebased === null
    ) {
      return 0
    }
    const riskDistance = Math.abs(fillPriceRebased - slPriceRebased)
    if (riskDistance <= 0) return 0

    let maxAdverse = 0
    const slice = futureLtfBars.slice(0, Math.min(replayIndex, totalBars))
    for (const bar of slice) {
      const adverse =
        action === "long"
          ? Math.max(0, (fillPriceRebased - bar.l) / riskDistance)
          : Math.max(0, (bar.h - fillPriceRebased) / riskDistance)
      if (adverse > maxAdverse) {
        maxAdverse = adverse
      }
    }
    return Number(Math.min(1.5, maxAdverse).toFixed(2))
  }, [action, fillPriceRebased, slPriceRebased, finalMaeR, futureLtfBars, replayIndex, totalBars])

  const handleTogglePlay = () => {
    if (totalBars === 0) return
    if (replayIndex >= totalBars) {
      completedFiredRef.current = false
      onReplayIndexChange(0)
      setIsPlaying(true)
      return
    }
    setIsPlaying((prev) => !prev)
  }

  const handleSkipToResult = () => {
    setIsPlaying(false)
    onReplayIndexChange(totalBars)
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-phi)]">
            {dict.replayTitle}
          </span>
          <span className="font-mono-num rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
            {dict.replayBarProgress} {Math.min(replayIndex, totalBars)}/{totalBars}
          </span>
          {instant ? (
            <span className="rounded-md border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-phi)]">
              {dict.replayInstantBadge}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {action !== "no_trade" ? (
            <div className="font-mono-num inline-flex items-center gap-1.5 rounded-md border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--semantic-loss)]">
              <Warning size={13} weight="fill" aria-hidden="true" />
              <span>
                {dict.replayMaeDrawdown}: {liveMaeR > 0 ? `-${liveMaeR.toFixed(2)}R` : "0.00R"}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleTogglePlay}
            disabled={totalBars === 0}
            className="gap-1.5"
          >
            {isPlaying ? (
              <Pause size={14} weight="fill" aria-hidden="true" />
            ) : (
              <Play size={14} weight="fill" aria-hidden="true" />
            )}
            <span>{isPlaying ? dict.replayPause : dict.replayPlay}</span>
          </Button>

          <button
            type="button"
            aria-label={dict.replaySpeed}
            onClick={() => setSpeedMultiplier((prev) => (prev === 1 ? 2 : 1))}
            className={cn(
              "font-mono-num h-9 rounded-lg border px-2.5 text-xs font-semibold transition-colors",
              speedMultiplier === 2
                ? "border-[#C8A24A] bg-[#C8A24A]/18 text-[var(--accent-phi)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            )}
          >
            {speedMultiplier}×
          </button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSkipToResult}
            disabled={replayIndex >= totalBars}
            className="gap-1.5 text-[var(--ink-secondary)]"
          >
            <FastForward size={14} weight="fill" aria-hidden="true" />
            <span>{dict.replaySkip}</span>
          </Button>
        </div>

        <div className="min-w-[160px] flex-1">
          <RangeSlider
            ariaLabel={dict.replayTitle}
            min={0}
            max={Math.max(1, totalBars)}
            step={1}
            value={Math.min(replayIndex, Math.max(1, totalBars))}
            onChange={(val) => {
              setIsPlaying(false)
              onReplayIndexChange(Math.max(0, Math.min(totalBars, Math.round(val))))
            }}
          />
        </div>
      </div>
    </div>
  )
}
