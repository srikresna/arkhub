import { cn } from "@/lib/utils"

interface BrandMarkProps {
  readonly variant?: "wordmark" | "mark"
  readonly className?: string
}

export function BrandMark({ variant = "wordmark", className }: BrandMarkProps) {
  const lightSrc = variant === "mark" ? "/brand/phark-light-mark.png" : "/brand/phark-light-wordmark.png"
  const darkSrc = variant === "mark" ? "/brand/phark-dark-mark.png" : "/brand/phark-dark-wordmark.png"
  const width = variant === "mark" ? 32 : 96
  const height = variant === "mark" ? 28 : 24

  return (
    <span className="inline-flex shrink-0 items-center">
      <img
        src={lightSrc}
        alt="ΦARK"
        width={width}
        height={height}
        className={cn("block object-contain select-none dark:hidden", className)}
      />
      <img
        src={darkSrc}
        alt="ΦARK"
        width={width}
        height={height}
        className={cn("hidden object-contain select-none dark:block", className)}
      />
    </span>
  )
}
