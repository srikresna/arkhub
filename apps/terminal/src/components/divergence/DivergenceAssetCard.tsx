import { CaretDown, CaretUp, Sparkle, Warning } from "@phosphor-icons/react"
import type { QuantDivergenceAssetEntry } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ComponentBreakdownList } from "./ComponentBreakdownList"
import {
  classificationMeta,
  collectStaleExcludedPills,
  isCommercialHedgerComponent,
  isLeveragedSpeculatorAsset
} from "./divergenceHelpers"

function CenteredScoreBar({
  label,
  score,
  positiveColor,
  negativeColor
}: {
  readonly label: string
  readonly score: number | null
  readonly positiveColor: string
  readonly negativeColor: string
}) {
  const clamped = score !== null ? Math.max(-100, Math.min(100, score)) : 0
  const halfWidthPct = Math.abs(clamped) / 2
  const isPos = clamped > 0
  const isNeg = clamped < 0

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--ink-secondary)]">{label}</span>
        <span
          className="font-mono-num font-semibold"
          style={{
            color:
              score === null || (!isPos && !isNeg)
                ? "var(--ink-muted)"
                : isPos
                  ? positiveColor
                  : negativeColor
          }}
        >
          {score !== null ? formatSigned(score, 1) : "—"}
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="absolute top-0 bottom-0 left-1/2 z-10 w-px bg-[var(--border-strong)]"
          aria-hidden="true"
        />
        {score !== null && halfWidthPct > 0 && (
          <div
            className="absolute top-0 bottom-0 rounded-full transition-[width,left] duration-200"
            style={{
              left: isPos ? "50%" : `${50 - halfWidthPct}%`,
              width: `${halfWidthPct}%`,
              backgroundColor: isPos ? positiveColor : negativeColor
            }}
          />
        )}
      </div>
    </div>
  )
}

interface DivergenceAssetCardProps {
  readonly asset: QuantDivergenceAssetEntry
  readonly isId: boolean
  readonly isExpanded: boolean
  readonly onToggleExpand: () => void
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function DivergenceAssetCard({
  asset,
  isId,
  isExpanded,
  onToggleExpand,
  onOpenAssetDeepDive
}: DivergenceAssetCardProps) {
  const meta = classificationMeta(asset.classification, isId)
  const isContrarian =
    asset.classification === "CONTRARIAN_BULLISH" ||
    asset.classification === "CONTRARIAN_BEARISH"

  const isLeveraged = isLeveragedSpeculatorAsset(asset)
  const isMetalsComm = isCommercialHedgerComponent(
    asset.components?.institutional?.cotSmartMoney ?? {},
    asset.symbol
  )
  const instLabel = isMetalsComm
    ? isId
      ? "Hedger Komersial (−100 s.d. +100)"
      : "Commercial Hedgers (−100 to +100)"
    : isId
      ? "Institusi (−100 s.d. +100)"
      : "Institutional (−100 to +100)"
  const specLabel = isLeveraged
    ? isId
      ? "Spekulan Berleverage (HF/CTA) (−100 s.d. +100)"
      : "Leveraged Speculators (HF/CTA) (−100 to +100)"
    : isId
      ? "Ritel / Crowding (−100 s.d. +100)"
      : "Retail / Crowding (−100 to +100)"

  const stalePills = collectStaleExcludedPills(asset, isId)
  const notes = [
    ...(asset.staleWarning ? [asset.staleWarning] : []),
    ...(asset.dataNotes ?? [])
  ]

  return (
    <Card
      className={cn(
        "overflow-hidden transition-colors",
        isContrarian &&
          (asset.classification === "CONTRARIAN_BULLISH"
            ? "border-[var(--semantic-profit)]/45"
            : "border-[var(--semantic-loss)]/45")
      )}
    >
      <CardContent className="space-y-3 p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAssetDeepDive(asset.symbol)}
                className="font-mono-num cursor-pointer text-sm font-bold text-foreground hover:text-[var(--accent-phi)] hover:underline"
              >
                {asset.symbol}
              </button>
              <span className="truncate text-xs text-[var(--ink-muted)]">
                {asset.name}
              </span>
              <Badge variant="outline" className="text-[9px]">
                {asset.group}
              </Badge>
              {isLeveraged && (
                <Badge variant="secondary" className="text-[9px]">
                  HF/CTA
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant={meta.variant} className="gap-1">
              {asset.classification === "CONTRARIAN_BULLISH" && <Sparkle size={11} />}
              {asset.classification === "CONTRARIAN_BEARISH" && <Warning size={11} />}
              <span>{meta.label}</span>
            </Badge>
            {asset.divergenceScore !== null && (
              <span className="font-mono-num rounded-[4px] border border-border bg-secondary/45 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                Δ {formatSigned(asset.divergenceScore, 0)}
              </span>
            )}
          </div>
        </div>

        {(stalePills.length > 0 || notes.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {stalePills.map((pill) => (
              <span
                key={`${asset.symbol}-stale-${pill.key}`}
                title={pill.title}
                className="font-mono-num inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300"
              >
                <Warning size={10} className="shrink-0" />
                <span>{pill.label}</span>
              </span>
            ))}
            {notes.map((note, idx) => (
              <span
                key={`${asset.symbol}-note-${idx}`}
                className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)] px-2 py-0.5 text-[10px] text-[var(--semantic-warn)]"
              >
                <Warning size={10} className="shrink-0" />
                <span>{note}</span>
              </span>
            ))}
          </div>
        )}

        <div className="space-y-2 rounded-[5px] border border-border/80 bg-secondary/25 p-2.5">
          <CenteredScoreBar
            label={instLabel}
            score={asset.instScore}
            positiveColor="var(--semantic-profit)"
            negativeColor="var(--semantic-loss)"
          />
          <CenteredScoreBar
            label={specLabel}
            score={asset.retailScore}
            positiveColor="var(--accent-phi)"
            negativeColor="var(--semantic-warn)"
          />
        </div>

        <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
          {isId ? asset.summaryId : asset.summaryEn}
        </p>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {asset.asOf ? `${isId ? "Pembaruan" : "Updated"} ${asset.asOf}` : "—"}
          </span>
          <button
            type="button"
            onClick={onToggleExpand}
            className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
          >
            <span>
              {isExpanded
                ? isId
                  ? "Tutup Rincian Komponen"
                  : "Hide Component Breakdown"
                : isId
                  ? "Lihat Rincian Komponen"
                  : "Inspect Component Breakdown"}
            </span>
            {isExpanded ? <CaretUp size={12} /> : <CaretDown size={12} />}
          </button>
        </div>

        {isExpanded && (
          <div className="grid grid-cols-1 gap-2.5 border-t border-border/70 pt-2.5 sm:grid-cols-2">
            <ComponentBreakdownList
              title={
                isMetalsComm
                  ? isId
                    ? "Komponen Hedger Komersial"
                    : "Commercial Hedger Components"
                  : isId
                    ? "Komponen Institusi"
                    : "Institutional Components"
              }
              entries={asset.components.institutional}
              isId={isId}
              symbol={asset.symbol}
            />
            <ComponentBreakdownList
              title={
                isLeveraged
                  ? isId
                    ? "Komponen Spekulan Berleverage (HF/CTA)"
                    : "Leveraged Speculator (HF/CTA) Components"
                  : isId
                    ? "Komponen Ritel & Crowding"
                    : "Retail & Crowding Components"
              }
              entries={asset.components.retail}
              isId={isId}
              symbol={asset.symbol}
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
