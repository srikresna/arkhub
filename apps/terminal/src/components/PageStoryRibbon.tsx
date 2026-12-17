import { useState } from "react"
import { ArrowRight, BookOpen, CaretDown, CaretUp, Compass } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { getPageStoryGuide, type ProTrackId } from "@/lib/pageStoryGuide"
import { requestOpenProPlaybook } from "@/lib/proPlaybookData"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const STORAGE_KEY = "phark_watch_story_ribbon_collapsed"

function readInitialCollapsed(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

export interface PageStoryRibbonProps {
  readonly onOpenProTrack?: (trackId: ProTrackId) => void
}

export function PageStoryRibbon({ onOpenProTrack }: PageStoryRibbonProps = {}) {
  const { page, locale, uiMode, setPage } = useTerminal()
  const isId = locale === "id"
  const guide = getPageStoryGuide(page)
  const [collapsed, setCollapsed] = useState<boolean>(readInitialCollapsed)

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0")
      } catch {
        return next
      }
      return next
    })
  }

  const steps = isId ? guide.readOrderId : guide.readOrderEn

  return (
    <section
      aria-label={isId ? "Panduan membaca halaman ini" : "How to read this page"}
      className="mb-4 rounded-[6px] border border-border bg-card/90"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <BookOpen size={14} className="shrink-0 text-[var(--accent-phi)]" />
          <span className="font-mono-num shrink-0 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
            {isId ? "Panduan Halaman" : "Page Guide"}
          </span>
          <Badge variant="outline" className="shrink-0">
            {isId ? guide.cadenceId : guide.cadenceEn}
          </Badge>
          <p className={cn("min-w-0 text-[11px] text-[var(--ink-secondary)]", collapsed && "truncate")}>
            {isId ? guide.roleId : guide.roleEn}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {uiMode === "quant" && (
            <Button
              variant="phi"
              size="xs"
              onClick={() => {
                if (onOpenProTrack) onOpenProTrack(guide.trackId)
                else requestOpenProPlaybook({ trackId: guide.trackId, autoStart: true })
              }}
            >
              <Compass size={12} />
              <span>{isId ? "Tur Pro Track Ini" : "Pro Tour Track"}</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="xs"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? (isId ? "Buka urutan baca" : "Expand reading order") : (isId ? "Ringkas panduan halaman" : "Collapse page guide")}
          >
            <span>{collapsed ? (isId ? "Cara Baca" : "How to Read") : (isId ? "Ringkas" : "Hide")}</span>
            {collapsed ? <CaretDown size={11} /> : <CaretUp size={11} />}
          </Button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-2 border-t border-border/70 bg-secondary/15 px-3 py-2.5">
          <div className="grid grid-cols-1 gap-1.5 md:grid-cols-3">
            {steps.map((text, idx) => (
              <div
                key={`${guide.pageId}-step-${idx}`}
                className="flex items-start gap-2 rounded-[5px] border border-border/80 bg-card/85 px-2.5 py-2 text-[11px]"
              >
                <span className="font-mono-num mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-[var(--accent-phi)]/50 bg-[var(--accent-phi-soft)] text-[9.5px] font-semibold text-[var(--accent-phi)]">
                  {idx + 1}
                </span>
                <span className="leading-snug text-foreground">{text}</span>
              </div>
            ))}
          </div>

          {guide.nextSteps.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num text-[9.5px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Langkah Lanjutan:" : "Next Step:"}
                </span>
                {guide.nextSteps.map((ns) => (
                  <Button
                    key={`${guide.pageId}-next-${ns.pageId}`}
                    variant="outline"
                    size="xs"
                    onClick={() => setPage(ns.pageId)}
                  >
                    <span>{isId ? ns.labelId : ns.labelEn}</span>
                    <ArrowRight size={11} />
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
