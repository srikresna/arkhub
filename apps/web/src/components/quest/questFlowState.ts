export type QuestTfKey = "htf" | "mtf" | "ltf"

export interface TfDwellState {
  activeTf: QuestTfKey
  enteredAtMs: number
  viewed: QuestTfKey[]
}

export const TF_DWELL_THRESHOLD_MS = 2000

export function createInitialTfDwellState(
  initialTf: QuestTfKey = "htf",
  nowMs: number = Date.now()
): TfDwellState {
  return {
    activeTf: initialTf,
    enteredAtMs: nowMs,
    viewed: []
  }
}

export function recordTfDwell(
  state: TfDwellState,
  nextTf: QuestTfKey,
  nowMs: number
): TfDwellState {
  const dwelledEnough = nowMs - state.enteredAtMs >= TF_DWELL_THRESHOLD_MS
  const nextViewed =
    dwelledEnough && !state.viewed.includes(state.activeTf)
      ? [...state.viewed, state.activeTf]
      : state.viewed

  if (nextTf === state.activeTf) {
    if (nextViewed === state.viewed) {
      return state
    }
    return {
      ...state,
      viewed: nextViewed
    }
  }

  return {
    activeTf: nextTf,
    enteredAtMs: nowMs,
    viewed: nextViewed
  }
}

export function finalizeTfDwell(state: TfDwellState, nowMs: number): QuestTfKey[] {
  const dwelledEnough = nowMs - state.enteredAtMs >= TF_DWELL_THRESHOLD_MS
  if (dwelledEnough && !state.viewed.includes(state.activeTf)) {
    return [...state.viewed, state.activeTf]
  }
  return [...state.viewed]
}

export function formatSignedR(simulatedR: number): string {
  if (!Number.isFinite(simulatedR)) return "0.0R"
  const rounded = Number(simulatedR.toFixed(2))
  if (Object.is(rounded, -0) || rounded === 0) return "0.0R"
  const absStr = Number.isInteger(rounded)
    ? Math.abs(rounded).toFixed(1)
    : String(Math.abs(rounded))
  return `${rounded > 0 ? "+" : "-"}${absStr}R`
}

export function buildSpoilerFreeShareText(input: {
  questLabel: string
  slug: string
  attemptId?: string
  simulatedR: number
  processScore: number
  timeframesCount: number
  questStreak?: number | null
  origin: string
}): string {
  const cleanOrigin = input.origin.replace(/\/+$/, "")
  const safeSlug = encodeURIComponent(input.slug.trim())
  const cleanAttemptId = input.attemptId?.trim()
  const url = cleanAttemptId
    ? `${cleanOrigin}/q/${safeSlug}?r=${encodeURIComponent(cleanAttemptId)}`
    : `${cleanOrigin}/q/${safeSlug}`
  const rText = formatSignedR(input.simulatedR)
  const clampedTf = Math.max(0, Math.min(3, Math.trunc(input.timeframesCount)))
  const streakPart =
    typeof input.questStreak === "number" && input.questStreak > 0
      ? ` · Streak ${Math.trunc(input.questStreak)}d`
      : ""

  return [
    `ΦARK Chart Quest — ${input.questLabel.trim()}`,
    `Result ${rText} · Process ${Math.round(input.processScore)}/50 · MTF ${clampedTf}/3${streakPart}`,
    `Read the blind chart: ${url}`
  ].join("\n")
}

export function buildEmbedIframeSnippet(
  origin: string,
  slug: string,
  theme?: "dark" | "light"
): string {
  const cleanOrigin = origin.replace(/\/+$/, "")
  const safeSlug = encodeURIComponent(slug.trim())
  const themeQuery = theme ? `?theme=${theme}` : ""
  const src = `${cleanOrigin}/embed/q/${safeSlug}${themeQuery}`
  return `<iframe src="${src}" width="100%" height="760" loading="lazy" title="ΦARK Daily Chart Quest" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" style="border:0;border-radius:16px;overflow:hidden;"></iframe>`
}

export function shouldInstantReveal(prefersReducedMotion: boolean): boolean {
  return Boolean(prefersReducedMotion)
}

export function parseTmaUrlFallback(
  hash: string,
  search: string
): { initData: string; startParam: string | null } {
  const cleanHash = hash.startsWith("#") ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(cleanHash)
  const searchParams = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  const initData =
    hashParams.get("tgWebAppData")?.trim() ||
    searchParams.get("tgWebAppData")?.trim() ||
    ""
  const initDataStartParam = initData
    ? new URLSearchParams(initData).get("start_param")?.trim() || null
    : null
  const startParam =
    searchParams.get("tgWebAppStartParam")?.trim() ||
    hashParams.get("tgWebAppStartParam")?.trim() ||
    initDataStartParam ||
    null
  return { initData, startParam }
}

export function extractQuestSlugFromReturnTo(returnTo: string | null): string | null {
  if (!returnTo) return null
  const trimmed = returnTo.trim()
  if (!trimmed) return null
  let pathname = trimmed
  if (!trimmed.startsWith("/")) {
    try {
      pathname = new URL(trimmed).pathname
    } catch {
      return null
    }
  } else {
    pathname = trimmed.split("?")[0]?.split("#")[0] ?? ""
  }
  const match = /^\/q\/([^/?#]+)$/.exec(pathname)
  if (!match || !match[1]) return null
  try {
    const decoded = decodeURIComponent(match[1]).trim()
    return decoded.length > 0 ? decoded : null
  } catch {
    return match[1].trim() || null
  }
}
