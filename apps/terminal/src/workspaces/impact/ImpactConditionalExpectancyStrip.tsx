import { BookOpen, Compass, ShieldWarning, Target } from "@phosphor-icons/react"
import { formatNumber, formatPrice, formatSigned, humanizeStatusToken } from "@/lib/format"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import {
  formatActionRuleSummary,
  formatRuleToken,
  type NormalizedActionSheetRow
} from "@/workspaces/overview/dailyActionSheetHelpers"

interface ImpactConditionalExpectancyStripProps {
  readonly symbol: string
  readonly isId: boolean
  readonly actionRow: NormalizedActionSheetRow | null
  readonly dalioQuadrant: string | null
  readonly isFallbackSynthesis: boolean
  readonly onOpenGlossary?: (key: string) => void
}

function confidenceVariant(tier: string): "profit" | "phi" | "warn" | "outline" {
  const up = tier.toUpperCase()
  if (up === "HIGH") return "profit"
  if (up === "MEDIUM") return "phi"
  if (up === "LOW") return "warn"
  return "outline"
}

function bucketBadgeVariant(
  bucket: NormalizedActionSheetRow["bucket"]
): "profit" | "loss" | "warn" | "secondary" {
  if (bucket === "TOP_LONGS") return "profit"
  if (bucket === "TOP_SHORTS") return "loss"
  if (bucket === "WAIT_PULLBACK") return "warn"
  return "secondary"
}

export function ImpactConditionalExpectancyStrip({
  symbol,
  isId,
  actionRow,
  dalioQuadrant,
  isFallbackSynthesis,
  onOpenGlossary
}: ImpactConditionalExpectancyStripProps) {
  if (!actionRow) return null

  const exp = actionRow.conditionalExpectancy
  const refPrice = actionRow.spotPrice ?? undefined
  const hitColor =
    exp && exp.hitRate20dPct !== null
      ? exp.hitRate20dPct >= 55
        ? "var(--semantic-profit)"
        : exp.hitRate20dPct < 45
          ? "var(--semantic-loss)"
          : "var(--ink-primary)"
      : "var(--ink-muted)"
  const medVal = exp?.directionalMedian20dPct ?? exp?.median20dPct ?? null
  const medColor =
    medVal !== null
      ? medVal > 0
        ? "var(--semantic-profit)"
        : medVal < 0
          ? "var(--semantic-loss)"
          : "var(--ink-primary)"
      : "var(--ink-muted)"
  const stretchExtreme =
    actionRow.stretch20Atr !== null && Math.abs(actionRow.stretch20Atr) >= 2.0

  return (
    <Card className="space-y-3 border-[var(--accent-phi)]/30 bg-card/90 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Target size={14} className="text-[var(--accent-phi)]" />
          <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
            {isId
              ? `Ekspektansi Kondisional PIT & Level Eksekusi (${symbol})`
              : `PIT Conditional Expectancy & Action Levels (${symbol})`}
          </span>
          <Badge variant={bucketBadgeVariant(actionRow.bucket)}>
            {actionRow.direction} · {actionRow.horizon} · {actionRow.maxRiskScalar.toFixed(2)}×
          </Badge>
          <Badge variant={actionRow.vetoActive || actionRow.maxRiskScalar <= 0 ? "loss" : "outline"}>
            {formatActionRuleSummary(actionRow, isId)}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {exp && (
            <Badge variant={confidenceVariant(exp.confidenceTier)}>
              {humanizeStatusToken(exp.scoreBucket)} × {exp.usedFallback ? "ALL" : (exp.quadrant ?? dalioQuadrant ?? "ALL")} · N={exp.sampleN}
            </Badge>
          )}
          {exp?.usedFallback && (
            <Badge variant="warn">
              {isId
                ? "Fallback Unconditional (irisan kuadran N<15)"
                : "Unconditional Fallback (quadrant slice N<15)"}
            </Badge>
          )}
          {isFallbackSynthesis && (
            <Badge variant="outline">{isId ? "Sintesis Live" : "Live Rulebook"}</Badge>
          )}
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary("macro_fair_value_z")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2 py-0.5 text-[10px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
            >
              <BookOpen size={11} />
              <span>{isId ? "Glosarium FV-Z" : "FV-Z Glossary"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Hit Rate 20D" : "20D Hit Rate"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: hitColor }}>
            {exp?.hitRate20dPct !== null && exp?.hitRate20dPct !== undefined
              ? `${formatNumber(exp.hitRate20dPct, 1)}%`
              : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
            {exp ? `N=${exp.sampleN} · ${exp.confidenceTier}` : isId ? "Menunggu PIT" : "Awaiting PIT"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Median 20D" : "20D Median"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: medColor }}>
            {medVal !== null ? `${formatSigned(medVal, 2)}%` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
            {exp?.median20dPct !== null && exp?.median20dPct !== undefined
              ? `Raw ${formatSigned(exp.median20dPct, 2)}%`
              : "PIT 20D"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            20D <GlossaryTerm termKey="cvar_expected_shortfall" label="CVaR 5%" className="text-[9px]" />
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{
              color:
                exp?.cvar5_20dPct === null || exp?.cvar5_20dPct === undefined
                  ? "var(--ink-muted)"
                  : exp.cvar5_20dPct < 0
                    ? "var(--semantic-loss)"
                    : exp.cvar5_20dPct > 0
                      ? "var(--semantic-profit)"
                      : "var(--ink-secondary)"
            }}
          >
            {exp?.cvar5_20dPct !== null && exp?.cvar5_20dPct !== undefined
              ? `${formatSigned(exp.cvar5_20dPct, 2)}%`
              : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
            {isId ? "Ekor Terburuk 5%" : "5% Tail Loss"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Entry Trigger" : "Entry Trigger"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
            {actionRow.entryTrigger !== null ? formatPrice(actionRow.entryTrigger, refPrice) : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
            Spot {actionRow.spotPrice !== null ? formatPrice(actionRow.spotPrice, refPrice) : "—"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Invalidasi" : "Invalidation"}
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{
              color:
                actionRow.invalidationLevel !== null
                  ? "var(--semantic-loss)"
                  : "var(--ink-muted)"
            }}
          >
            {actionRow.invalidationLevel !== null
              ? formatPrice(actionRow.invalidationLevel, refPrice)
              : "—"}
          </div>
          <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]" title={actionRow.invalidationReason ?? undefined}>
            {actionRow.invalidationLevel !== null ? (actionRow.invalidationReason ?? "1.5× ATR") : "—"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            Fair-Value Z
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            {actionRow.fairValueZ !== null ? `${formatSigned(actionRow.fairValueZ, 2)}σ` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
            {actionRow.fairValueRegimeDecoupled ? (
              <span className="text-[var(--semantic-warn)]">Decoupled</span>
            ) : (
              "PIT Ridge"
            )}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            Stretch 20D
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{ color: stretchExtreme ? "var(--semantic-warn)" : "var(--ink-primary)" }}
          >
            {actionRow.stretch20Atr !== null ? `${formatSigned(actionRow.stretch20Atr, 2)} ATR` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
            {stretchExtreme ? "Overextended ≥2 ATR" : "vs 20DMA"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
            &lt;48h σ_J
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{
              color: actionRow.upcomingEvent48h?.highImpactFlag
                ? "var(--semantic-warn)"
                : "var(--ink-primary)"
            }}
          >
            {actionRow.impliedEventMovePct !== null
              ? `±${formatNumber(actionRow.impliedEventMovePct, 2)}%`
              : "—"}
          </div>
          <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
            {actionRow.impliedEventVolSource ?? (actionRow.upcomingEvent48h?.title ?? "Implied")}
          </div>
        </div>
      </div>

      {actionRow.vetoActive && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/35 px-2.5 py-1.5 text-[11px] text-[var(--semantic-loss)]">
          <ShieldWarning size={14} className="shrink-0" />
          <span>
            {isId
              ? `Aturan Konflik menahan ${symbol} di FLAT/VETO (${formatRuleToken(actionRow.ruleFired, true)}).`
              : `Conflict Rulebook holds ${symbol} in FLAT/VETO (${formatRuleToken(actionRow.ruleFired, false)}).`}
          </span>
        </div>
      )}

      {!actionRow.vetoActive && actionRow.rulesApplied.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
          <Compass size={12} className="text-[var(--accent-phi)]" />
          <span>{isId ? "Jejak Aturan:" : "Rule Trace:"}</span>
          {actionRow.rulesApplied.map((rule) => (
            <Badge key={rule} variant="outline" className="text-[9px]">
              {formatRuleToken(rule, isId)}
            </Badge>
          ))}
        </div>
      )}
    </Card>
  )
}
