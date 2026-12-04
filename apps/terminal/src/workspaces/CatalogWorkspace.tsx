import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  Database,
  GitBranch,
  MagnifyingGlass
} from "@phosphor-icons/react"
import { RESET_TO_DEFAULT } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type WatchCatalogSeriesItem } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { buildWikiUrl, type PageId } from "@/lib/navigation"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { cn } from "@/lib/utils"
import { RichMetricChart, type OverlaySeriesOption } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import {
  getCuratedSeriesGuide,
  getSeriesBeginnerGuide
} from "@/components/funnel/seriesEducation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"

type CategoryFilter = "ALL" | "MACRO" | "LIQUIDITY" | "RISK" | "PRICE" | "BREADTH" | "OTHER"

const CATEGORY_TABS: readonly { readonly id: CategoryFilter; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "ALL", labelId: "Semua", labelEn: "All" },
  { id: "MACRO", labelId: "Makro", labelEn: "Macro" },
  { id: "LIQUIDITY", labelId: "Likuiditas", labelEn: "Liquidity" },
  { id: "RISK", labelId: "Kredit & Risiko", labelEn: "Credit & Risk" },
  { id: "PRICE", labelId: "Harga 14 Aset", labelEn: "14 Asset Prices" },
  { id: "BREADTH", labelId: "Breadth", labelEn: "Breadth" },
  { id: "OTHER", labelId: "Lainnya", labelEn: "Other" }
]

const BENCHMARK_OVERLAY_IDS = [
  "FRED:DFII10",
  "FRED:DTWEXBGS",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "PRICE:XAUUSD",
  "PRICE:ES1",
  "PRICE:BTCUSD"
] as const

const DOMAIN_TO_PAGE: Readonly<Record<string, PageId>> = {
  cot: "flow_cot",
  futures_flow: "flow_cme",
  etf_flows: "flow_etf",
  finra: "flow_equity",
  insider: "flow_equity",
  crypto_deriv: "flow_crypto",
  calendar: "events_calendar",
  news: "events_news",
  soma: "liq_global",
  fiscal: "liq_fiscal"
}

const SERIES_WHY_IT_MATTERS: Readonly<Record<string, { readonly id: string; readonly en: string }>> = {
  "FRED:DFII10": {
    id: "Biaya modal riil 10Y; naik menekan emas & growth, turun menopang reli.",
    en: "10Y real cost of capital; rising TIPS pressures gold & growth, falling TIPS supports rallies."
  },
  "FRED:DTWEXBGS": {
    id: "Kekuatan dolar AS luas; dolar menguat memperketat likuiditas global & komoditas.",
    en: "Broad US dollar strength; a firmer dollar tightens global liquidity & commodities."
  },
  "FRED:WALCL": {
    id: "Total aset neraca The Fed; ekspansi menambah cadangan bank, QT menyusutkan.",
    en: "Fed total balance sheet; expansion injects reserves while QT drains liquidity."
  },
  "FRED:BAMLH0A0HYM2": {
    id: "Premi risiko kredit obligasi sampah; melebar cepat menandai stres risk-off.",
    en: "High-yield corporate credit spread; rapid widening flags systemic risk-off stress."
  },
  "FRED:VIXCLS": {
    id: "Volatilitas tersirat S&P 500 30 hari; lonjakan menandai lindung nilai panik.",
    en: "30-day S&P 500 implied volatility; spikes signal defensive hedging and risk reduction."
  },
  "FRED:DGS2": {
    id: "Jangkar ekspektasi suku bunga FOMC jangka pendek; sensitif ke kejutan inflasi.",
    en: "Anchor for near-term FOMC policy expectations; reacts first to inflation surprises."
  },
  "FRED:DGS10": {
    id: "Patokan suku bunga bebas risiko global untuk valuasi saham, kredit & properti.",
    en: "Global risk-free benchmark yield driving equity, credit, and duration valuations."
  },
  "FRED:T10Y3M": {
    id: "Kemiringan kurva perbankan; inversi berkepanjangan menandai kebijakan ketat.",
    en: "Banking yield curve slope; sustained inversion signals restrictive policy drag."
  },
  "FRED:T10YIE": {
    id: "Ekspektasi inflasi pasar 10 tahun dari selisih obligasi nominal dan TIPS.",
    en: "Market-implied 10Y inflation expectation derived from nominal minus TIPS yields."
  },
  "FRED:PCEPILFE": {
    id: "Tolok ukur inflasi inti resmi The Fed untuk menentukan arah suku bunga.",
    en: "The Fed's official core inflation gauge guiding policy rate decisions."
  },
  "FRED:CPIAUCSL": {
    id: "Inflasi konsumen utama AS; pemicu volatilitas harian terbesar pada DXY & yield.",
    en: "Headline US consumer inflation; primary catalyst for intraday yield & DXY swings."
  },
  "FRED:ICSA": {
    id: "Klaim pengangguran mingguan; sensor dini tercepat pelemahan pasar tenaga kerja.",
    en: "Weekly initial jobless claims; fastest early-warning sensor for labor cooling."
  },
  "FRED:SAHMREALTIME": {
    id: "Indikator resesi real-time; ≥ 0,50 pp secara historis menandai awal resesi AS.",
    en: "Real-time recession trigger; readings ≥ 0.50 pp historically signal US recessions."
  },
  "FRED:CFNAIMA3": {
    id: "Komposit 85 indikator aktivitas ekonomi AS; di bawah −0,7 menandai kontraksi.",
    en: "85-indicator US activity composite; readings below −0.7 signal contraction."
  },
  "FRED:SOFR": {
    id: "Biaya pinjaman repo overnight berjaminan Treasury; naik di atas IORB menandai ketat.",
    en: "Overnight Treasury repo funding rate; trading above IORB signals reserve tightness."
  },
  "NYFED:ACMTP10": {
    id: "Kompensasi risiko durasi 10Y; lonjakan mencerminkan kekhawatiran pasokan fiskal.",
    en: "10Y duration risk premium; spikes reflect fiscal supply or inflation uncertainty."
  },
  "YAHOO:MOVE": {
    id: "Indeks volatilitas obligasi Treasury; lonjakan sering mendahului guncangan ekuitas.",
    en: "Treasury bond implied volatility; surges often precede equity and credit stress."
  },
  "GEO:GPRD": {
    id: "Indeks risiko geopolitik harian; lonjakan memicu bid safe-haven emas & dolar.",
    en: "Daily geopolitical risk index; spikes trigger safe-haven bids in gold and USD."
  }
}

function getSeriesSummary(item: WatchCatalogSeriesItem, isId: boolean): string {
  const curated = getCuratedSeriesGuide(item.seriesId)
  if (curated) return isId ? curated.explainsId : curated.explainsEn
  const exact = SERIES_WHY_IT_MATTERS[item.seriesId]
  if (exact) return isId ? exact.id : exact.en
  if (item.seriesId.startsWith("PRICE:")) {
    return isId
      ? "Harga penutupan EOD untuk pelacakan tren, beta makro, dan rotasi lintas aset."
      : "Daily EOD price series for trend tracking, macro beta, and cross-asset rotation."
  }
  if (item.seriesId.startsWith("BREADTH:")) {
    return isId
      ? "Mengukur luas partisipasi kenaikan saham di luar indeks utama berbobot kapitalisasi."
      : "Measures market participation breadth beyond cap-weighted mega-cap leaders."
  }
  const blk = item.block.toUpperCase()
  if (blk.includes("A")) {
    return isId
      ? "Sinyal arah kebijakan bank sentral, suku bunga pendek, dan repricing FOMC."
      : "Tracks central-bank policy stance, front-end rates, and FOMC repricing."
  }
  if (blk.includes("B")) {
    return isId
      ? "Mengukur suku bunga riil dan term premium sebagai jangkar valuasi aset."
      : "Measures real yields and term premia anchoring long-duration asset valuations."
  }
  if (blk.includes("C")) {
    return isId
      ? "Memantau tekanan harga, ekspektasi inflasi, dan rantai pasok komoditas."
      : "Monitors price persistence, inflation expectations, and commodity supply pressure."
  }
  if (blk.includes("D")) {
    return isId
      ? "Sensor momentum pertumbuhan ekonomi riil, konsumsi, dan pasar tenaga kerja."
      : "Gauges real economic growth momentum, output, and labor market resilience."
  }
  if (blk.includes("E")) {
    return isId
      ? "Melacak ketersediaan likuiditas dolar, neraca bank sentral, dan pasar repo."
      : "Tracks dollar liquidity, central-bank balance sheets, and money-market plumbing."
  }
  if (blk.includes("F")) {
    return isId
      ? "Indikator stres kredit, volatilitas tersirat, dan selera risiko pasar."
      : "Captures credit stress, implied volatility, and cross-asset risk appetite."
  }
  return isId
    ? `Seri ${item.freq} dari ${item.primarySource} untuk pemantauan makro dan konfirmasi lintas aset.`
    : `${item.freq} series from ${item.primarySource} for macro monitoring and cross-asset confirmation.`
}

export function CatalogWorkspace() {
  const {
    locale,
    activeCatalogSeries,
    setActiveCatalogSeries,
    openSeriesProvenance,
    setPage
  } = useTerminal()
  const isId = locale === "id"
  const [category, setCategory] = useState<CategoryFilter>("ALL")
  const [freqFilter, setFreqFilter] = useState<string>("ALL")
  const [search, setSearch] = useState("")

  const catalogQuery = useQuery({
    queryKey: ["watch", "catalog"],
    queryFn: watchApi.catalog
  })

  const catalog = catalogQuery.data ?? null

  const allItems = useMemo(() => {
    if (!catalog) return []
    return catalog.groups.flatMap((g) =>
      g.items.map((item) => ({
        ...item,
        category: g.category,
        groupLabelId: g.labelId,
        groupLabelEn: g.labelEn
      }))
    )
  }, [catalog])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allItems.filter((item) => {
      if (category !== "ALL" && item.category !== category) return false
      if (freqFilter !== "ALL" && item.freq.toUpperCase() !== freqFilter) return false
      if (q) {
        return (
          item.seriesId.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.primarySource.toLowerCase().includes(q) ||
          item.block.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [allItems, category, freqFilter, search])

  const selectedSeriesId = useMemo(() => {
    if (activeCatalogSeries && allItems.some((i) => i.seriesId === activeCatalogSeries)) {
      return activeCatalogSeries
    }
    return filteredItems[0]?.seriesId ?? allItems[0]?.seriesId ?? "FRED:DFII10"
  }, [activeCatalogSeries, allItems, filteredItems])

  const selectedItem: WatchCatalogSeriesItem | null = useMemo(
    () => allItems.find((i) => i.seriesId === selectedSeriesId) ?? null,
    [allItems, selectedSeriesId]
  )

  const isBenchmarkSelected = (BENCHMARK_OVERLAY_IDS as readonly string[]).includes(selectedSeriesId)

  const selectedSeriesQuery = useQuery({
    queryKey: ["watch", "series-batch", "catalog-series", selectedSeriesId],
    queryFn: () => watchApi.seriesBatch([selectedSeriesId], "MAX"),
    enabled: Boolean(selectedSeriesId) && !isBenchmarkSelected
  })

  const benchmarksQuery = useQuery({
    queryKey: ["watch", "series-batch", "catalog-benchmarks"],
    queryFn: () => watchApi.seriesBatch(BENCHMARK_OVERLAY_IDS, "MAX"),
    staleTime: 10 * 60_000
  })

  const selectedPoints =
    (isBenchmarkSelected
      ? benchmarksQuery.data?.series[selectedSeriesId]?.points
      : selectedSeriesQuery.data?.series[selectedSeriesId]?.points) ?? []

  const selectedGuide = useMemo(
    () =>
      getSeriesBeginnerGuide(selectedSeriesId, {
        name: selectedItem?.name,
        block: selectedItem?.block,
        unit: selectedItem?.unit,
        freq: selectedItem?.freq
      }),
    [selectedSeriesId, selectedItem]
  )

  const overlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const map = benchmarksQuery.data?.series
    if (!map) return []
    const out: OverlaySeriesOption[] = []
    for (const id of BENCHMARK_OVERLAY_IDS) {
      if (id === selectedSeriesId) continue
      const entry = map[id]
      if (!entry || entry.points.length < 2) continue
      out.push({
        id,
        label: entry.meta?.name ? `${id} · ${entry.meta.name.slice(0, 26)}` : id,
        unit: entry.meta?.unit ?? "",
        points: entry.points
      })
    }
    return out
  }, [benchmarksQuery.data?.series, selectedSeriesId])

  const verdictInput = useMemo(
    () =>
      buildSeriesVerdictInput({
        metricId: selectedSeriesId,
        label: selectedItem?.name ?? selectedSeriesId,
        unit: selectedItem?.unit ?? "",
        freq: selectedItem?.freq ?? "D",
        block: selectedItem?.block ?? "",
        points: selectedPoints,
        lang: locale,
        params: RESET_TO_DEFAULT
      }),
    [selectedSeriesId, selectedItem, selectedPoints, locale]
  )

  const tableRows = useMemo(
    () =>
      [...selectedPoints]
        .reverse()
        .slice(0, 120)
        .map(([ts, value]) => ({
          date: ts,
          series_id: selectedSeriesId,
          value,
          unit: selectedItem?.unit ?? ""
        })),
    [selectedPoints, selectedSeriesId, selectedItem?.unit]
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Total Seri Katalog" : "Total Catalog Series"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-foreground">
            {catalog?.totalSeries ?? "—"}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            {catalog ? `${catalog.totalWithData} ${isId ? "aktif berisi data" : "with observations"}` : "—"}
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Aset EOD Tersinkron" : "Synced EOD Assets"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--accent-phi)]">
            {catalog?.totalAssets ?? 14}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            PRICE:* · FMP / EODHD / Yahoo
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Domain Flow & Intel" : "Flow & Intel Domains"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-foreground">
            {catalog?.totalDomains ?? "—"}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            COT · CME · ETF · FINRA · OKX · News
          </div>
        </Card>
        <Card className="p-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Hasil Filter Saat Ini" : "Matching Series"}
          </div>
          <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--semantic-profit)]">
            {filteredItems.length}
          </div>
          <div className="text-[10px] text-[var(--ink-secondary)]">
            {isId ? "Klik seri untuk grafik & verdict" : "Click any series for chart & verdict"}
          </div>
        </Card>
      </div>

      <Card className="space-y-2.5 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <MagnifyingGlass
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isId
                  ? "Cari seri (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED, BREADTH...)"
                  : "Search series (DFII10, WALCL, CPI, PRICE:XAUUSD, NYFED, BREADTH...)"
              }
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {["ALL", "D", "W", "M", "Q"].map((fr) => (
              <button
                key={fr}
                type="button"
                onClick={() => setFreqFilter(fr)}
                className={cn(
                  "font-mono-num h-8 cursor-pointer rounded-[4px] border px-2 text-[11px]",
                  freqFilter === fr
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {fr === "ALL" ? (isId ? "Semua Frek" : "All Freq") : fr}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px]",
                category === tab.id
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {isId ? tab.labelId : tab.labelEn}
            </button>
          ))}
        </div>
      </Card>

      {catalogQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-[540px] lg:col-span-4" />
          <Skeleton className="h-[540px] lg:col-span-8" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Database size={14} className="text-[var(--accent-phi)]" />
                <span>{isId ? "Daftar Seri Data" : "Series Directory"}</span>
              </div>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {filteredItems.length}
              </span>
            </div>

            <ScrollArea className="h-[560px]">
              <div className="divide-y divide-border/70">
                {filteredItems.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Tidak ada seri cocok dengan filter." : "No series match your filter."}
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const active = item.seriesId === selectedSeriesId
                    return (
                      <button
                        key={item.seriesId}
                        type="button"
                        onClick={() => setActiveCatalogSeries(item.seriesId)}
                        className={cn(
                          "block w-full cursor-pointer px-3.5 py-2.5 text-left transition-colors",
                          active
                            ? "bg-[var(--accent-phi-soft)]/55"
                            : "hover:bg-secondary/50"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "font-mono-num truncate text-[11px] font-semibold",
                              active ? "text-[var(--accent-phi)]" : "text-foreground"
                            )}
                          >
                            {item.seriesId}
                          </span>
                          <span className="font-mono-num shrink-0 text-[11px] font-semibold text-foreground">
                            {item.latestValue !== null ? formatNumber(item.latestValue, 2) : "—"}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-medium text-foreground">
                          {item.name}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[10px] text-[var(--ink-secondary)]">
                          {getSeriesSummary(item, isId)}
                        </div>
                        <div className="font-mono-num mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                          <span>
                            {item.block} · {item.freq} · {item.primarySource}
                          </span>
                          <span>{item.latestTs ?? "—"}</span>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </Card>

          <div className="space-y-3 lg:col-span-8">
            <RichMetricChart
              key={selectedSeriesId}
              title={selectedItem?.name ?? selectedSeriesId}
              subtitle={
                selectedItem
                  ? `${selectedItem.block} · ${selectedItem.primarySource} · ${selectedItem.freq} · ${selectedItem.obsCount.toLocaleString("en-US")} obs`
                  : undefined
              }
              seriesId={selectedSeriesId}
              unit={selectedItem?.unit ?? ""}
              points={selectedPoints}
              defaultRange="1Y"
              overlayOptions={overlayOptions}
              wikiHref={buildWikiUrl("/governance/data-catalog/", locale)}
              height={320}
            />

            <Card className="grid grid-cols-1 gap-3 border-[var(--accent-phi)]/25 bg-[var(--accent-phi-soft)]/20 p-3.5 text-xs md:grid-cols-2">
              <div className="space-y-1">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  {isId ? "Apa yang Diukur Seri Ini" : "What This Series Measures"}
                </div>
                <p className="leading-relaxed text-foreground">
                  {isId ? selectedGuide.explainsId : selectedGuide.explainsEn}
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                  {isId ? "Cara Membaca untuk Trading" : "How to Read for Trading"}
                </div>
                <p className="leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? selectedGuide.readId : selectedGuide.readEn}
                </p>
              </div>
            </Card>

            <LiveVerdictBanner
              input={verdictInput}
              label={
                isId
                  ? `Kesimpulan Live · ${selectedSeriesId}`
                  : `Live Verdict · ${selectedSeriesId}`
              }
            />

            <CollapsibleDeepDive
              title={
                isId
                  ? `Tabel Observasi Mentah · ${selectedSeriesId}`
                  : `Raw Observations Table · ${selectedSeriesId}`
              }
              badge={`${selectedPoints.length} obs`}
              csvFilename={selectedSeriesId}
              csvRows={tableRows}
              wikiHref={buildWikiUrl("/governance/data-catalog/", locale)}
              isId={isId}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                    {selectedItem?.firstTs ? `Range: ${selectedItem.firstTs} → ${selectedItem.latestTs ?? "—"}` : ""}
                  </div>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => openSeriesProvenance(selectedSeriesId)}
                    className="gap-1"
                  >
                    <GitBranch size={12} />
                    <span>{isId ? "Audit Sumber & Vintage" : "Inspect Source & Vintage"}</span>
                  </Button>
                </div>

                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[var(--ink-muted)]">
                        <th className="py-1.5 pr-3">{isId ? "Tanggal" : "Date"}</th>
                        <th className="py-1.5 pr-3">{isId ? "Nilai" : "Value"}</th>
                        <th className="py-1.5">{isId ? "Unit" : "Unit"}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {tableRows.slice(0, 60).map((r) => (
                        <tr key={r.date} className="border-b border-border/60">
                          <td className="py-1.5 pr-3">{r.date}</td>
                          <td className="py-1.5 pr-3 font-semibold">{formatNumber(r.value, 4)}</td>
                          <td className="py-1.5 text-[var(--ink-muted)]">{r.unit || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </CollapsibleDeepDive>
          </div>
        </div>
      )}

      {catalog && catalog.domains.length > 0 && (
        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground uppercase">
              {isId ? "Domain Data Institusi & Intelijen Terkoleksi" : "Collected Institutional Flow & Intel Domains"}
            </h3>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {catalog.domains.length} domains
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {catalog.domains.map((dom) => {
              const target = DOMAIN_TO_PAGE[dom.domain]
              return (
                <button
                  key={dom.domain}
                  type="button"
                  onClick={() => target && setPage(target)}
                  className="flex cursor-pointer flex-col justify-between rounded-[5px] border border-border bg-secondary/35 p-3 text-left transition-colors hover:border-[var(--accent-phi)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {isId ? dom.labelId : dom.labelEn}
                    </span>
                    <Badge variant="outline">{dom.category}</Badge>
                  </div>
                  <div className="font-mono-num mt-2 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                    <span>
                      {dom.rowCount.toLocaleString("en-US")} rows · {dom.entityCount} ent
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[var(--accent-phi)]">
                      {dom.latestTs ?? "—"}
                      {target && <ArrowRight size={10} />}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </Card>
      )}
    </div>
  )
}
