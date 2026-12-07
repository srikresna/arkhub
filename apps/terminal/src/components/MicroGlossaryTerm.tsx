import { Fragment, useEffect, useRef, useState, type ReactNode } from "react"
import { BookOpen } from "@phosphor-icons/react"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"

export type MicroGlossaryKey = "TIPS" | "OAS" | "COT" | "Shapley R²" | "Hawkish" | "Contango"

const MICRO_KEY_TO_GLOSSARY: Readonly<Record<MicroGlossaryKey, string>> = {
  TIPS: "us10y_real",
  OAS: "hy_credit_oas",
  COT: "cot_leveraged_funds",
  "Shapley R²": "active_drivers_shapley",
  Hawkish: "fed_communications",
  Contango: "futures_flow"
}

export interface GlossaryTermProps {
  termKey: string
  label?: string
  className?: string
  children?: ReactNode
}

export function GlossaryTerm({ termKey, label, className, children }: GlossaryTermProps) {
  const { locale, openGlossary } = useTerminal()
  const [open, setOpen] = useState(false)
  const closeTimerRef = useRef<number | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const lastPointerTypeRef = useRef<string>("mouse")
  const isId = locale === "id"
  const entry = WATCH_GLOSSARY[termKey] ?? null

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const openPreview = () => {
    cancelClose()
    setOpen(true)
  }

  const scheduleClose = () => {
    cancelClose()
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false)
      closeTimerRef.current = null
    }, 120)
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const displayLabel = children ?? label ?? (entry ? (isId ? entry.titleId : entry.titleEn) : termKey)
  const heading = entry ? (isId ? entry.titleId : entry.titleEn) : label ?? termKey
  const summary = entry
    ? isId
      ? entry.plainId
      : entry.plainEn
    : isId
      ? "Definisi ringkas untuk istilah ini sedang disiapkan di glosarium."
      : "Summary definition for this term is not yet populated in the glossary."

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        cancelClose()
        setOpen(nextOpen)
      }}
    >
      <PopoverAnchor asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onPointerDown={(e) => {
            lastPointerTypeRef.current = e.pointerType || "mouse"
          }}
          onMouseEnter={openPreview}
          onMouseLeave={scheduleClose}
          onFocus={openPreview}
          onBlur={scheduleClose}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            cancelClose()
            if (lastPointerTypeRef.current === "touch" && !open) {
              setOpen(true)
              return
            }
            setOpen(false)
            openGlossary(termKey)
          }}
          className={cn(
            "inline cursor-help border-b border-dotted border-[var(--accent-phi)] font-medium text-foreground transition-colors hover:text-[var(--accent-phi)] focus-visible:rounded-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]",
            className
          )}
        >
          {displayLabel}
        </button>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-72 space-y-2 p-3 text-xs"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => {
          const target = e.target as Node | null
          if (target && triggerRef.current?.contains(target)) {
            e.preventDefault()
          }
        }}
        onMouseEnter={openPreview}
        onMouseLeave={scheduleClose}
        onFocusCapture={cancelClose}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            scheduleClose()
          }
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
          {heading}
        </div>
        <p className="leading-relaxed text-[var(--ink-secondary)]">{summary}</p>
        <div className="pt-0.5">
          <Button
            variant="outline"
            size="xs"
            onClick={(e) => {
              e.stopPropagation()
              cancelClose()
              setOpen(false)
              openGlossary(termKey)
            }}
            className="w-full gap-1.5 text-[11px] text-[var(--accent-phi)]"
          >
            <BookOpen size={12} />
            <span>{isId ? "Buka Glosarium Lengkap" : "Open Full Glossary"}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function MicroGlossaryTerm({
  term,
  children,
  className
}: {
  readonly term: MicroGlossaryKey
  readonly children?: ReactNode
  readonly className?: string
}) {
  const glossaryKey = MICRO_KEY_TO_GLOSSARY[term]
  return (
    <GlossaryTerm termKey={glossaryKey} label={term} className={className}>
      {children ?? term}
    </GlossaryTerm>
  )
}

const TERM_PATTERN = /(?<!\w)(Shapley R²|TIPS|OAS|COT|Hawkish|Contango)(?!\w)/gi

function normalizeTermMatch(raw: string): MicroGlossaryKey | null {
  const low = raw.toLowerCase()
  if (low === "tips") return "TIPS"
  if (low === "oas") return "OAS"
  if (low === "cot") return "COT"
  if (low === "shapley r²") return "Shapley R²"
  if (low === "hawkish") return "Hawkish"
  if (low === "contango") return "Contango"
  return null
}

export function GlossaryEnrichedText({ text }: { readonly text: string }) {
  if (!text) return null
  const parts = text.split(TERM_PATTERN)
  if (parts.length <= 1) return <>{text}</>
  return (
    <>
      {parts.map((part, idx) => {
        const matched = normalizeTermMatch(part)
        if (!matched) return <Fragment key={idx}>{part}</Fragment>
        return (
          <MicroGlossaryTerm key={`${matched}-${idx}`} term={matched}>
            {part}
          </MicroGlossaryTerm>
        )
      })}
    </>
  )
}
