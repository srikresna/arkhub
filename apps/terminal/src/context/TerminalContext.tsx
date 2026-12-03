import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getPresetParams,
  parseParamsFromQuery,
  resetCalcParams,
  sanitizeCalcParams,
  serializeParamsToQuery,
  type CalcParams,
  type PresetId,
  type WatchTimezone,
  type WatchUserPreferencesDto
} from "@phark/shared"
import { watchApi } from "@/lib/api"
import { ALL_NAV_ITEMS, legacyWorkspaceToPage, type PageId, type WorkspaceId } from "@/lib/navigation"

export type { PageId, WorkspaceId }
export type LocaleCode = "id" | "en"
export type ProvenanceTarget =
  | { readonly kind: "pillar"; readonly block: string }
  | { readonly kind: "series"; readonly seriesId: string }
  | null

interface TerminalContextValue {
  readonly page: PageId
  readonly setPage: (page: PageId) => void
  readonly workspace: WorkspaceId
  readonly setWorkspace: (ws: WorkspaceId) => void
  readonly activeSymbol: string
  readonly setActiveSymbol: (sym: string) => void
  readonly openAssetDeepDive: (sym: string) => void
  readonly activeCatalogSeries: string | null
  readonly setActiveCatalogSeries: (seriesId: string | null) => void
  readonly openCatalogSeries: (seriesId: string) => void
  readonly sidebarCollapsed: boolean
  readonly toggleSidebarCollapsed: () => void
  readonly mobileSidebarOpen: boolean
  readonly setMobileSidebarOpen: (open: boolean) => void
  readonly healthDrawerOpen: boolean
  readonly setHealthDrawerOpen: (open: boolean) => void
  readonly customLabOpen: boolean
  readonly setCustomLabOpen: (open: boolean) => void
  readonly calcParams: CalcParams
  readonly selectPreset: (presetId: PresetId) => void
  readonly updateCalcParams: (patch: Partial<CalcParams>) => void
  readonly resetParamsToPit: () => void
  readonly theme: "dark" | "light"
  readonly toggleTheme: () => void
  readonly locale: LocaleCode
  readonly toggleLocale: () => void
  readonly timezone: WatchTimezone
  readonly setTimezone: (tz: WatchTimezone) => void
  readonly glossaryKey: string | null
  readonly openGlossary: (key: string) => void
  readonly closeGlossary: () => void
  readonly provenance: ProvenanceTarget
  readonly openPillarProvenance: (block: string) => void
  readonly openSeriesProvenance: (seriesId: string) => void
  readonly closeProvenance: () => void
  readonly commandOpen: boolean
  readonly setCommandOpen: (open: boolean) => void
  readonly syncFromPreferences: (prefs: WatchUserPreferencesDto) => void
}

const TerminalContext = createContext<TerminalContextValue | null>(null)

function pageToLegacyWorkspace(page: PageId): WorkspaceId {
  if (page === "asset_deepdive") return "IMPACT"
  if (page.startsWith("flow_")) return "FLOW"
  if (page.startsWith("events_")) return "INTEL"
  return "MACRO"
}

const VALID_PAGE_IDS = new Set<string>(ALL_NAV_ITEMS.map((item) => item.id))

function parsePageFromSearch(search: string): PageId {
  const raw = new URLSearchParams(search).get("page")
  if (raw && VALID_PAGE_IDS.has(raw)) {
    return raw as PageId
  }
  return "overview"
}

function parseSymbolFromSearch(search: string): string {
  const raw = new URLSearchParams(search).get("symbol")?.trim().toUpperCase()
  return raw || "XAUUSD"
}

function buildTerminalSearch(page: PageId, activeSymbol: string, calcParams: CalcParams): string {
  const params = new URLSearchParams(serializeParamsToQuery(calcParams))
  if (page !== "overview") {
    params.set("page", page)
  } else {
    params.delete("page")
  }
  if (page === "asset_deepdive" || activeSymbol !== "XAUUSD") {
    params.set("symbol", activeSymbol)
  } else {
    params.delete("symbol")
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export function TerminalProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient()
  const [page, setPageState] = useState<PageId>(() =>
    typeof window !== "undefined" ? parsePageFromSearch(window.location.search) : "overview"
  )
  const [activeSymbol, setActiveSymbol] = useState<string>(() =>
    typeof window !== "undefined" ? parseSymbolFromSearch(window.location.search) : "XAUUSD"
  )
  const [activeCatalogSeries, setActiveCatalogSeries] = useState<string | null>("FRED:DFII10")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [healthDrawerOpen, setHealthDrawerOpen] = useState(false)
  const [customLabOpen, setCustomLabOpen] = useState(false)
  const [calcParams, setCalcParams] = useState<CalcParams>(() =>
    typeof window !== "undefined"
      ? parseParamsFromQuery(window.location.search)
      : resetCalcParams()
  )
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  const [locale, setLocale] = useState<LocaleCode>("id")
  const [timezone, setTimezoneState] = useState<WatchTimezone>("WIB")
  const [glossaryKey, setGlossaryKey] = useState<string | null>(null)
  const [provenance, setProvenance] = useState<ProvenanceTarget>(null)
  const [commandOpen, setCommandOpen] = useState(false)
  const isPoppingRef = useRef(false)
  const prevNavRef = useRef<{ page: PageId; symbol: string }>({ page, symbol: activeSymbol })

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", theme === "dark")
  }, [theme])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handlePopState = () => {
      isPoppingRef.current = true
      const nextPage = parsePageFromSearch(window.location.search)
      const nextSymbol = parseSymbolFromSearch(window.location.search)
      prevNavRef.current = { page: nextPage, symbol: nextSymbol }
      setPageState(nextPage)
      setActiveSymbol(nextSymbol)
      setCalcParams(parseParamsFromQuery(window.location.search))
    }
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const nextSearch = buildTerminalSearch(page, activeSymbol, calcParams)
    const nextUrl = `${window.location.pathname}${nextSearch}`
    const currentUrl = `${window.location.pathname}${window.location.search}`
    const navChanged =
      prevNavRef.current.page !== page || prevNavRef.current.symbol !== activeSymbol
    prevNavRef.current = { page, symbol: activeSymbol }

    if (isPoppingRef.current) {
      isPoppingRef.current = false
      return
    }

    if (currentUrl !== nextUrl) {
      if (navChanged) {
        window.history.pushState(null, "", nextUrl)
      } else {
        window.history.replaceState(null, "", nextUrl)
      }
    }
  }, [page, activeSymbol, calcParams])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
      } else if (e.key === "Escape" && !e.defaultPrevented) {
        if (commandOpen) {
          setCommandOpen(false)
        } else if (glossaryKey) {
          setGlossaryKey(null)
        } else if (provenance) {
          setProvenance(null)
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [commandOpen, glossaryKey, provenance])

  const prefMutation = useMutation({
    mutationFn: watchApi.updatePreferences,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "bootstrap"] })
    }
  })

  const syncFromPreferences = useCallback((prefs: WatchUserPreferencesDto) => {
    setTimezoneState(prefs.timezone)
  }, [])

  const setTimezone = useCallback(
    (tz: WatchTimezone) => {
      setTimezoneState(tz)
      prefMutation.mutate({ timezone: tz })
    },
    [prefMutation]
  )

  const setPage = useCallback((nextPage: PageId) => {
    setPageState(nextPage)
    setMobileSidebarOpen(false)
  }, [])

  const setWorkspace = useCallback((ws: WorkspaceId) => {
    if (ws === "AUDIT") {
      setHealthDrawerOpen(true)
      return
    }
    setPageState(legacyWorkspaceToPage(ws))
    setMobileSidebarOpen(false)
  }, [])

  const openAssetDeepDive = useCallback((sym: string) => {
    setActiveSymbol(sym)
    setPageState("asset_deepdive")
    setMobileSidebarOpen(false)
  }, [])

  const openCatalogSeries = useCallback((seriesId: string) => {
    setActiveCatalogSeries(seriesId)
    setPageState("catalog")
    setMobileSidebarOpen(false)
  }, [])

  const selectPreset = useCallback((presetId: PresetId) => {
    if (presetId === "custom") {
      setCalcParams((prev) => sanitizeCalcParams({ ...prev, presetId: "custom" }))
      setCustomLabOpen(true)
      return
    }
    setCalcParams(getPresetParams(presetId))
  }, [])

  const updateCalcParams = useCallback((patch: Partial<CalcParams>) => {
    setCalcParams((prev) =>
      sanitizeCalcParams({
        ...prev,
        ...patch,
        presetId: patch.presetId ?? "custom"
      })
    )
  }, [])

  const resetParamsToPit = useCallback(() => {
    setCalcParams(resetCalcParams())
  }, [])

  const value = useMemo<TerminalContextValue>(
    () => ({
      page,
      setPage,
      workspace: pageToLegacyWorkspace(page),
      setWorkspace,
      activeSymbol,
      setActiveSymbol,
      openAssetDeepDive,
      activeCatalogSeries,
      setActiveCatalogSeries,
      openCatalogSeries,
      sidebarCollapsed,
      toggleSidebarCollapsed: () => setSidebarCollapsed((c) => !c),
      mobileSidebarOpen,
      setMobileSidebarOpen,
      healthDrawerOpen,
      setHealthDrawerOpen,
      customLabOpen,
      setCustomLabOpen,
      calcParams,
      selectPreset,
      updateCalcParams,
      resetParamsToPit,
      theme,
      toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
      locale,
      toggleLocale: () => setLocale((l) => (l === "id" ? "en" : "id")),
      timezone,
      setTimezone,
      glossaryKey,
      openGlossary: (key) => setGlossaryKey(key),
      closeGlossary: () => setGlossaryKey(null),
      provenance,
      openPillarProvenance: (block) => setProvenance({ kind: "pillar", block }),
      openSeriesProvenance: (seriesId) => setProvenance({ kind: "series", seriesId }),
      closeProvenance: () => setProvenance(null),
      commandOpen,
      setCommandOpen,
      syncFromPreferences
    }),
    [
      page,
      setPage,
      setWorkspace,
      activeSymbol,
      openAssetDeepDive,
      activeCatalogSeries,
      openCatalogSeries,
      sidebarCollapsed,
      mobileSidebarOpen,
      healthDrawerOpen,
      customLabOpen,
      calcParams,
      selectPreset,
      updateCalcParams,
      resetParamsToPit,
      theme,
      locale,
      timezone,
      setTimezone,
      glossaryKey,
      provenance,
      commandOpen,
      syncFromPreferences
    ]
  )

  return <TerminalContext.Provider value={value}>{children}</TerminalContext.Provider>
}

export function useTerminal() {
  const ctx = useContext(TerminalContext)
  if (!ctx) throw new Error("useTerminal must be used inside TerminalProvider")
  return ctx
}
