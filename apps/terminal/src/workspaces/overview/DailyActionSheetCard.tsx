import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CalendarBlank, ListNumbers } from "@phosphor-icons/react"
import type { DecisionActionBucket } from "@phark/shared"
import { watchI101Api, type AssetImpactItem } from "@/lib/api"
import type { CalculationReceiptData } from "@/lib/auditReceipts"
import { formatNumber, formatSigned, humanizeStatusToken } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  formatActionRuleSummary,
  normalizeDecisionSheetResponse
} from "./dailyActionSheetHelpers"
import { DailyActionSheetRows } from "./DailyActionSheetRows"

type BucketFilter = "ALL" | DecisionActionBucket

interface DailyActionSheetCardProps {
  readonly isId: boolean
  readonly impactAssets: readonly AssetImpactItem[]
  readonly activeRegimeScore: number | null
  readonly activeQuadrant: string | null
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function DailyActionSheetCard({
  isId,
  impactAssets,
  activeRegimeScore,
  activeQuadrant,
  onOpenAssetDeepDive
}: DailyActionSheetCardProps) {
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>("ALL")

  const sheetQuery = useQuery({
    queryKey: ["watch", "i101", "decision-sheet"],
    queryFn: () => watchI101Api.decisionSheet(),
    staleTime: 60_000,
    retry: false
  })

  const normalized = useMemo(
    () =>
      sheetQuery.data
        ? normalizeDecisionSheetResponse(sheetQuery.data, {
            regimeScore: activeRegimeScore,
            quadrant: activeQuadrant
          })
        : null,
    [sheetQuery.data, activeRegimeScore, activeQuadrant]
  )

  const assetsBySymbol = useMemo(
    () => new Map(impactAssets.map((a) => [a.symbol.toUpperCase(), a])),
    [impactAssets]
  )

  const filteredItems = useMemo(() => {
    if (!normalized) return []
    if (bucketFilter === "ALL") return normalized.items
    return normalized.items.filter((row) => row.bucket === bucketFilter)
  }, [normalized, bucketFilter])

  const decisionReceipt = useMemo<CalculationReceiptData | null>(() => {
    if (!normalized || normalized.items.length === 0) return null
    return {
      id: "daily_action_sheet",
      title: isId ? "Audit Daily Action Sheet Terpadu" : "Unified Daily Action Sheet Audit",
      subtitle: isId
        ? "Resolusi konflik multi-horizon, haircut sistemik ΔAR Z, dan batas skala risiko terkuantisasi (0.25×)"
        : "Multi-horizon conflict rulebook, systemic ΔAR Z haircut, and quantized 0.25× risk scalar",
      headlineValue: `${normalized.summary.avgRiskScalar.toFixed(2)}× avg (${normalized.summary.topLongsCount}L / ${normalized.summary.topShortsCount}S / ${normalized.summary.waitPullbackCount}W / ${normalized.summary.flatVetoedCount}F)`,
      asOf: normalized.asOf ?? "—",
      formula: "maxRiskScalar = floor_0.25(min(direction_caps) * wf_decay * systemic_delta_ar); < 0.25 => 0.00 (FLAT)",
      params: [
        { label: "Regime Score", value: normalized.regimeScore !== null ? formatSigned(normalized.regimeScore, 2) : "—" },
        { label: "Dalio Quadrant", value: normalized.dalioQuadrant ?? "—" },
        { label: "Systemic ΔAR Z", value: normalized.deltaArZ !== null ? `${formatSigned(normalized.deltaArZ, 2)}σ` : "—" },
        { label: "PIT Assets Ranked", value: String(normalized.summary.totalAssets) }
      ],
      steps: normalized.items.slice(0, 14).map((row) => ({
        label: `#${row.rank} ${row.symbol}`,
        seriesId: `PRICE:${row.symbol}`,
        rawValue: `20D ${formatSigned(row.score20d, 0)}${row.scoreFast1_5d !== null ? ` · 1–5D ${formatSigned(row.scoreFast1_5d, 0)}` : ""}`,
        transformed: formatActionRuleSummary(row, isId),
        weight: row.direction,
        contribution: `${row.maxRiskScalar.toFixed(2)}× (${row.horizon})`,
        asOf: normalized.asOf ?? undefined
      }))
    }
  }, [normalized, isId])

  if (sheetQuery.isPending) {
    return (
      <Card className="space-y-3 p-4">
        <Skeleton className="h-6 w-64" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
        <Skeleton className="h-52 w-full" />
      </Card>
    )
  }

  if (sheetQuery.isError || !normalized || normalized.items.length === 0) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
        <div className="space-y-0.5">
          <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-foreground uppercase">
            <ListNumbers size={14} className="text-[var(--accent-phi)]" />
            <span>{isId ? "Daily Action Sheet Terpadu" : "Unified Daily Action Sheet"}</span>
          </div>
          <p className="text-[var(--ink-secondary)]">
            {sheetQuery.isError
              ? isId
                ? "Gagal memuat Daily Action Sheet dari server."
                : "Unable to load the Daily Action Sheet from the server."
              : isId
                ? "Belum ada baris keputusan makro tersedia untuk sesi ini."
                : "No ranked macro decision rows available yet for this session."}
          </p>
        </div>
        <Button variant="outline" size="xs" onClick={() => void sheetQuery.refetch()}>
          {isId ? "Muat Ulang" : "Reload"}
        </Button>
      </Card>
    )
  }

  const tabs: readonly {
    readonly id: BucketFilter
    readonly label: string
    readonly count: number
  }[] = [
    { id: "ALL", label: isId ? "Semua" : "All", count: normalized.summary.totalAssets },
    { id: "TOP_LONGS", label: "Top Longs", count: normalized.summary.topLongsCount },
    { id: "TOP_SHORTS", label: "Top Shorts", count: normalized.summary.topShortsCount },
    {
      id: "WAIT_PULLBACK",
      label: isId ? "Tunggu Pullback" : "Wait Pullback",
      count: normalized.summary.waitPullbackCount
    },
    { id: "FLAT_VETOED", label: "Flat / Vetoed", count: normalized.summary.flatVetoedCount }
  ]

  const nearestEv = normalized.nearestEvent48h

  return (
    <Card className="min-w-0 max-w-full space-y-3 overflow-hidden border-[var(--accent-phi)]/35 p-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <ListNumbers size={16} className="text-[var(--accent-phi)]" />
            <h2 className="font-mono-num text-xs font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? "Daily Action Sheet Terpadu (Peringkat Eksekusi)"
                : "Unified Ranked Daily Action Sheet"}
            </h2>
            {normalized.asOf && <Badge variant="outline">EOD {normalized.asOf}</Badge>}
            {normalized.isFallbackSynthesis && (
              <Badge variant="warn">
                {isId ? "Sintesis Rulebook Live" : "Live Rulebook Synthesis"}
              </Badge>
            )}
            {normalized.openBookSummary.conflictCount > 0 && (
              <Badge variant={normalized.openBookSummary.vetoConflictCount > 0 ? "loss" : "warn"}>
                {normalized.openBookSummary.conflictCount}{" "}
                {isId ? "Konflik Book CRM" : "CRM Book Conflicts"}
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            {isId
              ? "Urutan aksi lintas aset dengan resolusi konflik multi-horizon, batas skala risiko, trigger & invalidasi numerik, serta ekspektansi kondisional PIT."
              : "Ranked execution queue with conflict rulebook resolution, max risk scalars, numeric entry/invalidation levels, and PIT conditional expectancy."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {decisionReceipt && <AuditMathButton receipt={decisionReceipt} />}
          <AuditExportMenu
            title="Unified Daily Action Sheet"
            formula="maxRiskScalar = floor_0.25(min(direction_caps) * wf_decay * systemic_delta_ar)"
            csvFilename={`arkwatch-daily-action-sheet-${normalized.asOf ?? "latest"}.csv`}
            csvHeaders={[
              "rank",
              "symbol",
              "bucket",
              "direction",
              "horizon",
              "score_20d",
              "score_1_5d",
              "max_risk_scalar",
              "rule_fired",
              "rules_applied",
              "entry_trigger",
              "invalidation_level",
              "fair_value_z",
              "stretch_20_atr",
              "hit_rate_20d_pct",
              "cvar5_20d_pct"
            ]}
            csvRows={normalized.items.map((row) => [
              row.rank,
              row.symbol,
              row.bucket,
              row.direction,
              row.horizon,
              row.score20d,
              row.scoreFast1_5d ?? "",
              row.maxRiskScalar,
              row.ruleFired,
              row.rulesApplied.join("|"),
              row.entryTrigger ?? "",
              row.invalidationLevel ?? "",
              row.fairValueZ ?? "",
              row.stretch20Atr ?? "",
              row.conditionalExpectancy?.hitRate20dPct ?? "",
              row.conditionalExpectancy?.cvar5_20dPct ?? ""
            ])}
            seriesIds={normalized.items.slice(0, 6).map((row) => `PRICE:${row.symbol}`)}
          />
          {tabs.map((tab) => {
            const active = bucketFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBucketFilter(tab.id)}
                className={cn(
                  "font-mono-num inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] transition-colors sm:min-h-7 sm:px-2",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-80">({tab.count})</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="min-w-0 rounded-[4px] border border-border bg-secondary/40 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Rata-Rata Skala Risiko" : "Avg Risk Scalar"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
            {normalized.summary.avgRiskScalar.toFixed(2)}×
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {normalized.summary.topLongsCount}L · {normalized.summary.topShortsCount}S ·{" "}
            {normalized.summary.waitPullbackCount}W · {normalized.summary.flatVetoedCount}F
          </div>
        </div>

        <div className="min-w-0 rounded-[4px] border border-border bg-secondary/40 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Kuadran & Rezim" : "Regime Quadrant"}
          </div>
          <div
            className="font-mono-num mt-0.5 line-clamp-2 text-[13px] leading-snug font-semibold break-words text-foreground"
            title={normalized.dalioQuadrant ? humanizeStatusToken(normalized.dalioQuadrant) : undefined}
          >
            {normalized.dalioQuadrant ? humanizeStatusToken(normalized.dalioQuadrant) : "—"}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Skor Rezim" : "Regime Score"}{" "}
            {normalized.regimeScore !== null ? formatSigned(normalized.regimeScore, 2) : "—"}
          </div>
        </div>

        <div className="min-w-0 rounded-[4px] border border-border bg-secondary/40 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Sistemik" : "Systemic"}{" "}
            <GlossaryTerm termKey="absorption_ratio" label="ΔAR Z" className="text-[10px] font-semibold text-[var(--ink-primary)]" />
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{
              color:
                normalized.deltaArZ === null
                  ? "var(--ink-muted)"
                  : normalized.deltaArZ > 1.5
                    ? "var(--semantic-loss)"
                    : normalized.systemicElevated
                      ? "var(--semantic-warn)"
                      : "var(--semantic-profit)"
            }}
          >
            {normalized.deltaArZ !== null ? `${formatSigned(normalized.deltaArZ, 2)}σ` : "—"}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {normalized.deltaArZ !== null && normalized.deltaArZ > 1.5
              ? isId
                ? "Kopling Tinggi (>1.5σ → Cap 0.5×)"
                : "Elevated (>1.5σ → 0.5× Cap)"
              : normalized.systemicElevated
                ? isId
                  ? "Kopling Meningkat (1.0–1.5σ → Cap 0.75×)"
                  : "Elevated (1.0–1.5σ → 0.75× Cap)"
                : normalized.systemicStatus
                  ? humanizeStatusToken(normalized.systemicStatus)
                  : isId
                    ? "Stabil"
                    : "Contained"}
          </div>
        </div>

        <div className="min-w-0 rounded-[4px] border border-border bg-secondary/40 p-2.5">
          <div className="font-mono-num flex items-center gap-1 text-[10px] text-[var(--ink-muted)] uppercase">
            <CalendarBlank size={11} />
            <span>{isId ? "Event Terdekat <48j" : "Nearest <48h Event"}</span>
          </div>
          <div
            className="font-mono-num mt-0.5 line-clamp-2 text-[13px] leading-snug font-semibold break-words"
            style={{
              color: nearestEv?.active ? "var(--semantic-warn)" : "var(--semantic-profit)"
            }}
            title={nearestEv?.title ?? undefined}
          >
            {nearestEv?.active && nearestEv.title
              ? nearestEv.title
              : isId
                ? "Bebas Rilis <48j"
                : "Clear <48h Window"}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {nearestEv?.active && nearestEv.hoursUntil !== null
              ? `T−${formatNumber(nearestEv.hoursUntil, 1)}h · ${nearestEv.impact ?? "HIGH"}`
              : isId
                ? "Tidak ada batas pra-event"
                : "No pre-event risk cap"}
          </div>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-[5px] border border-border bg-secondary/25 px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Tidak ada aset pada kategori filter ini saat ini."
            : "No assets currently fall in this action bucket."}
        </div>
      ) : (
        <DailyActionSheetRows
          isId={isId}
          items={filteredItems}
          assetsBySymbol={assetsBySymbol}
          regimeScore={normalized.regimeScore}
          dalioQuadrant={normalized.dalioQuadrant}
          sheetAsOf={normalized.asOf}
          onOpenAssetDeepDive={onOpenAssetDeepDive}
        />
      )}
    </Card>
  )
}
