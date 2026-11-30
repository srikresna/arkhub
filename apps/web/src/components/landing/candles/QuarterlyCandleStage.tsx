import { useApp } from "../../../lib/context"
import {
  CandlestickSeriesSvg,
  STAR_SPECKS,
  useCandleReplay,
  type CandleBar,
  type ReplayControlProps
} from "./engine"

export type QuarterlyFractalKey = "yearly" | "monthly" | "weekly" | "daily" | "m90"

const QUARTERLY_FRACTAL_META: Record<
  QuarterlyFractalKey,
  {
    markers: readonly [string, string, string, string]
    sessions: readonly [string, string, string, string]
    subLabel: string
    subMarkers: readonly [string, string, string, string]
  }
> = {
  daily: {
    markers: ["18:00", "00:00", "06:00", "12:00"],
    sessions: ["Asian · 18-00", "London · 00-06", "NY AM · 06-12", "NY PM · 12-18"],
    subLabel: "90m Sub-Quarters",
    subMarkers: ["q1 · 00m", "q2 · 22m", "q3 · 45m", "q4 · 67m"]
  },
  yearly: {
    markers: ["Jan", "Apr", "Jul", "Oct"],
    sessions: ["Q1 · Jan-Mar", "Q2 · Apr-Jun", "Q3 · Jul-Sep", "Q4 · Oct-Dec"],
    subLabel: "Monthly Sub-Quarters",
    subMarkers: ["q1 · M1", "q2 · M2", "q3 · M3", "q4 · Close"]
  },
  monthly: {
    markers: ["W1", "W2", "W3", "W4"],
    sessions: ["Week 1", "Week 2", "Week 3", "Week 4"],
    subLabel: "Weekly Sub-Quarters",
    subMarkers: ["q1 · Mon", "q2 · Tue", "q3 · Wed", "q4 · Thu"]
  },
  weekly: {
    markers: ["Mon", "Tue", "Wed", "Thu"],
    sessions: ["Monday", "Tuesday", "Wednesday", "Thu-Fri"],
    subLabel: "Daily Sub-Quarters",
    subMarkers: ["q1 · Asian", "q2 · London", "q3 · NY AM", "q4 · NY PM"]
  },
  m90: {
    markers: ["00m", "22m", "45m", "67m"],
    sessions: ["00-22m", "22-45m", "45-67m", "67-90m"],
    subLabel: "22.5m Micro-Quarters",
    subMarkers: ["q1 · 00m", "q2 · 05m", "q3 · 11m", "q4 · 17m"]
  }
}

const QUARTERLY_NQ_BARS: readonly CandleBar[] = [
  { o: 68, h: 73, l: 65, c: 71 },
  { o: 71, h: 75, l: 69, c: 74 },
  { o: 74, h: 77, l: 70, c: 72 },
  { o: 72, h: 74, l: 66, c: 67 },
  { o: 67, h: 72, l: 64, c: 70 },
  { o: 70, h: 76, l: 68, c: 75 },
  { o: 75, h: 78, l: 71, c: 73 },
  { o: 73, h: 75, l: 67, c: 68 },
  { o: 68, h: 73, l: 66, c: 71 },
  { o: 71, h: 74, l: 68, c: 70 },

  { o: 70, h: 72, l: 60, c: 62 },
  { o: 62, h: 64, l: 52, c: 54 },
  { o: 54, h: 57, l: 44, c: 46 },
  { o: 46, h: 49, l: 38, c: 40 },
  { o: 40, h: 43, l: 32, c: 34 },
  { o: 34, h: 37, l: 27, c: 30 },
  { o: 30, h: 36, l: 24, c: 35 },
  { o: 35, h: 44, l: 34, c: 42 },
  { o: 42, h: 46, l: 39, c: 43 },
  { o: 43, h: 47, l: 38, c: 40 },

  { o: 40, h: 42, l: 30, c: 32 },
  { o: 32, h: 34, l: 22, c: 24 },
  { o: 24, h: 27, l: 17, c: 19 },
  { o: 19, h: 23, l: 9, c: 14, highlight: "phi" },
  { o: 14, h: 28, l: 13, c: 26 },
  { o: 26, h: 39, l: 25, c: 37 },
  { o: 37, h: 49, l: 35, c: 47 },
  { o: 47, h: 58, l: 45, c: 56 },
  { o: 56, h: 66, l: 54, c: 64 },
  { o: 64, h: 73, l: 62, c: 71 },

  { o: 71, h: 78, l: 69, c: 76 },
  { o: 76, h: 82, l: 74, c: 80 },
  { o: 80, h: 86, l: 78, c: 84 },
  { o: 84, h: 90, l: 82, c: 88 },
  { o: 88, h: 95, l: 86, c: 92, highlight: "profit" },
  { o: 92, h: 94, l: 85, c: 87 },
  { o: 87, h: 90, l: 83, c: 86 },
  { o: 86, h: 91, l: 84, c: 89 },
  { o: 89, h: 92, l: 85, c: 88 },
  { o: 88, h: 90, l: 84, c: 86 }
]

const QUARTERLY_ES_BARS: readonly CandleBar[] = [
  { o: 68, h: 73, l: 65, c: 71 },
  { o: 71, h: 76, l: 69, c: 74 },
  { o: 74, h: 77, l: 69, c: 71 },
  { o: 71, h: 73, l: 64, c: 66 },
  { o: 66, h: 71, l: 63, c: 69 },
  { o: 69, h: 75, l: 68, c: 73 },
  { o: 73, h: 76, l: 68, c: 70 },
  { o: 70, h: 73, l: 65, c: 67 },
  { o: 67, h: 72, l: 65, c: 70 },
  { o: 70, h: 73, l: 66, c: 68 },

  { o: 68, h: 70, l: 55, c: 57 },
  { o: 57, h: 59, l: 44, c: 46 },
  { o: 46, h: 49, l: 33, c: 35 },
  { o: 35, h: 38, l: 25, c: 27 },
  { o: 27, h: 30, l: 19, c: 21 },
  { o: 21, h: 24, l: 14, c: 16 },
  { o: 16, h: 23, l: 9, c: 22 },
  { o: 22, h: 35, l: 21, c: 33 },
  { o: 33, h: 42, l: 31, c: 39 },
  { o: 39, h: 44, l: 35, c: 37 },

  { o: 37, h: 39, l: 31, c: 33 },
  { o: 33, h: 36, l: 27, c: 29 },
  { o: 29, h: 32, l: 23, c: 25 },
  { o: 25, h: 37, l: 21, c: 35, highlight: "phi" },
  { o: 35, h: 45, l: 33, c: 43 },
  { o: 43, h: 52, l: 41, c: 50 },
  { o: 50, h: 59, l: 48, c: 57 },
  { o: 57, h: 65, l: 55, c: 63 },
  { o: 63, h: 71, l: 61, c: 69 },
  { o: 69, h: 76, l: 67, c: 74 },

  { o: 74, h: 80, l: 72, c: 78 },
  { o: 78, h: 84, l: 76, c: 82 },
  { o: 82, h: 88, l: 80, c: 86 },
  { o: 86, h: 91, l: 84, c: 89 },
  { o: 89, h: 95, l: 87, c: 92, highlight: "profit" },
  { o: 92, h: 94, l: 86, c: 88 },
  { o: 88, h: 91, l: 84, c: 87 },
  { o: 87, h: 92, l: 85, c: 90 },
  { o: 90, h: 93, l: 86, c: 89 },
  { o: 89, h: 91, l: 85, c: 87 }
]

const QUARTERLY_THRESHOLDS = [0, 10, 20, 30] as const

export function QuarterlyCandleStage({
  fractal,
  paused,
  seekRequest,
  onPhaseChange
}: {
  fractal: QuarterlyFractalKey
} & ReplayControlProps) {
  const { theme } = useApp()
  const isDark = theme === "dark"
  const meta = QUARTERLY_FRACTAL_META[fractal]

  const progress = useCandleReplay({
    total: QUARTERLY_NQ_BARS.length,
    msPerCandle: 115,
    holdMs: 2500,
    phaseThresholds: QUARTERLY_THRESHOLDS,
    paused,
    seekRequest,
    onPhaseChange
  })

  const leftX = 36
  const colW = 142
  const startX = leftX + 7.1
  const stepX = 14.2
  const nqTop = 48
  const nqHeight = 132
  const esTop = 218
  const esHeight = 130

  const mapNqY = (p: number) => nqTop + nqHeight - (p / 100) * nqHeight
  const mapEsY = (p: number) => esTop + esHeight - (p / 100) * esHeight
  const barX = (idx: number) => startX + idx * stepX

  const clamped = Math.max(0, Math.min(QUARTERLY_NQ_BARS.length - 0.001, progress))
  const activeQ = Math.min(3, Math.floor(clamped / 10))
  const inQuarterRatio = Math.min(1, (clamped - activeQ * 10) / 10)
  const activeSubQ = Math.min(3, Math.floor(inQuarterRatio * 4))

  const trueOpenNqY = mapNqY(QUARTERLY_NQ_BARS[10].o)
  const trueOpenEsY = mapEsY(QUARTERLY_ES_BARS[10].o)
  const q2X = leftX + colW
  const rightX = leftX + colW * 4

  const activeColX = leftX + activeQ * colW
  const stripX = 62
  const stripW = 516
  const subColW = stripW / 4
  const stripTop = 382
  const stripH = 32

  const q2LowIdx = 16
  const q3LowIdx = 23
  const q2LowX = barX(q2LowIdx)
  const q3LowX = barX(q3LowIdx)
  const nqQ2LowY = mapNqY(QUARTERLY_NQ_BARS[q2LowIdx].l)
  const nqQ3LowY = mapNqY(QUARTERLY_NQ_BARS[q3LowIdx].l)
  const esQ2LowY = mapEsY(QUARTERLY_ES_BARS[q2LowIdx].l)
  const esQ3LowY = mapEsY(QUARTERLY_ES_BARS[q3LowIdx].l)

  const showQ1Range = progress >= 7
  const showTrueOpen = progress >= 10.2
  const showQ2Low = progress >= 16.5
  const showSsmt = progress >= 23.4

  return (
    <svg
      viewBox="0 0 640 442"
      className="h-auto w-full select-none"
      aria-label={`Quarterly Theory ${fractal} SSMT chart`}
    >
      {STAR_SPECKS.map((star, idx) => (
        <circle
          key={idx}
          cx={Math.min(624, star.x * 0.94)}
          cy={Math.min(354, star.y * 0.9 + 16)}
          r={star.r}
          fill="var(--ink-primary)"
          opacity={isDark ? star.o * 0.85 : star.o * 0.24}
        />
      ))}

      <rect
        x={activeColX}
        y={36}
        width={colW}
        height={326}
        fill={isDark ? "rgba(212, 178, 106, 0.05)" : "rgba(120, 86, 22, 0.045)"}
        style={{ transition: "x 280ms ease" }}
      />

      {[0, 1, 2, 3].map((qIdx) => {
        const qx = leftX + qIdx * colW
        const isActive = qIdx === activeQ
        return (
          <g key={qIdx}>
            <line
              x1={qx}
              y1={36}
              x2={qx}
              y2={362}
              stroke={qIdx === 1 ? "var(--accent-phi)" : "var(--border-strong)"}
              strokeWidth={qIdx === 1 ? 0.9 : 0.75}
              strokeDasharray="2 4"
              opacity={qIdx === 1 ? (showTrueOpen ? 0.65 : 0.3) : isDark ? 0.28 : 0.38}
            />
            <text
              x={qx + 6}
              y={17}
              fill={isActive ? "var(--accent-phi)" : "var(--ink-muted)"}
              fontSize={9.5}
              fontWeight={isActive ? 600 : 500}
              fontFamily="Geist Mono, monospace"
            >
              Q{qIdx + 1} · {meta.markers[qIdx]}
            </text>
            <text
              x={qx + 6}
              y={29}
              fill={isActive ? "var(--ink-primary)" : "var(--ink-muted)"}
              fontSize={7.8}
              fontWeight={isActive ? 600 : 400}
              fontFamily="Geist Mono, monospace"
              opacity={isActive ? 0.92 : 0.56}
            >
              {meta.sessions[qIdx]}
            </text>
          </g>
        )
      })}
      <line
        x1={rightX}
        y1={36}
        x2={rightX}
        y2={362}
        stroke="var(--border-strong)"
        strokeWidth={0.75}
        strokeDasharray="2 4"
        opacity={isDark ? 0.25 : 0.35}
      />

      <text x={38} y={182} fill="var(--ink-muted)" fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace" opacity={0.78}>
        NQ
      </text>
      <text x={38} y={352} fill="var(--ink-muted)" fontSize={9} fontWeight={600} fontFamily="Geist Mono, monospace" opacity={0.78}>
        ES
      </text>

      <g opacity={showQ1Range ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <rect
          x={barX(0) - 5}
          y={mapNqY(78.5)}
          width={barX(9) - barX(0) + 10}
          height={Math.abs(mapNqY(63.5) - mapNqY(78.5))}
          rx={1.5}
          fill={isDark ? "rgba(244, 243, 239, 0.04)" : "rgba(11, 11, 12, 0.04)"}
          stroke="var(--border-strong)"
          strokeWidth={0.8}
          strokeDasharray="2.5 2.5"
        />
      </g>

      <g opacity={showTrueOpen ? 1 : 0} style={{ transition: "opacity 280ms ease" }}>
        <line
          x1={q2X}
          y1={trueOpenNqY}
          x2={rightX}
          y2={trueOpenNqY}
          stroke="var(--accent-phi)"
          strokeWidth={0.9}
          strokeDasharray="3 4"
          opacity={0.72}
        />
        <circle cx={q2X} cy={trueOpenNqY} r={2.6} fill="var(--accent-phi)" />
        <text
          x={q2X + 6}
          y={trueOpenNqY - 6}
          fill="var(--accent-phi)"
          fontSize={8}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          TRUE OPEN
        </text>
        <line
          x1={q2X}
          y1={trueOpenEsY}
          x2={rightX}
          y2={trueOpenEsY}
          stroke="var(--border-strong)"
          strokeWidth={0.8}
          strokeDasharray="3 4"
          opacity={0.45}
        />
      </g>

      <g opacity={showQ2Low ? 1 : 0} style={{ transition: "opacity 260ms ease" }}>
        <circle cx={q2LowX} cy={nqQ2LowY + 2} r={2.2} fill="var(--ink-secondary)" />
        <text
          x={q2LowX - 6}
          y={nqQ2LowY + 13}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize={7.8}
          fontFamily="Geist Mono, monospace"
        >
          Q2 LOW
        </text>
        <circle cx={q2LowX} cy={esQ2LowY + 2} r={2.2} fill="var(--ink-secondary)" />
        <text
          x={q2LowX - 6}
          y={esQ2LowY + 12}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize={7.8}
          fontFamily="Geist Mono, monospace"
        >
          Q2 LOW
        </text>
      </g>

      <g opacity={showSsmt ? 1 : 0} style={{ transition: "opacity 320ms ease" }}>
        <line
          x1={q2LowX}
          y1={nqQ2LowY + 2}
          x2={q3LowX}
          y2={nqQ3LowY + 2}
          stroke="var(--ink-secondary)"
          strokeWidth={0.95}
          strokeDasharray="2.5 2.5"
          opacity={0.78}
        />
        <line
          x1={q2LowX}
          y1={esQ2LowY + 2}
          x2={q3LowX}
          y2={esQ3LowY + 2}
          stroke="var(--ink-secondary)"
          strokeWidth={0.95}
          strokeDasharray="2.5 2.5"
          opacity={0.78}
        />
        <line
          x1={q3LowX}
          y1={nqQ3LowY + 11}
          x2={q3LowX}
          y2={esQ3LowY - 2}
          stroke="var(--border-strong)"
          strokeWidth={0.85}
          opacity={0.65}
        />
        <path
          d={`M ${q3LowX - 15} ${nqQ3LowY} Q ${q3LowX} ${nqQ3LowY + 15} ${q3LowX + 15} ${nqQ3LowY}`}
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <text
          x={q3LowX}
          y={nqQ3LowY + 22}
          textAnchor="middle"
          fill="var(--accent-phi)"
          fontSize={8.2}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          Q3 LOW · SSMT
        </text>
        <text
          x={q3LowX + 8}
          y={esQ3LowY + 13}
          fill="var(--accent-phi)"
          fontSize={8.2}
          fontWeight={600}
          fontFamily="Geist Mono, monospace"
        >
          Q3 HL · SSMT
        </text>
      </g>

      <CandlestickSeriesSvg
        bars={QUARTERLY_NQ_BARS}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={5.8}
        yTop={nqTop}
        yHeight={nqHeight}
        isDark={isDark}
      />

      <CandlestickSeriesSvg
        bars={QUARTERLY_ES_BARS}
        progress={progress}
        startX={startX}
        stepX={stepX}
        bodyWidth={5.8}
        yTop={esTop}
        yHeight={esHeight}
        isDark={isDark}
      />

      <polygon
        points={`${activeColX},362 ${activeColX + colW},362 ${stripX + stripW},${stripTop} ${stripX},${stripTop}`}
        fill={isDark ? "rgba(212, 178, 106, 0.045)" : "rgba(120, 86, 22, 0.04)"}
      />
      <line
        x1={activeColX}
        y1={362}
        x2={stripX}
        y2={stripTop}
        stroke="var(--border-strong)"
        strokeWidth={0.75}
        strokeDasharray="2 3"
        opacity={0.45}
      />
      <line
        x1={activeColX + colW}
        y1={362}
        x2={stripX + stripW}
        y2={stripTop}
        stroke="var(--border-strong)"
        strokeWidth={0.75}
        strokeDasharray="2 3"
        opacity={0.45}
      />

      <rect
        x={stripX}
        y={stripTop}
        width={stripW}
        height={stripH}
        rx={4}
        fill={isDark ? "rgba(244, 243, 239, 0.03)" : "rgba(11, 11, 12, 0.025)"}
        stroke="var(--border-subtle)"
        strokeWidth={1}
      />

      {[0, 1, 2, 3].map((sIdx) => {
        const sx = stripX + sIdx * subColW
        const isCurrentSub = sIdx === activeSubQ
        const isPastSub = sIdx < activeSubQ
        const subLocalFill = isPastSub
          ? 1
          : isCurrentSub
            ? Math.max(0, Math.min(1, inQuarterRatio * 4 - sIdx))
            : 0
        return (
          <g key={sIdx}>
            {sIdx > 0 ? (
              <line
                x1={sx}
                y1={stripTop + 5}
                x2={sx}
                y2={stripTop + stripH - 5}
                stroke="var(--border-subtle)"
                strokeWidth={0.85}
              />
            ) : null}
            {isCurrentSub ? (
              <rect
                x={sx + 2}
                y={stripTop + 2}
                width={subColW - 4}
                height={stripH - 4}
                rx={2.5}
                fill="var(--accent-phi-soft)"
                opacity={0.65}
              />
            ) : null}
            <rect
              x={sx + 3}
              y={stripTop + stripH - 3.5}
              width={Math.max(0, (subColW - 6) * subLocalFill)}
              height={2}
              rx={1}
              fill="var(--accent-phi)"
              opacity={isCurrentSub ? 0.95 : 0.45}
            />
            <text
              x={sx + subColW / 2}
              y={stripTop + 19}
              textAnchor="middle"
              fill={isCurrentSub ? "var(--ink-primary)" : "var(--ink-muted)"}
              fontSize={8.5}
              fontWeight={isCurrentSub ? 600 : 400}
              fontFamily="Geist Mono, monospace"
            >
              {meta.subMarkers[sIdx]}
            </text>
          </g>
        )
      })}

      <text
        x={320}
        y={432}
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize={8.5}
        fontFamily="Geist Mono, monospace"
      >
        Q{activeQ + 1} · {meta.sessions[activeQ]}  →  {meta.subLabel}
      </text>
    </svg>
  )
}
