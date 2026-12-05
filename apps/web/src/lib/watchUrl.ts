export function getWatchUrl(path = ""): string {
  const configured = import.meta.env.VITE_WATCH_URL?.trim()
  const base =
    configured ||
    (typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
      ? `http://${window.location.hostname}:5174`
      : "https://watch.srikresna.tech")
  const normalizedBase = base.replace(/\/+$/, "")
  if (!path) return normalizedBase
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  return `${normalizedBase}${normalizedPath}`
}
