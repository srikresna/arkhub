import { Fragment, useEffect, useRef, useState, type ReactNode } from "react"
import { BookOpen } from "@phosphor-icons/react"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"

export type MicroGlossaryKey =
  | "TIPS"
  | "OAS"
  | "COT"
  | "Shapley R²"
  | "Hawkish"
  | "Dovish"
  | "Contango"
  | "Backwardation"
  | "Net Liquidity"
  | "Term Premium"
  | "Sahm Rule"
  | "Credit Impulse"
  | "Zero-Gamma"
  | "GEX"
  | "Vanna"
  | "Charm"
  | "DVOL"
  | "RR25"
  | "MVRV"
  | "XCCY"
  | "CIP"
  | "EBP"
  | "CMDI"
  | "SLOOS"
  | "CVaR"
  | "BSADF"
  | "VVIX"
  | "CVOL"
  | "RNSK"
  | "GLI"
  | "R-Star"
  | "SOFR"
  | "SOMA"
  | "Basis-Trade"
  | "DIX"

export const MICRO_KEY_TO_GLOSSARY: Readonly<Record<MicroGlossaryKey, string>> = {
  TIPS: "us10y_real",
  OAS: "hy_credit_oas",
  COT: "cot_leveraged_funds",
  "Shapley R²": "active_drivers_shapley",
  Hawkish: "fed_communications",
  Dovish: "fed_communications",
  Contango: "contango",
  Backwardation: "backwardation",
  "Net Liquidity": "net_liquidity",
  "Term Premium": "acm_term_premium",
  "Sahm Rule": "sahm_rule",
  "Credit Impulse": "biggs_credit_impulse",
  "Zero-Gamma": "dealer_gex_zero_gamma",
  GEX: "dealer_gex_zero_gamma",
  Vanna: "vanna_charm_greeks",
  Charm: "vanna_charm_greeks",
  DVOL: "deribit_dvol_skew",
  RR25: "rr25_risk_reversal",
  MVRV: "stablecoin_onchain_mvrv",
  XCCY: "fx_xccy_cip_basis",
  CIP: "fx_xccy_cip_basis",
  EBP: "fed_ebp",
  CMDI: "cmdi_distress",
  SLOOS: "bank_credit_sloos",
  CVaR: "cvar_expected_shortfall",
  BSADF: "bsadf_bubble_monitor",
  VVIX: "vvix_cor_vol",
  CVOL: "cvol_surface",
  RNSK: "cme_rnsk_basis_momentum",
  GLI: "gli_liquidity_cycle",
  "R-Star": "r_star",
  SOFR: "money_market_plumbing",
  SOMA: "soma_wam",
  "Basis-Trade": "treasury_basis_trade_squeeze",
  DIX: "constituent_dix"
}

const GLOSSARY_KEY_ALIASES: Readonly<Record<string, string>> = {
  gli_liquidity_cycle: "g4_global_liquidity",
  shapley_r2: "active_drivers_shapley"
}

export function resolveGlossaryTermKey(termKey: string): string {
  if (WATCH_GLOSSARY[termKey]) return termKey
  return GLOSSARY_KEY_ALIASES[termKey] ?? termKey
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
  const resolvedKey = resolveGlossaryTermKey(termKey)
  const entry = WATCH_GLOSSARY[resolvedKey] ?? null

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
            openGlossary(resolvedKey)
          }}
          className={cn(
            "inline cursor-help border-b border-dotted border-[var(--accent-phi)] font-medium text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-phi)] focus-visible:rounded-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]",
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
              openGlossary(resolvedKey)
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

const NORMALIZED_TERM_LOOKUP: ReadonlyMap<string, MicroGlossaryKey> = new Map(
  (Object.keys(MICRO_KEY_TO_GLOSSARY) as MicroGlossaryKey[]).map((k) => [k.toLowerCase(), k])
)

const ESCAPED_TERMS = (Object.keys(MICRO_KEY_TO_GLOSSARY) as MicroGlossaryKey[])
  .slice()
  .sort((a, b) => b.length - a.length)
  .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))

const TERM_PATTERN = new RegExp(`(?<![A-Za-z0-9_])(${ESCAPED_TERMS.join("|")})(?![A-Za-z0-9_])`, "gi")

function normalizeTermMatch(raw: string): MicroGlossaryKey | null {
  return NORMALIZED_TERM_LOOKUP.get(raw.toLowerCase()) ?? null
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
