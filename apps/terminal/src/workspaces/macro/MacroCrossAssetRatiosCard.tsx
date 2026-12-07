import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import type {
  MacroEtfTotalReturnRatioEntry,
  MacroEtfTotalReturnRatiosBundle
} from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

type RatioChartMetric = "ratio" | "z252"

const RATIO_ORDER = [
  "HYG_IEF",
  "LQD_TLT",
  "XLY_XLP",
  "RSP_SPY",
  "SMH_SPY",
  "KRE_XLF",
  "GDX_GLD"
] as const

const RATIO_CATEGORY_LABELS: Readonly<
  Record<string, { readonly id: string; readonly en: string }>
> = {
  credit: { id: "Kredit", en: "Credit" },
  rotation: { id: "Rotasi", en: "Rotation" },
  breadth: { id: "Breadth", en: "Breadth" },
  leadership: { id: "Leadership", en: "Leadership" },
  metals: { id: "Logam", en: "Metals" },
  banks: { id: "Bank", en: "Banks" },
  energy: { id: "Energi", en: "Energy" },
  fx: { id: "FX", en: "FX" }
}

function formatRatioCategory(raw: string | null | undefined, isId: boolean): string {
  const key = (raw ?? "").trim().toLowerCase()
  const hit = RATIO_CATEGORY_LABELS[key]
  if (hit) return isId ? hit.id : hit.en
  if (!key) return "—"
  return key
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function stateBadgeMeta(
  state: string,
  isId: boolean
): { readonly label: string; readonly variant: "profit" | "loss" | "secondary" } {
  if (state === "RISK_ON") {
    return { label: "RISK-ON", variant: "profit" }
  }
  if (state === "RISK_OFF") {
    return { label: "RISK-OFF", variant: "loss" }
  }
  return { label: isId ? "NETRAL" : "NEUTRAL", variant: "secondary" }
}

function parseRatiosBundle(
  raw: unknown
): MacroEtfTotalReturnRatiosBundle | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  const ratiosRaw = Array.isArray(obj.ratios) ? obj.ratios : []
  const ratios = ratiosRaw.filter(
    (item): item is MacroEtfTotalReturnRatioEntry =>
      Boolean(item) && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string"
  )
  return {
    as_of: typeof obj.as_of === "string" ? obj.as_of : null,
    ratios
  }
}

export interface MacroCrossAssetRatiosCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function MacroCrossAssetRatiosCard({
  isId,
  deepBundles,
  asOfUtc
}: MacroCrossAssetRatiosCardProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [selectedId, setSelectedId] = useState<string>("HYG_IEF")
  const [chartMetric, setChartMetric] = useState<RatioChartMetric>("ratio")

  const bundle = useMemo(
    () => parseRatiosBundle(deepBundles?.etf_total_return_ratios),
    [deepBundles?.etf_total_return_ratios]
  )

  const orderedRatios = useMemo(() => {
    const list = bundle?.ratios ?? []
    if (list.length === 0) return []
    const byId = new Map(list.map((r) => [r.id, r]))
    const primary = RATIO_ORDER.map((id) => byId.get(id)).filter(
      (item): item is MacroEtfTotalReturnRatioEntry => Boolean(item)
    )
    const rest = list.filter(
      (r) => !RATIO_ORDER.includes(r.id as (typeof RATIO_ORDER)[number])
    )
    return [...primary, ...rest]
  }, [bundle])

  const activeRatio = useMemo(() => {
    if (orderedRatios.length === 0) return null
    return orderedRatios.find((r) => r.id === selectedId) ?? orderedRatios[0] ?? null
  }, [orderedRatios, selectedId])

  const chartData = useMemo(() => {
    if (!activeRatio?.history?.length) return []
    return activeRatio.history.map((pt) => ({
      ts: pt.ts,
      ratio: pt.ratio,
      z252: pt.z252
    }))
  }, [activeRatio])

  const riskOnCount = orderedRatios.filter((r) => r.state === "RISK_ON").length
  const riskOffCount = orderedRatios.filter((r) => r.state === "RISK_OFF").length

  return (
    <FunnelPanel
      title={
        isId
          ? "Rasio Total-Return Lintas Aset (7 Pasangan ETF Institusional)"
          : "Cross-Asset Total-Return Ratios (7 Institutional ETF Pairs)"
      }
      stage="LOCAL"
      glossaryKey="etf_total_return_ratios"
      asOfUtc={bundle?.as_of ?? activeRatio?.as_of ?? asOfUtc}
      headerRight={
        orderedRatios.length > 0 ? (
          <div className="font-mono-num flex items-center gap-1.5 text-[10px]">
            <Badge variant="profit">ON {riskOnCount}</Badge>
            <Badge variant="loss">OFF {riskOffCount}</Badge>
          </div>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? "Membandingkan imbal hasil total (adjusted close termasuk dividen/kupon) 7 pasangan ETF lintas kredit, konsumsi, breadth, semikonduktor, bank regional, dan penambang emas. Klik pasangan mana pun untuk memeriksa tren rasio atau z-score 252 hari."
          : "Compares dividend- and coupon-adjusted total returns across 7 cross-asset ETF pairs spanning credit, cyclicality, breadth, semiconductors, regional banks, and gold miners. Click any pair to inspect its 1Y ratio or 252D z-score trajectory."
      }
    >
      {orderedRatios.length === 0 ? (
        <div className="hairline-subtle flex h-36 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu data rasio total-return ETF lintas aset."
            : "Awaiting cross-asset ETF total-return ratio data."}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
            {orderedRatios.map((item) => {
              const selected = activeRatio?.id === item.id
              const badge = stateBadgeMeta(item.state, isId)
              const pairLabel = `${item.numerator}/${item.denominator}`
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    "flex cursor-pointer flex-col justify-between gap-1.5 rounded-[6px] border p-2.5 text-left transition-colors",
                    selected
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35"
                      : "border-border bg-secondary/25 hover:border-[var(--border-strong)]"
                  )}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <div className="font-mono-num text-xs font-bold text-foreground">
                        {pairLabel}
                      </div>
                      <div className="truncate text-[10px] text-[var(--ink-muted)]">
                        {isId ? item.label_id : item.label_en}
                      </div>
                    </div>
                    <Badge variant={badge.variant} className="shrink-0 text-[9px]">
                      {badge.label}
                    </Badge>
                  </div>

                  <div className="font-mono-num text-sm font-semibold text-foreground">
                    {isFiniteNum(item.latest) ? formatNumber(item.latest, 4) : "—"}
                  </div>

                  <div className="font-mono-num grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
                    <span className="text-[var(--ink-muted)]">
                      5D:{" "}
                      <strong
                        style={{
                          color: isFiniteNum(item.change_5d_pct)
                            ? item.change_5d_pct > 0
                              ? "var(--semantic-profit)"
                              : item.change_5d_pct < 0
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                            : "var(--ink-secondary)"
                        }}
                      >
                        {isFiniteNum(item.change_5d_pct)
                          ? `${formatSigned(item.change_5d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      20D:{" "}
                      <strong
                        style={{
                          color: isFiniteNum(item.change_20d_pct)
                            ? item.change_20d_pct > 0
                              ? "var(--semantic-profit)"
                              : item.change_20d_pct < 0
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                            : "var(--ink-secondary)"
                        }}
                      >
                        {isFiniteNum(item.change_20d_pct)
                          ? `${formatSigned(item.change_20d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      Z60:{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(item.z_60d) ? formatSigned(item.z_60d, 2) : "—"}
                      </strong>
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      Z252:{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(item.z_252d) ? formatSigned(item.z_252d, 2) : "—"}
                      </strong>
                    </span>
                  </div>

                  <div className="font-mono-num flex items-center justify-between gap-2 border-t border-border/60 pt-1 text-[9px] text-[var(--ink-muted)]">
                    <span>
                      {isId
                        ? `252H ${formatRatioCategory(item.category, true)} Pctl`
                        : `252D ${formatRatioCategory(item.category, false)} Pctl`}
                    </span>
                    <strong className="text-foreground">
                      {isFiniteNum(item.pct_252d) ? `${formatNumber(item.pct_252d, 0)}%` : "—"}
                    </strong>
                  </div>
                </button>
              )
            })}
          </div>

          {activeRatio && (
            <div className="space-y-2 rounded-[6px] border border-border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
                    <span className="font-mono-num">
                      {activeRatio.numerator}/{activeRatio.denominator}
                    </span>
                    <span>·</span>
                    <span>{isId ? activeRatio.label_id : activeRatio.label_en}</span>
                    <Badge variant={stateBadgeMeta(activeRatio.state, isId).variant} className="text-[9px]">
                      {stateBadgeMeta(activeRatio.state, isId).label}
                    </Badge>
                  </div>
                  <div className="font-mono-num flex flex-wrap items-center gap-3 text-[10px] text-[var(--ink-muted)]">
                    <span>
                      5D:{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(activeRatio.change_5d_pct)
                          ? `${formatSigned(activeRatio.change_5d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                    <span>
                      20D:{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(activeRatio.change_20d_pct)
                          ? `${formatSigned(activeRatio.change_20d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                    <span>
                      Z-60D:{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(activeRatio.z_60d) ? `${formatSigned(activeRatio.z_60d, 2)}σ` : "—"}
                      </strong>
                    </span>
                    <span>
                      Z-252D:{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(activeRatio.z_252d) ? `${formatSigned(activeRatio.z_252d, 2)}σ` : "—"}
                      </strong>
                    </span>
                    <span>
                      {isId ? "252H Pctl:" : "252D Pctl:"}{" "}
                      <strong className="text-foreground">
                        {isFiniteNum(activeRatio.pct_252d) ? `${formatNumber(activeRatio.pct_252d, 1)}%` : "—"}
                      </strong>
                    </span>
                    <span>n={activeRatio.n_obs}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 rounded-[5px] border border-border bg-secondary/40 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setChartMetric("ratio")}
                    className={cn(
                      "cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors",
                      chartMetric === "ratio"
                        ? "bg-[var(--accent-phi)] text-[var(--accent-phi-ink)]"
                        : "text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    {isId ? "Rasio 1T" : "1Y Ratio"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric("z252")}
                    className={cn(
                      "cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors",
                      chartMetric === "z252"
                        ? "bg-[var(--accent-phi)] text-[var(--accent-phi-ink)]"
                        : "text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    Z-252D (σ)
                  </button>
                </div>
              </div>

              {chartData.length > 1 ? (
                <div className="h-56 w-full">
                  {chartMetric === "ratio" ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 8, right: 12, left: -4, bottom: 2 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="ts"
                          tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                          minTickGap={26}
                          tickFormatter={(v) => String(v).slice(0, 7)}
                        />
                        <YAxis
                          domain={["auto", "auto"]}
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickFormatter={(v) => formatNumber(Number(v), 3)}
                          width={54}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(v) =>
                                typeof v === "number" ? formatNumber(v, 4) : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <Line
                          type="monotone"
                          dataKey="ratio"
                          name={`${activeRatio.numerator}/${activeRatio.denominator}`}
                          stroke={palette.blue}
                          strokeWidth={2}
                          dot={false}
                          connectNulls
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -4, bottom: 2 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="ts"
                          tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                          minTickGap={26}
                          tickFormatter={(v) => String(v).slice(0, 7)}
                        />
                        <YAxis
                          domain={["auto", "auto"]}
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickFormatter={(v) => `${formatNumber(Number(v), 1)}σ`}
                          width={46}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(v) =>
                                typeof v === "number" ? `${formatSigned(v, 2)}σ` : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                        <ReferenceLine y={1} stroke={palette.emerald} strokeDasharray="2 4" />
                        <ReferenceLine y={-1} stroke={palette.rose} strokeDasharray="2 4" />
                        <Area
                          type="monotone"
                          dataKey="z252"
                          name="Z-252D (σ)"
                          stroke={palette.gold}
                          fill={palette.goldFill}
                          strokeWidth={2}
                          connectNulls
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Histori 1 tahun rasio belum tersedia." : "1Y ratio history unavailable."}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
