import { useEffect, useState } from "react"
import type { LocaleCode } from "@/context/TerminalContext"

const GOLDEN_SPIRAL_PATH =
  "M 0 210 A 210 210 0 0 1 210 0 A 130 130 0 0 1 340 130 A 80 80 0 0 1 260 210 A 50 50 0 0 1 210 160 A 30 30 0 0 1 240 130 A 20 20 0 0 1 260 150 A 10 10 0 0 1 250 160"

const FIBONACCI_CONVERGENTS: readonly (readonly [number, number])[] = [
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

const SETTLED_HOLD_TICKS = 6
const TOTAL_CYCLE_TICKS = FIBONACCI_CONVERGENTS.length + SETTLED_HOLD_TICKS

interface PhiLoadingScreenProps {
  readonly variant?: "full" | "inline"
  readonly label?: string
  readonly locale?: LocaleCode
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function GoldenSpiralSvg({
  compact,
  className
}: {
  readonly compact: boolean
  readonly className?: string
}) {
  return (
    <svg
      viewBox="-12 -12 364 234"
      width={compact ? 220 : 340}
      height={compact ? 136 : 210}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g className="phi-grid-fade">
        <path
          d="M -6 0 L 0 0 L 0 -6 M 346 0 L 340 0 L 340 -6 M -6 210 L 0 210 L 0 216 M 346 210 L 340 210 L 340 216"
          stroke="var(--border-strong)"
          strokeWidth="0.7"
          opacity="0.5"
        />

        <rect
          x="0"
          y="0"
          width="340"
          height="210"
          stroke="var(--border-strong)"
          strokeWidth="0.85"
          opacity="0.6"
        />

        <g stroke="var(--border-strong)" strokeWidth="0.7" opacity="0.45">
          <line x1="210" y1="0" x2="210" y2="210" />
          <line x1="210" y1="130" x2="340" y2="130" />
          <line x1="260" y1="130" x2="260" y2="210" />
          <line x1="210" y1="160" x2="260" y2="160" />
          <line x1="240" y1="130" x2="240" y2="160" />
          <line x1="240" y1="150" x2="260" y2="150" />
          <line x1="250" y1="150" x2="250" y2="160" />
        </g>

        <g
          stroke="var(--border-strong)"
          strokeWidth="0.6"
          strokeDasharray="2 5"
          opacity="0.22"
        >
          <line x1="0" y1="0" x2="340" y2="210" />
          <line x1="210" y1="210" x2="340" y2="0" />
        </g>

        <text
          x="105"
          y="124"
          textAnchor="middle"
          fill="var(--ink-primary)"
          opacity="0.14"
          fontSize="84"
          fontWeight="500"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Φ
        </text>

        {!compact && (
          <g
            fill="var(--ink-muted)"
            opacity="0.62"
            fontSize="7.5"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            <text x="8" y="13">21</text>
            <text x="323" y="13">13</text>
            <text x="328" y="204">8</text>
            <text x="215" y="204">5</text>
            <text x="214" y="140">3</text>
            <text x="251" y="140">2</text>
            <text x="242" y="158">1</text>
          </g>
        )}
      </g>

      <path
        d={GOLDEN_SPIRAL_PATH}
        stroke="var(--accent-phi)"
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.16"
      />

      <path
        d={GOLDEN_SPIRAL_PATH}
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
          strokeWidth="0.6"
          opacity="0.28"
          className="phi-eye-ring"
        />
        <circle
          cx="246.6"
          cy="151.9"
          r="11"
          stroke="var(--accent-phi)"
          strokeWidth="0.7"
          opacity="0.48"
          className="phi-eye-ring"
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

export function PhiLoadingScreen({
  variant = "full",
  label,
  locale = "id"
}: PhiLoadingScreenProps) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => readReducedMotion())
  const [tick, setTick] = useState<number>(() =>
    readReducedMotion() ? FIBONACCI_CONVERGENTS.length : 0
  )

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onChange = () => {
      const next = mq.matches
      setReducedMotion(next)
      if (next) setTick(FIBONACCI_CONVERGENTS.length)
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion) return
    const id = window.setInterval(() => {
      setTick((prev) => (prev + 1) % TOTAL_CYCLE_TICKS)
    }, 180)
    return () => window.clearInterval(id)
  }, [reducedMotion])

  const isSettled = reducedMotion || tick >= FIBONACCI_CONVERGENTS.length
  const pair = isSettled
    ? FIBONACCI_CONVERGENTS[FIBONACCI_CONVERGENTS.length - 1]
    : FIBONACCI_CONVERGENTS[tick]
  const ratioText = isSettled ? "1.618033" : (pair[0] / pair[1]).toFixed(6)
  const fractionText = isSettled ? "Φ" : `${pair[0]}/${pair[1]}`

  const isId = locale === "id"
  const axiom = isId ? "PROPORSI MAKRO & ARUS" : "MACRO & FLOW PROPORTION"
  const statusLabel = label ?? (isId ? "Menyelaraskan matriks makro" : "Aligning macro matrix")

  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="flex min-h-[380px] w-full items-center justify-center px-4 py-10"
      >
        <div className="w-full max-w-[360px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-7">
          <div className="flex items-center justify-between gap-2 text-[10px] tracking-[0.2em] text-[var(--ink-muted)] uppercase">
            <span className="font-mono-num">ΦARK WATCH</span>
            <span className="font-mono-num text-[var(--accent-phi)]">61.8%</span>
          </div>

          <div className="my-5 flex justify-center">
            <GoldenSpiralSvg compact className="h-auto w-full max-w-[220px]" />
          </div>

          <div className="relative py-[3px]">
            <div className="h-px w-full overflow-hidden bg-[var(--border-subtle)]">
              <div className="phi-rule-sweep h-full w-1/3 bg-[var(--accent-phi)]" />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-[61.8%] h-[7px] w-px bg-[var(--accent-phi)] opacity-80"
            />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
              Fₙ₊₁/Fₙ{" "}
              <span className="text-[var(--ink-muted)]">
                {isSettled ? "→ Φ" : `(${fractionText})`}
              </span>
            </span>
            <span className="font-mono-num text-[11px] font-medium text-[var(--accent-phi)]">
              {ratioText}
            </span>
          </div>

          <div className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-center">
            <div className="font-mono-num text-[10px] tracking-[0.22em] text-[var(--ink-muted)] uppercase">
              {axiom}
            </div>
            <div className="mt-1 text-xs text-[var(--ink-secondary)]">{statusLabel}</div>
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
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-6 py-12 text-[var(--ink-primary)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-6 left-6 h-4 w-4 border-t border-l border-[var(--border-strong)] opacity-45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-6 right-6 h-4 w-4 border-t border-r border-[var(--border-strong)] opacity-45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-6 h-4 w-4 border-b border-l border-[var(--border-strong)] opacity-45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-6 bottom-6 h-4 w-4 border-r border-b border-[var(--border-strong)] opacity-45"
      />

      <div className="flex w-full max-w-[360px] flex-col items-center">
        <div className="flex items-baseline gap-2.5">
          <span className="font-display text-2xl font-semibold tracking-[0.14em] text-[var(--ink-primary)]">
            ΦARK
          </span>
          <span className="font-mono-num text-[11px] font-medium tracking-[0.26em] text-[var(--accent-phi)] uppercase">
            WATCH
          </span>
        </div>

        <div className="mt-7 w-full">
          <GoldenSpiralSvg compact={false} className="mx-auto h-auto w-full max-w-[340px]" />
        </div>

        <div className="mt-6 w-full max-w-[340px]">
          <div className="mb-1.5 flex items-center justify-between font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)]">
            <span>34 : 21</span>
            <span className="text-[var(--accent-phi)]">61.8%</span>
          </div>

          <div className="relative py-[3px]">
            <div className="h-px w-full overflow-hidden bg-[var(--border-subtle)]">
              <div className="phi-rule-sweep h-full w-1/3 bg-[var(--accent-phi)]" />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-[61.8%] h-[7px] w-px bg-[var(--accent-phi)] opacity-85"
            />
          </div>

          <div className="mt-3 flex items-center justify-between font-mono-num text-xs">
            <span className="text-[var(--ink-secondary)]">
              Fₙ₊₁/Fₙ{" "}
              <span className="text-[var(--ink-muted)]">
                {isSettled ? "→ Φ" : `${fractionText}`}
              </span>
            </span>
            <span className="font-medium text-[var(--accent-phi)]">{ratioText}</span>
          </div>
        </div>

        <div className="mt-6 text-center">
          <div className="font-mono-num text-[10px] tracking-[0.24em] text-[var(--ink-muted)] uppercase">
            {axiom}
          </div>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">{statusLabel}</p>
        </div>
      </div>
    </div>
  )
}
