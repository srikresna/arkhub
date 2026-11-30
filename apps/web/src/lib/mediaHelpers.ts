export function getEmbedVideoUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl)
    const host = parsed.hostname.replace(/^www\./, "")

    if (host === "youtube.com" || host === "m.youtube.com") {
      const vid = parsed.searchParams.get("v")
      if (vid) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}`
      const parts = parsed.pathname.split("/").filter(Boolean)
      if ((parts[0] === "embed" || parts[0] === "live" || parts[0] === "shorts") && parts[1]) {
        return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(parts[1])}`
      }
    }

    if (host === "youtu.be") {
      const vid = parsed.pathname.replace("/", "").trim()
      if (vid) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}`
    }

    if (host === "vimeo.com") {
      const vid = parsed.pathname.split("/").filter(Boolean)[0]
      if (vid && /^\d+$/.test(vid)) {
        return `https://player.vimeo.com/video/${vid}`
      }
    }
  } catch {
    return null
  }
  return null
}
