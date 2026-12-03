import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"

interface BrandMarkProps {
  readonly variant?: "wordmark" | "mark"
  readonly className?: string
}

export function BrandMark({ variant = "wordmark", className }: BrandMarkProps) {
  const { theme } = useTerminal()
  const src =
    variant === "mark"
      ? theme === "dark"
        ? "/brand/phark-dark-mark.png"
        : "/brand/phark-light-mark.png"
      : theme === "dark"
        ? "/brand/phark-dark-wordmark.png"
        : "/brand/phark-light-wordmark.png"

  return (
    <img
      src={src}
      alt="ΦARK"
      width={variant === "mark" ? 32 : 96}
      height={variant === "mark" ? 28 : 24}
      className={cn("block object-contain select-none", className)}
    />
  )
}
