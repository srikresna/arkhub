import { useMemo } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
  Cell
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { bundleLatest, type BundleMap } from "./macroHelpers"
import { MacroFairValueCard } from "./MacroFairValueCard"

export interface NominalCurveInput {
  readonly seriesId: string
  readonly tenor: string
  readonly today: number
  readonly ago1m: number | null
  readonly ago1y: number | null
  readonly ts?: string | null
  readonly sourceLabel?: string
  readonly pillarTag?: string | null
  readonly derived?: boolean
}

export interface RealSpreadInput {
  readonly seriesId: string
  readonly label: string
  readonly kind: string
  readonly value: number
  readonly ts?: string | null
  readonly sourceTag?: string
  readonly derived?: boolean
}

export interface YieldCurveExpectationsInput {
  readonly irp_10y_bp?: number | null
  readonly irp_model_10y_bp?: number | null
  readonly tips_liq_10y_bp?: number | null
  readonly expinf_1y?: number | null
  readonly expinf_10y?: number | null
  readonly model_ts?: string | null
}

export function resolveIrp10yDisplay(
  expData: YieldCurveExpectationsInput | null | undefined,
  irpModel10y: { readonly value: number } | null
): { readonly bp: number | null; readonly label: string } {
  const modelBp =
    typeof expData?.irp_model_10y_bp === "number" && Number.isFinite(expData.irp_model_10y_bp)
      ? Number(expData.irp_model_10y_bp.toFixed(1))
      : irpModel10y && Number.isFinite(irpModel10y.value)
        ? Number((irpModel10y.value * 100).toFixed(1))
        : null
  if (modelBp !== null) {
    return { bp: modelBp, label: "IRP 10Y" }
  }
  const marketDiffBp =
    typeof expData?.irp_10y_bp === "number" && Number.isFinite(expData.irp_10y_bp)
      ? Number(expData.irp_10y_bp.toFixed(1))
      : null
  return { bp: marketDiffBp, label: "BEI − ExpInf" }
}

interface MacroYieldCurveSectionProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly nominalCurve: readonly NominalCurveInput[]
  readonly realAndSpreads: readonly RealSpreadInput[]
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function MacroYieldCurveSection({
  isId,
  asOfUtc,
  nominalCurve,
  realAndSpreads,
  bundles,
  deepBundles
}: MacroYieldCurveSectionProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const acmCurve = useMemo(() => {
    const specs: readonly (readonly [string, string])[] = [
      ["NYFED:ACMTP01", "1Y"],
      ["NYFED:ACMTP02", "2Y"],
      ["NYFED:ACMTP05", "5Y"],
      ["NYFED:ACMTP10", "10Y"]
    ]
    return specs
      .map(([sid, tenor]) => {
        const l = bundleLatest(bundles, sid)
        return l ? { seriesId: sid, tenor, premium: Number(l.value.toFixed(2)), ts: l.ts } : null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [bundles])

  const expData = (deepBundles?.expectations ?? null) as YieldCurveExpectationsInput | null

  const lwRstar = bundleLatest(bundles, "NYFED:LW_RSTAR")
  const hlwRstar = bundleLatest(bundles, "NYFED:HLW_RSTAR")
  const kimWright10y = bundleLatest(bundles, "FRED:THREEFYTP10")
  const realModel1y = bundleLatest(bundles, "CLEVE:REALRATE_1Y")
  const realModel10y = bundleLatest(bundles, "CLEVE:REALRATE_10Y")
  const irpModel10y = bundleLatest(bundles, "CLEVE:IRP_10Y_MODEL")
  const rrpModel10y = bundleLatest(bundles, "CLEVE:RRP_10Y_MODEL")
  const exp1y = expData?.expinf_1y ?? bundleLatest(bundles, "CLEVE:EXPINF_1Y")?.value ?? null
  const exp10y = expData?.expinf_10y ?? bundleLatest(bundles, "CLEVE:EXPINF_10Y")?.value ?? null
  const irpResolved = resolveIrp10yDisplay(expData, irpModel10y)
  const irpDisplayBp = irpResolved.bp
  const rrpOrLiqBp =
    expData?.tips_liq_10y_bp ??
    (rrpModel10y ? Number((rrpModel10y.value * 100).toFixed(1)) : null)
  const irpModelTs = expData?.model_ts ?? irpModel10y?.ts ?? null

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6">
          <FunnelPanel
            title={isId ? "Kurva Yield Nominal Treasury AS Penuh (O/N s.d. 30Y · Hari Ini vs 1B vs 1T)" : "Full US Treasury Nominal Yield Curve (O/N to 30Y · Today vs 1M vs 1Y)"}
            stage="LOCAL"
            glossaryKey="yield_curve"
            asOfUtc={asOfUtc}
            headerRight={
              <GlossaryTerm
                termKey="curve_factors"
                label={isId ? "Faktor Kurva" : "Curve Factors"}
                className="text-[11px]"
              />
            }
            beginnerSummary={
              isId
                ? "Menampilkan seluruh tenor yang tersedia (O/N, 1M, 3M, 6M, 1Y, 2Y, 3Y, 5Y, 7Y, 10Y, 20Y, 30Y). Klik baris tenor mana saja di bawah grafik untuk audit sumber data."
                : "Displays every available maturity (O/N, 1M, 3M, 6M, 1Y, 2Y, 3Y, 5Y, 7Y, 10Y, 20Y, 30Y). Click any tenor below to audit source provenance."
            }
          >
            {nominalCurve.length > 0 ? (
              <div className="space-y-3">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={[...nominalCurve]} margin={{ left: 2, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} domain={["auto", "auto"]} unit="%" />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="today" name={isId ? "Hari Ini (%)" : "Today (%)"} stroke={palette.gold} strokeWidth={2.4} dot={{ r: 3 }} isAnimationActive={false} />
                      <Line type="monotone" dataKey="ago1m" name={isId ? "1 Bulan Lalu (%)" : "1M Ago (%)"} stroke={palette.blue} strokeWidth={1.6} strokeDasharray="5 3" connectNulls isAnimationActive={false} />
                      <Line type="monotone" dataKey="ago1y" name={isId ? "1 Tahun Lalu (%)" : "1Y Ago (%)"} stroke={palette.slate} strokeWidth={1.4} strokeDasharray="2 3" connectNulls isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {nominalCurve.map((c) => {
                    const deltaBp = c.ago1m !== null ? Math.round((c.today - c.ago1m) * 100) : null
                    return (
                      <button
                        key={`${c.tenor}-${c.seriesId}`}
                        type="button"
                        onClick={() => openSeriesProvenance(c.seriesId)}
                        className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">{c.tenor}</span>
                          {c.pillarTag && (
                            <span className="font-mono-num rounded-[2px] bg-background/70 px-1 text-[9px] text-[var(--ink-secondary)]">
                              {c.pillarTag === "Pilar A" && !isId ? "Pillar A" : c.pillarTag}
                            </span>
                          )}
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                          {c.today.toFixed(2)}%
                        </div>
                        <div className="font-mono-num flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                          <span>{c.ts ?? "—"}</span>
                          {deltaBp !== null && (
                            <span style={{ color: deltaBp > 0 ? "var(--semantic-loss)" : deltaBp < 0 ? "var(--semantic-profit)" : "var(--ink-muted)" }}>
                              {deltaBp >= 0 ? `+${deltaBp}` : deltaBp}bp
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Snapshot kurva yield belum tersedia." : "Yield curve snapshot unavailable."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Real Yield (TIPS), Breakeven Inflasi & Spread Kurva Penuh" : "Real Yields (TIPS), Breakevens & Full Curve Spreads"}
            stage="LOCAL"
            glossaryKey="pillar_b"
            headerRight={
              <GlossaryTerm
                termKey="curve_factors"
                label={isId ? "Level / Slope / Curvature" : "Level / Slope / Curvature"}
                className="text-[11px]"
              />
            }
            beginnerSummary={
              isId
                ? "Menampilkan TIPS 5Y & 10Y, Breakeven 5Y/10Y/5Y5Y, serta spread 10Y−3M, 2s10s, 2s30s, dan 10s30s. Klik kartu di bawah grafik untuk melihat histori dan sumber data."
                : "Exposes 5Y/10Y TIPS real yields, 5Y/10Y/5Y5Y breakevens, and 10Y−3M, 2s10s, 2s30s, 10s30s spreads. Click any tile for source provenance."
            }
          >
            {realAndSpreads.length > 0 ? (
              <div className="space-y-3">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[...realAndSpreads]} margin={{ left: 2, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} interval={0} angle={-14} textAnchor="end" height={42} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} unit="%" />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="value" name="Rate / Spread (%)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {realAndSpreads.map((entry) => (
                          <Cell
                            key={`${entry.label}-${entry.seriesId}`}
                            fill={
                              entry.kind === "Spread"
                                ? entry.value >= 0
                                  ? palette.emerald
                                  : palette.rose
                                : entry.kind === "TIPS"
                                  ? palette.violet
                                  : palette.gold
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {realAndSpreads.map((entry) => (
                    <button
                      key={`${entry.label}-${entry.seriesId}`}
                      type="button"
                      onClick={() => openSeriesProvenance(entry.seriesId)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-medium text-[var(--ink-secondary)]">{entry.label}</span>
                        <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">{entry.kind}</span>
                      </div>
                      <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                        {entry.kind === "Spread" && entry.value > 0 ? `+${entry.value.toFixed(2)}%` : `${entry.value.toFixed(2)}%`}
                      </div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        {entry.sourceTag ?? entry.seriesId} · {entry.ts ?? "—"}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs text-[var(--ink-muted)]">
                No TIPS/Breakeven data
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "NY Fed ACM Term Premium (1Y–10Y) & Pembanding Kim-Wright" : "NY Fed ACM Term Premium Curve (1Y–10Y) & Kim-Wright"}
            stage="LOCAL"
            glossaryKey="acm_term_premium"
            beginnerSummary={
              isId
                ? "Term Premium adalah premi ekstra yang diminta investor untuk memegang obligasi jangka panjang (terkait defisit fiskal dan ketidakpastian inflasi). Klik tenor di bawah untuk audit sumber data."
                : "Extra compensation investors demand to hold longer-dated Treasuries; click any maturity below for source provenance."
            }
          >
            {acmCurve.length > 0 ? (
              <div className="space-y-3">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={acmCurve} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                      <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="premium" name="ACM Term Premium (%)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                        {acmCurve.map((entry) => (
                          <Cell key={entry.seriesId} fill={entry.premium >= 0 ? palette.gold : palette.blue} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {acmCurve.map((a) => (
                    <button
                      key={a.seriesId}
                      type="button"
                      onClick={() => openSeriesProvenance(a.seriesId)}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">ACM {a.tenor}</div>
                      <div className="font-mono-num text-sm font-semibold">{a.premium >= 0 ? `+${a.premium.toFixed(2)}%` : `${a.premium.toFixed(2)}%`}</div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{a.ts}</div>
                    </button>
                  ))}
                  {kimWright10y && (
                    <button
                      type="button"
                      onClick={() => openSeriesProvenance("FRED:THREEFYTP10")}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                    >
                      <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">KW 10Y</div>
                      <div className="font-mono-num text-sm font-semibold">{kimWright10y.value >= 0 ? `+${kimWright10y.value.toFixed(2)}%` : `${kimWright10y.value.toFixed(2)}%`}</div>
                      <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{kimWright10y.ts}</div>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="hairline-subtle flex h-52 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Menunggu data NY Fed ACM Term Premium." : "Awaiting NY Fed ACM Term Premium."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "R-Star (Suku Bunga Netral) & Model Real Rate / IRP Cleveland Fed" : "Neutral Rate (R-Star) & Cleveland Fed Real Rate / IRP Model"}
            stage="LOCAL"
            glossaryKey="r_star"
            beginnerSummary={
              isId
                ? "Jika suku bunga riil berada jauh di atas R-Star (bunga netral), kebijakan The Fed bersifat restriktif. Semua kartu dapat diklik untuk audit sumber data."
                : "Compares policy stance against natural neutral R-Star and decomposes market breakevens into expected inflation, model real rates, and IRP."
            }
          >
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
              <button
                type="button"
                onClick={() => openSeriesProvenance("NYFED:LW_RSTAR")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">NYFED LW R-STAR</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--accent-phi)]">
                  {lwRstar ? `${lwRstar.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{lwRstar?.ts ?? "—"}</div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("NYFED:HLW_RSTAR")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">NYFED HLW R-STAR</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {hlwRstar ? `${hlwRstar.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {hlwRstar?.ts ?? "—"} · {isId ? "Pilar A" : "Pillar A"}
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:EXPINF_10Y")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">CLEVE EXPINF 1Y/10Y</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {exp1y !== null ? `${exp1y.toFixed(2)}%` : "—"} / {exp10y !== null ? `${exp10y.toFixed(2)}%` : "—"}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Ekspektasi inflasi model" : "Model expected inflation"}
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:IRP_10Y_MODEL")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {expData?.tips_liq_10y_bp !== null && expData?.tips_liq_10y_bp !== undefined
                    ? `${irpResolved.label} / TIPS LIQ`
                    : `${irpResolved.label} / REAL RP`}
                </div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {irpDisplayBp !== null ? `${irpDisplayBp > 0 ? "+" : ""}${irpDisplayBp.toFixed(1)} bp` : "—"} /{" "}
                  {rrpOrLiqBp !== null ? `${rrpOrLiqBp > 0 ? "+" : ""}${rrpOrLiqBp.toFixed(1)} bp` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {irpModelTs ?? "—"} · Cleveland Fed
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:REALRATE_1Y")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">MODEL REAL 1Y</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {realModel1y ? `${realModel1y.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{realModel1y?.ts ?? "—"}</div>
              </button>

              <button
                type="button"
                onClick={() => openSeriesProvenance("CLEVE:REALRATE_10Y")}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-3 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">MODEL REAL 10Y</div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {realModel10y ? `${realModel10y.value.toFixed(2)}%` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{realModel10y?.ts ?? "—"}</div>
              </button>
            </div>
          </FunnelPanel>
        </div>
      </div>

      <MacroFairValueCard isId={isId} defaultAnchor="DGS10" />
    </div>
  )
}
