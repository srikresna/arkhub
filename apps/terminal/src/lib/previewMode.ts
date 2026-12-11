export const PREVIEW_MODE_STORAGE_KEY = "phark_watch_preview_mode"
export const PREVIEW_MODE_EVENT = "phark:preview-mode-change"

export class PreviewModeError extends Error {
  readonly code = "PREVIEW_MODE_READ_ONLY"
  readonly status = 403

  constructor(message = "Live Desk Access Required") {
    super(message)
    this.name = "PreviewModeError"
  }
}

export interface PreviewLocationLike {
  readonly pathname?: string
  readonly search?: string
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage
  if (typeof window === "undefined") return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function resolveLocation(locationLike?: PreviewLocationLike | null): PreviewLocationLike | null {
  if (locationLike !== undefined) return locationLike
  if (typeof window === "undefined") return null
  return window.location
}

export function detectPreviewFromLocation(locationLike?: PreviewLocationLike | null): boolean {
  const loc = resolveLocation(locationLike)
  if (!loc) return false
  const pathname = (loc.pathname ?? "").toLowerCase()
  if (pathname === "/preview" || pathname.startsWith("/preview/")) {
    return true
  }
  const search = loc.search ?? ""
  if (!search) return false
  const params = new URLSearchParams(search)
  const val = params.get("preview")?.trim().toLowerCase()
  return val === "1" || val === "true"
}

function notifyPreviewChange(active: boolean): void {
  if (typeof window === "undefined") return
  try {
    window.dispatchEvent(new CustomEvent(PREVIEW_MODE_EVENT, { detail: { active } }))
  } catch {
    return
  }
}

export function isTerminalPreviewMode(
  storage?: StorageLike | null,
  locationLike?: PreviewLocationLike | null
): boolean {
  const store = resolveStorage(storage)
  if (detectPreviewFromLocation(locationLike)) {
    try {
      store?.setItem(PREVIEW_MODE_STORAGE_KEY, "1")
    } catch {
      return true
    }
    return true
  }
  try {
    return store?.getItem(PREVIEW_MODE_STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

export function enterPreviewMode(storage?: StorageLike | null): void {
  const store = resolveStorage(storage)
  try {
    store?.setItem(PREVIEW_MODE_STORAGE_KEY, "1")
  } catch {
    return
  }
  notifyPreviewChange(true)
}

export function exitPreviewMode(storage?: StorageLike | null): void {
  const store = resolveStorage(storage)
  try {
    store?.removeItem(PREVIEW_MODE_STORAGE_KEY)
  } catch {
    return
  }
  notifyPreviewChange(false)
}

export function stripPreviewFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl)
    parsed.searchParams.delete("preview")
    if (parsed.pathname === "/preview" || parsed.pathname.startsWith("/preview/")) {
      const rest = parsed.pathname.slice("/preview".length)
      parsed.pathname = rest.startsWith("/") && rest.length > 0 ? rest : "/"
    }
    return parsed.toString()
  } catch {
    return rawUrl
  }
}

export function rewriteWatchUrlForPreview(
  url: string,
  previewActive = isTerminalPreviewMode()
): string {
  if (!previewActive) return url
  if (!url.startsWith("/api/watch/")) return url
  if (url.startsWith("/api/watch/preview/")) return url
  return `/api/watch/preview/${url.slice("/api/watch/".length)}`
}

if (typeof window !== "undefined") {
  isTerminalPreviewMode()
}
