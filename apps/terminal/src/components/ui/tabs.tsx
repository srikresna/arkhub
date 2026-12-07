import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation={orientation}
      className={cn("flex flex-col gap-3", className)}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "inline-flex items-center gap-0.5 text-[var(--ink-muted)]",
  {
    variants: {
      variant: {
        default: "rounded-[4px] border border-border bg-secondary p-0.5",
        line: "border-b border-border bg-transparent gap-1 pb-0"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[3px] px-2.5 py-1 text-xs font-medium whitespace-nowrap text-[var(--ink-secondary)] transition-[color,background-color,border-color] duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] disabled:pointer-events-none disabled:opacity-45",
        "data-[state=active]:bg-card data-[state=active]:text-[var(--accent-phi)] data-[state=active]:shadow-xs",
        "[[data-variant=line]_&]:rounded-none [[data-variant=line]_&]:border-b-2 [[data-variant=line]_&]:border-transparent [[data-variant=line]_&]:bg-transparent [[data-variant=line]_&]:pb-2 [[data-variant=line]_&]:shadow-none [[data-variant=line]_&]:data-[state=active]:border-[var(--accent-phi)] [[data-variant=line]_&]:data-[state=active]:bg-transparent",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
