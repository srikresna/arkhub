import { useEffect, useState } from "react"

export interface PhiLoadingScreenProps {
  variant?: "full" | "inline"
  label?: string
  locale?: "id" | "en"
}

const SPIRAL_PATH =
  "M 0 210 A 210 210 0 0 1 210 0 A 130 130 0 0 1 340 130 A 80 80 0 0 1 260 210 A 50 50 0 0 1 210 160 A 30 30 0 0 1 240 130 A 20 20 0 0 1 260 150 A 10 10 0 0 1 250 160"

const FIB_CONVERGENTS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [2, 1],
  [3, 2],
  [5, 3],
  [8, 5],
  [13, 8],
  [21, 13],
  [34, 21],
  [55, 34],
  [89, 55],
  [144, 89]
]

const SETTLE_TICKS = 9
const TOTAL_CYCLE_TICKS = FIB_CONVERGENTS.length + SETTLE_TICKS
const TICK_MS = 180

const SUBDIVISION_LINES: ReadonlyArray<{
  x1: number
  y1: number
  x2: number
  y2: number
}> = [
  { x1: 210, y1: 0, x2: 210, y2: 210 },
  { x1: 210, y1: 130, x2: 340, y2: 130 },
  { x1: 260, y1: 130, x2: 260, y2: 210 },
  { x1: 210, y1: 160, x2: 260, y2: 160 },
  { x1: 240, y1: 130, x2: 240, y2: 160 },
  { x1: 240, y1: 150, x2: 260, y2: 150 },
  { x1: 250, y1: 150, x2: 250, y2: 160 }
]

const FIB_LABELS: ReadonlyArray<{
  text: string
  x: number
  y: number
  anchor?: "start" | "middle" | "end"
  size?: number
}> = [
  { text: "21", x: 7, y: 13, anchor: "start" },
  { text: "13", x: 333, y: 13, anchor: "end" },
  { text: "8", x: 333, y: 203, anchor: "end" },
  { text: "5", x: 215, y: 203, anchor: "start" },
  { text: "3", x: 214, y: 139, anchor: "start" },
  { text: "2", x: 257, y: 138, anchor: "end" },
  { text: "1", x: 255, y: 158, anchor: "middle", size: 6.5 }
]

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function useFibonacciRatioTicker() {
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion)
  const [tick, setTick] = useState<number>(0)

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches)
    }
    setReducedMotion(mq.matches)
    mq.addEventListener("change", onChange)
    return () => {
      mq.removeEventListener("change", onChange)
    }
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      return
    }
    const timer = window.setInterval(() => {
      setTick((prev) => (prev + 1) % TOTAL_CYCLE_TICKS)
    }, TICK_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [reducedMotion])

  const isSettled = reducedMotion || tick >= FIB_CONVERGENTS.length
  if (isSettled) {
    return {
      isSettled: true,
      fraction: "Φ",
      value: "1.618033"
    }
  }

  const [num, den] = FIB_CONVERGENTS[tick]
  return {
    isSettled: false,
    fraction: `${num}/${den}`,
    value: (num / den).toFixed(5)
  }
}

function GoldenSpiralBlueprint({
  width,
  height,
  className
}: {
  width: number
  height: number
  className?: string
}) {
  return (
    <svg
      viewBox="-12 -12 364 234"
      width={width}
      height={height}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g className="phi-grid-fade">
        <g stroke="var(--border-strong)" strokeWidth="0.6" opacity="0.38">
          <line x1="-6" y1="0" x2="0" y2="0" />
          <line x1="0" y1="-6" x2="0" y2="0" />
          <line x1="340" y1="0" x2="346" y2="0" />
          <line x1="340" y1="-6" x2="340" y2="0" />
          <line x1="-6" y1="210" x2="0" y2="210" />
          <line x1="0" y1="210" x2="0" y2="216" />
          <line x1="340" y1="210" x2="346" y2="210" />
          <line x1="340" y1="210" x2="340" y2="216" />
        </g>

        <rect
          x="0"
          y="0"
          width="340"
          height="210"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="0.85"
          opacity="0.58"
        />

        <g stroke="var(--border-strong)" strokeWidth="0.7" opacity="0.45">
          {SUBDIVISION_LINES.map((line) => (
            <line
              key={`${line.x1}-${line.y1}-${line.x2}-${line.y2}`}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
            />
          ))}
        </g>

        <g
          stroke="var(--border-strong)"
          strokeWidth="0.65"
          strokeDasharray="2 5"
          opacity="0.22"
        >
          <line x1="0" y1="0" x2="340" y2="210" />
          <line x1="210" y1="210" x2="340" y2="0" />
        </g>

        <text
          x="105"
          y="118"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="84"
          fill="var(--ink-primary)"
          opacity="0.16"
          style={{ fontFamily: '"EB Garamond", "Instrument Serif", Georgia, serif' }}
        >
          Φ
        </text>

        <g
          fill="var(--ink-muted)"
          opacity="0.72"
          style={{ fontFamily: '"Geist Mono", ui-monospace, monospace' }}
        >
          {FIB_LABELS.map((item) => (
            <text
              key={item.text}
              x={item.x}
              y={item.y}
              fontSize={item.size ?? 7.5}
              textAnchor={item.anchor ?? "start"}
            >
              {item.text}
            </text>
          ))}
        </g>
      </g>

      <path
        d={SPIRAL_PATH}
        stroke="var(--accent-phi)"
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.14"
      />

      <path
        d={SPIRAL_PATH}
        pathLength={100}
        stroke="var(--accent-phi)"
        strokeWidth="1.65"
        strokeLinecap="round"
        className="phi-spiral-trace"
      />

      <g>
        <circle
          cx="246.6"
          cy="151.9"
          r="17.8"
          stroke="var(--accent-phi)"
          strokeWidth="0.5"
          className="phi-eye-breathe-delayed"
        />
        <circle
          cx="246.6"
          cy="151.9"
          r="11"
          stroke="var(--accent-phi)"
          strokeWidth="0.7"
          className="phi-eye-breathe"
        />
        <circle
          cx="246.6"
          cy="151.9"
          r="2.4"
          fill="var(--accent-phi)"
          className="phi-eye-breathe"
        />
      </g>
    </svg>
  )
}

function GoldenSectionRule({ showMarkerLabel }: { showMarkerLabel?: boolean }) {
  return (
    <div className="w-full" aria-hidden="true">
      <div className="relative h-[9px] w-full flex items-center">
        <div className="relative h-px w-full overflow-hidden bg-[var(--border-subtle)]">
          <div className="phi-rule-sweep h-full w-[38.2%] bg-[var(--accent-phi)]" />
        </div>
        <span
          className="pointer-events-none absolute top-0 bottom-0 w-px bg-[var(--border-strong)]"
          style={{ left: "61.8%" }}
        />
      </div>
      {showMarkerLabel && (
        <div className="relative mt-1 h-3 w-full">
          <span
            className="font-mono-num absolute -translate-x-1/2 text-[9px] tracking-[0.14em] text-[var(--ink-muted)]"
            style={{ left: "61.8%" }}
          >
            61.8%
          </span>
        </div>
      )}
    </div>
  )
}

function CornerCrosshair({
  position,
  caption
}: {
  position: "tl" | "tr" | "bl" | "br"
  caption: string
}) {
  const positionClass =
    position === "tl"
      ? "top-5 left-5 sm:top-7 sm:left-7"
      : position === "tr"
        ? "top-5 right-5 sm:top-7 sm:right-7"
        : position === "bl"
          ? "bottom-5 left-5 sm:bottom-7 sm:left-7"
          : "bottom-5 right-5 sm:bottom-7 sm:right-7"

  const isRight = position === "tr" || position === "br"

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute hidden sm:flex items-center gap-2.5 text-[var(--ink-muted)] opacity-60 ${positionClass} ${
        isRight ? "flex-row-reverse" : "flex-row"
      }`}
    >
      <span className="relative block h-3.5 w-3.5">
        <span className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-[var(--border-strong)]" />
        <span className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-[var(--border-strong)]" />
      </span>
      <span className="font-mono-num text-[10px] tracking-[0.16em] uppercase">
        {caption}
      </span>
    </div>
  )
}

export function PhiLoadingScreen({
  variant = "full",
  label,
  locale = "id"
}: PhiLoadingScreenProps) {
  const ticker = useFibonacciRatioTicker()

  const defaultLabel =
    locale === "en" ? "Aligning desk rhythm" : "Menyelaraskan ritme desk"
  const axiom =
    locale === "en" ? "PROPORTION OF TIME & PRICE" : "PROPORSI WAKTU & HARGA"
  const resolvedLabel = label ?? defaultLabel

  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="w-full min-h-[280px] flex items-center justify-center px-4 py-8 text-[var(--ink-primary)]"
      >
        <div className="w-full max-w-[304px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-6 flex flex-col items-center gap-4">
          <GoldenSpiralBlueprint
            width={220}
            height={136}
            className="w-[220px] max-w-full h-auto block"
          />

          <div className="w-[220px] max-w-full flex flex-col gap-2.5">
            <GoldenSectionRule />

            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num tabular-nums">
              <span
                className={
                  ticker.isSettled
                    ? "text-[var(--accent-phi)] font-medium tracking-[0.06em]"
                    : "text-[var(--ink-secondary)] tracking-[0.06em]"
                }
              >
                {ticker.isSettled
                  ? `Φ · ${ticker.value}`
                  : `${ticker.fraction} · ${ticker.value}`}
              </span>
              <span className="text-[10px] tracking-[0.14em] text-[var(--ink-muted)]">
                34∶21
              </span>
            </div>

            <p className="text-center text-[12px] tracking-[0.01em] text-[var(--ink-secondary)]">
              {resolvedLabel}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="relative min-h-dvh w-full overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col items-center justify-center px-6 py-10 select-none"
    >
      <CornerCrosshair position="tl" caption="34 ∶ 21" />
      <CornerCrosshair position="tr" caption="Φ 1.618" />
      <CornerCrosshair position="bl" caption="SEC. 61.8%" />
      <CornerCrosshair position="br" caption="T & P" />

      <div className="w-full max-w-[340px] flex flex-col items-center">
        <header className="mb-7 flex flex-col items-center gap-2">
          <div className="flex items-baseline gap-0.5 tracking-[0.26em]">
            <span
              className="text-[28px] leading-none font-medium text-[var(--accent-phi)]"
              style={{
                fontFamily: '"EB Garamond", "Instrument Serif", Georgia, serif'
              }}
            >
              Φ
            </span>
            <span className="text-[18px] leading-none font-medium tracking-[0.3em] text-[var(--ink-primary)]">
              ARK
            </span>
          </div>
          <div
            aria-hidden="true"
            className="h-px w-10 bg-[var(--border-strong)] opacity-50"
          />
        </header>

        <div className="w-full">
          <GoldenSpiralBlueprint
            width={340}
            height={210}
            className="w-full max-w-[340px] h-auto block"
          />
        </div>

        <div className="mt-6 w-full flex flex-col gap-3">
          <GoldenSectionRule showMarkerLabel />

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] font-mono-num tabular-nums">
            <span
              className={
                ticker.isSettled
                  ? "text-[var(--accent-phi)] font-medium tracking-[0.06em]"
                  : "text-[var(--ink-primary)] tracking-[0.06em]"
              }
            >
              {ticker.isSettled
                ? `Φ = ${ticker.value}`
                : `Fₙ₊₁/Fₙ = ${ticker.value}`}
            </span>
            <span className="text-[var(--ink-muted)] tracking-[0.1em]">
              {ticker.isSettled ? "34∶21" : ticker.fraction}
            </span>
          </div>
        </div>

        <footer className="mt-7 flex flex-col items-center gap-1.5 text-center">
          <p className="font-mono-num text-[10px] tracking-[0.22em] text-[var(--ink-muted)] uppercase">
            {axiom}
          </p>
          <p className="text-[13px] tracking-[0.01em] text-[var(--ink-secondary)]">
            {resolvedLabel}
          </p>
        </footer>
      </div>
    </div>
  )
}
