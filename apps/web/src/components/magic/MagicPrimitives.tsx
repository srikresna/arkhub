import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { MagicCard as OfficialMagicCard } from "@/components/ui/magic-card"
import { BorderBeam as OfficialBorderBeam } from "@/components/ui/border-beam"
import { ShineBorder as OfficialShineBorder } from "@/components/ui/shine-border"
import { ShimmerButton as OfficialShimmerButton } from "@/components/ui/shimmer-button"
import { NumberTicker as OfficialNumberTicker } from "@/components/ui/number-ticker"
import { BlurFade as OfficialBlurFade } from "@/components/ui/blur-fade"
import { DotPattern as OfficialDotPattern } from "@/components/ui/dot-pattern"
import { GridPattern as OfficialGridPattern } from "@/components/ui/grid-pattern"
import { AnimatedCircularProgressBar as OfficialCircularProgress } from "@/components/ui/animated-circular-progress-bar"
import { AnimatedShinyText as OfficialShinyText } from "@/components/ui/animated-shiny-text"
import {
  AnimatedList as OfficialAnimatedList,
  AnimatedListItem
} from "@/components/ui/animated-list"
import { AnimatedThemeToggler as OfficialThemeToggler } from "@/components/ui/animated-theme-toggler"
import { playSound } from "@/lib/soundEffects"

export { OfficialDotPattern as DotPattern, OfficialGridPattern as GridPattern, AnimatedListItem }

export function AnimatedThemeToggler({
  theme,
  onToggle,
  className,
  ariaLabel
}: {
  theme: "light" | "dark"
  onToggle: () => void
  className?: string
  ariaLabel?: string
}) {
  return (
    <OfficialThemeToggler
      theme={theme}
      onThemeChange={() => {
        playSound("tick")
        onToggle()
      }}
      aria-label={ariaLabel ?? (theme === "light" ? "Switch to dark theme" : "Switch to light theme")}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] [&_svg]:size-4",
        className
      )}
    />
  )
}

export function NumberTicker({
  value,
  decimals = 2,
  prefix = "",
  suffix = "",
  className
}: {
  value: number
  decimals?: number
  prefix?: string
  suffix?: string
  className?: string
}) {
  const safeVal = Number.isFinite(value) ? value : 0
  return (
    <span className={cn("font-mono-num inline-flex items-baseline", className)}>
      {prefix ? <span className="whitespace-pre">{prefix}</span> : null}
      {safeVal === 0 ? (
        <span>{(0).toFixed(decimals)}</span>
      ) : (
        <OfficialNumberTicker
          value={safeVal}
          decimalPlaces={decimals}
          className="font-mono-num tracking-normal text-current dark:text-current"
        />
      )}
      {suffix ? <span className="whitespace-pre">{suffix}</span> : null}
    </span>
  )
}

export function BlurFade({
  children,
  delay = 0,
  yOffset = 8,
  className
}: {
  children: ReactNode
  delay?: number
  yOffset?: number
  className?: string
}) {
  return (
    <OfficialBlurFade
      delay={delay}
      duration={0.28}
      offset={yOffset}
      direction="up"
      blur="5px"
      className={className}
    >
      {children}
    </OfficialBlurFade>
  )
}

export function AnimatedShinyText({
  children,
  className
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <OfficialShinyText
      shimmerWidth={96}
      className={cn("mx-0 inline-flex items-center gap-1.5", className)}
    >
      {children}
    </OfficialShinyText>
  )
}

export function ShimmerButton({
  children,
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: "sm" | "md" | "lg"
}) {
  const sizes = {
    sm: "h-9 px-3.5 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm"
  }

  return (
    <OfficialShimmerButton
      borderRadius="10px"
      shimmerSize="1px"
      shimmerDuration="3.6s"
      background="var(--ink-primary)"
      shimmerColor="rgba(255, 255, 255, 0.28)"
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium text-[var(--bg-canvas)] border-[var(--ink-primary)] shadow-xs disabled:pointer-events-none disabled:opacity-45",
        sizes[size],
        className
      )}
      {...props}
    >
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </OfficialShimmerButton>
  )
}

export function ShineBorder({
  active = true,
  tone = "phi",
  children,
  className,
  innerClassName
}: {
  active?: boolean
  tone?: "phi" | "monochrome" | "profit" | "loss"
  children: ReactNode
  className?: string
  innerClassName?: string
}) {
  const colors: Record<typeof tone, string[]> = {
    phi: ["#785616", "#d4b26a", "#8a8984"],
    monochrome: ["#0b0b0c", "#8a8984", "#dfddd7"],
    profit: ["#146c43", "#34d399", "#8a8984"],
    loss: ["#b42318", "#f87171", "#8a8984"]
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]",
        className
      )}
    >
      {active ? (
        <OfficialShineBorder
          borderWidth={1.5}
          duration={11}
          shineColor={colors[tone]}
        />
      ) : null}
      <div className={cn("relative z-10", innerClassName)}>{children}</div>
    </div>
  )
}

export function BorderBeam({
  active = true,
  tone = "live",
  children,
  className
}: {
  active?: boolean
  tone?: "live" | "phi" | "monochrome"
  children: ReactNode
  className?: string
}) {
  const pair =
    tone === "live"
      ? { from: "#b42318", to: "#f87171" }
      : tone === "phi"
        ? { from: "#785616", to: "#d4b26a" }
        : { from: "#0b0b0c", to: "#8a8984" }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]",
        className
      )}
    >
      {children}
      {active ? (
        <OfficialBorderBeam
          size={110}
          duration={7}
          borderWidth={1.5}
          colorFrom={pair.from}
          colorTo={pair.to}
        />
      ) : null}
    </div>
  )
}

const MAGIC_CARD_GRID_TOKEN =
  /^(?:[a-z0-9-]+:)*(?:col-span-|row-span-|col-start-|col-end-|row-start-|row-end-)/

const MAGIC_CARD_CONTENT_TOKEN =
  /^(?:[a-z0-9-]+:)*(?:p|px|py|pt|pb|pl|pr|ps|pe|space-x|space-y|divide|gap|gap-x|gap-y|grid-cols|grid-rows|auto-cols|auto-rows|grid-flow|items|justify|content|place)-|^(?:[a-z0-9-]+:)*(?:flex|inline-flex|flex-col|flex-row|flex-col-reverse|flex-row-reverse|flex-wrap|flex-nowrap|grid|inline-grid|divide-x|divide-y)$/

export function MagicCard({
  children,
  gradientTone = "ink",
  className
}: {
  children: ReactNode
  gradientTone?: "ink" | "phi" | "profit" | "loss"
  className?: string
}) {
  const palette =
    gradientTone === "phi"
      ? { from: "#d4b26a", to: "#785616", color: "rgba(120, 86, 22, 0.08)" }
      : gradientTone === "profit"
        ? { from: "#34d399", to: "#146c43", color: "rgba(20, 108, 67, 0.08)" }
        : gradientTone === "loss"
          ? { from: "#f87171", to: "#b42318", color: "rgba(180, 35, 24, 0.08)" }
          : { from: "#8a8984", to: "#4a4a4f", color: "rgba(11, 11, 12, 0.05)" }

  const tokens = className ? className.trim().split(/\s+/).filter(Boolean) : []
  const gridClasses = tokens.filter((c) => MAGIC_CARD_GRID_TOKEN.test(c))
  const contentClasses = tokens.filter((c) => !MAGIC_CARD_GRID_TOKEN.test(c) && MAGIC_CARD_CONTENT_TOKEN.test(c))
  const shellClasses = tokens.filter((c) => !MAGIC_CARD_GRID_TOKEN.test(c) && !MAGIC_CARD_CONTENT_TOKEN.test(c))

  return (
    <div className={cn("rounded-2xl", gridClasses)}>
      <OfficialMagicCard
        gradientSize={260}
        gradientFrom={palette.from}
        gradientTo={palette.to}
        gradientColor={palette.color}
        gradientOpacity={0.9}
        className={cn("h-full rounded-2xl border border-[var(--border-subtle)]", shellClasses)}
        contentClassName={cn(contentClasses)}
      >
        {children}
      </OfficialMagicCard>
    </div>
  )
}

export function AnimatedCircularProgressBar({
  value,
  max = 100,
  size = 56,
  tone = "phi",
  label,
  className
}: {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  tone?: "ink" | "phi" | "profit" | "loss"
  label?: string
  className?: string
}) {
  const primary =
    tone === "phi"
      ? "var(--accent-phi)"
      : tone === "profit"
        ? "var(--semantic-profit)"
        : tone === "loss"
          ? "var(--semantic-loss)"
          : "var(--ink-primary)"

  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <OfficialCircularProgress
        min={0}
        max={max}
        value={Math.max(0, Math.min(max, value))}
        gaugePrimaryColor={primary}
        gaugeSecondaryColor="var(--border-subtle)"
        className={cn(
          "size-full font-mono-num text-[11px] font-semibold",
          label ? "[&>span]:opacity-0" : ""
        )}
      />
      {label ? (
        <span className="font-mono-num pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-semibold text-[var(--ink-primary)]">
          {label}
        </span>
      ) : null}
    </div>
  )
}

export function BentoGrid({
  children,
  className
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn("grid gap-5 lg:grid-cols-12", className)}>{children}</div>
}

export function MagicPageHeader({
  eyebrow,
  title,
  description,
  actions,
  className
}: {
  eyebrow: string
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-5 sm:px-7 sm:py-6",
        className
      )}
    >
      <OfficialDotPattern
        width={20}
        height={20}
        cr={1}
        className="text-[var(--ink-muted)]/35 [mask-image:radial-gradient(ellipse_at_right,black_18%,transparent_76%)]"
      />
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-phi)]" aria-hidden="true" />
            <AnimatedShinyText className="font-mono-num text-[10px] font-semibold tracking-[0.14em] uppercase">
              {eyebrow}
            </AnimatedShinyText>
          </div>
          <h1 className="phark-heading-sans text-2xl font-semibold text-[var(--ink-primary)] sm:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </div>
  )
}

export function MagicStatCard({
  label,
  value,
  sublabel,
  icon,
  trailing,
  tone = "ink",
  className
}: {
  label: string
  value: ReactNode
  sublabel?: string
  icon?: ReactNode
  trailing?: ReactNode
  tone?: "ink" | "phi" | "profit" | "loss"
  className?: string
}) {
  return (
    <MagicCard gradientTone={tone} className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {icon ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                {icon}
              </span>
            ) : null}
            <p className="text-xs font-medium text-[var(--ink-muted)]">{label}</p>
          </div>
          <div className="mt-3 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
            {value}
          </div>
          {sublabel ? (
            <p className="mt-1.5 font-mono-num text-[11px] text-[var(--ink-muted)]">{sublabel}</p>
          ) : null}
        </div>
        {trailing ? <div className="shrink-0">{trailing}</div> : null}
      </div>
    </MagicCard>
  )
}

export function AnimatedList({
  items,
  renderItem,
  className
}: {
  items: { id: string }[]
  renderItem: (item: any, index: number) => ReactNode
  className?: string
}) {
  return (
    <OfficialAnimatedList delay={120} className={cn("items-stretch gap-2.5", className)}>
      {items.map((item, idx) => (
        <div key={item.id} className="w-full">
          {renderItem(item, idx)}
        </div>
      ))}
    </OfficialAnimatedList>
  )
}
