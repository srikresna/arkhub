import { useEffect, useState } from "react"
import {
  ArrowSquareOut,
  Bank,
  BookOpen,
  CalendarBlank,
  CaretDown,
  CaretRight,
  ChartBar,
  ChartLineUp,
  ClockCounterClockwise,
  Coins,
  Compass,
  CurrencyBtc,
  CurrencyDollar,
  Database,
  Flame,
  Gauge,
  GlobeHemisphereWest,
  GridFour,
  LockOpen,
  Newspaper,
  Pulse,
  Scales,
  ShieldWarning,
  SidebarSimple,
  Star,
  Target,
  TerminalWindow,
  Vault
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { readStoredSidebarGroups, STORAGE_KEYS, writeStorage } from "@/context/terminalStorage"
import {
  ALL_NAV_ITEMS,
  ASSET_GROUPS_ORDER,
  buildHubUrl,
  buildWikiUrl,
  findNavGroup,
  NAV_GROUPS,
  type NavGroupId,
  type PageId
} from "@/lib/navigation"
import { requestOpenProPlaybook } from "@/lib/proPlaybookData"
import { cn } from "@/lib/utils"
import { BrandMark } from "@/components/BrandMark"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const PAGE_ICONS: Readonly<Record<PageId, typeof Compass>> = {
  overview: Gauge,
  macro_compass: Compass,
  catalog: Database,
  macro_rates: Bank,
  macro_curve: ChartLineUp,
  macro_inflation: Flame,
  macro_growth: GlobeHemisphereWest,
  liq_global: CurrencyDollar,
  liq_plumbing: Pulse,
  liq_fiscal: Scales,
  risk_credit: ShieldWarning,
  risk_vol: ChartBar,
  flow_cot: ChartBar,
  flow_cme: ChartLineUp,
  flow_etf: Vault,
  flow_equity: Coins,
  flow_crypto: CurrencyBtc,
  flow_divergence: Scales,
  events_calendar: CalendarBlank,
  events_news: Newspaper,
  asset_deepdive: ChartLineUp,
  desk_plumbing: Bank,
  desk_global_fx: GlobeHemisphereWest,
  desk_crypto_inst: CurrencyBtc,
  desk_commodities: Vault,
  quant_analogues: ClockCounterClockwise,
  quant_matrix: GridFour,
  quant_seasonality: CalendarBlank,
  quant_events_audit: Target,
  quant_formula_api: TerminalWindow
}

const BEGINNER_CORE_PAGES: readonly PageId[] = [
  "overview",
  "asset_deepdive",
  "macro_compass",
  "events_calendar",
  "events_news"
]

export const DEFAULT_OPEN_GROUPS: Readonly<Record<NavGroupId, boolean>> = {
  overview_group: true,
  macro_group: false,
  liquidity_group: false,
  risk_group: false,
  flows_group: false,
  events_group: true,
  assets_group: true,
  desks_group: false,
  quant_group: false
}

function buildInitialOpenGroups(activePage: PageId): Record<NavGroupId, boolean> {
  const stored = readStoredSidebarGroups()
  const activeGroupId = findNavGroup(activePage).id
  const next: Record<NavGroupId, boolean> = { ...DEFAULT_OPEN_GROUPS }
  if (stored) {
    for (const g of NAV_GROUPS) {
      if (typeof stored[g.id] === "boolean") next[g.id] = stored[g.id]
    }
  }
  next[activeGroupId] = true
  return next
}

interface SidebarAssetSummary {
  readonly symbol: string
  readonly verdict: string
}

interface AppSidebarProps {
  readonly assets: readonly SidebarAssetSummary[]
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
  readonly catalogCount?: number
}

function SidebarTree({
  showHideButton,
  onNavigate,
  assets,
  catalogCount
}: {
  readonly showHideButton: boolean
  readonly onNavigate?: () => void
  readonly assets: readonly SidebarAssetSummary[]
  readonly catalogCount?: number
}) {
  const {
    page,
    setPage,
    activeSymbol,
    openAssetDeepDive,
    locale,
    uiMode,
    setUiMode,
    watchlist,
    sidebarCollapsed,
    toggleSidebarCollapsed
  } = useTerminal()
  const isId = locale === "id"

  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>(() =>
    buildInitialOpenGroups(page)
  )

  const [assetsExpanded, setAssetsExpanded] = useState(false)

  const activeGroupId = findNavGroup(page).id

  useEffect(() => {
    setOpenGroups((prev) => (prev[activeGroupId] ? prev : { ...prev, [activeGroupId]: true }))
  }, [activeGroupId])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.sidebarGroups, JSON.stringify(openGroups))
  }, [openGroups])

  const verdictBySymbol = new Map(assets.map((a) => [a.symbol, a.verdict]))

  const toggleGroup = (id: NavGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleSelectPage = (pid: PageId) => {
    setPage(pid)
    onNavigate?.()
  }

  const handleSelectAsset = (sym: string) => {
    openAssetDeepDive(sym)
    onNavigate?.()
  }

  const beginnerItems = BEGINNER_CORE_PAGES.map((pid) =>
    ALL_NAV_ITEMS.find((i) => i.id === pid)
  ).filter((i): i is NonNullable<typeof i> => Boolean(i))

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-[var(--bg-surface)] text-[var(--ink-primary)]">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
        <button
          type="button"
          onClick={() => handleSelectPage("overview")}
          aria-label="ΦARK WATCH Overview"
          className="flex cursor-pointer items-center gap-1.5 rounded-[4px] py-0.5 transition-opacity duration-150 hover:opacity-85"
        >
          <BrandMark variant="wordmark" className="h-5 w-auto" />
          <span className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-secondary)] uppercase">
            WATCH
          </span>
        </button>

        {showHideButton && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-expanded={!sidebarCollapsed}
                onClick={toggleSidebarCollapsed}
                className="hidden size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] lg:inline-flex"
                aria-label={isId ? "Sembunyikan sidebar (Ctrl+B)" : "Hide sidebar (⌘B)"}
              >
                <SidebarSimple size={15} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {isId ? "Sembunyikan sidebar (Ctrl+B)" : "Hide sidebar (⌘B)"}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav aria-label="Data Platform Navigation" className="w-full min-w-0 space-y-1 px-2.5 pt-2.5 pb-10">
          {watchlist.length > 0 && (
            <div className="mb-2 space-y-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-primary)]">
                  <Star size={11} weight="fill" className="text-[var(--accent-phi)]" />
                  {isId ? "Watchlist Saya" : "My Watchlist"}
                </span>
                <span className="font-mono-num text-[10px] font-medium text-[var(--ink-secondary)]">
                  {watchlist.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-1">
                {watchlist.map((sym) => {
                  const isSel = page === "asset_deepdive" && activeSymbol === sym
                  const verdict = verdictBySymbol.get(sym)
                  const dotColor =
                    verdict === "TAILWIND"
                      ? "bg-[var(--semantic-profit)]"
                      : verdict === "HEADWIND"
                        ? "bg-[var(--semantic-loss)]"
                        : "bg-[var(--semantic-warn)]"
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => handleSelectAsset(sym)}
                      className={cn(
                        "font-mono-num inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-[4px] border px-2 py-1 text-[11px] transition-colors sm:min-h-0 sm:px-1.5 sm:py-0.5 sm:text-[10px]",
                        isSel
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--ink-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                      )}
                    >
                      {verdict && <span className={cn("size-1.5 rounded-full", dotColor)} />}
                      <span>{sym}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {uiMode === "beginner" ? (
            <div className="space-y-1.5">
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
                {isId ? "5 Menu Harian (Mode Pemula)" : "5 Daily Core Pages (Beginner)"}
              </div>
              <div className="space-y-0.5">
                {beginnerItems.map((item) => {
                  const Icon = PAGE_ICONS[item.id] ?? ChartLineUp
                  const active = page === item.id
                  const label = isId ? item.labelId : item.labelEn
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => handleSelectPage(item.id)}
                      className={cn(
                        "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-2 text-left transition-[color,background-color] duration-150 ease-[cubic-bezier(0.2,0,0,1)]",
                        active
                          ? "bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      )}
                    >
                      <Icon size={15} weight={active ? "fill" : "regular"} className="shrink-0" />
                      <span className="min-w-0 flex-1 truncate text-xs">{label}</span>
                    </button>
                  )
                })}
              </div>

              <div className="pt-2">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setUiMode("quant")}
                  className="w-full justify-center gap-1.5 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]"
                >
                  <LockOpen size={12} />
                  <span>{isId ? "Buka Semua Menu (Mode Pro)" : "Open All Menus (Pro Mode)"}</span>
                </Button>
              </div>
            </div>
          ) : (
            NAV_GROUPS.map((group) => {
              const isOpen = openGroups[group.id]
              const hasActiveChild = group.id === activeGroupId
              return (
                <div key={group.id} className={cn("w-full min-w-0", isOpen && "pb-1.5")}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(group.id)}
                    className={cn(
                      "flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2 py-1.5 text-left transition-colors hover:bg-[var(--bg-subtle)]",
                      hasActiveChild && !isOpen && "bg-[var(--accent-phi-soft)]"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={cn(
                          "truncate text-[11px] font-semibold",
                          hasActiveChild ? "text-[var(--accent-phi)]" : "text-[var(--ink-secondary)]"
                        )}
                      >
                        {isId ? group.labelId : group.labelEn}
                      </span>
                      {hasActiveChild && !isOpen && (
                        <span className="size-1.5 shrink-0 rounded-full bg-[var(--accent-phi)]" />
                      )}
                    </span>
                    {isOpen ? (
                      <CaretDown size={11} className="shrink-0 text-[var(--ink-secondary)]" />
                    ) : (
                      <CaretRight size={11} className="shrink-0 text-[var(--ink-secondary)]" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="mt-0.5 space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = PAGE_ICONS[item.id] ?? ChartLineUp
                        const active = page === item.id
                        const label = isId ? item.labelId : item.labelEn
                        const badgeText =
                          item.id === "catalog" && typeof catalogCount === "number" && catalogCount > 0
                            ? String(catalogCount)
                            : item.badge
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-current={active ? "page" : undefined}
                            onClick={() => handleSelectPage(item.id)}
                            title={label}
                            className={cn(
                              "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left transition-[color,background-color] duration-150 ease-[cubic-bezier(0.2,0,0,1)]",
                              active
                                ? "bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            )}
                          >
                            <Icon size={15} weight={active ? "fill" : "regular"} className="shrink-0" />
                            <span className="min-w-0 flex-1 truncate text-xs">{label}</span>
                            {badgeText && (
                              <span className="font-mono-num shrink-0 rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1 py-0.2 text-[9px] text-[var(--ink-secondary)]">
                                {badgeText}
                              </span>
                            )}
                          </button>
                        )
                      })}

                      {group.id === "assets_group" && (
                        <div className="pt-1 pl-2">
                          <button
                            type="button"
                            aria-expanded={assetsExpanded}
                            onClick={() => setAssetsExpanded((prev) => !prev)}
                            className="font-mono-num flex w-full cursor-pointer items-center justify-between rounded-[4px] px-2 py-1 text-[10px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                          >
                            <span className="truncate">
                              {isId ? "Pilih Cepat 39 Aset" : "Quick Pick 39 Assets"}
                            </span>
                            {assetsExpanded ? (
                              <CaretDown size={11} className="shrink-0" />
                            ) : (
                              <CaretRight size={11} className="shrink-0" />
                            )}
                          </button>

                          {assetsExpanded && (
                            <div className="mt-1 space-y-2 border-l border-[var(--border-subtle)] pl-2">
                              {ASSET_GROUPS_ORDER.map((ag) => (
                                <div key={ag.group} className="space-y-0.5">
                                  <div className="px-1 text-[10px] font-medium text-[var(--ink-secondary)]">
                                    {isId ? ag.labelId : ag.labelEn}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 sm:gap-1">
                                    {ag.symbols.map((sym) => {
                                      const isSel = page === "asset_deepdive" && activeSymbol === sym
                                      const verdict = verdictBySymbol.get(sym)
                                      const dotColor =
                                        verdict === "TAILWIND"
                                          ? "bg-[var(--semantic-profit)]"
                                          : verdict === "HEADWIND"
                                            ? "bg-[var(--semantic-loss)]"
                                            : "bg-[var(--semantic-warn)]"
                                      return (
                                        <button
                                          key={sym}
                                          type="button"
                                          onClick={() => handleSelectAsset(sym)}
                                          className={cn(
                                            "font-mono-num inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-[3px] border px-2 py-1 text-[11px] transition-colors sm:min-h-0 sm:px-1.5 sm:py-0.5 sm:text-[10px]",
                                            isSel
                                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--ink-primary)]"
                                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                                          )}
                                        >
                                          {verdict && <span className={cn("size-1.5 rounded-full", dotColor)} />}
                                          <span>{sym}</span>
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </nav>
      </ScrollArea>

      <div className="shrink-0 space-y-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
        {uiMode === "quant" && (
          <button
            type="button"
            onClick={() => {
              requestOpenProPlaybook()
              onNavigate?.()
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[5px] border border-border bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Compass size={14} aria-hidden="true" className="shrink-0 text-[var(--accent-phi)]" />
              <span className="truncate">{isId ? "Pro Playbook Tour" : "Pro Playbook Tour"}</span>
            </span>
            <span className="font-mono-num shrink-0 text-[10px] text-[var(--ink-muted)]">5 Tracks</span>
          </button>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={buildHubUrl()}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-between gap-2 rounded-[5px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--accent-phi)] transition-colors duration-150 hover:border-[var(--accent-phi)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Compass size={14} aria-hidden="true" className="shrink-0" />
                <span className="truncate">ΦARK Hub</span>
              </span>
              <ArrowSquareOut size={12} aria-hidden="true" className="shrink-0" />
            </a>
          </TooltipTrigger>
          <TooltipContent side="top">
            ΦARK Hub · Execution Desk, Plan &amp; Journal (ark.srikresna.tech)
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={buildWikiUrl("/", locale)}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-between gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <BookOpen size={14} aria-hidden="true" className="shrink-0" />
                <span className="truncate">Research Wiki</span>
              </span>
              <ArrowSquareOut size={12} aria-hidden="true" className="shrink-0" />
            </a>
          </TooltipTrigger>
          <TooltipContent side="top">Research Wiki (research.srikresna.tech)</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}

export function AppSidebar({
  assets,
  catalogCount
}: AppSidebarProps) {
  const { sidebarCollapsed, mobileSidebarOpen, setMobileSidebarOpen, locale } = useTerminal()

  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "hidden shrink-0 transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)] lg:block",
          sidebarCollapsed ? "w-0" : "w-64"
        )}
      />

      <aside
        aria-hidden={sidebarCollapsed}
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden h-dvh overflow-hidden transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)] lg:block",
          sidebarCollapsed ? "w-0 border-r-0" : "w-64 border-r border-[var(--border-subtle)]"
        )}
      >
        <div className={cn("h-full w-64", sidebarCollapsed && "invisible")}>
          <SidebarTree
            showHideButton
            assets={assets}
            catalogCount={catalogCount}
          />
        </div>
      </aside>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>
              {locale === "id" ? "Navigasi Katalog Data" : "Data Catalog Navigation"}
            </SheetTitle>
          </SheetHeader>
          <SidebarTree
            showHideButton={false}
            onNavigate={() => setMobileSidebarOpen(false)}
            assets={assets}
            catalogCount={catalogCount}
          />
        </SheetContent>
      </Sheet>
    </>
  )
}
