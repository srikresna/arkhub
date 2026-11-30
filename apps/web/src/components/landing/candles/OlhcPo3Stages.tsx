import { useMemo } from "react"
import { useApp } from "../../../lib/context"
import {
  CandlestickSeriesSvg,
  getCandleColors,
  mirrorBars,
  useCandleReplay,
  type CandleBar,
  type ReplayControlProps
} from "./engine"

const OLHC_BULL_BARS: readonly CandleBar[] = [
  { o: 38, h: 42, l: 35, c: 39 },
  { o: 39, h: 43, l: 36, c: 37 },
  { o: 37, h: 40, l: 33, c: 35 },
  { o: 35, h: 38, l: 31, c: 34 },
  { o: 34, h: 36, l: 27, c: 29 },
  { o: 29, h: 31, l: 21, c: 23 },
  { o: 23, h: 25, l: 13, c: 16 },
  { o: 16, h: 21, l: 8, c: 19, highlight: "phi" },
  { o: 19, h: 29, l: 18, c: 27 },
  { o: 27, h: 35, l: 25, c: 33 },
  { o: 33, h: 42, l: 31, c: 40 },
  { o: 40, h: 44, l: 36, c: 38 },
  { o: 38, h: 48, l: 37, c: 46 },
  { o: 46, h: 55, l: 44, c: 53 },
  { o: 53, h: 61, l: 51, c: 59 },
  { o: 59, h: 63, l: 55, c: 57 },
  { o: 57, h: 68, l: 56, c: 66 },
  { o: 66, h: 75, l: 64, c: 73 },
  { o: 73, h: 82, l: 71, c: 80 },
  { o: 80, h: 88, l: 78, c: 86 },
  { o: 86, h: 93, l: 84, c: 91, highlight: "profit" },
  { o: 91, h: 92, l: 82, c: 85 },
  { o: 85, h: 87, l: 78, c: 80 },
  { o: 80, h: 84, l: 76, c: 82 }
]

const OLHC_THRESHOLDS = [0, 7, 15, 21] as const

export function OlhcCandleStage({
  bullish,
  labels,
  paused,
  seekRequest,
  onPhaseChange
}: {
  bullish: boolean
  labels: { open: string; opportunity: string; expansion: string; close: string; htf: string; ltf: string }
} & ReplayControlProps) {
  const { theme } = useApp()
  const isDark = theme === "dark"
  const colors = getCandleColors(isDark)

  const bars = useMemo(
    () => (bullish ? OLHC_BULL_BARS : mirrorBars(OLHC_BULL_BARS)),
    [bullish]
  )

  const progress = useCandleReplay({
    total: bars.length,
    msPerCandle: 145,
    holdMs: 2200,
    phaseThresholds: OLHC_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange
  })

  const yTop = 38
  const yHeight = 176
  const mapY = (p: number) => yTop + yHeight - (p / 100) * yHeight

  const count = Math.max(1, Math.min(bars.length, Math.ceil(progress)))
  const tipIdx = count - 1
  const tipRaw = Math.max(0, Math.min(1, progress - tipIdx))
  const tipEased = 1 - Math.pow(1 - tipRaw, 3)

  const openPrice = bars[0].o
  let htfHigh = openPrice
  let htfLow = openPrice
  for (let i = 0; i < count; i += 1) {
    const b = bars[i]
    if (i === tipIdx) {
      const h = b.o + (b.h - b.o) * Math.min(1, tipEased * 1.15)
      const l = b.o + (b.l - b.o) * Math.min(1, tipEased * 1.15)
      htfHigh = Math.max(htfHigh, h)
      htfLow = Math.min(htfLow, l)
    } else {
      htfHigh = Math.max(htfHigh, b.h)
      htfLow = Math.min(htfLow, b.l)
    }
  }
  const tipBar = bars[tipIdx]
  const htfClose = tipBar.o + (tipBar.c - tipBar.o) * tipEased
  const htfBull = htfClose >= openPrice

  const openY = mapY(openPrice)
  const htfBodyTop = Math.min(mapY(openPrice), mapY(htfClose))
  const htfBodyH = Math.max(2.5, Math.abs(mapY(htfClose) - mapY(openPrice)))

  const startX = 186
  const stepX = 14.5
  const barX = (idx: number) => startX + idx * stepX

  const showSweep = progress >= 7.6
  const showExp = progress >= 20.5
  const showClose = progress >= 23.2

  const sweepP = bullish ? bars[7].l : bars[7].h
  const expP = bullish ? bars[20].h : bars[20].l
  const closeP = bars[23].c

  return (
    <svg viewBox="0 0 560 250" className="h-auto w-full select-none" aria-hidden="true">
      <line
        x1={18}
        y1={openY}
        x2={542}
        y2={openY}
        stroke="var(--border-strong)"
        strokeWidth={0.9}
        strokeDasharray="3 4"
        opacity={0.6}
      />
      <text x={22} y={openY - 6} fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.open}
      </text>

      <line x1={152} y1={24} x2={152} y2={228} stroke="var(--border-subtle)" strokeWidth={1} />
      <text x={85} y={22} textAnchor="middle" fill="var(--ink-muted)" fontSize={9} fontFamily="Geist Mono, monospace">
        {labels.htf}
      </text>
      <text x={356} y={22} textAnchor="middle" fill="var(--ink-muted)" fontSize={9} fontFamily="Geist Mono, monospace">
        {labels.ltf}
      </text>

      <line
        x1={85}
        y1={mapY(htfHigh)}
        x2={85}
        y2={mapY(htfLow)}
        stroke={htfBull ? colors.wickBull : colors.wickBear}
        strokeWidth={1.6}
      />
      <rect
        x={65}
        y={htfBodyTop}
        width={40}
        height={htfBodyH}
        rx={1.5}
        fill={htfBull ? colors.bullFill : colors.bearFill}
        stroke={htfBull ? colors.bullStroke : colors.bearStroke}
        strokeWidth={1.5}
      />

      <g opacity={showSweep ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <path
          d={
            bullish
              ? `M ${barX(7) - 14} ${mapY(sweepP) + 2} Q ${barX(7)} ${mapY(sweepP) + 16} ${barX(7) + 14} ${mapY(sweepP) + 2}`
              : `M ${barX(7) - 14} ${mapY(sweepP) - 2} Q ${barX(7)} ${mapY(sweepP) - 16} ${barX(7) + 14} ${mapY(sweepP) - 2}`
          }
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <text
          x={barX(7)}
          y={bullish ? mapY(sweepP) + 24 : mapY(sweepP) - 15}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          {bullish ? "L" : "H"} · {labels.opportunity}
        </text>
      </g>

      <g opacity={showExp ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <line
          x1={barX(20) - 14}
          y1={mapY(expP) + (bullish ? -4 : 4)}
          x2={barX(20) + 14}
          y2={mapY(expP) + (bullish ? -4 : 4)}
          stroke="var(--semantic-profit)"
          strokeWidth={1}
          strokeDasharray="2 2"
        />
        <text
          x={barX(20)}
          y={bullish ? mapY(expP) - 10 : mapY(expP) + 16}
          textAnchor="middle"
          fill="var(--semantic-profit)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          {bullish ? "H" : "L"} · {labels.expansion}
        </text>
      </g>

      <g opacity={showClose ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <polygon
          points={`${barX(23) + 14},${mapY(closeP) - 3.5} ${barX(23) + 17.5},${mapY(closeP)} ${barX(23) + 14},${mapY(closeP) + 3.5} ${barX(23) + 10.5},${mapY(closeP)}`}
          fill="var(--ink-primary)"
        />
        <text
          x={barX(23) + 14}
          y={bullish ? mapY(closeP) + 16 : mapY(closeP) - 10}
          textAnchor="middle"
          fill="var(--ink-primary)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          C
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={bars}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={7}
        yTop={yTop}
        yHeight={yHeight}
        isDark={isDark}
      />
    </svg>
  )
}

const PO3_BARS: readonly CandleBar[] = [
  { o: 38, h: 42, l: 35, c: 40 },
  { o: 40, h: 44, l: 36, c: 37 },
  { o: 37, h: 42, l: 34, c: 41 },
  { o: 41, h: 45, l: 37, c: 38 },
  { o: 38, h: 43, l: 35, c: 42 },
  { o: 42, h: 45, l: 36, c: 39 },
  { o: 39, h: 43, l: 36, c: 40 },
  { o: 40, h: 44, l: 37, c: 38 },
  { o: 38, h: 41, l: 35, c: 39 },

  { o: 39, h: 40, l: 30, c: 31 },
  { o: 31, h: 33, l: 22, c: 24 },
  { o: 24, h: 26, l: 15, c: 18 },
  { o: 18, h: 21, l: 8, c: 19, highlight: "phi" },
  { o: 19, h: 31, l: 17, c: 29 },
  { o: 29, h: 39, l: 27, c: 37 },

  { o: 37, h: 47, l: 35, c: 45 },
  { o: 45, h: 54, l: 43, c: 52 },
  { o: 52, h: 57, l: 48, c: 50 },
  { o: 50, h: 62, l: 49, c: 60 },
  { o: 60, h: 70, l: 58, c: 68 },
  { o: 68, h: 77, l: 66, c: 75 },
  { o: 75, h: 80, l: 71, c: 73 },
  { o: 73, h: 85, l: 72, c: 83 },
  { o: 83, h: 92, l: 81, c: 89, highlight: "profit" },
  { o: 89, h: 91, l: 82, c: 84 },
  { o: 84, h: 87, l: 79, c: 81 }
]

const PO3_THRESHOLDS = [0, 9, 15] as const

export function Po3CandleStage({
  labels,
  paused,
  seekRequest,
  onPhaseChange
}: {
  labels: { acc: string; manip: string; dist: string; open: string; sweep: string }
} & ReplayControlProps) {
  const { theme } = useApp()
  const isDark = theme === "dark"
  const colors = getCandleColors(isDark)

  const progress = useCandleReplay({
    total: PO3_BARS.length,
    msPerCandle: 130,
    holdMs: 2200,
    phaseThresholds: PO3_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange
  })

  const yTop = 42
  const yHeight = 168
  const mapY = (p: number) => yTop + yHeight - (p / 100) * yHeight
  const startX = 34
  const stepX = 15.8
  const barX = (idx: number) => startX + idx * stepX

  const count = Math.max(1, Math.min(PO3_BARS.length, Math.ceil(progress)))
  const tipIdx = count - 1
  const tipRaw = Math.max(0, Math.min(1, progress - tipIdx))
  const tipEased = 1 - Math.pow(1 - tipRaw, 3)

  const openPrice = PO3_BARS[0].o
  let htfHigh = openPrice
  let htfLow = openPrice
  for (let i = 0; i < count; i += 1) {
    const b = PO3_BARS[i]
    if (i === tipIdx) {
      htfHigh = Math.max(htfHigh, b.o + (b.h - b.o) * Math.min(1, tipEased * 1.15))
      htfLow = Math.min(htfLow, b.o + (b.l - b.o) * Math.min(1, tipEased * 1.15))
    } else {
      htfHigh = Math.max(htfHigh, b.h)
      htfLow = Math.min(htfLow, b.l)
    }
  }
  const tipBar = PO3_BARS[tipIdx]
  const htfClose = tipBar.o + (tipBar.c - tipBar.o) * tipEased
  const htfBull = htfClose >= openPrice

  const openY = mapY(openPrice)
  const htfBodyTop = Math.min(mapY(openPrice), mapY(htfClose))
  const htfBodyH = Math.max(2.5, Math.abs(mapY(htfClose) - mapY(openPrice)))

  const accX = barX(0) - 6
  const accW = barX(8) - barX(0) + 12
  const accY = mapY(46)
  const accH = Math.abs(mapY(33) - mapY(46))

  const div1X = (barX(8) + barX(9)) / 2
  const div2X = (barX(14) + barX(15)) / 2
  const htfSplitX = 468
  const htfCenterX = 514

  const showSweep = progress >= 12.6
  const sweepY = mapY(PO3_BARS[12].l)

  const activePhase = progress >= 15 ? 2 : progress >= 9 ? 1 : 0

  return (
    <svg viewBox="0 0 560 250" className="h-auto w-full select-none" aria-hidden="true">
      <line x1={div1X} y1={26} x2={div1X} y2={228} stroke="var(--border-strong)" strokeWidth={0.8} strokeDasharray="2 4" opacity={0.45} />
      <line x1={div2X} y1={26} x2={div2X} y2={228} stroke="var(--border-strong)" strokeWidth={0.8} strokeDasharray="2 4" opacity={0.45} />
      <line x1={htfSplitX} y1={24} x2={htfSplitX} y2={228} stroke="var(--border-subtle)" strokeWidth={1} />

      <text x={(24 + div1X) / 2} y={22} textAnchor="middle" fill={activePhase === 0 ? "var(--ink-primary)" : "var(--ink-muted)"} fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace">
        I · {labels.acc}
      </text>
      <text x={(div1X + div2X) / 2} y={22} textAnchor="middle" fill={activePhase === 1 ? "var(--accent-phi)" : "var(--ink-muted)"} fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace">
        II · {labels.manip}
      </text>
      <text x={(div2X + htfSplitX) / 2} y={22} textAnchor="middle" fill={activePhase === 2 ? "var(--semantic-profit)" : "var(--ink-muted)"} fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace">
        III · {labels.dist}
      </text>

      <rect
        x={accX}
        y={accY}
        width={accW}
        height={accH}
        rx={2}
        fill={isDark ? "rgba(244, 243, 239, 0.045)" : "rgba(11, 11, 12, 0.045)"}
        stroke="var(--border-strong)"
        strokeWidth={0.9}
        strokeDasharray="2.5 2.5"
      />

      <line
        x1={20}
        y1={openY}
        x2={542}
        y2={openY}
        stroke="var(--border-strong)"
        strokeWidth={0.9}
        strokeDasharray="3 4"
        opacity={0.65}
      />
      <text x={24} y={accY - 6} fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.open}
      </text>

      <g opacity={showSweep ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <path
          d={`M ${barX(12) - 14} ${sweepY + 1} Q ${barX(12)} ${sweepY + 15} ${barX(12) + 14} ${sweepY + 1}`}
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <text
          x={barX(12)}
          y={sweepY + 23}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          {labels.sweep}
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={PO3_BARS}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={7}
        yTop={yTop}
        yHeight={yHeight}
        isDark={isDark}
      />

      <line
        x1={htfCenterX}
        y1={mapY(htfHigh)}
        x2={htfCenterX}
        y2={mapY(htfLow)}
        stroke={htfBull ? colors.wickBull : colors.wickBear}
        strokeWidth={1.6}
      />
      <rect
        x={htfCenterX - 16}
        y={htfBodyTop}
        width={32}
        height={htfBodyH}
        rx={1.5}
        fill={htfBull ? colors.bullFill : colors.bearFill}
        stroke={htfBull ? colors.bullStroke : colors.bearStroke}
        strokeWidth={1.5}
      />
      <text x={htfCenterX} y={232} textAnchor="middle" fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        PO3
      </text>
    </svg>
  )
}
