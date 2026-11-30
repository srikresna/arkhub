import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import { useApp } from "../../../lib/context"
import { CandlestickSeriesSvg, type CandleBar } from "./engine"
import type { ExecutionOhlc } from "./ExecutionLogCandleStage"

const HERO_XAU_RAW: readonly ExecutionOhlc[] = [
  { o: 2644.2, h: 2645.1, l: 2643.4, c: 2644.6 },
  { o: 2644.6, h: 2645.4, l: 2643.9, c: 2644.1 },
  { o: 2644.1, h: 2645.0, l: 2643.5, c: 2644.8 },
  { o: 2644.8, h: 2645.3, l: 2643.6, c: 2643.9 },
  { o: 2643.9, h: 2644.7, l: 2643.2, c: 2644.4 },
  { o: 2644.4, h: 2645.2, l: 2643.8, c: 2644.0 },
  { o: 2644.0, h: 2644.4, l: 2642.1, c: 2642.4 },
  { o: 2642.4, h: 2642.9, l: 2640.3, c: 2641.2 },
  { o: 2641.2, h: 2642.2, l: 2638.9, c: 2641.9, highlight: "phi" },
  { o: 2641.9, h: 2644.8, l: 2641.5, c: 2644.3 },
  { o: 2644.3, h: 2644.9, l: 2642.7, c: 2643.6, highlight: "phi" },
  { o: 2643.6, h: 2646.2, l: 2643.1, c: 2645.9 },
  { o: 2645.9, h: 2647.8, l: 2645.1, c: 2647.4 },
  { o: 2647.4, h: 2648.0, l: 2646.3, c: 2646.8 },
  { o: 2646.8, h: 2649.6, l: 2646.4, c: 2649.2 },
  { o: 2649.2, h: 2651.4, l: 2648.7, c: 2651.0 },
  { o: 2651.0, h: 2651.8, l: 2649.6, c: 2650.2 },
  { o: 2650.2, h: 2653.5, l: 2649.9, c: 2653.1 },
  { o: 2653.1, h: 2654.9, l: 2652.4, c: 2654.4 },
  { o: 2654.4, h: 2655.6, l: 2653.1, c: 2653.8 },
  { o: 2653.8, h: 2657.2, l: 2653.4, c: 2656.7 },
  { o: 2656.7, h: 2658.4, l: 2656.0, c: 2657.9, highlight: "profit" },
  { o: 2657.9, h: 2658.9, l: 2656.8, c: 2657.3 },
  { o: 2657.3, h: 2658.1, l: 2656.2, c: 2656.9 }
]

const HERO_MIN_PRICE = 2637.0
const HERO_MAX_PRICE = 2660.6

const HERO_NORM_BARS: readonly CandleBar[] = HERO_XAU_RAW.map((b) => {
  const norm = (v: number) => ((v - HERO_MIN_PRICE) / (HERO_MAX_PRICE - HERO_MIN_PRICE)) * 100
  return {
    o: norm(b.o),
    h: norm(b.h),
    l: norm(b.l),
    c: norm(b.c),
    highlight: b.highlight
  }
})

export type HeroJournalStage = "private" | "submitted" | "reviewed"

const HERO_ACT_PRIVATE_END = 4200
const HERO_ACT_QUEUE_END = 7200
const HERO_ACT_TOTAL = 11600
const HERO_CANDLE_PRINT_MS = 2400

function stageFromElapsed(ms: number): HeroJournalStage {
  if (ms < HERO_ACT_PRIVATE_END) return "private"
  if (ms < HERO_ACT_QUEUE_END) return "submitted"
  return "reviewed"
}

export function HeroObservationCandleStage({
  paused,
  seekRequest,
  onStageChange,
  labels,
  ariaLabel
}: {
  paused: boolean
  seekRequest: { stage: HeroJournalStage; nonce: number } | null
  onStageChange: (stage: HeroJournalStage) => void
  labels: {
    entry: string
    stop: string
    target: string
    draftTag: string
    queueTag: string
    gradedTag: string
    pinSweep: string
    pinEntry: string
  }
  ariaLabel: string
}) {
  const { theme } = useApp()
  const reduced = useReducedMotion()
  const isDark = theme === "dark"

  const [elapsedMs, setElapsedMs] = useState<number>(reduced ? 9400 : 0)
  const elapsedRef = useRef<number>(reduced ? 9400 : 0)
  const lastStageRef = useRef<HeroJournalStage>(reduced ? "reviewed" : "private")
  const onStageChangeRef = useRef(onStageChange)
  onStageChangeRef.current = onStageChange

  useEffect(() => {
    if (reduced) {
      elapsedRef.current = 9400
      setElapsedMs(9400)
      if (lastStageRef.current !== "reviewed") {
        lastStageRef.current = "reviewed"
        onStageChangeRef.current("reviewed")
      }
    }
  }, [reduced])

  useEffect(() => {
    if (!seekRequest) return
    let targetMs = 0
    if (seekRequest.stage === "private") {
      targetMs = paused || reduced ? 3200 : 0
    } else if (seekRequest.stage === "submitted") {
      targetMs = paused || reduced ? 5600 : HERO_ACT_PRIVATE_END
    } else {
      targetMs = paused || reduced ? 9600 : HERO_ACT_QUEUE_END
    }
    elapsedRef.current = targetMs
    setElapsedMs(targetMs)
    lastStageRef.current = seekRequest.stage
    onStageChangeRef.current(seekRequest.stage)
  }, [seekRequest, paused, reduced])

  useEffect(() => {
    if (reduced || paused) return
    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(64, now - lastTs)
      lastTs = now
      elapsedRef.current = (elapsedRef.current + dt) % HERO_ACT_TOTAL
      const cur = elapsedRef.current
      setElapsedMs(cur)

      const nextStage = stageFromElapsed(cur)
      if (nextStage !== lastStageRef.current) {
        lastStageRef.current = nextStage
        onStageChangeRef.current(nextStage)
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [reduced, paused])

  const activeStage = stageFromElapsed(elapsedMs)
  const candleProgress =
    activeStage === "private"
      ? Math.max(0.6, Math.min(HERO_NORM_BARS.length, (elapsedMs / HERO_CANDLE_PRINT_MS) * HERO_NORM_BARS.length))
      : HERO_NORM_BARS.length

  const yTop = 26
  const yHeight = 176
  const mapPriceY = (price: number) => {
    const norm = ((price - HERO_MIN_PRICE) / (HERO_MAX_PRICE - HERO_MIN_PRICE)) * 100
    return yTop + yHeight - (norm / 100) * yHeight
  }

  const startX = 28
  const stepX = 19.6
  const barX = (idx: number) => startX + idx * stepX
  const plotRightX = 492

  const targetY = mapPriceY(2657.6)
  const entryY = mapPriceY(2643.6)
  const stopY = mapPriceY(2638.5)

  const sweepX = barX(8)
  const entryX = barX(10)
  const targetX = barX(21)

  const showSweep = candleProgress >= 8.5
  const showPosition = candleProgress >= 10.4
  const showTargetHit = candleProgress >= 21.3
  const showDraftChip = activeStage === "private" && elapsedMs >= HERO_CANDLE_PRINT_MS - 120

  const isQueue = activeStage === "submitted"
  const queueNorm = isQueue
    ? Math.max(0, Math.min(1, (elapsedMs - HERO_ACT_PRIVATE_END) / (HERO_ACT_QUEUE_END - HERO_ACT_PRIVATE_END)))
    : 0
  const scanX = 16 + queueNorm * (plotRightX - 16)

  const isReviewed = activeStage === "reviewed"
  const reviewElapsed = isReviewed ? elapsedMs - HERO_ACT_QUEUE_END : 0
  const showPinSweep = isReviewed && reviewElapsed >= 180
  const showPinEntry = isReviewed && reviewElapsed >= 620
  const showGradedChip = isReviewed && reviewElapsed >= 950

  const pillText = isReviewed
    ? labels.gradedTag
    : isQueue
      ? labels.queueTag
      : labels.draftTag

  const showTopPill = showDraftChip || isQueue || showGradedChip
  const pillStroke = isReviewed
    ? "var(--semantic-profit)"
    : isQueue
      ? "var(--accent-phi)"
      : "var(--border-strong)"
  const pillBg = isReviewed
    ? "var(--semantic-profit-soft)"
    : isQueue
      ? "var(--accent-phi-soft)"
      : isDark
        ? "rgba(244, 243, 239, 0.06)"
        : "rgba(11, 11, 12, 0.05)"
  const pillColor = isReviewed
    ? "var(--semantic-profit)"
    : isQueue
      ? "var(--accent-phi)"
      : "var(--ink-secondary)"

  return (
    <svg
      viewBox="0 0 560 222"
      role="img"
      aria-label={ariaLabel}
      className="h-auto w-full select-none rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
    >
      <defs>
        <linearGradient id="hero-queue-scan" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--accent-phi)" stopOpacity="0" />
          <stop offset="82%" stopColor="var(--accent-phi)" stopOpacity={isDark ? "0.14" : "0.11"} />
          <stop offset="100%" stopColor="var(--accent-phi)" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {[2656, 2650, 2644, 2638].map((lvl) => {
        const gy = mapPriceY(lvl)
        return (
          <line
            key={lvl}
            x1={14}
            y1={gy}
            x2={plotRightX}
            y2={gy}
            stroke="var(--border-subtle)"
            strokeWidth={0.75}
            strokeDasharray="2 4"
            opacity={0.5}
          />
        )
      })}
      <line x1={plotRightX} y1={10} x2={plotRightX} y2={212} stroke="var(--border-subtle)" strokeWidth={0.9} />

      <g opacity={showPosition ? 1 : 0} style={{ transition: "opacity 300ms ease" }}>
        <rect
          x={entryX}
          y={targetY}
          width={plotRightX - entryX}
          height={Math.max(2, entryY - targetY)}
          fill={isDark ? "rgba(52, 211, 153, 0.085)" : "rgba(20, 108, 67, 0.075)"}
        />
        <rect
          x={entryX}
          y={entryY}
          width={plotRightX - entryX}
          height={Math.max(2, stopY - entryY)}
          fill={isDark ? "rgba(248, 113, 113, 0.095)" : "rgba(180, 35, 24, 0.075)"}
        />
      </g>

      {isQueue ? (
        <g>
          <rect
            x={Math.max(14, scanX - 64)}
            y={12}
            width={Math.min(64, scanX - 14)}
            height={198}
            fill="url(#hero-queue-scan)"
          />
          <line
            x1={scanX}
            y1={12}
            x2={scanX}
            y2={210}
            stroke="var(--accent-phi)"
            strokeWidth={1.1}
            opacity={0.65}
          />
        </g>
      ) : null}

      <g opacity={isReviewed ? 1 : 0.72} style={{ transition: "opacity 220ms ease" }}>
        <line
          x1={14}
          y1={targetY}
          x2={plotRightX}
          y2={targetY}
          stroke="var(--semantic-profit)"
          strokeWidth={isReviewed ? 1.15 : 0.85}
          strokeDasharray={isReviewed ? undefined : "3 4"}
        />
        <text x={20} y={targetY - 5} fill="var(--semantic-profit)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
          {labels.target} +2.40R
        </text>
        <rect
          x={plotRightX + 4}
          y={targetY - 7.5}
          width={54}
          height={15}
          rx={2}
          fill={isReviewed ? "var(--semantic-profit)" : "var(--semantic-profit-soft)"}
        />
        <text
          x={plotRightX + 31}
          y={targetY + 3}
          textAnchor="middle"
          fill={isReviewed ? "var(--bg-canvas)" : "var(--semantic-profit)"}
          fontSize={8.2}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          2657.6
        </text>
      </g>

      <g>
        <line
          x1={14}
          y1={entryY}
          x2={plotRightX}
          y2={entryY}
          stroke="var(--accent-phi)"
          strokeWidth={1.05}
        />
        <text x={plotRightX - 8} y={entryY - 5} textAnchor="end" fill="var(--accent-phi)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
          {labels.entry}
        </text>
        <rect
          x={plotRightX + 4}
          y={entryY - 7.5}
          width={54}
          height={15}
          rx={2}
          fill="var(--accent-phi-soft)"
        />
        <text
          x={plotRightX + 31}
          y={entryY + 3}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={8.2}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          2643.6
        </text>
      </g>

      <g opacity={0.8}>
        <line
          x1={14}
          y1={stopY}
          x2={plotRightX}
          y2={stopY}
          stroke="var(--semantic-loss)"
          strokeWidth={0.85}
          strokeDasharray="3 4"
        />
        <text x={20} y={stopY - 4} fill="var(--semantic-loss)" fontSize={8.2} fontWeight={600} fontFamily="Geist Mono, monospace">
          {labels.stop} -1.00R
        </text>
        <rect
          x={plotRightX + 4}
          y={stopY - 7.5}
          width={54}
          height={15}
          rx={2}
          fill="var(--semantic-loss-soft)"
        />
        <text
          x={plotRightX + 31}
          y={stopY + 3}
          textAnchor="middle"
          fill="var(--semantic-loss)"
          fontSize={8.2}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          2638.5
        </text>
      </g>

      <g opacity={showSweep ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <path
          d={`M ${sweepX - 12} ${mapPriceY(2638.9) + 1} Q ${sweepX} ${mapPriceY(2638.9) + 12} ${sweepX + 12} ${mapPriceY(2638.9) + 1}`}
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <text
          x={sweepX - 18}
          y={mapPriceY(2638.9) + 3}
          textAnchor="end"
          fill="var(--accent-phi)"
          fontSize={7.8}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          L · SWEEP
        </text>
      </g>

      <g opacity={showPosition ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <polygon
          points={`${entryX},${entryY - 3.8} ${entryX + 3.8},${entryY} ${entryX},${entryY + 3.8} ${entryX - 3.8},${entryY}`}
          fill="var(--accent-phi)"
        />
      </g>

      <g opacity={showTargetHit ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <polygon
          points={`${targetX},${targetY - 4} ${targetX + 4},${targetY} ${targetX},${targetY + 4} ${targetX - 4},${targetY}`}
          fill="var(--semantic-profit)"
        />
        <text
          x={targetX}
          y={targetY - 9}
          textAnchor="middle"
          fill="var(--semantic-profit)"
          fontSize={8.2}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          TP +2.40R
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={HERO_NORM_BARS}
        progress={candleProgress}
        startX={startX}
        stepX={stepX}
        bodyWidth={8.4}
        yTop={yTop}
        yHeight={yHeight}
        isDark={isDark}
      />

      <g opacity={showTopPill ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <rect
          x={182}
          y={8}
          width={148}
          height={17}
          rx={3}
          fill={pillBg}
          stroke={pillStroke}
          strokeWidth={0.8}
        />
        <text
          x={256}
          y={19.5}
          textAnchor="middle"
          fill={pillColor}
          fontSize={7.8}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          {pillText}
        </text>
      </g>

      <g opacity={showPinSweep ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <line
          x1={sweepX}
          y1={92}
          x2={sweepX}
          y2={mapPriceY(2642.2) - 4}
          stroke="var(--accent-phi)"
          strokeWidth={0.85}
          strokeDasharray="2 2.5"
          opacity={0.78}
        />
        <circle cx={sweepX} cy={mapPriceY(2642.2) - 4} r={2.2} fill="var(--accent-phi)" />
        <rect
          x={sweepX - 56}
          y={75}
          width={112}
          height={17}
          rx={3}
          fill="var(--bg-surface)"
          stroke="var(--accent-phi)"
          strokeWidth={0.85}
        />
        <text
          x={sweepX}
          y={86.5}
          textAnchor="middle"
          fill="var(--ink-primary)"
          fontSize={7.6}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          ✓ {labels.pinSweep}
        </text>
      </g>

      <g opacity={showPinEntry ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <path
          d={`M ${entryX + 64} 70 L ${entryX + 64} 84 L ${entryX} 118 L ${entryX} ${entryY - 7}`}
          fill="none"
          stroke="var(--semantic-profit)"
          strokeWidth={0.85}
          strokeDasharray="2 2.5"
          opacity={0.82}
        />
        <rect
          x={entryX + 12}
          y={53}
          width={104}
          height={17}
          rx={3}
          fill="var(--bg-surface)"
          stroke="var(--semantic-profit)"
          strokeWidth={0.85}
        />
        <text
          x={entryX + 64}
          y={64.5}
          textAnchor="middle"
          fill="var(--ink-primary)"
          fontSize={7.6}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          ✓ {labels.pinEntry}
        </text>
      </g>
    </svg>
  )
}
