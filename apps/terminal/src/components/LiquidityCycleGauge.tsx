import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { ArrowRight, ArrowSquareOut, CurrencyDollar, Drop } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantLiquidityCycleBundle,
  type QuantLiquidityCyclePhase
} from "@/lib/api"
import { buildLiquidityCycleReceipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

interface PhaseVisualMeta {
  readonly labelId: string
  readonly labelEn: string
  readonly descId: string
  readonly descEn: string
  readonly badgeVariant: "profit" | "loss" | "warn" | "phi"
  readonly strokeColor: string
}

export function getLiquidityPhaseMeta(
  phase: string | null | undefined,
  theme: "dark" | "light" = "dark"
): PhaseVisualMeta {
  const up = (phase ?? "").toUpperCase() as QuantLiquidityCyclePhase
  if (up === "REBOUND") {
    return {
      labelId: "REBOUND · Pemulihan Awal",
      labelEn: "REBOUND · Early Recovery",
      descId:
        "Likuiditas global masih rendah namun berbalik naik tajam dalam 13 minggu terakhir. Secara historis, fase awal ini konstruktif untuk obligasi, emas, dan kripto.",
      descEn:
        "Global liquidity remains below midpoint while 13-week momentum inflects higher. Historically, this early-cycle window is constructive for bonds, gold, and crypto.",
      badgeVariant: "phi",
      strokeColor: theme === "light" ? "#0e7490" : "#06b6d4"
    }
  }
  if (up === "CALM") {
    return {
      labelId: "CALM · Ekspansi Sehat",
      labelEn: "CALM · Healthy Expansion",
      descId:
        "Likuiditas global berada di atas ambang ekspansi (> 50) dan terus mengalir naik. Kondisi ini paling mendukung untuk aset berisiko, saham, dan komoditas siklikal.",
      descEn:
        "Global liquidity sits above the expansion threshold (> 50) with rising momentum. This backdrop is the most supportive for risk assets, equities, and cyclicals.",
      badgeVariant: "profit",
      strokeColor: "var(--semantic-profit)"
    }
  }
  if (up === "SPECULATION") {
    return {
      labelId: "SPECULATION · Puncak Siklus",
      labelEn: "SPECULATION · Late Cycle",
      descId:
        "Likuiditas masih cukup tinggi (> 50) namun momentum 13 minggu mulai melambat. Pasar rawan rotasi tajam sehingga disiplin manajemen risiko perlu diperketat.",
      descEn:
        "Liquidity levels remain elevated (> 50) while 13-week momentum rolls over. Markets become vulnerable to late-cycle rotations, warranting tighter risk control.",
      badgeVariant: "warn",
      strokeColor: "var(--semantic-warn)"
    }
  }
  return {
    labelId: "TURBULENCE · Kontraksi Likuiditas",
    labelEn: "TURBULENCE · Liquidity Contraction",
    descId:
      "Likuiditas global berada di bawah ambang 50 dengan momentum melemah. Risiko pelebaran spread kredit dan volatilitas meningkat, sehingga prioritas bergeser ke kas dan lindung nilai.",
    descEn:
      "Global liquidity sits below 50 with weakening momentum. Credit spread widening and volatility stress risks are elevated, favoring defensive liquidity and hedges.",
    badgeVariant: "loss",
    strokeColor: "var(--semantic-loss)"
  }
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  }
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle)
  const end = polarToCartesian(cx, cy, r, endAngle)
  const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

function RadialLiquidityDial({
  value,
  phase,
  momentum13w,
  isId,
  theme
}: {
  readonly value: number | null
  readonly phase: string
  readonly momentum13w: number | null
  readonly isId: boolean
  readonly theme: "dark" | "light"
}) {
  const clamped = value !== null && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50
  const needleAngle = 180 + (clamped / 100) * 180
  const activeArcEnd = Math.min(359.8, Math.max(180.5, needleAngle))
  const cx = 120
  const cy = 108
  const r = 82
  const tip = polarToCartesian(cx, cy, r - 12, needleAngle)
  const meta = getLiquidityPhaseMeta(phase, theme)
  const trackContraction = theme === "light" ? "#cbd5e1" : "#334155"
  const trackExpansion = theme === "light" ? "#94a3b8" : "#475569"

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 240 132"
        className="w-full max-w-[260px] overflow-visible"
        role="img"
        aria-label={`Global Liquidity Cycle Index ${value !== null ? value.toFixed(1) : "N/A"}`}
      >
        <path
          d={describeArc(cx, cy, r, 180, 269.4)}
          fill="none"
          stroke={trackContraction}
          strokeWidth={14}
          strokeLinecap="butt"
          opacity={0.55}
        />
        <path
          d={describeArc(cx, cy, r, 270.6, 359.8)}
          fill="none"
          stroke={trackExpansion}
          strokeWidth={14}
          strokeLinecap="butt"
          opacity={0.55}
        />
        {clamped > 0 && (
          <path
            d={describeArc(cx, cy, r, 180, activeArcEnd)}
            fill="none"
            stroke={meta.strokeColor}
            strokeWidth={14}
            strokeLinecap="butt"
            opacity={0.9}
          />
        )}

        <line
          x1={cx}
          y1={cy - r - 8}
          x2={cx}
          y2={cy - r + 9}
          stroke="var(--border-strong)"
          strokeWidth={1.5}
          strokeDasharray="2 2"
        />

        <line
          x1={cx}
          y1={cy}
          x2={tip.x}
          y2={tip.y}
          stroke={meta.strokeColor}
          strokeWidth={2.75}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={6} fill={meta.strokeColor} stroke="var(--bg-surface)" strokeWidth={2} />

        <text
          x={28}
          y={124}
          textAnchor="middle"
          className="font-mono-num fill-[var(--ink-muted)] text-[10px]"
        >
          0
        </text>
        <text
          x={cx}
          y={14}
          textAnchor="middle"
          className="font-mono-num fill-[var(--ink-muted)] text-[10px]"
        >
          50
        </text>
        <text
          x={212}
          y={124}
          textAnchor="middle"
          className="font-mono-num fill-[var(--ink-muted)] text-[10px]"
        >
          100
        </text>
      </svg>

      <div className="-mt-3 flex flex-col items-center gap-1 text-center">
        <div className="flex items-baseline gap-2">
          <span className="font-mono-num text-3xl font-semibold text-foreground">
            {value !== null ? formatNumber(value, 1) : "-"}
          </span>
          <span className="font-mono-num text-xs text-[var(--ink-muted)]">/ 100</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <Badge variant={meta.badgeVariant}>{phase}</Badge>
          <Badge
            variant={
              momentum13w === null || momentum13w === 0
                ? "secondary"
                : momentum13w > 0
                  ? "profit"
                  : "loss"
            }
            className="font-mono-num"
          >
            {isId ? "Mom 13Mgg" : "13W Mom"}{" "}
            {momentum13w !== null ? formatSigned(momentum13w, 1) : "-"}
          </Badge>
        </div>
      </div>
    </div>
  )
}

export function LiquidityCycleGauge({
  data: propData,
  compact = false
}: {
  readonly data?: QuantLiquidityCycleBundle | null
  readonly compact?: boolean
}) {
  const { locale, theme } = useTerminal()
  const isId = locale === "id"
  const [showSubPillars, setShowSubPillars] = useState(false)

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    enabled: propData === undefined,
    staleTime: 120_000
  })

  const cycle = propData !== undefined ? propData : (workbenchQuery.data?.liquidityCycle ?? null)

  const subPillars = useMemo(() => {
    const wCb = Math.round((cycle?.weights?.cbBalanceSheet ?? 0.4) * 100)
    const wPlumb = Math.round((cycle?.weights?.repoPlumbing ?? 0.35) * 100)
    const wCred = Math.round((cycle?.weights?.privateCredit ?? 0.25) * 100)
    return [
      {
        id: "cb",
        label: isId ? `Neraca Bank Sentral G3 · ${wCb}%` : `G3 Central Bank Balance Sheets · ${wCb}%`,
        score: cycle?.subPillars?.cbBalanceSheet ?? null,
        color: theme === "dark" ? "#60a5fa" : "#1d4ed8"
      },
      {
        id: "plumbing",
        label: isId ? `Plumbing Repo & Agunan · ${wPlumb}%` : `Repo Plumbing & Collateral · ${wPlumb}%`,
        score: cycle?.subPillars?.repoPlumbing ?? null,
        color: theme === "dark" ? "#34d399" : "#047857"
      },
      {
        id: "credit",
        label: isId ? `Kredit Swasta · ${wCred}%` : `Private Credit Creation · ${wCred}%`,
        score: cycle?.subPillars?.privateCredit ?? null,
        color: theme === "dark" ? "#fbbf24" : "#b45309"
      }
    ]
  }, [cycle, isId, theme])

  const chartData = useMemo(() => {
    const hist = cycle?.history ?? []
    return hist.map((p) => ({
      ts: p.ts,
      index: p.index,
      cb: p.cb,
      plumbing: p.plumbing,
      credit: p.credit,
      phase: p.phase
    }))
  }, [cycle?.history])

  if (propData === undefined && workbenchQuery.isPending) {
    return <Skeleton className="h-72 w-full" />
  }

  if (!cycle) {
    return (
      <Card>
        <CardContent className="p-5 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Data Siklus Likuiditas Global belum tersedia."
            : "Global Liquidity Cycle data is not available yet."}
        </CardContent>
      </Card>
    )
  }

  const phaseMeta = getLiquidityPhaseMeta(cycle.phase, theme)

  return (
    <Card>
      <CardHeader className="pb-2.5">
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Drop size={16} className="text-[var(--accent-phi)]" />
            <span>
              <GlossaryTerm
                termKey="gli_liquidity_cycle"
                label={isId ? "Indeks Siklus Likuiditas Global" : "Global Liquidity Cycle"}
              />{" "}
              (0–100 · 4 {isId ? "Fase" : "Phases"})
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Komposit difusi mingguan dari neraca bank sentral G3, pasar repo/agunan, dan kredit swasta."
              : "Weekly diffusion composite across G3 central bank balance sheets, repo collateral plumbing, and private credit."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={phaseMeta.badgeVariant}>
            {isId ? phaseMeta.labelId : phaseMeta.labelEn}
          </Badge>
          {cycle.version === 2 && (
            <Badge variant="phi" className="font-mono-num text-[10px]">
              GLI v2
              {typeof cycle.deltaVsV1 === "number" && Number.isFinite(cycle.deltaVsV1)
                ? ` (${formatSigned(cycle.deltaVsV1, 1)} vs v1)`
                : typeof cycle.v1Index === "number" && Number.isFinite(cycle.v1Index)
                  ? ` (v1 ${formatNumber(cycle.v1Index, 1)})`
                  : ""}
            </Badge>
          )}
          {cycle.asOf && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Per" : "As of"} {cycle.asOf}
            </span>
          )}
          <AuditMathButton receipt={buildLiquidityCycleReceipt(cycle)} />
          <AuditExportMenu
            title="Global Liquidity Cycle (GLI)"
            formula="GLI = w_cb * CB + w_plumbing * Plumbing + w_credit * Credit"
            csvFilename="arkwatch-gli-cycle.csv"
            csvHeaders={["ts", "index", "momentum_13w", "phase", "cb", "plumbing", "credit"]}
            csvRows={(cycle.history ?? []).map((p) => [p.ts, p.index, p.momentum13w, p.phase, p.cb, p.plumbing, p.credit])}
            seriesIds={["FRED:WALCL", "FISCAL:TGA_DAILY", "FRED:RRPONTSYD", "FRED:WRESBAL", "FRED:BAMLH0A0HYM2"]}
          />
          <a
            href={buildWikiUrl("/quant/seasonality-gli-divergence/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={10} aria-hidden="true" />
          </a>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-3 rounded-[6px] border border-border bg-secondary/25 p-3.5 lg:col-span-5">
            <RadialLiquidityDial
              value={cycle.index}
              phase={cycle.phase}
              momentum13w={cycle.momentum13w}
              isId={isId}
              theme={theme}
            />

            <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              {isId ? phaseMeta.descId : phaseMeta.descEn}
            </p>

            <div className="space-y-2 border-t border-border/70 pt-2.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Sub-Pilar Difusi Likuiditas" : "Liquidity Sub-Pillar Diffusion"}
              </div>
              {subPillars.map((sp) => {
                const pct =
                  sp.score !== null && Number.isFinite(sp.score)
                    ? Math.max(0, Math.min(100, sp.score))
                    : 0
                return (
                  <div key={sp.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-[var(--ink-secondary)]">{sp.label}</span>
                      <span className="font-mono-num shrink-0 font-semibold text-foreground">
                        {sp.score !== null ? formatNumber(sp.score, 1) : "-"}
                      </span>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="absolute top-0 bottom-0 left-1/2 w-px bg-[var(--border-strong)]/70"
                        aria-hidden="true"
                      />
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: sp.color
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2.5 rounded-[6px] border border-border bg-card p-3.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {isId ? "Lintasan Likuiditas Mingguan (5 Tahun)" : "5-Year Weekly Liquidity Trajectory"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId
                    ? "Garis putus-putus 50 memisahkan ekspansi (> 50) dan kontraksi (< 50)"
                    : "Dashed 50 threshold separates expansion (> 50) from contraction (< 50)"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSubPillars((prev) => !prev)}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px] font-medium transition-colors",
                  showSubPillars
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {showSubPillars
                  ? isId
                    ? "Sembunyikan Sub-Pilar"
                    : "Hide Sub-Pillars"
                  : isId
                    ? "Tampilkan 3 Sub-Pilar"
                    : "Inspect 3 Sub-Pillars"}
              </button>
            </div>

            {chartData.length > 1 ? (
              <div className={cn("w-full", compact ? "h-56" : "h-64")}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 8, right: 10, left: -12, bottom: 2 }}>
                    <defs>
                      <linearGradient id="gliIndexFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent-phi)" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="var(--accent-phi)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="ts"
                      tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                      minTickGap={34}
                      tickFormatter={(v) => String(v).slice(0, 7)}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 100]}
                      tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(v) =>
                            typeof v === "number" ? `${formatNumber(v, 1)} / 100` : String(v)
                          }
                        />
                      }
                      cursor={RECHARTS_LINE_CURSOR}
                    />
                    <ReferenceLine
                      y={50}
                      stroke="var(--border-strong)"
                      strokeDasharray="4 4"
                      label={{
                        value: "50",
                        position: "insideTopRight",
                        fill: "var(--ink-muted)",
                        fontSize: 10
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="index"
                      name={isId ? "Indeks GLI" : "GLI Index"}
                      stroke="var(--accent-phi)"
                      strokeWidth={2.2}
                      fill="url(#gliIndexFill)"
                      isAnimationActive={false}
                    />
                    {showSubPillars && (
                      <Line
                        type="monotone"
                        dataKey="cb"
                        name={isId ? "Bank Sentral G3" : "G3 Central Banks"}
                        stroke={subPillars[0].color}
                        strokeWidth={1.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    {showSubPillars && (
                      <Line
                        type="monotone"
                        dataKey="plumbing"
                        name={isId ? "Plumbing Repo" : "Repo Plumbing"}
                        stroke={subPillars[1].color}
                        strokeWidth={1.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    {showSubPillars && (
                      <Line
                        type="monotone"
                        dataKey="credit"
                        name={isId ? "Kredit Swasta" : "Private Credit"}
                        stroke={subPillars[2].color}
                        strokeWidth={1.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-56 items-center justify-center rounded-[5px] border border-dashed border-border text-xs text-[var(--ink-muted)]">
                {isId ? "Histori likuiditas mingguan belum tersedia." : "Weekly liquidity history unavailable."}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 text-[10px] sm:grid-cols-4">
              {(["REBOUND", "CALM", "SPECULATION", "TURBULENCE"] as const).map((ph) => {
                const active = cycle.phase === ph
                const pMeta = getLiquidityPhaseMeta(ph, theme)
                return (
                  <div
                    key={ph}
                    className={cn(
                      "rounded-[4px] border px-2 py-1.5",
                      active
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/45"
                        : "border-border bg-secondary/30 opacity-80"
                    )}
                  >
                    <div className="font-mono-num flex items-center gap-1 font-semibold text-foreground">
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: pMeta.strokeColor }}
                      />
                      <span>{ph}</span>
                    </div>
                    <div className="mt-0.5 text-[9px] text-[var(--ink-muted)]">
                      {ph === "REBOUND"
                        ? "< 50 · Mom ↑"
                        : ph === "CALM"
                          ? "≥ 50 · Mom ↑"
                          : ph === "SPECULATION"
                            ? "≥ 50 · Mom ↓"
                            : "< 50 · Mom ↓"}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function GliCyclePhasePill({
  onOpenGlobalLiquidity
}: {
  readonly onOpenGlobalLiquidity: () => void
}) {
  const { locale, theme } = useTerminal()
  const isId = locale === "id"
  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const cycle = workbenchQuery.data?.liquidityCycle
  if (!cycle || cycle.index === null) return null

  const meta = getLiquidityPhaseMeta(cycle.phase, theme)

  return (
    <button
      type="button"
      onClick={onOpenGlobalLiquidity}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border border-border bg-card px-2 py-1 text-[11px] transition-colors hover:border-[var(--accent-phi)]"
    >
      <CurrencyDollar size={12} className="text-[var(--accent-phi)]" />
      <span className="font-mono-num font-semibold text-foreground">
        GLI {formatNumber(cycle.index, 1)}
      </span>
      <Badge variant={meta.badgeVariant} className="text-[9px]">
        {cycle.phase}
      </Badge>
      {cycle.momentum13w !== null && (
        <span
          className="font-mono-num hidden text-[10px] sm:inline"
          style={{
            color:
              cycle.momentum13w > 0
                ? "var(--semantic-profit)"
                : cycle.momentum13w < 0
                  ? "var(--semantic-loss)"
                  : "var(--ink-secondary)"
          }}
        >
          {formatSigned(cycle.momentum13w, 1)}
        </span>
      )}
      <ArrowRight size={10} className="text-[var(--ink-muted)]" aria-hidden="true" />
      <span className="sr-only">
        {isId ? "Buka Siklus Likuiditas Global" : "Open Global Liquidity Cycle"}
      </span>
    </button>
  )
}
