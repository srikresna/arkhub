export function getResearchUrl(locale: "id" | "en" = "en", path = ""): string {
  const configured = import.meta.env.VITE_RESEARCH_URL?.trim()
  const base = (configured || "https://research.srikresna.tech").replace(/\/+$/, "")
  const cleanPath = path.replace(/^\/+/, "")
  if (locale === "id") {
    return cleanPath ? `${base}/id/${cleanPath}` : `${base}/id/`
  }
  return cleanPath ? `${base}/${cleanPath}` : `${base}/`
}
