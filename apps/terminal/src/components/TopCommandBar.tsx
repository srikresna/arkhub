import { useState } from "react"
import {
  ArrowSquareOut,
  BookBookmark,
  Broadcast,
  ChartLineUp,
  Clock,
  GlobeHemisphereWest,
  List,
  MagnifyingGlass,
  Moon,
  Newspaper,
  Pulse,
  ShieldCheck,
  SlidersHorizontal,
  Sun
} from "@phosphor-icons/react"
import { motion } from "motion/react"
import type { WatchTimezone } from "@phark/shared"
import { useTerminal, type WorkspaceId } from "@/context/TerminalContext"
import { formatAgeShort, getActiveSessionLabel } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { NumberTicker } from "@/components/magicui/number-ticker"

interface TopCommandBarProps {
  readonly regimeScore: number | null
  readonly regimeState: string | null
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
}

const WORKSPACES: readonly {
  readonly id: WorkspaceId
  readonly labelId: string
  readonly labelEn: string
  readonly descId: string
  readonly descEn: string
  readonly icon: typeof ChartLineUp
}[] = [
  {
    id: "IMPACT",
    labelId: "IMPACT",
    labelEn: "IMPACT",
    descId: "Dampak Makro + Flow + Sentimen ke tiap aset",
    descEn: "Macro + Flow + Sentiment impact per asset",
    icon: ChartLineUp
  },
  {
    id: "MACRO",
    labelId: "MACRO",
    labelEn: "MACRO",
    descId: "6 bab makro: regime, kurva, inflasi, likuiditas & fiskal",
    descEn: "6 macro chapters: regime, curve, inflation, liquidity & fiscal",
    icon: GlobeHemisphereWest
  },
  {
    id: "FLOW",
    labelId: "FLOW",
    labelEn: "FLOW",
    descId: "COT, CME futures, FINRA, ETF, kripto & insider",
    descEn: "COT, CME futures, FINRA, ETF, crypto & insider",
    icon: Pulse
  },
  {
    id: "INTEL",
    labelId: "INTEL",
    labelEn: "INTEL",
    descId: "Radar sentimen berita & kalender ekonomi",
    descEn: "News sentiment radar & economic calendar",
    icon: Newspaper
  },
  {
    id: "RESEARCH",
    labelId: "RESEARCH",
    labelEn: "RESEARCH",
    descId: "Wiki riset, rumus bobot, bukti backtest PIT & log keputusan",
    descEn: "Research wiki, model weights, PIT backtests & decision register",
    icon: BookBookmark
  },
  {
    id: "AUDIT",
    labelId: "AUDIT",
    labelEn: "AUDIT",
    descId: "Kesehatan feed, pipeline CQRS & log alert",
    descEn: "Feed health, CQRS pipeline & alert logs",
    icon: ShieldCheck
  }
]

const TIMEZONES: readonly { readonly value: WatchTimezone; readonly label: string }[] = [
  { value: "WIB", label: "WIB (UTC+7)" },
  { value: "ET", label: "ET · NY (DST)" },
  { value: "UTC", label: "UTC (GMT+0)" }
]

export function TopCommandBar({
  regimeScore,
  regimeState,
  sseConnected,
  lastSyncUtc
}: TopCommandBarProps) {
  const {
    workspace,
    setWorkspace,
    theme,
    toggleTheme,
    locale,
    toggleLocale,
    uiMode,
    setUiMode,
    timezone,
    setTimezone,
    setCommandOpen
  } = useTerminal()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const isId = locale === "id"

  const regimeBadgeVariant =
    regimeScore !== null && regimeScore > 0.5
      ? "profit"
      : regimeScore !== null && regimeScore < -0.5
        ? "loss"
        : "phi"

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card">
      <div className="mx-auto flex h-12 max-w-[1680px] items-center justify-between gap-2 px-2.5 sm:px-4">
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Menu">
                <List size={16} />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0">
              <SheetHeader>
                <SheetTitle className="flex items-baseline gap-1.5">
                  <span className="font-display text-xl font-semibold text-[var(--accent-phi)]">ΦARK</span>
                  <span className="font-mono-num text-[11px] tracking-widest uppercase">WATCH</span>
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 p-3">
                {WORKSPACES.map((item) => {
                  const Icon = item.icon
                  const active = workspace === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setWorkspace(item.id)
                        setMobileNavOpen(false)
                      }}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-[4px] border px-3 py-2.5 text-left transition-colors",
                        active
                          ? "border-[var(--border-strong)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                          : "border-transparent text-[var(--ink-secondary)] hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      <Icon size={16} className="mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-mono-num text-xs font-semibold">{item.id}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {isId ? item.descId : item.descEn}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </nav>
            </SheetContent>
          </Sheet>

          <button
            type="button"
            onClick={() => setWorkspace("IMPACT")}
            className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 focus-visible:outline-none"
          >
            <span className="font-display text-xl leading-none font-semibold tracking-tight text-[var(--accent-phi)]">
              ΦARK
            </span>
            <span className="font-mono-num hidden text-[10px] font-semibold tracking-[0.2em] text-[var(--ink-secondary)] uppercase sm:inline">
              WATCH
            </span>
          </button>

          <Separator orientation="vertical" className="hidden h-5 md:block" />

          <nav aria-label="Primary workspaces" className="hidden shrink-0 items-center gap-0.5 md:flex">
            {WORKSPACES.map((item) => {
              const Icon = item.icon
              const active = workspace === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWorkspace(item.id)}
                  className={cn(
                    "font-mono-num relative inline-flex h-12 shrink-0 cursor-pointer items-center gap-1.5 px-1.5 text-[11px] font-semibold tracking-wide whitespace-nowrap transition-colors duration-150 focus-visible:outline-none lg:px-2 2xl:px-3",
                    active ? "text-[var(--accent-phi)]" : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  <Icon size={14} weight={active ? "fill" : "regular"} />
                  <span>{isId ? item.labelId : item.labelEn}</span>
                  {active && (
                    <motion.span
                      layoutId="watch-active-nav"
                      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                      className="absolute inset-x-1.5 bottom-0 h-[2px] bg-[var(--accent-phi)]"
                    />
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="h-8 shrink-0 gap-1.5 px-2 text-[var(--ink-secondary)] xl:px-2.5"
            aria-label={isId ? "Cari aset / seri" : "Jump to..."}
          >
            <MagnifyingGlass size={13} />
            <span className="hidden text-xs whitespace-nowrap 2xl:inline">{isId ? "Cari aset / seri" : "Jump to..."}</span>
            <kbd className="font-mono-num hidden rounded-[2px] border border-border bg-card px-1 py-0.5 text-[10px] text-[var(--ink-muted)] xl:inline">
              Ctrl K
            </kbd>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setWorkspace("MACRO")}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border border-border bg-secondary px-2 text-xs whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
              >
                <span className="font-mono-num hidden text-[10px] text-[var(--ink-muted)] sm:inline">REGIME</span>
                {regimeScore !== null ? (
                  <NumberTicker
                    value={regimeScore}
                    decimalPlaces={2}
                    signed
                    className={cn(
                      "text-xs font-semibold",
                      regimeScore > 0.5
                        ? "text-[var(--semantic-profit)]"
                        : regimeScore < -0.5
                          ? "text-[var(--semantic-loss)]"
                          : "text-[var(--accent-phi)]"
                    )}
                  />
                ) : (
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">—</span>
                )}
                {regimeState && (
                  <Badge variant={regimeBadgeVariant} className="hidden xl:inline-flex">
                    {regimeState}
                  </Badge>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isId
                ? "Kompas Makro 6-Pilar (−2 s.d. +2). Klik untuk membuka analisis Macro lengkap."
                : "6-Pillar Macro Compass (−2 to +2). Click to open full Macro workspace."}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div className="hidden h-8 shrink-0 items-center gap-2 rounded-[4px] border border-border bg-secondary px-2 whitespace-nowrap 2xl:inline-flex">
                <span className="font-mono-num inline-flex items-center gap-1 text-[11px] whitespace-nowrap text-[var(--ink-secondary)]">
                  <Clock size={12} className="text-[var(--ink-muted)]" />
                  {getActiveSessionLabel()}
                </span>
                <Separator orientation="vertical" className="h-3.5" />
                <span
                  className={cn(
                    "font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold whitespace-nowrap",
                    sseConnected ? "text-[var(--semantic-profit)]" : "text-[var(--semantic-warn)]"
                  )}
                >
                  <Broadcast size={12} />
                  {sseConnected ? `LIVE · ${formatAgeShort(lastSyncUtc)}` : "POLL"}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              {lastSyncUtc
                ? `${isId ? "Sinkronisasi terakhir" : "Last sync"}: ${lastSyncUtc}`
                : isId
                  ? "Status koneksi stream realtime"
                  : "Realtime stream status"}
            </TooltipContent>
          </Tooltip>

          <Button
            variant="secondary"
            size="icon"
            onClick={toggleTheme}
            aria-label={isId ? "Ganti tema terang/gelap" : "Toggle light/dark theme"}
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="default" className="gap-1.5 px-2 sm:px-2.5">
                <SlidersHorizontal size={13} />
                <span className="font-mono-num text-[11px]">
                  {uiMode === "beginner" ? (isId ? "Pemula" : "Guided") : "Quant"}
                  <span className="hidden sm:inline"> · {timezone}</span>
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  {isId ? "Preferensi Terminal" : "Terminal Preferences"}
                </span>
                <Badge variant="phi">{locale.toUpperCase()}</Badge>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  {isId ? "Mode Pembacaan" : "Reading Density"}
                </div>
                <Tabs
                  value={uiMode}
                  onValueChange={(v) => setUiMode(v === "quant" ? "quant" : "beginner")}
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="beginner">{isId ? "Pemula (Dipandu)" : "Guided"}</TabsTrigger>
                    <TabsTrigger value="quant">{isId ? "Quant (Ringkas)" : "Quant (Compact)"}</TabsTrigger>
                  </TabsList>
                </Tabs>
                <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                  {uiMode === "beginner"
                    ? isId
                      ? "Menampilkan penjelasan konteks & cara baca setiap panel dari nol."
                      : "Shows plain-language walkthroughs on every panel."
                    : isId
                      ? "Tampilan padat khusus eksekusi cepat tanpa ringkasan pengantar."
                      : "Compact execution density without beginner callouts."}
                </p>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    {isId ? "Zona Waktu" : "Timezone"}
                  </label>
                  <Select value={timezone} onValueChange={(v) => setTimezone(v as WatchTimezone)}>
                    <SelectTrigger className="w-full whitespace-nowrap">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    {isId ? "Bahasa" : "Language"}
                  </div>
                  <Button variant="outline" size="sm" onClick={toggleLocale} className="w-full">
                    {isId ? "Indonesia (ID)" : "English (EN)"}
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between pt-0.5">
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {sseConnected ? `SSE LIVE · ${formatAgeShort(lastSyncUtc)}` : "POLL FALLBACK"}
                </span>
                <Button variant="ghost" size="xs" asChild>
                  <a href="https://ark.srikresna.tech" target="_blank" rel="noreferrer">
                    ΦARK CRM
                    <ArrowSquareOut size={12} />
                  </a>
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </header>
  )
}
