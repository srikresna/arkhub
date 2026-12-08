import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  parseParamsFromQuery,
  resetCalcParams,
  type CalcParams,
  type PresetId,
  type WatchTimezone,
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"
import { watchApi, type WatchBootstrapResponse } from "@/lib/api"
import type { CalculationReceiptData } from "@/lib/auditReceipts"
import { legacyWorkspaceToPage, type PageId, type WorkspaceId } from "@/lib/navigation"
import {
  STORAGE_KEYS,
  readStoredCustomFormulas,
  readStoredLocale,
  readStoredSavedPresets,
  readStoredSidebarCollapsed,
  readStoredSwingChecklist,
  readStoredTheme,
  readStoredTourDone,
  readStoredUiMode,
  readStoredWatchlist,
  writeStorage,
  type LocaleCode,
  type SavedCustomFormula,
  type SavedCustomPreset
} from "./terminalStorage"
import {
  applyCalcParamPatch,
  buildTerminalSearch,
  pageToLegacyWorkspace,
  parsePageFromSearch,
  parseSymbolFromSearch,
  readInitialCalcParams,
  resolvePresetParams
} from "./terminalCalcHelpers"
import {
  createSavedFormulaItem,
  createSavedPresetItem,
  reconcileRemotePreferences,
  type ProvenanceTarget,
  type TerminalContextValue
} from "./terminalPreferences"

export type { PageId, WorkspaceId, LocaleCode, ProvenanceTarget, SavedCustomPreset, SavedCustomFormula }

const TerminalContext = createContext<TerminalContextValue | null>(null)

export function TerminalProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient()
  const [page, setPageState] = useState<PageId>(() =>
    typeof window !== "undefined" ? parsePageFromSearch(window.location.search) : "overview"
  )
  const [activeSymbol, setActiveSymbol] = useState<string>(() =>
    typeof window !== "undefined" ? parseSymbolFromSearch(window.location.search) : "XAUUSD"
  )
  const [activeCatalogSeries, setActiveCatalogSeries] = useState<string | null>("FRED:DFII10")
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    readStoredSidebarCollapsed()
  )
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [healthDrawerOpen, setHealthDrawerOpen] = useState(false)
  const [customLabOpen, setCustomLabOpen] = useState(false)
  const [alertDrawerOpen, setAlertDrawerOpen] = useState(false)
  const [tourDone, setTourDone] = useState<boolean>(() => readStoredTourDone())
  const [tourOpen, setTourOpen] = useState(false)
  const [swingChecklist, setSwingChecklist] = useState<Record<string, boolean>>(() =>
    readStoredSwingChecklist()
  )
  const [calcParams, setCalcParams] = useState<CalcParams>(() => readInitialCalcParams())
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
  const hasMountedUrlSyncRef = useRef(false)
  const prevNavRef = useRef<{ page: PageId; symbol: string }>({ page, symbol: activeSymbol })
  const serverLayoutRef = useRef<Record<string, unknown>>({})
  const hasSyncedPrefsRef = useRef(false)
  const watchlistRef = useRef(watchlist)
  watchlistRef.current = watchlist
  const swingChecklistRef = useRef(swingChecklist)
  swingChecklistRef.current = swingChecklist
  const savedPresetsRef = useRef(savedPresets)
  savedPresetsRef.current = savedPresets
  const customFormulasRef = useRef(customFormulas)
  customFormulasRef.current = customFormulas
  const calcParamsRef = useRef(calcParams)
  calcParamsRef.current = calcParams

  useEffect(() => {
    const isDark = theme === "dark"
    document.documentElement.classList.toggle("dark", isDark)
    document.documentElement.classList.toggle("light", !isDark)
    document.documentElement.style.colorScheme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute("content", isDark ? "#0B0B0C" : "#F8F7F4")
    writeStorage(STORAGE_KEYS.theme, theme)
  }, [theme])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.locale, locale)
    writeStorage(STORAGE_KEYS.uiMode, uiMode)
    writeStorage(STORAGE_KEYS.watchlist, JSON.stringify(watchlist))
    writeStorage(STORAGE_KEYS.savedPresets, JSON.stringify(savedPresets))
    writeStorage(STORAGE_KEYS.customFormulas, JSON.stringify(customFormulas))
    writeStorage(STORAGE_KEYS.tourDone, tourDone ? "1" : "0")
    writeStorage(STORAGE_KEYS.swingChecklist, JSON.stringify(swingChecklist))
    writeStorage(STORAGE_KEYS.sidebarCollapsed, sidebarCollapsed ? "1" : "0")
  }, [locale, uiMode, watchlist, savedPresets, customFormulas, tourDone, swingChecklist, sidebarCollapsed])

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
    if (!hasMountedUrlSyncRef.current) {
      hasMountedUrlSyncRef.current = true
      prevNavRef.current = { page, symbol: activeSymbol }
      const normalizedSearch = buildTerminalSearch(page, activeSymbol, calcParams)
      if (normalizedSearch !== window.location.search) {
        window.history.replaceState(null, "", `${window.location.pathname}${normalizedSearch}`)
      }
      return
    }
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
      if (navChanged) window.history.pushState(null, "", nextUrl)
      else window.history.replaceState(null, "", nextUrl)
    }
  }, [page, activeSymbol, calcParams])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault()
        setSidebarCollapsed((prev) => !prev)
      } else if (e.key === "Escape" && !e.defaultPrevented) {
        if (commandOpen) setCommandOpen(false)
        else if (glossaryKey) setGlossaryKey(null)
        else if (provenance) setProvenance(null)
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

  const persistLayoutPatch = useCallback(
    (patch: Record<string, unknown>) => {
      const nextLayout = { ...serverLayoutRef.current, ...patch }
      serverLayoutRef.current = nextLayout
      mutatePrefs({ layout: nextLayout })
    },
    [mutatePrefs]
  )

  const syncFromPreferences = useCallback(
    (prefs: WatchUserPreferencesDto) => {
      const reconciled = reconcileRemotePreferences(prefs, {
        hasSyncedBefore: hasSyncedPrefsRef.current,
        savedPresets: savedPresetsRef.current,
        customFormulas: customFormulasRef.current
      })
      setTimezoneState(reconciled.timezone)
      if (reconciled.uiMode) setUiModeState(reconciled.uiMode)
      if (reconciled.watchlist) setWatchlistState(reconciled.watchlist)
      if (reconciled.tourDone !== undefined) setTourDone(reconciled.tourDone)
      if (reconciled.swingChecklist) setSwingChecklist(reconciled.swingChecklist)
      if (reconciled.savedPresets) setSavedPresetsState(reconciled.savedPresets)
      if (reconciled.customFormulas) setCustomFormulasState(reconciled.customFormulas)
      serverLayoutRef.current = reconciled.mergedLayout
      if (reconciled.needsLayoutBackfill) mutatePrefs({ layout: reconciled.mergedLayout })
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
      const next = prev.includes(clean) ? prev.filter((item) => item !== clean) : [...prev, clean]
      watchlistRef.current = next
      setWatchlistState(next)
      mutatePrefs({ watchlist: next })
    },
    [mutatePrefs]
  )

  const saveCustomPreset = useCallback(
    (name: string, params?: CalcParams) => {
      const nextItem = createSavedPresetItem(name, params ?? calcParamsRef.current)
      if (!nextItem) return
      const next = [nextItem, ...savedPresetsRef.current.slice(0, 11)]
      savedPresetsRef.current = next
      setSavedPresetsState(next)
      persistLayoutPatch({ savedPresets: next })
    },
    [persistLayoutPatch]
  )

  const deleteCustomPreset = useCallback(
    (id: string) => {
      const next = savedPresetsRef.current.filter((p) => p.id !== id)
      savedPresetsRef.current = next
      setSavedPresetsState(next)
      persistLayoutPatch({ savedPresets: next })
    },
    [persistLayoutPatch]
  )

  const saveCustomFormula = useCallback(
    (name: string, expression: string, targetSymbol?: string | null) => {
      const nextItem = createSavedFormulaItem(name, expression, targetSymbol)
      if (!nextItem) return
      const next = [
        nextItem,
        ...customFormulasRef.current.filter((f) => f.expression !== nextItem.expression).slice(0, 23)
      ]
      customFormulasRef.current = next
      setCustomFormulasState(next)
      persistLayoutPatch({ customFormulas: next })
    },
    [persistLayoutPatch]
  )

  const deleteCustomFormula = useCallback(
    (id: string) => {
      const next = customFormulasRef.current.filter((f) => f.id !== id)
      customFormulasRef.current = next
      setCustomFormulasState(next)
      persistLayoutPatch({ customFormulas: next })
    },
    [persistLayoutPatch]
  )

  const completeTour = useCallback(() => {
    setTourDone(true)
    setTourOpen(false)
    persistLayoutPatch({ tourDone: true })
  }, [persistLayoutPatch])

  const replayTour = useCallback(() => {
    setPageState("overview")
    setTourOpen(true)
  }, [])

  const toggleSwingChecklistItem = useCallback(
    (itemId: string) => {
      const next = { ...swingChecklistRef.current, [itemId]: !swingChecklistRef.current[itemId] }
      swingChecklistRef.current = next
      setSwingChecklist(next)
      persistLayoutPatch({ swingChecklist: next })
    },
    [persistLayoutPatch]
  )

  const resetSwingChecklist = useCallback(() => {
    const next: Record<string, boolean> = {}
    swingChecklistRef.current = next
    setSwingChecklist(next)
    persistLayoutPatch({ swingChecklist: next })
  }, [persistLayoutPatch])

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
    if (presetId === "custom") setCustomLabOpen(true)
    setCalcParams((prev) => resolvePresetParams(prev, presetId))
  }, [])

  const updateCalcParams = useCallback((patch: Partial<CalcParams>) => {
    setCalcParams((prev) => applyCalcParamPatch(prev, patch))
  }, [])

  const resetParamsToPit = useCallback(() => setCalcParams(resetCalcParams()), [])
  const toggleSidebarCollapsed = useCallback(() => setSidebarCollapsed((c) => !c), [])
  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), [])
  const toggleLocale = useCallback(() => setLocale((l) => (l === "id" ? "en" : "id")), [])
  const openGlossary = useCallback((key: string) => setGlossaryKey(key), [])
  const closeGlossary = useCallback(() => setGlossaryKey(null), [])
  const openPillarProvenance = useCallback((block: string) => setProvenance({ kind: "pillar", block }), [])
  const openSeriesProvenance = useCallback((seriesId: string) => setProvenance({ kind: "series", seriesId }), [])
  const openCalculationReceipt = useCallback(
    (receipt: CalculationReceiptData) => {
      setGlossaryKey(null)
      setProvenance({ kind: "receipt", receipt })
    },
    []
  )
  const closeProvenance = useCallback(() => setProvenance(null), [])

  const value = useMemo<TerminalContextValue>(
    () => ({
      page, setPage, workspace: pageToLegacyWorkspace(page), setWorkspace, activeSymbol,
      setActiveSymbol, openAssetDeepDive, activeCatalogSeries, setActiveCatalogSeries,
      openCatalogSeries, sidebarCollapsed, toggleSidebarCollapsed, mobileSidebarOpen,
      setMobileSidebarOpen, healthDrawerOpen, setHealthDrawerOpen, customLabOpen, setCustomLabOpen,
      alertDrawerOpen, setAlertDrawerOpen, tourOpen, setTourOpen, tourDone, completeTour,
      replayTour, swingChecklist, toggleSwingChecklistItem, resetSwingChecklist, calcParams,
      selectPreset, updateCalcParams, resetParamsToPit, theme, toggleTheme, locale, toggleLocale,
      uiMode, setUiMode, watchlist, toggleWatchlistSymbol, savedPresets, saveCustomPreset,
      deleteCustomPreset, customFormulas, saveCustomFormula, deleteCustomFormula, timezone,
      setTimezone, glossaryKey, openGlossary, closeGlossary, provenance, openPillarProvenance,
      openSeriesProvenance, openCalculationReceipt, closeProvenance, commandOpen, setCommandOpen, syncFromPreferences
    }),
    [
      page, setPage, setWorkspace, activeSymbol, openAssetDeepDive, activeCatalogSeries,
      openCatalogSeries, sidebarCollapsed, toggleSidebarCollapsed, mobileSidebarOpen,
      healthDrawerOpen, customLabOpen, alertDrawerOpen, tourOpen, tourDone, completeTour,
      replayTour, swingChecklist, toggleSwingChecklistItem, resetSwingChecklist, calcParams,
      selectPreset, updateCalcParams, resetParamsToPit, theme, toggleTheme, locale, toggleLocale,
      uiMode, setUiMode, watchlist, toggleWatchlistSymbol, savedPresets, saveCustomPreset,
      deleteCustomPreset, customFormulas, saveCustomFormula, deleteCustomFormula, timezone,
      setTimezone, glossaryKey, openGlossary, closeGlossary, provenance, openPillarProvenance,
      openSeriesProvenance, openCalculationReceipt, closeProvenance, commandOpen, syncFromPreferences
    ]
  )

  return <TerminalContext.Provider value={value}>{children}</TerminalContext.Provider>
}

export function useTerminal() {
  const ctx = useContext(TerminalContext)
  if (!ctx) throw new Error("useTerminal must be used inside TerminalProvider")
  return ctx
}
