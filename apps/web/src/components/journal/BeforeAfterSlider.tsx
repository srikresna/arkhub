import { useRef, useState } from "react"
import { ArrowsLeftRight } from "@phosphor-icons/react"
import type { Locale } from "@phark/shared"
import { cn } from "../../lib/cn"

interface SliderChartOption {
  url: string
  label: string
}

export function BeforeAfterSlider({
  locale,
  beforeCharts,
  afterCharts,
  beforeHeading,
  afterHeading
}: {
  locale: Locale
  beforeCharts: SliderChartOption[]
  afterCharts: SliderChartOption[]
  beforeHeading?: string
  afterHeading?: string
}) {
  const isId = locale === "id"
  const [beforeIdx, setBeforeIdx] = useState(0)
  const [afterIdx, setAfterIdx] = useState(0)
  const [splitPct, setSplitPct] = useState(50)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)

  if (beforeCharts.length === 0 || afterCharts.length === 0) return null

  const safeBeforeIdx = Math.min(beforeIdx, beforeCharts.length - 1)
  const safeAfterIdx = Math.min(afterIdx, afterCharts.length - 1)
  const activeBefore = beforeCharts[safeBeforeIdx]!
  const activeAfter = afterCharts[safeAfterIdx]!

  const updateFromClientX = (clientX: number) => {
    const el = frameRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplitPct(Math.max(4, Math.min(96, pct)))
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {beforeHeading ?? (isId ? "BEFORE (DAILY PLAN)" : "BEFORE (DAILY PLAN)")}
          </span>
          {beforeCharts.length > 1
            ? beforeCharts.map((c, idx) => (
                <button
                  key={`b-${idx}`}
                  type="button"
                  onClick={() => setBeforeIdx(idx)}
                  className={cn(
                    "font-mono-num rounded-sm border px-1.5 py-0.5 text-[10px]",
                    idx === safeBeforeIdx
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
                  )}
                >
                  {c.label}
                </button>
              ))
            : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {afterHeading ?? (isId ? "AFTER (EKSEKUSI)" : "AFTER (EXECUTION)")}
          </span>
          {afterCharts.length > 1
            ? afterCharts.map((c, idx) => (
                <button
                  key={`a-${idx}`}
                  type="button"
                  onClick={() => setAfterIdx(idx)}
                  className={cn(
                    "font-mono-num rounded-sm border px-1.5 py-0.5 text-[10px]",
                    idx === safeAfterIdx
                      ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                      : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
                  )}
                >
                  {c.label}
                </button>
              ))
            : null}
        </div>
      </div>

      <div
        ref={frameRef}
        onPointerDown={(e) => {
          draggingRef.current = true
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          updateFromClientX(e.clientX)
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return
          updateFromClientX(e.clientX)
        }}
        onPointerUp={() => {
          draggingRef.current = false
        }}
        onPointerCancel={() => {
          draggingRef.current = false
        }}
        className="relative aspect-[16/9] w-full cursor-ew-resize overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[#0b0b0d] select-none touch-none"
      >
        <img
          src={activeAfter.url}
          alt={activeAfter.label}
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
        />

        <div
          className="absolute inset-0 overflow-hidden bg-[#0b0b0d]"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <img
            src={activeBefore.url}
            alt={activeBefore.label}
            draggable={false}
            className="h-full w-full object-contain"
          />
        </div>

        <span className="font-mono-num pointer-events-none absolute top-3 left-3 max-w-[44%] truncate rounded-sm bg-black/75 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#F4F3EF] uppercase">
          BEFORE · {activeBefore.label}
        </span>
        <span className="font-mono-num pointer-events-none absolute top-3 right-3 max-w-[44%] truncate rounded-sm bg-black/75 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#D4B26A] uppercase">
          AFTER · {activeAfter.label}
        </span>

        <div
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--accent-phi)] shadow-[0_0_8px_rgba(0,0,0,0.6)]"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--accent-phi)] bg-[var(--bg-surface)] text-[var(--accent-phi)] shadow-md">
            <ArrowsLeftRight size={15} aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">BEFORE</span>
        <input
          type="range"
          min={4}
          max={96}
          value={Math.round(splitPct)}
          onChange={(e) => setSplitPct(Number(e.target.value))}
          aria-label={isId ? "Geser perbandingan Before dan After" : "Slide Before vs After comparison"}
          className="h-1.5 flex-1 cursor-pointer accent-[var(--accent-phi)]"
        />
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">AFTER</span>
      </div>
    </div>
  )
}
