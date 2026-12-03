import {
  ArrowSquareOut,
  CaretRight,
  Globe,
  List,
  MagnifyingGlass,
  Moon,
  SidebarSimple,
  Sun
} from "@phosphor-icons/react"
import type { WatchTimezone } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { buildWikiUrl, findNavGroup, findNavItem } from "@/lib/navigation"
import { formatAgeShort } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"

interface TopCommandBarProps {
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
}

const TIMEZONES: readonly { readonly value: WatchTimezone; readonly label: string }[] = [
  { value: "WIB", label: "WIB (UTC+7)" },
  { value: "ET", label: "ET · NY (DST)" },
  { value: "UTC", label: "UTC (GMT+0)" }
]

export function TopCommandBar({ sseConnected, lastSyncUtc }: TopCommandBarProps) {
  const {
    page,
    activeSymbol,
    theme,
    toggleTheme,
    locale,
    toggleLocale,
    timezone,
    setTimezone,
    setCommandOpen,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    setMobileSidebarOpen,
    setHealthDrawerOpen
  } = useTerminal()
  const isId = locale === "id"
  const navGroup = findNavGroup(page)
  const navItem = findNavItem(page)

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="flex h-12 items-center justify-between gap-2 px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileSidebarOpen(true)}
            className="size-9 sm:size-8 lg:hidden"
            aria-label={isId ? "Buka menu navigasi" : "Open navigation menu"}
          >
            <List size={16} />
          </Button>

          {sidebarCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebarCollapsed}
              className="hidden lg:inline-flex"
              aria-label={isId ? "Perluas sidebar" : "Expand sidebar"}
            >
              <SidebarSimple size={16} />
            </Button>
          )}

          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
            <span className="hidden truncate font-medium text-[var(--ink-muted)] sm:inline">
              {isId ? navGroup.labelId : navGroup.labelEn}
            </span>
            <CaretRight size={12} className="hidden shrink-0 text-[var(--ink-muted)] sm:inline" />
            <h1
              className={cn(
                "truncate font-semibold text-foreground",
                page === "asset_deepdive" && "hidden sm:block"
              )}
            >
              {isId ? navItem.labelId : navItem.labelEn}
            </h1>
            {page === "asset_deepdive" && (
              <>
                <CaretRight size={12} className="hidden shrink-0 text-[var(--ink-muted)] sm:inline" />
                <span className="font-mono-num shrink-0 rounded-[4px] border border-border bg-secondary px-1.5 py-0.5 text-xs font-semibold text-[var(--accent-phi)]">
                  {activeSymbol}
                </span>
              </>
            )}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCommandOpen(true)}
            className="min-h-9 sm:min-h-8 gap-1.5 px-2 text-[var(--ink-secondary)] sm:px-2.5"
            aria-label={isId ? "Cari aset atau seri" : "Search assets or series"}
          >
            <MagnifyingGlass size={13} />
            <span className="hidden text-xs md:inline">{isId ? "Cari" : "Search"}</span>
            <kbd className="font-mono-num hidden rounded-[2px] border border-border bg-card px-1 py-0.5 text-[10px] text-[var(--ink-muted)] lg:inline">
              ⌘K
            </kbd>
          </Button>

          <button
            type="button"
            onClick={() => setHealthDrawerOpen(true)}
            className="inline-flex min-h-9 sm:min-h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-border bg-secondary px-2 text-[11px] whitespace-nowrap transition-colors hover:border-[var(--border-strong)]"
            aria-label={isId ? "Status kesegaran data" : "Data health status"}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                sseConnected ? "bg-[var(--semantic-profit)]" : "bg-[var(--semantic-warn)]"
              )}
            />
            <span className="font-mono-num text-[var(--ink-secondary)]">
              {sseConnected ? "Live" : isId ? "Berkala" : "Scheduled"}
            </span>
            <span className="font-mono-num hidden text-[10px] text-[var(--ink-muted)] sm:inline">
              · {timezone} · {formatAgeShort(lastSyncUtc)}
            </span>
          </button>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="hidden h-8 gap-1 px-2.5 text-xs text-[var(--accent-phi)] sm:inline-flex"
          >
            <a href={buildWikiUrl(navItem.wikiSlug)} target="_blank" rel="noreferrer">
              <span>Wiki</span>
              <ArrowSquareOut size={12} aria-hidden="true" />
            </a>
          </Button>

          <Button
            variant="secondary"
            size="icon"
            onClick={toggleTheme}
            className="size-9 sm:size-8"
            aria-label={isId ? "Ganti tema" : "Toggle theme"}
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm" className="min-h-9 sm:min-h-8 gap-1.5 px-2">
                <Globe size={13} />
                <span className="font-mono-num text-[11px]">{locale.toUpperCase()}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 space-y-3">
              <div className="text-xs font-semibold">
                {isId ? "Bahasa & Zona Waktu" : "Language & Timezone"}
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--ink-secondary)]">
                  {isId ? "Zona Waktu" : "Timezone"}
                </label>
                <Select value={timezone} onValueChange={(v) => setTimezone(v as WatchTimezone)}>
                  <SelectTrigger className="w-full">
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
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  {isId ? "Bahasa Antarmuka" : "Interface Language"}
                </div>
                <Button variant="outline" size="sm" onClick={toggleLocale} className="w-full">
                  {isId ? "Indonesia (ID)" : "English (EN)"}
                </Button>
              </div>
              <Separator />
              <div className="flex items-center justify-between text-[11px]">
                <a
                  href={buildWikiUrl("/")}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--accent-phi)] hover:underline"
                >
                  research.srikresna.tech
                  <ArrowSquareOut size={11} />
                </a>
                <a
                  href="https://ark.srikresna.tech"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-foreground"
                >
                  ΦARK CRM
                  <ArrowSquareOut size={11} />
                </a>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </header>
  )
}
