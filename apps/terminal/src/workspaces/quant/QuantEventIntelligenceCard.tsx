import { useMemo, useState } from "react"
import { ArrowSquareOut, Lightning, Scales, ShieldWarning, Sparkle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  QuantConditionalAssetEntry,
  QuantEventIntelligenceBundle,
  QuantImpliedEventMoveItem,
  QuantImpliedEventMovesBlock,
  QuantUpcomingNowcastItem
} from "@/lib/api"
import { buildPythonVerifyScript, type CalculationReceiptData, type CalculationReceiptStep } from "@/lib/auditReceipts"
import { buildPitNowcastReceipt } from "@/lib/auditReceiptsI108"
import { buildWikiUrl } from "@/lib/navigation"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { CurrencyFlagBadge, CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { resolveEventStudyAssetAction } from "./quantUiHelpers"

type IntelTabKey = "nowcast" | "djks" | "matrix"

export interface QuantEventIntelligenceCardProps {
  readonly eventIntelligence: QuantEventIntelligenceBundle | null | undefined
  readonly asOfUtc?: string | null
  readonly isPending: boolean
  readonly isId: boolean
  readonly onOpenAssetDeepDive?: (symbol: string) => void
}

interface NormalizedDjksRow {
  readonly symbol: string
  readonly pairLabel: string
  readonly sigmaJPct: number | null
  readonly expectedAbsMovePct: number | null
  readonly shortIvPct: number | null
  readonly longIvPct: number | null
  readonly preEventIvPctl: number | null
  readonly uncertaintyFilter: string | null
  readonly asOf: string | null
}

const INTEL_16_ORDER = [
  "ES1", "NQ1", "XAUUSD", "XAGUSD", "CL1", "DXY",
  "EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD",
  "BTCUSD", "ETHUSD", "TLT"
] as const

const COUNTRY_TO_FLAG_CCY: Readonly<Record<string, string>> = {
  US: "USD", USA: "USD", EU: "EUR", EA: "EUR", DE: "EUR", UK: "GBP", GB: "GBP",
  JP: "JPY", AU: "AUD", CA: "CAD", CH: "CHF", NZ: "NZD", CN: "CNY"
}

function resolveCountryFlagCurrency(country: string | null | undefined): string {
  return COUNTRY_TO_FLAG_CCY[(country ?? "US").trim().toUpperCase()] ?? "USD"
}

function validationBadgeVariant(status: string | null | undefined): "profit" | "warn" | "secondary" {
  const s = (status ?? "").toUpperCase()
  if (s === "VALIDATED") return "profit"
  if (s === "LOW_SAMPLE") return "warn"
  return "secondary"
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)
const fmt = (v: number | null | undefined, d = 2, s = ""): string =>
  typeof v === "number" && Number.isFinite(v) ? `${v.toFixed(d)}${s}` : "—"
const fmtS = (v: number | null | undefined, d = 2, s = ""): string =>
  typeof v === "number" && Number.isFinite(v) ? `${v > 0 ? "+" : ""}${v.toFixed(d)}${s}` : "—"

function normalizeDjksRows(raw: QuantEventIntelligenceBundle["impliedEventMoves"]): readonly NormalizedDjksRow[] {
  if (!raw) return []
  const pairs: [string, QuantImpliedEventMoveItem][] = Array.isArray(raw)
    ? raw.map((item, idx) => [item.symbol ?? `ASSET-${idx}`, item])
    : Object.entries((raw as QuantImpliedEventMovesBlock).assets ?? {})
  return pairs.map(([symbol, item]) => {
    const primaryKey = item.primaryPair ?? Object.keys(item.pairs ?? {})[0] ?? ""
    const pair = primaryKey ? item.pairs?.[primaryKey] : undefined
    const sigmaJPct =
      num(pair?.sigmaJPct ?? item.sigmaJPct) ?? (num(item.sigmaJ) !== null ? (item.sigmaJ as number) * 100 : null)
    return {
      symbol,
      pairLabel: primaryKey || "DJKS",
      sigmaJPct,
      expectedAbsMovePct:
        num(item.expectedAbsMovePct ?? pair?.expectedAbsMovePct) ?? (sigmaJPct !== null ? sigmaJPct * 0.798 : null),
      shortIvPct: num(pair?.shortIvPct ?? item.shortIv),
      longIvPct: num(pair?.longIvPct ?? item.longIv),
      preEventIvPctl: num(item.preEventIvPctl),
      uncertaintyFilter: item.uncertaintyFilter ?? null,
      asOf: item.asOf ?? pair?.asOf ?? null
    }
  })
}

export interface NowcastSourceBadge {
  readonly label: string
  readonly formatted: string
}

function formatPmUnit(rawUnit: unknown, fallbackUnit: unknown): string {
  const u = typeof rawUnit === "string" && rawUnit.trim()
    ? rawUnit.trim()
    : typeof fallbackUnit === "string" && fallbackUnit.trim()
      ? fallbackUnit.trim()
      : ""
  if (!u) return ""
  const lower = u.toLowerCase()
  if (lower === "pct" || lower === "%" || lower === "percent") return "%"
  if (lower === "k" || lower === "thousands") return "K"
  if (lower === "bp" || lower === "bps") return "bp"
  return ` ${u}`
}

export function resolveNowcastItemUnit(item: QuantUpcomingNowcastItem): string {
  const topUnit = formatPmUnit(item.unit, null)
  if (topUnit) return topUnit
  if (Array.isArray(item.sources)) {
    for (const s of item.sources) {
      const srcUnit = formatPmUnit(s?.unit, null)
      if (srcUnit) return srcUnit
    }
  }
  return ""
}

export function pickNowcastSources(item: QuantUpcomingNowcastItem): readonly NowcastSourceBadge[] {
  const out: NowcastSourceBadge[] = []
  const fallbackUnit = resolveNowcastItemUnit(item)
  if (Array.isArray(item.sources)) {
    for (const s of item.sources) {
      const val = num(s?.value)
      if (val !== null) {
        const srcUnit = formatPmUnit(s?.unit, item.unit) || fallbackUnit
        out.push({ label: s.label || s.source, formatted: `${fmt(val, 2)}${srcUnit}` })
      }
    }
  } else if (item.sources && typeof item.sources === "object") {
    for (const [k, v] of Object.entries(item.sources)) {
      const val = num(v)
      if (val !== null) {
        out.push({ label: k, formatted: `${fmt(val, 2)}${fallbackUnit}` })
      }
    }
  }
  const pm = item.predictionMarkets
  if (pm && typeof pm === "object") {
    const pmUnit = formatPmUnit(pm.unit, item.unit) || fallbackUnit
    const impliedMean = num(pm.impliedMean ?? pm.implied_mean)
    if (impliedMean !== null) {
      out.push({ label: "Kalshi/Poly Mean", formatted: `${fmt(impliedMean, 2)}${pmUnit}` })
    }
    const topContracts = Array.isArray(pm.topContracts)
      ? pm.topContracts
      : Array.isArray(pm.contracts)
        ? pm.contracts
        : []
    const firstContract =
      topContracts[0] && typeof topContracts[0] === "object"
        ? (topContracts[0] as Record<string, unknown>)
        : null
    const rawProb = num(
      pm.topProb ??
        pm.top_prob ??
        pm.probYes ??
        pm.prob_yes ??
        firstContract?.probYes ??
        firstContract?.prob_yes
    )
    if (rawProb !== null) {
      const probPct = rawProb <= 1 ? rawProb * 100 : rawProb
      out.push({ label: "PM Odds", formatted: `${probPct.toFixed(0)}%` })
    }
  }
  return out
}

export function formatRegimeSensitivityCell(
  entry: { readonly reactionSlope?: number | null; readonly medianD0Pct?: number | null; readonly n?: number | null } | null | undefined
): string {
  if (!entry) return "—"
  const slope = num(entry.reactionSlope)
  const med = num(entry.medianD0Pct)
  const parts: string[] = []
  if (slope !== null) parts.push(`β ${fmtS(slope, 2, "%/σ")}`)
  if (med !== null) parts.push(`Med ${fmtS(med, 2, "%")}`)
  if (parts.length === 0) return `— (n=${entry.n ?? 0})`
  return `${parts.join(" · ")} (n=${entry.n ?? 0})`
}

function buildEventIntelReceipt(
  bundle: QuantEventIntelligenceBundle | null | undefined,
  asOf: string,
  nowcasts: readonly QuantUpcomingNowcastItem[],
  djks: readonly NormalizedDjksRow[],
  families: readonly string[],
  selectedSymbol: string
): CalculationReceiptData {
  const formula =
    "NowcastSkewZ = (EnsembleNowcast - Consensus) / sigma_PIT; DJKS sigma_J = sqrt(max(0, (s1^2 - s2^2) / (1/T1 - 1/T2))); E[|r_J|] = 0.798 * sigma_J"
  const steps: CalculationReceiptStep[] = [
    ...nowcasts.slice(0, 6).map((n) => {
      const u = resolveNowcastItemUnit(n)
      return {
        label: `[Nowcast] ${n.eventType ?? n.event_type ?? n.name ?? "EVENT"}`,
        rawValue: `Ens ${fmt(num(n.ensembleNowcast ?? n.ensemble_nowcast), 2, u)} vs Cons ${fmt(num(n.consensus), 2, u)}`,
        transformed: `Disp ${fmt(num(n.crossSourceDispersion), 2)}`,
        contribution: `Skew ${fmtS(num(n.nowcastSkewZ ?? n.nowcast_skew_z), 2, "σ")}`,
        asOf: (n.scheduledUtc ?? n.releaseDate ?? n.release_date ?? asOf).slice(0, 10)
      }
    }),
    ...djks.map((d) => ({
      label: `[DJKS σ_J] ${d.symbol} (${d.pairLabel})`,
      rawValue: `IV ${fmt(d.shortIvPct, 1)} / ${fmt(d.longIvPct, 1)}`,
      transformed: `IV Pctl P${fmt(d.preEventIvPctl, 0)}`,
      contribution: `σ_J ${fmt(d.sigmaJPct, 2, "%")} · 0.798σ ${fmt(d.expectedAbsMovePct, 2, "%")}`,
      asOf: d.asOf ?? asOf
    })),
    ...families.slice(0, 6).map((fam) => {
      const entry = bundle?.conditionalMatrix?.[fam]
      const a = entry?.assets?.[selectedSymbol]
      return {
        label: `[Matrix · ${selectedSymbol}] ${fam}`,
        rawValue: `n=${entry?.totalEvents ?? 0}`,
        transformed: `HAR Jump ${fmt(num(a?.harRvJ?.jumpSharePct), 1, "%")}`,
        contribution: `Cont ${fmt(num(a?.continuationVsFade?.continuationRatePct), 0, "%")}`,
        asOf
      }
    })
  ]
  const rho = num(bundle?.currentMacroRegime?.rhoSB60d)
  const reg = bundle?.currentMacroRegime?.regime ?? "—"
  const seriesIds = ["CBOE:VIX1D", "CBOE:VIX9D", "FRED:VIXCLS", "CLEVE:NOW_CORE_CPI_MOM", "FRED:GDPNOW"]
  return {
    id: "quant-event-intelligence",
    title: "Macro Event & News Intelligence (Nowcast · DJKS · Regime Matrix)",
    subtitle: `Probabilistic pre-event skew, DJKS options-implied jump σ_J & Stock–Bond ρ_SB (${reg})`,
    headlineValue: `ρ_SB ${fmtS(rho, 2)} · ${nowcasts.length} Nowcasts · ${djks.length} DJKS`,
    asOf,
    formula,
    params: [
      { label: "Stock–Bond ρ_SB (60D)", value: fmtS(rho, 2) },
      { label: "Active Regime", value: reg },
      { label: "Matrix Asset", value: selectedSymbol }
    ],
    steps,
    notes: [
      "Probabilistic Context · Not Point Forecast: nowcast skew and prediction-market odds quantify asymmetric tail risk rather than deterministic prints.",
      "DJKS (2019 RFS) isolates event jump variance from adjacent-tenor implied volatility term structure; Hu–Pan–Wang–Zhu IV percentile tracks pre-event uncertainty buildup."
    ],
    exportSeriesIds: seriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "Macro Event Intelligence & DJKS Audit", formula, seriesIds })
  }
}

export function QuantEventIntelligenceCard({
  eventIntelligence,
  asOfUtc,
  isPending,
  isId,
  onOpenAssetDeepDive
}: QuantEventIntelligenceCardProps) {
  const { locale, openCalculationReceipt, openGlossary, openSeriesProvenance } = useTerminal()
  const [tab, setTab] = useState<IntelTabKey>("nowcast")
  const [matrixAsset, setMatrixAsset] = useState("ES1")

  const nowcasts = useMemo(() => eventIntelligence?.upcomingNowcasts ?? [], [eventIntelligence])
  const djksMoves = useMemo(() => normalizeDjksRows(eventIntelligence?.impliedEventMoves), [eventIntelligence])
  const matrixEntries = useMemo(() => Object.entries(eventIntelligence?.conditionalMatrix ?? {}), [eventIntelligence])
  const matrixAssets = useMemo(() => {
    const syms = new Set<string>()
    for (const [, entry] of matrixEntries) for (const s of Object.keys(entry.assets ?? {})) syms.add(s)
    if (syms.size === 0) return [...INTEL_16_ORDER]
    const ordered = INTEL_16_ORDER.filter((s) => syms.has(s))
    const extras = Array.from(syms).filter((s) => !(INTEL_16_ORDER as readonly string[]).includes(s))
    return [...ordered, ...extras]
  }, [matrixEntries])

  const cotBySymbol = useMemo(() => {
    const map = new Map<string, { readonly z: number; readonly state: string }>()
    for (const [, entry] of matrixEntries) {
      for (const [sym, a] of Object.entries(entry.assets ?? {})) {
        const z = num(a.latestCotZ)
        if (z !== null && !map.has(sym)) {
          map.set(sym, { z, state: a.cotCrowdingState ?? "NEUTRAL" })
        }
      }
    }
    return map
  }, [matrixEntries])

  const activeAsset = matrixAssets.includes(matrixAsset) ? matrixAsset : (matrixAssets[0] ?? "ES1")
  const asOf = eventIntelligence?.asOf ?? eventIntelligence?.built_at_utc?.slice(0, 10) ?? asOfUtc?.slice(0, 10) ?? "—"
  const currentRhoSb = num(eventIntelligence?.currentMacroRegime?.rhoSB60d)
  const currentRegime = eventIntelligence?.currentMacroRegime?.regime ?? null
  const receipt = useMemo(
    () => buildEventIntelReceipt(eventIntelligence, asOf, nowcasts, djksMoves, matrixEntries.map(([k]) => k), activeAsset),
    [eventIntelligence, asOf, nowcasts, djksMoves, matrixEntries, activeAsset]
  )
  const pitReceipt = useMemo(
    () => buildPitNowcastReceipt({ items: nowcasts, asOf, activeRegime: currentRegime, rhoSb60d: currentRhoSb }),
    [nowcasts, asOf, currentRegime, currentRhoSb]
  )
  const hasAnyData = nowcasts.length > 0 || djksMoves.length > 0 || matrixEntries.length > 0

  const tabs = [
    { id: "nowcast" as const, icon: Scales, label: isId ? `Nowcast Skew & Dispersi (${nowcasts.length})` : `Pre-Release Nowcast Skew (${nowcasts.length})` },
    { id: "djks" as const, icon: Lightning, label: `DJKS Implied Move σ_J (${djksMoves.length})` },
    { id: "matrix" as const, icon: Sparkle, label: isId ? `Matriks Bersyarat Rezim (${matrixEntries.length})` : `Regime-Conditional Matrix (${matrixEntries.length})` }
  ]

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle className="flex flex-wrap items-center gap-2">
              <Sparkle size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Intelijen Event Makro, Nowcast Skew & Lompatan Tersirat DJKS"
                  : "Macro Event Intelligence, Nowcast Skew & DJKS Implied Jump"}
              </span>
              {currentRegime && (
                <Badge variant="outline" className="font-mono-num text-[10px]">
                  ρ_SB {fmtS(currentRhoSb, 2)} · {currentRegime}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {isId
                ? "Konteks probabilistik pra-rilis (Cleveland Fed, GDPNow, Kalshi/Polymarket), lonjakan volatilitas tersirat opsi DJKS (σ_J), dan matriks sensitivitas kejutan bersyarat rezim."
                : "Pre-release probabilistic context (Cleveland Fed, GDPNow, Kalshi/Polymarket), DJKS options-implied event jump (σ_J), and regime-conditional surprise sensitivity matrix."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-[36px]">
            <AuditMathButton onClick={() => openCalculationReceipt(tab === "nowcast" ? pitReceipt : receipt)} />
            <a
              href={buildWikiUrl("/quant/event-intelligence/", locale)}
              target="_blank"
              rel="noreferrer"
              className="font-mono-num inline-flex min-h-[36px] items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>Wiki</span>
              <ArrowSquareOut size={12} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn)]/10 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-2 text-[var(--semantic-warn)]">
            <ShieldWarning size={14} className="shrink-0" />
            <span className="font-semibold">
              {isId ? "Konteks Probabilistik · Bukan Ramalan Titik" : "Probabilistic Context · Not Point Forecast"}
            </span>
          </div>
          <span className="text-[var(--ink-secondary)]">
            {isId
              ? "Skew nowcast & pasar prediksi mengukur asimetri risiko ekor (+σ = di atas konsensus, arah dampak bergantung jenis rilis)."
              : "Nowcast skew & prediction-market odds frame tail asymmetry (+σ = above consensus, direction is release-dependent)."}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                  tab === item.id
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                )}
              >
                <Icon size={12} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {isPending ? (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !hasAnyData ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/20 px-4 py-5 text-center text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Data intelijen event makro belum tersedia pada sinkronisasi terbaru. Panel akan aktif otomatis setelah kalibrasi nowcast, DJKS σ_J, dan matriks rezim dipublikasikan."
              : "Macro event intelligence is awaiting the next publication cycle. Pre-release nowcast skew, DJKS σ_J, and regime-conditional matrix rows will populate automatically."}
          </div>
        ) : tab === "nowcast" ? (
          nowcasts.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-border px-4 py-4 text-xs text-[var(--ink-secondary)]">
              {isId ? "Belum ada rilis makro terjadwal dengan pembanding nowcast aktif." : "No upcoming scheduled macro releases with active nowcast comparators."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {nowcasts.map((item, idx) => {
                const ev = item.eventType ?? item.event_type ?? item.name ?? `EVENT-${idx + 1}`
                const relDate = (item.scheduledUtc ?? item.releaseDate ?? item.release_date ?? "—").slice(0, 10)
                const skewZ = num(item.nowcastSkewZ ?? item.nowcast_skew_z)
                const ensVal = num(item.ensembleNowcast ?? item.ensemble_nowcast)
                const disp = num(item.crossSourceDispersion)
                const itemUnit = resolveNowcastItemUnit(item)
                const srcs = pickNowcastSources(item)
                const val = item.nowcastValidation
                const flagCcy = resolveCountryFlagCurrency(item.country)
                const skewColor =
                  skewZ === null || skewZ === 0
                    ? "var(--ink-muted)"
                    : Math.abs(skewZ) >= 1
                      ? "var(--accent-phi)"
                      : "var(--ink-secondary)"
                return (
                  <div key={`${ev}-${relDate}-${idx}`} className="rounded-[6px] border border-border bg-secondary/25 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <CurrencyFlagBadge currency={flagCcy} size="xs" title={item.country ?? "US"} />
                        <button type="button" onClick={() => openGlossary("prediction_market_skew")} className="font-mono-num cursor-pointer truncate text-xs font-semibold text-foreground hover:text-[var(--accent-phi)]">{ev}</button>
                      </div>
                      <span className="font-mono-num shrink-0 text-[10px] text-[var(--ink-muted)]">{relDate}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      <div><div className="text-[10px] text-[var(--ink-muted)]">{isId ? "Nowcast" : "Ensemble"}</div><div className="font-mono-num font-semibold text-foreground">{fmt(ensVal, 2, itemUnit)}</div></div>
                      <div><div className="text-[10px] text-[var(--ink-muted)]">{isId ? "Konsensus" : "Consensus"}</div><div className="font-mono-num font-semibold text-[var(--ink-secondary)]">{fmt(num(item.consensus), 2, itemUnit)}</div></div>
                      <div><div className="text-[10px] text-[var(--ink-muted)]">Skew Z</div><div className="font-mono-num font-semibold" style={{ color: skewColor }}>{fmtS(skewZ, 2, "σ")}</div></div>
                    </div>
                    {val && (
                      <div className="font-mono-num flex flex-wrap items-center gap-1.5 rounded-[4px] border border-border/70 bg-card/70 px-2 py-1 text-[10px]">
                        <Badge variant={validationBadgeVariant(val.status)} className="text-[9px]">{val.status}</Badge>
                        <GlossaryTerm termKey="nowcast_pit_skill" label={`OOS n=${val.nOos}`} className="text-[10px]" />
                        <span className="text-[var(--ink-secondary)]">Skill {fmtS(num(val.skillVsConsensusPct), 1, "%")}</span>
                        <span className="text-[var(--ink-secondary)]">Hit {fmt(num(val.directionHitRatePct), 0, "%")}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {srcs.map((s) => (
                        <span key={s.label} className="font-mono-num rounded border border-border/80 bg-card px-1.5 py-0.5 text-[var(--ink-secondary)]">
                          {s.label}: {s.formatted}
                        </span>
                      ))}
                      {disp !== null && <span className="font-mono-num text-[var(--ink-muted)]">{isId ? "Dispersi" : "Disp"} {fmt(disp, 2)}</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        ) : tab === "djks" ? (
          djksMoves.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-border px-4 py-4 text-xs text-[var(--ink-secondary)]">
              {isId ? "Estimasi lompatan opsi DJKS σ_J belum tersedia untuk sesi ini." : "DJKS options-implied event jump estimates are not yet populated for this session."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {djksMoves.map((d) => {
                const pctlColor =
                  d.preEventIvPctl === null
                    ? "var(--ink-muted)"
                    : d.preEventIvPctl >= 75
                      ? "var(--semantic-loss)"
                      : d.preEventIvPctl <= 25
                        ? "var(--semantic-profit)"
                        : "var(--semantic-warn)"
                return (
                  <div key={d.symbol} className="rounded-[6px] border border-border bg-secondary/25 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <CurrencyPairFlag symbol={d.symbol} size="xs" />
                        <button
                          type="button"
                          onClick={() => {
                            const action = resolveEventStudyAssetAction(d.symbol)
                            if (action.kind === "deep_dive") {
                              onOpenAssetDeepDive?.(action.symbol)
                            } else {
                              openSeriesProvenance(action.seriesId)
                            }
                          }}
                          className="font-mono-num cursor-pointer text-xs font-semibold text-foreground hover:text-[var(--accent-phi)]"
                        >
                          {d.symbol}
                        </button>
                      </div>
                      <button type="button" onClick={() => openGlossary("djks_event_jump")} className="font-mono-num cursor-pointer text-[10px] text-[var(--accent-phi)] hover:underline">{d.pairLabel}</button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      <div><div className="text-[10px] text-[var(--ink-muted)]">Jump σ_J</div><div className="font-mono-num font-semibold text-foreground">{fmt(d.sigmaJPct, 2, "%")}</div></div>
                      <div><div className="text-[10px] text-[var(--ink-muted)]">0.798σ E[|r|]</div><div className="font-mono-num font-semibold text-[var(--accent-phi)]">±{fmt(d.expectedAbsMovePct, 2, "%")}</div></div>
                      <div><div className="text-[10px] text-[var(--ink-muted)]">IV 252D Pctl</div><div className="font-mono-num font-semibold" style={{ color: pctlColor }}>{d.preEventIvPctl !== null ? `P${Math.round(d.preEventIvPctl)}` : "—"}</div></div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--ink-secondary)] font-mono-num">
                      <span>IV {fmt(d.shortIvPct, 1)} vs {fmt(d.longIvPct, 1)}</span>
                      <span>{d.uncertaintyFilter ?? d.asOf ?? "—"}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {matrixAssets.map((sym) => {
                  const cot = cotBySymbol.get(sym)
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setMatrixAsset(sym)}
                      className={cn(
                        "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[4px] border px-2 py-1 text-[10px] font-semibold transition-colors sm:min-h-0 sm:py-0.5",
                        activeAsset === sym
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                          : "border-border bg-secondary/35 text-[var(--ink-secondary)] hover:text-foreground"
                      )}
                    >
                      <span>{sym}</span>
                      {cot && (
                        <span
                          className="text-[9px]"
                          style={{
                            color: Math.abs(cot.z) >= 1.5 ? "var(--semantic-warn)" : "var(--ink-muted)"
                          }}
                        >
                          {fmtS(cot.z, 1)}σ
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {cotBySymbol.has(activeAsset) && (
                <div className="font-mono-num flex items-center gap-1.5 text-[10px]">
                  <GlossaryTerm termKey="cot_squeeze_asymmetry" label="COT Z" className="text-[10px]" />
                  <Badge
                    variant={
                      cotBySymbol.get(activeAsset)!.state === "NEUTRAL" ? "secondary" : "warn"
                    }
                    className="text-[9px]"
                  >
                    {fmtS(cotBySymbol.get(activeAsset)!.z, 2, "σ")} · {cotBySymbol.get(activeAsset)!.state}
                  </Badge>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="py-1.5 pr-3 font-medium">
                      <GlossaryTerm
                        termKey="event_study_car"
                        label={isId ? "Keluarga Event" : "Event Family"}
                      />
                    </th>
                    <th className="py-1.5 pr-3 font-medium">
                      {isId ? "Inflasi (ρ_SB > +0.1 · β %/σ · Med %)" : "Inflation (ρ_SB > +0.1 · β %/σ · Med %)"}
                    </th>
                    <th className="py-1.5 pr-3 font-medium">
                      {isId ? "Pertumbuhan (ρ_SB < −0.1 · β %/σ · Med %)" : "Growth (ρ_SB < −0.1 · β %/σ · Med %)"}
                    </th>
                    <th className="py-1.5 pr-3 font-medium">COT Crowded vs Uncr</th>
                    <th className="py-1.5 pr-3 font-medium">JK D0 Cont / Fade</th>
                    <th className="py-1.5 text-right font-medium">HAR-RV-J Jump%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono-num">
                  {matrixEntries.map(([fam, entry]) => {
                    const a: QuantConditionalAssetEntry | undefined = entry.assets?.[activeAsset]
                    const inf = a?.byRegime?.["INFLATION_RATES_REGIME"]
                    const gro = a?.byRegime?.["GROWTH_REGIME"]
                    const crd = a?.byCrowding?.["CROWDED"]
                    const unc = a?.byCrowding?.["UNCROWDED"]
                    const cf = a?.continuationVsFade
                    return (
                      <tr key={fam} className="hover:bg-secondary/20">
                        <td className="py-1.5 pr-3 font-semibold text-foreground">
                          {fam}
                          <span className="ml-1.5 text-[10px] font-normal text-[var(--ink-muted)]">n={entry.totalEvents ?? 0}</span>
                        </td>
                        <td className="py-1.5 pr-3 text-[var(--ink-secondary)]">
                          {formatRegimeSensitivityCell(inf)}
                        </td>
                        <td className="py-1.5 pr-3 text-[var(--ink-secondary)]">
                          {formatRegimeSensitivityCell(gro)}
                        </td>
                        <td className="py-1.5 pr-3 text-[var(--ink-secondary)]">
                          {crd || unc
                            ? `${fmtS(num(crd?.medianD0Pct), 2, "%")} (n=${crd?.n ?? 0}) / ${fmtS(num(unc?.medianD0Pct), 2, "%")} (n=${unc?.n ?? 0})`
                            : "—"}
                        </td>
                        <td className="py-1.5 pr-3 text-[var(--ink-secondary)]">
                          {cf
                            ? `${fmt(num(cf.continuationRatePct), 0, "%")} / ${fmt(num(cf.fadeRatePct), 0, "%")}${num(cf.yieldRetentionRatePct) !== null ? ` (Y ${fmt(num(cf.yieldRetentionRatePct), 0, "%")})` : ""}`
                            : "—"}
                        </td>
                        <td className="py-1.5 text-right text-foreground">{fmt(num(a?.harRvJ?.jumpSharePct), 1, "%")}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
