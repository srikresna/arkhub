import { useApp } from "../../../lib/context"
import {
  CandlestickSeriesSvg,
  useCandleReplay,
  type CandleBar,
  type ReplayControlProps
} from "./engine"

const TIME_PRICE_BARS: readonly CandleBar[] = [
  { o: 58, h: 62, l: 55, c: 60 },
  { o: 60, h: 63, l: 56, c: 57 },
  { o: 57, h: 60, l: 52, c: 54 },
  { o: 54, h: 57, l: 48, c: 50 },
  { o: 50, h: 53, l: 43, c: 45 },
  { o: 45, h: 48, l: 38, c: 41 },
  { o: 41, h: 44, l: 34, c: 36 },
  { o: 36, h: 42, l: 31, c: 40 },
  { o: 40, h: 49, l: 39, c: 47 },
  { o: 47, h: 55, l: 45, c: 53 },
  { o: 53, h: 59, l: 51, c: 56 },
  { o: 56, h: 61, l: 52, c: 54 },
  { o: 54, h: 58, l: 49, c: 51 },
  { o: 51, h: 55, l: 46, c: 48 },
  { o: 48, h: 50, l: 42, c: 44 },
  { o: 44, h: 47, l: 37, c: 39 },
  { o: 39, h: 41, l: 31, c: 33 },
  { o: 33, h: 35, l: 25, c: 27 },
  { o: 27, h: 29, l: 17, c: 21 },
  { o: 21, h: 26, l: 11, c: 24, highlight: "phi" },
  { o: 24, h: 35, l: 23, c: 33 },
  { o: 33, h: 44, l: 31, c: 42 },
  { o: 42, h: 52, l: 40, c: 50 },
  { o: 50, h: 61, l: 48, c: 59 },
  { o: 59, h: 65, l: 56, c: 62 },
  { o: 62, h: 72, l: 61, c: 70 },
  { o: 70, h: 80, l: 68, c: 78 },
  { o: 78, h: 88, l: 76, c: 86, highlight: "profit" },
  { o: 86, h: 91, l: 83, c: 88 }
]

const TIME_PRICE_THRESHOLDS = [0, 8, 19, 24] as const

export function TimePriceCandleStage({
  labels,
  paused,
  seekRequest,
  onPhaseChange
}: {
  labels: { range: string; cycle: string; liq: string; converge: string }
} & ReplayControlProps) {
  const { theme } = useApp()
  const isDark = theme === "dark"

  const progress = useCandleReplay({
    total: TIME_PRICE_BARS.length,
    msPerCandle: 122,
    holdMs: 2200,
    phaseThresholds: TIME_PRICE_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange
  })

  const yTop = 36
  const yHeight = 166
  const mapY = (p: number) => yTop + yHeight - (p / 100) * yHeight
  const startX = 40
  const stepX = 17.2
  const barX = (idx: number) => startX + idx * stepX

  const sslY = mapY(31)
  const r1X = barX(5) - 6
  const r1W = barX(9) - barX(5) + 12
  const r2X = barX(17) - 6
  const r2W = barX(21) - barX(17) + 12

  const convX = barX(19)
  const convY = mapY(TIME_PRICE_BARS[19].l)
  const showConv = progress >= 19.5

  return (
    <svg viewBox="0 0 560 250" className="h-auto w-full select-none" aria-hidden="true">
      <rect
        x={r1X}
        y={24}
        width={r1W}
        height={188}
        fill={isDark ? "rgba(244, 243, 239, 0.04)" : "rgba(11, 11, 12, 0.04)"}
      />
      <rect
        x={r2X}
        y={24}
        width={r2W}
        height={188}
        fill="var(--accent-phi-soft)"
        opacity={showConv ? 0.72 : 0.34}
        style={{ transition: "opacity 280ms ease" }}
      />
      <text x={r1X + r1W / 2} y={36} textAnchor="middle" fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.range} I
      </text>
      <text x={r2X + r2W / 2} y={36} textAnchor="middle" fill="var(--accent-phi)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
        {labels.range} II
      </text>

      <line
        x1={24}
        y1={sslY}
        x2={536}
        y2={sslY}
        stroke="var(--semantic-loss)"
        strokeWidth={0.95}
        strokeDasharray="3 4"
        opacity={0.72}
      />
      <text x={28} y={sslY - 6} fill="var(--semantic-loss)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.liq} (SSL)
      </text>

      <path
        d={`M ${barX(0)} 214 Q ${barX(7)} 188 ${barX(13)} 214 Q ${barX(19)} 188 ${barX(25)} 214 Q ${barX(27)} 200 ${barX(28) + 12} 214`}
        fill="none"
        stroke="var(--accent-phi)"
        strokeWidth={1.1}
        strokeDasharray="3 3"
        opacity={0.55}
      />
      <text x={barX(7)} y={232} textAnchor="middle" fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.cycle} I
      </text>
      <text x={convX} y={232} textAnchor="middle" fill="var(--accent-phi)" fontSize={8.5} fontWeight={600} fontFamily="Geist Mono, monospace">
        {labels.cycle} II
      </text>
      <text x={barX(27)} y={232} textAnchor="middle" fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.cycle} III
      </text>

      <g opacity={showConv ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <line
          x1={convX}
          y1={42}
          x2={convX}
          y2={212}
          stroke="var(--accent-phi)"
          strokeWidth={0.9}
          strokeDasharray="2 3"
          opacity={0.65}
        />
        <path
          d={`M ${convX - 15} ${convY + 2} Q ${convX} ${convY + 16} ${convX + 15} ${convY + 2}`}
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <text
          x={convX}
          y={convY + 24}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          {labels.converge}
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={TIME_PRICE_BARS}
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

const CRT_BARS: readonly CandleBar[] = [
  { o: 76, h: 86, l: 72, c: 74 },
  { o: 74, h: 77, l: 64, c: 66 },
  { o: 66, h: 69, l: 55, c: 58 },
  { o: 58, h: 61, l: 47, c: 50 },
  { o: 50, h: 54, l: 40, c: 43 },
  { o: 43, h: 47, l: 33, c: 36 },
  { o: 36, h: 41, l: 26, c: 34 },

  { o: 34, h: 37, l: 28, c: 30 },
  { o: 30, h: 32, l: 21, c: 23 },
  { o: 23, h: 25, l: 12, c: 15 },
  { o: 15, h: 23, l: 7, c: 22, highlight: "phi" },
  { o: 22, h: 34, l: 20, c: 32 },
  { o: 32, h: 43, l: 30, c: 41 },
  { o: 41, h: 49, l: 38, c: 46 },

  { o: 46, h: 56, l: 44, c: 54 },
  { o: 54, h: 65, l: 52, c: 63 },
  { o: 63, h: 69, l: 59, c: 61 },
  { o: 61, h: 74, l: 60, c: 72 },
  { o: 72, h: 83, l: 70, c: 81 },
  { o: 81, h: 90, l: 79, c: 87, highlight: "profit" },
  { o: 87, h: 92, l: 82, c: 85 }
]

const CRT_THRESHOLDS = [0, 7, 14] as const

export function CrtCandleStage({
  labels,
  paused,
  seekRequest,
  onPhaseChange
}: {
  labels: { high: string; eq: string; low: string; c1: string; c2: string; c3: string; purge: string }
} & ReplayControlProps) {
  const { theme } = useApp()
  const isDark = theme === "dark"

  const progress = useCandleReplay({
    total: CRT_BARS.length,
    msPerCandle: 145,
    holdMs: 2200,
    phaseThresholds: CRT_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange
  })

  const yTop = 36
  const yHeight = 174
  const mapY = (p: number) => yTop + yHeight - (p / 100) * yHeight
  const startX = 48
  const stepX = 22.8
  const barX = (idx: number) => startX + idx * stepX

  const crtHighY = mapY(86)
  const crtEqY = mapY(56)
  const crtLowY = mapY(26)

  const div1X = (barX(6) + barX(7)) / 2
  const div2X = (barX(13) + barX(14)) / 2

  const showC1Frame = progress >= 6.4
  const showPurge = progress >= 10.6
  const showTarget = progress >= 19.4

  const activePhase = progress >= 14 ? 2 : progress >= 7 ? 1 : 0
  const purgeY = mapY(CRT_BARS[10].l)

  return (
    <svg viewBox="0 0 560 250" className="h-auto w-full select-none" aria-hidden="true">
      <line x1={div1X} y1={22} x2={div1X} y2={220} stroke="var(--border-strong)" strokeWidth={0.8} strokeDasharray="2 4" opacity={0.45} />
      <line x1={div2X} y1={22} x2={div2X} y2={220} stroke="var(--border-strong)" strokeWidth={0.8} strokeDasharray="2 4" opacity={0.45} />

      <line x1={26} y1={crtHighY} x2={536} y2={crtHighY} stroke="var(--semantic-profit)" strokeWidth={0.95} strokeDasharray="3 4" opacity={showTarget ? 0.9 : 0.6} />
      <text x={30} y={crtHighY - 6} fill="var(--semantic-profit)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.high}
      </text>

      <line x1={26} y1={crtEqY} x2={536} y2={crtEqY} stroke="var(--border-strong)" strokeWidth={0.85} strokeDasharray="2 4" opacity={0.55} />
      <text x={534} y={crtEqY + 12} textAnchor="end" fill="var(--ink-muted)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        50% · {labels.eq}
      </text>

      <line x1={26} y1={crtLowY} x2={536} y2={crtLowY} stroke="var(--accent-phi)" strokeWidth={0.95} strokeDasharray="3 4" opacity={0.78} />
      <text x={30} y={crtLowY - 6} fill="var(--accent-phi)" fontSize={8.5} fontFamily="Geist Mono, monospace">
        {labels.low}
      </text>

      <rect
        x={barX(0) - 8}
        y={crtHighY}
        width={barX(6) - barX(0) + 16}
        height={Math.abs(crtLowY - crtHighY)}
        rx={2}
        fill={isDark ? "rgba(244, 243, 239, 0.035)" : "rgba(11, 11, 12, 0.035)"}
        stroke="var(--border-strong)"
        strokeWidth={0.85}
        strokeDasharray="2.5 2.5"
        opacity={showC1Frame ? 1 : 0.4}
      />

      <g opacity={showPurge ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <path
          d={`M ${barX(10) - 16} ${purgeY + 1} Q ${barX(10)} ${purgeY + 15} ${barX(10) + 16} ${purgeY + 1}`}
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <text
          x={barX(10)}
          y={purgeY + 23}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={8.5}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          {labels.purge}
        </text>
      </g>

      <g opacity={showTarget ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <polygon
          points={`${barX(19)},${crtHighY - 4} ${barX(19) + 4},${crtHighY} ${barX(19)},${crtHighY + 4} ${barX(19) - 4},${crtHighY}`}
          fill="var(--semantic-profit)"
        />
      </g>

      <CandlestickSeriesSvg
        bars={CRT_BARS}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={9}
        yTop={yTop}
        yHeight={yHeight}
        isDark={isDark}
      />

      <text x={barX(3)} y={238} textAnchor="middle" fill={activePhase === 0 ? "var(--ink-primary)" : "var(--ink-muted)"} fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace">
        I · {labels.c1}
      </text>
      <text x={barX(10)} y={238} textAnchor="middle" fill={activePhase === 1 ? "var(--accent-phi)" : "var(--ink-muted)"} fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace">
        II · {labels.c2}
      </text>
      <text x={barX(17)} y={238} textAnchor="middle" fill={activePhase === 2 ? "var(--semantic-profit)" : "var(--ink-muted)"} fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace">
        III · {labels.c3}
      </text>
    </svg>
  )
}
