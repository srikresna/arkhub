import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  ArrowSquareOut,
  CaretDown,
  CaretUp,
  Scales,
  Sparkle,
  Warning
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantDivergenceAssetEntry,
  type QuantDivergenceClassification
} from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

type DivergenceFilter =
  | "ALL"
  | "CONTRARIAN_BULLISH"
  | "CONTRARIAN_BEARISH"
  | "ALIGNED_BULLISH"
  | "ALIGNED_BEARISH"

function toNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function toStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

function formatCompactNumber(val: number): string {
  const abs = Math.abs(val)
  const sign = val < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`
  return `${sign}${abs.toFixed(0)}`
}

function classificationMeta(
  cls: QuantDivergenceClassification,
  isId: boolean
): {
  readonly label: string
  readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary"
} {
  if (cls === "CONTRARIAN_BULLISH") {
    return {
      label: isId ? "Contrarian Bullish" : "Contrarian Bullish",
      variant: "profit"
    }
  }
  if (cls === "CONTRARIAN_BEARISH") {
    return {
      label: isId ? "Contrarian Bearish" : "Contrarian Bearish",
      variant: "loss"
    }
  }
  if (cls === "ALIGNED_BULLISH") {
    return {
      label: isId ? "Kompak Bullish" : "Aligned Bullish",
      variant: "phi"
    }
  }
  if (cls === "ALIGNED_BEARISH") {
    return {
      label: isId ? "Kompak Bearish" : "Aligned Bearish",
      variant: "warn"
    }
  }
  return {
    label: isId ? "Seimbang" : "Balanced",
    variant: "secondary"
  }
}

function CenteredScoreBar({
  label,
  score,
  positiveColor,
  negativeColor
}: {
  readonly label: string
  readonly score: number | null
  readonly positiveColor: string
  readonly negativeColor: string
}) {
  const clamped = score !== null ? Math.max(-100, Math.min(100, score)) : 0
  const halfWidthPct = Math.abs(clamped) / 2
  const isPos = clamped >= 0

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--ink-secondary)]">{label}</span>
        <span
          className="font-mono-num font-semibold"
          style={{
            color:
              score === null
                ? "var(--ink-muted)"
                : isPos
                  ? positiveColor
                  : negativeColor
          }}
        >
          {score !== null ? formatSigned(score, 1) : "—"}
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="absolute top-0 bottom-0 left-1/2 z-10 w-px bg-[var(--border-strong)]"
          aria-hidden="true"
        />
        {score !== null && halfWidthPct > 0 && (
          <div
            className="absolute top-0 bottom-0 rounded-full transition-[width,left] duration-200"
            style={{
              left: isPos ? "50%" : `${50 - halfWidthPct}%`,
              width: `${halfWidthPct}%`,
              backgroundColor: isPos ? positiveColor : negativeColor
            }}
          />
        )}
      </div>
    </div>
  )
}

function isLeveragedSpeculatorAsset(asset: QuantDivergenceAssetEntry): boolean {
  if (asset.components.retail.cotLeveragedSpeculators) return true
  const src = (asset.retailSource ?? "").toLowerCase()
  if (src.includes("leveraged") || src.includes("hf") || src.includes("cta")) return true
  const crowding = asset.components.retail.cotRetailCrowding
  if (crowding && toStr(crowding.category)?.toLowerCase() === "lev") return true
  return false
}

function isCommercialHedgerComponent(comp: Record<string, unknown>, symbol?: string): boolean {
  if (toNum(comp.commercialNet) !== null || toNum(comp.swapNet) !== null) return true
  const cat = (toStr(comp.category) ?? "").toLowerCase()
  if (cat.includes("prod") || cat.includes("comm") || cat.includes("swap")) return true
  return symbol === "XAUUSD" || symbol === "XAGUSD" || symbol === "HG1" || symbol === "CL1"
}

function ComponentBreakdownList({
  title,
  entries,
  isId,
  symbol
}: {
  readonly title: string
  readonly entries: Readonly<Record<string, Record<string, unknown>>>
  readonly isId: boolean
  readonly symbol: string
}) {
  const keys = Object.keys(entries)
  if (keys.length === 0) {
    return (
      <div className="rounded-[5px] border border-dashed border-border/70 p-2 text-[10px] text-[var(--ink-muted)]">
        {title}: {isId ? "Data belum tersedia" : "No component readings"}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
        {title}
      </div>
      {keys.map((key) => {
        const comp = entries[key] ?? {}
        const score = toNum(comp.score)
        const asOf = toStr(comp.asOf)

        if (key === "cotSmartMoney") {
          const z52w = toNum(comp.z52w)
          const net = toNum(comp.net)
          const commercialNet = toNum(comp.commercialNet)
          const swapNet = toNum(comp.swapNet)
          const cat = toStr(comp.category)
          const isCommHedger = isCommercialHedgerComponent(comp, symbol)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isCommHedger
                    ? isId
                      ? "Hedger Komersial (Prod+Swap)"
                      : "Commercial Hedgers (Prod+Swap)"
                    : isId
                      ? "COT Smart Money (52 Mgg)"
                      : "COT Smart Money (52W)"}
                  {cat ? ` · ${cat.toUpperCase()}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Z-52W: {z52w !== null ? `${formatSigned(z52w, 2)}σ` : "—"}</span>
                {commercialNet !== null && (
                  <span>
                    {isId ? "Prod" : "Comm"}: {formatCompactNumber(commercialNet)}
                  </span>
                )}
                {swapNet !== null && <span>Swap: {formatCompactNumber(swapNet)}</span>}
                {commercialNet === null && swapNet === null && (
                  <span>Net: {net !== null ? formatCompactNumber(net) : "—"}</span>
                )}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        if (key === "cmeOptionsSkew") {
          const pcr = toNum(comp.pcr)
          const skewZ = toNum(comp.skewZ)
          const baselineMean = toNum(comp.baselineMean)
          const topCall = toNum(comp.topCallWall)
          const topPut = toNum(comp.topPutWall)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {skewZ !== null
                    ? isId
                      ? "Skew OI Opsi CME (Z-Score)"
                      : "CME Options OI Skew (Z-Scored)"
                    : isId
                      ? "Skew Dinding OI Opsi CME"
                      : "CME Options OI Wall Skew"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                {skewZ !== null && <span>Skew Z: {formatSigned(skewZ, 2)}σ</span>}
                {baselineMean !== null && (
                  <span>
                    {isId ? "Baseline" : "Base"}: {formatSigned(baselineMean, 2)}
                  </span>
                )}
                <span>PCR: {pcr !== null ? formatNumber(pcr, 2) : "—"}</span>
                <span>Call Wall: {topCall !== null ? formatNumber(topCall, 1) : "—"}</span>
                <span>Put Wall: {topPut !== null ? formatNumber(topPut, 1) : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        if (key === "cotLeveragedSpeculators" || key === "cotRetailCrowding") {
          const z52w = toNum(comp.z52w)
          const net = toNum(comp.net)
          const cat = toStr(comp.category)
          const isLev = key === "cotLeveragedSpeculators" || cat?.toLowerCase() === "lev"
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isLev
                    ? isId
                      ? "Spekulan Berleverage (HF/CTA)"
                      : "Leveraged Speculators (HF/CTA)"
                    : isId
                      ? "CFTC Non-Rep / Crowding Ritel"
                      : "CFTC Non-Rep / Retail Crowding"}
                  {cat ? ` · ${cat.toUpperCase()}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Z-52W: {z52w !== null ? `${formatSigned(z52w, 2)}σ` : "—"}</span>
                <span>Net: {net !== null ? formatCompactNumber(net) : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        if (key === "cnnFearGreed") {
          const val = toNum(comp.value)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">CNN Fear &amp; Greed</span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>
                  {isId ? "Indeks" : "Index"}: {val !== null ? `${formatNumber(val, 1)} / 100` : "—"}
                </span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        if (key === "spotEtfFlow") {
          const z5d = toNum(comp.z5d)
          const z20d = toNum(comp.z20d)
          const etfKey = toStr(comp.etfKey)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Arus Spot ETF (5H / 20H)" : "Spot ETF Flow Z (5D / 20D)"}
                  {etfKey ? ` · ${etfKey}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>5D Z: {z5d !== null ? `${formatSigned(z5d, 2)}σ` : "—"}</span>
                <span>20D Z: {z20d !== null ? `${formatSigned(z20d, 2)}σ` : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        if (key === "okxFunding") {
          const ann = toNum(comp.fundingAnnPct)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "OKX Funding Rate (Tahunan)" : "OKX Annualized Funding"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Ann: {ann !== null ? `${formatSigned(ann, 2)}%` : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        if (key === "okxLiqImbalance") {
          const longUsd = toNum(comp.longLiqUsd)
          const shortUsd = toNum(comp.shortLiqUsd)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Imbalance Likuidasi OKX 7H" : "OKX 7D Liquidation Imbalance"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Long Liq: {longUsd !== null ? `$${formatCompactNumber(longUsd)}` : "—"}</span>
                <span>Short Liq: {shortUsd !== null ? `$${formatCompactNumber(shortUsd)}` : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
            </div>
          )
        }

        return (
          <div
            key={key}
            className="flex items-center justify-between rounded-[5px] border border-border bg-card/85 px-2.5 py-1.5 text-[11px]"
          >
            <span className="font-medium text-foreground">{key}</span>
            <span className="font-mono-num font-semibold text-foreground">
              {score !== null ? formatSigned(score, 1) : "—"}
            </span>
          </div>
        )
      })}
    </div>
  )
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

  const allEntries = useMemo<readonly QuantDivergenceAssetEntry[]>(() => {
    if (!bundle) return []
    const order = bundle.symbols.length > 0 ? bundle.symbols : Object.keys(bundle.assets)
    return order
      .map((sym) => bundle.assets[sym])
      .filter((x): x is QuantDivergenceAssetEntry => Boolean(x))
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
      count: bundle.summary.contrarianBullish.length,
      symbols: bundle.summary.contrarianBullish,
      accent: "var(--semantic-profit)"
    },
    {
      id: "CONTRARIAN_BEARISH",
      labelId: "Contrarian Bearish",
      labelEn: "Contrarian Bearish",
      count: bundle.summary.contrarianBearish.length,
      symbols: bundle.summary.contrarianBearish,
      accent: "var(--semantic-loss)"
    },
    {
      id: "ALIGNED_BULLISH",
      labelId: "Kompak Bullish",
      labelEn: "Aligned Bullish",
      count: bundle.summary.alignedBullish.length,
      symbols: bundle.summary.alignedBullish,
      accent: "var(--accent-phi)"
    },
    {
      id: "ALIGNED_BEARISH",
      labelId: "Kompak Bearish",
      labelEn: "Aligned Bearish",
      count: bundle.summary.alignedBearish.length,
      symbols: bundle.summary.alignedBearish,
      accent: "var(--semantic-warn)"
    }
  ]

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
          {filteredEntries.map((asset) => {
            const meta = classificationMeta(asset.classification, isId)
            const isExpanded = expandedSymbol === asset.symbol
            const isContrarian =
              asset.classification === "CONTRARIAN_BULLISH" ||
              asset.classification === "CONTRARIAN_BEARISH"

            const isLeveraged = isLeveragedSpeculatorAsset(asset)
            const isMetalsComm = isCommercialHedgerComponent(
              asset.components.institutional.cotSmartMoney ?? {},
              asset.symbol
            )
            const instLabel = isMetalsComm
              ? isId
                ? "Hedger Komersial (−100 s.d. +100)"
                : "Commercial Hedgers (−100 to +100)"
              : isId
                ? "Institusi (−100 s.d. +100)"
                : "Institutional (−100 to +100)"
            const specLabel = isLeveraged
              ? isId
                ? "Spekulan Berleverage (HF/CTA) (−100 s.d. +100)"
                : "Leveraged Speculators (HF/CTA) (−100 to +100)"
              : isId
                ? "Ritel / Crowding (−100 s.d. +100)"
                : "Retail / Crowding (−100 to +100)"
            const notes = [
              ...(asset.staleWarning ? [asset.staleWarning] : []),
              ...(asset.dataNotes ?? [])
            ]

            return (
              <Card
                key={asset.symbol}
                className={cn(
                  "overflow-hidden transition-colors",
                  isContrarian &&
                    (asset.classification === "CONTRARIAN_BULLISH"
                      ? "border-[var(--semantic-profit)]/45"
                      : "border-[var(--semantic-loss)]/45")
                )}
              >
                <CardContent className="space-y-3 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAssetDeepDive(asset.symbol)}
                          className="font-mono-num cursor-pointer text-sm font-bold text-foreground hover:text-[var(--accent-phi)] hover:underline"
                        >
                          {asset.symbol}
                        </button>
                        <span className="truncate text-xs text-[var(--ink-muted)]">
                          {asset.name}
                        </span>
                        <Badge variant="outline" className="text-[9px]">
                          {asset.group}
                        </Badge>
                        {isLeveraged && (
                          <Badge variant="secondary" className="text-[9px]">
                            HF/CTA
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={meta.variant} className="gap-1">
                        {asset.classification === "CONTRARIAN_BULLISH" && <Sparkle size={11} />}
                        {asset.classification === "CONTRARIAN_BEARISH" && <Warning size={11} />}
                        <span>{meta.label}</span>
                      </Badge>
                      {asset.divergenceScore !== null && (
                        <span className="font-mono-num rounded-[4px] border border-border bg-secondary/45 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                          Δ {formatSigned(asset.divergenceScore, 0)}
                        </span>
                      )}
                    </div>
                  </div>

                  {notes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {notes.map((note, idx) => (
                        <span
                          key={`${asset.symbol}-note-${idx}`}
                          className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)] px-2 py-0.5 text-[10px] text-[var(--semantic-warn)]"
                        >
                          <Warning size={10} className="shrink-0" />
                          <span>{note}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2 rounded-[5px] border border-border/80 bg-secondary/25 p-2.5">
                    <CenteredScoreBar
                      label={instLabel}
                      score={asset.instScore}
                      positiveColor="var(--semantic-profit)"
                      negativeColor="var(--semantic-loss)"
                    />
                    <CenteredScoreBar
                      label={specLabel}
                      score={asset.retailScore}
                      positiveColor="var(--accent-phi)"
                      negativeColor="var(--semantic-warn)"
                    />
                  </div>

                  <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                    {isId ? asset.summaryId : asset.summaryEn}
                  </p>

                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {asset.asOf ? `${isId ? "Pembaruan" : "Updated"} ${asset.asOf}` : "—"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSymbol((prev) => (prev === asset.symbol ? null : asset.symbol))
                      }
                      className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
                    >
                      <span>
                        {isExpanded
                          ? isId
                            ? "Tutup Rincian Komponen"
                            : "Hide Component Breakdown"
                          : isId
                            ? "Lihat Rincian Komponen"
                            : "Inspect Component Breakdown"}
                      </span>
                      {isExpanded ? <CaretUp size={12} /> : <CaretDown size={12} />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="grid grid-cols-1 gap-2.5 border-t border-border/70 pt-2.5 sm:grid-cols-2">
                      <ComponentBreakdownList
                        title={
                          isMetalsComm
                            ? isId
                              ? "Komponen Hedger Komersial"
                              : "Commercial Hedger Components"
                            : isId
                              ? "Komponen Institusi"
                              : "Institutional Components"
                        }
                        entries={asset.components.institutional}
                        isId={isId}
                        symbol={asset.symbol}
                      />
                      <ComponentBreakdownList
                        title={
                          isLeveraged
                            ? isId
                              ? "Komponen Spekulan Berleverage (HF/CTA)"
                              : "Leveraged Speculator (HF/CTA) Components"
                            : isId
                              ? "Komponen Ritel & Crowding"
                              : "Retail & Crowding Components"
                        }
                        entries={asset.components.retail}
                        isId={isId}
                        symbol={asset.symbol}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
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

  const bull = bundle.summary.contrarianBullish
  const bear = bundle.summary.contrarianBearish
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
