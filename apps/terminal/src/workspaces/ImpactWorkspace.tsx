import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts"
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  TrendDown,
  TrendUp,
  Minus
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type AssetImpactItem } from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { BorderBeam } from "@/components/magicui/border-beam"
import { BlurFade } from "@/components/magicui/blur-fade"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"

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
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-sm font-semibold text-foreground">
                          {item.symbol}
                        </span>
                        <Badge variant="outline">{item.group}</Badge>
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
                        <div className="h-36 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={sparklineData} margin={{ left: 2, right: 10 }}>
                              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                              <YAxis
                                domain={["auto", "auto"]}
                                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                                width={54}
                              />
                              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                              <Area
                                type="monotone"
                                dataKey="close"
                                name={`${selectedAsset.symbol} EOD`}
                                stroke="var(--accent-phi)"
                                fill="var(--accent-phi-soft)"
                                strokeWidth={2}
                               isAnimationActive={false}/>
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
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
