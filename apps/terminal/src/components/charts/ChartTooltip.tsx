import type { SVGProps } from "react"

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

interface ChartTooltipProps {
  readonly active?: boolean
  readonly label?: string | number
  readonly payload?: readonly TooltipEntry[]
  readonly valueFormatter?: (value: number | string, name: string) => string
  readonly labelFormatter?: (label: string | number) => string
}

export function ChartTooltip({
  active,
  label,
  payload,
  valueFormatter,
  labelFormatter
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const heading =
    label !== undefined && label !== null && label !== ""
      ? labelFormatter
        ? labelFormatter(label)
        : String(label)
      : null

  return (
    <div
      className="font-mono-num rounded-[4px] px-2.5 py-2 text-[11px] shadow-lg"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-strong)",
        color: "var(--ink-primary)",
        minWidth: 120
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
}
