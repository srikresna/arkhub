import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { ClockCountdown, TrendDown, TrendUp, Waves } from "@phosphor-icons/react"
import type {
  WaveCCharmVannaHourPoint,
  WaveCIntelBundle,
  WaveCVoiDealerFlowRow
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { isImpactAssetSymbol } from "./quantUiHelpers"

export interface QuantCharmVannaTimelineCardProps {
  readonly dataOverride?: WaveCIntelBundle | null
  readonly isLoadingOverride?: boolean
}

function isFin(val: number | null | undefined): val is number {
  return typeof val === "number" && Number.isFinite(val)
}

function fmtSignedM(val: number | null | undefined): string {
  if (!isFin(val)) return "—"
  const sign = val > 0 ? "+" : val < 0 ? "-" : ""
  return `${sign}$${Math.abs(val).toFixed(1)}M`
}

function fmtSignedPct(val: number | null | undefined, digits = 2): string {
  if (!isFin(val)) return "—"
  return `${val > 0 ? "+" : ""}${val.toFixed(digits)}%`
}

function fmtPct(val: number | null | undefined, digits = 1): string {
  return isFin(val) ? `${val.toFixed(digits)}%` : "—"
}

function fmtSignedInt(val: number | null | undefined): string {
  if (!isFin(val)) return "—"
  const rounded = Math.round(val)
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("en-US")}`
}

function momentumMeta(
  state: string,
  isId: boolean
): {
  readonly variant: "profit" | "loss" | "secondary"
  readonly label: string
} {
  const up = state.toUpperCase()
  if (up === "MOMENTUM_AMPLIFY") {
    return {
      variant: "loss",
      label: isId ? "MOMENTUM_AMPLIFY · Akselerasi" : "MOMENTUM_AMPLIFY · Trend Push"
    }
  }
  if (up === "PIN_MEAN_REVERT") {
    return {
      variant: "profit",
      label: isId ? "PIN_MEAN_REVERT · Mean-Revert" : "PIN_MEAN_REVERT · Pin Dampen"
    }
  }
  return {
    variant: "secondary",
    label: isId ? "NEUTRAL · Seimbang" : "NEUTRAL · Balanced"
  }
}

function flowTypeVariant(flowType: string): "profit" | "loss" | "warn" | "secondary" {
  const up = flowType.toUpperCase()
  if (up === "OPENING_BUILD") return "profit"
  if (up === "CLOSING_UNWIND") return "loss"
  if (up === "CHURN") return "warn"
  return "secondary"
}

function gexRegimeVariant(regime: string | null | undefined): "profit" | "loss" | "secondary" {
  const up = (regime ?? "").toUpperCase()
  if (up === "POS_GAMMA" || up === "ALL_POS_GEX") return "profit"
  if (up === "NEG_GAMMA" || up === "ALL_NEG_GEX") return "loss"
  return "secondary"
}

interface SanitizedCurvePoint {
  readonly hourEt: string
  readonly charm: number
  readonly vanna: number
  readonly net: number
}

function CharmVannaRthSvg({
  points,
  isId
}: {
  readonly points: readonly SanitizedCurvePoint[]
  readonly isId: boolean
}) {
  const width = 640
  const height = 212
  const padL = 56
  const padR = 16
  const padT = 18
  const padB = 34
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  const maxAbs = useMemo(() => {
    let peak = 1
    for (const p of points) {
      peak = Math.max(peak, Math.abs(p.charm), Math.abs(p.vanna), Math.abs(p.net))
    }
    return peak * 1.15
  }, [points])

  const yOf = (val: number): number => {
    const safe = Number.isFinite(val) ? val : 0
    const ratio = (maxAbs - safe) / (2 * maxAbs)
    return padT + Math.max(0, Math.min(1, ratio)) * plotH
  }

  const zeroY = yOf(0)
  const stepX = points.length > 0 ? plotW / points.length : plotW
  const barW = Math.max(6, Math.min(18, stepX * 0.28))

  const netLinePoints = points
    .map((p, idx) => {
      const cx = padL + idx * stepX + stepX / 2
      return `${cx.toFixed(1)},${yOf(p.net).toFixed(1)}`
    })
    .join(" ")

  return (
    <div className="min-w-0 max-w-full rounded-[5px] border border-border bg-secondary/25 p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="font-mono-num font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
          {isId
            ? "Kurva Lindung Nilai Dealer 0DTE RTH (09:30→16:00 ET)"
            : "0DTE RTH Dealer Hedge-Flow Curve (09:30→16:00 ET)"}
        </span>
        <div className="font-mono-num flex flex-wrap items-center gap-3 text-[10px] text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-[1px] bg-[var(--accent-phi)]" />
            <span>Charm ($M)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-[1px] bg-[var(--semantic-profit)]" />
            <span>Vanna+ ($M)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-[1px] bg-[var(--semantic-loss)]" />
            <span>Vanna− ($M)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-0.5 w-3 bg-[var(--ink-primary)]" />
            <span>{isId ? "Neto ($M)" : "Net Hedge ($M)"}</span>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={
          isId
            ? "Grafik aliran lindung nilai Charm dan Vanna 0DTE sepanjang sesi RTH"
            : "Intraday RTH 0DTE Charm and Vanna dealer hedge-flow chart"
        }
      >
        <line
          x1={padL}
          y1={padT}
          x2={width - padR}
          y2={padT}
          stroke="var(--border-subtle)"
          strokeDasharray="3 3"
          strokeWidth={1}
        />
        <line
          x1={padL}
          y1={zeroY}
          x2={width - padR}
          y2={zeroY}
          stroke="var(--border-strong)"
          strokeWidth={1.2}
        />
        <line
          x1={padL}
          y1={padT + plotH}
          x2={width - padR}
          y2={padT + plotH}
          stroke="var(--border-subtle)"
          strokeDasharray="3 3"
          strokeWidth={1}
        />

        <text
          x={padL - 6}
          y={padT + 4}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize={9.5}
          fontFamily="IBM Plex Mono, monospace"
        >
          +${maxAbs.toFixed(0)}M
        </text>
        <text
          x={padL - 6}
          y={zeroY + 3}
          textAnchor="end"
          fill="var(--ink-secondary)"
          fontSize={9.5}
          fontFamily="IBM Plex Mono, monospace"
        >
          $0
        </text>
        <text
          x={padL - 6}
          y={padT + plotH + 3}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize={9.5}
          fontFamily="IBM Plex Mono, monospace"
        >
          -${maxAbs.toFixed(0)}M
        </text>

        {points.map((p, idx) => {
          const cx = padL + idx * stepX + stepX / 2
          const charmY = yOf(p.charm)
          const vannaY = yOf(p.vanna)
          const charmTop = Math.min(zeroY, charmY)
          const charmH = Math.max(1, Math.abs(zeroY - charmY))
          const vannaTop = Math.min(zeroY, vannaY)
          const vannaH = Math.max(1, Math.abs(zeroY - vannaY))

          return (
            <g key={`${p.hourEt}-${idx}`}>
              <rect
                x={cx - barW - 1.5}
                y={charmTop}
                width={barW}
                height={charmH}
                rx={1.5}
                fill="var(--accent-phi)"
                fillOpacity={0.85}
              />
              <rect
                x={cx + 1.5}
                y={vannaTop}
                width={barW}
                height={vannaH}
                rx={1.5}
                fill={p.vanna >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"}
                fillOpacity={0.85}
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill="var(--ink-secondary)"
                fontSize={10}
                fontFamily="IBM Plex Mono, monospace"
              >
                {p.hourEt}
              </text>
            </g>
          )
        })}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--ink-primary)"
            strokeWidth={2}
            points={netLinePoints}
          />
        )}

        {points.map((p, idx) => {
          const cx = padL + idx * stepX + stepX / 2
          const cy = yOf(p.net)
          return (
            <circle
              key={`dot-${p.hourEt}-${idx}`}
              cx={cx}
              cy={cy}
              r={3}
              fill="var(--bg-surface)"
              stroke="var(--ink-primary)"
              strokeWidth={1.75}
            />
          )
        })}
      </svg>
    </div>
  )
}

export function QuantCharmVannaTimelineCard({
  dataOverride,
  isLoadingOverride
}: QuantCharmVannaTimelineCardProps) {
  const { locale, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"

  const query = useQuery({
    queryKey: ["watch", "quant", "wave-c"],
    queryFn: ({ signal }) => watchApi.quantWaveC(signal),
    staleTime: 120_000,
    retry: false,
    enabled: dataOverride === undefined && !isLoadingOverride
  })

  const bundle = dataOverride !== undefined ? dataOverride : query.data ?? null
  const loading = isLoadingOverride ?? (dataOverride === undefined && query.isLoading)
  const timeline = bundle?.charm_vanna_timeline ?? null

  const curvePoints = useMemo<readonly SanitizedCurvePoint[]>(() => {
    const raw: readonly WaveCCharmVannaHourPoint[] = Array.isArray(timeline?.hourly_rth_curve)
      ? timeline.hourly_rth_curve
      : []
    return raw.map((pt) => ({
      hourEt: String(pt.hour_et || "—"),
      charm: isFin(pt.charm_delta_m) ? pt.charm_delta_m : 0,
      vanna: isFin(pt.vanna_delta_m) ? pt.vanna_delta_m : 0,
      net: isFin(pt.net_hedge_m) ? pt.net_hedge_m : 0
    }))
  }, [timeline?.hourly_rth_curve])

  const voiFlows = useMemo<readonly WaveCVoiDealerFlowRow[]>(
    () => (Array.isArray(timeline?.voi_dealer_flows) ? timeline.voi_dealer_flows : []),
    [timeline?.voi_dealer_flows]
  )

  const inheritedPct = isFin(timeline?.inherited_oi_share_pct)
    ? Math.max(0, Math.min(100, timeline.inherited_oi_share_pct))
    : null
  const intradayPct = isFin(timeline?.intraday_flow_share_pct)
    ? Math.max(0, Math.min(100, timeline.intraday_flow_share_pct))
    : inheritedPct !== null
      ? Math.max(0, Math.min(100, 100 - inheritedPct))
      : null
  const splitDenom = (inheritedPct ?? 0) + (intradayPct ?? 0)
  const inheritedBarW = splitDenom > 0 && inheritedPct !== null ? (inheritedPct / splitDenom) * 100 : 50
  const intradayBarW = splitDenom > 0 && intradayPct !== null ? (intradayPct / splitDenom) * 100 : 50

  const momSig = timeline?.last_30m_momentum_signal ?? null
  const momUi = momentumMeta(momSig?.state ?? "NEUTRAL", isId)
  const momRationale =
    (isId ? momSig?.rationale_id : momSig?.rationale_en) ||
    (isId
      ? "Sinyal momentum 30 menit terakhir dikondisikan pada rezim GEX neto dan pergerakan sesi berjalan."
      : "Last-30m hedging momentum is conditioned on net GEX regime and rest-of-day return.")

  return (
    <FunnelPanel
      className="min-w-0 max-w-full overflow-x-clip"
      title={
        isId
          ? "Linimasa 0DTE Charm & Vanna RTH · Arus Pembukaan/Penutupan Dealer VOI"
          : "0DTE RTH Charm & Vanna Timeline · VOI Dealer Opening/Closing Flows"
      }
      stage="LOCAL"
      asOfUtc={timeline?.as_of_utc ?? bundle?.as_of_utc ?? null}
      beginnerSummary={
        isId
          ? "Memetakan proyeksi arus lindung nilai dealer 0DTE per jam (09:30→16:00 ET) dengan pemisahan OI warisan vs arus intraday, sinyal momentum 30 menit penutupan, serta rasio volume/OI dealer CME."
          : "Projects hourly RTH 0DTE dealer Charm and Vanna hedge flows (09:30→16:00 ET), splits Inherited-OI vs Intraday Flow, flags Last-30m hedging momentum, and tracks CME VOI opening vs closing dealer churn."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {timeline?.symbol && <Badge variant="phi">{timeline.symbol}</Badge>}
          {timeline?.net_gex_regime && (
            <Badge variant={gexRegimeVariant(timeline.net_gex_regime)}>
              {timeline.net_gex_regime}
            </Badge>
          )}
          <Badge variant="outline">DISPLAY_ONLY</Badge>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-[5px]" />
          <Skeleton className="h-52 w-full rounded-[5px]" />
          <Skeleton className="h-32 w-full rounded-[5px]" />
        </div>
      ) : !timeline ? (
        <div className="hairline-subtle flex h-32 items-center justify-center rounded-[5px] px-4 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu publikasi linimasa 0DTE Charm & Vanna (quant:wave_c_intel)."
            : "Awaiting 0DTE Charm & Vanna timeline snapshot (quant:wave_c_intel)."}
        </div>
      ) : (
        <div className="min-w-0 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="rounded-[5px] border border-border bg-secondary/35 p-3 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  <Waves size={13} aria-hidden="true" />
                  <span>
                    {isId ? "Komposisi OI Warisan vs Arus Intraday" : "Inherited-OI vs Intraday Flow Split"}
                  </span>
                </div>
                {isFin(timeline.spot) && (
                  <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                    Spot {timeline.spot.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex h-3 w-full overflow-hidden rounded-[3px] border border-border/70 bg-[var(--bg-subtle)]">
                <div
                  className="h-full transition-all"
                  style={{ width: `${inheritedBarW}%`, backgroundColor: "var(--accent-phi)" }}
                />
                <div
                  className="h-full transition-all"
                  style={{ width: `${intradayBarW}%`, backgroundColor: "var(--semantic-profit)" }}
                />
              </div>

              <div className="font-mono-num mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-[1px] bg-[var(--accent-phi)]" />
                  <span className="text-[var(--ink-secondary)]">
                    {isId ? "OI Warisan:" : "Inherited OI:"}
                  </span>
                  <strong className="text-foreground">{fmtPct(inheritedPct, 1)}</strong>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-[1px] bg-[var(--semantic-profit)]" />
                  <span className="text-[var(--ink-secondary)]">
                    {isId ? "Arus Intraday:" : "Intraday Flow:"}
                  </span>
                  <strong className="text-foreground">{fmtPct(intradayPct, 1)}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/35 p-3 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  <ClockCountdown size={13} aria-hidden="true" />
                  <span>{isId ? "Momentum Hedging 30 Menit Terakhir" : "Last-30m Hedging Momentum"}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={momUi.variant} className="text-[9.5px]">
                    {momUi.label}
                  </Badge>
                  {momSig?.gex_conditioned && (
                    <Badge variant="phi" className="text-[9px]">
                      GEX-Conditioned
                    </Badge>
                  )}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono-num inline-flex items-center gap-1 text-[11px] font-semibold text-foreground">
                  {isFin(momSig?.rest_of_day_ret_pct) && momSig.rest_of_day_ret_pct < 0 ? (
                    <TrendDown size={13} className="text-[var(--semantic-loss)]" aria-hidden="true" />
                  ) : (
                    <TrendUp size={13} className="text-[var(--semantic-profit)]" aria-hidden="true" />
                  )}
                  <span>RoD {fmtSignedPct(momSig?.rest_of_day_ret_pct, 2)}</span>
                </span>
                <p className="min-w-0 flex-1 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {momRationale}
                </p>
              </div>
            </div>
          </div>

          {curvePoints.length > 0 ? (
            <CharmVannaRthSvg points={curvePoints} isId={isId} />
          ) : (
            <div className="hairline-subtle flex h-24 items-center justify-center rounded-[5px] text-xs text-[var(--ink-muted)]">
              {isId
                ? "Kurva RTH per jam belum tersedia untuk sesi saat ini."
                : "Hourly RTH Charm/Vanna curve unavailable for the current session."}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "Arus Pembukaan & Penutupan Dealer (voi_daily)"
                  : "Dealer Opening & Closing Flow (voi_daily)"}
              </span>
              {curvePoints.length > 0 && (
                <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {isId ? "Penutupan 16:00 Neto:" : "16:00 Close Net:"}{" "}
                  <strong>{fmtSignedM(curvePoints[curvePoints.length - 1]?.net)}</strong>
                </span>
              )}
            </div>

            {voiFlows.length === 0 ? (
              <div className="hairline-subtle flex h-16 items-center justify-center rounded-[5px] text-xs text-[var(--ink-muted)]">
                {isId ? "Belum ada baris aliran voi_daily terbaru." : "No recent voi_daily dealer flow rows."}
              </div>
            ) : (
              <div className="max-w-full overflow-x-auto rounded-[5px] border border-border">
                <table className="font-mono-num w-full min-w-[440px] text-left text-[11px]">
                  <thead className="bg-secondary/60 text-[9.5px] text-[var(--ink-muted)] uppercase">
                    <tr className="border-b border-border">
                      <th className="px-2.5 py-1.5">{isId ? "Simbol" : "Symbol"}</th>
                      <th className="px-2.5 py-1.5 text-right">Vol / OI</th>
                      <th className="px-2.5 py-1.5 text-right">Δ OI</th>
                      <th className="px-2.5 py-1.5 text-center">{isId ? "Tipe Arus" : "Flow Type"}</th>
                      <th className="px-2.5 py-1.5 text-right">{isId ? "Per Tanggal" : "As Of"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/55">
                    {voiFlows.map((row) => (
                      <tr key={`${row.symbol}-${row.as_of ?? ""}`} className="hover:bg-secondary/35">
                        <td className="px-2.5 py-1.5 font-semibold">
                          {isImpactAssetSymbol(row.symbol) ? (
                            <button
                              type="button"
                              onClick={() => openAssetDeepDive(row.symbol)}
                              className="cursor-pointer text-[var(--accent-phi)] hover:underline"
                            >
                              {row.symbol}
                            </button>
                          ) : (
                            <span className="text-foreground">{row.symbol}</span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 text-right text-foreground">
                          {isFin(row.volume_oi_ratio) ? `${row.volume_oi_ratio.toFixed(2)}x` : "—"}
                        </td>
                        <td
                          className="px-2.5 py-1.5 text-right font-semibold"
                          style={{
                            color: !isFin(row.oi_change) || row.oi_change === 0
                              ? "var(--ink-secondary)"
                              : row.oi_change > 0
                                ? "var(--semantic-profit)"
                                : "var(--semantic-loss)"
                          }}
                        >
                          {fmtSignedInt(row.oi_change)}
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          <Badge variant={flowTypeVariant(row.flow_type)} className="text-[9px]">
                            {row.flow_type || "—"}
                          </Badge>
                        </td>
                        <td className="px-2.5 py-1.5 text-right text-[var(--ink-muted)]">
                          {row.as_of || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
