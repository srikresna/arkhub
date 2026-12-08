import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell
} from "recharts"
import type { WatchDomainRawRow } from "@/lib/api"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  mergeDateTimelines,
  parseFiscalFallback,
  type BundleMap
} from "./macroHelpers"
import { MacroI106FiscalDivergenceCard } from "./MacroI106FiscalDivergenceCard"

interface MacroFinancialConditionsPanelProps {
  readonly isId: boolean
  readonly bundles: BundleMap | undefined
}

export function MacroFinancialConditionsPanel({
  isId,
  bundles
}: MacroFinancialConditionsPanelProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const anfciTimeline = useMemo(() => {
    return bundlePoints(bundles, "FRED:ANFCI")
      .slice(-80)
      .map(([ts, v]) => ({ ts: ts.slice(0, 10), anfci: Number(v.toFixed(3)) }))
  }, [bundles])

  const repoDispersion = useMemo(() => {
    return mergeDateTimelines(
      [
        { key: "p1", points: bundlePoints(bundles, "NYFED:SOFR_P1") },
        { key: "p25", points: bundlePoints(bundles, "NYFED:SOFR_P25") },
        { key: "p75", points: bundlePoints(bundles, "NYFED:SOFR_P75") },
        { key: "p99", points: bundlePoints(bundles, "NYFED:SOFR_P99") }
      ],
      45
    )
  }, [bundles])

  const wresbal = bundleLatest(bundles, "FRED:WRESBAL")
  const m2 = bundleLatest(bundles, "FRED:M2SL")
  const srf = bundleLatest(bundles, "NYFED:SRF_TOTAL")

  return (
    <FunnelPanel
      title={isId ? "Kondisi Finansial (ANFCI) & Pipa Repo SOFR (P1–P99)" : "Financial Conditions (ANFCI) & SOFR Repo Dispersion"}
      stage="LOCAL"
      glossaryKey="pillar_f"
      beginnerSummary={
        isId
          ? "ANFCI < 0 = kondisi finansial longgar; > 0 = ketat. Jika SOFR P99 (persentil tertinggi) melompat jauh di atas P25, terjadi perebutan uang tunai di pasar repo perbankan."
          : "Negative ANFCI indicates loose financial conditions; widening SOFR P99–P1 spread warns of repo funding stress."
      }
    >
      {anfciTimeline.length > 1 && (
        <div className="mb-3 h-36 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={anfciTimeline} margin={{ left: 0, right: 10 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
              <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
              <ReferenceLine y={0} stroke="var(--border-strong)" />
              <Area type="monotone" dataKey="anfci" name="Chicago Fed ANFCI" stroke={palette.emerald} fill={palette.emeraldFill} strokeWidth={1.8} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {repoDispersion.length > 1 && (
        <div className="mb-3 h-32 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={repoDispersion} margin={{ left: 0, right: 10 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={18} />
              <YAxis domain={["auto", "auto"]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
              <Line type="monotone" dataKey="p99" name="SOFR P99 (%)" stroke={palette.rose} strokeWidth={1.6} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="p75" name="SOFR P75 (%)" stroke={palette.gold} strokeWidth={1.3} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="p25" name="SOFR P25 (%)" stroke={palette.cyan} strokeWidth={1.3} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="p1" name="SOFR P1 (%)" stroke={palette.blue} strokeWidth={1.3} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
        <button
          type="button"
          onClick={() => openSeriesProvenance("FRED:WRESBAL")}
          className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
        >
          <div className="text-[10px] text-[var(--ink-muted)]">Reserves</div>
          <div className="font-mono-num font-semibold">
            {wresbal ? `$${Math.round(wresbal.value / 1000).toLocaleString("en-US")}B` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{wresbal?.ts ?? "—"}</div>
        </button>
        <button
          type="button"
          onClick={() => openSeriesProvenance("FRED:M2SL")}
          className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
        >
          <div className="text-[10px] text-[var(--ink-muted)]">M2 Supply</div>
          <div className="font-mono-num font-semibold">
            {m2 ? `$${(m2.value / 1000).toFixed(2)}T` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{m2?.ts ?? "—"}</div>
        </button>
        <button
          type="button"
          onClick={() => openSeriesProvenance("NYFED:SRF_TOTAL")}
          className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
        >
          <div className="text-[10px] text-[var(--ink-muted)]">Fed SRF</div>
          <div className="font-mono-num font-semibold">
            {srf
              ? srf.value >= 1e9
                ? `$${(srf.value / 1e9).toFixed(2)}B`
                : srf.value >= 1e6
                  ? `$${(srf.value / 1e6).toFixed(1)}M`
                  : `$${srf.value.toFixed(0)}`
              : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{srf?.ts ?? "—"}</div>
        </button>
      </div>
    </FunnelPanel>
  )
}

interface MacroTreasuryFiscalPanelProps {
  readonly isId: boolean
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly fiscalRaw: readonly WatchDomainRawRow[]
}

import {
  normalizeTreasuryAuctionRows,
  type NormalizedTreasuryAuctionRow,
  type RawTreasuryAuctionItem
} from "@/lib/i110TerminalHelpers"

export {
  normalizeTreasuryAuctionRows,
  type NormalizedTreasuryAuctionRow,
  type RawTreasuryAuctionItem
}

export function MacroTreasuryFiscalPanel({
  isId,
  bundles,
  deepBundles,
  fiscalRaw
}: MacroTreasuryFiscalPanelProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)
  const fiscalParsed = useMemo(() => parseFiscalFallback(fiscalRaw), [fiscalRaw])

  const dealers = useMemo(() => {
    const raw = deepBundles?.dealers
    return Array.isArray(raw)
      ? (raw as {
          readonly keyid: string
          readonly label: string
          readonly as_of?: string | null
          readonly inventory_b: number | null
          readonly delta_4w_pct: number | null
          readonly z_score: number | null
        }[])
      : []
  }, [deepBundles])

  const auctionTerms = useMemo(() => {
    const raw = deepBundles?.auctions
    return Array.isArray(raw)
      ? normalizeTreasuryAuctionRows(raw as readonly RawTreasuryAuctionItem[])
      : []
  }, [deepBundles])

  const nominalAuctionCards = useMemo(() => {
    const order = ["2-Year", "5-Year", "10-Year", "30-Year"]
    const matched = order
      .map((t) => auctionTerms.find((a) => a.term.toLowerCase() === t.toLowerCase()))
      .filter((x): x is NormalizedTreasuryAuctionRow => Boolean(x))
    return matched.length > 0 ? matched : auctionTerms.slice(0, 4)
  }, [auctionTerms])

  const somaAgencyOps = (deepBundles?.soma_agency_ops ?? null) as {
    readonly net_issuance_7d?: {
      readonly record_date: string
      readonly net_7d_b: number
      readonly n_days: number
    } | null
  } | null

  const debtTotal = bundleLatest(bundles, "FISCAL:DEBT_TOTAL")
  const fedInterestSaar = bundleLatest(bundles, "FRED:A091RC1Q027SBEA")
  const deficitPctGdp = bundleLatest(bundles, "FRED:FYFSGDA188S")

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={isId ? "Lelang Obligasi Treasury AS, Beban Bunga & Inventori Primary Dealer" : "US Treasury Auctions, Debt Cost & Primary Dealer Inventory"}
      stage="LOCAL"
      beginnerSummary={
        isId
          ? "Persentil lelang (Bid-to-Cover 50 tahun) mengukur kuat tidaknya permintaan pasar terhadap utang AS. Jika persentil rendah (< 25%), yield berisiko melonjak."
          : "50-year bid-to-cover percentiles measure real-money Treasury demand alongside debt service costs and Primary Dealer capacity."
      }
      headerRight={
        debtTotal ? (
          <button
            type="button"
            onClick={() => openSeriesProvenance("FISCAL:DEBT_TOTAL")}
            className="cursor-pointer"
          >
            <Badge variant="warn">US Debt ${(debtTotal.value / 1e12).toFixed(2)}T · {debtTotal.ts}</Badge>
          </button>
        ) : undefined
      }
    >
      <div className="space-y-3 text-xs">
        {auctionTerms.length > 0 ? (
          <div className="space-y-2.5">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[...auctionTerms]} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="term" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <ReferenceLine y={25} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                  <Bar dataKey="chartPercentile" name="50Y Bid-to-Cover Pctl (%)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                    {auctionTerms.map((a) => (
                      <Cell
                        key={a.term}
                        fill={
                          a.percentileFallback
                            ? palette.blue
                            : a.chartPercentile < 25
                              ? palette.rose
                              : a.chartPercentile >= 75
                                ? palette.emerald
                                : palette.gold
                        }
                        fillOpacity={a.percentileFallback ? 0.72 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            {nominalAuctionCards.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {nominalAuctionCards.map((a) => (
                  <div key={a.term} className="rounded-[4px] border border-border bg-secondary p-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-[10px] font-semibold text-foreground">{a.term}</span>
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">{a.auctionDate ?? "—"}</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-1 font-mono-num">
                      <span className="text-[10px] text-[var(--ink-muted)]">{isId ? "High Yield" : "High Yield"}</span>
                      <span className="text-xs font-semibold text-foreground">
                        {a.highYield !== null ? `${a.highYield.toFixed(3)}%` : "—"}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-1 font-mono-num">
                      <span className="text-[10px] text-[var(--ink-muted)]">Bid-to-Cover</span>
                      <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                        {a.bidToCover !== null ? `${a.bidToCover.toFixed(2)}x` : "—"}
                        {a.percentile !== null ? ` (P${Math.round(a.percentile)})` : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : fiscalParsed.avgRates.length > 0 ? (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fiscalParsed.avgRates} layout="vertical" margin={{ left: 10, right: 12 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis type="number" unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                <YAxis type="category" dataKey="desc" width={110} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                <Bar dataKey="rate" name="Avg Treasury Rate (%)" fill={palette.gold} radius={[0, 3, 3, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}

        {dealers.length > 0 && (
          <div>
            <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
              NY Fed Primary Dealer Net Positions ($B)
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {dealers.map((d) => (
                <div key={d.keyid} className="rounded-[4px] border border-border bg-secondary p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{d.label}</div>
                  <div className="font-mono-num font-semibold">
                    {d.inventory_b !== null
                      ? `$${d.inventory_b.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}B`
                      : "—"}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                    z {d.z_score !== null ? d.z_score.toFixed(1) : "—"}
                  </div>
                  {d.as_of && (
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{d.as_of}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {fiscalParsed.interestExpenses.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {fiscalParsed.interestExpenses.slice(0, 3).map((e, idx) => (
              <div key={`${e.rawCategory}-${idx}`} className="rounded-[4px] border border-border bg-secondary p-2">
                <div className="truncate text-[10px] text-[var(--ink-muted)]" title={e.rawCategory}>
                  {e.category}
                </div>
                <div className="font-mono-num mt-0.5 font-semibold text-foreground">
                  FYTD ${e.fytdB.toFixed(1)}B
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {somaAgencyOps?.net_issuance_7d && (
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">7D Net Marketable Iss</div>
              <div className="font-mono-num font-semibold text-foreground">
                {somaAgencyOps.net_issuance_7d.net_7d_b >= 0 ? "+" : ""}${somaAgencyOps.net_issuance_7d.net_7d_b.toFixed(1)}B
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {somaAgencyOps.net_issuance_7d.record_date} · {somaAgencyOps.net_issuance_7d.n_days}d
              </div>
            </div>
          )}
          {fedInterestSaar && (
            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:A091RC1Q027SBEA")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">Fed Interest SAAR</div>
              <div className="font-mono-num font-semibold text-foreground">
                ${Math.round(fedInterestSaar.value).toLocaleString("en-US")}B
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{fedInterestSaar.ts}</div>
            </button>
          )}
          {deficitPctGdp && (
            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:FYFSGDA188S")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">US Deficit % GDP</div>
              <div className="font-mono-num font-semibold text-[var(--semantic-loss)]">{deficitPctGdp.value.toFixed(2)}%</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{deficitPctGdp.ts}</div>
            </button>
          )}
        </div>
      </div>
      </FunnelPanel>
      <MacroI106FiscalDivergenceCard isId={isId} deepBundles={deepBundles} />
    </div>
  )
}

export function resolveXccyBadgeVariant(
  state: string | null | undefined
): "loss" | "warn" | "profit" | "outline" {
  const normalized = (state ?? "").trim().toUpperCase()
  if (normalized === "USD_SHORTAGE") return "loss"
  if (normalized === "MILD_STRESS" || normalized === "MILD_USD_SHORTAGE" || normalized === "TIGHT") {
    return "warn"
  }
  if (
    normalized === "NORMAL" ||
    normalized === "CALM" ||
    normalized === "USD_ABUNDANT" ||
    normalized === "ABUNDANT"
  ) {
    return "profit"
  }
  return "outline"
}

interface MacroMoneyMarketPlumbingPanelProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function MacroMoneyMarketPlumbingPanel({
  isId,
  deepBundles
}: MacroMoneyMarketPlumbingPanelProps) {
  const { openSeriesProvenance } = useTerminal()

  const plumbing = (deepBundles?.money_market_plumbing ?? null) as {
    readonly spreads?: readonly {
      readonly series_id: string
      readonly label: string
      readonly ts: string
      readonly value_bp: number
    }[]
    readonly sofr_iorb_bp?: number | null
    readonly sofr_dpcredit_bp?: number | null
    readonly commercial_paper_b?: { readonly ts: string; readonly value: number } | null
    readonly primary_credit_rate_pct?: { readonly ts: string; readonly value: number } | null
    readonly srf_total_m?: { readonly ts: string; readonly value: number } | null
    readonly stress_flag?: boolean
  } | null

  const xccy = (deepBundles?.xccy_eurusd ?? null) as {
    readonly front_contract: string
    readonly imm_date: string
    readonly basis_bps: number
    readonly r_us: number
    readonly r_eu: number
    readonly state: string
    readonly strip?: readonly { readonly contract: string; readonly basis_bps: number }[]
  } | null

  return (
    <FunnelPanel
      title={isId ? "Pipa Pasar Uang (Funding Spreads) & Offshore USD (EUR/USD xccy Basis)" : "Money-Market Plumbing & Offshore USD (EUR/USD xccy Basis)"}
      stage="LOCAL"
      glossaryKey="money_market_plumbing"
      headerRight={
        xccy ? (
          <Badge variant={resolveXccyBadgeVariant(xccy.state)}>
            xccy {xccy.front_contract}: {xccy.basis_bps > 0 ? `+${xccy.basis_bps}` : xccy.basis_bps} bp
          </Badge>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? "Memantau spread pasar uang overnight AS (SOFR−IORB, EFFR−SOFR, TGCR−BGCR), Commercial Paper, Primary Credit Rate (plafon Discount Window), take-up SRF, dan deviasi CIP EUR/USD Cross-Currency Basis."
          : "Monitors US overnight funding spreads, Commercial Paper, Discount Window Primary Credit Rate ceiling, SRF take-up, and EUR/USD Cross-Currency Basis (offshore dollar scarcity)."
      }
    >
      <div className="space-y-2.5 text-xs">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {plumbing?.sofr_iorb_bp !== null && plumbing?.sofr_iorb_bp !== undefined && (
            <button type="button" onClick={() => openSeriesProvenance("FRED:SOFR")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
              <div className="text-[10px] text-[var(--ink-muted)]">SOFR − IORB</div>
              <div className="font-mono-num font-semibold">{plumbing.sofr_iorb_bp > 0 ? `+${plumbing.sofr_iorb_bp}` : plumbing.sofr_iorb_bp} bp</div>
            </button>
          )}
          {plumbing?.commercial_paper_b && (
            <button type="button" onClick={() => openSeriesProvenance("FRED:COMPOUT")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
              <div className="text-[10px] text-[var(--ink-muted)]">Comm Paper Out</div>
              <div className="font-mono-num font-semibold">${plumbing.commercial_paper_b.value.toLocaleString("en-US")}B</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{plumbing.commercial_paper_b.ts}</div>
            </button>
          )}
          {plumbing?.primary_credit_rate_pct && (
            <button type="button" onClick={() => openSeriesProvenance("FRED:DPCREDIT")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
              <div className="text-[10px] text-[var(--ink-muted)]">Primary Credit Rate</div>
              <div className="font-mono-num font-semibold">{plumbing.primary_credit_rate_pct.value.toFixed(2)}%</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{plumbing.primary_credit_rate_pct.ts}</div>
            </button>
          )}
          {plumbing?.srf_total_m && (
            <button type="button" onClick={() => openSeriesProvenance("NYFED:SRF_TOTAL")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
              <div className="text-[10px] text-[var(--ink-muted)]">NY Fed SRF Take-Up</div>
              <div className="font-mono-num font-semibold">${plumbing.srf_total_m.value.toLocaleString("en-US")}M</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{plumbing.srf_total_m.ts}</div>
            </button>
          )}
          {(plumbing?.spreads ?? []).slice(0, 6).map((sp) => (
            <button key={sp.series_id} type="button" onClick={() => openSeriesProvenance(sp.series_id)} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
              <div className="truncate text-[10px] text-[var(--ink-muted)]">{sp.label}</div>
              <div className="font-mono-num font-semibold">{sp.value_bp > 0 ? `+${sp.value_bp}` : sp.value_bp} bp</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{sp.ts}</div>
            </button>
          ))}
        </div>
        {xccy && (
          <div className="rounded-[4px] border border-border bg-secondary p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                EUR/USD CIP Basis · {xccy.front_contract} (IMM {xccy.imm_date})
              </span>
              <span className="font-mono-num text-xs font-semibold">
                {xccy.basis_bps > 0 ? `+${xccy.basis_bps}` : xccy.basis_bps} bp · r_US {xccy.r_us}% / r_EU {xccy.r_eu}%
              </span>
            </div>
          </div>
        )}
      </div>
    </FunnelPanel>
  )
}
