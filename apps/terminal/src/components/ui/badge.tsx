import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "font-mono-num inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        phi: "border-border bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]",
        profit: "border-[var(--semantic-profit)]/30 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]",
        loss: "border-[var(--semantic-loss)]/30 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]",
        warn: "border-[var(--semantic-warn)]/30 bg-[var(--semantic-warn-soft)] text-[var(--semantic-warn)]",
        secondary: "border-border bg-secondary text-[var(--ink-secondary)]",
        outline: "border-border bg-transparent text-[var(--ink-secondary)]"
      }
    },
    defaultVariants: {
      variant: "secondary"
    }
  }
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
