import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CheckCircle, Scales, Target, XCircle } from "@phosphor-icons/react"
import type {
  WaveCIntelBundle,
  WaveCNowcastResidualRow,
  WaveCStraddleMispricingRow
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { isImpactAssetSymbol } from "./quantUiHelpers"

type StraddleResidualTab = "all" | "nowcast" | "straddle"

export interface QuantStraddleResidualCardProps {
  readonly dataOverride?: WaveCIntelBundle | null
  readonly isLoadingOverride?: boolean
}

function isFin(val: number | null | undefined): val is number {
  return typeof val === "number" && Number.isFinite(val)
}

function fmtNum(val: number | null | undefined, digits = 2): string {
  return isFin(val) ? val.toFixed(digits) : "—"
}

function fmtSigned(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isFin(val)) return "—"
  return `${val > 0 ? "+" : ""}${val.toFixed(digits)}${suffix}`
}

function fmtPct(val: number | null | undefined, digits = 2): string {
  return isFin(val) ? `${val.toFixed(digits)}%` : "—"
}

function gateVariant(gate: string): "phi" | "warn" | "secondary" {
  const up = gate.toUpperCase()
  if (up === "GATED_SIGNAL") return "phi"
  if (up === "EXPERIMENTAL") return "warn"
  return "secondary"
}

function straddleVerdictVariant(verdict: string): "warn" | "loss" | "secondary" {
  const up = verdict.toUpperCase()
  if (up === "IV_CRUSH_RICH") return "warn"
  if (up === "UNDERPRICED_VOL") return "loss"
  return "secondary"
}

export function QuantStraddleResidualCard({
  dataOverride,
  isLoadingOverride
}: QuantStraddleResidualCardProps) {
  const { locale, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const [activeTab, setActiveTab] = useState<StraddleResidualTab>("all")

  const query = useQuery({
    queryKey: ["watch", "quant", "wave-c"],
    queryFn: ({ signal }) => watchApi.quantWaveC(signal),
    staleTime: 120_000,
    retry: false,
    enabled: dataOverride === undefined && !isLoadingOverride
  })

  const bundle = dataOverride !== undefined ? dataOverride : query.data ?? null
  const loading = isLoadingOverride ?? (dataOverride === undefined && query.isLoading)
  const block = bundle?.nowcast_residual_straddle ?? null

  const nowcasts = useMemo<readonly WaveCNowcastResidualRow[]>(
    () => (Array.isArray(block?.nowcasts) ? block.nowcasts : []),
    [block?.nowcasts]
  )

  const straddles = useMemo<readonly WaveCStraddleMispricingRow[]>(
    () => (Array.isArray(block?.straddles) ? block.straddles : []),
    [block?.straddles]
  )

  const gatedCount = useMemo(
    () => nowcasts.filter((r) => String(r.conviction_gate ?? "").toUpperCase() === "GATED_SIGNAL").length,
    [nowcasts]
  )

  const richCount = useMemo(
    () => straddles.filter((r) => String(r.verdict ?? "").toUpperCase() === "IV_CRUSH_RICH").length,
    [straddles]
  )

  const cheapCount = useMemo(
    () => straddles.filter((r) => String(r.verdict ?? "").toUpperCase() === "UNDERPRICED_VOL").length,
    [straddles]
  )

  const hasAny = nowcasts.length > 0 || straddles.length > 0

  return (
    <FunnelPanel
      className="min-w-0 max-w-full overflow-x-clip"
      title={
        isId
          ? "Nowcast Residual Konsensus (RQ-10v2) & Gauge Straddle IV vs Realized"
          : "RQ-10v2 Consensus-Residual Nowcast & Pre-Event Straddle IV vs Realized Gauge"
      }
      stage="LOCAL"
      asOfUtc={block?.as_of ?? bundle?.as_of_utc ?? null}
      beginnerSummary={
        isId
          ? "Bagian pertama memodelkan kejutan residual terhadap konsensus (dengan gerbang konviksi ketat & cek keselarasan Kalshi PMF). Bagian kedua membandingkan gerak tersirat straddle pra-event terhadap median/P75 historis untuk menandai IV mahal (IV_CRUSH_RICH) atau murah (UNDERPRICED_VOL)."
          : "Section 1 models consensus-surprise residuals with strict conviction gating and Kalshi PMF tail alignment. Section 2 compares pre-event option straddle implied moves against historical Median and P75 realized moves to flag IV_CRUSH_RICH vs UNDERPRICED_VOL."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="phi">RQ-10v2</Badge>
          {gatedCount > 0 && <Badge variant="profit">{gatedCount} GATED</Badge>}
          <Badge variant="outline">DISPLAY_ONLY</Badge>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-9 w-72 rounded-[5px]" />
          <Skeleton className="h-36 w-full rounded-[5px]" />
          <Skeleton className="h-36 w-full rounded-[5px]" />
        </div>
      ) : !hasAny ? (
        <div className="hairline-subtle flex h-32 items-center justify-center rounded-[5px] px-4 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot RQ-10v2 nowcast residual & straddle mispricing (quant:wave_c_intel)."
            : "Awaiting RQ-10v2 consensus-residual nowcast & straddle mispricing snapshot (quant:wave_c_intel)."}
        </div>
      ) : (
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label={isId ? "Bagian RQ-10v2 & Straddle" : "RQ-10v2 & Straddle Sections"}
              className="inline-flex flex-wrap gap-1 rounded-[5px] border border-border bg-secondary/40 p-1"
            >
              {(
                [
                  { id: "all", labelId: "Keduanya", labelEn: "Both Views" },
                  { id: "nowcast", labelId: `RQ-10v2 Residual (${nowcasts.length})`, labelEn: `RQ-10v2 Residual (${nowcasts.length})` },
                  { id: "straddle", labelId: `Straddle IV/RV (${straddles.length})`, labelEn: `Straddle IV/RV (${straddles.length})` }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "font-mono-num min-h-[30px] cursor-pointer rounded-[4px] border px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors",
                    activeTab === tab.id
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-card hover:text-foreground"
                  )}
                >
                  {isId ? tab.labelId : tab.labelEn}
                </button>
              ))}
            </div>

            <div className="font-mono-num flex flex-wrap items-center gap-1.5 text-[10px]">
              <Badge variant="warn">{richCount} IV_CRUSH_RICH</Badge>
              <Badge variant="loss">{cheapCount} UNDERPRICED_VOL</Badge>
            </div>
          </div>

          {(activeTab === "all" || activeTab === "nowcast") && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  <Target size={13} aria-hidden="true" />
                  <span>
                    {isId
                      ? "RQ-10v2 Nowcast Residual Konsensus & Validasi OOS"
                      : "RQ-10v2 Consensus-Residual Nowcast & OOS Validation"}
                  </span>
                </div>
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Gerbang |Z| >= 0.5σ + Kalshi PMF" : "Gate |Z| >= 0.5σ + Kalshi PMF"}
                </span>
              </div>

              {nowcasts.length === 0 ? (
                <div className="hairline-subtle flex h-20 items-center justify-center rounded-[5px] text-xs text-[var(--ink-muted)]">
                  {isId ? "Belum ada baris nowcast residual." : "No consensus-residual nowcast rows available."}
                </div>
              ) : (
                <div className="max-w-full overflow-x-auto rounded-[5px] border border-border">
                  <table className="font-mono-num w-full min-w-[720px] text-left text-[11px]">
                    <thead className="bg-secondary/60 text-[9.5px] text-[var(--ink-muted)] uppercase">
                      <tr className="border-b border-border">
                        <th className="px-2.5 py-2">{isId ? "Indikator" : "Indicator"}</th>
                        <th className="px-2 py-2 text-right">{isId ? "Konsensus" : "Consensus"}</th>
                        <th className="px-2 py-2 text-right">{isId ? "Est. Model" : "Model Est"}</th>
                        <th className="px-2 py-2 text-right">Residual</th>
                        <th className="px-2 py-2 text-right">Residual Z</th>
                        <th className="px-2 py-2 text-center">Kalshi PMF</th>
                        <th className="px-2 py-2 text-center">{isId ? "Status Gerbang" : "Gate Status"}</th>
                        <th className="px-2 py-2 text-right">OOS Skill</th>
                        <th className="px-2 py-2 text-right">Hit Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/55">
                      {nowcasts.map((row) => (
                        <tr key={row.indicator} className="hover:bg-secondary/35">
                          <td className="px-2.5 py-2">
                            <div className="font-semibold text-foreground">{row.label || row.indicator}</div>
                            <div className="text-[9.5px] text-[var(--ink-muted)]">
                              {row.indicator}
                              {row.direction ? ` · ${row.direction}` : ""}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right text-[var(--ink-secondary)]">
                            {fmtNum(row.consensus, 2)}
                          </td>
                          <td className="px-2 py-2 text-right font-semibold text-foreground">
                            {fmtNum(row.model_est, 2)}
                          </td>
                          <td
                            className="px-2 py-2 text-right font-semibold"
                            style={{
                              color: !isFin(row.residual_est) || row.residual_est === 0
                                ? "var(--ink-secondary)"
                                : row.residual_est > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                            }}
                          >
                            {fmtSigned(row.residual_est, 2)}
                          </td>
                          <td className="px-2 py-2 text-right font-semibold text-foreground">
                            {fmtSigned(row.residual_z, 2, "σ")}
                          </td>
                          <td className="px-2 py-2 text-center">
                            {row.kalshi_aligned === true ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--semantic-profit)]">
                                <CheckCircle size={12} aria-hidden="true" />
                                <span>{isId ? "Selaras" : "Aligned"}</span>
                              </span>
                            ) : row.kalshi_aligned === false ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--semantic-loss)]">
                                <XCircle size={12} aria-hidden="true" />
                                <span>{isId ? "Berbeda" : "Divergent"}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-[var(--ink-muted)]">N/A</span>
                            )}
                          </td>
                          <td className="px-2 py-2 text-center">
                            <Badge variant={gateVariant(row.conviction_gate)} className="text-[9px]">
                              {row.conviction_gate || "EXPERIMENTAL"}
                            </Badge>
                          </td>
                          <td
                            className="px-2 py-2 text-right font-semibold"
                            style={{
                              color: !isFin(row.oos_skill_pct)
                                ? "var(--ink-muted)"
                                : row.oos_skill_pct > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                            }}
                          >
                            {fmtSigned(row.oos_skill_pct, 1, "%")}
                          </td>
                          <td className="px-2 py-2 text-right text-foreground">
                            {isFin(row.hit_rate_pct) ? `${row.hit_rate_pct.toFixed(1)}%` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(activeTab === "all" || activeTab === "straddle") && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  <Scales size={13} aria-hidden="true" />
                  <span>
                    {isId
                      ? "Gauge Straddle Pra-Event: Implied % vs Realized Med / P75"
                      : "Pre-Event Straddle Gauge: Implied % vs Realized Med / P75"}
                  </span>
                </div>
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  IV/RV &gt;= 1.25 Rich · &lt;= 0.85 Underpriced
                </span>
              </div>

              {straddles.length === 0 ? (
                <div className="hairline-subtle flex h-20 items-center justify-center rounded-[5px] text-xs text-[var(--ink-muted)]">
                  {isId ? "Belum ada baris straddle mispricing." : "No pre-event straddle rows available."}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                  {straddles.map((row) => {
                    const implied = isFin(row.implied_move_pct) ? Math.max(0, row.implied_move_pct) : null
                    const med = isFin(row.realized_median_pct) ? Math.max(0, row.realized_median_pct) : null
                    const p75 = isFin(row.realized_p75_pct) ? Math.max(0, row.realized_p75_pct) : null
                    const scaleMax = Math.max(0.25, implied ?? 0, med ?? 0, p75 ?? 0) * 1.15
                    const impliedPos = implied !== null ? Math.min(100, (implied / scaleMax) * 100) : 0
                    const medW = med !== null ? Math.min(100, (med / scaleMax) * 100) : 0
                    const p75W = p75 !== null ? Math.min(100, (p75 / scaleMax) * 100) : 0
                    const canDeepDive = isImpactAssetSymbol(row.symbol)

                    return (
                      <div
                        key={`${row.event_family}-${row.symbol}`}
                        className="min-w-0 space-y-2 rounded-[5px] border border-border bg-secondary/35 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[9px]">
                              {row.event_family}
                            </Badge>
                            {canDeepDive ? (
                              <button
                                type="button"
                                onClick={() => openAssetDeepDive(row.symbol)}
                                className="font-mono-num cursor-pointer text-xs font-semibold text-[var(--accent-phi)] hover:underline"
                              >
                                {row.symbol}
                              </button>
                            ) : (
                              <span className="font-mono-num text-xs font-semibold text-foreground">
                                {row.symbol}
                              </span>
                            )}
                          </div>
                          <Badge variant={straddleVerdictVariant(row.verdict)} className="text-[9px]">
                            {row.verdict || "FAIR_VOL"}
                          </Badge>
                        </div>

                        <div className="font-mono-num grid grid-cols-3 gap-2 text-[10.5px]">
                          <div>
                            <div className="text-[9px] text-[var(--ink-muted)] uppercase">Implied</div>
                            <div className="font-semibold text-[var(--accent-phi)]">
                              {fmtPct(row.implied_move_pct, 2)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-[var(--ink-muted)] uppercase">Med / P75</div>
                            <div className="font-semibold text-foreground">
                              {fmtPct(row.realized_median_pct, 2)} / {fmtPct(row.realized_p75_pct, 2)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[9px] text-[var(--ink-muted)] uppercase">IV/RV</div>
                            <div className="font-semibold text-foreground">
                              {isFin(row.iv_rv_ratio) ? `${row.iv_rv_ratio.toFixed(2)}x` : "—"}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="relative h-2.5 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                            <div
                              className="absolute top-0 bottom-0 left-0 bg-[var(--ink-muted)]/35"
                              style={{ width: `${p75W}%` }}
                            />
                            <div
                              className="absolute top-0 bottom-0 left-0 bg-[var(--semantic-profit)]/75"
                              style={{ width: `${medW}%` }}
                            />
                            {implied !== null && (
                              <div
                                className="absolute top-0 bottom-0 w-[2.5px] bg-[var(--accent-phi)]"
                                style={{ left: `calc(${impliedPos.toFixed(1)}% - 1.25px)` }}
                              />
                            )}
                          </div>
                          <div className="font-mono-num flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                            <span>n={Number.isFinite(row.sample_n) ? row.sample_n : 0}</span>
                            <span>
                              {isId ? "Garis emas = Implied · Hijau = Med" : "Gold bar = Implied · Green = Med"}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
