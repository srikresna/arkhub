import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { ArrowSquareOut } from "@phosphor-icons/react"
import type { Locale, ThemeMode } from "@phark/shared"
import { createQuestsApi, type QuestSubmitResponse } from "../lib/api/quests"
import { BrandMark } from "../components/BrandMark"
import { QuestPlayWorkspace } from "../components/quest/QuestPlayWorkspace"

function resolveEmbedHost(): string | null {
  try {
    if (typeof document === "undefined" || !document.referrer) return null
    const parsed = new URL(document.referrer)
    return parsed.hostname || null
  } catch {
    return null
  }
}

export function EmbedQuestPage() {
  const { slug = "" } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const lastHeightRef = useRef<number>(0)
  const [notice, setNotice] = useState<{ message: string; tone: "success" | "error" | "info" } | null>(
    null
  )

  const theme: ThemeMode = searchParams.get("theme") === "light" ? "light" : "dark"
  const locale: Locale = searchParams.get("lang") === "en" ? "en" : "id"
  const utmSource = searchParams.get("utm_source")?.trim() || null
  const isId = locale === "id"

  const embedApi = useMemo(() => createQuestsApi({ mode: "embed" }), [])
  const embedHost = useMemo(() => resolveEmbedHost(), [])

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.lang = locale
  }, [theme, locale])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof window === "undefined" || window.parent === window) return

    const postHeight = () => {
      const nextHeight = Math.ceil(el.getBoundingClientRect().height)
      if (nextHeight <= 0 || nextHeight === lastHeightRef.current) return
      lastHeightRef.current = nextHeight
      window.parent.postMessage(
        {
          source: "phark-quest",
          type: "resize",
          height: nextHeight
        },
        "*"
      )
    }

    postHeight()
    const observer = new ResizeObserver(() => {
      postHeight()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const handleSubmitted = useCallback(
    (res: QuestSubmitResponse) => {
      if (typeof window !== "undefined" && window.parent !== window) {
        window.parent.postMessage(
          {
            source: "phark-quest",
            type: "completed",
            slug,
            processScore: res.attempt.processScore
          },
          "*"
        )
      }
    },
    [slug]
  )

  const handleNotify = useCallback(
    (message: string, tone: "success" | "error" | "info" = "info") => {
      setNotice({ message, tone })
      window.setTimeout(() => {
        setNotice((prev) => (prev?.message === message ? null : prev))
      }, 3600)
    },
    []
  )

  const openFullUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/q/${encodeURIComponent(slug)}`
      : `/q/${encodeURIComponent(slug)}`

  return (
    <div
      ref={rootRef}
      className="w-full bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
    >
      <div className="mx-auto w-full max-w-[540px] space-y-3 px-3 py-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
          <div className="flex items-center gap-2">
            <BrandMark variant="mark" theme={theme} className="h-5 w-5 shrink-0" />
            <span className="font-mono-num text-[11px] font-semibold tracking-[0.1em] text-[var(--accent-phi)] uppercase">
              ΦARK Daily Quest
            </span>
          </div>
          <a
            href={openFullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <span>{isId ? "Buka Penuh" : "Full View"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>

        {notice ? (
          <div
            role="status"
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)]"
          >
            {notice.message}
          </div>
        ) : null}

        <QuestPlayWorkspace
          slug={slug}
          apiClient={embedApi}
          mode="embed"
          sourceSurface="embed"
          theme={theme}
          locale={locale}
          isAuthenticated={false}
          compact
          embedHost={embedHost}
          utmSource={utmSource}
          onSubmitted={handleSubmitted}
          onNotify={handleNotify}
        />
      </div>
    </div>
  )
}
