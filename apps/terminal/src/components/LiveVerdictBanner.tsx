import { Binoculars, CheckCircle, Compass, Info, ShieldWarning, WarningCircle } from "@phosphor-icons/react"
import {
  generateLiveVerdict,
  type LiveVerdict,
  type VerdictInput,
  type VerdictSeverity
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { GlossaryEnrichedText } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"

interface LiveVerdictBannerProps {
  readonly input?: VerdictInput | null
  readonly verdict?: LiveVerdict | null
  readonly label?: string
  readonly className?: string
}

function severityStyles(
  severity: VerdictSeverity,
  isId: boolean
): {
  readonly border: string
  readonly bg: string
  readonly accent: string
  readonly badgeVariant: "profit" | "loss" | "warn" | "phi"
  readonly badgeText: string
  readonly Icon: typeof Compass
} {
  if (severity === "opportunity") {
    return {
      border: "border-[var(--semantic-profit)]/35",
      bg: "bg-[var(--semantic-profit-soft)]/30",
      accent: "text-[var(--semantic-profit)]",
      badgeVariant: "profit",
      badgeText: isId ? "MENDUKUNG" : "SUPPORTIVE",
      Icon: CheckCircle
    }
  }
  if (severity === "stress") {
    return {
      border: "border-[var(--semantic-loss)]/35",
      bg: "bg-[var(--semantic-loss-soft)]/30",
      accent: "text-[var(--semantic-loss)]",
      badgeVariant: "loss",
      badgeText: isId ? "STRES" : "STRESS",
      Icon: ShieldWarning
    }
  }
  if (severity === "watch") {
    return {
      border: "border-[var(--semantic-warn)]/35",
      bg: "bg-[var(--semantic-warn-soft)]/30",
      accent: "text-[var(--semantic-warn)]",
      badgeVariant: "warn",
      badgeText: isId ? "PANTAU" : "WATCH",
      Icon: WarningCircle
    }
  }
  return {
    border: "border-[var(--accent-phi)]/35",
    bg: "bg-[var(--accent-phi-soft)]/25",
    accent: "text-[var(--accent-phi)]",
    badgeVariant: "phi",
    badgeText: isId ? "NETRAL" : "NEUTRAL",
    Icon: Compass
  }
}

export function LiveVerdictBanner({
  input,
  verdict: directVerdict,
  label,
  className
}: LiveVerdictBannerProps) {
  const { locale } = useTerminal()
  const isId = (input?.lang ?? locale) === "id"
  const verdict = directVerdict ?? (input ? generateLiveVerdict(input) : null)
  if (!verdict) return null

  const st = severityStyles(verdict.severity, isId)
  const SeverityIcon = st.Icon
  const watchNextText = isId ? verdict.watchNextId : verdict.watchNextEn

  return (
    <div
      className={cn(
        "space-y-2 rounded-[6px] border px-3.5 py-2.5 text-xs transition-[border-color,background-color] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
        st.border,
        st.bg,
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <SeverityIcon
            size={15}
            weight="fill"
            aria-hidden="true"
            className={cn("mt-0.5 shrink-0", st.accent)}
          />
          <div className="min-w-0 space-y-1">
            {label && (
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {label}
              </div>
            )}
            <p className="max-w-[75ch] leading-relaxed font-medium text-foreground">
              <GlossaryEnrichedText text={verdict.headline} />
            </p>
            {watchNextText && (
              <p className="flex max-w-[75ch] items-start gap-1.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                <Binoculars size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
                <span>
                  <strong className="font-semibold text-foreground">
                    {isId ? "Pantau Berikutnya:" : "Watch Next:"}
                  </strong>{" "}
                  <GlossaryEnrichedText text={watchNextText} />
                </span>
              </p>
            )}
          </div>
        </div>
        <Badge variant={st.badgeVariant} className="shrink-0">
          {st.badgeText}
        </Badge>
      </div>

      {(verdict.simulationNote || verdict.staleWarning || verdict.minObsNote) && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
          {verdict.simulationNote && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)] px-2 py-0.5 text-[var(--semantic-warn)]">
              <ShieldWarning size={12} aria-hidden="true" />
              <span>{verdict.simulationNote}</span>
            </span>
          )}
          {verdict.staleWarning && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-card/80 px-2 py-0.5 text-[var(--semantic-warn)]">
              <WarningCircle size={12} aria-hidden="true" />
              <span>{verdict.staleWarning}</span>
            </span>
          )}
          {verdict.minObsNote && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-card/80 px-2 py-0.5 text-[var(--ink-muted)]">
              <Info size={12} aria-hidden="true" />
              <span>{verdict.minObsNote}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}
