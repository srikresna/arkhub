import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  ShieldWarning,
  ShieldCheck,
  TrendDown,
  TrendUp,
  Minus
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type AssetImpactItem } from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { MorningDigestStrip } from "@/components/MorningDigestStrip"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { BorderBeam } from "@/components/magicui/border-beam"
import { BlurFade } from "@/components/magicui/blur-fade"

interface SparklinePoint {
  readonly ts: string
  readonly close: number
}

function EodSparklineSvg({
  symbol,
  data
}: {
  readonly symbol: string
  readonly data: readonly SparklinePoint[]
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const chart = useMemo(() => {
    const clean = data.filter((d) => Number.isFinite(d.close))
    if (clean.length < 2) return null
    const vals = clean.map((d) => d.close)
    const rawMin = Math.min(...vals)
    const rawMax = Math.max(...vals)
    const span = rawMax - rawMin
    const lastIdx = clean.length - 1
    const coords = clean.map((d, i) => {
      const x = (i / lastIdx) * 100
      const y = span > 0 ? 8 + (1 - (d.close - rawMin) / span) * 84 : 50
      return { x, y, ts: d.ts, close: d.close }
    })
    const linePath = coords
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(" ")
    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(2)},100 L${coords[0].x.toFixed(2)},100 Z`
    return {
      clean,
      minV: rawMin,
      midV: (rawMax + rawMin) / 2,
      maxV: rawMax,
      coords,
      linePath,
      areaPath
    }
  }, [data])

  if (!chart) return null

  const activePoint =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < chart.coords.length
      ? chart.coords[hoverIdx]
      : null
  const midIdx = Math.floor(chart.clean.length / 2)

  function handlePointer(e: React.PointerEvent<HTMLDivElement>) {
    if (!chart) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    setHoverIdx(Math.round(ratio * (chart.coords.length - 1)))
  }

  return (
    <div className="space-y-1 select-none">
      <div className="flex h-32 items-stretch gap-2">
        <div className="font-mono-num flex w-14 shrink-0 flex-col justify-between py-1 text-right text-[10px] leading-none text-[var(--ink-muted)]">
          <span>{formatPrice(chart.maxV)}</span>
          <span>{formatPrice(chart.midV)}</span>
          <span>{formatPrice(chart.minV)}</span>
        </div>

        <div
          className="relative flex-1 cursor-crosshair touch-none"
          onPointerDown={handlePointer}
          onPointerMove={handlePointer}
          onPointerLeave={() => setHoverIdx(null)}
          onPointerCancel={() => setHoverIdx(null)}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            role="img"
            aria-label={`${symbol} 30-day EOD close sparkline`}
          >
            {[8, 50, 92].map((yPos) => (
              <line
                key={yPos}
                x1={0}
                y1={yPos}
                x2={100}
                y2={yPos}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={chart.areaPath} fill="var(--accent-phi-soft)" />
            <path
              d={chart.linePath}
              fill="none"
              stroke="var(--accent-phi)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {activePoint && (
            <>
              <div
                className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-[var(--accent-phi)]"
                style={{ left: `${activePoint.x}%` }}
              />
              <div
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-[var(--accent-phi)]"
                style={{ left: `${activePoint.x}%`, top: `${activePoint.y}%` }}
              />
              <div className="pointer-events-none absolute top-1 right-1 rounded-[4px] border border-border bg-card/95 px-2 py-1 text-[10px] shadow-sm">
                <span className="font-mono-num text-[var(--ink-muted)]">{activePoint.ts}</span>
                <span className="font-mono-num ml-2 font-semibold text-foreground">
                  {symbol} {formatPrice(activePoint.close)}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="font-mono-num flex justify-between pl-16 text-[10px] leading-none text-[var(--ink-muted)]">
        <span>{chart.clean[0].ts}</span>
        {chart.clean[midIdx] && <span>{chart.clean[midIdx].ts}</span>}
        <span>{chart.clean[chart.clean.length - 1].ts}</span>
      </div>
    </div>
  )
}

type AssetGroupFilter = "ALL" | "METALS" | "ENERGY" | "INDICES" | "FX" | "CRYPTO"

const GROUP_TABS: readonly { readonly id: AssetGroupFilter; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "ALL", labelId: "Semua", labelEn: "All" },
  { id: "METALS", labelId: "Logam", labelEn: "Metals" },
  { id: "ENERGY", labelId: "Energi", labelEn: "Energy" },
  { id: "INDICES", labelId: "Indeks AS", labelEn: "US Indices" },
  { id: "FX", labelId: "FX & USD", labelEn: "FX & USD" },
  { id: "CRYPTO", labelId: "Kripto", labelEn: "Crypto" }
]

function verdictVariant(verdict: AssetImpactItem["verdict"]): "profit" | "loss" | "warn" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  return "warn"
}

function verdictLabel(verdict: AssetImpactItem["verdict"], isId: boolean): string {
  if (verdict === "TAILWIND") return isId ? "POSITIF · TAILWIND" : "TAILWIND"
  if (verdict === "HEADWIND") return isId ? "NEGATIF · HEADWIND" : "HEADWIND"
  return isId ? "CAMPURAN · MIXED" : "MIXED"
}

export function ImpactWorkspace() {
  const { locale, activeSymbol, setActiveSymbol, setWorkspace, openGlossary, openSeriesProvenance } = useTerminal()
  const [groupFilter, setGroupFilter] = useState<AssetGroupFilter>("ALL")

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact
  })

  const isId = locale === "id"
  const payload = impactQuery.data?.impact ?? null
  const assets = payload?.assets ?? []

  const filteredAssets = useMemo(() => {
    const list = groupFilter === "ALL" ? assets : assets.filter((a) => a.group === groupFilter)
    return [...list].sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
  }, [assets, groupFilter])

  const selectedAsset = useMemo(() => {
    return (
      filteredAssets.find((a) => a.symbol === activeSymbol) ??
      assets.find((a) => a.symbol === activeSymbol) ??
      filteredAssets[0] ??
      null
    )
  }, [filteredAssets, assets, activeSymbol])

  const sparklineData = useMemo(() => {
    const pts = selectedAsset?.price_eod?.sparkline_30d ?? []
    return pts.map(([ts, close]) => ({ ts: ts.slice(0, 10), close }))
  }, [selectedAsset])

  const positiveDrivers = useMemo(
    () => (selectedAsset?.drivers ?? []).filter((d) => d.impact > 0),
    [selectedAsset]
  )
  const negativeDrivers = useMemo(
    () => (selectedAsset?.drivers ?? []).filter((d) => d.impact < 0),
    [selectedAsset]
  )
  const neutralDrivers = useMemo(
    () => (selectedAsset?.drivers ?? []).filter((d) => d.impact === 0),
    [selectedAsset]
  )

  const backdrop = payload?.macro_backdrop

  return (
    <div className="space-y-4">
      <MorningDigestStrip
        digest={impactQuery.data?.morningDigest ?? null}
        isId={isId}
        activeSymbol={selectedAsset?.symbol}
        onSelectAsset={(sym) => {
          setGroupFilter("ALL")
          setActiveSymbol(sym)
        }}
        openGlossary={openGlossary}
        defaultOpen
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Macro Regime</span>
            <button
              type="button"
              onClick={() => openGlossary("regime_score")}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
              aria-label="Glossary Macro Regime"
            >
              <BookOpen size={13} />
            </button>
          </div>
          <button type="button" onClick={() => setWorkspace("MACRO")} className="mt-1 block w-full cursor-pointer text-left">
            <div className="text-xl font-semibold text-[var(--accent-phi)]">
              {typeof backdrop?.regime_score === "number" ? (
                <NumberTicker value={backdrop.regime_score} decimalPlaces={2} signed />
              ) : (
                "—"
              )}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              {backdrop?.quadrant ?? "—"}
            </div>
          </button>
        </Card>

        <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">10Y Real Yield</span>
            <button
              type="button"
              onClick={() => openGlossary("us10y_real")}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
              aria-label="Glossary 10Y Real Yield"
            >
              <BookOpen size={13} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => openSeriesProvenance("FRED:DFII10")}
            className="mt-1 block w-full cursor-pointer text-left"
          >
            <div className="text-xl font-semibold text-foreground">
              {typeof backdrop?.real_yield_10y === "number" ? (
                <NumberTicker value={backdrop.real_yield_10y} decimalPlaces={2} suffix="%" />
              ) : (
                "—"
              )}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">FRED:DFII10 · L1→L4</div>
          </button>
        </Card>

        <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Broad USD</span>
            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:DTWEXBGS")}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
              aria-label="Provenance Broad USD"
            >
              <GitBranch size={12} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => openSeriesProvenance("FRED:DTWEXBGS")}
            className="mt-1 block w-full cursor-pointer text-left"
          >
            <div className="text-xl font-semibold text-foreground">
              {typeof backdrop?.broad_usd === "number" ? (
                <NumberTicker value={backdrop.broad_usd} decimalPlaces={2} />
              ) : (
                "—"
              )}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">FRED:DTWEXBGS · L1→L4</div>
          </button>
        </Card>

        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--semantic-profit)] uppercase">
            {isId ? "Aset Positif" : "Tailwind Assets"}
          </div>
          <div className="mt-1 text-xl font-semibold text-[var(--semantic-profit)]">
            <NumberTicker value={payload?.summary.tailwind ?? 0} decimalPlaces={0} />
          </div>
          <div className="text-[10px] text-[var(--ink-muted)]">Score ≥ +20</div>
        </Card>

        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--semantic-warn)] uppercase">
            {isId ? "Aset Campuran" : "Mixed Assets"}
          </div>
          <div className="mt-1 text-xl font-semibold text-[var(--semantic-warn)]">
            <NumberTicker value={payload?.summary.mixed ?? 0} decimalPlaces={0} />
          </div>
          <div className="text-[10px] text-[var(--ink-muted)]">Score −19 s.d. +19</div>
        </Card>

        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--semantic-loss)] uppercase">
            {isId ? "Aset Negatif" : "Headwind Assets"}
          </div>
          <div className="mt-1 text-xl font-semibold text-[var(--semantic-loss)]">
            <NumberTicker value={payload?.summary.headwind ?? 0} decimalPlaces={0} />
          </div>
          <div className="text-[10px] text-[var(--ink-muted)]">Score ≤ −20</div>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div>
          <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
            {isId
              ? "KOMPAS DAMPAK MAKRO → ASET (EOD-FIRST · TRANSPARAN)"
              : "CROSS-ASSET MACRO & FLOW IMPACT COMPASS (EOD-FIRST)"}
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Pilih aset yang kamu trade untuk melihat apakah kondisi makro, arus institusi, dan berita hari ini berdampak POSITIF (tailwind) atau NEGATIF (headwind) beserta bukti datanya."
              : "Select any traded instrument to inspect whether today's Macro, Institutional Flows, and News Sentiment act as a tailwind or headwind."}
          </p>
        </div>

        <Tabs value={groupFilter} onValueChange={(v) => setGroupFilter(v as AssetGroupFilter)} className="max-w-full overflow-x-auto">
          <TabsList className="h-auto flex-wrap">
            {GROUP_TABS.map((g) => (
              <TabsTrigger key={g.id} value={g.id} className="h-7 px-2.5 text-[11px]">
                {isId ? g.labelId : g.labelEn}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </Card>

      {impactQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-96 lg:col-span-5" />
          <Skeleton className="h-96 lg:col-span-7" />
        </div>
      ) : assets.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="text-sm font-semibold text-foreground">
            {isId ? "Snapshot Dampak Aset (`assets:impact`) belum dipublish" : "Asset Impact snapshot not published yet"}
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Jalankan `python -m arkwatch publish-ark --scope market` di server untuk mengisi peta dampak seluruh 14 aset."
              : "Run `python -m arkwatch publish-ark --scope market` to populate the 14-asset impact matrix."}
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Button variant="phi" size="sm" onClick={() => setWorkspace("MACRO")}>
              {isId ? "Buka MACRO 6 Bab" : "Open MACRO"}
              <ArrowRight size={13} />
            </Button>
            <Button variant="outline" size="sm" onClick={() => impactQuery.refetch()}>
              {isId ? "Muat Ulang" : "Retry"}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {filteredAssets.map((item) => {
              const active = selectedAsset?.symbol === item.symbol
              const eod = item.price_eod
              const barPct = Math.min(100, Math.abs(item.score))
              return (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => setActiveSymbol(item.symbol)}
                  className={cn(
                    "w-full cursor-pointer rounded-[6px] border p-3 text-left transition-colors",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
                      : "border-border bg-card hover:border-[var(--border-strong)]"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num text-sm font-semibold text-foreground">
                          {item.symbol}
                        </span>
                        <Badge variant="outline">{item.group}</Badge>
                        {item.crypto_risk_context?.veto_active && (
                          <Badge variant="loss">VETO</Badge>
                        )}
                        {!item.crypto_risk_context?.veto_active &&
                          item.crypto_risk_context?.posture === "DEFENSIVE_HEADWIND" && (
                            <Badge variant="warn">
                              ≤{item.crypto_risk_context.headwind_vol_scaled_short_cap.toFixed(2)}× S
                            </Badge>
                          )}
                        {!item.crypto_risk_context?.veto_active &&
                          item.crypto_risk_context?.posture !== "DEFENSIVE_HEADWIND" &&
                          typeof item.crypto_risk_context?.vol_scale === "number" && (
                            <Badge variant="secondary">
                              {item.crypto_risk_context.vol_scale.toFixed(2)}×
                            </Badge>
                          )}
                        {item.metals_regime_context?.defensive_long_overlay_active && (
                          <Badge variant="phi">DEFENSIVE LONG</Badge>
                        )}
                        {item.fast_daily_bias && (
                          <Badge
                            variant={
                              item.fast_daily_bias.verdict === "BULLISH_1_5D"
                                ? "profit"
                                : item.fast_daily_bias.verdict === "BEARISH_1_5D"
                                  ? "loss"
                                  : "outline"
                            }
                          >
                            1–5D {formatSigned(item.fast_daily_bias.score, 0)}
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-[var(--ink-muted)]">{item.name}</div>
                    </div>

                    <div className="text-right">
                      <Badge variant={verdictVariant(item.verdict)}>
                        {verdictLabel(item.verdict, isId)}
                      </Badge>
                      {eod && (
                        <div className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                          {formatPrice(eod.close)}
                          {eod.chg_1d_pct !== null && (
                            <span
                              className="ml-1.5 text-[10px]"
                              style={{
                                color:
                                  eod.chg_1d_pct >= 0
                                    ? "var(--semantic-profit)"
                                    : "var(--semantic-loss)"
                              }}
                            >
                              {formatSigned(eod.chg_1d_pct, 2)}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(6, barPct)}%`,
                          background:
                            item.score >= 20
                              ? "var(--semantic-profit)"
                              : item.score <= -20
                                ? "var(--semantic-loss)"
                                : "var(--semantic-warn)"
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-foreground">
                      {item.score > 0 ? `+${item.score}` : item.score}
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      ▲{item.tailwind_count} · ▼{item.headwind_count}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="lg:col-span-7">
            {selectedAsset && (
              <BlurFade key={selectedAsset.symbol}>
                <Card className="relative overflow-hidden">
                  <BorderBeam size={84} duration={9} borderWidth={1} />
                  <div className="border-b border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-mono-num text-xl font-semibold text-foreground">
                            {selectedAsset.symbol}
                          </h2>
                          <span className="text-sm text-[var(--ink-secondary)]">
                            {selectedAsset.name}
                          </span>
                          <Badge variant={verdictVariant(selectedAsset.verdict)}>
                            {verdictLabel(selectedAsset.verdict, isId)}
                          </Badge>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? selectedAsset.verdict_id : selectedAsset.verdict_en}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                          Impact Score
                        </div>
                        <div
                          className="text-2xl font-semibold"
                          style={{
                            color:
                              selectedAsset.score >= 20
                                ? "var(--semantic-profit)"
                                : selectedAsset.score <= -20
                                  ? "var(--semantic-loss)"
                                  : "var(--semantic-warn)"
                          }}
                        >
                          <NumberTicker value={selectedAsset.score} decimalPlaces={0} signed />
                        </div>
                      </div>
                    </div>

                    {selectedAsset.price_eod && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <div className="rounded-[4px] border border-border bg-secondary p-2">
                          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">EOD Close</div>
                          <div className="font-mono-num font-semibold">
                            {formatPrice(selectedAsset.price_eod.close)}
                          </div>
                        </div>
                        <div className="rounded-[4px] border border-border bg-secondary p-2">
                          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">1D %</div>
                          <div
                            className="font-mono-num font-semibold"
                            style={{
                              color:
                                (selectedAsset.price_eod.chg_1d_pct ?? 0) >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                            }}
                          >
                            {formatSigned(selectedAsset.price_eod.chg_1d_pct, 2)}%
                          </div>
                        </div>
                        <div className="rounded-[4px] border border-border bg-secondary p-2">
                          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">5D %</div>
                          <div
                            className="font-mono-num font-semibold"
                            style={{
                              color:
                                (selectedAsset.price_eod.chg_5d_pct ?? 0) >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                            }}
                          >
                            {formatSigned(selectedAsset.price_eod.chg_5d_pct, 2)}%
                          </div>
                        </div>
                        <div className="rounded-[4px] border border-border bg-secondary p-2">
                          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">20D %</div>
                          <div
                            className="font-mono-num font-semibold"
                            style={{
                              color:
                                (selectedAsset.price_eod.chg_20d_pct ?? 0) >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                            }}
                          >
                            {formatSigned(selectedAsset.price_eod.chg_20d_pct, 2)}%
                          </div>
                        </div>
                        <div className="rounded-[4px] border border-border bg-secondary p-2">
                          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">52W Pos</div>
                          <div className="font-mono-num font-semibold">
                            {selectedAsset.price_eod.range_52w_pos_pct.toFixed(0)}%
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4 p-4">
                    {sparklineData.length > 2 && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                          <span className="font-mono-num uppercase">
                            {isId
                              ? `Konteks Harga Harian EOD 30 Hari (${selectedAsset.price_eod?.as_of ?? ""})`
                              : `30-Day EOD Price Context (${selectedAsset.price_eod?.as_of ?? ""})`}
                          </span>
                          <span>{isId ? "Konteks tren — bukan sinyal entry" : "Trend context only"}</span>
                        </div>
                        <EodSparklineSvg symbol={selectedAsset.symbol} data={sparklineData} />
                      </div>
                    )}

                    {selectedAsset.crypto_risk_context && (
                      <div
                        className={cn(
                          "space-y-2.5 rounded-[6px] border p-3.5 text-xs",
                          selectedAsset.crypto_risk_context.veto_active
                            ? "border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/45"
                            : "border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/25"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-foreground uppercase">
                            {selectedAsset.crypto_risk_context.veto_active ? (
                              <ShieldWarning size={15} className="text-[var(--semantic-loss)]" />
                            ) : (
                              <ShieldCheck size={15} className="text-[var(--accent-phi)]" />
                            )}
                            <span>
                              {isId
                                ? "Konteks Risiko PIT Kripto (RQ-03 · Target Vol 40%)"
                                : "Crypto PIT Risk Context (RQ-03 · 40% Target Vol)"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                selectedAsset.crypto_risk_context.veto_active
                                  ? "loss"
                                  : selectedAsset.crypto_risk_context.posture === "LONG_VOL_SCALED"
                                    ? "profit"
                                    : "warn"
                              }
                            >
                              {selectedAsset.crypto_risk_context.posture}
                            </Badge>
                            <Badge variant="outline">
                              √{selectedAsset.crypto_risk_context.annualization_days}
                            </Badge>
                          </div>
                        </div>

                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId
                            ? selectedAsset.crypto_risk_context.summary_id
                            : selectedAsset.crypto_risk_context.summary_en}
                        </p>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="rounded-[4px] border border-border bg-card/80 p-2">
                            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              20D Vol (√252)
                            </div>
                            <div className="font-mono-num font-semibold text-foreground">
                              {selectedAsset.crypto_risk_context.realized_vol_20d_pct !== null
                                ? `${selectedAsset.crypto_risk_context.realized_vol_20d_pct.toFixed(1)}%`
                                : "—"}
                            </div>
                          </div>
                          <div className="rounded-[4px] border border-border bg-card/80 p-2">
                            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              {selectedAsset.crypto_risk_context.posture === "DEFENSIVE_HEADWIND"
                                ? isId
                                  ? "Batas Eksposur"
                                  : "Exposure Cap"
                                : isId
                                  ? "Skala TV 40%"
                                  : "40% Vol Scale"}
                            </div>
                            <div className="font-mono-num font-semibold text-[var(--accent-phi)]">
                              {selectedAsset.crypto_risk_context.posture === "DEFENSIVE_HEADWIND"
                                ? `0× / ≤${selectedAsset.crypto_risk_context.headwind_vol_scaled_short_cap.toFixed(2)}× S`
                                : selectedAsset.crypto_risk_context.veto_active
                                  ? "0.00× (VETO)"
                                  : selectedAsset.crypto_risk_context.vol_scale !== null
                                    ? `${selectedAsset.crypto_risk_context.vol_scale.toFixed(2)}×`
                                    : "—"}
                            </div>
                            {(selectedAsset.crypto_risk_context.posture === "DEFENSIVE_HEADWIND" ||
                              selectedAsset.crypto_risk_context.veto_active) &&
                              selectedAsset.crypto_risk_context.vol_scale !== null && (
                                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                                  TV40: {selectedAsset.crypto_risk_context.vol_scale.toFixed(2)}×
                                </div>
                              )}
                          </div>
                          <div className="rounded-[4px] border border-border bg-card/80 p-2">
                            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              Pillar F (≤ −0.5)
                            </div>
                            <div
                              className="font-mono-num font-semibold"
                              style={{
                                color: selectedAsset.crypto_risk_context.pillar_f_veto
                                  ? "var(--semantic-loss)"
                                  : "var(--semantic-profit)"
                              }}
                            >
                              {selectedAsset.crypto_risk_context.pillar_f_z !== null
                                ? `${formatSigned(selectedAsset.crypto_risk_context.pillar_f_z, 2)} · ${selectedAsset.crypto_risk_context.pillar_f_veto ? "VETO" : "CLEAR"}`
                                : "—"}
                            </div>
                          </div>
                          <div className="rounded-[4px] border border-border bg-card/80 p-2">
                            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              G3 Δ13W (&lt; −$150B)
                            </div>
                            <div
                              className="font-mono-num font-semibold"
                              style={{
                                color: selectedAsset.crypto_risk_context.g3_veto
                                  ? "var(--semantic-loss)"
                                  : "var(--semantic-profit)"
                              }}
                            >
                              {selectedAsset.crypto_risk_context.g3_delta_13w_b !== null
                                ? `${formatSigned(selectedAsset.crypto_risk_context.g3_delta_13w_b, 0)}B · ${selectedAsset.crypto_risk_context.g3_veto ? "VETO" : "CLEAR"}`
                                : "—"}
                            </div>
                          </div>
                        </div>

                        <div className="rounded-[4px] border border-border bg-secondary/70 px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]">
                          <span className="font-semibold text-foreground">
                            {isId ? "Aturan HEADWIND: " : "HEADWIND Policy: "}
                          </span>
                          {isId
                            ? selectedAsset.crypto_risk_context.headwind_note_id
                            : selectedAsset.crypto_risk_context.headwind_note_en}
                        </div>
                      </div>
                    )}

                    {selectedAsset.metals_regime_context && (
                      <div
                        className={cn(
                          "space-y-2 rounded-[6px] border p-3.5 text-xs",
                          selectedAsset.metals_regime_context.defensive_long_overlay_active
                            ? "border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/30"
                            : "border-border bg-secondary/40"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-foreground uppercase">
                            <ShieldCheck
                              size={15}
                              className={
                                selectedAsset.metals_regime_context.defensive_long_overlay_active
                                  ? "text-[var(--accent-phi)]"
                                  : "text-[var(--ink-muted)]"
                              }
                            />
                            <span>
                              {isId
                                ? "Overlay Rezim Defensif Logam (RQ-02 · Long-Biased)"
                                : "Metals Defensive Regime Overlay (RQ-02 · Long-Biased)"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                selectedAsset.metals_regime_context.defensive_long_overlay_active
                                  ? "phi"
                                  : "secondary"
                              }
                            >
                              {selectedAsset.metals_regime_context.defensive_long_overlay_active
                                ? isId
                                  ? "OVERLAY AKTIF"
                                  : "OVERLAY ACTIVE"
                                : isId
                                  ? "BASELINE IMPACT"
                                  : "BASELINE IMPACT"}
                            </Badge>
                            <Badge variant="outline">
                              {selectedAsset.metals_regime_context.quadrant}
                            </Badge>
                            {selectedAsset.metals_regime_context.ebp_pp !== null && (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => openSeriesProvenance("FEDBOARD:EBP")}
                              >
                                <GitBranch size={11} />
                                EBP {formatSigned(selectedAsset.metals_regime_context.ebp_pp, 2)}pp
                              </Button>
                            )}
                          </div>
                        </div>

                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId
                            ? selectedAsset.metals_regime_context.summary_id
                            : selectedAsset.metals_regime_context.summary_en}
                        </p>

                        <div className="rounded-[4px] border border-border bg-card/70 px-2.5 py-1.5 text-[11px] text-[var(--ink-muted)]">
                          {isId
                            ? selectedAsset.metals_regime_context.hold_note_id
                            : selectedAsset.metals_regime_context.hold_note_en}
                        </div>
                      </div>
                    )}

                    {(selectedAsset.active_drivers_now || selectedAsset.fast_daily_bias) && (
                      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                        {selectedAsset.active_drivers_now && (
                          <div className="space-y-2 rounded-[6px] border border-border bg-secondary/35 p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
                                {isId
                                  ? "Active Macro Drivers Now (D=0 · Exact Shapley R²)"
                                  : "Active Macro Drivers Now (D=0 · Exact Shapley R²)"}
                              </div>
                              <div className="flex items-center gap-1">
                                <Badge variant="phi">
                                  R² {selectedAsset.active_drivers_now.total_r2_pct.toFixed(1)}%
                                </Badge>
                                <Badge variant="outline">
                                  HL {selectedAsset.active_drivers_now.half_life_days}d
                                </Badge>
                                <button
                                  type="button"
                                  onClick={() => openGlossary("active_drivers_shapley")}
                                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                                  aria-label="Glossary Active Drivers Shapley"
                                >
                                  <BookOpen size={12} />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
                              <span>
                                {isId
                                  ? "Diagnostik kontemporer D=0 (bukan proyeksi arah)"
                                  : "Contemporaneous D=0 attribution (not a forecast)"}
                              </span>
                              {selectedAsset.active_drivers_now.excluded_own_vol.length > 0 && (
                                <Badge variant="secondary" className="text-[9px]">
                                  Excl: {selectedAsset.active_drivers_now.excluded_own_vol.join(", ")}
                                </Badge>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              {selectedAsset.active_drivers_now.factors.map((fac) => (
                                <div
                                  key={fac.id}
                                  className="flex items-center justify-between gap-2 rounded-[4px] border border-border/70 bg-card/80 px-2.5 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate font-medium text-foreground">
                                        {fac.label}
                                      </span>
                                      <Badge
                                        variant={
                                          fac.rank === "ACTIVE_DOMINANT"
                                            ? "phi"
                                            : fac.rank === "SECONDARY"
                                              ? "secondary"
                                              : "outline"
                                        }
                                        className="text-[9px]"
                                      >
                                        {fac.rank === "ACTIVE_DOMINANT"
                                          ? "DOMINANT"
                                          : fac.rank === "SECONDARY"
                                            ? "SECONDARY"
                                            : "DORMANT"}
                                      </Badge>
                                    </div>
                                  </div>
                                  <div className="font-mono-num shrink-0 text-right text-[11px]">
                                    <span className="font-semibold text-foreground">
                                      {fac.shapley_r2_pct.toFixed(1)}%
                                    </span>
                                    <span className="ml-1.5 text-[10px] text-[var(--ink-muted)]">
                                      β {formatSigned(fac.ewma_beta, 2)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedAsset.fast_daily_bias && (
                          <div className="space-y-2 rounded-[6px] border border-border bg-secondary/35 p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
                                {isId
                                  ? "Fast Daily Bias (1–5D · Terpisah dari 20D)"
                                  : "Fast Daily Bias (1–5D · Separate from 20D)"}
                              </div>
                              <div className="flex items-center gap-1">
                                <Badge
                                  variant={
                                    selectedAsset.fast_daily_bias.verdict === "BULLISH_1_5D"
                                      ? "profit"
                                      : selectedAsset.fast_daily_bias.verdict === "BEARISH_1_5D"
                                        ? "loss"
                                        : "warn"
                                  }
                                >
                                  {selectedAsset.fast_daily_bias.verdict} (
                                  {formatSigned(selectedAsset.fast_daily_bias.score, 0)})
                                </Badge>
                                <button
                                  type="button"
                                  onClick={() => openGlossary("fast_daily_bias")}
                                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                                  aria-label="Glossary Fast Daily Bias"
                                >
                                  <BookOpen size={12} />
                                </button>
                              </div>
                            </div>

                            <div className="text-[10px] text-[var(--ink-muted)]">
                              {isId
                                ? "Variabel state persisten/kondisional (JK Shock, FedWatch Δ, DXY 5d, 2Y Spread, SOFR−IORB, ETF, CME, News, BIS 1380)"
                                : "Persistent/conditional state variables (JK Shock, FedWatch Δ, DXY 5d, 2Y Spread, SOFR−IORB, ETF, CME, News, BIS 1380)"}
                            </div>

                            <div className="space-y-1.5">
                              {selectedAsset.fast_daily_bias.drivers.map((drv) => (
                                <div
                                  key={drv.id}
                                  className="flex items-start justify-between gap-2 rounded-[4px] border border-border/70 bg-card/80 px-2.5 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium text-foreground">{drv.label}</div>
                                    <div className="text-[10px] text-[var(--ink-muted)]">
                                      {isId ? drv.note_id : drv.note_en}
                                    </div>
                                  </div>
                                  <div className="shrink-0 text-right">
                                    <div className="font-mono-num text-[11px] font-semibold text-foreground">
                                      {drv.value}
                                    </div>
                                    <Badge
                                      variant={
                                        drv.impact > 0 ? "profit" : drv.impact < 0 ? "loss" : "outline"
                                      }
                                      className="mt-0.5 text-[9px]"
                                    >
                                      {drv.impact > 0 ? "+1" : drv.impact < 0 ? "−1" : "0"} · w{drv.weight}
                                    </Badge>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <Separator />

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                          <TrendUp size={14} />
                          <span>
                            {isId ? "Faktor Penopang (Positif)" : "Tailwinds (Positive)"} ({positiveDrivers.length})
                          </span>
                        </div>
                        {positiveDrivers.length > 0 ? (
                          positiveDrivers.map((d) => (
                            <div
                              key={d.id}
                              className="space-y-1 rounded-[4px] border border-[var(--semantic-profit)]/25 bg-[var(--semantic-profit-soft)] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-foreground">{d.label}</span>
                                <Badge variant="profit">{d.domain}</Badge>
                              </div>
                              <div className="font-mono-num text-[11px] text-[var(--semantic-profit)]">
                                {d.reading}
                              </div>
                              <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                                {isId ? d.reason_id : d.reason_en}
                              </p>
                              <div className="flex items-center gap-1.5 pt-1">
                                {d.link_series && (
                                  <Button
                                    variant="outline"
                                    size="xs"
                                    onClick={() => openSeriesProvenance(d.link_series!)}
                                  >
                                    <GitBranch size={11} />
                                    L1→L4
                                  </Button>
                                )}
                                {d.link_workspace && (
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => setWorkspace(d.link_workspace!)}
                                  >
                                    {isId ? `Lihat ${d.link_workspace}` : `Open ${d.link_workspace}`}
                                    <ArrowRight size={11} />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-[4px] border border-border bg-secondary p-3 text-xs text-[var(--ink-muted)]">
                            {isId ? "Belum ada faktor penopang dominan." : "No dominant tailwind right now."}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                          <TrendDown size={14} />
                          <span>
                            {isId ? "Faktor Penghambat (Negatif)" : "Headwinds (Negative)"} ({negativeDrivers.length})
                          </span>
                        </div>
                        {negativeDrivers.length > 0 ? (
                          negativeDrivers.map((d) => (
                            <div
                              key={d.id}
                              className="space-y-1 rounded-[4px] border border-[var(--semantic-loss)]/25 bg-[var(--semantic-loss-soft)] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-foreground">{d.label}</span>
                                <Badge variant="loss">{d.domain}</Badge>
                              </div>
                              <div className="font-mono-num text-[11px] text-[var(--semantic-loss)]">
                                {d.reading}
                              </div>
                              <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                                {isId ? d.reason_id : d.reason_en}
                              </p>
                              <div className="flex items-center gap-1.5 pt-1">
                                {d.link_series && (
                                  <Button
                                    variant="outline"
                                    size="xs"
                                    onClick={() => openSeriesProvenance(d.link_series!)}
                                  >
                                    <GitBranch size={11} />
                                    L1→L4
                                  </Button>
                                )}
                                {d.link_workspace && (
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => setWorkspace(d.link_workspace!)}
                                  >
                                    {isId ? `Lihat ${d.link_workspace}` : `Open ${d.link_workspace}`}
                                    <ArrowRight size={11} />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-[4px] border border-border bg-secondary p-3 text-xs text-[var(--ink-muted)]">
                            {isId ? "Tidak ada faktor penghambat berat." : "No heavy headwind active."}
                          </div>
                        )}
                      </div>
                    </div>

                    {neutralDrivers.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-mono-num flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                          <Minus size={12} />
                          <span>
                            {isId ? "Faktor Netral / Stabil" : "Neutral Factors"} ({neutralDrivers.length})
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {neutralDrivers.map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary px-2.5 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-medium text-foreground">{d.label}</div>
                                <div className="font-mono-num truncate text-[10px] text-[var(--ink-muted)]">
                                  {d.reading}
                                </div>
                              </div>
                              {d.link_series ? (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => openSeriesProvenance(d.link_series!)}
                                >
                                  L1→L4
                                </Button>
                              ) : (
                                <Badge variant="outline">{d.domain}</Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              </BlurFade>
            )}
          </div>
        </div>
      )}

      <FunnelPanel
        title={isId ? "Cara Membaca Kompas Dampak Aset (Transparan · Tanpa Black-Box)" : "How Asset Impact Scoring Works"}
        stage="MAIN"
      >
        <div className="grid grid-cols-1 gap-3 text-xs text-[var(--ink-secondary)] md:grid-cols-3">
          <div className="rounded-[4px] border border-border bg-secondary p-3">
            <div className="font-mono-num mb-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              1 · Makro (Pilar A–F)
            </div>
            <p className="leading-relaxed">
              {isId
                ? "Setiap kelas aset dihubungkan hanya ke pendorong ekonomi nyatanya (mis. Gold ke Real Yield & Broad USD, EURUSD ke selisih bunga ECB−Fed, NQ1 ke Credit OAS & VIX)."
                : "Each asset links strictly to its structural macro transmission channels (e.g. Gold to Real Yields & USD, Indices to HY OAS & VIX)."}
            </p>
          </div>
          <div className="rounded-[4px] border border-border bg-secondary p-3">
            <div className="font-mono-num mb-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              2 · Institutional Flow
            </div>
            <p className="leading-relaxed">
              {isId
                ? "Memasukkan CFTC COT positioning, aliran OI Futures CME, arus bersih Spot ETF 5 hari, dan FINRA short ratio sebagai konfirmasi uang besar."
                : "Layers CFTC COT positioning, CME OI quadrants, 5-day spot ETF flows, and FINRA short volume."}
            </p>
          </div>
          <div className="rounded-[4px] border border-border bg-secondary p-3">
            <div className="font-mono-num mb-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              3 · Audit 1-Klik (L1→L4)
            </div>
            <p className="leading-relaxed">
              {isId
                ? "Tidak ada sinyal entry/SL otomatis. Klik tombol L1→L4 atau tombol workspace di faktor mana pun untuk mengecek data aslinya sendiri."
                : "No automated entry signals. Click L1→L4 or any workspace link to verify every raw data source directly."}
            </p>
          </div>
        </div>
      </FunnelPanel>
    </div>
  )
}
