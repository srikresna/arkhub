import { ArrowRight, BookOpen, GitBranch } from "@phosphor-icons/react"
import type { LocaleCode } from "@/context/TerminalContext"
import type { WatchCatalogDomainItem, WatchCatalogSeriesItem } from "@/lib/api"
import { humanizeStatusToken } from "@/lib/format"
import { buildWikiUrl, type PageId } from "@/lib/navigation"
import type { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { RichMetricChart, type OverlaySeriesOption } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { resolveSeriesGlossaryKey } from "@/components/funnel/ProvenanceDrawer"
import {
  humanizeUnitText,
  isFractionBpsUnit,
  type getSeriesBeginnerGuide
} from "@/components/funnel/seriesEducation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  cleanSeriesDisplayName,
  DOMAIN_TO_PAGE,
  getHumanDomainLabel
} from "./catalogMetadata"

export function formatRawObservationValue(
  val: number,
  unit?: string,
  seriesId?: string
): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  if (isFractionBpsUnit(unit, seriesId)) {
    const bps = val * 10_000
    return bps.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }
  if (Number.isInteger(val)) return val.toLocaleString("en-US")
  const abs = Math.abs(val)
  const digits = abs < 0.1 ? 4 : abs < 20 ? 4 : 2
  return val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: Math.max(digits, 5)
  })
}

export type CatalogTableRow = {
  readonly date: string
  readonly series_id: string
  readonly value: number
  readonly unit: string
}

interface CatalogSeriesDetailProps {
  readonly locale: LocaleCode
  readonly isId: boolean
  readonly selectedSeriesId: string
  readonly selectedItem: WatchCatalogSeriesItem | null
  readonly selectedPoints: readonly (readonly [string, number])[]
  readonly isSeriesLoading?: boolean
  readonly isSeriesError?: boolean
  readonly onRetrySeries?: () => void
  readonly selectedGuide: ReturnType<typeof getSeriesBeginnerGuide>
  readonly overlayOptions: readonly OverlaySeriesOption[]
  readonly verdictInput: ReturnType<typeof buildSeriesVerdictInput>
  readonly tableRows: readonly CatalogTableRow[]
  readonly onOpenSeriesProvenance: (seriesId: string) => void
  readonly onOpenGlossary?: (key: string) => void
}

export function prepareCatalogChartSeries(
  points: readonly (readonly [string, number])[],
  unit?: string,
  seriesId?: string
): {
  readonly points: readonly (readonly [string, number])[]
  readonly unit: string
  readonly decimals?: number
} {
  if (isFractionBpsUnit(unit, seriesId)) {
    return {
      points: points.map(([ts, v]) => [ts, v * 10_000] as const),
      unit: "bps",
      decimals: 1
    }
  }
  return {
    points,
    unit: unit ?? ""
  }
}

export function CatalogSeriesDetail({
  locale,
  isId,
  selectedSeriesId,
  selectedItem,
  selectedPoints,
  isSeriesLoading = false,
  isSeriesError = false,
  onRetrySeries,
  selectedGuide,
  overlayOptions,
  verdictInput,
  tableRows,
  onOpenSeriesProvenance,
  onOpenGlossary
}: CatalogSeriesDetailProps) {
  const glossaryKey = resolveSeriesGlossaryKey(selectedSeriesId)
  const chartSeries = prepareCatalogChartSeries(
    selectedPoints,
    selectedItem?.unit,
    selectedSeriesId
  )
  const numLocale = isId ? "id-ID" : "en-US"
  const obsBadgeText =
    selectedPoints.length > 0
      ? `${selectedPoints.length.toLocaleString(numLocale)} obs`
      : isSeriesLoading
        ? selectedItem && selectedItem.obsCount > 0
          ? `${selectedItem.obsCount.toLocaleString(numLocale)} obs`
          : isId
            ? "Memuat..."
            : "Loading..."
        : selectedItem && selectedItem.obsCount > 0
          ? `${selectedItem.obsCount.toLocaleString(numLocale)} obs`
          : "0 obs"
  return (
    <div className="space-y-3 lg:col-span-8">
      {isSeriesLoading ? (
        <Skeleton className="h-[400px] w-full" />
      ) : isSeriesError ? (
        <Card className="flex flex-wrap items-center justify-between gap-2 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-4 text-xs text-[var(--semantic-loss)]">
          <span>
            {isId
              ? `Gagal memuat riwayat seri ${selectedSeriesId}.`
              : `Failed to load history for ${selectedSeriesId}.`}
          </span>
          {onRetrySeries && (
            <Button variant="outline" size="xs" onClick={onRetrySeries}>
              {isId ? "Coba Lagi" : "Retry"}
            </Button>
          )}
        </Card>
      ) : (
        <RichMetricChart
          key={selectedSeriesId}
          title={selectedItem ? cleanSeriesDisplayName(selectedItem.name) : selectedSeriesId}
          subtitle={
            selectedItem
              ? `${selectedItem.block} · ${selectedItem.primarySource} · ${selectedItem.freq} · ${selectedItem.obsCount.toLocaleString("en-US")} obs`
              : undefined
          }
          seriesId={selectedSeriesId}
          unit={chartSeries.unit}
          decimals={chartSeries.decimals}
          points={chartSeries.points}
          defaultRange="1Y"
          overlayOptions={overlayOptions}
          wikiHref={buildWikiUrl("/governance/data-catalog/", locale)}
          height={320}
        />
      )}

      <Card className="grid grid-cols-1 gap-3 border-[var(--accent-phi)]/25 bg-[var(--accent-phi-soft)]/20 p-3.5 text-xs md:grid-cols-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "Apa yang Diukur Seri Ini" : "What This Series Measures"}
            </div>
            {glossaryKey && (
              <div className="flex items-center gap-1.5">
                <GlossaryTerm
                  termKey={glossaryKey}
                  label={isId ? "Definisi Istilah" : "Term Definition"}
                  className="font-mono-num text-[10px]"
                />
                {onOpenGlossary && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenGlossary(glossaryKey)
                    }}
                    className="gap-1 text-[10px]"
                  >
                    <BookOpen size={11} aria-hidden="true" />
                    <span>{isId ? "Glosarium" : "Glossary"}</span>
                  </Button>
                )}
              </div>
            )}
          </div>
          <p className="leading-relaxed text-foreground">
            {isId ? selectedGuide.explainsId : selectedGuide.explainsEn}
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
            {isId ? "Cara Membaca untuk Trading" : "How to Read for Trading"}
          </div>
          <p className="leading-relaxed text-[var(--ink-secondary)]">
            {isId ? selectedGuide.readId : selectedGuide.readEn}
          </p>
        </div>
      </Card>

      {isSeriesLoading && selectedPoints.length === 0 ? (
        <Skeleton className="h-20 w-full" />
      ) : (
        <LiveVerdictBanner
          input={verdictInput}
          label={
            isId ? `Kesimpulan Live · ${selectedSeriesId}` : `Live Verdict · ${selectedSeriesId}`
          }
        />
      )}

      <CollapsibleDeepDive
        title={
          isId
            ? `Tabel Observasi Mentah · ${selectedSeriesId}`
            : `Raw Observations Table · ${selectedSeriesId}`
        }
        badge={obsBadgeText}
        csvFilename={selectedSeriesId}
        csvRows={tableRows}
        wikiHref={buildWikiUrl("/governance/data-catalog/", locale)}
        isId={isId}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
              {selectedItem?.firstTs
                ? `Range: ${selectedItem.firstTs} → ${selectedItem.latestTs ?? "—"}`
                : ""}
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => onOpenSeriesProvenance(selectedSeriesId)}
              className="gap-1"
            >
              <GitBranch size={12} />
              <span>{isId ? "Audit Sumber & Vintage" : "Inspect Source & Vintage"}</span>
            </Button>
          </div>

          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[var(--ink-muted)]">
                  <th className="py-1.5 pr-3">{isId ? "Tanggal" : "Date"}</th>
                  <th className="py-1.5 pr-3">{isId ? "Nilai Mentah" : "Raw Value"}</th>
                  <th className="py-1.5">{isId ? "Unit" : "Unit"}</th>
                </tr>
              </thead>
              <tbody className="font-mono-num">
                {tableRows.slice(0, 60).map((r) => (
                  <tr key={r.date} className="border-b border-border/60">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{r.date}</td>
                    <td className="py-1.5 pr-3 font-semibold whitespace-nowrap">
                      {formatRawObservationValue(r.value, r.unit, r.series_id)}
                    </td>
                    <td className="py-1.5 text-[var(--ink-muted)]">
                      {humanizeUnitText(r.unit, r.series_id) || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}

interface CatalogDomainsCardProps {
  readonly isId: boolean
  readonly domains: readonly WatchCatalogDomainItem[]
  readonly onInspectDomain: (dom: WatchCatalogDomainItem) => void
  readonly onNavigatePage: (page: PageId) => void
}

export function CatalogDomainsCard({
  isId,
  domains,
  onInspectDomain,
  onNavigatePage
}: CatalogDomainsCardProps) {
  if (domains.length === 0) return null

  return (
    <Card className="p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-foreground uppercase">
          {isId
            ? "Domain Data Institusi & Intelijen Terkoleksi (Klik untuk Inspeksi Tabel & CSV)"
            : "Collected Institutional Flow & Intel Domains (Click to Inspect Raw Table & CSV)"}
        </h3>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {domains.length} domains
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {domains.map((dom) => {
          const target = DOMAIN_TO_PAGE[dom.domain]
          return (
            <div
              key={dom.domain}
              className="flex flex-col justify-between rounded-[5px] border border-border bg-secondary/35 p-3 text-left transition-colors hover:border-[var(--accent-phi)]"
            >
              <button
                type="button"
                onClick={() => onInspectDomain(dom)}
                className="flex w-full cursor-pointer flex-col text-left"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {getHumanDomainLabel(dom, isId)}
                  </span>
                  <Badge variant="outline" className="shrink-0">
                    {humanizeStatusToken(dom.category)}
                  </Badge>
                </div>
                <div className="font-mono-num mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                  <span className="truncate">
                    {dom.rowCount.toLocaleString("en-US")} rows · {dom.entityCount} ent
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-[var(--accent-phi)]">
                    {dom.latestTs ?? "—"}
                  </span>
                </div>
              </button>
              <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => onInspectDomain(dom)}
                  className="font-mono-num cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                >
                  {isId ? "Inspeksi Tabel & CSV" : "Inspect Table & CSV"}
                </button>
                {target && (
                  <button
                    type="button"
                    onClick={() => onNavigatePage(target)}
                    className="font-mono-num inline-flex cursor-pointer items-center gap-0.5 text-[var(--ink-secondary)] hover:text-foreground"
                  >
                    <span>{isId ? "Buka Desk" : "Open View"}</span>
                    <ArrowRight size={10} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
