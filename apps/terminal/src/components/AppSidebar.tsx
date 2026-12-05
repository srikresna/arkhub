import { useState } from "react"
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
import {
  ALL_NAV_ITEMS,
  ASSET_GROUPS_ORDER,
  buildWikiUrl,
  NAV_GROUPS,
  type NavGroupId,
  type PageId
} from "@/lib/navigation"
import { formatAgeShort } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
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
  collapsed,
  assets,
  sseConnected,
  lastSyncUtc,
  catalogCount
}: {
  readonly collapsed: boolean
  readonly assets: readonly SidebarAssetSummary[]
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
  readonly catalogCount?: number
}) {
  const {
    page,
    setPage,
    activeSymbol,
    openAssetDeepDive,
    locale,
    timezone,
    uiMode,
    setUiMode,
    watchlist,
    setHealthDrawerOpen,
    toggleSidebarCollapsed
  } = useTerminal()
  const isId = locale === "id"

  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>({
    overview_group: true,
    macro_group: true,
    liquidity_group: false,
    risk_group: false,
    flows_group: false,
    events_group: true,
    assets_group: true,
    desks_group: true,
    quant_group: true
  })

  const [assetsExpanded, setAssetsExpanded] = useState(false)

  const verdictBySymbol = new Map(assets.map((a) => [a.symbol, a.verdict]))

  const toggleGroup = (id: NavGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const beginnerItems = BEGINNER_CORE_PAGES.map((pid) =>
    ALL_NAV_ITEMS.find((i) => i.id === pid)
  ).filter((i): i is NonNullable<typeof i> => Boolean(i))

  return (
    <div className="flex h-full flex-col bg-card">
      <div
        className={cn(
          "flex h-12 shrink-0 items-center border-b border-border px-3",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <button
          type="button"
          onClick={() => setPage("overview")}
          aria-label="ΦARK WATCH Overview"
          className="flex cursor-pointer items-center gap-1.5 rounded-[4px] py-0.5 transition-opacity duration-150 hover:opacity-85"
        >
          {collapsed ? (
            <BrandMark variant="mark" className="h-6 w-auto" />
          ) : (
            <>
              <BrandMark variant="wordmark" className="h-5 w-auto" />
              <span className="font-mono-num text-[10px] font-semibold tracking-[0.2em] text-[var(--ink-secondary)] uppercase">
                WATCH
              </span>
            </>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="hidden size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] transition-colors hover:bg-secondary hover:text-foreground lg:inline-flex"
            aria-label={isId ? "Ciutkan sidebar" : "Collapse sidebar"}
          >
            <SidebarSimple size={15} />
          </button>
        )}
      </div>

      <ScrollArea className="flex-1">
        <nav aria-label="Data Platform Navigation" className={cn("space-y-3 py-3", collapsed ? "px-1.5" : "px-2.5")}>
          {!collapsed && watchlist.length > 0 && (
            <div className="space-y-1.5 rounded-[6px] border border-border/80 bg-secondary/35 p-2">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  <Star size={11} weight="fill" />
                  {isId ? "Watchlist Saya" : "My Watchlist"}
                </span>
                <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                  {watchlist.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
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
                      onClick={() => openAssetDeepDive(sym)}
                      className={cn(
                        "font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] transition-colors",
                        isSel
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                          : "border-border bg-card text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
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
            <div className="space-y-2">
              {!collapsed && (
                <div className="font-mono-num px-2 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "5 Menu Harian (Mode Pemula)" : "5 Daily Core Pages (Beginner)"}
                </div>
              )}
              <div className="space-y-0.5">
                {beginnerItems.map((item) => {
                  const Icon = PAGE_ICONS[item.id] ?? ChartLineUp
                  const active = page === item.id
                  const label = isId ? item.labelId : item.labelEn

                  const btn = (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => setPage(item.id)}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-2 rounded-[5px] text-left transition-[color,background-color] duration-150 ease-[cubic-bezier(0.2,0,0,1)]",
                        collapsed ? "justify-center p-2" : "px-2.5 py-2",
                        active
                          ? "bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                          : "text-[var(--ink-secondary)] hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      <Icon size={15} weight={active ? "fill" : "regular"} className="shrink-0" />
                      {!collapsed && <span className="min-w-0 flex-1 truncate text-xs">{label}</span>}
                    </button>
                  )

                  if (collapsed) {
                    return (
                      <Tooltip key={item.id}>
                        <TooltipTrigger asChild>{btn}</TooltipTrigger>
                        <TooltipContent side="right">{label}</TooltipContent>
                      </Tooltip>
                    )
                  }
                  return btn
                })}
              </div>

              {!collapsed && (
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setUiMode("quant")}
                    className="w-full justify-center gap-1.5 border-[var(--accent-phi)]/40 text-[11px] text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/50"
                  >
                    <LockOpen size={12} />
                    <span>{isId ? "Buka Semua Menu (Mode Pro)" : "Unlock All Menus (Pro Mode)"}</span>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            NAV_GROUPS.map((group) => {
              const isOpen = openGroups[group.id]
              return (
                <div key={group.id} className="space-y-0.5">
                  {!collapsed && (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleGroup(group.id)}
                      className="flex w-full cursor-pointer items-center justify-between px-2 py-1 text-left"
                    >
                      <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? group.labelId : group.labelEn}
                      </span>
                      {isOpen ? (
                        <CaretDown size={11} className="text-[var(--ink-muted)]" />
                      ) : (
                        <CaretRight size={11} className="text-[var(--ink-muted)]" />
                      )}
                    </button>
                  )}

                  {(collapsed || isOpen) && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = PAGE_ICONS[item.id] ?? ChartLineUp
                        const active = page === item.id
                        const label = isId ? item.labelId : item.labelEn
                        const badgeText =
                          item.id === "catalog" && typeof catalogCount === "number" && catalogCount > 0
                            ? String(catalogCount)
                            : item.badge

                        const btn = (
                          <button
                            key={item.id}
                            type="button"
                            aria-current={active ? "page" : undefined}
                            onClick={() => setPage(item.id)}
                            className={cn(
                              "flex w-full cursor-pointer items-center gap-2 rounded-[5px] text-left transition-[color,background-color] duration-150 ease-[cubic-bezier(0.2,0,0,1)]",
                              collapsed ? "justify-center p-2" : "px-2.5 py-1.5",
                              active
                                ? "bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                                : "text-[var(--ink-secondary)] hover:bg-secondary hover:text-foreground"
                            )}
                          >
                            <Icon size={15} weight={active ? "fill" : "regular"} className="shrink-0" />
                            {!collapsed && (
                              <>
                                <span className="min-w-0 flex-1 truncate text-xs">{label}</span>
                                {badgeText && (
                                  <span className="font-mono-num shrink-0 rounded-[3px] border border-border bg-background/70 px-1 py-0.2 text-[9px] text-[var(--ink-muted)]">
                                    {badgeText}
                                  </span>
                                )}
                              </>
                            )}
                          </button>
                        )

                        if (collapsed) {
                          return (
                            <Tooltip key={item.id}>
                              <TooltipTrigger asChild>{btn}</TooltipTrigger>
                              <TooltipContent side="right">{label}</TooltipContent>
                            </Tooltip>
                          )
                        }
                        return btn
                      })}

                      {!collapsed && group.id === "assets_group" && (
                        <div className="pt-1 pl-2">
                          <button
                            type="button"
                            aria-expanded={assetsExpanded}
                            onClick={() => setAssetsExpanded((prev) => !prev)}
                            className="font-mono-num flex w-full cursor-pointer items-center justify-between rounded-[4px] px-2 py-1 text-[10px] text-[var(--ink-muted)] hover:bg-secondary hover:text-foreground"
                          >
                            <span>{isId ? "Pilih Cepat 14 Aset" : "Quick Pick 14 Assets"}</span>
                            {assetsExpanded ? <CaretDown size={11} /> : <CaretRight size={11} />}
                          </button>

                          {assetsExpanded && (
                            <div className="mt-1 space-y-2 border-l border-border pl-2">
                              {ASSET_GROUPS_ORDER.map((ag) => (
                                <div key={ag.group} className="space-y-0.5">
                                  <div className="font-mono-num px-1 text-[9px] text-[var(--ink-muted)] uppercase">
                                    {isId ? ag.labelId : ag.labelEn}
                                  </div>
                                  <div className="flex flex-wrap gap-1">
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
                                          onClick={() => openAssetDeepDive(sym)}
                                          className={cn(
                                            "font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border px-1.5 py-0.5 text-[10px] transition-colors",
                                            isSel
                                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                                              : "border-border bg-secondary/60 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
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

      <div className={cn("shrink-0 space-y-1.5 border-t border-border p-2.5", collapsed && "px-1.5")}>
        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href="https://ark.srikresna.tech"
              target="_blank"
              rel="noreferrer"
              className={cn(
                "flex w-full items-center gap-2 rounded-[5px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/35 text-xs font-semibold text-[var(--accent-phi)] transition-colors duration-150 hover:border-[var(--accent-phi)]",
                collapsed ? "justify-center p-2" : "justify-between px-2.5 py-2"
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Compass size={14} aria-hidden="true" className="shrink-0" />
                {!collapsed && <span className="truncate">ΦARK CRM</span>}
              </span>
              {!collapsed && <ArrowSquareOut size={12} aria-hidden="true" className="shrink-0" />}
            </a>
          </TooltipTrigger>
          <TooltipContent side={collapsed ? "right" : "top"}>
            ΦARK CRM · Weekly Plan &amp; Trade Journal (ark.srikresna.tech)
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={buildWikiUrl("/", locale)}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "flex w-full items-center gap-2 rounded-[5px] border border-border bg-secondary/60 text-xs font-medium text-foreground transition-colors duration-150 hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]",
                collapsed ? "justify-center p-2" : "justify-between px-2.5 py-2"
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <BookOpen size={14} aria-hidden="true" className="shrink-0" />
                {!collapsed && <span className="truncate">Research Wiki</span>}
              </span>
              {!collapsed && <ArrowSquareOut size={12} aria-hidden="true" className="shrink-0" />}
            </a>
          </TooltipTrigger>
          <TooltipContent side={collapsed ? "right" : "top"}>
            Research Wiki (research.srikresna.tech)
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setHealthDrawerOpen(true)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2 rounded-[5px] border border-border bg-background/70 text-[11px] transition-colors duration-150 hover:border-[var(--border-strong)]",
                collapsed ? "justify-center p-2" : "justify-between px-2.5 py-1.5"
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    sseConnected ? "bg-[var(--semantic-profit)]" : "bg-[var(--semantic-warn)]"
                  )}
                />
                {!collapsed && (
                  <span className="font-mono-num truncate text-[var(--ink-secondary)]">
                    {sseConnected ? "Live" : isId ? "Berkala" : "Scheduled"} · {timezone}
                  </span>
                )}
              </span>
              {!collapsed && (
                <Badge variant="outline" className="text-[9px]">
                  {formatAgeShort(lastSyncUtc)}
                </Badge>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side={collapsed ? "right" : "top"}>
            {isId ? "Status Kesegaran Data" : "Data Freshness Status"}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}

export function AppSidebar({
  assets,
  sseConnected,
  lastSyncUtc,
  catalogCount
}: AppSidebarProps) {
  const { sidebarCollapsed, mobileSidebarOpen, setMobileSidebarOpen, locale } = useTerminal()

  return (
    <>
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block",
          sidebarCollapsed ? "w-14" : "w-64"
        )}
      >
        <SidebarTree
          collapsed={sidebarCollapsed}
          assets={assets}
          sseConnected={sseConnected}
          lastSyncUtc={lastSyncUtc}
          catalogCount={catalogCount}
        />
      </aside>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>{locale === "id" ? "Navigasi Katalog Data" : "Data Catalog Navigation"}</SheetTitle>
          </SheetHeader>
          <SidebarTree
            collapsed={false}
            assets={assets}
            sseConnected={sseConnected}
            lastSyncUtc={lastSyncUtc}
            catalogCount={catalogCount}
          />
        </SheetContent>
      </Sheet>
    </>
  )
}
