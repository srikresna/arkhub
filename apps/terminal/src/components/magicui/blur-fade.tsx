import type { ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

interface BlurFadeProps {
  readonly children: ReactNode
  readonly className?: string
  readonly delay?: number
  readonly yOffset?: number
}

export function BlurFade({ children, className, delay = 0, yOffset = 4 }: BlurFadeProps) {
  const prefersReducedMotion = useReducedMotion()

  if (prefersReducedMotion) {
    return <div className={cn(className)}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.18,
        delay,
        ease: [0.2, 0, 0, 1]
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  )
}
