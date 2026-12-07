interface SacredSectionDividerProps {
  roman: string
  label: string
  formula?: string
}

const PHI_TICKS = Array.from({ length: 12 }, (_, idx) => {
  const rad = ((idx * 30 - 90) * Math.PI) / 180
  return {
    x1: 200 + 150 * Math.cos(rad),
    y1: 200 + 150 * Math.sin(rad),
    x2: 200 + (idx % 3 === 0 ? 164 : 158) * Math.cos(rad),
    y2: 200 + (idx % 3 === 0 ? 164 : 158) * Math.sin(rad),
    major: idx % 3 === 0
  }
})

function PhiGeometryContent({ dataAttr }: { dataAttr: "hero" | "crop" }) {
  const attrProps =
    dataAttr === "hero"
      ? { "data-hero-phi-draw": true }
      : { "data-scroll-crop": true }

  return (
    <>
      <circle
        cx="200"
        cy="200"
        r="178"
        fill="none"
        stroke="var(--ink-primary)"
        strokeWidth="0.65"
        strokeDasharray="2 6"
        opacity="0.18"
      />
      <circle
        {...attrProps}
        cx="200"
        cy="200"
        r="148"
        fill="none"
        stroke="var(--ink-primary)"
        strokeWidth="0.9"
        opacity="0.2"
        pathLength={100}
        strokeDasharray="100"
      />
      <circle
        {...attrProps}
        cx="200"
        cy="200"
        r="91.5"
        fill="none"
        stroke="var(--accent-phi)"
        strokeWidth="1.35"
        opacity="0.34"
        pathLength={100}
        strokeDasharray="100"
      />
      <circle
        {...attrProps}
        cx="200"
        cy="200"
        r="56.5"
        fill="none"
        stroke="var(--ink-primary)"
        strokeWidth="0.8"
        opacity="0.18"
        pathLength={100}
        strokeDasharray="100"
      />
      <circle
        cx="200"
        cy="200"
        r="116"
        fill="none"
        stroke="var(--accent-phi)"
        strokeWidth="0.7"
        strokeDasharray="4 6"
        opacity="0.24"
      />
      <line
        {...attrProps}
        x1="200"
        y1="36"
        x2="200"
        y2="364"
        stroke="var(--accent-phi)"
        strokeWidth="1.5"
        opacity="0.38"
        pathLength={100}
        strokeDasharray="100"
      />
      <line
        x1="178"
        y1="36"
        x2="222"
        y2="36"
        stroke="var(--accent-phi)"
        strokeWidth="1.2"
        opacity="0.34"
      />
      <line
        x1="178"
        y1="364"
        x2="222"
        y2="364"
        stroke="var(--accent-phi)"
        strokeWidth="1.2"
        opacity="0.34"
      />
      <line
        x1="52"
        y1="200"
        x2="348"
        y2="200"
        stroke="var(--ink-primary)"
        strokeWidth="0.7"
        opacity="0.12"
      />
      {PHI_TICKS.map((tick, idx) => (
        <line
          key={idx}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke={tick.major ? "var(--accent-phi)" : "var(--ink-muted)"}
          strokeWidth={tick.major ? "1.1" : "0.7"}
          opacity={tick.major ? "0.42" : "0.22"}
        />
      ))}
      <text
        x="200"
        y="224"
        textAnchor="middle"
        fill="var(--accent-phi)"
        fontSize="82"
        fontWeight="400"
        opacity="0.22"
        fontFamily="EB Garamond, Georgia, serif"
      >
        Φ
      </text>
      <text
        x="200"
        y="386"
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="9.5"
        opacity="0.45"
        fontFamily="Geist Mono, monospace"
      >
        Φ · 1.618033
      </text>
    </>
  )
}

export function HeroSacredBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[760px] overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1280 760"
        preserveAspectRatio="xMidYMin slice"
        className="h-full w-full"
      >
        <g stroke="var(--ink-primary)" fill="none" className="opacity-[0.08] dark:opacity-[0.12]">
          <rect x="64" y="48" width="618" height="382" strokeWidth="0.7" data-hero-phi-draw pathLength={100} strokeDasharray="100" />
          <line x1="446" y1="48" x2="446" y2="430" strokeWidth="0.7" data-hero-phi-draw pathLength={100} strokeDasharray="100" />
          <line x1="446" y1="284" x2="682" y2="284" strokeWidth="0.7" data-hero-phi-draw pathLength={100} strokeDasharray="100" />
          <line x1="536" y1="284" x2="536" y2="430" strokeWidth="0.7" data-hero-phi-draw pathLength={100} strokeDasharray="100" />
          <line x1="446" y1="340" x2="536" y2="340" strokeWidth="0.7" data-hero-phi-draw pathLength={100} strokeDasharray="100" />
        </g>

        <path
          data-hero-phi-draw
          data-geo-spiral-scrub
          d="M 64 430 A 382 382 0 0 1 446 48 A 236 236 0 0 1 682 284 A 146 146 0 0 1 536 430 A 90 90 0 0 1 446 340 A 56 56 0 0 1 502 284 A 34 34 0 0 1 536 318"
          fill="none"
          stroke="var(--accent-phi)"
          strokeWidth="1.1"
          className="opacity-[0.14] dark:opacity-[0.2]"
          pathLength={100}
          strokeDasharray="100"
        />

        <text
          x="1220"
          y="724"
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize="10"
          className="hidden opacity-[0.26] dark:opacity-[0.32] lg:block"
          fontFamily="Geist Mono, monospace"
        >
          Φ 1.61803398875 · 0.618 · 0.382
        </text>
      </svg>

      <svg
        viewBox="0 0 400 400"
        data-geo-rotate-scroll
        className="pointer-events-none absolute -top-12 -right-16 h-[340px] w-[340px] opacity-55 dark:opacity-65 sm:h-[440px] sm:w-[440px] lg:right-4"
      >
        <PhiGeometryContent dataAttr="hero" />
      </svg>
    </div>
  )
}

export function SacredSectionDivider({
  roman,
  label,
  formula = "0.236 · 0.382 · 0.500 · 0.618 · 0.786 · Φ"
}: SacredSectionDividerProps) {
  return (
    <div className="mb-10 select-none sm:mb-12" aria-hidden="true">
      <div className="flex items-center gap-4">
        <div className="flex shrink-0 items-center gap-2.5">
          <svg
            viewBox="0 0 36 36"
            className="h-7 w-7 shrink-0"
            data-geo-scroll-spin
          >
            <circle
              data-scroll-svg-draw
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="0.9"
              pathLength={100}
              strokeDasharray="100"
            />
            <circle
              data-scroll-svg-draw
              cx="18"
              cy="18"
              r="8.6"
              fill="none"
              stroke="var(--accent-phi)"
              strokeWidth="1.15"
              pathLength={100}
              strokeDasharray="100"
            />
            <line
              x1="18"
              y1="2"
              x2="18"
              y2="34"
              stroke="var(--accent-phi)"
              strokeWidth="1"
              opacity="0.72"
            />
          </svg>
          <span className="font-editorial text-sm font-semibold tracking-[0.14em] text-[var(--ink-primary)] uppercase [word-spacing:0.25em]">
            {roman}
          </span>
          <span className="font-mono-num text-[11px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
            · {label}
          </span>
        </div>

        <div className="relative h-px flex-1 bg-[var(--border-subtle)]">
          <div
            data-scroll-rule
            className="absolute inset-0 bg-[var(--ink-primary)] opacity-35"
          />
        </div>

        <span className="font-mono-num hidden shrink-0 text-[10px] tracking-wider text-[var(--ink-muted)] md:inline">
          {formula}
        </span>
      </div>
    </div>
  )
}

export function PhiSacredMedallion({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      aria-hidden="true"
      className={className}
      data-geo-rotate-scroll
    >
      <PhiGeometryContent dataAttr="crop" />
    </svg>
  )
}

interface LiveCycleTimelineSvgProps {
  labels: readonly [string, string, string, string]
}

export function LiveCycleTimelineSvg({ labels }: LiveCycleTimelineSvgProps) {
  const nodes = [
    { x: 36, roman: "I", label: labels[0], active: false },
    { x: 146, roman: "II", label: labels[1], active: true },
    { x: 256, roman: "III", label: labels[2], active: false },
    { x: 364, roman: "IV", label: labels[3], active: false }
  ]

  return (
    <svg
      viewBox="0 0 400 84"
      aria-hidden="true"
      className="h-auto w-full select-none"
    >
      <path
        d="M 36 42 Q 91 8 146 42 T 256 42 T 364 42"
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="1.2"
      />
      <path
        d="M 36 42 Q 91 74 146 42 T 256 42 T 364 42"
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="1"
        strokeDasharray="2 4"
      />
      <path
        d="M 36 42 Q 91 8 146 42 T 256 42 T 364 42"
        fill="none"
        stroke="var(--accent-phi)"
        strokeWidth="1.6"
        className="phark-signal-line-phi"
      />
      <line
        x1="20"
        y1="42"
        x2="380"
        y2="42"
        stroke="var(--border-strong)"
        strokeWidth="0.7"
        opacity="0.45"
      />
      {Array.from({ length: 19 }, (_, idx) => {
        const tx = 36 + idx * 18.2
        return (
          <line
            key={idx}
            x1={tx}
            y1={idx % 3 === 0 ? 37 : 39.5}
            x2={tx}
            y2={idx % 3 === 0 ? 47 : 44.5}
            stroke="var(--ink-muted)"
            strokeWidth="0.8"
            opacity="0.4"
          />
        )
      })}
      {nodes.map((node) => (
        <g key={node.roman}>
          <circle
            cx={node.x}
            cy="42"
            r={node.active ? 11 : 8.5}
            fill="var(--bg-surface)"
            stroke={node.active ? "var(--accent-phi)" : "var(--border-strong)"}
            strokeWidth={node.active ? "1.6" : "1.1"}
          />
          {node.active ? (
            <circle
              cx={node.x}
              cy="42"
              r="16"
              fill="none"
              stroke="var(--accent-phi)"
              strokeWidth="0.8"
              strokeDasharray="2 3"
              opacity="0.55"
            />
          ) : null}
          <text
            x={node.x}
            y="45.5"
            textAnchor="middle"
            fill={node.active ? "var(--accent-phi)" : "var(--ink-primary)"}
            fontSize="8.5"
            fontWeight="600"
            fontFamily="EB Garamond, Georgia, serif"
          >
            {node.roman}
          </text>
          <text
            x={node.x}
            y="74"
            textAnchor="middle"
            fill={node.active ? "var(--ink-primary)" : "var(--ink-muted)"}
            fontSize="8.5"
            fontFamily="Geist Mono, monospace"
          >
            {node.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
