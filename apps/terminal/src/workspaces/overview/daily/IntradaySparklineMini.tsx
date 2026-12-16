import type { SpreadRegime, WatchIntradayBarPoint } from "@phark/shared"
import { Badge } from "@/components/ui/badge"
import { formatDeskPrice } from "./deskModel"

export type IntradaySpreadRegime = SpreadRegime

export type IntradaySparklineBar =
  | WatchIntradayBarPoint
  | {
      readonly bucketUtc?: string
      readonly open?: number
      readonly high?: number
      readonly low?: number
      readonly close: number
    }

export interface IntradaySparklineMiniProps {
  readonly bars: readonly IntradaySparklineBar[]
  readonly pdh?: number | null
  readonly pdl?: number | null
  readonly dayOpen?: number | null
  readonly spreadRegime?: IntradaySpreadRegime | null
  readonly spreadBps?: number | null
  readonly insufficientSpreadData?: boolean
  readonly decimals: number
  readonly isId: boolean
  readonly loading?: boolean
}

export function formatSpreadRegimeBadge(
  regime: IntradaySpreadRegime | null | undefined,
  insufficientData = false
): {
  readonly label: string
  readonly variant: "profit" | "warn" | "loss" | "outline"
} {
  if (insufficientData) return { label: "SPREAD —", variant: "outline" }
  if (regime === "NORMAL") return { label: "SPREAD OK", variant: "profit" }
  if (regime === "ELEVATED") return { label: "SPREAD ELEVATED", variant: "warn" }
  if (regime === "LIQUIDITY_VACUUM") return { label: "SPREAD VACUUM", variant: "loss" }
  return { label: "SPREAD —", variant: "outline" }
}

export function buildIntradaySparklineGeometry(input: {
  readonly bars: readonly IntradaySparklineBar[]
  readonly pdh?: number | null
  readonly pdl?: number | null
  readonly dayOpen?: number | null
}) {
  const closes = input.bars
    .map((b) => b.close)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
  if (closes.length < 2) return null

  const barMin = Math.min(...closes)
  const barMax = Math.max(...closes)
  const barSpan = Math.max(barMax - barMin, Math.abs(closes[closes.length - 1]!) * 0.0005, 1e-6)
  const includeRef = (val: number | null | undefined): val is number =>
    typeof val === "number" &&
    Number.isFinite(val) &&
    val >= barMin - barSpan * 1.5 &&
    val <= barMax + barSpan * 1.5

  const domainVals = [...closes]
  if (includeRef(input.pdh)) domainVals.push(input.pdh)
  if (includeRef(input.pdl)) domainVals.push(input.pdl)
  if (includeRef(input.dayOpen)) domainVals.push(input.dayOpen)

  const minVal = Math.min(...domainVals)
  const maxVal = Math.max(...domainVals)
  const span = Math.max(maxVal - minVal, 1e-6)

  const width = 220
  const height = 48
  const padY = 5
  const toX = (idx: number) => (idx / Math.max(1, closes.length - 1)) * width
  const toY = (v: number) => padY + ((maxVal - v) / span) * (height - padY * 2)

  const path = closes
    .map((v, idx) => `${idx === 0 ? "M" : "L"}${toX(idx).toFixed(1)},${toY(v).toFixed(1)}`)
    .join(" ")

  const first = closes[0]!
  const last = closes[closes.length - 1]!
  const anchor =
    typeof input.dayOpen === "number" && Number.isFinite(input.dayOpen) ? input.dayOpen : first
  const direction: "up" | "down" | "flat" = last > anchor ? "up" : last < anchor ? "down" : "flat"

  return {
    width,
    height,
    path,
    lastX: toX(closes.length - 1),
    lastY: toY(last),
    pdhY: includeRef(input.pdh) ? toY(input.pdh) : null,
    pdlY: includeRef(input.pdl) ? toY(input.pdl) : null,
    openY: includeRef(input.dayOpen) ? toY(input.dayOpen) : null,
    direction,
    barCount: closes.length
  }
}

export function IntradaySparklineMini({
  bars,
  pdh = null,
  pdl = null,
  dayOpen = null,
  spreadRegime = null,
  spreadBps = null,
  insufficientSpreadData = false,
  decimals,
  isId,
  loading = false
}: IntradaySparklineMiniProps) {
  const geom = buildIntradaySparklineGeometry({ bars, pdh, pdl, dayOpen })
  const spreadBadge = formatSpreadRegimeBadge(spreadRegime, insufficientSpreadData)
  const strokeColor =
    geom?.direction === "up"
      ? "var(--semantic-profit)"
      : geom?.direction === "down"
        ? "var(--semantic-loss)"
        : "var(--accent-phi)"

  return (
    <div className="space-y-1.5 rounded-[4px] border border-border/70 bg-secondary/25 px-2.5 py-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-mono-num text-[9px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Jejak 1m" : "1m Tape"}
          {geom ? ` · ${geom.barCount}b` : ""}
        </span>
        <div className="flex items-center gap-1">
          {!insufficientSpreadData && typeof spreadBps === "number" && Number.isFinite(spreadBps) ? (
            <span className="font-mono-num text-[9px] text-[var(--ink-secondary)]">
              {spreadBps.toFixed(1)} bp
            </span>
          ) : null}
          <Badge variant={spreadBadge.variant} className="font-mono-num text-[9px]">
            {spreadBadge.label}
          </Badge>
        </div>
      </div>

      {geom ? (
        <svg
          viewBox={`0 0 ${geom.width} ${geom.height}`}
          className="h-12 w-full overflow-visible"
          role="img"
          aria-label={isId ? "Sparkline intraday 1 menit" : "Intraday 1-minute sparkline"}
        >
          {geom.pdhY !== null ? (
            <line
              x1={0}
              y1={geom.pdhY}
              x2={geom.width}
              y2={geom.pdhY}
              stroke="var(--semantic-profit)"
              strokeWidth="0.9"
              strokeDasharray="3 3"
              opacity={0.75}
            />
          ) : null}
          {geom.openY !== null ? (
            <line
              x1={0}
              y1={geom.openY}
              x2={geom.width}
              y2={geom.openY}
              stroke="var(--accent-phi)"
              strokeWidth="0.9"
              strokeDasharray="2 2"
              opacity={0.8}
            />
          ) : null}
          {geom.pdlY !== null ? (
            <line
              x1={0}
              y1={geom.pdlY}
              x2={geom.width}
              y2={geom.pdlY}
              stroke="var(--semantic-loss)"
              strokeWidth="0.9"
              strokeDasharray="3 3"
              opacity={0.75}
            />
          ) : null}
          <path
            d={geom.path}
            fill="none"
            stroke={strokeColor}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={geom.lastX} cy={geom.lastY} r="2.5" fill={strokeColor} />
        </svg>
      ) : (
        <div className="flex h-10 items-center justify-between font-mono-num text-[10px] text-[var(--ink-muted)]">
          <span>
            {loading
              ? isId
                ? "Memuat bar 1m…"
                : "Loading 1m bars…"
              : isId
                ? "— · bar 1m belum tersedia"
                : "— · 1m bars not available"}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono-num text-[9px] text-[var(--ink-muted)]">
        <span>PDH {formatDeskPrice(pdh, decimals)}</span>
        <span>Open {formatDeskPrice(dayOpen, decimals)}</span>
        <span>PDL {formatDeskPrice(pdl, decimals)}</span>
      </div>
    </div>
  )
}
