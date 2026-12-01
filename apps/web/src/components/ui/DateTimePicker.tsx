import { useEffect, useMemo, useRef, useState } from "react"
import { CalendarBlank, CaretDown, CaretLeft, CaretRight, Clock, X } from "@phosphor-icons/react"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { cn } from "@/lib/utils"

export interface DateTimePickerProps {
  id?: string
  value: string
  onChange: (isoOrEmpty: string) => void
  locale?: "id" | "en"
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

const WEEKDAYS_ID = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
const WEEKDAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
const QUICK_TIMES = [
  { h: 19, m: 0, label: "19:00" },
  { h: 20, m: 0, label: "20:00" },
  { h: 21, m: 0, label: "21:00" },
  { h: 22, m: 0, label: "22:00" }
]

function parseValidDate(raw: string): Date | null {
  if (!raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d
}

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function buildMonthGrid(year: number, month: number): { date: Date; inMonth: boolean }[] {
  const firstOfMonth = new Date(year, month, 1)
  const mondayBasedStart = (firstOfMonth.getDay() + 6) % 7
  const gridStart = new Date(year, month, 1 - mondayBasedStart)
  return Array.from({ length: 42 }, (_, idx) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + idx
    )
    return { date, inMonth: date.getMonth() === month }
  })
}

export function DateTimePicker({
  id,
  value,
  onChange,
  locale = "id",
  placeholder,
  required,
  disabled,
  className
}: DateTimePickerProps) {
  const isId = locale === "id"
  const parsed = useMemo(() => parseValidDate(value), [value])
  const today = useMemo(() => new Date(), [])

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(() => (parsed ?? today).getFullYear())
  const [viewMonth, setViewMonth] = useState(() => (parsed ?? today).getMonth())
  const hourListRef = useRef<HTMLDivElement | null>(null)
  const minuteListRef = useRef<HTMLDivElement | null>(null)

  const selectedHour = parsed ? parsed.getHours() : 20
  const selectedMinute = parsed ? parsed.getMinutes() : 0

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      if (hourListRef.current) {
        hourListRef.current.scrollTop = Math.max(0, selectedHour * 26 - 64)
      }
      if (minuteListRef.current) {
        const minIdx = Math.max(0, MINUTES.indexOf(selectedMinute))
        minuteListRef.current.scrollTop = Math.max(0, minIdx * 26 - 64)
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open, selectedHour, selectedMinute])

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])

  const monthHeading = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString(isId ? "id-ID" : "en-US", {
      month: "long",
      year: "numeric"
    })
  }, [viewYear, viewMonth, isId])

  const formattedDisplay = useMemo(() => {
    if (!parsed) return ""
    const datePart = parsed.toLocaleDateString(isId ? "id-ID" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric"
    })
    return `${datePart} · ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`
  }, [parsed, isId])

  const emitDate = (year: number, month: number, day: number, hour: number, minute: number) => {
    const next = new Date(year, month, day, hour, minute, 0, 0)
    onChange(next.toISOString())
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const anchor = parsed ?? new Date()
      setViewYear(anchor.getFullYear())
      setViewMonth(anchor.getMonth())
    }
    setOpen(nextOpen)
  }

  const handleSelectDay = (date: Date) => {
    emitDate(date.getFullYear(), date.getMonth(), date.getDate(), selectedHour, selectedMinute)
    if (date.getMonth() !== viewMonth || date.getFullYear() !== viewYear) {
      setViewYear(date.getFullYear())
      setViewMonth(date.getMonth())
    }
  }

  const handleSelectHour = (h: number) => {
    const base = parsed ?? new Date()
    emitDate(base.getFullYear(), base.getMonth(), base.getDate(), h, selectedMinute)
  }

  const handleSelectMinute = (m: number) => {
    const base = parsed ?? new Date()
    emitDate(base.getFullYear(), base.getMonth(), base.getDate(), selectedHour, m)
  }

  const handleQuickDay = (offsetDays: number) => {
    const base = new Date()
    const target = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + offsetDays,
      selectedHour,
      selectedMinute,
      0,
      0
    )
    setViewYear(target.getFullYear())
    setViewMonth(target.getMonth())
    onChange(target.toISOString())
  }

  const handleQuickNow = () => {
    const now = new Date()
    const roundedMin = Math.ceil(now.getMinutes() / 5) * 5
    now.setMinutes(roundedMin, 0, 0)
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
    onChange(now.toISOString())
  }

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const weekdays = isId ? WEEKDAYS_ID : WEEKDAYS_EN

  return (
    <div className={cn("relative", className)}>
      {required ? (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      ) : null}

      <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(
              "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-left text-sm transition-colors outline-none hover:border-[var(--border-strong)] focus-visible:border-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--ink-primary)]/15 disabled:cursor-not-allowed disabled:opacity-50",
              !parsed && "text-[var(--ink-muted)]"
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <CalendarBlank
                size={16}
                className={cn(
                  "shrink-0",
                  parsed ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"
                )}
              />
              <span className="truncate font-mono-num text-[13px] font-medium">
                {formattedDisplay ||
                  placeholder ||
                  (isId ? "Pilih tanggal & jam mulai..." : "Select start date & time...")}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {parsed && !required ? (
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label="Clear date"
                  onClick={(e) => {
                    e.stopPropagation()
                    onChange("")
                  }}
                  className="rounded p-0.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <X size={13} />
                </span>
              ) : null}
              <CaretDown size={14} className="text-[var(--ink-muted)]" />
            </span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          className="w-[min(calc(100vw-2rem),436px)] overflow-hidden p-0"
        >
          <div className="grid sm:grid-cols-[1fr_156px]">
            <div className="p-3.5">
              <div className="flex items-center justify-between pb-3">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={handlePrevMonth}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <CaretLeft size={14} />
                </button>
                <span className="font-editorial text-base font-semibold capitalize text-[var(--ink-primary)]">
                  {monthHeading}
                </span>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={handleNextMonth}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <CaretRight size={14} />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 pb-1.5">
                {weekdays.map((wd) => (
                  <span
                    key={wd}
                    className="text-center font-mono-num text-[10px] font-medium tracking-wider text-[var(--ink-muted)] uppercase"
                  >
                    {wd}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {cells.map(({ date, inMonth }) => {
                  const isSelected = parsed ? isSameCalendarDay(date, parsed) : false
                  const isToday = isSameCalendarDay(date, today)
                  return (
                    <button
                      key={date.toISOString()}
                      type="button"
                      onClick={() => handleSelectDay(date)}
                      className={cn(
                        "relative flex h-8 w-full cursor-pointer items-center justify-center rounded-sm font-mono-num text-xs transition-colors",
                        isSelected
                          ? "bg-[var(--ink-primary)] font-semibold text-[var(--bg-canvas)]"
                          : inMonth
                            ? "text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                            : "text-[var(--ink-muted)]/50 hover:bg-[var(--bg-subtle)]/60"
                      )}
                    >
                      <span>{date.getDate()}</span>
                      {isToday && !isSelected ? (
                        <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[var(--accent-phi)]" />
                      ) : null}
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                <button
                  type="button"
                  onClick={() => handleQuickDay(0)}
                  className="cursor-pointer rounded-sm border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {isId ? "Hari Ini" : "Today"}
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDay(1)}
                  className="cursor-pointer rounded-sm border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {isId ? "Besok" : "Tomorrow"}
                </button>
                <button
                  type="button"
                  onClick={handleQuickNow}
                  className="cursor-pointer rounded-sm border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {isId ? "Sekarang" : "Now"}
                </button>
              </div>
            </div>

            <div className="flex flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-3 sm:border-t-0 sm:border-l">
              <div className="flex items-center justify-between pb-2.5">
                <span className="inline-flex items-center gap-1 font-mono-num text-[10px] font-medium tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                  <Clock size={12} className="text-[var(--accent-phi)]" />
                  {isId ? "Jam" : "Time"}
                </span>
                <span className="font-mono-num text-xs font-semibold text-[var(--accent-phi)]">
                  {pad2(selectedHour)}:{pad2(selectedMinute)}
                </span>
              </div>

              <div className="grid h-[184px] grid-cols-2 gap-1.5">
                <div ref={hourListRef} className="overflow-y-auto pr-0.5">
                  <p className="mb-1 text-center font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "Jam" : "Hr"}
                  </p>
                  <div className="space-y-0.5">
                    {HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleSelectHour(h)}
                        className={cn(
                          "w-full cursor-pointer rounded-sm py-1 text-center font-mono-num text-xs transition-colors",
                          selectedHour === h
                            ? "bg-[var(--ink-primary)] font-semibold text-[var(--bg-canvas)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        {pad2(h)}
                      </button>
                    ))}
                  </div>
                </div>

                <div ref={minuteListRef} className="overflow-y-auto pr-0.5">
                  <p className="mb-1 text-center font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "Mnt" : "Min"}
                  </p>
                  <div className="space-y-0.5">
                    {MINUTES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelectMinute(m)}
                        className={cn(
                          "w-full cursor-pointer rounded-sm py-1 text-center font-mono-num text-xs transition-colors",
                          selectedMinute === m
                            ? "bg-[var(--ink-primary)] font-semibold text-[var(--bg-canvas)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        {pad2(m)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1 border-t border-[var(--border-subtle)] pt-2.5">
                {QUICK_TIMES.map((qt) => (
                  <button
                    key={qt.label}
                    type="button"
                    onClick={() => {
                      const base = parsed ?? new Date()
                      emitDate(base.getFullYear(), base.getMonth(), base.getDate(), qt.h, qt.m)
                    }}
                    className={cn(
                      "cursor-pointer rounded-sm border py-1 font-mono-num text-[10px] font-medium transition-colors",
                      selectedHour === qt.h && selectedMinute === qt.m
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    {qt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2">
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {formattedDisplay || (isId ? "Belum dipilih" : "Not selected")}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-sm bg-[var(--ink-primary)] px-3 py-1 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
            >
              {isId ? "Selesai" : "Done"}
            </button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
