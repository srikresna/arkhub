import type { ComponentPropsWithoutRef, CSSProperties } from "react"
import { cn } from "@/lib/utils"

interface AnimatedShinyTextProps extends ComponentPropsWithoutRef<"span"> {
  readonly shimmerWidth?: number
}

export function AnimatedShinyText({
  children,
  className,
  shimmerWidth = 90,
  ...props
}: AnimatedShinyTextProps) {
  return (
    <span
      style={{ "--shiny-width": `${shimmerWidth}px` } as CSSProperties}
      className={cn(
        "animate-shiny-text bg-linear-to-r from-[var(--accent-phi)] via-foreground to-[var(--accent-phi)] bg-[length:var(--shiny-width)_100%] bg-clip-text bg-no-repeat [background-position:0_0] text-transparent",
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
