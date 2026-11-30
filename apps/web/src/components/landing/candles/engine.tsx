import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"

export interface CandleBar {
  o: number
  h: number
  l: number
  c: number
  highlight?: "phi" | "profit" | "loss"
}

export interface ReplayControlProps {
  paused: boolean
  seekRequest: { step: number; nonce: number } | null
  onPhaseChange: (phaseIndex: number) => void
}

export function mirrorBars(bars: readonly CandleBar[]): CandleBar[] {
  return bars.map((bar) => ({
    o: 100 - bar.o,
    h: 100 - bar.l,
    l: 100 - bar.h,
    c: 100 - bar.c,
    highlight: bar.highlight
  }))
}

export function useCandleReplay({
  total,
  msPerCandle,
  holdMs,
  phaseThresholds,
  paused,
  seekRequest,
  onPhaseChange
}: {
  total: number
  msPerCandle: number
  holdMs: number
  phaseThresholds: readonly number[]
  paused: boolean
  seekRequest: { step: number; nonce: number } | null
  onPhaseChange: (phaseIndex: number) => void
}) {
  const reduced = useReducedMotion()
  const [progress, setProgress] = useState<number>(reduced ? total : 1)
  const progressRef = useRef<number>(reduced ? total : 1)
  const holdAccRef = useRef<number>(0)
  const lastPhaseRef = useRef<number>(-1)
  const onPhaseChangeRef = useRef(onPhaseChange)
  onPhaseChangeRef.current = onPhaseChange

  const resolvePhase = (val: number) => {
    let idx = 0
    for (let i = 0; i < phaseThresholds.length; i += 1) {
      if (val >= phaseThresholds[i]) idx = i
    }
    return idx
  }

  useEffect(() => {
    if (reduced) {
      progressRef.current = total
      setProgress(total)
      return
    }
    progressRef.current = 1
    holdAccRef.current = 0
    setProgress(1)
    lastPhaseRef.current = 0
    onPhaseChangeRef.current(0)
  }, [total, reduced])

  useEffect(() => {
    if (!seekRequest) return
    const idx = Math.max(0, Math.min(seekRequest.step, phaseThresholds.length - 1))
    const targetStart = phaseThresholds[idx]
    const targetEnd = idx < phaseThresholds.length - 1 ? phaseThresholds[idx + 1] - 0.15 : total
    const nextVal = paused || reduced ? Math.max(1, targetEnd) : Math.max(1, targetStart + 0.5)
    progressRef.current = nextVal
    holdAccRef.current = 0
    setProgress(nextVal)
    lastPhaseRef.current = idx
    onPhaseChangeRef.current(idx)
  }, [seekRequest, paused, reduced, phaseThresholds, total])

  useEffect(() => {
    if (reduced || paused) return
    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(64, now - lastTs)
      lastTs = now

      if (progressRef.current >= total) {
        holdAccRef.current += dt
        if (holdAccRef.current >= holdMs) {
          holdAccRef.current = 0
          progressRef.current = 0.6
        }
      } else {
        progressRef.current = Math.min(total, progressRef.current + dt / msPerCandle)
      }

      const nextVal = progressRef.current
      setProgress(nextVal)

      const nextPhase = resolvePhase(nextVal)
      if (nextPhase !== lastPhaseRef.current) {
        lastPhaseRef.current = nextPhase
        onPhaseChangeRef.current(nextPhase)
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [reduced, paused, total, msPerCandle, holdMs, phaseThresholds])

  return progress
}

export interface CandleThemeColors {
  bullFill: string
  bullStroke: string
  bearFill: string
  bearStroke: string
  wickBull: string
  wickBear: string
  phiFillBull: string
  phiFillBear: string
  phiStroke: string
  profitFill: string
  profitStroke: string
  lossFill: string
  lossStroke: string
}

export function getCandleColors(isDark: boolean): CandleThemeColors {
  if (isDark) {
    return {
      bullFill: "#f4f3ef",
      bullStroke: "#f4f3ef",
      bearFill: "#0c0c0f",
      bearStroke: "#9696a2",
      wickBull: "#e2e0d8",
      wickBear: "#888894",
      phiFillBull: "#d4b26a",
      phiFillBear: "#18140d",
      phiStroke: "#d4b26a",
      profitFill: "#34d399",
      profitStroke: "#34d399",
      lossFill: "#f87171",
      lossStroke: "#f87171"
    }
  }
  return {
    bullFill: "#ffffff",
    bullStroke: "#111114",
    bearFill: "#141418",
    bearStroke: "#141418",
    wickBull: "#141418",
    wickBear: "#141418",
    phiFillBull: "#f6efe0",
    phiFillBear: "#785616",
    phiStroke: "#8a6217",
    profitFill: "#e6f4ec",
    profitStroke: "#146c43",
    lossFill: "#b42318",
    lossStroke: "#b42318"
  }
}

export function CandlestickSeriesSvg({
  bars,
  progress,
  startX,
  stepX,
  bodyWidth,
  yTop,
  yHeight,
  isDark
}: {
  bars: readonly CandleBar[]
  progress: number
  startX: number
  stepX: number
  bodyWidth: number
  yTop: number
  yHeight: number
  isDark: boolean
}) {
  const colors = getCandleColors(isDark)
  const mapY = (price: number) => yTop + yHeight - (price / 100) * yHeight
  const count = Math.min(bars.length, Math.ceil(progress))

  return (
    <g>
      {bars.slice(0, count).map((bar, idx) => {
        const rawLocal = Math.max(0, Math.min(1, progress - idx))
        const eased = 1 - Math.pow(1 - rawLocal, 3)

        const curClose = bar.o + (bar.c - bar.o) * eased
        const curHigh = bar.o + (bar.h - bar.o) * Math.min(1, eased * 1.15)
        const curLow = bar.o + (bar.l - bar.o) * Math.min(1, eased * 1.15)

        const bullish = bar.c >= bar.o
        const cx = startX + idx * stepX
        const yOpen = mapY(bar.o)
        const yClose = mapY(curClose)
        const yHigh = mapY(curHigh)
        const yLow = mapY(curLow)

        const rectY = Math.min(yOpen, yClose)
        const rectH = Math.max(1.6, Math.abs(yClose - yOpen))

        let fill = bullish ? colors.bullFill : colors.bearFill
        let stroke = bullish ? colors.bullStroke : colors.bearStroke
        let wick = bullish ? colors.wickBull : colors.wickBear

        if (bar.highlight === "phi") {
          fill = bullish ? colors.phiFillBull : colors.phiFillBear
          stroke = colors.phiStroke
          wick = colors.phiStroke
        } else if (bar.highlight === "profit") {
          fill = colors.profitFill
          stroke = colors.profitStroke
          wick = colors.profitStroke
        } else if (bar.highlight === "loss") {
          fill = colors.lossFill
          stroke = colors.lossStroke
          wick = colors.lossStroke
        }

        const isTip = idx === count - 1 && rawLocal < 0.99

        return (
          <g key={idx} opacity={Math.min(1, 0.35 + eased * 0.65)}>
            <line
              x1={cx}
              y1={yHigh}
              x2={cx}
              y2={yLow}
              stroke={wick}
              strokeWidth={bar.highlight === "phi" ? 1.2 : 0.95}
              strokeLinecap="round"
            />
            <rect
              x={cx - bodyWidth / 2}
              y={rectY}
              width={bodyWidth}
              height={rectH}
              rx={0.5}
              fill={fill}
              stroke={stroke}
              strokeWidth={bar.highlight === "phi" ? 1.15 : 0.9}
            />
            {isTip ? (
              <circle
                cx={cx}
                cy={yClose}
                r={2.2}
                fill={bar.highlight === "phi" ? colors.phiStroke : "var(--accent-phi)"}
                opacity={0.75}
              />
            ) : null}
          </g>
        )
      })}
    </g>
  )
}

export const STAR_SPECKS: readonly { x: number; y: number; r: number; o: number }[] = [
  { x: 28, y: 46, r: 0.9, o: 0.32 },
  { x: 96, y: 24, r: 0.7, o: 0.22 },
  { x: 162, y: 82, r: 0.8, o: 0.26 },
  { x: 234, y: 38, r: 0.65, o: 0.2 },
  { x: 382, y: 68, r: 1.4, o: 0.48 },
  { x: 486, y: 34, r: 0.75, o: 0.24 },
  { x: 564, y: 112, r: 0.8, o: 0.26 },
  { x: 632, y: 164, r: 1.5, o: 0.52 },
  { x: 214, y: 224, r: 1.25, o: 0.42 },
  { x: 424, y: 216, r: 0.75, o: 0.24 },
  { x: 598, y: 248, r: 0.8, o: 0.25 },
  { x: 118, y: 356, r: 0.9, o: 0.28 },
  { x: 294, y: 342, r: 1.15, o: 0.36 },
  { x: 516, y: 374, r: 0.75, o: 0.22 },
  { x: 646, y: 332, r: 0.85, o: 0.3 },
  { x: 58, y: 294, r: 0.7, o: 0.2 },
  { x: 356, y: 142, r: 0.65, o: 0.18 },
  { x: 454, y: 292, r: 0.7, o: 0.22 }
]
