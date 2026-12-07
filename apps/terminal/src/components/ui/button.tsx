import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,opacity,transform] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:opacity-90",
        phi: "bg-[var(--accent-phi-soft)] text-[var(--accent-phi)] border border-[var(--border-strong)] hover:opacity-90",
        outline:
          "border border-border bg-card text-foreground hover:border-[var(--border-strong)] hover:bg-muted/60",
        secondary:
          "border border-border bg-secondary text-secondary-foreground hover:border-[var(--border-strong)]",
        ghost: "text-[var(--ink-secondary)] hover:bg-muted/70 hover:text-foreground",
        destructive: "bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)] border border-[var(--semantic-loss)]/30 hover:opacity-90"
      },
      size: {
        xs: "min-h-9 px-2.5 text-[11px] sm:min-h-7",
        sm: "min-h-9 px-2.5 text-xs sm:h-7 sm:min-h-7",
        default: "min-h-9 px-3 text-xs sm:h-8 sm:min-h-8",
        lg: "h-9 px-4 text-sm",
        icon: "size-9 sm:size-8",
        "icon-sm": "size-9 sm:size-7",
        "icon-xs": "size-9 sm:size-7"
      }
    },
    defaultVariants: {
      variant: "secondary",
      size: "default"
    }
  }
)

function Button({
  className,
  variant = "secondary",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
