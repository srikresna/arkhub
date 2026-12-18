import { useEffect, useRef, useState } from "react"
import type { Locale, ThemeMode } from "@phark/shared"
import { cn } from "@/lib/utils"

interface TurnstileRenderOptions {
  sitekey: string
  theme?: "light" | "dark" | "auto"
  callback?: (token: string) => void
  "expired-callback"?: () => void
  "error-callback"?: () => void
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  reset: (widgetId?: string) => void
  remove: (widgetId?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
const TURNSTILE_SCRIPT_TIMEOUT_MS = 8000

let turnstileScriptPromise: Promise<TurnstileApi | null> | null = null

function loadTurnstileScript(): Promise<TurnstileApi | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve(null)
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise
  }

  turnstileScriptPromise = new Promise<TurnstileApi | null>((resolve) => {
    let settled = false
    const finish = (api: TurnstileApi | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      if (!api) {
        turnstileScriptPromise = null
      }
      resolve(api)
    }

    const timer = window.setTimeout(() => {
      finish(window.turnstile ?? null)
    }, TURNSTILE_SCRIPT_TIMEOUT_MS)

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`
    )
    if (existing) {
      if (window.turnstile) {
        finish(window.turnstile)
        return
      }
      existing.addEventListener("load", () => finish(window.turnstile ?? null), { once: true })
      existing.addEventListener("error", () => finish(null), { once: true })
      return
    }

    const script = document.createElement("script")
    script.src = TURNSTILE_SCRIPT_SRC
    script.async = true
    script.defer = true
    script.addEventListener("load", () => finish(window.turnstile ?? null), { once: true })
    script.addEventListener("error", () => finish(null), { once: true })
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

export interface TurnstileChallengeProps {
  siteKey: string
  theme: ThemeMode
  locale: Locale
  resetKey?: number
  onToken: (token: string | null) => void
  className?: string
}

export function TurnstileChallenge({
  siteKey,
  theme,
  locale,
  resetKey = 0,
  onToken,
  className
}: TurnstileChallengeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const isId = locale === "id"

  useEffect(() => {
    let cancelled = false
    onTokenRef.current(null)
    setStatus("loading")

    void loadTurnstileScript().then((api) => {
      if (cancelled) return
      const container = containerRef.current
      if (!api || !container) {
        setStatus("error")
        onTokenRef.current(null)
        return
      }

      if (widgetIdRef.current) {
        try {
          api.remove(widgetIdRef.current)
        } catch {
          widgetIdRef.current = null
        }
        widgetIdRef.current = null
      }

      try {
        widgetIdRef.current = api.render(container, {
          sitekey: siteKey,
          theme: theme === "light" ? "light" : "dark",
          callback: (token: string) => {
            onTokenRef.current(token)
          },
          "expired-callback": () => {
            onTokenRef.current(null)
          },
          "error-callback": () => {
            onTokenRef.current(null)
          }
        })
        setStatus("ready")
      } catch {
        setStatus("error")
        onTokenRef.current(null)
      }
    })

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          return
        }
      }
      widgetIdRef.current = null
    }
  }, [siteKey, theme])

  useEffect(() => {
    if (resetKey <= 0) return
    onTokenRef.current(null)
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current)
      } catch {
        return
      }
    }
  }, [resetKey])

  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3",
        className
      )}
    >
      <div ref={containerRef} className="flex min-h-[65px] items-center justify-center" />
      {status === "loading" ? (
        <p className="mt-1.5 text-center text-[11px] text-[var(--ink-muted)]">
          {isId ? "Memuat verifikasi keamanan..." : "Loading security verification..."}
        </p>
      ) : status === "error" ? (
        <p className="mt-1.5 text-center text-[11px] text-[var(--semantic-loss)]">
          {isId
            ? "Verifikasi keamanan gagal dimuat. Muat ulang halaman untuk mencoba lagi."
            : "Security verification failed to load. Reload the page to try again."}
        </p>
      ) : null}
    </div>
  )
}
