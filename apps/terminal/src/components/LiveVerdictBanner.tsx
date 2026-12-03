import { Info, ShieldWarning, Sparkle, WarningCircle } from "@phosphor-icons/react"
import {
  generateLiveVerdict,
  type LiveVerdict,
  type VerdictInput,
  type VerdictSeverity
} from "@phark/shared"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

interface LiveVerdictBannerProps {
  readonly input?: VerdictInput | null
  readonly verdict?: LiveVerdict | null
  readonly label?: string
  readonly className?: string
}

function severityStyles(severity: VerdictSeverity): {
  readonly border: string
  readonly bg: string
  readonly accent: string
  readonly badgeVariant: "profit" | "loss" | "warn" | "phi"
  readonly badgeText: string
} {
  if (severity === "opportunity") {
    return {
      border: "border-l-[var(--semantic-profit)] border-border",
      bg: "bg-[var(--semantic-profit-soft)]/35",
      accent: "text-[var(--semantic-profit)]",
      badgeVariant: "profit",
      badgeText: "SUPPORTIVE"
    }
  }
  if (severity === "stress") {
    return {
      border: "border-l-[var(--semantic-loss)] border-border",
      bg: "bg-[var(--semantic-loss-soft)]/35",
      accent: "text-[var(--semantic-loss)]",
      badgeVariant: "loss",
      badgeText: "STRESS"
    }
  }
  if (severity === "watch") {
    return {
      border: "border-l-[var(--semantic-warn)] border-border",
      bg: "bg-[var(--semantic-warn-soft)]/35",
      accent: "text-[var(--semantic-warn)]",
      badgeVariant: "warn",
      badgeText: "WATCH"
    }
  }
  return {
    border: "border-l-[var(--accent-phi)] border-border",
    bg: "bg-[var(--accent-phi-soft)]/25",
    accent: "text-[var(--accent-phi)]",
    badgeVariant: "phi",
    badgeText: "NEUTRAL"
  }
}

export function LiveVerdictBanner({
  input,
  verdict: directVerdict,
  label,
  className
}: LiveVerdictBannerProps) {
  const verdict = directVerdict ?? (input ? generateLiveVerdict(input) : null)
  if (!verdict) return null

  const st = severityStyles(verdict.severity)

  return (
    <div
      className={cn(
        "space-y-2 rounded-[6px] border border-l-[3px] px-3.5 py-2.5 text-xs",
        st.border,
        st.bg,
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <Sparkle size={14} weight="fill" className={cn("mt-0.5 shrink-0", st.accent)} />
          <div className="min-w-0 space-y-1">
            {label && (
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {label}
              </div>
            )}
            <p className="leading-relaxed font-medium text-foreground">{verdict.headline}</p>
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
              <ShieldWarning size={12} />
              <span>{verdict.simulationNote}</span>
            </span>
          )}
          {verdict.staleWarning && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-card/80 px-2 py-0.5 text-[var(--semantic-warn)]">
              <WarningCircle size={12} />
              <span>{verdict.staleWarning}</span>
            </span>
          )}
          {verdict.minObsNote && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-card/80 px-2 py-0.5 text-[var(--ink-muted)]">
              <Info size={12} />
              <span>{verdict.minObsNote}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}
