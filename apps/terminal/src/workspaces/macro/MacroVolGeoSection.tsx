import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  mergeDateTimelines,
  type BundleMap
} from "./macroHelpers"
import { MacroI106DollarSmileCard } from "./MacroI106DollarSmileCard"

export interface VolCurveInput {
  readonly seriesId: string
  readonly tenor: string
  readonly value: number
  readonly ts?: string | null
}

const SHIPPING_CARDS = [
  { sid: "EODHD:BDI", label: "Baltic Dry Index (BDI)" },
  { sid: "GEO:HARPEX", label: "HARPEX Container Shipping" },
  { sid: "LME:CA_STOCKS", label: "LME Copper Stocks (t)" }
] as const

interface MacroVolDollarGeoRowProps {
  readonly isId: boolean
  readonly volCurve: readonly VolCurveInput[]
  readonly volRatio: { readonly ratio: number | null; readonly state: string | null }
  readonly vixVix3mRatio?: number | null
  readonly dollarHistory: readonly { readonly ts: string; readonly value: number }[]
  readonly dollarLatest: number | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles?: Record<string, unknown> | null
  readonly asOfUtc?: string | null
}

function volStateBadgeVariant(state: string | null | undefined): "loss" | "warn" | "profit" | "outline" {
  const s = (state ?? "").trim().toUpperCase()
  if (s === "BACKWARDATION" || s === "STRESS" || s === "INVERTED") return "loss"
  if (s === "ELEVATED" || s === "WATCH" || s === "FLAT") return "warn"
  if (s === "CONTANGO" || s === "STEEP_CONTANGO" || s === "NORMAL" || s === "CALM") return "profit"
  return "outline"
}

function breadthStateBadgeVariant(state: string | null | undefined): "loss" | "profit" | "outline" {
  const s = (state ?? "").trim().toUpperCase()
  if (s === "BROAD_RALLY" || s === "RISK_ON" || s === "STRONG_ADVANCE") return "profit"
  if (s === "BROAD_SELLOFF" || s === "RISK_OFF" || s === "NARROW_SELLOFF" || s === "WEAK" || s === "DECLINING") {
    return "loss"
  }
  return "outline"
}

function humanizeVolState(raw: string | null | undefined): string {
  if (!raw) return "Neutral"
  return raw
    .trim()
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

function volTenorShortLabel(tenor: string): string {
  if (tenor.startsWith("9D")) return "VIX9D"
  if (tenor.startsWith("3M")) return "VIX3M"
  return "VIX"
}

export function MacroVolDollarGeoRow({
  isId,
  volCurve,
  volRatio,
  vixVix3mRatio,
  dollarHistory,
  dollarLatest,
  bundles,
  deepBundles,
  asOfUtc
}: MacroVolDollarGeoRowProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const gprTimeline = useMemo(() => {
    return mergeDateTimelines(
      [
        { key: "gprd", points: bundlePoints(bundles, "GEO:GPRD") },
        { key: "gpr", points: bundlePoints(bundles, "GEO:GPR") }
      ],
      80
    )
  }, [bundles])

  const hasDollarSmileBundle = Boolean(
    deepBundles?.dollar_smile && typeof deepBundles.dollar_smile === "object"
  )

  const tenorHeading =
    volCurve.length > 0
      ? volCurve.map((v) => volTenorShortLabel(v.tenor)).join(" · ")
      : "VIX9D · VIX · VIX3M"

  const vix3mStateLabel =
    typeof vixVix3mRatio === "number" && Number.isFinite(vixVix3mRatio)
      ? vixVix3mRatio >= 1.0
        ? "Backwardation"
        : "Contango"
      : null

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FunnelPanel
            title={
              isId
                ? `Struktur Term Volatilitas (${tenorHeading})${volRatio.ratio !== null ? ` · Rasio ${volRatio.ratio} (VIX9D/VIX)` : ""}`
                : `Volatility Term Structure (${tenorHeading})${volRatio.ratio !== null ? ` · Ratio ${volRatio.ratio} (VIX9D/VIX)` : ""}`
            }
            stage="LOCAL"
            glossaryKey="pillar_f"
            beginnerSummary={
              isId
                ? "Kurva menanjak (struktur normal) berarti pasar tenang. Jika VIX9D melompat di atas VIX (Backwardation, rasio VIX9D/VIX >= 1.0), terjadi kepanikan hedging jangka pendek."
                : "Upward-sloping vol term structure reflects calm markets; Backwardation (VIX9D/VIX >= 1.0) signals acute near-term hedging demand."
            }
            headerRight={
              <div className="flex flex-wrap items-center gap-1.5">
                {volRatio.state && (
                  <span className="inline-flex items-center gap-1">
                    <span className="font-mono-num text-[10px] font-medium text-[var(--ink-secondary)]">
                      VIX9D/VIX
                    </span>
                    <Badge variant={volStateBadgeVariant(volRatio.state)}>
                      {humanizeVolState(volRatio.state)}
                    </Badge>
                  </span>
                )}
                {typeof vixVix3mRatio === "number" && Number.isFinite(vixVix3mRatio) && (
                  <Badge
                    variant={
                      vixVix3mRatio >= 1.0
                        ? "loss"
                        : vixVix3mRatio >= 0.92
                          ? "warn"
                          : "outline"
                    }
                  >
                    VIX/VIX3M {vixVix3mRatio.toFixed(3)} · {vix3mStateLabel}
                  </Badge>
                )}
              </div>
            }
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-secondary)]">
              <span>
                {isId ? "Istilah kurva: " : "Curve regime: "}
                <GlossaryTerm termKey="contango" label="Contango" className="text-[10px]" />
              </span>
              <span className="font-mono-num text-[var(--ink-muted)]">
                VIX9D/VIX vs VIX/VIX3M
              </span>
            </div>
            {volCurve.length >= 2 ? (
              <div className="h-48 w-full">
                <ResponsiveContainer key={`vol-curve-${theme}`} width="100%" height="100%">
                  <LineChart data={[...volCurve]} margin={{ left: 2, right: 14 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Line type="monotone" dataKey="value" name="Implied Vol" stroke={palette.rose} strokeWidth={2.4} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-48 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Membutuhkan minimal 2 tenor VIX untuk kurva." : "Awaiting at least 2 VIX tenors for curve."}
              </div>
            )}
            <div className={volCurve.length === 1 ? "mt-2 grid grid-cols-1 gap-2" : volCurve.length === 2 ? "mt-2 grid grid-cols-2 gap-2" : "mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"}>
              {volCurve.map((v) => (
                <button
                  key={v.seriesId}
                  type="button"
                  onClick={() => openSeriesProvenance(v.seriesId)}
                  className="cursor-pointer rounded-[4px] border border-border bg-secondary/50 p-2 text-left text-xs text-foreground transition-colors hover:border-[var(--accent-phi)] hover:bg-card"
                >
                  <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">{v.tenor}</div>
                  <div className="font-mono-num font-semibold text-foreground">{v.value.toFixed(2)}</div>
                  <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{v.ts ?? "—"}</div>
                </button>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-7">
          <FunnelPanel
            title={
              isId
                ? `Broad USD (${dollarLatest ? dollarLatest.toFixed(2) : "—"}) & Risiko Geopolitik / Pengiriman Global`
                : `Broad USD (${dollarLatest ? dollarLatest.toFixed(2) : "—"}) & Geopolitical / Global Trade Risk`
            }
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Memantau Indeks Dolar Luas The Fed (DTWEXBGS) berdampingan dengan Indeks Risiko Geopolitik (GPR) dan metrik pengiriman global. Kurva koordinat Dollar Smile 2-sumbu tampil di panel khusus di bawah."
                : "Tracks the Fed Trade-Weighted Broad Dollar alongside Caldara-Iacoviello Geopolitical Risk (GPR) and global shipping gauges. The 2-axis Dollar Smile quadrant model renders below."
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="h-44 w-full">
                {dollarHistory.length > 1 ? (
                  <ResponsiveContainer key={`dollar-hist-${theme}`} width="100%" height="100%">
                    <AreaChart data={[...dollarHistory]} margin={{ left: 0, right: 8 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                      <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Area type="monotone" dataKey="value" name="Broad USD (DTWEXBGS)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="hairline-subtle flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
                    No Broad USD history
                  </div>
                )}
              </div>

              <div className="h-44 w-full">
                {gprTimeline.length > 1 ? (
                  <ResponsiveContainer key={`gpr-hist-${theme}`} width="100%" height="100%">
                    <AreaChart data={gprTimeline} margin={{ left: 0, right: 8 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Area type="monotone" dataKey="gprd" name="Geopolitical Risk (GPRD)" stroke={palette.rose} fill={palette.roseFill} strokeWidth={1.8} connectNulls isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="hairline-subtle flex h-full items-center justify-center text-xs text-[var(--ink-muted)]">
                    No GPR timeline
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SHIPPING_CARDS.map((c) => {
                const l = bundleLatest(bundles, c.sid)
                return (
                  <button
                    key={c.sid}
                    type="button"
                    onClick={() => openSeriesProvenance(c.sid)}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary/50 p-2 text-left text-foreground transition-colors hover:border-[var(--accent-phi)] hover:bg-card"
                  >
                    <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {l ? l.value.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"}
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{l?.ts ?? "—"}</div>
                  </button>
                )
              })}
            </div>
          </FunnelPanel>
        </div>
      </div>

      {hasDollarSmileBundle && (
        <MacroI106DollarSmileCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          compact
        />
      )}
    </div>
  )
}

interface MacroCrossVolBreadthPanelProps {
  readonly isId: boolean
  readonly deepBundles?: Record<string, unknown> | null
}

export function MacroCrossVolBreadthPanel({
  isId,
  deepBundles
}: MacroCrossVolBreadthPanelProps) {
  const { openSeriesProvenance } = useTerminal()

  const crossVol = (deepBundles?.cross_asset_vol ?? null) as {
    readonly items?: readonly {
      readonly series_id: string
      readonly label: string
      readonly group: string
      readonly ts: string
      readonly value: number
      readonly chg_20d: number
    }[]
    readonly vxn_vix_ratio?: number | null
  } | null

  const eqBreadth = (deepBundles?.equity_breadth ?? null) as {
    readonly latest?: {
      readonly ts_utc: string
      readonly advances: number
      readonly declines: number
      readonly unchanged: number
      readonly pct_advancing: number
      readonly equal_weight_pct?: number | null
      readonly cap_weight_pct?: number | null
      readonly ew_cw_spread_bp?: number | null
      readonly state: string
    } | null
    readonly leaders?: readonly { readonly symbol: string; readonly change_pct: number }[]
    readonly laggards?: readonly { readonly symbol: string; readonly change_pct: number }[]
  } | null

  const cnnFg =
    (
      deepBundles?.sovereign_physical as {
        readonly cnn_fear_greed?: {
          readonly latest?: { readonly period: string; readonly value: number } | null
          readonly state?: string | null
        } | null
      } | null
    )?.cnn_fear_greed ?? null

  return (
    <FunnelPanel
      title={isId ? "Volatilitas Lintas Aset (MOVE · SKEW · VXN · GVZ · OVX) & Equity Breadth S&P 500" : "Cross-Asset Volatility (MOVE · SKEW · VXN · GVZ · OVX) & S&P 500 Breadth"}
      stage="LOCAL"
      glossaryKey="move_skew_vol"
      headerRight={
        eqBreadth?.latest ? (
          <Badge variant={breadthStateBadgeVariant(eqBreadth.latest.state)}>
            S&P Breadth {eqBreadth.latest.pct_advancing.toFixed(1)}% · {humanizeVolState(eqBreadth.latest.state)}
          </Badge>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? "Memantau ICE BofA MOVE (volatilitas obligasi Treasury), CBOE SKEW (tail risk), VXN/GVZ/OVX, sentimen CNN Fear & Greed, serta partisipasi konstituen S&P 500 (Advance/Decline & Equal-Weight vs Cap-Weight)."
          : "Monitors ICE BofA MOVE bond vol, CBOE SKEW tail risk, VXN/GVZ/OVX cross-asset vol, CNN Fear & Greed, and S&P 500 constituent breadth."
      }
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {(crossVol?.items ?? [])
            .filter((i) => ["YAHOO:MOVE", "CBOE:SKEW", "FRED:VXNCLS", "FRED:GVZCLS", "FRED:OVXCLS", "CBOE:VIX6M"].includes(i.series_id))
            .map((v) => (
              <button
                key={v.series_id}
                type="button"
                onClick={() => openSeriesProvenance(v.series_id)}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary/50 p-2 text-left text-foreground transition-colors hover:border-[var(--accent-phi)] hover:bg-card"
              >
                <div className="truncate text-[10px] text-[var(--ink-muted)]">{v.label}</div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">{v.value.toFixed(2)}</div>
                <div className="font-mono-num flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                  <span>{v.ts}</span>
                  <span>20D {v.chg_20d > 0 ? `+${v.chg_20d}` : v.chg_20d}</span>
                </div>
              </button>
            ))}
        </div>

        {eqBreadth?.latest && (
          <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5 text-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                S&P 500 Breadth ({eqBreadth.latest.advances} Adv / {eqBreadth.latest.declines} Dec)
              </span>
              <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                EW {eqBreadth.latest.equal_weight_pct !== null && eqBreadth.latest.equal_weight_pct !== undefined ? `${eqBreadth.latest.equal_weight_pct >= 0 ? "+" : ""}${eqBreadth.latest.equal_weight_pct.toFixed(2)}%` : "—"} vs CW {eqBreadth.latest.cap_weight_pct !== null && eqBreadth.latest.cap_weight_pct !== undefined ? `${eqBreadth.latest.cap_weight_pct >= 0 ? "+" : ""}${eqBreadth.latest.cap_weight_pct.toFixed(2)}%` : "—"}
              </span>
            </div>
            {(eqBreadth.leaders?.length || eqBreadth.laggards?.length) ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-num text-[10px]">
                {(eqBreadth.leaders ?? []).slice(0, 4).map((l) => (
                  <span key={l.symbol} className="rounded-[2px] border border-border bg-card px-1.5 py-0.5 text-[var(--semantic-profit)]">
                    {l.symbol} {l.change_pct >= 0 ? "+" : ""}{l.change_pct.toFixed(1)}%
                  </span>
                ))}
                {(eqBreadth.laggards ?? []).slice(0, 4).map((l) => (
                  <span key={l.symbol} className="rounded-[2px] border border-border bg-card px-1.5 py-0.5 text-[var(--semantic-loss)]">
                    {l.symbol} {l.change_pct > 0 ? "+" : ""}{l.change_pct.toFixed(1)}%
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        )}

        {cnnFg?.latest && (
          <div className="flex items-center justify-between rounded-[4px] border border-border bg-secondary/50 px-2.5 py-2 text-foreground">
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              CNN Fear & Greed ({cnnFg.latest.period})
            </span>
            <Badge variant={cnnFg.latest.value <= 30 ? "loss" : cnnFg.latest.value >= 70 ? "profit" : "outline"}>
              {cnnFg.latest.value.toFixed(0)} · {humanizeVolState(cnnFg.state)}
            </Badge>
          </div>
        )}
      </div>
    </FunnelPanel>
  )
}
