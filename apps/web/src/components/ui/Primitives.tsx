import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes
} from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"
import { playSound } from "@/lib/soundEffects"
import { DotPattern, MagicCard } from "../magic/MagicPrimitives"
import { Button as ShadcnButton } from "./button"
import { Card as ShadcnCard } from "./card"
import { Badge as ShadcnBadge } from "./badge"
import { Input as ShadcnInput } from "./input"
import { Textarea as ShadcnTextarea } from "./textarea"
import {
  Select as ShadcnSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "./select"
import { Checkbox as ShadcnCheckbox } from "./checkbox"
import { Switch as ShadcnSwitch } from "./switch"
import { Slider as ShadcnSlider } from "./slider"
import { Label as ShadcnLabel } from "./label"
import { Skeleton } from "./skeleton"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "./sheet"

export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from "./table"
export { Separator } from "./separator"
export { DateTimePicker } from "./DateTimePicker"
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs"

export function Card({
  children,
  magic = false,
  gradientTone = "ink",
  className
}: {
  children: ReactNode
  magic?: boolean
  gradientTone?: "ink" | "phi" | "profit" | "loss"
  className?: string
}) {
  if (magic) {
    return (
      <MagicCard gradientTone={gradientTone} className={cn("p-5 sm:p-6", className)}>
        {children}
      </MagicCard>
    )
  }

  return (
    <ShadcnCard
      className={cn(
        "gap-0 rounded-2xl border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-none sm:p-6",
        className
      )}
    >
      {children}
    </ShadcnCard>
  )
}

export function CardHeader({
  title,
  description,
  eyebrow,
  action,
  className
}: {
  title: string
  description?: string
  eyebrow?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="font-mono-num text-[11px] font-medium tracking-[0.12em] text-[var(--accent-phi)] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="phark-heading-sans mt-0.5 text-lg font-semibold text-[var(--ink-primary)] sm:text-xl">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function Button({
  variant = "primary",
  size = "md",
  asChild = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: "sm" | "md" | "lg"
  asChild?: boolean
}) {
  const variantMap = {
    primary: "default",
    secondary: "outline",
    ghost: "ghost",
    danger: "destructive"
  } as const

  const sizeClasses = {
    sm: "h-9 px-3.5 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm"
  }

  return (
    <ShadcnButton
      variant={variantMap[variant]}
      asChild={asChild}
      className={cn(
        "rounded-lg font-medium active:scale-[0.985]",
        variant === "secondary" &&
          "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70",
        sizeClasses[size],
        className
      )}
      {...props}
    />
  )
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  compact = false,
  tabClassName
}: {
  layoutId?: string
  value: T
  onChange: (next: T) => void
  options: { value: T; label: string }[]
  ariaLabel?: string
  compact?: boolean
  tabClassName?: string
}) {
  const reduced = useReducedMotion()
  const listRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const prevValueRef = useRef<T>(value)
  const [indicator, setIndicator] = useState<{
    left: number
    width: number
    animate: boolean
  } | null>(null)

  const optionsSignature = options.map((o) => `${o.value}:${o.label}`).join("|")

  const measure = useCallback(
    (animate: boolean) => {
      const activeBtn = buttonRefs.current[value]
      if (!activeBtn) {
        setIndicator(null)
        return
      }
      setIndicator({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        animate: animate && !reduced
      })
    },
    [value, reduced]
  )

  useLayoutEffect(() => {
    const valueChanged = prevValueRef.current !== value
    prevValueRef.current = value
    measure(valueChanged)
  }, [value, optionsSignature, compact, measure])

  useEffect(() => {
    const el = listRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => measure(false))
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className="relative inline-flex max-w-full items-center overflow-x-auto overflow-y-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {indicator ? (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            width: `${indicator.width}px`
          }}
          className={cn(
            "pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-[6px] bg-[var(--ink-primary)]",
            indicator.animate
              ? "transition-[transform,width] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              : "transition-none"
          )}
        />
      ) : null}
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            ref={(node) => {
              buttonRefs.current[opt.value] = node
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (opt.value !== value) playSound("tick")
              onChange(opt.value)
            }}
            className={cn(
              "relative z-10 shrink-0 whitespace-nowrap rounded-[6px] font-medium transition-colors duration-100",
              compact ? "h-7 px-2.5 text-xs" : "h-8.5 px-3 text-xs sm:px-3.5",
              tabClassName,
              active
                ? "text-[var(--bg-canvas)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            )}
          >
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Input({
  className,
  prefix,
  suffix,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> & {
  prefix?: ReactNode
  suffix?: ReactNode
}) {
  if (prefix || suffix) {
    return (
      <div
        className={cn(
          "flex h-10 w-full min-w-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 transition-all duration-150 hover:border-[var(--border-strong)] focus-within:border-[var(--ink-primary)] focus-within:bg-[var(--bg-surface)] focus-within:ring-2 focus-within:ring-[var(--ink-primary)]/12",
          className
        )}
      >
        {prefix ? (
          <span className="mr-2 shrink-0 font-mono-num text-xs font-medium text-[var(--ink-muted)] select-none">
            {prefix}
          </span>
        ) : null}
        <ShadcnInput
          {...props}
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-base text-[var(--ink-primary)] shadow-none placeholder:text-[var(--ink-muted)]/75 focus-visible:ring-0 sm:text-sm dark:bg-transparent"
        />
        {suffix ? (
          <span className="ml-2 shrink-0 font-mono-num text-xs font-medium text-[var(--ink-muted)] select-none">
            {suffix}
          </span>
        ) : null}
      </div>
    )
  }

  return (
    <ShadcnInput
      {...props}
      className={cn(
        "h-10 w-full min-w-0 rounded-lg border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--ink-primary)] shadow-none placeholder:text-[var(--ink-muted)]/75 hover:border-[var(--border-strong)] focus-visible:border-[var(--ink-primary)] focus-visible:bg-[var(--bg-surface)] focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)]/12 sm:text-sm dark:bg-[var(--bg-canvas)]",
        className
      )}
    />
  )
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <ShadcnTextarea
      {...props}
      className={cn(
        "min-h-[92px] w-full rounded-lg border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-base leading-relaxed text-[var(--ink-primary)] shadow-none placeholder:text-[var(--ink-muted)]/75 hover:border-[var(--border-strong)] focus-visible:border-[var(--ink-primary)] focus-visible:bg-[var(--bg-surface)] focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)]/12 sm:text-sm dark:bg-[var(--bg-canvas)]",
        className
      )}
    />
  )
}

export interface SelectOption {
  value: string
  label: string
  description?: string
  badge?: string
}

const EMPTY_SENTINEL = "__phark_empty__"

export function Select({
  id,
  value,
  onChange,
  options,
  placeholder = "Select...",
  ariaLabel,
  size = "md",
  disabled = false,
  className
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  ariaLabel?: string
  size?: "sm" | "md"
  disabled?: boolean
  className?: string
}) {
  const mappedValue = value === "" ? EMPTY_SENTINEL : value

  return (
    <ShadcnSelect
      value={mappedValue}
      onValueChange={(next) => onChange(next === EMPTY_SENTINEL ? "" : next)}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        size={size === "sm" ? "sm" : "default"}
        className={cn(
          "w-full rounded-lg border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] shadow-none hover:border-[var(--border-strong)] focus-visible:border-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)]/15 dark:bg-[var(--bg-canvas)]",
          size === "sm" ? "h-9 text-xs" : "h-10 text-sm",
          className
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        className="z-[95] rounded-xl border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xl"
      >
        {options.map((opt) => (
          <SelectItem
            key={opt.value || EMPTY_SENTINEL}
            value={opt.value === "" ? EMPTY_SENTINEL : opt.value}
            className="cursor-pointer rounded-lg py-2 text-xs focus:bg-[var(--bg-subtle)] focus:text-[var(--ink-primary)]"
          >
            <div className="flex items-center gap-2">
              <span>{opt.label}</span>
              {opt.badge ? (
                <span className="font-mono-num rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                  {opt.badge}
                </span>
              ) : null}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </ShadcnSelect>
  )
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled = false
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
  disabled?: boolean
}) {
  return (
    <label
      className={cn(
        "group flex w-fit items-start gap-2.5 text-left select-none",
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"
      )}
    >
      <ShadcnCheckbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(state) => onChange(state === true)}
        className="mt-0.5 size-4.5 rounded-[5px] border-[var(--border-strong)] data-[state=checked]:border-[var(--ink-primary)] data-[state=checked]:bg-[var(--ink-primary)] data-[state=checked]:text-[var(--bg-canvas)]"
      />
      <span className="min-w-0">
        <span className="block text-xs font-medium text-[var(--ink-primary)]">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-[11px] text-[var(--ink-muted)]">{description}</span>
        ) : null}
      </span>
    </label>
  )
}

export function FilterPillGroup<T extends string>({
  value,
  onChange,
  options,
  className
}: {
  layoutId?: string
  value: T
  onChange: (next: T) => void
  options: { value: T; label: string }[]
  className?: string
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (opt.value !== value) playSound("tick")
              onChange(opt.value)
            }}
            className={cn(
              "h-9 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors duration-150 active:scale-[0.98]",
              active
                ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)] shadow-2xs"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export function UnderlineTabs<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  silent = false,
  className
}: {
  value: T
  onChange: (next: T) => void
  options: { value: T; label: string; prefix?: string }[]
  ariaLabel?: string
  silent?: boolean
  className?: string
}) {
  const reduced = useReducedMotion()
  const listRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const prevValueRef = useRef<T>(value)
  const [indicator, setIndicator] = useState<{
    left: number
    width: number
    animate: boolean
  } | null>(null)

  const optionsSignature = options.map((o) => `${o.value}:${o.label}`).join("|")

  const measure = useCallback(
    (animate: boolean) => {
      const activeBtn = buttonRefs.current[value]
      if (!activeBtn) {
        setIndicator(null)
        return
      }
      setIndicator({
        left: activeBtn.offsetLeft + 4,
        width: Math.max(0, activeBtn.offsetWidth - 8),
        animate: animate && !reduced
      })
    },
    [value, reduced]
  )

  useLayoutEffect(() => {
    const valueChanged = prevValueRef.current !== value
    prevValueRef.current = value
    measure(valueChanged)
  }, [value, optionsSignature, measure])

  useEffect(() => {
    const el = listRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => measure(false))
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn("relative inline-flex flex-wrap items-center gap-1", className)}
    >
      {indicator ? (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            width: `${indicator.width}px`
          }}
          className={cn(
            "pointer-events-none absolute bottom-0 left-0 h-[1.5px] bg-[var(--accent-phi)]",
            indicator.animate
              ? "transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              : "transition-none"
          )}
        />
      ) : null}
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            ref={(node) => {
              buttonRefs.current[opt.value] = node
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (!silent && opt.value !== value) playSound("tick")
              onChange(opt.value)
            }}
            className={cn(
              "relative inline-flex min-h-[36px] whitespace-nowrap items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-[30px]",
              active
                ? "text-[var(--ink-primary)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            )}
          >
            {opt.prefix ? (
              <span
                aria-hidden="true"
                className={cn(
                  "font-mono-num",
                  active ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"
                )}
              >
                {opt.prefix}
              </span>
            ) : null}
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  inline = false
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  inline?: boolean
}) {
  return (
    <label
      className={cn(
        "flex items-center justify-between text-left select-none",
        inline ? "w-fit gap-2.5" : "w-full gap-4",
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"
      )}
    >
      <span className="min-w-0">
        <span className="block text-xs font-medium text-[var(--ink-primary)]">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--ink-muted)]">
            {description}
          </span>
        ) : null}
      </span>
      <ShadcnSwitch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="h-6 w-10 data-[state=checked]:bg-[var(--ink-primary)] data-[state=unchecked]:bg-[var(--border-subtle)]"
      />
    </label>
  )
}

export function RangeSlider({
  value,
  min,
  max,
  step = 0.01,
  ariaLabel,
  onChange,
  className
}: {
  value: number
  min: number
  max: number
  step?: number
  ariaLabel?: string
  onChange: (value: number) => void
  className?: string
}) {
  return (
    <ShadcnSlider
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={[value]}
      onValueChange={(vals) => {
        if (vals[0] !== undefined) onChange(vals[0])
      }}
      className={cn("w-full", className)}
    />
  )
}

export function Field({
  label,
  htmlFor,
  hint,
  meta,
  required,
  children
}: {
  label: string
  htmlFor?: string
  hint?: string
  meta?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <ShadcnLabel
          htmlFor={htmlFor}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)]"
        >
          <span>{label}</span>
          {required ? (
            <span aria-hidden="true" className="text-[var(--accent-phi)]">
              *
            </span>
          ) : null}
        </ShadcnLabel>
        {meta ? (
          <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">{meta}</span>
        ) : null}
      </div>
      {children}
      {hint ? <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{hint}</p> : null}
    </div>
  )
}

export function Badge({
  tone = "neutral",
  children,
  className
}: {
  tone?: "neutral" | "ink" | "phi" | "profit" | "loss"
  children: ReactNode
  className?: string
}) {
  const tones = {
    neutral: "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
    ink: "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]",
    phi: "border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]",
    profit: "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]",
    loss: "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
  }

  return (
    <ShadcnBadge
      variant="outline"
      className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", tones[tone], className)}
    >
      {children}
    </ShadcnBadge>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-xl"
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  maxWidth?: string
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <DialogContent
        className={cn(
          "flex max-h-[min(86dvh,calc(100dvh-2rem))] w-full flex-col gap-0 overflow-hidden rounded-2xl border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 text-[var(--ink-primary)] sm:max-w-xl",
          maxWidth
        )}
      >
        <DialogHeader className="shrink-0 border-b border-[var(--border-subtle)] px-5 py-4 pr-12 text-left sm:px-6">
          <DialogTitle className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)] sm:text-xl">
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function SlideOver({
  open,
  onClose,
  title,
  children
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col gap-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 text-[var(--ink-primary)] sm:max-w-lg"
      >
        <SheetHeader className="border-b border-[var(--border-subtle)] px-6 py-4 text-left">
          <SheetTitle className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
            {title}
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </SheetContent>
    </Sheet>
  )
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="relative flex flex-col items-start justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8">
      <DotPattern
        width={20}
        height={20}
        cr={1}
        className="opacity-55 [mask-image:radial-gradient(ellipse_at_right,black_10%,transparent_75%)]"
      />
      <div className="relative z-10">
        <h3 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
          {title}
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
          {description}
        </p>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  retryLabel
}: {
  message: string
  onRetry?: () => void
  retryLabel: string
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] p-5"
    >
      <p className="text-sm font-medium text-[var(--semantic-loss)]">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function SkeletonRows({ rows = 4, label }: { rows?: number; label: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton
          key={idx}
          className="h-14 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
        />
      ))}
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  loading = false,
  onConfirm,
  onCancel
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="sm:max-w-md">
      <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{description}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button type="button" variant="danger" onClick={onConfirm} disabled={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
