import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { humanizeFlowToken } from "./flowLabels"
import { FlowI101CorpSovEtfCard } from "./FlowI101CorpSovEtfCard"

interface SectorRotationPayload {
  readonly as_of?: string | null
  readonly sectors?: readonly {
    readonly sector: string
    readonly change_1d_pct?: number | null
    readonly change_5d_pct?: number | null
    readonly change_20d_pct?: number | null
    readonly pe_ratio?: number | null
    readonly group?: string | null
  }[]
  readonly industries?: readonly {
    readonly industry: string
    readonly change_1d_pct?: number | null
    readonly change_20d_pct?: number | null
    readonly pe_ratio?: number | null
  }[]
  readonly signals?: {
    readonly cyclical_vs_defensive_20d_pct?: number | null
    readonly cyclical_vs_defensive_z?: number | null
    readonly tech_vs_value_pe_spread?: number | null
    readonly spx_erp_vs_dfii10_pct?: number | null
    readonly state?: string | null
  } | null
  readonly history?: readonly {
    readonly ts: string
    readonly cyc_def_spread_pct?: number | null
  }[]
}

interface CorporateMacroPayload {
  readonly as_of?: string | null
  readonly altman_z?: {
    readonly distress_pct?: number | null
    readonly sample_size?: number | null
    readonly non_fin_count?: number | null
    readonly as_of?: string | null
    readonly state?: string | null
  } | null
  readonly eps_revision?: {
    readonly diffusion_pct?: number | null
    readonly up_count?: number | null
    readonly down_count?: number | null
    readonly total_count?: number | null
    readonly as_of?: string | null
    readonly state?: string | null
  } | null
  readonly buybacks?: {
    readonly spx_ttm_b?: number | null
    readonly as_of?: string | null
    readonly sample_size?: number | null
  } | null
  readonly ai_capex?: {
    readonly hyperscaler_ttm_b?: number | null
    readonly yoy_pct?: number | null
    readonly companies?: readonly { readonly symbol: string; readonly ttm_b?: number | null }[]
    readonly as_of?: string | null
  } | null
  readonly china_rev_exposure?: {
    readonly median_foreign_pct?: number | null
    readonly median_china_pct?: number | null
    readonly top_exposed?: readonly {
      readonly symbol: string
      readonly china_pct?: number | null
      readonly foreign_pct?: number | null
    }[]
    readonly as_of?: string | null
  } | null
  readonly transcripts_nlp?: {
    readonly count?: number | null
    readonly latest_quarter?: string | null
    readonly avg_sentiment?: number | null
    readonly hawks_vs_doves_ratio?: number | null
    readonly mentions?: {
      readonly tariffs?: number | null
      readonly ai_capex?: number | null
      readonly margins?: number | null
      readonly recession?: number | null
      readonly pricing_power?: number | null
    } | null
    readonly recent?: readonly {
      readonly symbol: string
      readonly quarter?: string | number | null
      readonly year?: string | number | null
      readonly date?: string | null
      readonly sentiment_score?: number | null
      readonly key_themes?: readonly string[] | string | null
    }[]
  } | null
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isFiniteNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function fmtPct(v: number | null | undefined, digits = 1): string {
  if (!isFiniteNum(v)) return "—"
  return `${v.toFixed(digits)}%`
}

function stateVariant(state: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").toUpperCase()
  if (s.includes("RISK_ON") || s.includes("CYCLICAL") || s.includes("HEALTHY") || s.includes("UPGRADE") || s.includes("BULL") || s.includes("LOW")) {
    return "profit"
  }
  if (s.includes("ELEVATED") || s.includes("WATCH") || s.includes("MIXED") || s.includes("CAUTIOUS")) {
    return "warn"
  }
  if (s.includes("STRESS") || s.includes("DEFENSIVE") || s.includes("DISTRESS") || s.includes("DOWNGRADE") || s.includes("BEAR") || s.includes("HIGH")) {
    return "loss"
  }
  return "outline"
}

function deltaColor(v: number | null | undefined): string {
  if (!isFiniteNum(v) || v === 0) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

interface DeepBundlePanelProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function SectorRotationCorporateCard({ isId, deepBundles, asOfUtc }: DeepBundlePanelProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)

  const rotation = (deepBundles?.sector_rotation ?? null) as SectorRotationPayload | null
  const corp = (deepBundles?.corporate_macro ?? null) as CorporateMacroPayload | null

  const sectors = rotation?.sectors ?? []
  const signals = rotation?.signals ?? null
  const history = useMemo(() => [...(rotation?.history ?? [])], [rotation?.history])
  const mentions = corp?.transcripts_nlp?.mentions ?? null
  const recentTranscripts = corp?.transcripts_nlp?.recent ?? []

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? "Rotasi 11 Sektor GICS, Valuasi P/E & Equity Risk Premium"
            : "11-Sector GICS Rotation, P/E Valuation & Equity Risk Premium"
        }
        stage="LOCAL"
        glossaryKey="sector_rotation_pe"
        asOfUtc={rotation?.as_of ?? asOfUtc}
        headerRight={
          signals?.state ? (
            <Badge variant={stateVariant(signals.state)}>{humanizeFlowToken(signals.state)}</Badge>
          ) : undefined
        }
        beginnerSummary={
          isId
            ? "Memantau kinerja 1D/5D/20D dan P/E lintas 11 sektor GICS AS, selisih Siklikal vs Defensif 20D, selisih P/E Tech vs Value, serta Equity Risk Premium S&P 500 terhadap TIPS 10Y."
            : "Tracks 1D/5D/20D performance and P/E ratios across 11 US GICS sectors, Cyclical vs Defensive 20D spread, Tech vs Value P/E spread, and SPX ERP over 10Y TIPS."
        }
      >
        {!rotation || (sectors.length === 0 && !signals && history.length === 0) ? (
          <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId ? "Menunggu snapshot rotasi 11 sektor GICS." : "Awaiting 11-sector GICS rotation snapshot."}
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {signals && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Siklikal vs Defensif 20D" : "Cyclical vs Defensive 20D"}
                  </div>
                  <div
                    className="font-mono-num mt-0.5 text-base font-semibold"
                    style={{ color: deltaColor(signals.cyclical_vs_defensive_20d_pct) }}
                  >
                    {fmtSigned(signals.cyclical_vs_defensive_20d_pct, 2, "%")}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Cyc/Def Z-Score
                  </div>
                  <div
                    className="font-mono-num mt-0.5 text-base font-semibold"
                    style={{ color: deltaColor(signals.cyclical_vs_defensive_z) }}
                  >
                    {fmtSigned(signals.cyclical_vs_defensive_z, 2, "σ")}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Tech vs Value P/E
                  </div>
                  <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                    {fmtSigned(signals.tech_vs_value_pe_spread, 1, "x")}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    SPX ERP vs DFII10
                  </div>
                  <div className="font-mono-num mt-0.5 text-base font-semibold text-[var(--accent-phi)]">
                    {fmtSigned(signals.spx_erp_vs_dfii10_pct, 2, "%")}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className={history.length > 1 ? "lg:col-span-7" : "lg:col-span-12"}>
                {sectors.length > 0 && (
                  <div className="overflow-x-auto rounded-[4px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-1.5">{isId ? "Sektor GICS" : "GICS Sector"}</th>
                          <th className="px-2 py-1.5">{isId ? "Grup" : "Group"}</th>
                          <th className="px-2 py-1.5 text-right">1D</th>
                          <th className="px-2 py-1.5 text-right">5D</th>
                          <th className="px-2 py-1.5 text-right">20D</th>
                          <th className="px-2 py-1.5 text-right">P/E</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {sectors.map((s) => (
                          <tr key={s.sector}>
                            <td className="px-2.5 py-1.5 font-sans font-medium text-foreground">{s.sector}</td>
                            <td className="px-2 py-1.5">
                              {s.group ? <Badge variant="outline">{humanizeFlowToken(s.group)}</Badge> : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right" style={{ color: deltaColor(s.change_1d_pct) }}>
                              {fmtSigned(s.change_1d_pct, 2, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right" style={{ color: deltaColor(s.change_5d_pct) }}>
                              {fmtSigned(s.change_5d_pct, 2, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold" style={{ color: deltaColor(s.change_20d_pct) }}>
                              {fmtSigned(s.change_20d_pct, 2, "%")}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {isFiniteNum(s.pe_ratio) ? `${s.pe_ratio.toFixed(1)}x` : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {history.length > 1 && (
                <div className="lg:col-span-5">
                  <div className="mb-1.5 font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Histori Spread Siklikal vs Defensif (%)" : "Cyclical vs Defensive Spread History (%)"}
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={history} margin={{ left: 0, right: 10 }}>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                        <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                        <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                        <ReferenceLine y={0} stroke="var(--border-strong)" />
                        <Area type="monotone" dataKey="cyc_def_spread_pct" name="Cyc − Def (%)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} connectNulls isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? "Siklus Makro Korporasi (Altman-Z · Revisi EPS · Buyback · AI CapEx · Tiongkok · Transkrip NLP)"
            : "Corporate Macro Cycle (Altman-Z · EPS Revisions · Buybacks · AI CapEx · China Rev · Transcripts NLP)"
        }
        stage="LOCAL"
        glossaryKey="corporate_macro_cycle"
        asOfUtc={corp?.as_of ?? asOfUtc}
        beginnerSummary={
          isId
            ? "Agregat kesehatan neraca korporasi S&P 500: porsi stres Altman-Z, difusi revisi EPS analis, buyback TTM, belanja modal AI hyperscaler, eksposur pendapatan Tiongkok, dan sentimen transkrip kuartalan."
            : "Bottom-up S&P 500 corporate telemetry: Altman-Z distress ratio, analyst EPS revision diffusion, TTM buybacks, hyperscaler AI CapEx, Greater China revenue exposure, and earnings transcript NLP."
        }
      >
        {!corp ? (
          <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId ? "Menunggu snapshot siklus makro korporasi." : "Awaiting corporate macro cycle snapshot."}
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Altman-Z Distress</span>
                  {corp.altman_z?.state && (
                    <Badge variant={stateVariant(corp.altman_z.state)}>
                      {humanizeFlowToken(corp.altman_z.state)}
                    </Badge>
                  )}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {fmtPct(corp.altman_z?.distress_pct, 1)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isFiniteNum(corp.altman_z?.non_fin_count)
                    ? `${corp.altman_z.non_fin_count} non-fin`
                    : "—"}
                  {isFiniteNum(corp.altman_z?.sample_size) ? ` / ${corp.altman_z.sample_size}` : ""}
                  {corp.altman_z?.as_of ? ` · ${corp.altman_z.as_of.slice(0, 10)}` : ""}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">EPS Revision Diff.</span>
                  {corp.eps_revision?.state && (
                    <Badge variant={stateVariant(corp.eps_revision.state)}>
                      {humanizeFlowToken(corp.eps_revision.state)}
                    </Badge>
                  )}
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color: !isFiniteNum(corp.eps_revision?.diffusion_pct)
                      ? "var(--ink-primary)"
                      : corp.eps_revision.diffusion_pct >= 60
                        ? "var(--semantic-profit)"
                        : corp.eps_revision.diffusion_pct <= 40
                          ? "var(--semantic-loss)"
                          : "var(--ink-primary)"
                  }}
                >
                  {fmtPct(corp.eps_revision?.diffusion_pct, 1)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  ↑{corp.eps_revision?.up_count ?? "—"} / ↓{corp.eps_revision?.down_count ?? "—"} ({corp.eps_revision?.total_count ?? "—"})
                  {corp.eps_revision?.as_of ? ` · ${corp.eps_revision.as_of.slice(0, 10)}` : ""}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">SPX Buybacks TTM</div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {isFiniteNum(corp.buybacks?.spx_ttm_b) ? `$${corp.buybacks.spx_ttm_b.toFixed(0)}B` : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isFiniteNum(corp.buybacks?.sample_size) ? `n=${corp.buybacks.sample_size}` : "—"}
                  {corp.buybacks?.as_of ? ` · ${corp.buybacks.as_of.slice(0, 10)}` : ""}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">AI CapEx TTM</span>
                  {isFiniteNum(corp.ai_capex?.yoy_pct) && (
                    <span className="font-mono-num text-[10px]" style={{ color: deltaColor(corp.ai_capex.yoy_pct) }}>
                      {fmtSigned(corp.ai_capex.yoy_pct, 1, "% YoY")}
                    </span>
                  )}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--accent-phi)]">
                  {isFiniteNum(corp.ai_capex?.hyperscaler_ttm_b) ? `$${corp.ai_capex.hyperscaler_ttm_b.toFixed(1)}B` : "—"}
                </div>
                <div className="mt-0.5 truncate font-mono-num text-[9px] text-[var(--ink-muted)]">
                  {(corp.ai_capex?.companies ?? [])
                    .slice(0, 4)
                    .map((c) => `${c.symbol} $${isFiniteNum(c.ttm_b) ? c.ttm_b.toFixed(0) : "—"}B`)
                    .join(" · ") || "—"}
                  {corp.ai_capex?.as_of ? ` · ${corp.ai_capex.as_of.slice(0, 10)}` : ""}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Eksposur Rev Tiongkok" : "Greater China Rev"}
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  {fmtPct(corp.china_rev_exposure?.median_china_pct, 1)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  Foreign med {fmtPct(corp.china_rev_exposure?.median_foreign_pct, 1)}
                  {corp.china_rev_exposure?.as_of ? ` · ${corp.china_rev_exposure.as_of.slice(0, 10)}` : ""}
                </div>
              </div>
            </div>

            {(corp.china_rev_exposure?.top_exposed?.length || corp.transcripts_nlp) && (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                {corp.transcripts_nlp && (
                  <div className="rounded-[4px] border border-border bg-secondary/50 p-3 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                        {isId
                          ? `Bellwether Transcripts NLP (${corp.transcripts_nlp.count ?? 0} Transkrip · ${corp.transcripts_nlp.latest_quarter ?? "—"})`
                          : `Bellwether Transcripts NLP (${corp.transcripts_nlp.count ?? 0} Calls · ${corp.transcripts_nlp.latest_quarter ?? "—"})`}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            !isFiniteNum(corp.transcripts_nlp.avg_sentiment) ||
                            corp.transcripts_nlp.avg_sentiment === 0
                              ? "outline"
                              : corp.transcripts_nlp.avg_sentiment > 0
                                ? "profit"
                                : "loss"
                          }
                        >
                          Sent {fmtSigned(corp.transcripts_nlp.avg_sentiment, 2)}
                        </Badge>
                        {isFiniteNum(corp.transcripts_nlp.hawks_vs_doves_ratio) && (
                          <Badge variant="outline">H/D {corp.transcripts_nlp.hawks_vs_doves_ratio.toFixed(2)}x</Badge>
                        )}
                      </div>
                    </div>

                    {mentions && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[
                          { label: "Tariffs", count: mentions.tariffs },
                          { label: "AI CapEx", count: mentions.ai_capex },
                          { label: "Margins", count: mentions.margins },
                          { label: "Recession", count: mentions.recession },
                          { label: "Pricing Power", count: mentions.pricing_power }
                        ].map((m) => (
                          <span
                            key={m.label}
                            className="font-mono-num rounded-[3px] border border-border bg-background/60 px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]"
                          >
                            {m.label}: <strong className="text-foreground">{m.count ?? 0}</strong>
                          </span>
                        ))}
                      </div>
                    )}

                    {recentTranscripts.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {recentTranscripts.slice(0, 6).map((t) => (
                          <span
                            key={`${t.symbol}-${t.year ?? ""}-${t.quarter ?? ""}`}
                            className="font-mono-num rounded-[3px] border border-border/80 bg-secondary px-2 py-0.5 text-[10px]"
                          >
                            <span className="font-semibold text-foreground">{t.symbol}</span>{" "}
                            <span className="text-[var(--ink-muted)]">Q{t.quarter ?? "?"}</span>{" "}
                            <span style={{ color: deltaColor(t.sentiment_score) }}>
                              {fmtSigned(t.sentiment_score, 2)}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(corp.china_rev_exposure?.top_exposed?.length ?? 0) > 0 && (
                  <div className="rounded-[4px] border border-border bg-secondary/50 p-3 lg:col-span-4">
                    <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      {isId ? "Emiten Eksposur Tiongkok Tertinggi" : "Top China Revenue Exposure"}
                    </div>
                    <div className="mt-2 space-y-1 font-mono-num text-[11px]">
                      {(corp.china_rev_exposure?.top_exposed ?? []).slice(0, 5).map((e) => (
                        <div key={e.symbol} className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{e.symbol}</span>
                          <span className="text-[var(--semantic-warn)]">CN {fmtPct(e.china_pct, 1)}</span>
                          <span className="text-[var(--ink-muted)]">Intl {fmtPct(e.foreign_pct, 1)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </FunnelPanel>

      <FlowI101CorpSovEtfCard
        variant="equity"
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
      />
    </div>
  )
}
