import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { WatchTimezone, WatchUiMode, WatchUserPreferencesDto } from "@phark/shared"
import { watchApi } from "@/lib/api"

export type WorkspaceId = "MACRO" | "DESK" | "FLOW" | "INTEL" | "AUDIT"
export type LocaleCode = "id" | "en"
export type ProvenanceTarget =
  | { readonly kind: "pillar"; readonly block: string }
  | { readonly kind: "series"; readonly seriesId: string }
  | null

interface TerminalContextValue {
  readonly workspace: WorkspaceId
  readonly setWorkspace: (ws: WorkspaceId) => void
  readonly activeSymbol: string
  readonly setActiveSymbol: (sym: string) => void
  readonly theme: "dark" | "light"
  readonly toggleTheme: () => void
  readonly locale: LocaleCode
  readonly toggleLocale: () => void
  readonly uiMode: WatchUiMode
  readonly setUiMode: (mode: WatchUiMode) => void
  readonly timezone: WatchTimezone
  readonly setTimezone: (tz: WatchTimezone) => void
  readonly cfdOffsets: Readonly<Record<string, number>>
  readonly setCfdOffset: (symbol: string, offset: number) => void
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

export function TerminalProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient()
  const [workspace, setWorkspace] = useState<WorkspaceId>("DESK")
  const [activeSymbol, setActiveSymbol] = useState<string>("XAUUSD")
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  const [locale, setLocale] = useState<LocaleCode>("id")
  const [uiMode, setUiModeState] = useState<WatchUiMode>("beginner")
  const [timezone, setTimezoneState] = useState<WatchTimezone>("WIB")
  const [cfdOffsets, setCfdOffsets] = useState<Record<string, number>>({})
  const [glossaryKey, setGlossaryKey] = useState<string | null>(null)
  const [provenance, setProvenance] = useState<ProvenanceTarget>(null)
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", theme === "dark")
  }, [theme])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
      } else if (e.key === "Escape") {
        setCommandOpen(false)
        setGlossaryKey(null)
        setProvenance(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const prefMutation = useMutation({
    mutationFn: watchApi.updatePreferences,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "bootstrap"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "asset"] })
    }
  })

  const syncFromPreferences = useCallback((prefs: WatchUserPreferencesDto) => {
    setUiModeState(prefs.uiMode)
    setTimezoneState(prefs.timezone)
    setCfdOffsets({ ...prefs.cfdOffsets })
  }, [])

  const setUiMode = useCallback(
    (mode: WatchUiMode) => {
      setUiModeState(mode)
      prefMutation.mutate({ uiMode: mode })
    },
    [prefMutation]
  )

  const setTimezone = useCallback(
    (tz: WatchTimezone) => {
      setTimezoneState(tz)
      prefMutation.mutate({ timezone: tz })
    },
    [prefMutation]
  )

  const setCfdOffset = useCallback(
    (symbol: string, offset: number) => {
      const sym = symbol.toUpperCase()
      const next = { ...cfdOffsets, [sym]: offset }
      if (offset === 0) delete next[sym]
      setCfdOffsets(next)
      prefMutation.mutate({ cfdOffsets: next })
    },
    [cfdOffsets, prefMutation]
  )

  const value = useMemo<TerminalContextValue>(
    () => ({
      workspace,
      setWorkspace,
      activeSymbol,
      setActiveSymbol,
      theme,
      toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
      locale,
      toggleLocale: () => setLocale((l) => (l === "id" ? "en" : "id")),
      uiMode,
      setUiMode,
      timezone,
      setTimezone,
      cfdOffsets,
      setCfdOffset,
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
      workspace,
      activeSymbol,
      theme,
      locale,
      uiMode,
      setUiMode,
      timezone,
      setTimezone,
      cfdOffsets,
      setCfdOffset,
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
