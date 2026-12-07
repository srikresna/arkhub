import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, ArrowSquareOut, Scales } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type QuantDivergenceAssetEntry } from "@/lib/api"
import { buildDivergenceReceipt } from "@/lib/auditReceipts"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DivergenceAssetCard } from "./divergence/DivergenceAssetCard"
import { DivergenceMarketOverlaysCard } from "./divergence/DivergenceMarketOverlaysCard"
import type { DivergenceFilter } from "./divergence/divergenceHelpers"

function mergeDivergenceEntries(
  bundle: {
    readonly symbols?: readonly string[]
    readonly extendedSymbols?: readonly string[]
    readonly assets?: Readonly<Record<string, QuantDivergenceAssetEntry>>
    readonly extendedAssets?: Readonly<Record<string, QuantDivergenceAssetEntry>>
  } | null | undefined
): readonly QuantDivergenceAssetEntry[] {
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
}

function summarizeMergedEntries(entries: readonly QuantDivergenceAssetEntry[]) {
  const contrarianBullish: string[] = []
  const contrarianBearish: string[] = []
  const alignedBullish: string[] = []
  const alignedBearish: string[] = []
  for (const entry of entries) {
    if (entry.classification === "CONTRARIAN_BULLISH") contrarianBullish.push(entry.symbol)
    else if (entry.classification === "CONTRARIAN_BEARISH") contrarianBearish.push(entry.symbol)
    else if (entry.classification === "ALIGNED_BULLISH") alignedBullish.push(entry.symbol)
    else if (entry.classification === "ALIGNED_BEARISH") alignedBearish.push(entry.symbol)
  }
  return { contrarianBullish, contrarianBearish, alignedBullish, alignedBearish }
}

export function InstRetailDivergencePanel() {
  const { locale, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const [filter, setFilter] = useState<DivergenceFilter>("ALL")
  const [expandedSymbol, setExpandedSymbol] = useState<string | null>(null)

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const bundle = workbenchQuery.data?.instRetailDivergence ?? null

  const allEntries = useMemo<readonly QuantDivergenceAssetEntry[]>(
    () => mergeDivergenceEntries(bundle),
    [bundle]
  )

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
    summarizeMergedEntries(allEntries)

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
      labelId: "Kompak Bullish",
      labelEn: "Aligned Bullish",
      count: alignedBullish.length,
      symbols: alignedBullish,
      accent: "var(--accent-phi)"
    },
    {
      id: "ALIGNED_BEARISH",
      labelId: "Kompak Bearish",
      labelEn: "Aligned Bearish",
      count: alignedBearish.length,
      symbols: alignedBearish,
      accent: "var(--semantic-warn)"
    }
  ]

  const receiptTarget =
    (expandedSymbol ? allEntries.find((a) => a.symbol === expandedSymbol) : null) ??
    filteredEntries[0] ??
    allEntries[0] ??
    null

  return (
    <div className="space-y-4">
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
            <CardDescription>
              {isId
                ? "Bandingkan posisi modal besar (CFTC COT & Dinding Opsi CME) melawan kepadatan ritel/spekulan (Non-Rep, Fear & Greed, Spot ETF, Funding & Likuidasi OKX)."
                : "Compare institutional positioning (CFTC COT & CME Options OI Walls) against retail/speculator crowding (Non-Rep, Fear & Greed, Spot ETFs, OKX Funding & Liquidations)."}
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
              csvHeaders={["as_of", "symbol", "group", "classification", "inst_score", "retail_score", "divergence_score", "retail_source"]}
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
              className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
              <ArrowSquareOut size={12} aria-hidden="true" />
            </a>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {summaryPills.map((pill) => {
              const active = filter === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter((prev) => (prev === pill.id ? "ALL" : pill.id))}
                  className={cn(
                    "flex cursor-pointer flex-col items-start gap-1 rounded-[6px] border p-2.5 text-left transition-colors",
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
                  <div className="font-mono-num line-clamp-1 text-[10px] text-[var(--ink-muted)]">
                    {pill.symbols.length > 0 ? pill.symbols.join(" · ") : "—"}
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
                className="font-mono-num cursor-pointer text-[11px] font-semibold text-[var(--accent-phi)] hover:underline"
              >
                {isId ? "Tampilkan Semua Aset" : "Show All Assets"}
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      <DivergenceMarketOverlaysCard overlays={bundle.marketOverlays} isId={isId} />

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

export function ContrarianDivergenceStrip({
  onOpenDivergencePage
}: {
  readonly onOpenDivergencePage: () => void
}) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const bundle = workbenchQuery.data?.instRetailDivergence
  if (!bundle) return null

  const { contrarianBullish: bull, contrarianBearish: bear } = summarizeMergedEntries(
    mergeDivergenceEntries(bundle)
  )
  if (bull.length === 0 && bear.length === 0) return null

  return (
    <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
          <Scales size={13} />
          {isId ? "Radar Divergensi Contrarian" : "Contrarian Divergence Radar"}
        </span>
        {bull.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="profit" className="text-[9px]">
              {isId ? "Contrarian Bullish" : "Contrarian Bullish"}
            </Badge>
            <span className="font-mono-num text-[11px] font-semibold text-foreground">
              {bull.join(", ")}
            </span>
          </div>
        )}
        {bear.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="loss" className="text-[9px]">
              {isId ? "Contrarian Bearish" : "Contrarian Bearish"}
            </Badge>
            <span className="font-mono-num text-[11px] font-semibold text-foreground">
              {bear.join(", ")}
            </span>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onOpenDivergencePage}
        className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--accent-phi)] hover:underline"
      >
        <span>{isId ? "Buka Institusi vs Ritel" : "Open Inst vs Retail"}</span>
        <ArrowRight size={11} />
      </button>
    </Card>
  )
}
