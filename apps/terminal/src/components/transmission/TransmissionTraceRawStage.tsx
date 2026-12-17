import { ArrowSquareOut, Database, Function as FunctionIcon, Table, WarningCircle } from "@phosphor-icons/react"
import type {
  TracePillarId,
  TraceStage1RawEvidence,
  TraceStage2PillarsAndFormulas
} from "@phark/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface TransmissionTraceRawStageProps {
  readonly stage2: TraceStage2PillarsAndFormulas
  readonly stage1: TraceStage1RawEvidence
  readonly showStage2: boolean
  readonly showStage1: boolean
  readonly highlightedPillar: TracePillarId | null
  readonly highlightedSeries: string | null
  readonly isId: boolean
  readonly onSelectSeries: (seriesId: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
  readonly onOpenCatalogSeries?: (seriesId: string) => void
}

function fmtSigned(v: number | null, d = 2): string {
  if (v === null || !Number.isFinite(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(d)}`
}

function fmtVal(v: number | null, d = 2): string {
  if (v === null || !Number.isFinite(v)) return "—"
  return Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : v.toFixed(d)
}

export function TransmissionTraceRawStage({
  stage2,
  stage1,
  showStage2,
  showStage1,
  highlightedPillar,
  highlightedSeries,
  isId,
  onSelectSeries,
  onOpenSeriesProvenance,
  onOpenCatalogSeries
}: TransmissionTraceRawStageProps) {
  return (
    <div className="space-y-3">
      {showStage2 && (
        <div className="space-y-2.5 rounded-[6px] border border-border bg-card/90 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <FunctionIcon size={14} className="text-[var(--accent-phi)]" />
              <span className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
                {isId
                  ? "Tahap 2 · 6 Pilar Makro (A–F) & Rumus Z-Score Asli"
                  : "Stage 2 · All 6 Macro Pillars (A–F) & Exact Z-Score Formulas"}
              </span>
            </div>
            <div className="font-mono-num flex flex-wrap items-center gap-1.5 text-[10px]">
              <Badge variant="outline">Dalio: {stage2.dalioQuadrant}</Badge>
              {stage2.regimeScore !== null && (
                <Badge variant="phi">
                  {isId ? "Skor Rezim" : "Regime"} {fmtSigned(stage2.regimeScore, 2)}
                </Badge>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {stage2.pillars.map((pillar) => {
              const isFocused = highlightedPillar === pillar.pillarId
              return (
                <div
                  key={pillar.pillarId}
                  className={cn(
                    "space-y-2 rounded-[5px] border p-2.5",
                    isFocused
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/25"
                      : pillar.isPrimaryForAsset
                        ? "border-border bg-secondary/25"
                        : "border-border/70 bg-secondary/10"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-[11px] font-semibold text-foreground">
                        {isId ? pillar.labelId : pillar.labelEn}
                      </span>
                      {pillar.isPrimaryForAsset && (
                        <Badge variant="phi">{isId ? "Utama Aset Ini" : "Primary"}</Badge>
                      )}
                    </div>
                    <div className="font-mono-num flex items-center gap-1.5 text-[11px]">
                      <span
                        className={cn(
                          "font-semibold",
                          pillar.value !== null && pillar.value >= 0.35
                            ? "text-[var(--semantic-profit)]"
                            : pillar.value !== null && pillar.value <= -0.35
                              ? "text-[var(--semantic-loss)]"
                              : "text-foreground"
                        )}
                      >
                        z {fmtSigned(pillar.value, 2)}
                      </span>
                      <Badge variant="outline">{pillar.state}</Badge>
                    </div>
                  </div>

                  {pillar.zFormula && (
                    <div className="font-mono-num overflow-x-auto rounded-[4px] border border-border/70 bg-background/70 px-2 py-1 text-[10px] text-[var(--ink-secondary)]">
                      {pillar.zFormula}
                    </div>
                  )}

                  {pillar.parts.length > 0 && (
                    <div className="space-y-1">
                      {pillar.parts.map((part) => (
                        <div
                          key={`${pillar.pillarId}-${part.seriesId}`}
                          className="flex flex-wrap items-center justify-between gap-1.5 rounded-[4px] border border-border/60 bg-card/80 px-2 py-1 text-[10px]"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectSeries(part.seriesId)}
                            className="font-mono-num cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                          >
                            {part.seriesId}
                          </button>
                          <div className="font-mono-num flex flex-wrap items-center gap-2 text-[9.5px] text-[var(--ink-secondary)]">
                            {part.role === "display" ? (
                              <span>{isId ? "Konteks" : "Context"}</span>
                            ) : (
                              <>
                                <span>w {part.weight !== null ? `${Math.round(part.weight * 100)}%` : "—"}</span>
                                <span>z {fmtSigned(part.z, 2)}</span>
                                <span className="font-semibold text-foreground">
                                  Σ {fmtSigned(part.contribution, 2)}
                                </span>
                              </>
                            )}
                            {part.latestValue !== null && <span>val {fmtVal(part.latestValue, 2)}</span>}
                            {part.ts && <span className="text-[var(--ink-muted)]">{part.ts}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {pillar.gaps.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[9.5px] text-[var(--ink-muted)]">
                      <WarningCircle size={11} className="shrink-0 text-[var(--semantic-warn)]" />
                      <span>
                        {isId
                          ? `${pillar.gaps.length} catatan kualitas data (${pillar.gaps[0]?.code})`
                          : `${pillar.gaps.length} lineage note(s) (${pillar.gaps[0]?.code})`}
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {showStage1 && (
        <div className="space-y-3 rounded-[6px] border border-border bg-card/90 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Database size={14} className="text-[var(--accent-phi)]" />
              <span className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
                {isId
                  ? `Tahap 1 · Bukti Data Mentah PG17 (${stage1.seriesCount} Seri · ${stage1.domainRowCount} Baris Raw)`
                  : `Stage 1 · Raw PG17 Evidence (${stage1.seriesCount} Series · ${stage1.domainRowCount} Raw Rows)`}
              </span>
            </div>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              watch_series_history + watch_domain_raw
            </span>
          </div>

          <div className="max-w-full overflow-x-auto rounded-[5px] border border-border bg-background/60">
            <table className="w-full min-w-[700px] border-collapse text-left text-[10.5px]">
              <thead>
                <tr className="font-mono-num border-b border-border bg-secondary/40 text-[9px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-1.5">{isId ? "Seri Mentah" : "Raw Series"}</th>
                  <th className="px-2 py-1.5">{isId ? "Nilai Terbaru" : "Latest"}</th>
                  <th className="px-2 py-1.5">20D Δ</th>
                  <th className="px-2 py-1.5">{isId ? "5 Observasi Terakhir" : "Last 5 Raw Obs"}</th>
                  <th className="px-2 py-1.5">{isId ? "Dipakai Oleh" : "Used By"}</th>
                  <th className="px-2.5 py-1.5 text-right">{isId ? "Audit" : "Inspect"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {stage1.seriesObservations.map((obs) => {
                  const isHi = highlightedSeries === obs.seriesId
                  return (
                    <tr
                      key={obs.seriesId}
                      className={cn(
                        "transition-colors hover:bg-secondary/25",
                        isHi && "bg-[var(--accent-phi-soft)]/30"
                      )}
                    >
                      <td className="px-2.5 py-1.5">
                        <div className="font-mono-num font-semibold text-foreground">{obs.seriesId}</div>
                        <div className="max-w-[200px] truncate text-[9.5px] text-[var(--ink-muted)]">
                          {obs.label}
                          {obs.source ? ` · ${obs.source}` : ""}
                        </div>
                      </td>
                      <td className="font-mono-num px-2 py-1.5">
                        <div className="font-semibold text-foreground">
                          {fmtVal(obs.latestValue, 3)}
                          {obs.unit ? ` ${obs.unit}` : ""}
                        </div>
                        <div className="text-[9px] text-[var(--ink-muted)]">{obs.latestTs ?? "—"}</div>
                      </td>
                      <td className="font-mono-num px-2 py-1.5">
                        <span
                          className={cn(
                            "font-semibold",
                            obs.delta20d !== null && obs.delta20d > 0
                              ? "text-[var(--semantic-profit)]"
                              : obs.delta20d !== null && obs.delta20d < 0
                                ? "text-[var(--semantic-loss)]"
                                : "text-[var(--ink-muted)]"
                          )}
                        >
                          {fmtSigned(obs.delta20d, 3)}
                        </span>
                      </td>
                      <td className="font-mono-num px-2 py-1.5 text-[9.5px] text-[var(--ink-secondary)]">
                        {obs.recentPoints.length > 0
                          ? obs.recentPoints.map(([, v]) => fmtVal(v, 2)).join(" → ")
                          : "—"}
                      </td>
                      <td className="px-2 py-1.5">
                        <div className="flex flex-wrap gap-1">
                          {obs.linkedPillars.map((pid) => (
                            <Badge key={`${obs.seriesId}-p-${pid}`} variant="outline">
                              P{pid}
                            </Badge>
                          ))}
                          {obs.linkedDrivers.slice(0, 1).map((drv) => (
                            <Badge key={`${obs.seriesId}-d-${drv}`} variant="phi" className="max-w-[140px] truncate">
                              {drv}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-2.5 py-1.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {onOpenSeriesProvenance && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => onOpenSeriesProvenance(obs.seriesId)}
                            >
                              {isId ? "Provenance" : "Provenance"}
                            </Button>
                          )}
                          {onOpenCatalogSeries && (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => onOpenCatalogSeries(obs.seriesId)}
                              aria-label={`${isId ? "Buka di katalog" : "Open in catalog"} ${obs.seriesId}`}
                            >
                              <ArrowSquareOut size={12} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {stage1.domainRawRows.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1.5">
                <Table size={13} className="text-[var(--accent-phi)]" />
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
                  {isId
                    ? "Baris Mentah Non-FRED (COT · CME · ETF · COMEX · EIA · FINRA · G7 CB · XCCY)"
                    : "Non-FRED Raw Domain Records (COT · CME · ETF · COMEX · EIA · FINRA · G7 CB · XCCY)"}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
                {stage1.domainRawRows.map((row, idx) => (
                  <div
                    key={`${row.domain}-${row.entityKey}-${row.recordTs}-${idx}`}
                    className="space-y-1 rounded-[5px] border border-border bg-secondary/20 px-2.5 py-2 text-[10px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="phi">{row.domain}</Badge>
                        <span className="font-mono-num font-semibold text-foreground">{row.entityKey}</span>
                      </div>
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        {row.recordTs} · {row.source}
                      </span>
                    </div>
                    {row.summaryMetrics.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {row.summaryMetrics.map((m) => (
                          <span
                            key={`${row.domain}-${row.entityKey}-${m.key}`}
                            className="font-mono-num rounded-[3px] border border-border/70 bg-card px-1.5 py-0.5 text-[9.5px] text-[var(--ink-secondary)]"
                          >
                            <span className="text-[var(--ink-muted)]">{m.key}:</span>{" "}
                            <span className="font-semibold text-foreground">{m.value}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
