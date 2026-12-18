import type { ThemeMode } from "@phark/shared"
import { useOptionalTheme } from "../lib/context"
import { cn } from "../lib/cn"

export function BrandMark({
  variant = "wordmark",
  theme,
  className
}: {
  variant?: "wordmark" | "mark"
  theme?: ThemeMode
  className?: string
}) {
  const contextTheme = useOptionalTheme()
  const resolvedTheme = theme ?? contextTheme ?? "dark"
  const src =
    variant === "mark"
      ? resolvedTheme === "dark"
        ? "/brand/phark-dark-mark.png"
        : "/brand/phark-light-mark.png"
      : resolvedTheme === "dark"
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
