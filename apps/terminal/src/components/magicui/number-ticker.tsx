import { useEffect, useRef, type ComponentPropsWithoutRef } from "react"
import { useMotionValue, useSpring } from "motion/react"
import { cn } from "@/lib/utils"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  readonly value: number
  readonly decimalPlaces?: number
  readonly prefix?: string
  readonly suffix?: string
  readonly signed?: boolean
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
  const motionValue = useMotionValue(value)
  const springValue = useSpring(motionValue, {
    damping: 38,
    stiffness: 220,
    mass: 0.6
  })

  useEffect(() => {
    motionValue.set(value)
  }, [motionValue, value])

  useEffect(
    () =>
      springValue.on("change", (latest) => {
        if (!ref.current || !Number.isFinite(latest)) return
        const sign = signed && latest > 0 ? "+" : ""
        const formatted = Intl.NumberFormat("en-US", {
          minimumFractionDigits: decimalPlaces,
          maximumFractionDigits: decimalPlaces
        }).format(Number(latest.toFixed(decimalPlaces)))
        ref.current.textContent = `${prefix}${sign}${formatted}${suffix}`
      }),
    [springValue, decimalPlaces, prefix, suffix, signed]
  )

  const initialSign = signed && value > 0 ? "+" : ""
  const initialText = `${prefix}${initialSign}${Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces
  }).format(Number(value.toFixed(decimalPlaces)))}${suffix}`

  return (
    <span ref={ref} className={cn("font-mono-num inline-block tabular-nums", className)} {...props}>
      {initialText}
    </span>
  )
}
