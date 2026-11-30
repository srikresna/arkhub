import { useMemo } from "react"
import { useApp } from "../../../lib/context"
import {
  CandlestickSeriesSvg,
  STAR_SPECKS,
  mirrorBars,
  useCandleReplay,
  type CandleBar,
  type ReplayControlProps
} from "./engine"

const MMBM_NQ_BARS: readonly CandleBar[] = [
  { o: 79, h: 82, l: 77, c: 80 },
  { o: 80, h: 83, l: 79, c: 81 },
  { o: 81, h: 86, l: 80, c: 85 },
  { o: 85, h: 87, l: 83, c: 84 },
  { o: 84, h: 85, l: 81, c: 82 },
  { o: 82, h: 84, l: 77, c: 78 },
  { o: 78, h: 81, l: 76, c: 77 },
  { o: 77, h: 85, l: 77, c: 84 },
  { o: 84, h: 86, l: 80, c: 81 },
  { o: 81, h: 83, l: 77, c: 78 },
  { o: 78, h: 82, l: 77, c: 80 },
  { o: 80, h: 85, l: 79, c: 84 },
  { o: 84, h: 86, l: 80, c: 81 },
  { o: 81, h: 83, l: 78, c: 79 },

  { o: 79, h: 80, l: 70, c: 72 },
  { o: 72, h: 74, l: 64, c: 66 },
  { o: 66, h: 68, l: 58, c: 60 },
  { o: 60, h: 62, l: 50, c: 53 },
  { o: 53, h: 55, l: 44, c: 46 },
  { o: 46, h: 48, l: 38, c: 40 },
  { o: 40, h: 43, l: 31, c: 36 },
  { o: 36, h: 47, l: 35, c: 45 },
  { o: 45, h: 48, l: 42, c: 44 },
  { o: 44, h: 50, l: 43, c: 48 },
  { o: 48, h: 50, l: 44, c: 45 },
  { o: 45, h: 49, l: 44, c: 48 },
  { o: 48, h: 49, l: 36, c: 38 },
  { o: 38, h: 40, l: 24, c: 26 },

  { o: 26, h: 28, l: 7, c: 12, highlight: "phi" },
  { o: 12, h: 19, l: 11, c: 17 },
  { o: 17, h: 24, l: 15, c: 22 },
  { o: 22, h: 33, l: 21, c: 31 },
  { o: 31, h: 39, l: 29, c: 37 },
  { o: 37, h: 41, l: 34, c: 36 },
  { o: 36, h: 46, l: 35, c: 44 },
  { o: 44, h: 51, l: 43, c: 49 },
  { o: 49, h: 52, l: 44, c: 46 },
  { o: 46, h: 49, l: 43, c: 45 },
  { o: 45, h: 49, l: 43, c: 47 },
  { o: 47, h: 52, l: 45, c: 50 },
  { o: 50, h: 56, l: 49, c: 54 },
  { o: 54, h: 61, l: 53, c: 59 },

  { o: 59, h: 66, l: 58, c: 64 },
  { o: 64, h: 70, l: 62, c: 68 },
  { o: 68, h: 74, l: 66, c: 72 },
  { o: 72, h: 79, l: 70, c: 77 },
  { o: 77, h: 82, l: 75, c: 80 },
  { o: 80, h: 84, l: 77, c: 79 },
  { o: 79, h: 87, l: 78, c: 85 },
  { o: 85, h: 90, l: 83, c: 88 },
  { o: 88, h: 95, l: 87, c: 93 },
  { o: 93, h: 98, l: 89, c: 91 },
  { o: 91, h: 93, l: 83, c: 85 },
  { o: 85, h: 88, l: 82, c: 84 },
  { o: 84, h: 89, l: 83, c: 87 },
  { o: 87, h: 91, l: 85, c: 89 }
]

const MMBM_ES_BARS: readonly CandleBar[] = [
  { o: 76, h: 81, l: 74, c: 79 },
  { o: 79, h: 85, l: 77, c: 83 },
  { o: 83, h: 87, l: 81, c: 85 },
  { o: 85, h: 86, l: 78, c: 80 },
  { o: 80, h: 82, l: 72, c: 74 },
  { o: 74, h: 77, l: 70, c: 72 },
  { o: 72, h: 78, l: 71, c: 76 },
  { o: 76, h: 85, l: 75, c: 83 },
  { o: 83, h: 86, l: 78, c: 79 },
  { o: 79, h: 83, l: 74, c: 76 },
  { o: 76, h: 84, l: 75, c: 82 },
  { o: 82, h: 86, l: 79, c: 84 },
  { o: 84, h: 85, l: 76, c: 78 },
  { o: 78, h: 81, l: 74, c: 76 },

  { o: 76, h: 78, l: 64, c: 66 },
  { o: 66, h: 68, l: 55, c: 57 },
  { o: 57, h: 59, l: 43, c: 45 },
  { o: 45, h: 48, l: 33, c: 36 },
  { o: 36, h: 39, l: 25, c: 28 },
  { o: 28, h: 31, l: 17, c: 20 },
  { o: 20, h: 22, l: 7, c: 14 },
  { o: 14, h: 27, l: 13, c: 25 },
  { o: 25, h: 36, l: 24, c: 34 },
  { o: 34, h: 39, l: 30, c: 32 },
  { o: 32, h: 40, l: 31, c: 38 },
  { o: 38, h: 41, l: 33, c: 35 },
  { o: 35, h: 37, l: 24, c: 26 },
  { o: 26, h: 29, l: 20, c: 22 },

  { o: 22, h: 34, l: 17, c: 32, highlight: "phi" },
  { o: 32, h: 41, l: 30, c: 39 },
  { o: 39, h: 44, l: 35, c: 42 },
  { o: 42, h: 46, l: 39, c: 44 },
  { o: 44, h: 52, l: 42, c: 50 },
  { o: 50, h: 56, l: 48, c: 54 },
  { o: 54, h: 60, l: 52, c: 58 },
  { o: 58, h: 62, l: 53, c: 55 },
  { o: 55, h: 59, l: 51, c: 57 },
  { o: 57, h: 63, l: 55, c: 61 },
  { o: 61, h: 65, l: 56, c: 58 },
  { o: 58, h: 63, l: 56, c: 61 },
  { o: 61, h: 68, l: 60, c: 66 },
  { o: 66, h: 72, l: 64, c: 70 },

  { o: 70, h: 75, l: 68, c: 73 },
  { o: 73, h: 79, l: 71, c: 77 },
  { o: 77, h: 83, l: 75, c: 81 },
  { o: 81, h: 86, l: 78, c: 83 },
  { o: 83, h: 87, l: 80, c: 82 },
  { o: 82, h: 89, l: 81, c: 87 },
  { o: 87, h: 92, l: 85, c: 90 },
  { o: 90, h: 94, l: 87, c: 91 },
  { o: 91, h: 96, l: 88, c: 93 },
  { o: 93, h: 95, l: 85, c: 87 },
  { o: 87, h: 90, l: 84, c: 86 },
  { o: 86, h: 91, l: 85, c: 88 },
  { o: 88, h: 92, l: 86, c: 89 },
  { o: 89, h: 93, l: 87, c: 91 }
]

const MMXM_THRESHOLDS = [0, 26, 35, 48] as const

export function MmxmDualCandleStage({
  buyModel,
  paused,
  seekRequest,
  onPhaseChange
}: {
  buyModel: boolean
} & ReplayControlProps) {
  const { theme } = useApp()
  const isDark = theme === "dark"

  const nqBars = useMemo(
    () => (buyModel ? MMBM_NQ_BARS : mirrorBars(MMBM_NQ_BARS)),
    [buyModel]
  )
  const esBars = useMemo(
    () => (buyModel ? MMBM_ES_BARS : mirrorBars(MMBM_ES_BARS)),
    [buyModel]
  )

  const progress = useCandleReplay({
    total: nqBars.length,
    msPerCandle: 88,
    holdMs: 2400,
    phaseThresholds: MMXM_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange
  })

  const startX = 54
  const stepX = 9.5
  const nqTop = 44
  const nqHeight = 148
  const esTop = 240
  const esHeight = 148

  const mapNqY = (p: number) => nqTop + nqHeight - (p / 100) * nqHeight
  const mapEsY = (p: number) => esTop + esHeight - (p / 100) * esHeight
  const barX = (idx: number) => startX + idx * stepX

  const qDividers = [
    { label: "Q1", x: 46 },
    { label: "Q2", x: 182 },
    { label: "Q3", x: 315 },
    { label: "Q4", x: 448 }
  ]

  const targetPrice = buyModel ? 86 : 14
  const nqTargetY = mapNqY(targetPrice)
  const esTargetY = mapEsY(targetPrice)

  const ocTopPrice = buyModel ? 86.5 : 24.5
  const ocBottomPrice = buyModel ? 75.5 : 13.5
  const ocRectY = mapNqY(ocTopPrice)
  const ocRectH = Math.abs(mapNqY(ocBottomPrice) - mapNqY(ocTopPrice))

  const smrIdx = 28
  const swingIdx = 20
  const nqSwingP = buyModel ? nqBars[swingIdx].l : nqBars[swingIdx].h
  const nqSmrP = buyModel ? nqBars[smrIdx].l : nqBars[smrIdx].h
  const esSwingP = buyModel ? esBars[swingIdx].l : esBars[swingIdx].h
  const esSmrP = buyModel ? esBars[smrIdx].l : esBars[smrIdx].h

  const nqSmrY = mapNqY(nqSmrP)
  const esSmrY = mapEsY(esSmrP)
  const smrX = barX(smrIdx)
  const swingX = barX(swingIdx)

  const showOc = progress >= 10
  const showPhase1Sell = progress >= 25
  const showSsmt = progress >= 28.4
  const showPhase1Buy = progress >= 39
  const showTarget = progress >= 50

  const phase1SellY = buyModel ? mapNqY(52.5) : mapNqY(47.5)
  const phase1BuyY = buyModel ? mapNqY(40.5) : mapNqY(59.5)

  const ssmtArcD = buyModel
    ? `M ${smrX - 18} ${nqSmrY - 2} Q ${smrX} ${nqSmrY + 18} ${smrX + 18} ${nqSmrY - 2}`
    : `M ${smrX - 18} ${nqSmrY + 2} Q ${smrX} ${nqSmrY - 18} ${smrX + 18} ${nqSmrY + 2}`

  const targetDiamondX = 612

  return (
    <svg
      viewBox="0 0 680 412"
      className="h-auto w-full select-none"
      aria-label={`MMXM ${buyModel ? "MMBM" : "MMSM"} NQ ES chart`}
    >
      {STAR_SPECKS.map((star, idx) => (
        <circle
          key={idx}
          cx={star.x}
          cy={star.y}
          r={star.r}
          fill="var(--ink-primary)"
          opacity={isDark ? star.o : star.o * 0.28}
        />
      ))}

      {qDividers.map((q) => (
        <g key={q.label}>
          <line
            x1={q.x}
            y1={30}
            x2={q.x}
            y2={398}
            stroke="var(--border-strong)"
            strokeWidth={0.75}
            strokeDasharray="2 5"
            opacity={isDark ? 0.28 : 0.36}
          />
          <text
            x={q.x + 5}
            y={22}
            fill="var(--ink-muted)"
            fontSize={9.5}
            fontFamily="Geist Mono, monospace"
            opacity={0.78}
          >
            {q.label}
          </text>
        </g>
      ))}

      <line
        x1={46}
        y1={nqTargetY}
        x2={targetDiamondX - 6}
        y2={nqTargetY}
        stroke="var(--border-strong)"
        strokeWidth={0.85}
        strokeDasharray="3 4"
        opacity={showTarget ? 0.8 : 0.42}
      />
      <line
        x1={46}
        y1={esTargetY}
        x2={targetDiamondX - 6}
        y2={esTargetY}
        stroke="var(--border-strong)"
        strokeWidth={0.85}
        strokeDasharray="3 4"
        opacity={0.38}
      />

      <text
        x={46}
        y={192}
        fill="var(--ink-muted)"
        fontSize={9.5}
        fontWeight={500}
        fontFamily="Geist Mono, monospace"
        opacity={0.78}
      >
        NQ
      </text>
      <text
        x={46}
        y={394}
        fill="var(--ink-muted)"
        fontSize={9.5}
        fontWeight={500}
        fontFamily="Geist Mono, monospace"
        opacity={0.78}
      >
        ES
      </text>

      <g opacity={showOc ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <rect
          x={barX(0) - 6}
          y={ocRectY}
          width={barX(13) - barX(0) + 12}
          height={ocRectH}
          rx={1.5}
          fill={isDark ? "rgba(244, 243, 239, 0.045)" : "rgba(11, 11, 12, 0.045)"}
          stroke="var(--border-strong)"
          strokeWidth={0.85}
          strokeDasharray="2.5 2.5"
        />
        <text
          x={(barX(0) + barX(13)) / 2}
          y={buyModel ? ocRectY + ocRectH + 12 : ocRectY - 5}
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          OC
        </text>
      </g>

      <g opacity={showPhase1Sell ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <line
          x1={barX(21) - 4}
          y1={phase1SellY}
          x2={barX(25) + 4}
          y2={phase1SellY}
          stroke="var(--border-strong)"
          strokeWidth={0.9}
        />
        <text
          x={barX(23)}
          y={buyModel ? phase1SellY - 5 : phase1SellY + 11}
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize={8.5}
          fontWeight={500}
          fontFamily="Geist Mono, monospace"
        >
          PHASE 1
        </text>
      </g>

      <g opacity={showPhase1Buy ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <line
          x1={barX(35) - 4}
          y1={phase1BuyY}
          x2={barX(39) + 4}
          y2={phase1BuyY}
          stroke="var(--border-strong)"
          strokeWidth={0.9}
        />
        <text
          x={barX(37)}
          y={buyModel ? phase1BuyY + 11 : phase1BuyY - 5}
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize={8.5}
          fontWeight={500}
          fontFamily="Geist Mono, monospace"
        >
          PHASE 1
        </text>
      </g>

      <g opacity={showSsmt ? 1 : 0} style={{ transition: "opacity 320ms ease" }}>
        <line
          x1={swingX}
          y1={mapNqY(nqSwingP) + (buyModel ? 2 : -2)}
          x2={smrX}
          y2={nqSmrY + (buyModel ? 2 : -2)}
          stroke="var(--ink-secondary)"
          strokeWidth={0.9}
          strokeDasharray="2.5 2.5"
          opacity={0.72}
        />
        <line
          x1={swingX}
          y1={mapEsY(esSwingP) + (buyModel ? 2 : -2)}
          x2={smrX}
          y2={esSmrY + (buyModel ? 2 : -2)}
          stroke="var(--ink-secondary)"
          strokeWidth={0.9}
          strokeDasharray="2.5 2.5"
          opacity={0.72}
        />
        <line
          x1={smrX}
          y1={buyModel ? nqSmrY + 10 : mapNqY(nqBars[smrIdx].l) + 3}
          x2={smrX}
          y2={esSmrY + (buyModel ? -2 : -2)}
          stroke="var(--border-strong)"
          strokeWidth={0.8}
          opacity={0.65}
        />
        <path
          d={ssmtArcD}
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <text
          x={smrX}
          y={buyModel ? nqSmrY + 23 : nqSmrY - 14}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={9}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          SMR
        </text>
        <text
          x={smrX - 24}
          y={buyModel ? nqSmrY + 4 : nqSmrY - 4}
          textAnchor="end"
          fill="var(--ink-secondary)"
          fontSize={8.5}
          fontWeight={500}
          fontFamily="Geist Mono, monospace"
        >
          SSMT
        </text>
        <text
          x={smrX - 10}
          y={buyModel ? esSmrY + 12 : esSmrY - 6}
          textAnchor="end"
          fill="var(--ink-secondary)"
          fontSize={8.5}
          fontWeight={500}
          fontFamily="Geist Mono, monospace"
        >
          SSMT
        </text>
      </g>

      <g opacity={showTarget ? 1 : 0} style={{ transition: "opacity 320ms ease" }}>
        <polygon
          points={`${targetDiamondX},${nqTargetY - 4.5} ${targetDiamondX + 4.5},${nqTargetY} ${targetDiamondX},${nqTargetY + 4.5} ${targetDiamondX - 4.5},${nqTargetY}`}
          fill="var(--accent-phi)"
        />
        <text
          x={targetDiamondX - 2}
          y={buyModel ? nqTargetY - 9 : nqTargetY + 16}
          textAnchor="middle"
          fill="var(--ink-primary)"
          fontSize={9}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          TARGET
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={nqBars}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={4.6}
        yTop={nqTop}
        yHeight={nqHeight}
        isDark={isDark}
      />

      <CandlestickSeriesSvg
        bars={esBars}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={4.6}
        yTop={esTop}
        yHeight={esHeight}
        isDark={isDark}
      />
    </svg>
  )
}
