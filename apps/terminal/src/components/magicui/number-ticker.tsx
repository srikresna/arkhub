import { useEffect, useRef, type ComponentPropsWithoutRef } from "react"
import { useMotionValue, useReducedMotion, useSpring } from "motion/react"
import { cn } from "@/lib/utils"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  readonly value: number
  readonly decimalPlaces?: number
  readonly prefix?: string
  readonly suffix?: string
  readonly signed?: boolean
}

function formatTickerValue(
  val: number,
  decimalPlaces: number,
  prefix: string,
  suffix: string,
  signed: boolean
): string {
  const sign = signed && val > 0 ? "+" : ""
  const formatted = Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces
  }).format(Number(val.toFixed(decimalPlaces)))
  return `${prefix}${sign}${formatted}${suffix}`
}

export function NumberTicker({
  value,
  decimalPlaces = 2,
  prefix = "",
  suffix = "",
  signed = false,
  className,
  ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const prefersReducedMotion = useReducedMotion()
  const motionValue = useMotionValue(value)
  const springValue = useSpring(motionValue, {
    damping: 38,
    stiffness: 220,
    mass: 0.6
  })

  useEffect(() => {
    if (prefersReducedMotion) {
      if (ref.current && Number.isFinite(value)) {
        ref.current.textContent = formatTickerValue(value, decimalPlaces, prefix, suffix, signed)
      }
      return
    }
    motionValue.set(value)
  }, [motionValue, value, prefersReducedMotion, decimalPlaces, prefix, suffix, signed])

  useEffect(() => {
    if (prefersReducedMotion) return
    return springValue.on("change", (latest) => {
      if (!ref.current || !Number.isFinite(latest)) return
      ref.current.textContent = formatTickerValue(latest, decimalPlaces, prefix, suffix, signed)
    })
  }, [springValue, decimalPlaces, prefix, suffix, signed, prefersReducedMotion])

  const initialText = formatTickerValue(value, decimalPlaces, prefix, suffix, signed)

  return (
    <span ref={ref} className={cn("font-mono-num inline-block tabular-nums", className)} {...props}>
      {initialText}
    </span>
  )
}
