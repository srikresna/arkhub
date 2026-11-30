import { useRef } from "react"
import { useApp } from "../../../lib/context"
import { CandlestickSeriesSvg, useCandleReplay, type CandleBar } from "./engine"

export type ExecutionPinId = "I" | "II" | "III"

export interface ExecutionOhlc {
  o: number
  h: number
  l: number
  c: number
  highlight?: "phi" | "profit" | "loss"
}

const EXECUTION_EURUSD_RAW: readonly ExecutionOhlc[] = [
  { o: 1.0842, h: 1.0847, l: 1.0838, c: 1.0845 },
  { o: 1.0845, h: 1.0849, l: 1.0840, c: 1.0841 },
  { o: 1.0841, h: 1.0846, l: 1.0837, c: 1.0844 },
  { o: 1.0844, h: 1.0848, l: 1.0839, c: 1.0840 },
  { o: 1.0840, h: 1.0844, l: 1.0833, c: 1.0835 },
  { o: 1.0835, h: 1.0838, l: 1.0825, c: 1.0828 },
  { o: 1.0828, h: 1.0831, l: 1.0816, c: 1.0821 },
  { o: 1.0821, h: 1.0826, l: 1.0808, c: 1.0824, highlight: "phi" },
  { o: 1.0824, h: 1.0844, l: 1.0822, c: 1.0842 },
  { o: 1.0842, h: 1.0846, l: 1.0831, c: 1.0836, highlight: "phi" },
  { o: 1.0836, h: 1.0854, l: 1.0834, c: 1.0851 },
  { o: 1.0851, h: 1.0863, l: 1.0848, c: 1.0860 },
  { o: 1.0860, h: 1.0866, l: 1.0853, c: 1.0856 },
  { o: 1.0856, h: 1.0874, l: 1.0855, c: 1.0871 },
  { o: 1.0871, h: 1.0882, l: 1.0868, c: 1.0879 },
  { o: 1.0879, h: 1.0885, l: 1.0872, c: 1.0875 },
  { o: 1.0875, h: 1.0894, l: 1.0873, c: 1.0891 },
  { o: 1.0891, h: 1.0906, l: 1.0888, c: 1.0903 },
  { o: 1.0903, h: 1.0912, l: 1.0897, c: 1.0909 },
  { o: 1.0909, h: 1.0915, l: 1.0901, c: 1.0904 },
  { o: 1.0904, h: 1.0919, l: 1.0902, c: 1.0916, highlight: "profit" },
  { o: 1.0916, h: 1.0921, l: 1.0908, c: 1.0912 },
  { o: 1.0912, h: 1.0916, l: 1.0904, c: 1.0908 }
]

const EXEC_MIN_PRICE = 1.0798
const EXEC_MAX_PRICE = 1.0930

const EXECUTION_NORM_BARS: readonly CandleBar[] = EXECUTION_EURUSD_RAW.map((b) => {
  const norm = (v: number) => ((v - EXEC_MIN_PRICE) / (EXEC_MAX_PRICE - EXEC_MIN_PRICE)) * 100
  return {
    o: norm(b.o),
    h: norm(b.h),
    l: norm(b.l),
    c: norm(b.c),
    highlight: b.highlight
  }
})

const EXECUTION_THRESHOLDS = [0, 7, 9, 20] as const

export function ExecutionLogCandleStage({
  activePin,
  paused,
  seekRequest,
  labels,
  ariaLabel
}: {
  activePin: ExecutionPinId
  paused: boolean
  seekRequest: { step: number; nonce: number } | null
  labels: { entry: string; stop: string; target: string }
  ariaLabel: string
}) {
  const { theme } = useApp()
  const isDark = theme === "dark"

  const noopPhase = useRef(() => {})
  const progress = useCandleReplay({
    total: EXECUTION_NORM_BARS.length,
    msPerCandle: 135,
    holdMs: 2400,
    phaseThresholds: EXECUTION_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange: noopPhase.current
  })

  const yTop = 26
  const yHeight = 204
  const mapPriceY = (price: number) => {
    const norm = ((price - EXEC_MIN_PRICE) / (EXEC_MAX_PRICE - EXEC_MIN_PRICE)) * 100
    return yTop + yHeight - (norm / 100) * yHeight
  }

  const startX = 36
  const stepX = 21.6
  const barX = (idx: number) => startX + idx * stepX
  const plotRightX = 528

  const entryY = mapPriceY(1.0836)
  const stopY = mapPriceY(1.0806)
  const targetY = mapPriceY(1.0916)

  const entryX = barX(9)
  const sweepX = barX(7)
  const targetX = barX(20)

  const showSweep = progress >= 7.5
  const showPosition = progress >= 9.4
  const showTargetHit = progress >= 20.4

  const isEntryFocus = activePin === "I"
  const isStopFocus = activePin === "II"
  const isTargetFocus = activePin === "III"

  return (
    <svg
      viewBox="0 0 604 256"
      role="img"
      aria-label={ariaLabel}
      className="h-auto w-full select-none rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
    >
      {[1.092, 1.088, 1.084, 1.080].map((lvl) => {
        const gy = mapPriceY(lvl)
        return (
          <line
            key={lvl}
            x1={16}
            y1={gy}
            x2={plotRightX}
            y2={gy}
            stroke="var(--border-subtle)"
            strokeWidth={0.75}
            strokeDasharray="2 4"
            opacity={0.55}
          />
        )
      })}
      <line x1={plotRightX} y1={12} x2={plotRightX} y2={244} stroke="var(--border-subtle)" strokeWidth={0.9} />

      <g opacity={showPosition ? 1 : 0} style={{ transition: "opacity 320ms ease" }}>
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

      <g opacity={isTargetFocus ? 1 : 0.58} style={{ transition: "opacity 220ms ease" }}>
        <line
          x1={16}
          y1={targetY}
          x2={plotRightX}
          y2={targetY}
          stroke="var(--semantic-profit)"
          strokeWidth={isTargetFocus ? 1.25 : 0.85}
          strokeDasharray={isTargetFocus ? undefined : "3 4"}
        />
        <text x={22} y={targetY - 5} fill="var(--semantic-profit)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
          III · {labels.target} (+2.67R)
        </text>
        <rect
          x={plotRightX + 4}
          y={targetY - 8}
          width={58}
          height={16}
          rx={2}
          fill={isTargetFocus ? "var(--semantic-profit)" : "var(--semantic-profit-soft)"}
        />
        <text
          x={plotRightX + 33}
          y={targetY + 3}
          textAnchor="middle"
          fill={isTargetFocus ? "var(--bg-canvas)" : "var(--semantic-profit)"}
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          1.0916
        </text>
      </g>

      <g opacity={isEntryFocus ? 1 : 0.6} style={{ transition: "opacity 220ms ease" }}>
        <line
          x1={16}
          y1={entryY}
          x2={plotRightX}
          y2={entryY}
          stroke="var(--accent-phi)"
          strokeWidth={isEntryFocus ? 1.25 : 0.85}
          strokeDasharray={isEntryFocus ? undefined : "3 4"}
        />
        <text x={plotRightX - 8} y={entryY - 6} textAnchor="end" fill="var(--accent-phi)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
          I · {labels.entry}
        </text>
        <rect
          x={plotRightX + 4}
          y={entryY - 8}
          width={58}
          height={16}
          rx={2}
          fill={isEntryFocus ? "var(--accent-phi)" : "var(--accent-phi-soft)"}
        />
        <text
          x={plotRightX + 33}
          y={entryY + 3}
          textAnchor="middle"
          fill={isEntryFocus ? "var(--bg-canvas)" : "var(--accent-phi)"}
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          1.0836
        </text>
      </g>

      <g opacity={isStopFocus ? 1 : 0.58} style={{ transition: "opacity 220ms ease" }}>
        <line
          x1={16}
          y1={stopY}
          x2={plotRightX}
          y2={stopY}
          stroke="var(--semantic-loss)"
          strokeWidth={isStopFocus ? 1.25 : 0.85}
          strokeDasharray={isStopFocus ? undefined : "3 4"}
        />
        <text x={22} y={stopY - 5} fill="var(--semantic-loss)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
          II · {labels.stop} (-1.00R)
        </text>
        <rect
          x={plotRightX + 4}
          y={stopY - 8}
          width={58}
          height={16}
          rx={2}
          fill={isStopFocus ? "var(--semantic-loss)" : "var(--semantic-loss-soft)"}
        />
        <text
          x={plotRightX + 33}
          y={stopY + 3}
          textAnchor="middle"
          fill={isStopFocus ? "var(--bg-canvas)" : "var(--semantic-loss)"}
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          1.0806
        </text>
      </g>

      <g opacity={showSweep ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <path
          d={`M ${sweepX - 13} ${mapPriceY(1.0808) + 2} Q ${sweepX} ${mapPriceY(1.0808) + 14} ${sweepX + 13} ${mapPriceY(1.0808) + 2}`}
          fill="none"
          stroke={isStopFocus ? "var(--semantic-loss)" : "var(--accent-phi)"}
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </g>

      <g opacity={showPosition ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <polygon
          points={`${entryX},${entryY - 4} ${entryX + 4},${entryY} ${entryX},${entryY + 4} ${entryX - 4},${entryY}`}
          fill="var(--accent-phi)"
        />
      </g>

      <g opacity={showTargetHit ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <polygon
          points={`${targetX},${targetY - 4.5} ${targetX + 4.5},${targetY} ${targetX},${targetY + 4.5} ${targetX - 4.5},${targetY}`}
          fill="var(--semantic-profit)"
        />
        <text
          x={targetX}
          y={targetY - 10}
          textAnchor="middle"
          fill="var(--semantic-profit)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          TP +2.67R
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={EXECUTION_NORM_BARS}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={9.2}
        yTop={yTop}
        yHeight={yHeight}
        isDark={isDark}
      />
    </svg>
  )
}
