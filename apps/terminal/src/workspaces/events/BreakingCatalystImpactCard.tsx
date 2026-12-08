import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  SCENARIO_PROBABILISTIC_BOUNDARY_EN,
  SCENARIO_PROBABILISTIC_BOUNDARY_ID
} from "@phark/shared"
import { Broadcast, Lightning, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantNewsCatalystAssetImpact,
  type QuantNewsCatalystEmpiricalEntry,
  type QuantNewsCatalystImpactBundle
} from "@/lib/api"
import { buildBreakingCatalystReceipt } from "@/lib/auditReceiptsI108"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { resolveEventStudyAssetAction } from "../quant/quantUiHelpers"

const ARCHETYPE_LABELS_ID: Readonly<Record<string, string>> = {
  FED_HAWKISH: "Kejutan Hawkish The Fed",
  FED_DOVISH: "Pivot Dovish The Fed",
  BOJ_INTERVENTION: "Intervensi BoJ / MoF Yen",
  SNB_INTERVENTION: "Intervensi Franc SNB",
  ECB_HAWKISH: "Panduan Hawkish ECB",
  BOE_HAWKISH: "Panduan Hawkish BoE",
  TARIFF_TRADE_SHOCK: "Eskalasi Tarif & Perdagangan",
  GEOPOLITICAL_OIL_SHOCK: "Guncangan Pasokan Minyak Geopolitik",
  BANKING_CREDIT_STRESS: "Stres Perbankan & Kredit",
  CHINA_STIMULUS: "Stimulus Kebijakan & Fiskal Tiongkok",
  CRYPTO_REGULATORY: "Guncangan Regulasi Kripto",
  SOVEREIGN_FISCAL_STRESS: "Stres Fiskal & Obligasi Negara"
}

export interface BreakingCatalystImpactCardProps {
  readonly bundle?: QuantNewsCatalystImpactBundle | null
  readonly isPendingOverride?: boolean
  readonly onOpenAssetDeepDive?: (symbol: string) => void
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)

function signedTone(v: number | null): string {
  if (v === null) return "var(--ink-muted)"
  if (v > 0) return "var(--semantic-profit)"
  if (v < 0) return "var(--semantic-loss)"
  return "var(--ink-secondary)"
}

function fmtMedIqr(med: number | null | undefined, iqr: number | null | undefined): string {
  const m = num(med)
  if (m === null) return "-"
  const q = num(iqr)
  return q !== null ? `${formatSigned(m, 2)}% (IQR ${formatNumber(q, 2)}%)` : `${formatSigned(m, 2)}%`
}

export function BreakingCatalystImpactCard({
  bundle: bundleProp,
  isPendingOverride,
  onOpenAssetDeepDive
}: BreakingCatalystImpactCardProps = {}) {
  const { locale, timezone, openAssetDeepDive, openSeriesProvenance, openCalculationReceipt } = useTerminal()
  const isId = locale === "id"
  const handleAsset = onOpenAssetDeepDive ?? openAssetDeepDive

  const wbQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000,
    enabled: bundleProp === undefined
  })

  const bundle = bundleProp !== undefined ? bundleProp : (wbQuery.data?.newsCatalystImpact ?? null)
  const isPending = isPendingOverride ?? (bundleProp === undefined && wbQuery.isPending)

  const activeCatalysts = useMemo(() => bundle?.activeCatalysts ?? [], [bundle])
  const empiricalEntries = useMemo<readonly QuantNewsCatalystEmpiricalEntry[]>(
    () => Object.values(bundle?.empiricalImpactTable ?? {}),
    [bundle]
  )

  const [selectedArchetype, setSelectedArchetype] = useState<string | null>(null)

  const activeArchetypeKey = useMemo(() => {
    if (selectedArchetype && bundle?.empiricalImpactTable?.[selectedArchetype]) return selectedArchetype
    if (activeCatalysts[0]?.archetype) return activeCatalysts[0].archetype
    return empiricalEntries[0]?.archetype ?? null
  }, [selectedArchetype, bundle, activeCatalysts, empiricalEntries])

  const focusedEntry = activeArchetypeKey ? bundle?.empiricalImpactTable?.[activeArchetypeKey] ?? null : null
  const asOf = bundle?.asOf ?? bundle?.built_at_utc?.slice(0, 10) ?? "-"

  const receipt = useMemo(() => {
    if (!bundle) return null
    return buildBreakingCatalystReceipt({ bundle, selectedArchetype: activeArchetypeKey, asOf })
  }, [bundle, activeArchetypeKey, asOf])

  return (
    <Card className="border-[var(--accent-phi)]/30">
      <CardHeader className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <CardTitle className="flex flex-wrap items-center gap-2">
              <Broadcast size={16} className="shrink-0 text-[var(--accent-phi)]" />
              <span>{isId ? "Katalis Berita Mendadak & Dampak Empiris" : "Breaking News Catalyst Empirical Impact"}</span>
              <Badge variant={activeCatalysts.length > 0 ? "warn" : "secondary"} className="font-mono-num text-[10px]">
                {activeCatalysts.length > 0
                  ? (isId ? `${activeCatalysts.length} Katalis Aktif 24J` : `${activeCatalysts.length} Active 24H`)
                  : (isId ? `${empiricalEntries.length || 12} Arketipe Empiris` : `${empiricalEntries.length || 12} Empirical Archetypes`)}
              </Badge>
            </CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                {isId
                  ? "Klasifikasi deterministik 12 arketipe katalis (tanpa LLM) dengan median, IQR & hit rate historis D0 / D+1 / D+5."
                  : "Deterministic 12-archetype catalyst classifier (zero LLM) with empirical historical D0 / D+1 / D+5 medians, IQR & hit rates."}
              </span>
              <GlossaryTerm termKey="news_catalyst_shock" label={isId ? "Metodologi Katalis" : "Catalyst Shock"} />
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 [&_button]:min-h-[36px]">
            {receipt && <AuditMathButton onClick={() => openCalculationReceipt(receipt)} />}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn)]/10 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-2 font-semibold text-[var(--semantic-warn)]">
            <ShieldWarning size={14} className="shrink-0" />
            <span>{isId ? SCENARIO_PROBABILISTIC_BOUNDARY_ID : SCENARIO_PROBABILISTIC_BOUNDARY_EN}</span>
          </div>
          <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
            {isId ? "Episode < 5 ditandai LOW_SAMPLE dan menyembunyikan IQR." : "Episodes with n < 5 are tagged LOW_SAMPLE and suppress IQR."}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : !bundle || (activeCatalysts.length === 0 && empiricalEntries.length === 0) ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/20 px-4 py-5 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Bundel dampak katalis berita empiris belum tersedia pada sinkronisasi terbaru."
              : "Empirical breaking catalyst impact bundle is awaiting the latest publication."}
          </div>
        ) : (
          <>
            {activeCatalysts.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {activeCatalysts.map((cat) => {
                  const titleLabel = isId ? (ARCHETYPE_LABELS_ID[cat.archetype] ?? cat.label) : cat.label
                  const isSelected = activeArchetypeKey === cat.archetype
                  return (
                    <button
                      key={cat.archetype}
                      type="button"
                      onClick={() => setSelectedArchetype(cat.archetype)}
                      className={cn(
                        "min-h-[36px] w-full cursor-pointer rounded-[6px] border p-3 text-left transition-colors",
                        isSelected
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/25"
                          : "border-border bg-secondary/25 hover:border-[var(--border-strong)]"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <Lightning size={13} className="shrink-0 text-[var(--semantic-warn)]" />
                          <span className="text-xs font-semibold text-foreground">{titleLabel}</span>
                          <Badge variant={cat.severity === "HIGH" ? "loss" : "warn"} className="text-[9px]">
                            {cat.severity}
                          </Badge>
                          {cat.lowSample && (
                            <Badge variant="warn" className="text-[9px]">LOW_SAMPLE (n={cat.episodeCount})</Badge>
                          )}
                        </div>
                        <span className="font-mono-num text-[10px] text-[var(--accent-phi)]">
                          {formatNumber(cat.velocityRatio, 1)}x · {cat.matchCount24h} hits
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-foreground">{cat.headline}</p>
                      <div className="font-mono-num mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                        <span>{cat.source} · {formatTimestamp(cat.publishedAtUtc, timezone)}</span>
                        <span>{cat.archetype}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {cat.affectedAssets.slice(0, 5).map((sym) => {
                          const emp = cat.empiricalSummary?.[sym]
                          return (
                            <span key={sym} className="font-mono-num rounded border border-border/80 bg-card px-1.5 py-0.5 text-[10px]">
                              <span className="font-semibold text-foreground">{sym}</span>{" "}
                              <span style={{ color: signedTone(num(emp?.medianD0Pct)) }}>
                                D0 {num(emp?.medianD0Pct) !== null ? `${formatSigned(emp!.medianD0Pct!, 2)}%` : "-"}
                              </span>
                            </span>
                          )
                        })}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {empiricalEntries.length > 0 && (
              <div className="space-y-2">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Pustaka Empiris 12 Arketipe Katalis (Pilih untuk Tabel Reaksi)" : "12-Archetype Empirical Library (Select for Reaction Table)"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {empiricalEntries.map((entry) => {
                    const isActive = activeCatalysts.some((c) => c.archetype === entry.archetype)
                    const label = isId ? (ARCHETYPE_LABELS_ID[entry.archetype] ?? entry.label) : entry.label
                    return (
                      <button
                        key={entry.archetype}
                        type="button"
                        onClick={() => setSelectedArchetype(entry.archetype)}
                        className={cn(
                          "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[10px] font-medium transition-colors sm:min-h-0 sm:py-1",
                          activeArchetypeKey === entry.archetype
                            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                            : "border-border bg-secondary/35 text-[var(--ink-secondary)] hover:text-foreground"
                        )}
                      >
                        {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[var(--semantic-warn)]" aria-hidden="true" />}
                        <span>{label}</span>
                        <span className="text-[9px] text-[var(--ink-muted)]">n={entry.episodeCount}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {focusedEntry && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                    <span>{isId ? (ARCHETYPE_LABELS_ID[focusedEntry.archetype] ?? focusedEntry.label) : focusedEntry.label}</span>
                    <Badge variant="outline" className="font-mono-num text-[10px]">{focusedEntry.archetype}</Badge>
                    <Badge variant={focusedEntry.lowSample ? "warn" : "phi"} className="font-mono-num text-[10px]">
                      {focusedEntry.lowSample ? `LOW_SAMPLE · n=${focusedEntry.episodeCount}` : `n=${focusedEntry.episodeCount}`}
                    </Badge>
                  </div>
                  {focusedEntry.recentEpisodeDates.length > 0 && (
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Episode terbaru:" : "Recent episodes:"} {focusedEntry.recentEpisodeDates.slice(-3).join(", ")}
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto rounded-[6px] border border-border">
                  <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-2.5 py-2">{isId ? "Aset" : "Asset"}</th>
                        <th className="px-2 py-2 text-right">n</th>
                        <th className="px-2 py-2 text-right">D0 Med (IQR)</th>
                        <th className="px-2 py-2 text-right">D0 Hit%</th>
                        <th className="px-2 py-2 text-right">D+1 Med (IQR)</th>
                        <th className="px-2 py-2 text-right">D+5 Med (IQR)</th>
                        <th className="px-2.5 py-2 text-right">D+5 Hit%</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                      {focusedEntry.affectedAssets.map((sym) => {
                        const row: QuantNewsCatalystAssetImpact | undefined = focusedEntry.assets?.[sym]
                        const action = resolveEventStudyAssetAction(sym)
                        return (
                          <tr key={sym} className="hover:bg-secondary/25">
                            <td className="px-2.5 py-1.5">
                              <div className="flex items-center gap-1.5">
                                <CurrencyPairFlag symbol={sym} size="xs" />
                                <button
                                  type="button"
                                  onClick={() => action.kind === "deep_dive" ? handleAsset(action.symbol) : openSeriesProvenance(action.seriesId)}
                                  className="cursor-pointer font-semibold text-foreground hover:text-[var(--accent-phi)] hover:underline"
                                >
                                  {sym}
                                </button>
                                {row?.lowSample && <Badge variant="warn" className="text-[9px]">LOW_SAMPLE</Badge>}
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">{row?.n ?? 0}</td>
                            <td className="px-2 py-1.5 text-right" style={{ color: signedTone(num(row?.medianD0Pct)) }}>
                              {fmtMedIqr(row?.medianD0Pct, row?.iqrD0Pct)}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {num(row?.hitRateD0Pct) !== null ? `${formatNumber(row!.hitRateD0Pct!, 0)}%` : "-"}
                            </td>
                            <td className="px-2 py-1.5 text-right" style={{ color: signedTone(num(row?.medianD1Pct)) }}>
                              {fmtMedIqr(row?.medianD1Pct, row?.iqrD1Pct)}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold" style={{ color: signedTone(num(row?.medianD5Pct)) }}>
                              {fmtMedIqr(row?.medianD5Pct, row?.iqrD5Pct)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right text-foreground">
                              {num(row?.hitRateD5Pct) !== null ? `${formatNumber(row!.hitRateD5Pct!, 0)}%` : "-"}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
