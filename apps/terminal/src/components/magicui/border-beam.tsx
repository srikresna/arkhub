import type { CSSProperties } from "react"
import { motion, type MotionStyle, type Transition } from "motion/react"
import { cn } from "@/lib/utils"

interface BorderBeamProps {
  readonly size?: number
  readonly duration?: number
  readonly delay?: number
  readonly colorFrom?: string
  readonly colorTo?: string
  readonly transition?: Transition
  readonly className?: string
  readonly style?: CSSProperties
  readonly reverse?: boolean
  readonly initialOffset?: number
  readonly borderWidth?: number
}

export function BorderBeam({
  className,
  size = 56,
  delay = 0,
  duration = 7,
  colorFrom = "var(--accent-phi)",
  colorTo = "var(--semantic-profit)",
  transition,
  style,
  reverse = false,
  initialOffset = 0,
  borderWidth = 1
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] border-(length:--border-beam-width) border-transparent mask-[linear-gradient(transparent,transparent),linear-gradient(#000,#000)] mask-intersect [mask-clip:padding-box,border-box]"
      style={{ "--border-beam-width": `${borderWidth}px` } as CSSProperties}
    >
      <motion.div
        className={cn(
          "absolute aspect-square bg-linear-to-l from-(--color-from) via-(--color-to) to-transparent",
          className
        )}
        style={
          {
            width: size,
            offsetPath: `rect(0 auto auto 0 round ${size}px)`,
            "--color-from": colorFrom,
            "--color-to": colorTo,
            ...style
          } as MotionStyle
        }
        initial={{ offsetDistance: `${initialOffset}%` }}
        animate={{
          offsetDistance: reverse
            ? [`${100 - initialOffset}%`, `${-initialOffset}%`]
            : [`${initialOffset}%`, `${100 + initialOffset}%`]
        }}
        transition={{
          repeat: Infinity,
          ease: "linear",
          duration,
          delay: -delay,
          ...transition
        }}
      />
    </div>
  )
}
