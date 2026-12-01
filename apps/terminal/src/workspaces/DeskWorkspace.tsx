import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ChartBar,
  ChartLineUp,
  ClockCountdown,
  Globe,
  ListBullets,
  MagnifyingGlass,
  SlidersHorizontal
} from "@phosphor-icons/react"
import type { WatchCandleInterval, WatchLiveQuote } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useLiveQuotes } from "@/lib/liveQuotesStore"
import { useCryptoWsQuote } from "@/hooks/useCryptoWsQuote"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { QuantChart, type ChartPriceOverlay } from "@/components/charts/QuantChart"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { BlurFade } from "@/components/magicui/blur-fade"
import { PlaybookPanel } from "./desk/PlaybookPanel"
import { AmtProfileView } from "./desk/AmtProfileView"
import { StructureTimingView } from "./desk/StructureTimingView"
import { AssetContextView } from "./desk/AssetContextView"
import { asNumber, unwrapLevelsRoot, type JsonMap } from "./desk/deskHelpers"

const TIMEFRAMES: readonly WatchCandleInterval[] = ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"]

type DeskSubTab = "execution" | "amt" | "structure" | "context"
type OverlayPreset = "clean" | "session" | "value" | "playbook" | "custom"

interface DeskWorkspaceProps {
  readonly availableSymbols: readonly { readonly symbol: string; readonly isRealtimePlaybook: boolean }[]
  readonly sentimentRadars?: JsonMap | null
}

function priceDecimals(value: number): number {
  const abs = Math.abs(value)
  if (abs < 20) return 5
  if (abs < 500) return 3
  return 2
}

export function DeskWorkspace({ availableSymbols, sentimentRadars = null }: DeskWorkspaceProps) {
  const { activeSymbol, setActiveSymbol, theme, locale, timezone, cfdOffsets, setCfdOffset } = useTerminal()
  const [interval, setInterval] = useState<WatchCandleInterval>("5m")
  const [subTab, setSubTab] = useState<DeskSubTab>("execution")
  const [overlayPreset, setOverlayPreset] = useState<OverlayPreset>("playbook")
  const [showSessionLevels, setShowSessionLevels] = useState(false)
  const [showValueArea, setShowValueArea] = useState(false)
  const [showPlaybookLines, setShowPlaybookLines] = useState(true)
  const [watchSearch, setWatchSearch] = useState("")
  const [mobileWatchOpen, setMobileWatchOpen] = useState(false)

  const currentOffset = Number(cfdOffsets[activeSymbol] ?? 0)
  const [offsetDraft, setOffsetDraft] = useState<string>(String(currentOffset))
  const liveQuotes = useLiveQuotes()
  const cryptoWsQuote = useCryptoWsQuote(activeSymbol, interval)

  const applyPreset = (preset: OverlayPreset) => {
    setOverlayPreset(preset)
    if (preset === "clean") {
      setShowSessionLevels(false)
      setShowValueArea(false)
      setShowPlaybookLines(false)
    } else if (preset === "session") {
      setShowSessionLevels(true)
      setShowValueArea(false)
      setShowPlaybookLines(false)
    } else if (preset === "value") {
      setShowSessionLevels(false)
      setShowValueArea(true)
      setShowPlaybookLines(false)
    } else if (preset === "playbook") {
      setShowSessionLevels(false)
      setShowValueArea(false)
      setShowPlaybookLines(true)
    }
  }

  const activeLiveTick = useMemo<WatchLiveQuote | null>(() => {
    const raw = cryptoWsQuote ?? liveQuotes[activeSymbol.toUpperCase()] ?? null
    if (!raw) return null
    if (currentOffset === 0) return raw
    return {
      ...raw,
      price: raw.price + currentOffset,
      open: typeof raw.open === "number" ? raw.open + currentOffset : raw.open,
      high: typeof raw.high === "number" ? raw.high + currentOffset : raw.high,
      low: typeof raw.low === "number" ? raw.low + currentOffset : raw.low
    }
  }, [cryptoWsQuote, liveQuotes, activeSymbol, currentOffset])

  const candlesQuery = useQuery({
    queryKey: ["watch", "candles", activeSymbol, interval, currentOffset],
    queryFn: () => watchApi.candles(activeSymbol, interval, 500, currentOffset)
  })

  const assetQuery = useQuery({
    queryKey: ["watch", "asset", activeSymbol],
    queryFn: () => watchApi.assetDesk(activeSymbol)
  })

  const isId = locale === "id"
  const levelsData = (assetQuery.data?.levels ?? null) as JsonMap | null
  const playbookData = (assetQuery.data?.playbook ?? null) as JsonMap | null

  const overlays = useMemo<ChartPriceOverlay[]>(() => {
    const list: ChartPriceOverlay[] = []
    const shift = (n: number | null) => (n !== null ? n + currentOffset : null)
    const { flat: lv } = unwrapLevelsRoot(levelsData)

    if (showSessionLevels) {
      for (const [k, label, color] of [
        ["PDH", "PDH", "#d4b26a"],
        ["PDL", "PDL", "#d4b26a"],
        ["ONH", "ONH", "#9898a2"],
        ["ONL", "ONL", "#9898a2"],
        ["IBH", "IBH", "#60a5fa"],
        ["IBL", "IBL", "#60a5fa"]
      ] as const) {
        const val = shift(asNumber(lv[k] ?? lv[k.toLowerCase()]))
        if (val !== null) list.push({ label, price: val, color, dashed: k.startsWith("ON") })
      }
    }

    if (showValueArea) {
      for (const [k, label, color] of [
        ["VAH", "VAH", "#a78bfa"],
        ["POC", "POC", "#fbbf24"],
        ["VAL", "VAL", "#a78bfa"],
        ["VWAP", "VWAP", "#38bdf8"]
      ] as const) {
        const val = shift(asNumber(lv[k] ?? lv[k.toLowerCase()]))
        if (val !== null) list.push({ label, price: val, color, dashed: k !== "POC" })
      }
    }

    if (showPlaybookLines && assetQuery.data?.signals) {
      const top = assetQuery.data.signals.find(
        (s) => s.status === "ACTIVE" || s.status === "PENDING_TRIGGER"
      )
      if (top) {
        const entry = shift(top.entryPrice)
        const sl = shift(top.stopLoss)
        const tp = shift(top.tp1)
        if (entry !== null) list.push({ label: `ENTRY (${top.direction})`, price: entry, color: "#f4f3ef" })
        if (sl !== null) list.push({ label: "SL", price: sl, color: "#f87171", dashed: true })
        if (tp !== null) list.push({ label: "TP1", price: tp, color: "#34d399", dashed: true })
      }
    }

    return list
  }, [levelsData, currentOffset, showSessionLevels, showValueArea, showPlaybookLines, assetQuery.data?.signals])

  const q = watchSearch.trim().toLowerCase()
  const realtimeList = availableSymbols.filter(
    (s) => s.isRealtimePlaybook && (!q || s.symbol.toLowerCase().includes(q))
  )
  const delayedList = availableSymbols.filter(
    (s) => !s.isRealtimePlaybook && (!q || s.symbol.toLowerCase().includes(q))
  )

  const lastCandle = candlesQuery.data?.candles[candlesQuery.data.candles.length - 1]
  const displayPrice = activeLiveTick?.price ?? lastCandle?.close ?? null
  const isRealtimeActive = availableSymbols.some(
    (s) => s.symbol === activeSymbol && s.isRealtimePlaybook
  )
  const activeSignalsCount = (assetQuery.data?.signals ?? []).filter(
    (s) => s.status === "ACTIVE" || s.status === "PENDING_TRIGGER"
  ).length

  const selectSymbol = (sym: string) => {
    setActiveSymbol(sym)
    setOffsetDraft(String(cfdOffsets[sym] ?? 0))
    setMobileWatchOpen(false)
  }

  const watchlistBody = (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <MagnifyingGlass
          size={13}
          className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
        />
        <Input
          value={watchSearch}
          onChange={(e) => setWatchSearch(e.target.value)}
          placeholder={isId ? "Filter simbol..." : "Filter symbol..."}
          className="h-7 pl-7 text-xs"
        />
      </div>

      <div>
        <div className="font-mono-num mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
          <span>◆ Realtime Playbook</span>
          <span>{realtimeList.length}</span>
        </div>
        <div className="space-y-1">
          {realtimeList.map((item) => {
            const active = item.symbol === activeSymbol
            const lq = liveQuotes[item.symbol.toUpperCase()]
            const symOffset = Number(cfdOffsets[item.symbol] ?? 0)
            return (
              <button
                key={item.symbol}
                type="button"
                onClick={() => selectSymbol(item.symbol)}
                className={cn(
                  "font-mono-num flex w-full cursor-pointer items-center justify-between rounded-[4px] border px-2.5 py-1.5 text-xs transition-colors",
                  active
                    ? "border-[var(--border-strong)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary text-foreground hover:border-[var(--border-strong)]"
                )}
              >
                <span>{item.symbol}</span>
                <span className="text-[11px] text-[var(--semantic-profit)]">
                  {lq ? formatPrice(lq.price + symOffset) : "RT"}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {delayedList.length > 0 && (
        <div>
          <div className="font-mono-num mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            <span>◇ {isId ? "Konteks (10m)" : "Context (10m)"}</span>
            <span>{delayedList.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {delayedList.map((item) => {
              const active = item.symbol === activeSymbol
              return (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => selectSymbol(item.symbol)}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[4px] border px-2 py-1 text-left text-[11px] transition-colors",
                    active
                      ? "border-[var(--border-strong)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-transparent text-[var(--ink-secondary)] hover:bg-secondary hover:text-foreground"
                  )}
                >
                  {item.symbol}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <aside className="hidden xl:col-span-2 xl:block">
        <Card className="sticky top-16 p-3">
          <ScrollArea className="max-h-[calc(100vh-7rem)]">{watchlistBody}</ScrollArea>
        </Card>
      </aside>

      <div className="space-y-4 xl:col-span-10">
        <Card className="px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Sheet open={mobileWatchOpen} onOpenChange={setMobileWatchOpen}>
                <SheetTrigger asChild>
                  <Button variant="secondary" size="sm" className="xl:hidden">
                    <ListBullets size={14} />
                    <span>{isId ? "Aset" : "Assets"}</span>
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0">
                  <SheetHeader>
                    <SheetTitle>{isId ? "Daftar Instrumen" : "Watchlist"}</SheetTitle>
                  </SheetHeader>
                  <div className="p-4">{watchlistBody}</div>
                </SheetContent>
              </Sheet>

              <div className="flex items-baseline gap-2.5">
                <h1 className="font-mono-num text-lg font-semibold tracking-tight">{activeSymbol}</h1>
                {displayPrice !== null ? (
                  <NumberTicker
                    value={displayPrice}
                    decimalPlaces={priceDecimals(displayPrice)}
                    className="text-lg font-semibold text-foreground"
                  />
                ) : (
                  <Skeleton className="h-5 w-24" />
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {activeLiveTick ? (
                  <Badge variant="profit">
                    {activeLiveTick.source === "BINANCE_WS" ? "LIVE WS" : "LIVE 10s"}
                  </Badge>
                ) : (
                  <Badge variant={isRealtimeActive ? "phi" : "secondary"}>
                    {isRealtimeActive ? "REALTIME" : "10M CONTEXT"}
                  </Badge>
                )}
                {currentOffset !== 0 && (
                  <Badge variant="warn">Offset {currentOffset > 0 ? `+${currentOffset}` : currentOffset}</Badge>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={interval} onValueChange={(v) => setInterval(v as WatchCandleInterval)}>
                <TabsList className="h-7">
                  {TIMEFRAMES.map((iv) => (
                    <TabsTrigger key={iv} value={iv} className="font-mono-num h-5 px-2 text-[11px] uppercase">
                      {iv}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="secondary" size="sm" className="gap-1.5">
                    <SlidersHorizontal size={13} />
                    <span>{isId ? "Overlay & CFD" : "Layers & CFD"}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-76 space-y-3">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold">
                      {isId ? "Lapisan Garis Chart (Anti Penuh Sesak)" : "Chart Overlay Layers"}
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span>PDH / PDL / ONH / ONL / IB</span>
                      <Switch
                        checked={showSessionLevels}
                        onCheckedChange={(v) => {
                          setShowSessionLevels(v)
                          setOverlayPreset("custom")
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span>VAH / POC / VAL / VWAP</span>
                      <Switch
                        checked={showValueArea}
                        onCheckedChange={(v) => {
                          setShowValueArea(v)
                          setOverlayPreset("custom")
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span>Playbook Entry / SL / TP1</span>
                      <Switch
                        checked={showPlaybookLines}
                        onCheckedChange={(v) => {
                          setShowPlaybookLines(v)
                          setOverlayPreset("custom")
                        }}
                      />
                    </div>
                  </div>

                  <Separator />

                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const parsed = Number(offsetDraft)
                      setCfdOffset(activeSymbol, Number.isFinite(parsed) ? parsed : 0)
                    }}
                  >
                    <label className="block text-xs font-semibold">
                      {isId ? "Kalibrasi CFD Offset Broker" : "Broker CFD Offset Calibration"}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={offsetDraft}
                        onChange={(e) => setOffsetDraft(e.target.value)}
                        className="font-mono-num h-7"
                      />
                      <Button type="submit" variant="phi" size="sm">
                        {isId ? "Terapkan" : "Apply"}
                      </Button>
                    </div>
                  </form>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </Card>

        <Tabs value={subTab} onValueChange={(v) => setSubTab(v as DeskSubTab)}>
          <div className="overflow-x-auto">
            <TabsList variant="line" className="w-full justify-start">
              <TabsTrigger value="execution" className="gap-1.5">
                <ChartLineUp size={14} />
                <span>{isId ? "1 · Chart & Eksekusi" : "1 · Chart & Execution"}</span>
                {activeSignalsCount > 0 && <Badge variant="profit">{activeSignalsCount}</Badge>}
              </TabsTrigger>
              <TabsTrigger value="amt" className="gap-1.5">
                <ChartBar size={14} />
                <span>{isId ? "2 · AMT Profile & Level" : "2 · AMT Profile & Levels"}</span>
              </TabsTrigger>
              <TabsTrigger value="structure" className="gap-1.5">
                <ClockCountdown size={14} />
                <span>{isId ? "3 · Struktur MTF & Quarterly" : "3 · MTF Structure & Quarterly"}</span>
              </TabsTrigger>
              <TabsTrigger value="context" className="gap-1.5">
                <Globe size={14} />
                <span>{isId ? "4 · Konteks Intermarket & Katalis" : "4 · Intermarket & Catalysts"}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="execution">
            <BlurFade key="desk-execution">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <FunnelPanel
                    title={`${activeSymbol} · ${interval.toUpperCase()}`}
                    stage="LOCAL"
                    glossaryKey="amt_levels"
                    asOfUtc={activeLiveTick?.tsUtc ?? lastCandle?.barTsUtc ?? assetQuery.data?.levelsAsOfUtc}
                    beginnerSummary={
                      isId
                        ? "Pilih 1 fokus lapisan garis di kanan atas agar chart tetap bersih. Untuk analisis mendalam Value Area, Naked POC, MTF Structure, dan Quarterly Theory, buka tab 2–4 di atas."
                        : "Pick a single overlay lens on the right to keep price action clean. Switch to tabs 2–4 for deep AMT, MTF Structure, and Intermarket panels."
                    }
                    headerRight={
                      <Tabs
                        value={overlayPreset === "custom" ? "playbook" : overlayPreset}
                        onValueChange={(v) => applyPreset(v as OverlayPreset)}
                      >
                        <TabsList className="h-6">
                          <TabsTrigger value="clean" className="h-5 px-2 text-[10px]">
                            {isId ? "Bersih" : "Clean"}
                          </TabsTrigger>
                          <TabsTrigger value="session" className="h-5 px-2 text-[10px]">
                            {isId ? "Sesi" : "Session"}
                          </TabsTrigger>
                          <TabsTrigger value="value" className="h-5 px-2 text-[10px]">
                            VA/POC
                          </TabsTrigger>
                          <TabsTrigger value="playbook" className="h-5 px-2 text-[10px]">
                            Playbook
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    }
                    rawContent={
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-border text-[var(--ink-muted)]">
                              <th className="py-1.5 pr-2">Bar UTC</th>
                              <th className="py-1.5 pr-2">Open</th>
                              <th className="py-1.5 pr-2">High</th>
                              <th className="py-1.5 pr-2">Low</th>
                              <th className="py-1.5 pr-2">Close</th>
                              <th className="py-1.5 pr-2">Vol</th>
                              <th className="py-1.5">Src</th>
                            </tr>
                          </thead>
                          <tbody className="font-mono-num">
                            {[...(candlesQuery.data?.candles ?? [])].reverse().slice(0, 60).map((c) => (
                              <tr key={c.barTsUtc} className="border-b border-border/60">
                                <td className="py-1 pr-2">{c.barTsUtc.slice(0, 16).replace("T", " ")}</td>
                                <td className="py-1 pr-2">{formatPrice(c.open, c.close)}</td>
                                <td className="py-1 pr-2">{formatPrice(c.high, c.close)}</td>
                                <td className="py-1 pr-2">{formatPrice(c.low, c.close)}</td>
                                <td className="py-1 pr-2 font-semibold">{formatPrice(c.close)}</td>
                                <td className="py-1 pr-2">{c.volume ?? "—"}</td>
                                <td className="py-1">{c.source}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    }
                  >
                    {candlesQuery.isLoading ? (
                      <Skeleton className="h-[460px] w-full" />
                    ) : candlesQuery.data && candlesQuery.data.candles.length > 0 ? (
                      <QuantChart
                        candles={candlesQuery.data.candles}
                        overlays={overlays}
                        theme={theme}
                        timezone={timezone}
                        interval={interval}
                        liveTick={activeLiveTick}
                        height={460}
                      />
                    ) : (
                      <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-[4px] border border-border bg-secondary text-xs text-[var(--ink-muted)]">
                        <span>
                          {isId
                            ? "Belum ada bar tersinkronisasi untuk simbol ini."
                            : "No synced candles for this symbol yet."}
                        </span>
                        <Button variant="outline" size="xs" onClick={() => candlesQuery.refetch()}>
                          {isId ? "Muat ulang" : "Retry"}
                        </Button>
                      </div>
                    )}
                  </FunnelPanel>
                </div>

                <div className="lg:col-span-5">
                  <PlaybookPanel
                    symbol={activeSymbol}
                    isRealtimePlaybook={Boolean(assetQuery.data?.isRealtimePlaybook)}
                    asOfUtc={assetQuery.data?.playbookAsOfUtc}
                    playbookData={playbookData}
                    levelsData={levelsData}
                    signals={assetQuery.data?.signals ?? []}
                    currentOffset={currentOffset}
                    isId={isId}
                  />
                </div>
              </div>
            </BlurFade>
          </TabsContent>

          <TabsContent value="amt">
            <BlurFade key="desk-amt">
              <AmtProfileView
                symbol={activeSymbol}
                levelsData={levelsData}
                asOfUtc={assetQuery.data?.levelsAsOfUtc}
                livePrice={displayPrice}
                currentOffset={currentOffset}
                isId={isId}
              />
            </BlurFade>
          </TabsContent>

          <TabsContent value="structure">
            <BlurFade key="desk-structure">
              <StructureTimingView
                symbol={activeSymbol}
                levelsData={levelsData}
                asOfUtc={assetQuery.data?.levelsAsOfUtc}
                currentOffset={currentOffset}
                isId={isId}
              />
            </BlurFade>
          </TabsContent>

          <TabsContent value="context">
            <BlurFade key="desk-context">
              <AssetContextView
                symbol={activeSymbol}
                playbookData={playbookData}
                sentimentRadars={sentimentRadars}
                asOfUtc={assetQuery.data?.playbookAsOfUtc}
                isId={isId}
              />
            </BlurFade>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
