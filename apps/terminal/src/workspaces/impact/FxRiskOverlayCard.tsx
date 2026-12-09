import { BookOpen, ShieldCheck, ShieldWarning, Warning } from "@phosphor-icons/react"
import type { FxRiskContext } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { formatMofYenBillions, isFiniteNum as isNum } from "@/lib/i096Format"
import { cn } from "@/lib/utils"
import { CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

export interface FxRiskOverlayStatus {
  readonly anyAlertActive: boolean
  readonly carryVetoActive: boolean
  readonly interventionActive: boolean
  readonly overlapCount: number
}

export function evaluateFxRiskOverlayStatus(
  ctx: FxRiskContext | null | undefined
): FxRiskOverlayStatus {
  if (!ctx) {
    return {
      anyAlertActive: false,
      carryVetoActive: false,
      interventionActive: false,
      overlapCount: 0
    }
  }
  const carryVetoActive = Boolean(ctx.carry_veto_active)
  const interventionActive = Boolean(ctx.snb_intervention_alert || ctx.mof_intervention_alert)
  const overlapCount = ctx.high_corr_peers?.length ?? 0
  return {
    anyAlertActive: carryVetoActive || interventionActive,
    carryVetoActive,
    interventionActive,
    overlapCount
  }
}

export function formatFxEmpiricalStatus(
  raw: string | null | undefined,
  isId: boolean
): string {
  const norm = (raw ?? "").trim().toUpperCase()
  if (!norm || norm === "DISPLAY_ONLY_PENDING_RQ09") {
    return isId ? "Tampilan Saja (RQ-09)" : "Display Only (RQ-09)"
  }
  if (norm === "DISPLAY_ONLY_RQ09_V2") {
    return isId ? "Tampilan Saja (RQ-09v2)" : "Display Only (RQ-09v2)"
  }
  if (norm === "CALIBRATED_RQ09_V2") {
    return isId ? "Terkalibrasi (RQ-09v2)" : "Calibrated (RQ-09v2)"
  }
  if (norm === "CALIBRATED_CORE") {
    return isId ? "Terkalibrasi (PIT Inti)" : "Calibrated (Core PIT)"
  }
  return norm
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export function formatFxInterventionSummary(
  ctx: FxRiskContext,
  isId: boolean
): string {
  const parts: string[] = []
  if (ctx.snb_intervention_alert) {
    parts.push(
      `SNB Z ${isNum(ctx.snb_sight_4w_z) ? `${formatSigned(ctx.snb_sight_4w_z, 2)}σ` : "ALERT"}`
    )
  }
  if (ctx.mof_intervention_alert) {
    parts.push(`MoF ${formatMofYenBillions(ctx.mof_latest_jpy_100m)}`)
  }
  if (parts.length > 0) return parts.join(" · ")
  return isId ? "Tenang (Tidak Ada Peringatan)" : "Quiet (No Active Alert)"
}

interface FxRiskOverlayCardProps {
  readonly isId: boolean
  readonly fxRiskContext: FxRiskContext
  readonly openGlossary: (key: string) => void
}

export function FxRiskOverlayCard({
  isId,
  fxRiskContext,
  openGlossary
}: FxRiskOverlayCardProps) {
  const status = evaluateFxRiskOverlayStatus(fxRiskContext)

  return (
    <Card
      className={cn(
        "space-y-2.5 p-3.5 text-xs",
        status.anyAlertActive
          ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/15"
          : "border-border"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono-num flex items-center gap-2 text-[11px] font-semibold uppercase">
          <CurrencyPairFlag symbol={fxRiskContext.symbol} size="sm" />
          {status.anyAlertActive ? (
            <ShieldWarning size={15} className="text-[var(--semantic-loss)]" />
          ) : (
            <ShieldCheck size={15} className="text-[var(--accent-phi)]" />
          )}
          <span>
            {isId
              ? "Overlay Risiko FX G8 (RQ-09b Carry-Crash & Intervensi CB)"
              : "G8 FX Risk Overlay (RQ-09b Carry-Crash & CB Intervention)"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={status.carryVetoActive ? "loss" : "profit"}>
            {status.carryVetoActive ? "CARRY VETO" : "CARRY CLEAR"}
          </Badge>
          {fxRiskContext.snb_intervention_alert && (
            <Badge variant="loss" className="gap-1">
              <Warning size={10} />
              SNB ALERT
            </Badge>
          )}
          {fxRiskContext.mof_intervention_alert && (
            <Badge variant="loss" className="gap-1">
              <Warning size={10} />
              MoF ALERT
            </Badge>
          )}
          <Badge
            variant={
              (fxRiskContext.empirical_status ?? "").trim().toUpperCase() === "CALIBRATED_RQ09_V2" ||
              (fxRiskContext.empirical_status ?? "").trim().toUpperCase() === "CALIBRATED_CORE"
                ? "profit"
                : "outline"
            }
          >
            <GlossaryTerm
              termKey="fx_carry_crash_gate"
              label={formatFxEmpiricalStatus(fxRiskContext.empirical_status, isId)}
              className="border-none text-[10px]"
            />
          </Badge>
          <button
            type="button"
            onClick={() => openGlossary("fx_carry_crash_gate")}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
            aria-label="Glossary FX Carry Crash Gate"
          >
            <BookOpen size={12} />
          </button>
        </div>
      </div>

      <div className="font-mono-num grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="rounded-[4px] border border-border bg-secondary/40 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Gerbang Carry-Crash" : "Carry-Crash Gate"}
          </div>
          <div
            className="mt-0.5 font-semibold"
            style={{
              color: status.carryVetoActive ? "var(--semantic-loss)" : "var(--semantic-profit)"
            }}
          >
            {status.carryVetoActive
              ? fxRiskContext.carry_veto_reasons.join(" · ") || "ACTIVE"
              : isId
                ? "Tidak Aktif (Vol/FSI Terkendali)"
                : "Clear (Vol/FSI Contained)"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/40 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Monitor Intervensi SNB / MoF" : "SNB / MoF Intervention"}
          </div>
          <div className="mt-0.5 font-semibold text-foreground">
            {formatFxInterventionSummary(fxRiskContext, isId)}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/40 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Overlap Korelasi ≥ 0.75 (60H)" : "High-Corr Overlap ≥ 0.75 (60D)"}
          </div>
          <div className="mt-0.5 font-semibold text-foreground">
            {status.overlapCount > 0
              ? fxRiskContext.high_corr_peers
                  .slice(0, 3)
                  .map((p) => `${p.symbol} (${p.corr_60d > 0 ? "+" : ""}${p.corr_60d.toFixed(2)})`)
                  .join(", ")
              : isId
                ? "Tidak ada overlap ekstrem"
                : "No extreme overlap"}
          </div>
        </div>
      </div>
    </Card>
  )
}
