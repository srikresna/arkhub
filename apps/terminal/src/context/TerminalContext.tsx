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
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"
import { watchApi, type WatchBootstrapResponse } from "@/lib/api"
import { ALL_NAV_ITEMS, legacyWorkspaceToPage, type PageId, type WorkspaceId } from "@/lib/navigation"

export type { PageId, WorkspaceId }
export type LocaleCode = "id" | "en"
export type ProvenanceTarget =
  | { readonly kind: "pillar"; readonly block: string }
  | { readonly kind: "series"; readonly seriesId: string }
  | null

export interface SavedCustomPreset {
  readonly id: string
  readonly name: string
  readonly savedAt: string
  readonly params: CalcParams
}

export interface SavedCustomFormula {
  readonly id: string
  readonly name: string
  readonly expression: string
  readonly targetSymbol?: string | null
  readonly savedAt: string
}

const THEME_STORAGE_KEY = "phark_watch_theme_v1"
const LOCALE_STORAGE_KEY = "phark_watch_locale_v1"
const UI_MODE_STORAGE_KEY = "phark_watch_uimode_v1"
const WATCHLIST_STORAGE_KEY = "phark_watch_watchlist_v1"
const SAVED_PRESETS_STORAGE_KEY = "phark_custom_presets_v1"
const CUSTOM_FORMULAS_STORAGE_KEY = "phark_custom_formulas_v1"
const TOUR_DONE_STORAGE_KEY = "phark_watch_tour_done_v1"
const SWING_CHECKLIST_STORAGE_KEY = "phark_watch_swing_checklist_v1"
const DEFAULT_WATCHLIST: readonly string[] = ["XAUUSD", "XAGUSD", "EURUSD", "BTCUSD", "ETHUSD", "CL1"]

function readStoredTourDone(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(TOUR_DONE_STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

function parseSwingChecklist(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "boolean") out[k] = v
  }
  return out
}

function readStoredSwingChecklist(): Record<string, boolean> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(SWING_CHECKLIST_STORAGE_KEY)
    if (!raw) return {}
    return parseSwingChecklist(JSON.parse(raw))
  } catch {
    return {}
  }
}

function readStoredTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "dark"
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    return raw === "light" ? "light" : "dark"
  } catch {
    return "dark"
  }
}

function readStoredLocale(): LocaleCode {
  if (typeof window === "undefined") return "id"
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return raw === "en" ? "en" : "id"
  } catch {
    return "id"
  }
}

function readStoredUiMode(): WatchUiMode {
  if (typeof window === "undefined") return "beginner"
  try {
    const raw = window.localStorage.getItem(UI_MODE_STORAGE_KEY)
    return raw === "quant" ? "quant" : "beginner"
  } catch {
    return "beginner"
  }
}

function readStoredWatchlist(): string[] {
  if (typeof window === "undefined") return [...DEFAULT_WATCHLIST]
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY)
    if (!raw) return [...DEFAULT_WATCHLIST]
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...DEFAULT_WATCHLIST]
    return Array.from(
      new Set(
        parsed
          .filter((item): item is string => typeof item === "string")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      )
    )
  } catch {
    return [...DEFAULT_WATCHLIST]
  }
}

function parseSavedPresets(raw: unknown): SavedCustomPreset[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is SavedCustomPreset =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof (item as Record<string, unknown>).id === "string" &&
            typeof (item as Record<string, unknown>).name === "string" &&
            (item as Record<string, unknown>).params
        )
    )
    .slice(0, 12)
    .map((item) => ({
      id: item.id,
      name: item.name,
      savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date().toISOString().slice(0, 10),
      params: sanitizeCalcParams(item.params)
    }))
}

function readStoredSavedPresets(): SavedCustomPreset[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(SAVED_PRESETS_STORAGE_KEY)
    if (!raw) return []
    return parseSavedPresets(JSON.parse(raw))
  } catch {
    return []
  }
}

function parseCustomFormulas(raw: unknown): SavedCustomFormula[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is SavedCustomFormula =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof (item as Record<string, unknown>).id === "string" &&
            typeof (item as Record<string, unknown>).name === "string" &&
            typeof (item as Record<string, unknown>).expression === "string"
        )
    )
    .slice(0, 24)
    .map((item) => ({
      id: item.id,
      name: item.name.trim(),
      expression: item.expression.trim(),
      targetSymbol: typeof item.targetSymbol === "string" && item.targetSymbol.trim() ? item.targetSymbol.trim() : null,
      savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date().toISOString().slice(0, 10)
    }))
    .filter((item) => Boolean(item.name && item.expression))
}

function readStoredCustomFormulas(): SavedCustomFormula[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_FORMULAS_STORAGE_KEY)
    if (!raw) return []
    return parseCustomFormulas(JSON.parse(raw))
  } catch {
    return []
  }
}

function writeStorage(key: string, value: string) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, value)
  } catch {
  }
}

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
  readonly alertDrawerOpen: boolean
  readonly setAlertDrawerOpen: (open: boolean) => void
  readonly tourOpen: boolean
  readonly setTourOpen: (open: boolean) => void
  readonly tourDone: boolean
  readonly completeTour: () => void
  readonly replayTour: () => void
  readonly swingChecklist: Readonly<Record<string, boolean>>
  readonly toggleSwingChecklistItem: (itemId: string) => void
  readonly resetSwingChecklist: () => void
  readonly calcParams: CalcParams
  readonly selectPreset: (presetId: PresetId) => void
  readonly updateCalcParams: (patch: Partial<CalcParams>) => void
  readonly resetParamsToPit: () => void
  readonly theme: "dark" | "light"
  readonly toggleTheme: () => void
  readonly locale: LocaleCode
  readonly toggleLocale: () => void
  readonly uiMode: WatchUiMode
  readonly setUiMode: (mode: WatchUiMode) => void
  readonly watchlist: readonly string[]
  readonly toggleWatchlistSymbol: (sym: string) => void
  readonly savedPresets: readonly SavedCustomPreset[]
  readonly saveCustomPreset: (name: string, params?: CalcParams) => void
  readonly deleteCustomPreset: (id: string) => void
  readonly customFormulas: readonly SavedCustomFormula[]
  readonly saveCustomFormula: (name: string, expression: string, targetSymbol?: string | null) => void
  readonly deleteCustomFormula: (id: string) => void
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
  const raw = new URLSearchParams(search).get("page")?.trim()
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
  const [alertDrawerOpen, setAlertDrawerOpen] = useState(false)
  const [tourDone, setTourDone] = useState<boolean>(() => readStoredTourDone())
  const [tourOpen, setTourOpen] = useState(false)
  const [swingChecklist, setSwingChecklist] = useState<Record<string, boolean>>(() =>
    readStoredSwingChecklist()
  )
  const [calcParams, setCalcParams] = useState<CalcParams>(() =>
    typeof window !== "undefined"
      ? parseParamsFromQuery(window.location.search)
      : resetCalcParams()
  )
  const [theme, setTheme] = useState<"dark" | "light">(() => readStoredTheme())
  const [locale, setLocale] = useState<LocaleCode>(() => readStoredLocale())
  const [uiMode, setUiModeState] = useState<WatchUiMode>(() => readStoredUiMode())
  const [watchlist, setWatchlistState] = useState<string[]>(() => readStoredWatchlist())
  const [savedPresets, setSavedPresetsState] = useState<SavedCustomPreset[]>(() =>
    readStoredSavedPresets()
  )
  const [customFormulas, setCustomFormulasState] = useState<SavedCustomFormula[]>(() =>
    readStoredCustomFormulas()
  )
  const [timezone, setTimezoneState] = useState<WatchTimezone>("WIB")
  const [glossaryKey, setGlossaryKey] = useState<string | null>(null)
  const [provenance, setProvenance] = useState<ProvenanceTarget>(null)
  const [commandOpen, setCommandOpen] = useState(false)
  const isPoppingRef = useRef(false)
  const prevNavRef = useRef<{ page: PageId; symbol: string }>({ page, symbol: activeSymbol })
  const serverLayoutRef = useRef<Record<string, unknown>>({})
  const hasSyncedPrefsRef = useRef(false)
  const watchlistRef = useRef<string[]>(watchlist)
  watchlistRef.current = watchlist
  const swingChecklistRef = useRef<Record<string, boolean>>(swingChecklist)
  swingChecklistRef.current = swingChecklist
  const savedPresetsRef = useRef<SavedCustomPreset[]>(savedPresets)
  savedPresetsRef.current = savedPresets
  const customFormulasRef = useRef<SavedCustomFormula[]>(customFormulas)
  customFormulasRef.current = customFormulas
  const calcParamsRef = useRef<CalcParams>(calcParams)
  calcParamsRef.current = calcParams

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", theme === "dark")
    writeStorage(THEME_STORAGE_KEY, theme)
  }, [theme])

  useEffect(() => {
    writeStorage(LOCALE_STORAGE_KEY, locale)
  }, [locale])

  useEffect(() => {
    writeStorage(UI_MODE_STORAGE_KEY, uiMode)
  }, [uiMode])

  useEffect(() => {
    writeStorage(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist))
  }, [watchlist])

  useEffect(() => {
    writeStorage(SAVED_PRESETS_STORAGE_KEY, JSON.stringify(savedPresets))
  }, [savedPresets])

  useEffect(() => {
    writeStorage(CUSTOM_FORMULAS_STORAGE_KEY, JSON.stringify(customFormulas))
  }, [customFormulas])

  useEffect(() => {
    writeStorage(TOUR_DONE_STORAGE_KEY, tourDone ? "1" : "0")
  }, [tourDone])

  useEffect(() => {
    writeStorage(SWING_CHECKLIST_STORAGE_KEY, JSON.stringify(swingChecklist))
  }, [swingChecklist])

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
    onSuccess: (updated) => {
      serverLayoutRef.current = updated.layout ?? {}
      queryClient.setQueryData<WatchBootstrapResponse | undefined>(
        ["watch", "bootstrap"],
        (prev) => (prev ? { ...prev, preferences: updated } : prev)
      )
    }
  })

  const mutatePrefs = prefMutation.mutate

  const syncFromPreferences = useCallback(
    (prefs: WatchUserPreferencesDto) => {
      setTimezoneState(prefs.timezone)
      if (prefs.uiMode === "beginner" || prefs.uiMode === "quant") {
        setUiModeState(prefs.uiMode)
      }
      if (Array.isArray(prefs.watchlist)) {
        const cleanWatchlist = Array.from(
          new Set(
            prefs.watchlist
              .filter((s): s is string => typeof s === "string")
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean)
          )
        )
        setWatchlistState(cleanWatchlist)
      }
      const nextLayout =
        prefs.layout && typeof prefs.layout === "object" ? { ...prefs.layout } : {}
      serverLayoutRef.current = nextLayout
      if (typeof nextLayout.tourDone === "boolean") {
        setTourDone(nextLayout.tourDone)
      }
      if (nextLayout.swingChecklist && typeof nextLayout.swingChecklist === "object") {
        setSwingChecklist(parseSwingChecklist(nextLayout.swingChecklist))
      }
      const remotePresets = parseSavedPresets(nextLayout.savedPresets)
      if (remotePresets.length > 0) {
        setSavedPresetsState(remotePresets)
      } else if (!hasSyncedPrefsRef.current && savedPresetsRef.current.length > 0) {
        const mergedLayout = { ...nextLayout, savedPresets: savedPresetsRef.current }
        serverLayoutRef.current = mergedLayout
        mutatePrefs({ layout: mergedLayout })
      } else if (Array.isArray(nextLayout.savedPresets)) {
        setSavedPresetsState([])
      }
      const remoteFormulas = parseCustomFormulas(nextLayout.customFormulas)
      if (remoteFormulas.length > 0) {
        setCustomFormulasState(remoteFormulas)
      } else if (!hasSyncedPrefsRef.current && customFormulasRef.current.length > 0) {
        const mergedLayout = { ...serverLayoutRef.current, customFormulas: customFormulasRef.current }
        serverLayoutRef.current = mergedLayout
        mutatePrefs({ layout: mergedLayout })
      } else if (Array.isArray(nextLayout.customFormulas)) {
        setCustomFormulasState([])
      }
      hasSyncedPrefsRef.current = true
    },
    [mutatePrefs]
  )

  const setTimezone = useCallback(
    (tz: WatchTimezone) => {
      setTimezoneState(tz)
      mutatePrefs({ timezone: tz })
    },
    [mutatePrefs]
  )

  const setUiMode = useCallback(
    (mode: WatchUiMode) => {
      setUiModeState(mode)
      mutatePrefs({ uiMode: mode })
    },
    [mutatePrefs]
  )

  const toggleWatchlistSymbol = useCallback(
    (sym: string) => {
      const clean = sym.trim().toUpperCase()
      if (!clean) return
      const prev = watchlistRef.current
      const next = prev.includes(clean)
        ? prev.filter((item) => item !== clean)
        : [...prev, clean]
      watchlistRef.current = next
      setWatchlistState(next)
      mutatePrefs({ watchlist: next })
    },
    [mutatePrefs]
  )

  const saveCustomPreset = useCallback(
    (name: string, params?: CalcParams) => {
      const trimmed = name.trim()
      if (!trimmed) return
      const nextItem: SavedCustomPreset = {
        id: `${Date.now()}`,
        name: trimmed,
        savedAt: new Date().toISOString().slice(0, 10),
        params: sanitizeCalcParams({ ...(params ?? calcParamsRef.current), presetId: "custom" })
      }
      const next = [nextItem, ...savedPresetsRef.current.slice(0, 11)]
      savedPresetsRef.current = next
      const nextLayout = { ...serverLayoutRef.current, savedPresets: next }
      serverLayoutRef.current = nextLayout
      setSavedPresetsState(next)
      mutatePrefs({ layout: nextLayout })
    },
    [mutatePrefs]
  )

  const deleteCustomPreset = useCallback(
    (id: string) => {
      const next = savedPresetsRef.current.filter((p) => p.id !== id)
      savedPresetsRef.current = next
      const nextLayout = { ...serverLayoutRef.current, savedPresets: next }
      serverLayoutRef.current = nextLayout
      setSavedPresetsState(next)
      mutatePrefs({ layout: nextLayout })
    },
    [mutatePrefs]
  )

  const saveCustomFormula = useCallback(
    (name: string, expression: string, targetSymbol?: string | null) => {
      const cleanName = name.trim()
      const cleanExpr = expression.trim()
      if (!cleanName || !cleanExpr) return
      const nextItem: SavedCustomFormula = {
        id: `${Date.now()}`,
        name: cleanName,
        expression: cleanExpr,
        targetSymbol: targetSymbol?.trim() ? targetSymbol.trim().toUpperCase() : null,
        savedAt: new Date().toISOString().slice(0, 10)
      }
      const next = [
        nextItem,
        ...customFormulasRef.current.filter((f) => f.expression !== cleanExpr).slice(0, 23)
      ]
      customFormulasRef.current = next
      const nextLayout = { ...serverLayoutRef.current, customFormulas: next }
      serverLayoutRef.current = nextLayout
      setCustomFormulasState(next)
      mutatePrefs({ layout: nextLayout })
    },
    [mutatePrefs]
  )

  const deleteCustomFormula = useCallback(
    (id: string) => {
      const next = customFormulasRef.current.filter((f) => f.id !== id)
      customFormulasRef.current = next
      const nextLayout = { ...serverLayoutRef.current, customFormulas: next }
      serverLayoutRef.current = nextLayout
      setCustomFormulasState(next)
      mutatePrefs({ layout: nextLayout })
    },
    [mutatePrefs]
  )

  const completeTour = useCallback(() => {
    setTourDone(true)
    setTourOpen(false)
    const nextLayout = { ...serverLayoutRef.current, tourDone: true }
    serverLayoutRef.current = nextLayout
    mutatePrefs({ layout: nextLayout })
  }, [mutatePrefs])

  const replayTour = useCallback(() => {
    setPageState("overview")
    setTourOpen(true)
  }, [])

  const toggleSwingChecklistItem = useCallback(
    (itemId: string) => {
      const next = { ...swingChecklistRef.current, [itemId]: !swingChecklistRef.current[itemId] }
      swingChecklistRef.current = next
      const nextLayout = { ...serverLayoutRef.current, swingChecklist: next }
      serverLayoutRef.current = nextLayout
      setSwingChecklist(next)
      mutatePrefs({ layout: nextLayout })
    },
    [mutatePrefs]
  )

  const resetSwingChecklist = useCallback(() => {
    const next: Record<string, boolean> = {}
    swingChecklistRef.current = next
    setSwingChecklist(next)
    const nextLayout = { ...serverLayoutRef.current, swingChecklist: next }
    serverLayoutRef.current = nextLayout
    mutatePrefs({ layout: nextLayout })
  }, [mutatePrefs])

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

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((c) => !c)
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === "dark" ? "light" : "dark"))
  }, [])

  const toggleLocale = useCallback(() => {
    setLocale((l) => (l === "id" ? "en" : "id"))
  }, [])

  const openGlossary = useCallback((key: string) => {
    setGlossaryKey(key)
  }, [])

  const closeGlossary = useCallback(() => {
    setGlossaryKey(null)
  }, [])

  const openPillarProvenance = useCallback((block: string) => {
    setProvenance({ kind: "pillar", block })
  }, [])

  const openSeriesProvenance = useCallback((seriesId: string) => {
    setProvenance({ kind: "series", seriesId })
  }, [])

  const closeProvenance = useCallback(() => {
    setProvenance(null)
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
      toggleSidebarCollapsed,
      mobileSidebarOpen,
      setMobileSidebarOpen,
      healthDrawerOpen,
      setHealthDrawerOpen,
      customLabOpen,
      setCustomLabOpen,
      alertDrawerOpen,
      setAlertDrawerOpen,
      tourOpen,
      setTourOpen,
      tourDone,
      completeTour,
      replayTour,
      swingChecklist,
      toggleSwingChecklistItem,
      resetSwingChecklist,
      calcParams,
      selectPreset,
      updateCalcParams,
      resetParamsToPit,
      theme,
      toggleTheme,
      locale,
      toggleLocale,
      uiMode,
      setUiMode,
      watchlist,
      toggleWatchlistSymbol,
      savedPresets,
      saveCustomPreset,
      deleteCustomPreset,
      customFormulas,
      saveCustomFormula,
      deleteCustomFormula,
      timezone,
      setTimezone,
      glossaryKey,
      openGlossary,
      closeGlossary,
      provenance,
      openPillarProvenance,
      openSeriesProvenance,
      closeProvenance,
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
      toggleSidebarCollapsed,
      mobileSidebarOpen,
      healthDrawerOpen,
      customLabOpen,
      alertDrawerOpen,
      tourOpen,
      tourDone,
      completeTour,
      replayTour,
      swingChecklist,
      toggleSwingChecklistItem,
      resetSwingChecklist,
      calcParams,
      selectPreset,
      updateCalcParams,
      resetParamsToPit,
      theme,
      toggleTheme,
      locale,
      toggleLocale,
      uiMode,
      setUiMode,
      watchlist,
      toggleWatchlistSymbol,
      savedPresets,
      saveCustomPreset,
      deleteCustomPreset,
      customFormulas,
      saveCustomFormula,
      deleteCustomFormula,
      timezone,
      setTimezone,
      glossaryKey,
      openGlossary,
      closeGlossary,
      provenance,
      openPillarProvenance,
      openSeriesProvenance,
      closeProvenance,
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
