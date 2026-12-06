import {
  getPresetParams,
  parseParamsFromQuery,
  resetCalcParams,
  sanitizeCalcParams,
  serializeParamsToQuery,
  type CalcParams,
  type PresetId
} from "@phark/shared"
import { ALL_NAV_ITEMS, LEGACY_PAGE_ALIASES, type PageId, type WorkspaceId } from "@/lib/navigation"

export const VALID_PAGE_IDS = new Set<string>(ALL_NAV_ITEMS.map((item) => item.id))

export function pageToLegacyWorkspace(page: PageId): WorkspaceId {
  if (page === "asset_deepdive") return "IMPACT"
  if (page.startsWith("flow_")) return "FLOW"
  if (page.startsWith("events_")) return "INTEL"
  return "MACRO"
}

export function parsePageFromSearch(search: string): PageId {
  const raw = new URLSearchParams(search).get("page")?.trim()
  if (raw) {
    const aliased = LEGACY_PAGE_ALIASES[raw] ?? LEGACY_PAGE_ALIASES[raw.toLowerCase()]
    if (aliased) return aliased
    if (VALID_PAGE_IDS.has(raw)) {
      return raw as PageId
    }
  }
  return "overview"
}

export function parseSymbolFromSearch(search: string): string {
  const raw = new URLSearchParams(search).get("symbol")?.trim().toUpperCase()
  return raw || "XAUUSD"
}

export function readInitialCalcParams(): CalcParams {
  if (typeof window === "undefined") return resetCalcParams()
  return parseParamsFromQuery(window.location.search)
}

export function buildTerminalSearch(page: PageId, activeSymbol: string, calcParams: CalcParams): string {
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

export function resolvePresetParams(prev: CalcParams, presetId: PresetId): CalcParams {
  if (presetId === "custom") {
    return sanitizeCalcParams({ ...prev, presetId: "custom" })
  }
  return getPresetParams(presetId)
}

export function applyCalcParamPatch(prev: CalcParams, patch: Partial<CalcParams>): CalcParams {
  return sanitizeCalcParams({
    ...prev,
    ...patch,
    presetId: patch.presetId ?? "custom"
  })
}
