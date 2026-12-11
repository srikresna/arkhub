import { ArrowSquareOut, ClockCounterClockwise } from "@phosphor-icons/react"
import type { LocaleCode } from "@/context/TerminalContext"
import { exitPreviewMode, stripPreviewFromUrl } from "@/lib/previewMode"
import { Button } from "@/components/ui/button"

interface PreviewModeBannerProps {
  readonly locale: LocaleCode
  readonly buildLoginUrl: (currentUrl?: string) => string
}

export function PreviewModeBanner({ locale, buildLoginUrl }: PreviewModeBannerProps) {
  const isId = locale === "id"

  const handleSignIn = () => {
    exitPreviewMode()
    const liveUrl =
      typeof window !== "undefined" ? stripPreviewFromUrl(window.location.href) : undefined
    window.location.assign(buildLoginUrl(liveUrl))
  }

  return (
    <div
      role="region"
      aria-label={isId ? "Banner pratinjau interaktif" : "Interactive preview banner"}
      className="w-full max-w-full overflow-x-clip border-b border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)] text-[var(--ink-primary)]"
    >
      <div className="mx-auto flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-1.5 text-xs sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ClockCounterClockwise
            size={14}
            className="shrink-0 text-[var(--accent-phi)]"
            aria-hidden="true"
          />
          <p className="min-w-0 leading-snug text-[var(--ink-primary)]">
            <span className="font-semibold">
              {isId ? "Pratinjau Interaktif" : "Interactive Preview"}
            </span>
            <span className="mx-1.5 text-[var(--ink-muted)]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num text-[11px] font-medium text-[var(--ink-secondary)]">
              {isId ? "Dataset Historis (Tertunda 45H)" : "Historical Dataset (45D Delayed)"}
            </span>
            <span className="hidden text-[var(--ink-secondary)] sm:inline">
              {isId
                ? " — Masuk untuk Akses Desk Live"
                : " — Sign in for Live EOD & Intraday Desk"}
            </span>
          </p>
        </div>

        <Button
          type="button"
          size="xs"
          variant="phi"
          onClick={handleSignIn}
          className="shrink-0 gap-1"
        >
          <span>{isId ? "Masuk" : "Sign In"}</span>
          <ArrowSquareOut size={12} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
