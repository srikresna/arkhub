import type { LocaleCode } from "@/context/TerminalContext"

interface PhiLoadingScreenProps {
  readonly variant?: "full" | "inline"
  readonly label?: string
  readonly locale?: LocaleCode
}

const SPIRAL_ARM_PATH =
  "M 240 120 A 120 120 0 0 0 120 0 A 74.164 74.164 0 0 0 45.836 74.164 A 45.836 45.836 0 0 0 91.672 120 A 28.328 28.328 0 0 0 120 91.672 A 17.508 17.508 0 0 0 102.492 74.164 A 10.82 10.82 0 0 0 91.672 84.984 A 6.688 6.688 0 0 0 98.36 91.672 A 4.133 4.133 0 0 0 102.492 87.539 A 2.554 2.554 0 0 0 99.938 84.985"

const QUADRANT_LINES: readonly (readonly [number, number, number, number])[] = [
  [45.836, 0, 45.836, 120],
  [45.836, 74.164, 120, 74.164],
  [91.672, 74.164, 91.672, 120],
  [91.672, 91.672, 120, 91.672],
  [102.492, 74.164, 102.492, 91.672],
  [91.672, 84.984, 102.492, 84.984],
  [98.36, 84.984, 98.36, 91.672],
  [98.36, 87.539, 102.492, 87.539]
]

const ROTATIONS = [0, 90, 180, 270] as const

function FibonacciSpiralSquare({
  size,
  className
}: {
  readonly size: number
  readonly className?: string
}) {
  return (
    <svg
      viewBox="-2 -2 244 244"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="var(--border-strong)" strokeWidth="0.75" opacity="0.48">
        <rect x="0" y="0" width="240" height="240" />
        <line x1="120" y1="0" x2="120" y2="240" />
        <line x1="0" y1="120" x2="240" y2="120" />
      </g>

      <g stroke="var(--border-strong)" strokeWidth="0.65" opacity="0.34">
        {ROTATIONS.map((angle) => (
          <g key={`grid-${angle}`} transform={`rotate(${angle} 120 120)`}>
            {QUADRANT_LINES.map(([x1, y1, x2, y2], idx) => (
              <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} />
            ))}
          </g>
        ))}
      </g>

      <g
        stroke="var(--ink-primary)"
        strokeWidth="0.85"
        strokeLinecap="round"
        opacity="0.2"
      >
        {ROTATIONS.map((angle) => (
          <path
            key={`base-${angle}`}
            d={SPIRAL_ARM_PATH}
            transform={`rotate(${angle} 120 120)`}
          />
        ))}
      </g>

      <g
        stroke="var(--accent-phi)"
        strokeWidth="1.35"
        strokeLinecap="round"
      >
        {ROTATIONS.map((angle) => (
          <path
            key={`trace-${angle}`}
            d={SPIRAL_ARM_PATH}
            pathLength={100}
            transform={`rotate(${angle} 120 120)`}
            className="phi-spiral-trace"
          />
        ))}
      </g>
    </svg>
  )
}

export function PhiLoadingScreen({
  variant = "full",
  label,
  locale = "id"
}: PhiLoadingScreenProps) {
  const defaultLabel = locale === "en" ? "Loading" : "Memuat"
  const resolvedLabel = label ?? defaultLabel

  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label={resolvedLabel}
        className="flex min-h-[320px] w-full flex-col items-center justify-center gap-4 px-4 py-8 text-[var(--ink-primary)] select-none"
      >
        <FibonacciSpiralSquare size={112} className="block h-[112px] w-[112px]" />
        {label ? (
          <p className="text-xs tracking-[0.02em] text-[var(--ink-muted)]">
            {label}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={resolvedLabel}
      className="flex min-h-dvh w-full flex-col items-center justify-center gap-5 bg-[var(--bg-canvas)] px-6 py-10 text-[var(--ink-primary)] select-none"
    >
      <FibonacciSpiralSquare size={168} className="block h-[168px] w-[168px]" />
      {label ? (
        <p className="text-xs tracking-[0.04em] text-[var(--ink-muted)]">
          {label}
        </p>
      ) : null}
    </div>
  )
}
