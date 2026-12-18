import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, TelegramLogo } from "@phosphor-icons/react"
import type { Locale, ThemeMode } from "@phark/shared"
import { createQuestsApi } from "../lib/api/quests"
import { BrandMark } from "../components/BrandMark"
import { Button, EmptyState, ErrorState, SkeletonRows } from "../components/ui/Primitives"
import { QuestPlayWorkspace } from "../components/quest/QuestPlayWorkspace"
import { parseTmaUrlFallback } from "../components/quest/questFlowState"

const TELEGRAM_WEBAPP_SCRIPT_SRC = "https://telegram.org/js/telegram-web-app.js"
const TELEGRAM_SCRIPT_TIMEOUT_MS = 2500

interface TelegramWebAppInstance {
  initData?: string
  initDataUnsafe?: {
    start_param?: string
    user?: {
      id?: number
      username?: string
      first_name?: string
      language_code?: string
    }
  }
  colorScheme?: "light" | "dark"
  ready?: () => void
  expand?: () => void
}

let telegramScriptPromise: Promise<void> | null = null

function getTelegramWebApp(): TelegramWebAppInstance | null {
  if (typeof window === "undefined") return null
  const tg = (window as unknown as { Telegram?: { WebApp?: TelegramWebAppInstance } }).Telegram
  return tg?.WebApp ?? null
}

function loadTelegramWebAppScript(): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve()
  }
  if (getTelegramWebApp()) {
    return Promise.resolve()
  }
  if (telegramScriptPromise) {
    return telegramScriptPromise
  }

  telegramScriptPromise = new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(finish, TELEGRAM_SCRIPT_TIMEOUT_MS)

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TELEGRAM_WEBAPP_SCRIPT_SRC}"]`
    )
    if (existing) {
      if (getTelegramWebApp()) {
        finish()
        return
      }
      existing.addEventListener("load", finish, { once: true })
      existing.addEventListener("error", finish, { once: true })
      return
    }

    const script = document.createElement("script")
    script.src = TELEGRAM_WEBAPP_SCRIPT_SRC
    script.async = true
    script.addEventListener("load", finish, { once: true })
    script.addEventListener("error", finish, { once: true })
    document.head.appendChild(script)
  })

  return telegramScriptPromise
}

export function TmaQuestPage() {
  const { slug: routeSlug } = useParams<{ slug?: string }>()
  const [searchParams] = useSearchParams()
  const [notice, setNotice] = useState<string | null>(null)
  const [tgWebApp, setTgWebApp] = useState<TelegramWebAppInstance | null>(() => getTelegramWebApp())
  const [sdkReady, setSdkReady] = useState<boolean>(() => Boolean(getTelegramWebApp()))

  useEffect(() => {
    let cancelled = false
    if (getTelegramWebApp()) {
      setTgWebApp(getTelegramWebApp())
      setSdkReady(true)
      return
    }
    void loadTelegramWebAppScript().then(() => {
      if (cancelled) return
      setTgWebApp(getTelegramWebApp())
      setSdkReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const urlFallback = useMemo(() => {
    if (typeof window === "undefined") {
      return { initData: "", startParam: null }
    }
    return parseTmaUrlFallback(window.location.hash, window.location.search)
  }, [searchParams])

  const tmaInitData = tgWebApp?.initData?.trim() || urlFallback.initData

  useEffect(() => {
    tgWebApp?.ready?.()
    tgWebApp?.expand?.()
  }, [tgWebApp])

  const theme: ThemeMode = useMemo(() => {
    const qTheme = searchParams.get("theme")
    if (qTheme === "light" || qTheme === "dark") return qTheme
    return tgWebApp?.colorScheme === "light" ? "light" : "dark"
  }, [searchParams, tgWebApp])

  const locale: Locale = useMemo(() => {
    const qLang = searchParams.get("lang")
    if (qLang === "en" || qLang === "id") return qLang
    const tgLang = tgWebApp?.initDataUnsafe?.user?.language_code?.toLowerCase() ?? ""
    return tgLang.startsWith("id") ? "id" : "en"
  }, [searchParams, tgWebApp])

  const isId = locale === "id"

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.lang = locale
  }, [theme, locale])

  const tmaApi = useMemo(
    () => createQuestsApi({ mode: "tma", tmaInitData }),
    [tmaInitData]
  )

  const explicitSlug = useMemo(() => {
    const fromRoute = routeSlug?.trim()
    if (fromRoute) return fromRoute
    const fromQuery = searchParams.get("slug")?.trim()
    if (fromQuery) return fromQuery
    const fromStartParam =
      tgWebApp?.initDataUnsafe?.start_param?.trim() ||
      urlFallback.startParam ||
      searchParams.get("tgWebAppStartParam")?.trim()
    if (fromStartParam) return fromStartParam
    return null
  }, [routeSlug, searchParams, tgWebApp, urlFallback.startParam])

  const publicListQuery = useQuery({
    queryKey: ["quests-public", "tma"],
    queryFn: () => tmaApi.listPublic(),
    enabled: Boolean(tmaInitData) && !explicitSlug,
    staleTime: 30_000
  })

  const resolvedSlug = explicitSlug ?? publicListQuery.data?.daily?.slug ?? null

  const handleNotify = useCallback((message: string) => {
    setNotice(message)
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev))
    }, 3600)
  }, [])

  if (!tmaInitData && !sdkReady) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
        <div className="mx-auto w-full max-w-2xl px-3 py-6">
          <SkeletonRows
            rows={5}
            label={isId ? "Menyiapkan Telegram Mini App..." : "Initializing Telegram Mini App..."}
          />
        </div>
      </div>
    )
  }

  if (!tmaInitData) {
    const webHref = explicitSlug ? `/q/${encodeURIComponent(explicitSlug)}` : "/q"
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4 py-8 text-[var(--ink-primary)]">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
            <TelegramLogo size={24} weight="fill" aria-hidden="true" />
          </div>
          <div className="mt-4 flex justify-center">
            <BrandMark variant="wordmark" theme={theme} className="h-5 w-auto" />
          </div>
          <h1 className="phark-heading-sans mt-4 text-lg font-semibold text-[var(--ink-primary)]">
            {isId ? "Buka di Telegram Mini App" : "Open Inside Telegram Mini App"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {isId
              ? "Halaman ini memerlukan konteks Telegram WebApp (initData) untuk autentikasi otomatis. Kamu tetap bisa memainkan quest melalui versi web publik."
              : "This Mini App view requires Telegram WebApp initData for automatic authentication. You can still play the quest in the public web arena."}
          </p>
          <div className="mt-5 flex justify-center">
            <Button asChild size="sm">
              <Link to={webHref}>
                <span>{isId ? "Buka Versi Web" : "Open Web Quest"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <div className="mx-auto w-full max-w-2xl space-y-3 px-3 py-4">
        {notice ? (
          <div
            role="status"
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-primary)]"
          >
            {notice}
          </div>
        ) : null}

        {!explicitSlug && publicListQuery.isLoading ? (
          <SkeletonRows rows={5} label={isId ? "Memuat quest..." : "Loading quest..."} />
        ) : !explicitSlug && publicListQuery.isError ? (
          <ErrorState
            message={
              isId ? "Gagal memuat Daily Quest aktif." : "Failed to load active Daily Quest."
            }
            onRetry={() => publicListQuery.refetch()}
            retryLabel={isId ? "Coba Lagi" : "Retry"}
          />
        ) : !resolvedSlug ? (
          <EmptyState
            title={isId ? "Belum Ada Daily Quest Aktif" : "No Active Daily Quest"}
            description={
              isId
                ? "Daily Quest hari ini belum dipublikasikan."
                : "Today's Daily Quest has not been published yet."
            }
          />
        ) : (
          <QuestPlayWorkspace
            slug={resolvedSlug}
            apiClient={tmaApi}
            mode="tma"
            sourceSurface="tma"
            theme={theme}
            locale={locale}
            isAuthenticated={false}
            compact
            onNotify={handleNotify}
          />
        )}
      </div>
    </div>
  )
}
