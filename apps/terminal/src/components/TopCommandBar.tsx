import { useEffect, useState } from "react"
import {
  Bell,
  CaretRight,
  Compass,
  Globe,
  List,
  MagnifyingGlass,
  Moon,
  SidebarSimple,
  Sun
} from "@phosphor-icons/react"
import { useQuery } from "@tanstack/react-query"
import type { WatchTimezone } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  ApiError,
  computeAlertBackoffDelayMs,
  resolveAlertPollIntervalMs,
  WATCH_ALERTS_HISTORY_QUERY_KEY,
  watchApi
} from "@/lib/api"
import { findNavGroup, findNavItem } from "@/lib/navigation"
import {
  PRO_TOUR_PROGRESS_EVENT,
  readProTourDoneSet,
  requestOpenProPlaybook,
  TOTAL_PRO_PLAYBOOK_STEPS
} from "@/lib/proPlaybookData"
import { formatAgeShort } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface TopCommandBarProps {
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
  readonly authenticated?: boolean
}

const TIMEZONES: readonly { readonly value: WatchTimezone; readonly label: string }[] = [
  { value: "WIB", label: "WIB (UTC+7)" },
  { value: "ET", label: "ET · NY (DST)" },
  { value: "UTC", label: "UTC (GMT+0)" }
]

export const TOP_BAR_ALERTS_QUERY_OPTIONS = {
  staleTime: 60_000,
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false
} as const

export function TopCommandBar({
  sseConnected,
  lastSyncUtc,
  authenticated = false
}: TopCommandBarProps) {
  const {
    page,
    activeSymbol,
    theme,
    toggleTheme,
    locale,
    toggleLocale,
    uiMode,
    setUiMode,
    timezone,
    setTimezone,
    setCommandOpen,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    setHealthDrawerOpen,
    setAlertDrawerOpen,
    replayTour
  } = useTerminal()
  const isId = locale === "id"
  const navGroup = findNavGroup(page)
  const navItem = findNavItem(page)
  const alertsQuery = useQuery({
    queryKey: WATCH_ALERTS_HISTORY_QUERY_KEY,
    queryFn: ({ signal }) => watchApi.alertsHistory({ limit: 50 }, signal),
    enabled: authenticated === true,
    ...TOP_BAR_ALERTS_QUERY_OPTIONS,
    refetchInterval: (query) =>
      resolveAlertPollIntervalMs(query.state.error, query.state.fetchFailureCount),
    retry: (count, err) => err instanceof ApiError && err.status === 429 && count < 3,
    retryDelay: (attempt, err) => computeAlertBackoffDelayMs(attempt, err)
  })
  const unreadAlerts = alertsQuery.data?.unreadCount ?? 0
  const [proDoneCount, setProDoneCount] = useState<number>(() => readProTourDoneSet().size)

  useEffect(() => {
    if (typeof window === "undefined") return
    const onProgress = () => setProDoneCount(readProTourDoneSet().size)
    window.addEventListener(PRO_TOUR_PROGRESS_EVENT, onProgress)
    return () => window.removeEventListener(PRO_TOUR_PROGRESS_EVENT, onProgress)
  }, [])

  return (
    <>
      <div aria-hidden="true" className="h-12 shrink-0" />
      <header
        className={cn(
          "fixed top-0 right-0 left-0 z-40 box-border w-full max-w-[100vw] overflow-x-clip border-b border-[var(--border-subtle)] bg-background/95 text-[var(--ink-primary)] backdrop-blur supports-[backdrop-filter]:bg-background/90 lg:transition-[left] lg:duration-200 lg:ease-[cubic-bezier(0.2,0,0,1)]",
          sidebarCollapsed ? "lg:left-0 lg:w-full" : "lg:left-64 lg:w-auto"
        )}
      >
      <div className="box-border flex h-12 w-full min-w-0 max-w-full items-center justify-between gap-1 px-2 pr-2.5 sm:gap-2 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden sm:gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileSidebarOpen(true)}
            aria-expanded={mobileSidebarOpen}
            className="size-8 min-h-0 shrink-0 lg:hidden"
            aria-label={isId ? "Buka menu navigasi" : "Open navigation menu"}
          >
            <List size={16} />
          </Button>

          {sidebarCollapsed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebarCollapsed}
                  aria-expanded={!sidebarCollapsed}
                  className="hidden shrink-0 lg:inline-flex"
                  aria-label={isId ? "Tampilkan sidebar (Ctrl+B)" : "Show sidebar (⌘B)"}
                >
                  <SidebarSimple size={16} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {isId ? "Tampilkan sidebar (Ctrl+B)" : "Show sidebar (⌘B)"}
              </TooltipContent>
            </Tooltip>
          )}

          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-xs sm:gap-1.5 sm:text-sm">
            <span className="hidden max-w-[130px] shrink truncate rounded-[3px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] 2xl:inline">
              {isId ? navGroup.labelId : navGroup.labelEn}
            </span>
            <CaretRight size={11} className="hidden shrink-0 text-[var(--ink-muted)] 2xl:inline" />
            <h1
              className={cn(
                "block min-w-0 flex-1 truncate text-xs font-semibold tracking-tight text-[var(--ink-primary)] sm:flex-none sm:text-base",
                page === "asset_deepdive" && "hidden sm:block"
              )}
            >
              {isId ? navItem.labelId : navItem.labelEn}
            </h1>
            {page === "asset_deepdive" && (
              <>
                <CaretRight size={12} className="hidden shrink-0 text-[var(--ink-muted)] sm:inline" />
                <span className="font-mono-num max-w-[120px] shrink-0 truncate rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-semibold text-[var(--accent-phi)]">
                  {activeSymbol}
                </span>
              </>
            )}
          </nav>
        </div>

        <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5">
          <div
            role="group"
            aria-label={isId ? "Mode Pemula atau Pro" : "Beginner or Pro Mode"}
            className="hidden h-8 items-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5 sm:inline-flex"
          >
            <button
              type="button"
              aria-pressed={uiMode === "beginner"}
              onClick={() => setUiMode("beginner")}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] px-2 text-[11px] font-semibold transition-colors",
                uiMode === "beginner"
                  ? "bg-[var(--accent-phi)] text-[var(--bg-canvas)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              )}
            >
              {isId ? "Pemula" : "Beginner"}
            </button>
            <button
              type="button"
              aria-pressed={uiMode === "quant"}
              onClick={() => setUiMode("quant")}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] px-2 text-[11px] font-semibold transition-colors",
                uiMode === "quant"
                  ? "bg-[var(--accent-phi)] text-[var(--bg-canvas)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              )}
            >
              Pro
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="size-8 min-h-0 shrink-0 gap-1.5 border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-0 text-[var(--ink-primary)] sm:h-8 sm:w-auto sm:min-w-0 sm:px-2.5"
            aria-label={isId ? "Cari aset atau seri" : "Search assets or series"}
          >
            <MagnifyingGlass size={14} />
            <span className="hidden text-xs xl:inline">{isId ? "Cari" : "Search"}</span>
            <kbd className="font-mono-num hidden rounded-[2px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] text-[var(--ink-secondary)] xl:inline">
              ⌘K
            </kbd>
          </Button>

          <Button
            variant="secondary"
            size="icon"
            onClick={() => setAlertDrawerOpen(true)}
            className="relative size-8 min-h-0 shrink-0 border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            aria-label={isId ? "Pusat Alert Rezim" : "Regime Alert Center"}
          >
            <Bell size={15} />
            {unreadAlerts > 0 && (
              <span className="font-mono-num absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-[var(--semantic-loss)] px-1 text-[9px] font-bold text-[#ffffff] dark:text-[#0a0a0b]">
                {unreadAlerts > 9 ? "9+" : unreadAlerts}
              </span>
            )}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => (uiMode === "quant" ? requestOpenProPlaybook() : replayTour())}
            className="hidden h-8 gap-1 border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 text-[11px] text-[var(--ink-primary)] hover:text-[var(--accent-phi)] md:inline-flex"
            aria-label={
              uiMode === "quant"
                ? isId
                  ? "Buka Pro Playbook Tour (5 Track)"
                  : "Open Pro Playbook Tour (5 Tracks)"
                : isId
                  ? "Putar ulang panduan 60 detik"
                  : "Replay 60-second tour"
            }
          >
            <Compass size={13} />
            <span className="hidden 2xl:inline">
              {uiMode === "quant"
                ? isId
                  ? `Pro Playbook (${proDoneCount}/${TOTAL_PRO_PLAYBOOK_STEPS})`
                  : `Pro Playbook (${proDoneCount}/${TOTAL_PRO_PLAYBOOK_STEPS})`
                : isId
                  ? "Panduan 60d"
                  : "60s Tour"}
            </span>
          </Button>

          <button
            type="button"
            onClick={() => setHealthDrawerOpen(true)}
            className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 text-[11px] whitespace-nowrap text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] sm:inline-flex"
            aria-label={isId ? "Status kesegaran data" : "Data health status"}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                sseConnected ? "bg-[var(--semantic-profit)]" : "bg-[var(--semantic-warn)]"
              )}
            />
            <span className="font-mono-num text-[var(--ink-primary)]">
              {sseConnected ? "Live" : isId ? "Berkala" : "Scheduled"}
            </span>
            <span className="font-mono-num hidden text-[10px] text-[var(--ink-secondary)] 2xl:inline">
              · {timezone} · {formatAgeShort(lastSyncUtc)}
            </span>
          </button>

          <Button
            variant="secondary"
            size="icon"
            onClick={toggleTheme}
            className="size-8 min-h-0 shrink-0 border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            aria-label={isId ? "Ganti tema" : "Toggle theme"}
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="size-8 min-h-0 shrink-0 gap-1.5 border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-0 text-[var(--ink-primary)] sm:h-8 sm:w-auto sm:min-w-0 sm:px-2"
                aria-label={isId ? "Pengaturan bahasa, mode & zona waktu" : "Language, mode and timezone settings"}
              >
                <Globe size={14} />
                <span className="font-mono-num hidden text-[11px] sm:inline">{locale.toUpperCase()}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" collisionPadding={8} className="w-64 max-w-[calc(100vw-1rem)] space-y-3">
              <div className="text-xs font-semibold">
                {isId ? "Bahasa & Zona Waktu" : "Language & Timezone"}
              </div>
              <div className="space-y-1">
                <label htmlFor="topbar-timezone-select" className="text-[11px] text-[var(--ink-secondary)]">
                  {isId ? "Zona Waktu" : "Timezone"}
                </label>
                <Select value={timezone} onValueChange={(v) => setTimezone(v as WatchTimezone)}>
                  <SelectTrigger id="topbar-timezone-select" className="w-full">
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
              <div className="space-y-1 sm:hidden">
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {isId ? "Mode Tampilan" : "Display Mode"}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <Button
                    variant={uiMode === "beginner" ? "phi" : "outline"}
                    size="xs"
                    onClick={() => setUiMode("beginner")}
                  >
                    {isId ? "Pemula" : "Beginner"}
                  </Button>
                  <Button
                    variant={uiMode === "quant" ? "phi" : "outline"}
                    size="xs"
                    onClick={() => setUiMode("quant")}
                  >
                    Pro
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {isId ? "Bahasa Antarmuka" : "Interface Language"}
                </div>
                <Button variant="outline" size="sm" onClick={toggleLocale} className="w-full">
                  {isId ? "Indonesia (ID)" : "English (EN)"}
                </Button>
              </div>
              <Button variant="outline" size="xs" onClick={replayTour} className="w-full gap-1.5">
                <Compass size={12} />
                <span>{isId ? "Putar Ulang Panduan 60 Detik" : "Replay 60-Second Tour"}</span>
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setHealthDrawerOpen(true)}
                className="w-full justify-between sm:hidden"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      sseConnected ? "bg-[var(--semantic-profit)]" : "bg-[var(--semantic-warn)]"
                    )}
                  />
                  <span>{sseConnected ? "Live" : isId ? "Berkala" : "Scheduled"}</span>
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {formatAgeShort(lastSyncUtc)}
                </span>
              </Button>
            </PopoverContent>
          </Popover>
        </div>
      </div>
      </header>
    </>
  )
}
