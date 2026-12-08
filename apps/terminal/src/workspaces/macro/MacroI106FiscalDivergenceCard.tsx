import { useEffect, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { GitBranch } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { buildFiscalDivergenceReceipt } from "@/lib/auditReceiptsI106"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

export type FiscalVisualTab = "compare" | "trajectory"

export interface FiscalHistoryPoint {
  readonly year: number
  readonly fiscal_balance_pct: number | null
  readonly gross_debt_pct: number | null
  readonly capb_pct: number | null
}

export interface FiscalCountryRow {
  readonly iso3: string
  readonly code: string
  readonly currency: string
  readonly name_en: string
  readonly name_id: string
  readonly fiscal_balance_pct: number | null
  readonly fiscal_balance_next_f_pct: number | null
  readonly primary_balance_pct: number | null
  readonly capb_pct: number | null
  readonly fiscal_impulse_pp: number | null
  readonly fiscal_impulse_next_f_pp: number | null
  readonly gross_debt_pct: number | null
  readonly debt_delta_3y_pp: number | null
  readonly interest_burden_pct: number | null
  readonly current_account_pct: number | null
  readonly twin_balance_pct: number | null
  readonly stance: string | null
  readonly history: readonly FiscalHistoryPoint[]
}

export interface FiscalSummary {
  readonly us_fiscal_balance_pct: number | null
  readonly g7_ex_us_avg_balance_pct: number | null
  readonly us_minus_g7_balance_pp: number | null
  readonly us_fiscal_impulse_pp: number | null
  readonly g7_ex_us_avg_impulse_pp: number | null
  readonly us_minus_g7_impulse_pp: number | null
  readonly expansionary_count: number | null
  readonly consolidation_count: number | null
  readonly neutral_count: number | null
}

export interface G8FiscalDivergenceBundle {
  readonly as_of: string | null
  readonly actual_year: number | null
  readonly forecast_year: number | null
  readonly source: string | null
  readonly calibration_status: string | null
  readonly summary: FiscalSummary | null
  readonly countries: readonly FiscalCountryRow[]
}

const G8_FISCAL_ORDER = ["USA", "DEU", "FRA", "ITA", "GBR", "JPN", "CAN", "AUS", "CHE", "NZL"] as const
const COUNTRY_RANK = new Map<string, number>(G8_FISCAL_ORDER.map((c, idx) => [c, idx]))

const toNum = (v: unknown): number | null => (isNum(v) ? v : null)
const toStr = (v: unknown): string | null => (typeof v === "string" && v.trim().length > 0 ? v.trim() : null)
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const fmtSigned = (v: number | null | undefined, digits = 1, suffix = ""): string => (!isNum(v) ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`)
const fmtPlain = (v: number | null | undefined, digits = 1, suffix = ""): string => (!isNum(v) ? "—" : `${v.toFixed(digits)}${suffix}`)
const impulseTone = (v: number | null | undefined): string => (!isNum(v) || Math.abs(v) < 0.35 ? "var(--ink-secondary)" : v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)")
const balanceTone = (v: number | null | undefined): string => (!isNum(v) || v === 0 ? "var(--ink-secondary)" : v > 0 ? "var(--semantic-profit)" : v <= -5 ? "var(--semantic-loss)" : "var(--semantic-warn)")
const spreadTone = (v: number | null | undefined, threshold = 0.25): string => (!isNum(v) || Math.abs(v) < threshold ? "var(--ink-secondary)" : v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)")
const debtDeltaTone = (v: number | null | undefined): string => (!isNum(v) || Math.abs(v) < 1 ? "var(--ink-muted)" : v > 0 ? "var(--semantic-loss)" : "var(--semantic-profit)")

function formatCalibrationLabel(status: string | null | undefined, isId: boolean): string {
  const norm = (status ?? "DISPLAY_ONLY").trim().toUpperCase()
  return norm === "CALIBRATED" ? (isId ? "Terkalibrasi" : "Calibrated") : isId ? "Tampilan Saja" : "Display Only"
}

export function parseG8FiscalBundle(raw: unknown): G8FiscalDivergenceBundle | null {
  if (!isRecord(raw)) return null
  const rawCountries = Array.isArray(raw.countries) ? raw.countries : []
  const countries: FiscalCountryRow[] = []
  for (const item of rawCountries) {
    if (!isRecord(item)) continue
    const iso3 = toStr(item.iso3)?.toUpperCase()
    if (!iso3) continue
    const history: FiscalHistoryPoint[] = []
    if (Array.isArray(item.history)) {
      for (const h of item.history) {
        if (!isRecord(h) || !isNum(h.year)) continue
        history.push({
          year: Math.trunc(h.year),
          fiscal_balance_pct: toNum(h.fiscal_balance_pct),
          gross_debt_pct: toNum(h.gross_debt_pct),
          capb_pct: toNum(h.capb_pct)
        })
      }
      history.sort((a, b) => a.year - b.year)
    }
    countries.push({
      iso3,
      code: toStr(item.code) ?? iso3.slice(0, 2),
      currency: toStr(item.currency)?.toUpperCase() ?? "USD",
      name_en: toStr(item.name_en) ?? iso3,
      name_id: toStr(item.name_id) ?? toStr(item.name_en) ?? iso3,
      fiscal_balance_pct: toNum(item.fiscal_balance_pct),
      fiscal_balance_next_f_pct: toNum(item.fiscal_balance_next_f_pct),
      primary_balance_pct: toNum(item.primary_balance_pct),
      capb_pct: toNum(item.capb_pct),
      fiscal_impulse_pp: toNum(item.fiscal_impulse_pp),
      fiscal_impulse_next_f_pp: toNum(item.fiscal_impulse_next_f_pp),
      gross_debt_pct: toNum(item.gross_debt_pct),
      debt_delta_3y_pp: toNum(item.debt_delta_3y_pp),
      interest_burden_pct: toNum(item.interest_burden_pct),
      current_account_pct: toNum(item.current_account_pct),
      twin_balance_pct: toNum(item.twin_balance_pct),
      stance: toStr(item.stance),
      history
    })
  }
  countries.sort((a, b) => {
    const ra = COUNTRY_RANK.get(a.iso3) ?? 99
    const rb = COUNTRY_RANK.get(b.iso3) ?? 99
    return ra !== rb ? ra - rb : a.iso3.localeCompare(b.iso3)
  })
  const s = isRecord(raw.summary) ? raw.summary : null
  return {
    as_of: toStr(raw.as_of),
    actual_year: toNum(raw.actual_year),
    forecast_year: toNum(raw.forecast_year),
    source: toStr(raw.source),
    calibration_status: toStr(raw.calibration_status),
    summary: s
      ? {
          us_fiscal_balance_pct: toNum(s.us_fiscal_balance_pct),
          g7_ex_us_avg_balance_pct: toNum(s.g7_ex_us_avg_balance_pct),
          us_minus_g7_balance_pp: toNum(s.us_minus_g7_balance_pp),
          us_fiscal_impulse_pp: toNum(s.us_fiscal_impulse_pp),
          g7_ex_us_avg_impulse_pp: toNum(s.g7_ex_us_avg_impulse_pp),
          us_minus_g7_impulse_pp: toNum(s.us_minus_g7_impulse_pp),
          expansionary_count: toNum(s.expansionary_count),
          consolidation_count: toNum(s.consolidation_count),
          neutral_count: toNum(s.neutral_count)
        }
      : null,
    countries
  }
}

export function resolveFiscalStanceBadge(
  stance: string | null | undefined,
  isId: boolean
): { readonly label: string; readonly variant: "profit" | "loss" | "secondary" | "outline" } {
  const norm = (stance ?? "").trim().toUpperCase()
  if (norm === "EXPANSIONARY") return { label: isId ? "Ekspansi" : "Expansion", variant: "profit" }
  if (norm === "CONSOLIDATION") return { label: isId ? "Konsolidasi" : "Consolidation", variant: "loss" }
  if (norm === "NEUTRAL") return { label: isId ? "Netral" : "Neutral", variant: "secondary" }
  return { label: isId ? "T/A" : "N/A", variant: "outline" }
}

interface ComparePoint {
  readonly iso3: string
  readonly value: number | null
  readonly fill: string
}

function FiscalComparisonBarPanel({
  title,
  hint,
  seriesName,
  data,
  yTickFormatter,
  tooltipFormatter
}: {
  readonly title: string
  readonly hint: string
  readonly seriesName: string
  readonly data: readonly ComparePoint[]
  readonly yTickFormatter: (v: number) => string
  readonly tooltipFormatter: (v: number | string) => string
}) {
  return (
    <div className="min-w-0 rounded-[4px] border border-border bg-secondary/35 p-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
        <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-secondary)] uppercase">{title}</span>
        <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">{hint}</span>
      </div>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={[...data]} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
            <XAxis dataKey="iso3" tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
            <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={42} tickFormatter={(v) => yTickFormatter(Number(v))} />
            <Tooltip content={<ChartTooltip valueFormatter={(v) => tooltipFormatter(v)} />} cursor={RECHARTS_BAR_CURSOR} />
            <ReferenceLine y={0} stroke="var(--border-strong)" />
            <Bar dataKey="value" name={seriesName} radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {data.map((entry) => (
                <Cell key={entry.iso3} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export interface MacroI106FiscalDivergenceCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly defaultTab?: FiscalVisualTab
  readonly defaultCountry?: string
}

export function MacroI106FiscalDivergenceCard({
  isId,
  deepBundles,
  asOfUtc,
  defaultTab = "compare",
  defaultCountry = "USA"
}: MacroI106FiscalDivergenceCardProps) {
  const { theme, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)
  const [tab, setTab] = useState<FiscalVisualTab>(defaultTab)
  const [selectedIso3, setSelectedIso3] = useState<string>(defaultCountry.toUpperCase())

  useEffect(() => {
    setTab(defaultTab)
  }, [defaultTab])

  const rawBundle = isRecord(deepBundles?.g8_fiscal_divergence)
    ? (deepBundles.g8_fiscal_divergence as Record<string, unknown>)
    : null
  const bundle = useMemo(() => parseG8FiscalBundle(rawBundle), [rawBundle])
  const countries = bundle?.countries ?? []
  const summary = bundle?.summary ?? null
  const actualYear = bundle?.actual_year ?? 2026
  const forecastYear = bundle?.forecast_year ?? actualYear + 1
  const resolvedAsOf = bundle?.as_of ?? asOfUtc ?? "—"
  const sourceLabel = bundle?.source ?? "IMF WEO Oct 2026"

  const activeCountry = useMemo(
    () => (countries.length === 0 ? null : countries.find((c) => c.iso3 === selectedIso3) ?? countries.find((c) => c.iso3 === "USA") ?? countries[0]),
    [countries, selectedIso3]
  )
  const usRow = useMemo(() => countries.find((c) => c.iso3 === "USA") ?? null, [countries])
  const fiscalReceipt = useMemo(
    () => (rawBundle && countries.length > 0 ? buildFiscalDivergenceReceipt(rawBundle, resolvedAsOf) : null),
    [rawBundle, countries.length, resolvedAsOf]
  )

  const { impulseBarData, balanceBarData } = useMemo(() => {
    const impulse: ComparePoint[] = []
    const balance: ComparePoint[] = []
    for (const c of countries) {
      impulse.push({
        iso3: c.iso3,
        value: c.fiscal_impulse_pp,
        fill: !isNum(c.fiscal_impulse_pp) ? palette.slate : c.fiscal_impulse_pp >= 0.35 ? palette.emerald : c.fiscal_impulse_pp <= -0.35 ? palette.rose : palette.slate
      })
      balance.push({
        iso3: c.iso3,
        value: c.fiscal_balance_pct,
        fill: !isNum(c.fiscal_balance_pct) ? palette.slate : c.fiscal_balance_pct > 0 ? palette.emerald : c.fiscal_balance_pct <= -5 ? palette.rose : palette.amber
      })
    }
    return { impulseBarData: impulse, balanceBarData: balance }
  }, [countries, palette])

  const trajectoryData = useMemo(
    () => (activeCountry?.history ?? []).map((pt) => ({ year: String(pt.year), balance: pt.fiscal_balance_pct, capb: pt.capb_pct, debt: pt.gross_debt_pct })),
    [activeCountry]
  )

  const stanceCounts = useMemo(() => {
    if (summary && isNum(summary.expansionary_count) && isNum(summary.neutral_count) && isNum(summary.consolidation_count)) {
      return { exp: summary.expansionary_count, neu: summary.neutral_count, con: summary.consolidation_count }
    }
    let exp = 0
    let neu = 0
    let con = 0
    for (const c of countries) {
      const s = (c.stance ?? "").toUpperCase()
      if (s === "EXPANSIONARY") exp += 1
      else if (s === "CONSOLIDATION") con += 1
      else if (s === "NEUTRAL") neu += 1
    }
    return { exp, neu, con }
  }, [summary, countries])

  const selectCountry = (iso3: string, switchToTrajectory = false) => {
    setSelectedIso3(iso3)
    if (switchToTrajectory) setTab("trajectory")
  }

  const csvHeaders = [
    "iso3", "currency", "country", "fiscal_balance_pct", `fiscal_balance_${forecastYear}f_weo_forecast_pct`,
    "primary_balance_pct", "capb_pct", "fiscal_impulse_pp", `fiscal_impulse_${forecastYear}f_weo_forecast_pp`,
    "gross_debt_pct", "debt_delta_3y_pp", "interest_burden_pct", "current_account_pct", "twin_balance_pct", "stance"
  ]

  const csvRows = countries.map((c) => [
    c.iso3, c.currency, isId ? c.name_id : c.name_en, c.fiscal_balance_pct, c.fiscal_balance_next_f_pct,
    c.primary_balance_pct, c.capb_pct, c.fiscal_impulse_pp, c.fiscal_impulse_next_f_pp,
    c.gross_debt_pct, c.debt_delta_3y_pp, c.interest_burden_pct, c.current_account_pct, c.twin_balance_pct,
    resolveFiscalStanceBadge(c.stance, isId).label
  ])

  const metricHeaders = [
    { label: isId ? `Neraca ${actualYear}` : `Balance ${actualYear}`, sub: "% GDP", accent: false },
    { label: `${forecastYear}F`, sub: "(WEO Forecast)", accent: true },
    { label: "CAPB", sub: "% Pot. GDP", accent: false },
    { label: isId ? "Impuls" : "Impulse", sub: "-ΔCAPB (pp)", accent: false },
    { label: isId ? "Utang Bruto" : "Gross Debt", sub: "% GDP (Δ3Y)", accent: false },
    { label: isId ? "Beban Bunga" : "Int. Burden", sub: "Proxy % GDP", accent: false },
    { label: isId ? "Transaksi Berjalan" : "Current Acct", sub: "% GDP", accent: false },
    { label: "Twin Bal", sub: "% GDP", accent: false }
  ]

  return (
    <FunnelPanel
      className="min-w-0 max-w-full"
      title={isId ? "Divergensi Kebijakan Fiskal G8 (IMF WEO CAPB & Twin Deficits)" : "G8 Fiscal Policy Divergence (IMF WEO CAPB & Twin Deficits)"}
      stage="MAIN"
      glossaryKey="imf_fiscal_impulse_capb"
      asOfUtc={bundle?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Panel ini membandingkan defisit anggaran, impuls fiskal siklis (perubahan CAPB), dan beban utang pemerintah pada 10 negara G8 serta zona euro inti berdasarkan data IMF WEO. Impuls fiskal positif menunjukkan dorongan belanja pemerintah yang cenderung mendukung yield dan mata uang lokal dalam jangka pendek, sedangkan defisit kembar yang lebar meningkatkan risiko premi obligasi."
          : "This panel compares headline fiscal balances, cyclically adjusted fiscal impulse (CAPB change), and government debt across 10 G8 and core euro-area economies using IMF WEO data. A positive fiscal impulse signals fiscal expansion that tends to support near-term yields and currency strength, while wide twin deficits raise sovereign term-premium risk."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {fiscalReceipt && <AuditMathButton receipt={fiscalReceipt} />}
          {countries.length > 0 && (
            <AuditExportMenu
              title="G8 Fiscal Policy Divergence (IMF WEO)"
              formula="FiscalImpulse_pp = -(CAPB_t - CAPB_{t-1}); TwinBalance = FiscalBalance + CurrentAccount"
              csvFilename="arkwatch-g8-fiscal-divergence.csv"
              csvHeaders={csvHeaders}
              csvRows={csvRows}
              seriesIds={countries.map((c) => `IMF_FISCAL:${c.iso3}_BALANCE_GDP`)}
            />
          )}
          <Badge variant="outline">{formatCalibrationLabel(bundle?.calibration_status, isId)}</Badge>
        </div>
      }
    >
      {countries.length === 0 ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu data divergensi fiskal G8 dari IMF WEO." : "Awaiting IMF WEO G8 fiscal divergence snapshot."}
        </div>
      ) : (
        <div className="min-w-0 max-w-full space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1.5 text-[10px] text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-mono-num font-semibold text-foreground">{sourceLabel}</span>
              <span className="font-mono-num">
                {actualYear >= 2026
                  ? `${actualYear}E (WEO Oct ${actualYear})`
                  : isId
                    ? `Aktual: ${actualYear}`
                    : `Actual: ${actualYear}`}
              </span>
              <span className="font-mono-num text-[var(--accent-phi)]">{`${forecastYear}F (WEO Forecast)`}</span>
            </div>
            <span className="font-mono-num text-[var(--ink-muted)]">{isId ? `Per ${resolvedAsOf}` : `As of ${resolvedAsOf}`}</span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="text-[10px] text-[var(--ink-muted)]">{isId ? "Spread Defisit AS vs G7 ex-AS" : "US vs G7 ex-US Balance Spread"}</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: spreadTone(summary?.us_minus_g7_balance_pp, 0.5) }}>
                {fmtSigned(summary?.us_minus_g7_balance_pp, 2, " pp")}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {`US ${fmtSigned(summary?.us_fiscal_balance_pct, 1, "%")} · G7 ex-US ${fmtSigned(summary?.g7_ex_us_avg_balance_pct, 1, "%")}`}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-[var(--ink-muted)]">
                <span>{isId ? "Spread AS vs G7" : "US vs G7 Spread"}</span>
                <GlossaryTerm termKey="imf_fiscal_impulse_capb" label="CAPB Impulse" />
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: spreadTone(summary?.us_minus_g7_impulse_pp, 0.25) }}>
                {fmtSigned(summary?.us_minus_g7_impulse_pp, 2, " pp")}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {`US ${fmtSigned(summary?.us_fiscal_impulse_pp, 2, " pp")} · G7 ex-US ${fmtSigned(summary?.g7_ex_us_avg_impulse_pp, 2, " pp")}`}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="text-[10px] text-[var(--ink-muted)]">{isId ? "Distribusi Stance Fiskal (G8+EZ)" : "Fiscal Stance Distribution (G8+EZ)"}</div>
              <div className="font-mono-num mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span style={{ color: "var(--semantic-profit)" }}>{isId ? `Ekspansi ${stanceCounts.exp}` : `Exp ${stanceCounts.exp}`}</span>
                <span className="text-[var(--ink-secondary)]">{isId ? `Netral ${stanceCounts.neu}` : `Neu ${stanceCounts.neu}`}</span>
                <span style={{ color: "var(--semantic-loss)" }}>{isId ? `Konsolidasi ${stanceCounts.con}` : `Cons ${stanceCounts.con}`}</span>
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">{isId ? "Ambang: ±0.35 pp CAPB" : "Threshold: ±0.35 pp CAPB"}</div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-[var(--ink-muted)]">
                <span>{isId ? "AS" : "US"}</span>
                <GlossaryTerm termKey="twin_deficits_g8" label="Twin Balance" />
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: balanceTone(usRow?.twin_balance_pct) }}>
                {fmtSigned(usRow?.twin_balance_pct, 1, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {`${isId ? "Fiskal" : "Fiscal"} ${fmtSigned(usRow?.fiscal_balance_pct, 1, "%")} · CA ${fmtSigned(usRow?.current_account_pct, 1, "%")}`}
              </div>
            </div>
          </div>

          <div role="tablist" aria-label={isId ? "Tampilan grafik fiskal G8" : "G8 fiscal chart views"} className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: "compare", labelId: "Perbandingan G8 (Impuls & Defisit)", labelEn: "G8 Comparison (Impulse & Balance)" },
                { id: "trajectory", labelId: `Lintasan 10 Tahun (${activeCountry?.iso3 ?? "USA"})`, labelEn: `10Y Trajectory (${activeCountry?.iso3 ?? "USA"})` }
              ] as const
            ).map((item) => {
              const isActive = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-state={isActive ? "active" : "inactive"}
                  onClick={() => setTab(item.id)}
                  className={
                    isActive
                      ? "font-mono-num min-h-6 cursor-pointer rounded-[4px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/60"
                      : "font-mono-num min-h-6 cursor-pointer rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px] text-[var(--ink-secondary)] uppercase hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/60"
                  }
                >
                  {isId ? item.labelId : item.labelEn}
                </button>
              )
            })}
          </div>

          {tab === "compare" && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <FiscalComparisonBarPanel
                title={isId ? `Impuls Fiskal (-ΔCAPB, pp · ${actualYear})` : `Fiscal Impulse (-ΔCAPB, pp · ${actualYear})`}
                hint={isId ? "+ ekspansi · - konsolidasi" : "+ expansion · - consolidation"}
                seriesName={isId ? "Impuls Fiskal (pp)" : "Fiscal Impulse (pp)"}
                data={impulseBarData}
                yTickFormatter={(v) => v.toFixed(1)}
                tooltipFormatter={(v) => (typeof v === "number" ? `${v > 0 ? "+" : ""}${v.toFixed(2)} pp` : String(v))}
              />
              <FiscalComparisonBarPanel
                title={isId ? `Neraca Fiskal Utama (% PDB · ${actualYear})` : `Headline Fiscal Balance (% GDP · ${actualYear})`}
                hint={isId ? "merah <= -5% · hijau > 0%" : "red <= -5% · green > 0%"}
                seriesName={isId ? "Neraca Fiskal (% PDB)" : "Headline Balance (% GDP)"}
                data={balanceBarData}
                yTickFormatter={(v) => `${v.toFixed(0)}%`}
                tooltipFormatter={(v) => (typeof v === "number" ? `${v > 0 ? "+" : ""}${v.toFixed(2)}%` : String(v))}
              />
            </div>
          )}

          {tab === "trajectory" && activeCountry && (
            <div className="space-y-2.5 rounded-[4px] border border-border bg-secondary/35 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {countries.map((c) => {
                    const selected = c.iso3 === activeCountry.iso3
                    return (
                      <button
                        key={c.iso3}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectCountry(c.iso3, false)}
                        className={
                          selected
                            ? "font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/60"
                            : "font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-background/70 px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/60"
                        }
                      >
                        <CurrencyFlagBadge currency={c.currency} size="xs" />
                        <span>{c.iso3}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance(`IMF_FISCAL:${activeCountry.iso3}_BALANCE_GDP`)}
                    className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-background/70 px-2 py-0.5 text-[10px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
                  >
                    <GitBranch size={11} />
                    <span>{`IMF_FISCAL:${activeCountry.iso3}_BALANCE_GDP`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance(`IMF_FISCAL:${activeCountry.iso3}_DEBT_GDP`)}
                    className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-background/70 px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
                  >
                    <span>{`IMF_FISCAL:${activeCountry.iso3}_DEBT_GDP`}</span>
                  </button>
                </div>
              </div>

              {trajectoryData.length > 1 ? (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trajectoryData} margin={{ top: 8, right: 12, left: 0, bottom: 2 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="year" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis yAxisId="left" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={42} tickFormatter={(v) => `${Number(v).toFixed(0)}%`} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} tickFormatter={(v) => `${Number(v).toFixed(0)}%`} />
                      <Tooltip content={<ChartTooltip valueFormatter={(v) => (typeof v === "number" ? `${v.toFixed(1)}% GDP` : String(v))} />} cursor={RECHARTS_LINE_CURSOR} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine yAxisId="left" y={0} stroke="var(--border-strong)" />
                      <Line yAxisId="left" type="monotone" dataKey="balance" name={isId ? "Neraca Fiskal (% PDB)" : "Headline Balance (% GDP)"} stroke={palette.gold} strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
                      <Line yAxisId="left" type="monotone" dataKey="capb" name="CAPB (% Pot. GDP)" stroke={palette.cyan} strokeWidth={1.6} strokeDasharray="4 3" dot={false} connectNulls isAnimationActive={false} />
                      <Line yAxisId="right" type="monotone" dataKey="debt" name={isId ? "Utang Bruto (% PDB, kanan)" : "Gross Debt (% GDP, right)"} stroke={palette.rose} strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? `Histori 10 tahun untuk ${activeCountry.name_id} belum mencukupi.` : `Insufficient 10-year history for ${activeCountry.name_en}.`}
                </div>
              )}
            </div>
          )}

          <div className="max-w-full overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-2">{isId ? "Negara" : "Country"}</th>
                  {metricHeaders.map((h) => (
                    <th key={h.label} className="px-2 py-2 text-right">
                      <div>{h.label}</div>
                      <div className={h.accent ? "text-[8px] font-normal normal-case text-[var(--accent-phi)]" : "text-[8px] font-normal normal-case text-[var(--ink-muted)]"}>
                        {h.sub}
                      </div>
                    </th>
                  ))}
                  <th className="px-2.5 py-2 text-right">Stance</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {countries.map((row) => {
                  const isSelected = activeCountry?.iso3 === row.iso3
                  const stanceBadge = resolveFiscalStanceBadge(row.stance, isId)
                  const countryName = isId ? row.name_id : row.name_en
                  return (
                    <tr
                      key={row.iso3}
                      tabIndex={0}
                      aria-selected={isSelected}
                      onClick={() => selectCountry(row.iso3, true)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          selectCountry(row.iso3, true)
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                      style={isSelected ? { background: "var(--accent-phi-soft)" } : undefined}
                    >
                      <td className="px-2.5 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <CurrencyFlagBadge currency={row.currency} size="xs" title={countryName} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-foreground">{row.iso3}</span>
                                <span className="text-[10px] text-[var(--accent-phi)]">{row.currency}</span>
                              </div>
                              <div className="truncate font-sans text-[10px] text-[var(--ink-muted)]">{countryName}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`${isId ? "Audit sumber data" : "Inspect provenance"} ${row.iso3}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              openSeriesProvenance(`IMF_FISCAL:${row.iso3}_BALANCE_GDP`)
                            }}
                            className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[3px] border border-border bg-background/70 text-[var(--ink-muted)] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                          >
                            <GitBranch size={11} />
                          </button>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-semibold" style={{ color: balanceTone(row.fiscal_balance_pct) }}>{fmtSigned(row.fiscal_balance_pct, 1, "%")}</td>
                      <td className="px-2 py-2 text-right" style={{ color: balanceTone(row.fiscal_balance_next_f_pct) }}>{fmtSigned(row.fiscal_balance_next_f_pct, 1, "%")}</td>
                      <td className="px-2 py-2 text-right text-[var(--ink-secondary)]">{fmtSigned(row.capb_pct, 1, "%")}</td>
                      <td className="px-2 py-2 text-right">
                        <div className="font-semibold" style={{ color: impulseTone(row.fiscal_impulse_pp) }}>{fmtSigned(row.fiscal_impulse_pp, 2, " pp")}</div>
                        {isNum(row.fiscal_impulse_next_f_pp) && (
                          <div className="text-[9px] text-[var(--ink-muted)]">{`${forecastYear}F ${fmtSigned(row.fiscal_impulse_next_f_pp, 2)}`}</div>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <div className="font-semibold text-foreground">{fmtPlain(row.gross_debt_pct, 1, "%")}</div>
                        <div className="text-[9px]" style={{ color: debtDeltaTone(row.debt_delta_3y_pp) }}>
                          {isNum(row.debt_delta_3y_pp) ? `Δ3Y ${fmtSigned(row.debt_delta_3y_pp, 1)}` : "—"}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right text-[var(--ink-secondary)]">{fmtPlain(row.interest_burden_pct, 2, "%")}</td>
                      <td className="px-2 py-2 text-right" style={{ color: balanceTone(row.current_account_pct) }}>{fmtSigned(row.current_account_pct, 1, "%")}</td>
                      <td className="px-2 py-2 text-right font-semibold" style={{ color: balanceTone(row.twin_balance_pct) }}>{fmtSigned(row.twin_balance_pct, 1, "%")}</td>
                      <td className="px-2.5 py-2 text-right">
                        <Badge variant={stanceBadge.variant}>{stanceBadge.label}</Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
            <span>
              {isId
                ? "Klik atau tekan Enter pada baris negara untuk melihat grafik lintasan 10 tahun. Klik ikon cabang untuk membuka Provenance Drawer IMF."
                : "Click or press Enter on any economy row to inspect its 10-year trajectory. Click the branch icon to open the IMF Provenance Drawer."}
            </span>
            <span className="font-mono-num">
              {isId
                ? `Kolom ${forecastYear}F merupakan proyeksi IMF (WEO Forecast) dan tidak digunakan pada sinyal PIT historis.`
                : `Column ${forecastYear}F reflects IMF projections (WEO Forecast) and is excluded from historical PIT signals.`}
            </span>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
