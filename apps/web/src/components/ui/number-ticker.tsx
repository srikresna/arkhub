import { useEffect, useRef, type ComponentPropsWithoutRef } from "react"
import { useMotionValue, useReducedMotion, useSpring } from "motion/react"

import { cn } from "@/lib/utils"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  value: number
  startValue?: number
  direction?: "up" | "down"
  delay?: number
  decimalPlaces?: number
}

function formatNumber(n: number, decimalPlaces: number): string {
  return Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(n.toFixed(decimalPlaces)))
}

export function NumberTicker({
  value,
  startValue = 0,
  direction = "up",
  delay = 0,
  className,
  decimalPlaces = 0,
  ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()
  const target = direction === "down" ? startValue : value
  const initial = reduced ? target : direction === "down" ? value : startValue
  const motionValue = useMotionValue(initial)
  const springValue = useSpring(motionValue, {
    damping: 32,
    stiffness: 180,
  })

  useEffect(() => {
    if (reduced) {
      motionValue.jump(target)
      if (ref.current) {
        ref.current.textContent = formatNumber(target, decimalPlaces)
      }
      return
    }

    const timer = setTimeout(() => {
      motionValue.set(target)
    }, delay * 1000)

    return () => {
      clearTimeout(timer)
    }
  }, [motionValue, reduced, delay, target, decimalPlaces])

  useEffect(
    () =>
      springValue.on("change", (latest) => {
        if (ref.current) {
          ref.current.textContent = formatNumber(latest, decimalPlaces)
        }
      }),
    [springValue, decimalPlaces]
  )

  return (
    <span
      ref={ref}
      className={cn(
        "inline-block tracking-wider text-black tabular-nums dark:text-white",
        className
      )}
      {...props}
    >
      {formatNumber(target, decimalPlaces)}
    </span>
  )
}
