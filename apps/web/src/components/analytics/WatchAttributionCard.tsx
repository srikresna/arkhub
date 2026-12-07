import { memo, useMemo } from "react"
import {
  ArrowSquareOut,
  Books,
  Compass,
  Scales,
  ShieldCheck,
  ShieldWarning,
  TerminalWindow,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import type {
  WatchAttributionBucketRow,
  WatchSignalAttribution
} from "@phark/shared"
import { cn } from "../../lib/cn"
import { getWatchUrl } from "../../lib/watchUrl"

interface WatchAttributionCardProps {
  readonly attribution?: WatchSignalAttribution | null
  readonly locale: "id" | "en"
}

function formatSignedR(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "—"
  return `${val > 0 ? "+" : ""}${val.toFixed(2)}R`
}

function verdictPill(
  verdict: WatchSignalAttribution["alphaDecomposition"]["verdict"],
  isId: boolean
): { readonly label: string; readonly className: string } {
  if (verdict === "WATCH_ALPHA_POSITIVE") {
    return {
      label: isId ? "ALPHA WATCH POSITIF" : "WATCH ALPHA POSITIVE",
      className:
        "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
    }
  }
  if (verdict === "WATCH_ALPHA_NEGATIVE") {
    return {
      label: isId ? "ALPHA WATCH NEGATIF" : "WATCH ALPHA NEGATIVE",
      className:
        "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
    }
  }
  if (verdict === "NEUTRAL") {
    return {
      label: isId ? "NETRAL" : "NEUTRAL",
      className: "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
    }
  }
  return {
    label: isId ? "SAMPEL BELUM CUKUP" : "INSUFFICIENT SAMPLE",
    className: "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]"
  }
}

function localizeTierLabel(row: WatchAttributionBucketRow, isId: boolean): string {
  if (!isId) return row.label
  if (row.key === "ALIGNED") return "Searah Watch (Aligned)"
  if (row.key === "PULLBACK") return "Tunggu Pullback"
  if (row.key === "DIVERGENT") return "Divergen"
  if (row.key === "OFF_SIGNAL") return "Lawan Sinyal / Veto"
  return row.label
}

function BucketBreakdownRows({
  rows,
  isId,
  localizeKeys = false
}: {
  readonly rows: readonly WatchAttributionBucketRow[]
  readonly isId: boolean
  readonly localizeKeys?: boolean
}) {
  const maxAbsR = useMemo(
    () => Math.max(1, ...rows.map((r) => (Number.isFinite(r.totalR) ? Math.abs(r.totalR) : 0))),
    [rows]
  )

  if (rows.length === 0) {
    return (
      <p className="px-5 py-6 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Belum ada trade bertag watchSnapshot pada kategori ini."
          : "No watchSnapshot-tagged trades recorded in this breakdown yet."}
      </p>
    )
  }

  return (
    <div className="divide-y divide-[var(--border-subtle)]/75">
      {rows.map((row) => {
        const barPct = Math.min(100, Math.round((Math.abs(row.totalR) / maxAbsR) * 100))
        const isPos = row.totalR > 0
        const isNeg = row.totalR < 0
        const title = localizeKeys ? localizeTierLabel(row, isId) : row.label
        return (
          <div
            key={row.key}
            className="grid grid-cols-[minmax(112px,1.2fr)_minmax(50px,1fr)_52px_58px_66px] items-center gap-2 px-4 py-3 text-xs sm:px-6"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-[var(--ink-primary)]">{title}</p>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {row.tradeCount}T · {row.wins}W/{row.losses}L
              </p>
            </div>

            <div className="flex items-center">
              <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                {row.tradeCount > 0 && row.totalR !== 0 ? (
                  <div
                    className={cn(
                      "h-full rounded-[2px]",
                      isPos ? "bg-[var(--accent-phi)]" : "bg-[var(--semantic-loss)]"
                    )}
                    style={{ width: `${Math.max(5, barPct)}%` }}
                  />
                ) : null}
              </div>
            </div>

            <span className="font-mono-num text-right text-[var(--ink-secondary)]">
              {row.tradeCount > 0 ? `${row.winRate.toFixed(0)}%` : "-"}
            </span>

            <span
              className={cn(
                "font-mono-num text-right",
                row.avgR > 0
                  ? "text-[var(--semantic-profit)]"
                  : row.avgR < 0
                    ? "text-[var(--semantic-loss)]"
                    : "text-[var(--ink-muted)]"
              )}
            >
              {row.tradeCount > 0 ? formatSignedR(row.avgR) : "-"}
            </span>

            <span
              className={cn(
                "font-mono-num text-right font-semibold",
                isPos
                  ? "text-[var(--semantic-profit)]"
                  : isNeg
                    ? "text-[var(--semantic-loss)]"
                    : "text-[var(--ink-muted)]"
              )}
            >
              {row.tradeCount > 0 ? formatSignedR(row.totalR) : "-"}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export const WatchAttributionCard = memo(function WatchAttributionCard({
  attribution,
  locale
}: WatchAttributionCardProps) {
  const isId = locale === "id"
  if (!attribution) return null

  const { alphaDecomposition: alpha } = attribution
  const totalTrades = attribution.taggedTrades + attribution.untaggedTrades
  const badge = verdictPill(alpha.verdict, isId)
  const watchUrl = getWatchUrl()
  const researchWikiUrl = "https://research.srikresna.tech"

  return (
    <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Compass size={14} className="text-[var(--accent-phi)]" />
            <p className="font-mono-num text-[10px] font-medium tracking-[0.18em] text-[var(--accent-phi)] uppercase">
              CLOSED-LOOP WATCH ↔ ΦARK ATTRIBUTION
            </p>
          </div>
          <h2 className="font-editorial text-2xl font-normal text-[var(--ink-primary)]">
            {isId ? "Atribusi Sinyal Makro Watch & Alpha Eksekusi" : "Watch Signal & Execution Alpha Attribution"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
          >
            <TerminalWindow size={12} aria-hidden="true" />
            <span>Watch</span>
            <ArrowSquareOut size={11} aria-hidden="true" />
          </a>
          <a
            href={researchWikiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <Books size={12} aria-hidden="true" />
            <span>{isId ? "Wiki Riset" : "Research Wiki"}</span>
            <ArrowSquareOut size={11} aria-hidden="true" />
          </a>
          <span className="font-mono-num rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[10.5px] text-[var(--ink-secondary)]">
            {isId ? "Cakupan:" : "Coverage:"}{" "}
            <strong className="text-[var(--ink-primary)]">
              {attribution.taggedTrades}/{totalTrades} ({attribution.coveragePct.toFixed(0)}%)
            </strong>
          </span>
          <span
            className={cn(
              "font-mono-num rounded-sm border px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase",
              badge.className
            )}
          >
            {badge.label}
          </span>
        </div>
      </div>

      {attribution.taggedTrades === 0 ? (
        <div className="px-5 py-7 text-center sm:px-6">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            {isId
              ? "Belum ada jurnal dengan snapshot makro Watch terlampir."
              : "No journal entries carry an attached Watch macro snapshot yet."}
          </p>
          <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-[var(--ink-secondary)]">
            {isId
              ? "Catat trade langsung dari Daily Action Sheet atau Asset Deep Dive di ΦARK Watch agar watchSnapshot (skor 20D, 1–5D, kuadran Dalio, veto, dan skala risiko) tersimpan otomatis untuk dekomposisi Signal Alpha vs Execution Alpha."
              : "Log trades directly from ΦARK Watch Daily Action Sheet or Asset Deep Dive so structured watchSnapshot telemetry (20D/1–5D scores, Dalio quadrant, veto state, and risk scalar) is archived automatically for Signal vs Execution Alpha attribution."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="space-y-2 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                  {alpha.signalAlphaR !== null && alpha.signalAlphaR < 0 ? (
                    <TrendDown size={14} className="text-[var(--semantic-loss)]" />
                  ) : (
                    <TrendUp size={14} className="text-[var(--semantic-profit)]" />
                  )}
                  <span>{isId ? "SIGNAL ALPHA (IKUTI WATCH VS LAWAN)" : "SIGNAL ALPHA (FOLLOWING VS FIGHTING)"}</span>
                </span>
                <span
                  className={cn(
                    "font-mono-num text-lg font-semibold",
                    alpha.signalAlphaR === null
                      ? "text-[var(--ink-muted)]"
                      : alpha.signalAlphaR >= 0
                        ? "text-[var(--semantic-profit)]"
                        : "text-[var(--semantic-loss)]"
                  )}
                >
                  {formatSignedR(alpha.signalAlphaR)}
                </span>
              </div>
              <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Ikuti Sinyal Watch" : "Following Watch"}
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                    {formatSignedR(alpha.followingWatch.avgR)} avg · {alpha.followingWatch.winRate.toFixed(0)}% WR
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {alpha.followingWatch.tradeCount}T · Net {formatSignedR(alpha.followingWatch.totalR)}
                  </div>
                </div>
                <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Off-Signal / Lawan Veto" : "Off-Signal / Veto"}
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                    {formatSignedR(alpha.offSignalOrVetoFighting.avgR)} avg ·{" "}
                    {alpha.offSignalOrVetoFighting.winRate.toFixed(0)}% WR
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {alpha.offSignalOrVetoFighting.tradeCount}T · Net{" "}
                    {formatSignedR(alpha.offSignalOrVetoFighting.totalR)}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                  <Scales size={14} className="text-[var(--accent-phi)]" />
                  <span>{isId ? "EXECUTION ALPHA (ON-PLAN VS OFF-PLAN)" : "EXECUTION ALPHA (ON-PLAN VS OFF-PLAN)"}</span>
                </span>
                <span
                  className={cn(
                    "font-mono-num text-lg font-semibold",
                    alpha.executionAlphaR === null
                      ? "text-[var(--ink-muted)]"
                      : alpha.executionAlphaR >= 0
                        ? "text-[var(--semantic-profit)]"
                        : "text-[var(--semantic-loss)]"
                  )}
                >
                  {formatSignedR(alpha.executionAlphaR)}
                </span>
              </div>
              <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Searah + On-Plan" : "Aligned + On-Plan"}
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                    {formatSignedR(alpha.alignedOnPlan.avgR)} avg · {alpha.alignedOnPlan.winRate.toFixed(0)}% WR
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {alpha.alignedOnPlan.tradeCount}T · Net {formatSignedR(alpha.alignedOnPlan.totalR)}
                  </div>
                </div>
                <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Searah + Off-Plan" : "Aligned + Off-Plan"}
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                    {formatSignedR(alpha.alignedOffPlan.avgR)} avg · {alpha.alignedOffPlan.winRate.toFixed(0)}% WR
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {alpha.alignedOffPlan.tradeCount}T · Net {formatSignedR(alpha.alignedOffPlan.totalR)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-3 text-xs sm:px-6",
              alpha.vetoFightingTrades > 0
                ? "bg-[var(--semantic-loss-soft)]/50 text-[var(--semantic-loss)]"
                : "bg-[var(--semantic-profit-soft)]/30 text-[var(--semantic-profit)]"
            )}
          >
            <div className="flex items-center gap-2">
              {alpha.vetoFightingTrades > 0 ? (
                <ShieldWarning size={16} weight="fill" className="shrink-0" />
              ) : (
                <ShieldCheck size={16} weight="fill" className="shrink-0" />
              )}
              <span className="font-medium">
                {alpha.vetoFightingTrades > 0
                  ? isId
                    ? `Audit Veto: ${alpha.vetoFightingTrades} trade dieksekusi melawan Hard Veto Watch (Total ${formatSignedR(alpha.vetoFightingTotalR)}).`
                    : `Veto Audit: ${alpha.vetoFightingTrades} trade(s) executed against an active Watch Hard Veto (Total ${formatSignedR(alpha.vetoFightingTotalR)}).`
                  : isId
                    ? "Audit Veto Bersih: 0 trade melawan Hard Veto makro aktif."
                    : "Clean Veto Discipline: 0 trades executed against active macro Hard Vetoes."}
              </span>
            </div>
            {alpha.vetoFightingTrades > 0 && (
              <span className="font-mono-num text-[11px] font-semibold">
                {formatSignedR(alpha.vetoFightingTotalR)}
              </span>
            )}
          </div>

          <div className="grid divide-y divide-[var(--border-subtle)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="overflow-x-auto lg:col-span-7">
              <div className="grid grid-cols-[minmax(112px,1.2fr)_minmax(50px,1fr)_52px_58px_66px] items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 px-4 py-2.5 font-mono-num text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase sm:px-6">
                <span>{isId ? "Tier Keselarasan" : "Alignment Tier"}</span>
                <span>{isId ? "Distribusi R" : "R Distribution"}</span>
                <span className="text-right">WR</span>
                <span className="text-right">Avg R</span>
                <span className="text-right">Net R</span>
              </div>
              <BucketBreakdownRows rows={attribution.byAlignmentTier} isId={isId} localizeKeys />
            </div>

            <div className="overflow-x-auto lg:col-span-5">
              <div className="grid grid-cols-[minmax(112px,1.2fr)_minmax(50px,1fr)_52px_58px_66px] items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 px-4 py-2.5 font-mono-num text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase sm:px-6">
                <span>{isId ? "Kuadran Dalio" : "Dalio Quadrant"}</span>
                <span>{isId ? "Distribusi R" : "R Distribution"}</span>
                <span className="text-right">WR</span>
                <span className="text-right">Avg R</span>
                <span className="text-right">Net R</span>
              </div>
              <BucketBreakdownRows rows={attribution.byQuadrant} isId={isId} />
            </div>
          </div>
        </>
      )}
    </section>
  )
})
