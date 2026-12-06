import { memo, useMemo, useState } from "react"
import { ArrowDownRight, ArrowUpRight, Scales, WarningCircle } from "@phosphor-icons/react"
import { MENTOR_MISTAKE_TAGS, type JournalAnalyticsSummary } from "@phark/shared"
import { SegmentedTabs } from "./ui/Primitives"
import { WatchAttributionCard } from "./analytics/WatchAttributionCard"
import { cn } from "../lib/cn"

type MatrixMode = "session" | "weekday" | "symbol"

const MISTAKE_MAP = new Map<string, { labelId: string; labelEn: string }>(
  MENTOR_MISTAKE_TAGS.map((t) => [t.id, { labelId: t.labelId, labelEn: t.labelEn }])
)

export const EdgeDiscoveryPanel = memo(function EdgeDiscoveryPanel({
  analytics,
  locale
}: {
  analytics: JournalAnalyticsSummary
  locale: "id" | "en"
}) {
  const isId = locale === "id"
  const [matrixMode, setMatrixMode] = useState<MatrixMode>("session")

  const rows = useMemo(
    () =>
      matrixMode === "session"
        ? analytics.sessionBreakdown
        : matrixMode === "weekday"
          ? analytics.weekdayBreakdown
          : analytics.symbolBreakdown,
    [matrixMode, analytics.sessionBreakdown, analytics.weekdayBreakdown, analytics.symbolBreakdown]
  )

  const maxAbsR = useMemo(
    () => Math.max(1, ...rows.map((r) => (Number.isFinite(r.totalR) ? Math.abs(r.totalR) : 0))),
    [rows]
  )
  const topMistakes = useMemo(
    () => analytics.mistakeBreakdown.slice(0, 5),
    [analytics.mistakeBreakdown]
  )
  const { onPlan, offPlan, adherencePct, costOfIndisciplineR } = analytics.planAdherence

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <div>
          <p className="font-mono-num text-[10px] font-medium tracking-[0.18em] text-[var(--accent-phi)] uppercase">
            EDGE DISCOVERY · LEAK DETECTOR
          </p>
          <h2 className="font-editorial mt-1 text-2xl font-normal text-[var(--ink-primary)]">
            {isId ? "Matriks Edge & Kebocoran Eksekusi" : "Execution Edge & Leak Matrix"}
          </h2>
        </div>

        <SegmentedTabs<MatrixMode>
          compact
          value={matrixMode}
          onChange={setMatrixMode}
          ariaLabel="Edge breakdown dimension"
          options={[
            { value: "session", label: isId ? "Killzone" : "Killzones" },
            { value: "weekday", label: isId ? "Hari" : "Weekday" },
            { value: "symbol", label: isId ? "Instrumen" : "Symbols" }
          ]}
        />
      </div>

      {analytics.insights.length > 0 ? (
        <div
          className={cn(
            "grid divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 md:divide-x md:divide-y-0",
            analytics.insights.length === 1
              ? "md:grid-cols-1"
              : analytics.insights.length === 2
                ? "md:grid-cols-2"
                : "md:grid-cols-3"
          )}
        >
          {analytics.insights.map((ins, idx) => (
            <div key={idx} className="space-y-1.5 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-1.5">
                {ins.kind === "edge" ? (
                  <ArrowUpRight size={14} className="text-[var(--semantic-profit)]" />
                ) : ins.kind === "leak" ? (
                  <ArrowDownRight size={14} className="text-[var(--semantic-loss)]" />
                ) : (
                  <Scales size={14} className="text-[var(--accent-phi)]" />
                )}
                <span
                  className={cn(
                    "font-mono-num text-[10px] font-semibold tracking-[0.14em] uppercase",
                    ins.kind === "edge"
                      ? "text-[var(--semantic-profit)]"
                      : ins.kind === "leak"
                        ? "text-[var(--semantic-loss)]"
                        : "text-[var(--accent-phi)]"
                  )}
                >
                  {ins.kind === "edge"
                    ? isId
                      ? "EDGE UTAMA"
                      : "PRIMARY EDGE"
                    : ins.kind === "leak"
                      ? isId
                        ? "LEAK TERDETEKSI"
                        : "DETECTED LEAK"
                      : isId
                        ? "DISIPLIN PLAN"
                        : "PLAN DISCIPLINE"}
                </span>
              </div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                {isId ? ins.titleId : ins.titleEn}
              </p>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isId ? ins.detailId : ins.detailEn}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid divide-y divide-[var(--border-subtle)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="overflow-x-auto lg:col-span-7">
          <div className="min-w-[380px]">
          <div className="grid grid-cols-[128px_1fr_64px_64px_76px] items-center border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 px-5 py-2.5 font-mono-num text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase sm:px-6">
            <span>
              {matrixMode === "session"
                ? "Killzone"
                : matrixMode === "weekday"
                  ? isId
                    ? "Hari (NY)"
                    : "Day (NY)"
                  : isId
                    ? "Simbol"
                    : "Symbol"}
            </span>
            <span>{isId ? "Distribusi R" : "R Distribution"}</span>
            <span className="text-right">WR</span>
            <span className="text-right">Avg R</span>
            <span className="text-right">Net R</span>
          </div>

          {rows.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Belum ada data trade pada dimensi ini."
                : "No trade records yet for this dimension."}
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]/75">
              {rows.map((row) => {
                const barPct = Math.min(100, Math.round((Math.abs(row.totalR) / maxAbsR) * 100))
                const isPos = row.totalR > 0
                const isNeg = row.totalR < 0
                return (
                  <div
                    key={row.key}
                    className="grid grid-cols-[128px_1fr_64px_64px_76px] items-center gap-2 px-5 py-3 text-xs sm:px-6"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--ink-primary)]">{row.label}</p>
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {row.trades}T · {row.wins}W/{row.losses}L
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                        {row.trades > 0 && row.totalR !== 0 ? (
                          <div
                            className={cn(
                              "h-full rounded-[2px]",
                              isPos ? "bg-[var(--accent-phi)]" : "bg-[var(--semantic-loss)]"
                            )}
                            style={{ width: `${Math.max(4, barPct)}%` }}
                          />
                        ) : null}
                      </div>
                    </div>

                    <span className="font-mono-num text-right text-[var(--ink-secondary)]">
                      {row.trades > 0 ? `${row.winrate}%` : "-"}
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
                      {row.trades > 0
                        ? `${row.avgR > 0 ? "+" : ""}${row.avgR.toFixed(2)}R`
                        : "-"}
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
                      {row.trades > 0
                        ? `${row.totalR > 0 ? "+" : ""}${row.totalR.toFixed(2)}R`
                        : "-"}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          </div>
        </div>

        <div className="flex flex-col divide-y divide-[var(--border-subtle)] lg:col-span-5">
          <div className="space-y-3 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-num text-[10px] font-medium tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                {isId ? "BIAYA INDISIPLIN (ON-PLAN VS OFF-PLAN)" : "COST OF INDISCIPLINE"}
              </p>
              {adherencePct !== null ? (
                <span className="font-mono-num text-[11px] font-medium text-[var(--accent-phi)]">
                  {adherencePct}% On-Plan
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-2 divide-x divide-[var(--border-subtle)] rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55">
              <div className="p-3.5">
                <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  ON-PLAN
                </p>
                <p
                  className={cn(
                    "font-mono-num mt-1 text-xl font-semibold",
                    onPlan.totalR >= 0
                      ? "text-[var(--semantic-profit)]"
                      : "text-[var(--semantic-loss)]"
                  )}
                >
                  {onPlan.totalR > 0 ? "+" : ""}
                  {onPlan.totalR.toFixed(2)}R
                </p>
                <p className="font-mono-num mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                  {onPlan.trades}T · {onPlan.winrate}% WR
                </p>
              </div>
              <div className="p-3.5">
                <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  OFF-PLAN
                </p>
                <p
                  className={cn(
                    "font-mono-num mt-1 text-xl font-semibold",
                    offPlan.totalR < 0
                      ? "text-[var(--semantic-loss)]"
                      : "text-[var(--ink-primary)]"
                  )}
                >
                  {offPlan.totalR > 0 ? "+" : ""}
                  {offPlan.totalR.toFixed(2)}R
                </p>
                <p className="font-mono-num mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                  {offPlan.trades}T · {offPlan.winrate}% WR
                </p>
              </div>
            </div>

            {costOfIndisciplineR > 0 ? (
              <p className="border-l-2 border-[var(--semantic-loss)] pl-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? `Menghindari trade di luar Daily Plan berpotensi menghemat ${costOfIndisciplineR.toFixed(2)}R pada akunmu.`
                  : `Eliminating off-plan trades would have saved ${costOfIndisciplineR.toFixed(2)}R on your curve.`}
              </p>
            ) : null}
          </div>

          <div className="space-y-3 p-5 sm:p-6">
            <p className="font-mono-num text-[10px] font-medium tracking-[0.16em] text-[var(--ink-muted)] uppercase">
              {isId ? "POLA KESALAHAN (TAG MENTOR)" : "RECURRING MISTAKE TAGS"}
            </p>
            {analytics.mistakeBreakdown.length === 0 ? (
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                {isId
                  ? "Belum ada tag kesalahan mentor. Pola kebocoran muncul otomatis setelah jurnal direview."
                  : "No mentor mistake tags yet. Leak patterns surface automatically after review."}
              </p>
            ) : (
              <div className="space-y-2">
                {topMistakes.map((m) => {
                  const meta = MISTAKE_MAP.get(m.tag)
                  const label = meta ? (isId ? meta.labelId : meta.labelEn) : m.tag
                  return (
                    <div
                      key={m.tag}
                      className="flex items-center justify-between gap-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-[var(--ink-primary)]">
                        <WarningCircle size={13} className="text-[var(--semantic-loss)]" />
                        {label}
                      </span>
                      <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                        {m.count}x ·{" "}
                        <strong
                          className={
                            m.totalR < 0
                              ? "text-[var(--semantic-loss)]"
                              : "text-[var(--ink-primary)]"
                          }
                        >
                          {m.totalR > 0 ? "+" : ""}
                          {m.totalR.toFixed(2)}R
                        </strong>
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
      <WatchAttributionCard attribution={analytics.watchAttribution} locale={locale} />
    </div>
  )
})
