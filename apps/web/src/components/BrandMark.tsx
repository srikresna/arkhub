import { useApp } from "../lib/context"
import { cn } from "../lib/cn"

export function BrandMark({
  variant = "wordmark",
  className
}: {
  variant?: "wordmark" | "mark"
  className?: string
}) {
  const { theme } = useApp()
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
      width={variant === "mark" ? 40 : 108}
      height={variant === "mark" ? 36 : 26}
      className={cn(
        "block object-contain select-none",
        className
      )}
    />
  )
}
