import { useLayoutEffect, useRef, useState, type SVGProps } from "react"
import { createPortal } from "react-dom"

export const RECHARTS_BAR_CURSOR: SVGProps<SVGElement> = {
  fill: "var(--bg-subtle)",
  fillOpacity: 0.45,
  stroke: "var(--border-subtle)",
  strokeWidth: 1
}

export const RECHARTS_LINE_CURSOR: SVGProps<SVGElement> = {
  stroke: "var(--border-strong)",
  strokeDasharray: "3 3",
  strokeWidth: 1
}

interface TooltipEntry {
  readonly name?: string | number
  readonly dataKey?: string | number
  readonly value?: number | string | null
  readonly color?: string
  readonly stroke?: string
  readonly fill?: string
  readonly unit?: string
}

interface TooltipCoordinate {
  readonly x?: number
  readonly y?: number
}

interface ChartTooltipProps {
  readonly active?: boolean
  readonly label?: string | number
  readonly payload?: readonly TooltipEntry[]
  readonly coordinate?: TooltipCoordinate
  readonly valueFormatter?: (value: number | string, name: string) => string
  readonly labelFormatter?: (label: string | number) => string
}

export function computeClampedTooltipPosition(input: {
  readonly pointX: number
  readonly pointY: number
  readonly boxW: number
  readonly boxH: number
  readonly boundLeft: number
  readonly boundRight: number
  readonly viewportH: number
  readonly gap?: number
}): { readonly left: number; readonly top: number } {
  const gap = input.gap ?? 14
  const pad = 8
  const minLeft = input.boundLeft + pad
  const maxLeft = Math.max(minLeft, input.boundRight - input.boxW - pad)
  const preferRight = input.pointX + gap
  const preferLeft = input.pointX - input.boxW - gap
  let left = preferRight
  if (preferRight + input.boxW > input.boundRight - pad) {
    left = preferLeft >= minLeft ? preferLeft : maxLeft
  }
  left = Math.max(minLeft, Math.min(maxLeft, left))
  const minTop = 12
  const maxTop = Math.max(minTop, input.viewportH - input.boxH - 12)
  const top = Math.max(minTop, Math.min(maxTop, input.pointY - input.boxH / 2))
  return { left: Math.round(left), top: Math.round(top) }
}

function findHorizontalClipBounds(el: HTMLElement | null): { readonly left: number; readonly right: number } {
  if (typeof window === "undefined") return { left: 0, right: 1280 }
  let left = 0
  let right = window.innerWidth
  let cur = el?.parentElement ?? null
  while (cur && cur !== document.body) {
    const style = window.getComputedStyle(cur)
    const ox = style.overflowX
    if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") {
      const r = cur.getBoundingClientRect()
      if (r.width > 0) {
        left = Math.max(left, r.left)
        right = Math.min(right, r.right)
      }
    }
    cur = cur.parentElement
  }
  if (right - left < 160) return { left: 0, right: window.innerWidth }
  return { left, right }
}

export function ChartTooltip({
  active,
  label,
  payload,
  coordinate,
  valueFormatter,
  labelFormatter
}: ChartTooltipProps) {
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [fixedPos, setFixedPos] = useState<{ readonly left: number; readonly top: number } | null>(null)

  const visible = Boolean(active && payload && payload.length > 0)
  const coordX = typeof coordinate?.x === "number" && Number.isFinite(coordinate.x) ? coordinate.x : null
  const coordY = typeof coordinate?.y === "number" && Number.isFinite(coordinate.y) ? coordinate.y : null

  useLayoutEffect(() => {
    if (!visible || typeof window === "undefined") {
      setFixedPos(null)
      return
    }
    const anchor = anchorRef.current
    if (!anchor) return
    const chartWrapper = anchor.closest(".recharts-wrapper") as HTMLElement | null
    const chartRect = chartWrapper ? chartWrapper.getBoundingClientRect() : anchor.getBoundingClientRect()
    const pointX = coordX !== null && chartWrapper ? chartRect.left + coordX : anchor.getBoundingClientRect().left
    const pointY = coordY !== null && chartWrapper ? chartRect.top + coordY : anchor.getBoundingClientRect().top
    const bounds = findHorizontalClipBounds(chartWrapper ?? anchor)
    const boxRect = boxRef.current?.getBoundingClientRect()
    const boxW = boxRect && boxRect.width > 0 ? boxRect.width : 180
    const boxH = boxRect && boxRect.height > 0 ? boxRect.height : 72
    const next = computeClampedTooltipPosition({
      pointX,
      pointY,
      boxW,
      boxH,
      boundLeft: bounds.left,
      boundRight: bounds.right,
      viewportH: window.innerHeight
    })
    setFixedPos((prev) => (prev && prev.left === next.left && prev.top === next.top ? prev : next))
  }, [visible, coordX, coordY, label, payload])

  if (!visible || !payload) return null
  const heading =
    label !== undefined && label !== null && label !== ""
      ? labelFormatter
        ? labelFormatter(label)
        : String(label)
      : null

  const card = (
    <div
      ref={boxRef}
      className="font-mono-num rounded-[4px] px-2.5 py-2 text-[11px] shadow-lg"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-strong)",
        color: "var(--ink-primary)",
        minWidth: 120,
        maxWidth: 280,
        ...(typeof document !== "undefined"
          ? {
              position: "fixed",
              left: fixedPos?.left ?? -9999,
              top: fixedPos?.top ?? -9999,
              visibility: fixedPos ? "visible" : "hidden",
              zIndex: 90,
              pointerEvents: "none"
            }
          : {})
      }}
    >
      {heading && (
        <div
          className="mb-1 pb-1 font-semibold"
          style={{
            color: "var(--ink-primary)",
            borderBottom: "1px solid var(--border-subtle)"
          }}
        >
          {heading}
        </div>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => {
          const nameStr = String(entry.name ?? entry.dataKey ?? "value")
          const rawVal = entry.value
          const formatted =
            rawVal === null || rawVal === undefined
              ? "—"
              : valueFormatter
                ? valueFormatter(rawVal, nameStr)
                : typeof rawVal === "number" && Number.isFinite(rawVal)
                  ? rawVal.toLocaleString("en-US", { maximumFractionDigits: 3 })
                  : String(rawVal)
          const swatch =
            entry.color && entry.color !== "#000" && entry.color !== "#000000"
              ? entry.color
              : entry.stroke && entry.stroke !== "#000"
                ? entry.stroke
                : "var(--accent-phi)"
          return (
            <div key={`${nameStr}-${idx}`} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5" style={{ color: "var(--ink-secondary)" }}>
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: swatch }}
                />
                <span>{nameStr}</span>
              </span>
              <span className="font-semibold" style={{ color: "var(--ink-primary)" }}>
                {formatted}
                {entry.unit ? ` ${entry.unit}` : ""}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )

  if (typeof document === "undefined") {
    return card
  }

  return (
    <span ref={anchorRef} style={{ display: "block", width: 0, height: 0 }}>
      {createPortal(card, document.body)}
    </span>
  )
}
