import {
  sanitizeCalcParams,
  type CalcParams,
  type PresetId,
  type WatchTimezone,
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"
import type { PageId, WorkspaceId } from "@/lib/navigation"
import type { CalculationReceiptData } from "@/lib/auditReceipts"
import {
  normalizeWatchlist,
  parseCustomFormulas,
  parseSavedPresets,
  parseSwingChecklist,
  type LocaleCode,
  type SavedCustomFormula,
  type SavedCustomPreset
} from "./terminalStorage"

export type ProvenanceTarget =
  | { readonly kind: "pillar"; readonly block: string }
  | { readonly kind: "series"; readonly seriesId: string }
  | { readonly kind: "receipt"; readonly receipt: CalculationReceiptData }
  | null

export interface TerminalContextValue {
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
  readonly openCalculationReceipt: (receipt: CalculationReceiptData) => void
  readonly closeProvenance: () => void
  readonly commandOpen: boolean
  readonly setCommandOpen: (open: boolean) => void
  readonly syncFromPreferences: (prefs: WatchUserPreferencesDto) => void
}

export interface ReconciledPreferencesResult {
  readonly timezone: WatchTimezone
  readonly uiMode?: WatchUiMode
  readonly watchlist?: string[]
  readonly tourDone?: boolean
  readonly swingChecklist?: Record<string, boolean>
  readonly savedPresets?: SavedCustomPreset[]
  readonly customFormulas?: SavedCustomFormula[]
  readonly mergedLayout: Record<string, unknown>
  readonly needsLayoutBackfill: boolean
}

export function reconcileRemotePreferences(
  prefs: WatchUserPreferencesDto,
  localState: {
    readonly hasSyncedBefore: boolean
    readonly savedPresets: readonly SavedCustomPreset[]
    readonly customFormulas: readonly SavedCustomFormula[]
  }
): ReconciledPreferencesResult {
  const nextLayout: Record<string, unknown> =
    prefs.layout && typeof prefs.layout === "object" ? { ...prefs.layout } : {}
  let mergedLayout: Record<string, unknown> = nextLayout
  let needsLayoutBackfill = false

  const uiMode =
    prefs.uiMode === "beginner" || prefs.uiMode === "quant" ? prefs.uiMode : undefined
  const watchlist = Array.isArray(prefs.watchlist) ? normalizeWatchlist(prefs.watchlist) : undefined
  const tourDone = typeof nextLayout.tourDone === "boolean" ? nextLayout.tourDone : undefined
  const swingChecklist =
    nextLayout.swingChecklist && typeof nextLayout.swingChecklist === "object"
      ? parseSwingChecklist(nextLayout.swingChecklist)
      : undefined

  let savedPresets: SavedCustomPreset[] | undefined
  const remotePresets = parseSavedPresets(nextLayout.savedPresets)
  if (remotePresets.length > 0) {
    savedPresets = remotePresets
  } else if (!localState.hasSyncedBefore && localState.savedPresets.length > 0) {
    mergedLayout = { ...mergedLayout, savedPresets: [...localState.savedPresets] }
    needsLayoutBackfill = true
  } else if (Array.isArray(nextLayout.savedPresets)) {
    savedPresets = []
  }

  let customFormulas: SavedCustomFormula[] | undefined
  const remoteFormulas = parseCustomFormulas(nextLayout.customFormulas)
  if (remoteFormulas.length > 0) {
    customFormulas = remoteFormulas
  } else if (!localState.hasSyncedBefore && localState.customFormulas.length > 0) {
    mergedLayout = { ...mergedLayout, customFormulas: [...localState.customFormulas] }
    needsLayoutBackfill = true
  } else if (Array.isArray(nextLayout.customFormulas)) {
    customFormulas = []
  }

  return {
    timezone: prefs.timezone,
    uiMode,
    watchlist,
    tourDone,
    swingChecklist,
    savedPresets,
    customFormulas,
    mergedLayout,
    needsLayoutBackfill
  }
}

export function createSavedPresetItem(name: string, params: CalcParams): SavedCustomPreset | null {
  const trimmed = name.trim()
  if (!trimmed) return null
  return {
    id: `${Date.now()}`,
    name: trimmed,
    savedAt: new Date().toISOString().slice(0, 10),
    params: sanitizeCalcParams({ ...params, presetId: "custom" })
  }
}

export function createSavedFormulaItem(
  name: string,
  expression: string,
  targetSymbol?: string | null
): SavedCustomFormula | null {
  const cleanName = name.trim()
  const cleanExpr = expression.trim()
  if (!cleanName || !cleanExpr) return null
  return {
    id: `${Date.now()}`,
    name: cleanName,
    expression: cleanExpr,
    targetSymbol: targetSymbol?.trim() ? targetSymbol.trim().toUpperCase() : null,
    savedAt: new Date().toISOString().slice(0, 10)
  }
}
