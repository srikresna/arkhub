import { ArrowSquareOut, Bank, CurrencyBtc, GlobeHemisphereWest, Vault } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

export type DeskPageId =
  | "desk_plumbing"
  | "desk_global_fx"
  | "desk_crypto_inst"
  | "desk_commodities"

const DESK_TABS: readonly {
  readonly id: DeskPageId
  readonly shortId: string
  readonly shortEn: string
  readonly icon: typeof Bank
}[] = [
  { id: "desk_plumbing", shortId: "Treasury Plumbing", shortEn: "Treasury Plumbing", icon: Bank },
  { id: "desk_global_fx", shortId: "Global Dollar & FX", shortEn: "Global Dollar & FX", icon: GlobeHemisphereWest },
  { id: "desk_crypto_inst", shortId: "Crypto Institutional", shortEn: "Crypto Institutional", icon: CurrencyBtc },
  { id: "desk_commodities", shortId: "Physical Commodities", shortEn: "Physical Commodities", icon: Vault }
]

interface DeskHeaderBarProps {
  readonly deskPage: DeskPageId
  readonly asOfUtc?: string | null
  readonly statusBadge?: { readonly label: string; readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary" } | null
}

export function DeskHeaderBar({ deskPage, asOfUtc, statusBadge }: DeskHeaderBarProps) {
  const { locale, setPage } = useTerminal()
  const isId = locale === "id"
  const navItem = findNavItem(deskPage)

  return (
    <div className="space-y-2.5 rounded-[6px] border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="phi" className="text-[9px]">
              {isId ? "MEJA INSTITUSI" : "INSTITUTIONAL DESK"}
            </Badge>
            <h1 className="text-base font-semibold text-foreground sm:text-lg">
              {isId ? navItem.labelId : navItem.labelEn}
            </h1>
            {statusBadge && <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>}
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId ? navItem.subtitleId : navItem.subtitleEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {asOfUtc && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Per" : "As of"} {asOfUtc.slice(0, 16).replace("T", " ")} UTC
            </span>
          )}
          <a
            href={buildWikiUrl(navItem.wikiSlug, locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex min-h-[36px] items-center gap-1 rounded-[4px] border border-border bg-secondary/50 px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Panduan Desk di Wiki" : "Desk Methodology Wiki"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
        {DESK_TABS.map((t) => {
          const Icon = t.icon
          const active = deskPage === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setPage(t.id as PageId)}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-[11px] font-medium transition-colors",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
              )}
            >
              <Icon size={13} weight={active ? "fill" : "regular"} />
              <span>{isId ? t.shortId : t.shortEn}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
