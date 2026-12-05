import { sanitizeCalcParams, type CalcParams, type WatchUiMode } from "@phark/shared"

export type LocaleCode = "id" | "en"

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

export const STORAGE_KEYS = {
  theme: "phark_watch_theme_v1",
  locale: "phark_watch_locale_v1",
  uiMode: "phark_watch_uimode_v1",
  watchlist: "phark_watch_watchlist_v1",
  savedPresets: "phark_custom_presets_v1",
  customFormulas: "phark_custom_formulas_v1",
  tourDone: "phark_watch_tour_done_v1",
  swingChecklist: "phark_watch_swing_checklist_v1",
  sidebarCollapsed: "phark_watch_sidebar_collapsed_v1",
  sidebarGroups: "phark_watch_sidebar_groups_v1"
} as const

export const DEFAULT_WATCHLIST: readonly string[] = [
  "XAUUSD",
  "XAGUSD",
  "EURUSD",
  "BTCUSD",
  "ETHUSD",
  "CL1"
]

function getStorageSafe(): Storage | null {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "SecurityError") return null
    return null
  }
}

export function safeReadStorage(key: string): string | null {
  const storage = getStorageSafe()
  if (!storage) return null
  try {
    return storage.getItem(key)
  } catch (err: unknown) {
    return err instanceof Error ? null : null
  }
}

export function writeStorage(key: string, value: string): boolean {
  const storage = getStorageSafe()
  if (!storage) return false
  try {
    storage.setItem(key, value)
    return true
  } catch (err: unknown) {
    return err instanceof Error ? false : false
  }
}

function safeParseJson(raw: string | null): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw) as unknown
  } catch (err: unknown) {
    return err instanceof SyntaxError ? null : null
  }
}

export function normalizeWatchlist(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_WATCHLIST]
  return Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === "string")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    )
  )
}

export function parseSwingChecklist(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const out: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "boolean") out[k] = v
  }
  return out
}

export function parseSavedPresets(raw: unknown): SavedCustomPreset[] {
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

export function parseCustomFormulas(raw: unknown): SavedCustomFormula[] {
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
      targetSymbol:
        typeof item.targetSymbol === "string" && item.targetSymbol.trim()
          ? item.targetSymbol.trim()
          : null,
      savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date().toISOString().slice(0, 10)
    }))
    .filter((item) => Boolean(item.name && item.expression))
}

export function readStoredTourDone(): boolean {
  return safeReadStorage(STORAGE_KEYS.tourDone) === "1"
}

export function readStoredSidebarCollapsed(): boolean {
  return safeReadStorage(STORAGE_KEYS.sidebarCollapsed) === "1"
}

export function readStoredSidebarGroups(): Record<string, boolean> | null {
  const parsed = safeParseJson(safeReadStorage(STORAGE_KEYS.sidebarGroups))
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
  const out: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === "boolean") out[k] = v
  }
  return out
}

export function readStoredSwingChecklist(): Record<string, boolean> {
  return parseSwingChecklist(safeParseJson(safeReadStorage(STORAGE_KEYS.swingChecklist)))
}

export function readStoredTheme(): "dark" | "light" {
  return safeReadStorage(STORAGE_KEYS.theme) === "light" ? "light" : "dark"
}

export function readStoredLocale(): LocaleCode {
  return safeReadStorage(STORAGE_KEYS.locale) === "en" ? "en" : "id"
}

export function readStoredUiMode(): WatchUiMode {
  return safeReadStorage(STORAGE_KEYS.uiMode) === "quant" ? "quant" : "beginner"
}

export function readStoredWatchlist(): string[] {
  const parsed = safeParseJson(safeReadStorage(STORAGE_KEYS.watchlist))
  return Array.isArray(parsed) ? normalizeWatchlist(parsed) : [...DEFAULT_WATCHLIST]
}

export function readStoredSavedPresets(): SavedCustomPreset[] {
  return parseSavedPresets(safeParseJson(safeReadStorage(STORAGE_KEYS.savedPresets)))
}

export function readStoredCustomFormulas(): SavedCustomFormula[] {
  return parseCustomFormulas(safeParseJson(safeReadStorage(STORAGE_KEYS.customFormulas)))
}
