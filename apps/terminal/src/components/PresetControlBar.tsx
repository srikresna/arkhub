import { ArrowCounterClockwise, CheckCircle, SlidersHorizontal, WarningCircle } from "@phosphor-icons/react"
import {
  countModifiedParams,
  isModifiedFromDefault,
  WATCH_PRESET_ORDER,
  WATCH_PRESETS
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface PresetControlBarProps {
  readonly compact?: boolean
  readonly className?: string
}

export function PresetControlBar({ compact = false, className }: PresetControlBarProps) {
  const { locale, calcParams, selectPreset, setCustomLabOpen, resetParamsToPit } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const modCount = countModifiedParams(calcParams)
  const activeMeta = WATCH_PRESETS[calcParams.presetId]

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-[6px] border bg-card px-3 py-2",
        modified ? "border-[var(--semantic-warn)]/45" : "border-border",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {!compact && (
          <span className="font-mono-num mr-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Preset
          </span>
        )}
        {WATCH_PRESET_ORDER.map((pid) => {
          const meta = WATCH_PRESETS[pid]
          const active = calcParams.presetId === pid
          return (
            <button
              key={pid}
              type="button"
              onClick={() => selectPreset(pid)}
              className={cn(
                "font-mono-num inline-flex h-7 cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors",
                active
                  ? pid === "swing_20d_default" && !modified
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-[var(--semantic-warn)]/60 bg-[var(--semantic-warn-soft)] font-semibold text-[var(--semantic-warn)]"
                  : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
              )}
            >
              {pid === "custom" && <SlidersHorizontal size={12} />}
              <span>{meta.shortLabel}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {!modified ? (
          <Badge variant="profit" className="gap-1">
            <CheckCircle size={11} weight="fill" />
            <span>Calibrated Default · PIT</span>
          </Badge>
        ) : (
          <>
            <Badge variant="warn" className="gap-1">
              <WarningCircle size={11} weight="fill" />
              <span>
                {calcParams.presetId === "custom"
                  ? `Custom Simulation · Modified (${modCount})`
                  : isId
                    ? activeMeta.badgeId
                    : activeMeta.badgeEn}
              </span>
            </Badge>
            <Button
              variant="outline"
              size="xs"
              onClick={() => setCustomLabOpen(true)}
              className="gap-1"
            >
              <SlidersHorizontal size={11} />
              <span>{isId ? "Atur" : "Tune"}</span>
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onClick={resetParamsToPit}
              className="gap-1 text-[var(--ink-secondary)] hover:text-foreground"
            >
              <ArrowCounterClockwise size={11} />
              <span>{isId ? "Reset PIT" : "Reset PIT"}</span>
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
