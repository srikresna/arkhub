import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { LiveVerdict } from "@phark/shared"
import { ArrowSquareOut, Scales } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantDivergenceAssetEntry,
  type QuantDivergenceClassification,
  type QuantDivergenceMarketOverlays
} from "@/lib/api"
import { buildDivergenceReceipt } from "@/lib/auditReceipts"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DivergenceAssetCard } from "@/components/divergence/DivergenceAssetCard"
import type { DivergenceFilter } from "@/components/divergence/divergenceHelpers"
import { FlowDivergenceOverlaysCard } from "./FlowDivergenceOverlaysCard"

export function resolveEffectiveDivergenceClassification(
  entry: Pick<QuantDivergenceAssetEntry, "classification" | "instScore" | "retailScore" | "divergenceScore">
): QuantDivergenceClassification {
  if (entry.classification !== "NEUTRAL") return entry.classification
  const delta =
    typeof entry.divergenceScore === "number" && Number.isFinite(entry.divergenceScore)
      ? entry.divergenceScore
      : typeof entry.instScore === "number" &&
          Number.isFinite(entry.instScore) &&
          typeof entry.retailScore === "number" &&
          Number.isFinite(entry.retailScore)
        ? entry.instScore - entry.retailScore
        : null
  if (delta !== null && Math.abs(delta) >= 70) {
    return delta > 0 ? "CONTRARIAN_BULLISH" : "CONTRARIAN_BEARISH"
  }
  return entry.classification
}

export function normalizeDivergenceEntry(entry: QuantDivergenceAssetEntry): QuantDivergenceAssetEntry {
  const effectiveCls = resolveEffectiveDivergenceClassification(entry)
  if (effectiveCls === entry.classification) return entry
  const delta =
    typeof entry.divergenceScore === "number" && Number.isFinite(entry.divergenceScore)
      ? entry.divergenceScore
      : (entry.instScore ?? 0) - (entry.retailScore ?? 0)
  const signStr = `${delta > 0 ? "+" : ""}${Math.round(delta)}`
  const summaryEn =
    effectiveCls === "CONTRARIAN_BULLISH"
      ? `${entry.symbol}: Wide positive institutional-vs-speculator spread (Δ ${signStr}) flags contrarian bullish asymmetry rather than balanced positioning.`
      : `${entry.symbol}: Wide negative institutional-vs-speculator spread (Δ ${signStr}) flags contrarian bearish asymmetry rather than balanced positioning.`
  const summaryId =
    effectiveCls === "CONTRARIAN_BULLISH"
      ? `${entry.symbol}: Selisih besar posisi institusi vs spekulan (Δ ${signStr}) menandakan asimetri contrarian bullish, bukan posisi seimbang.`
      : `${entry.symbol}: Selisih negatif besar posisi institusi vs spekulan (Δ ${signStr}) menandakan asimetri contrarian bearish, bukan posisi seimbang.`
  return {
    ...entry,
    classification: effectiveCls,
    summaryEn,
    summaryId
  }
}

export function alignInsiderOverlayWithFlowEquity(
  overlays: QuantDivergenceMarketOverlays | null | undefined,
  insiderSummary: unknown,
  asOfUtc?: string | null
): QuantDivergenceMarketOverlays | null | undefined {
  if (!overlays && !insiderSummary) return overlays
  const breadth = (
    insiderSummary as {
      readonly breadth?: {
        readonly buyers_count?: number
        readonly sellers_count?: number
        readonly buy_sell_ratio?: number
        readonly total_bought_usd?: number
        readonly total_sold_usd?: number
      }
    } | null
  )?.breadth
  if (
    !breadth ||
    (typeof breadth.buyers_count !== "number" && typeof breadth.sellers_count !== "number")
  ) {
    return overlays
  }
  const prev = overlays?.insiderOpenBuySell
  const buyCount = typeof breadth.buyers_count === "number" ? breadth.buyers_count : (prev?.buyCount ?? null)
  const sellCount = typeof breadth.sellers_count === "number" ? breadth.sellers_count : (prev?.sellCount ?? null)
  const ratio =
    typeof breadth.buy_sell_ratio === "number" && Number.isFinite(breadth.buy_sell_ratio)
      ? breadth.buy_sell_ratio
      : sellCount && sellCount > 0 && buyCount !== null
        ? buyCount / sellCount
        : (prev?.ratio ?? 0)
  const buyUsd = typeof breadth.total_bought_usd === "number" ? breadth.total_bought_usd : (prev?.buyUsd ?? null)
  const sellUsd = typeof breadth.total_sold_usd === "number" ? breadth.total_sold_usd : (prev?.sellUsd ?? null)
  const sampleSize =
    buyCount !== null && sellCount !== null ? buyCount + sellCount : (prev?.sampleSize ?? null)
  return {
    f13EtfCrowding: overlays?.f13EtfCrowding ?? null,
    breadthDivergence: overlays?.breadthDivergence ?? null,
    insiderOpenBuySell: {
      asOf: prev?.asOf ?? (asOfUtc ? asOfUtc.slice(0, 10) : "latest"),
      ratio,
      state: prev?.state ?? (ratio >= 1.2 ? "ACCUMULATION" : ratio <= 0.35 ? "DISTRIBUTION" : "NEUTRAL"),
      score: prev?.score ?? 0,
      source: "SEC Form 4 (flow_equity)",
      buyCount,
      sellCount,
      buyUsd,
      sellUsd,
      sampleSize,
      windowDays: prev?.windowDays ?? 7
    }
  }
}

export function summarizeDivergenceEntries(entries: readonly QuantDivergenceAssetEntry[]): {
  readonly contrarianBullish: readonly string[]
  readonly contrarianBearish: readonly string[]
  readonly alignedBullish: readonly string[]
  readonly alignedBearish: readonly string[]
  readonly neutral: readonly string[]
} {
  const contrarianBullish: string[] = []
  const contrarianBearish: string[] = []
  const alignedBullish: string[] = []
  const alignedBearish: string[] = []
  const neutral: string[] = []
  for (const entry of entries) {
    const cls = resolveEffectiveDivergenceClassification(entry)
    if (cls === "CONTRARIAN_BULLISH") contrarianBullish.push(entry.symbol)
    else if (cls === "CONTRARIAN_BEARISH") contrarianBearish.push(entry.symbol)
    else if (cls === "ALIGNED_BULLISH") alignedBullish.push(entry.symbol)
    else if (cls === "ALIGNED_BEARISH") alignedBearish.push(entry.symbol)
    else neutral.push(entry.symbol)
  }
  return { contrarianBullish, contrarianBearish, alignedBullish, alignedBearish, neutral }
}

export function FlowDivergenceView() {
  const { locale, uiMode, openAssetDeepDive } = useTerminal()
  const beginnerMode = uiMode === "beginner"
  const isId = locale === "id"
  const [filter, setFilter] = useState<DivergenceFilter>("ALL")
  const [expandedSymbol, setExpandedSymbol] = useState<string | null>(null)

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const insiderFlowQuery = useQuery({
    queryKey: ["watch", "flow", "insider", ""],
    queryFn: () => watchApi.flowDomain("insider", undefined, 500),
    staleTime: 120_000
  })

  const bundle = workbenchQuery.data?.instRetailDivergence ?? null

  const alignedOverlays = useMemo(
    () =>
      alignInsiderOverlayWithFlowEquity(
        bundle?.marketOverlays,
        insiderFlowQuery.data?.summary,
        insiderFlowQuery.data?.summaryAsOfUtc
      ),
    [bundle?.marketOverlays, insiderFlowQuery.data?.summary, insiderFlowQuery.data?.summaryAsOfUtc]
  )

  const allEntries = useMemo<readonly QuantDivergenceAssetEntry[]>(() => {
    if (!bundle) return []
    const assetsMap: Readonly<Record<string, QuantDivergenceAssetEntry>> = {
      ...(bundle.extendedAssets ?? {}),
      ...(bundle.assets ?? {})
    }
    const baseSyms = Array.isArray(bundle.symbols) ? bundle.symbols : []
    const extSyms = Array.isArray(bundle.extendedSymbols) ? bundle.extendedSymbols : []
    const merged = Array.from(new Set([...baseSyms, ...extSyms]))
    const order = merged.length > 0 ? merged : Object.keys(assetsMap)
    return order
      .map((sym) => assetsMap[sym])
      .filter((x): x is QuantDivergenceAssetEntry => Boolean(x))
      .map(normalizeDivergenceEntry)
  }, [bundle])

  const filteredEntries = useMemo(() => {
    if (filter === "ALL") return allEntries
    return allEntries.filter((e) => e.classification === filter)
  }, [allEntries, filter])

  if (workbenchQuery.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      </div>
    )
  }

  if (!bundle) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Data divergensi Institusi vs Ritel belum tersedia."
            : "Institutional vs Retail divergence data is not available yet."}
        </CardContent>
      </Card>
    )
  }

  const { contrarianBullish, contrarianBearish, alignedBullish, alignedBearish } =
    summarizeDivergenceEntries(allEntries)

  const summaryPills: readonly {
    readonly id: Exclude<DivergenceFilter, "ALL">
    readonly labelId: string
    readonly labelEn: string
    readonly count: number
    readonly symbols: readonly string[]
    readonly accent: string
  }[] = [
    {
      id: "CONTRARIAN_BULLISH",
      labelId: "Contrarian Bullish",
      labelEn: "Contrarian Bullish",
      count: contrarianBullish.length,
      symbols: contrarianBullish,
      accent: "var(--semantic-profit)"
    },
    {
      id: "CONTRARIAN_BEARISH",
      labelId: "Contrarian Bearish",
      labelEn: "Contrarian Bearish",
      count: contrarianBearish.length,
      symbols: contrarianBearish,
      accent: "var(--semantic-loss)"
    },
    {
      id: "ALIGNED_BULLISH",
      labelId: "Searah Bullish",
      labelEn: "Aligned Bullish",
      count: alignedBullish.length,
      symbols: alignedBullish,
      accent: "var(--accent-phi)"
    },
    {
      id: "ALIGNED_BEARISH",
      labelId: "Searah Bearish",
      labelEn: "Aligned Bearish",
      count: alignedBearish.length,
      symbols: alignedBearish,
      accent: "var(--semantic-warn)"
    }
  ]

  const divergenceVerdict: LiveVerdict = {
    headline: isId
      ? `Pemindaian ${allEntries.length} aset: ${contrarianBullish.length} Contrarian Bullish${contrarianBullish.length > 0 ? ` (${contrarianBullish.slice(0, 4).join(", ")})` : ""}, ${contrarianBearish.length} Contrarian Bearish${contrarianBearish.length > 0 ? ` (${contrarianBearish.slice(0, 4).join(", ")})` : ""}, ${alignedBullish.length} Searah Bullish, ${alignedBearish.length} Searah Bearish.`
      : `Scanning ${allEntries.length} assets: ${contrarianBullish.length} Contrarian Bullish${contrarianBullish.length > 0 ? ` (${contrarianBullish.slice(0, 4).join(", ")})` : ""}, ${contrarianBearish.length} Contrarian Bearish${contrarianBearish.length > 0 ? ` (${contrarianBearish.slice(0, 4).join(", ")})` : ""}, ${alignedBullish.length} Aligned Bullish, ${alignedBearish.length} Aligned Bearish.`,
    watchNextId:
      "Fokus pada aset dengan label Contrarian Bullish/Bearish saat posisi institusi berlawanan tajam dengan kepadatan spekulan/ritel, lalu konfirmasi dengan arah makro 20D.",
    watchNextEn:
      "Focus on Contrarian Bullish/Bearish assets where institutional positioning sharply opposes speculator/retail crowding, then cross-check with the 20D macro score.",
    severity:
      contrarianBearish.length > contrarianBullish.length
        ? "watch"
        : contrarianBullish.length > 0
          ? "opportunity"
          : "calm",
    staleWarning: null,
    simulationNote: null,
    minObsNote: null,
    tier: "A"
  }

  const receiptTarget =
    (expandedSymbol ? allEntries.find((a) => a.symbol === expandedSymbol) : null) ??
    filteredEntries[0] ??
    allEntries[0] ??
    null

  return (
    <div className="space-y-4">
      <LiveVerdictBanner
        verdict={divergenceVerdict}
        label={isId ? "Kesimpulan Live · Divergensi Posisi" : "Live Verdict · Positioning Divergence"}
      />

      <Card>
        <CardHeader className="pb-3">
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Scales size={17} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Divergensi Posisi Institusi vs Ritel & Spekulan"
                  : "Institutional vs Retail Positioning Divergence"}
              </span>
            </CardTitle>
            <CardDescription className="leading-relaxed">
              {isId ? (
                <>
                  Bandingkan posisi modal besar (CFTC <GlossaryTerm termKey="cot_leveraged_funds" label="COT" />,{" "}
                  <GlossaryTerm termKey="f13_etf_crowding" label="13F" />,{" "}
                  <GlossaryTerm termKey="sec_insider" label="Form 4" />,{" "}
                  <GlossaryTerm termKey="cme_options_walls" label="PCR" /> &{" "}
                  <GlossaryTerm termKey="cme_rnsk_basis_momentum" label="SKEW" />) melawan kepadatan ritel dan dana{" "}
                  <GlossaryTerm termKey="cta_trend_pivots" label="CTA" />.
                </>
              ) : (
                <>
                  Compare institutional positioning (CFTC <GlossaryTerm termKey="cot_leveraged_funds" label="COT" />,{" "}
                  <GlossaryTerm termKey="f13_etf_crowding" label="13F" />,{" "}
                  <GlossaryTerm termKey="sec_insider" label="Form 4" />,{" "}
                  <GlossaryTerm termKey="cme_options_walls" label="PCR" /> &{" "}
                  <GlossaryTerm termKey="cme_rnsk_basis_momentum" label="SKEW" />) against retail and{" "}
                  <GlossaryTerm termKey="cta_trend_pivots" label="CTA" /> crowding.
                </>
              )}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bundle.asOf && (
              <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                {isId ? "Per" : "As of"} {bundle.asOf}
              </span>
            )}
            {receiptTarget && <AuditMathButton receipt={buildDivergenceReceipt(receiptTarget)} />}
            <AuditExportMenu
              title="Institutional vs Leveraged/Retail Divergence"
              formula="Divergence = Inst_Score - Retail_Leveraged_Score"
              csvFilename="arkwatch-inst-retail-divergence.csv"
              csvHeaders={[
                "as_of",
                "symbol",
                "group",
                "classification",
                "inst_score",
                "retail_score",
                "divergence_score",
                "retail_source"
              ]}
              csvRows={allEntries.map((a) => [
                a.asOf ?? bundle.asOf ?? "",
                a.symbol,
                a.group,
                a.classification,
                a.instScore,
                a.retailScore,
                a.divergenceScore,
                a.retailSource ?? ""
              ])}
              ledgerKind="divergence"
            />
            <a
              href={buildWikiUrl("/quant/seasonality-gli-divergence/", locale)}
              target="_blank"
              rel="noreferrer"
              className="font-mono-num inline-flex min-h-[36px] items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)] sm:min-h-7"
            >
              <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
              <ArrowSquareOut size={12} aria-hidden="true" />
            </a>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {beginnerMode && (
            <div className="rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/30 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              <strong className="text-foreground">
                {isId ? "Panduan Pemula: " : "Beginner Guide: "}
              </strong>
              {isId
                ? "Panel ini mengukur selisih arah antara pemain institusi besar (COT, opsi CME, 13F, insider Form 4) dengan spekulan berleverage atau ritel. Sinyal Contrarian muncul saat keduanya berlawanan arah, yang sering menandai potensi pembalikan tren."
                : "This view compares large institutional positioning (COT, CME options, 13F, Form 4 insiders) against leveraged speculators or retail crowding. Contrarian signals appear when both sides strongly disagree, often flagging reversal asymmetry."}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {summaryPills.map((pill) => {
              const active = filter === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter((prev) => (prev === pill.id ? "ALL" : pill.id))}
                  className={cn(
                    "flex min-h-[36px] cursor-pointer flex-col items-start gap-1.5 rounded-[6px] border p-2.5 text-left transition-colors",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/45"
                      : "border-border bg-secondary/30 hover:border-[var(--border-strong)]"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-foreground">
                      {isId ? pill.labelId : pill.labelEn}
                    </span>
                    <span
                      className="font-mono-num text-lg font-bold"
                      style={{ color: pill.accent }}
                    >
                      {pill.count}
                    </span>
                  </div>
                  <div className="font-mono-num flex w-full flex-wrap gap-1 text-[10px] text-[var(--ink-muted)]">
                    {pill.symbols.length > 0 ? (
                      pill.symbols.map((sym) => (
                        <span
                          key={sym}
                          className="whitespace-nowrap rounded-[3px] border border-border/70 bg-card/70 px-1.5 py-0.5 text-[10px] text-foreground"
                        >
                          {sym}
                        </span>
                      ))
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          {filter !== "ALL" && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ink-secondary)]">
                {isId
                  ? `Menampilkan ${filteredEntries.length} aset pada kategori terpilih.`
                  : `Showing ${filteredEntries.length} assets in selected category.`}
              </span>
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className="font-mono-num min-h-[36px] cursor-pointer px-2 text-[11px] font-semibold text-[var(--accent-phi)] hover:underline sm:min-h-7"
              >
                {isId ? "Tampilkan Semua Aset" : "Show All Assets"}
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      <FlowDivergenceOverlaysCard overlays={alignedOverlays} isId={isId} />

      {filteredEntries.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Tidak ada aset yang masuk kategori filter ini saat ini."
              : "No assets currently fall into this divergence bucket."}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredEntries.map((asset) => (
            <DivergenceAssetCard
              key={asset.symbol}
              asset={asset}
              isId={isId}
              isExpanded={expandedSymbol === asset.symbol}
              onToggleExpand={() =>
                setExpandedSymbol((prev) => (prev === asset.symbol ? null : asset.symbol))
              }
              onOpenAssetDeepDive={openAssetDeepDive}
            />
          ))}
        </div>
      )}
    </div>
  )
}
