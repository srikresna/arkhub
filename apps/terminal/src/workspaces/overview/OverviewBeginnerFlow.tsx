import { CalendarBlank, Clock, Pulse, ShieldWarning, TrendDown, TrendUp } from "@phosphor-icons/react"
import type { WaveCIntelBundle } from "@phark/shared"
import type { LocaleCode } from "@/context/TerminalContext"
import type {
  AssetImpactItem,
  MorningDigestAssetItem,
  MorningDigestAuctionItem,
  MorningDigestCalendarEvent,
  MorningDigestMaterialChange,
  MorningDigestPayload,
  WatchDecisionSheetResponse,
  WatchGexCtaResponse,
  WatchImpactResponse,
  WatchMacroResponse,
  WatchQuantCorrelationResponse,
  WatchQuantWorkbenchResponse
} from "@/lib/api"
import { formatSigned, localizeMaterialChangeMetric } from "@/lib/format"
import { stripDuplicateCalendarCountryPrefix } from "@/workspaces/events/intelHelpers"
import { buildWikiUrl, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { DailyAssetStoryCard } from "@/components/DailyAssetStoryCard"
import { HorizonAlignmentMatrix } from "@/components/HorizonAlignmentMatrix"
import { MacroDominoMap } from "@/components/MacroDominoMap"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { RegimeTimelineRibbon } from "@/components/RegimeTimelineRibbon"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface MorningDigestWithVetoes extends MorningDigestPayload {
  readonly vetoed_assets?: readonly MorningDigestAssetItem[]
}

function formatEventNumber(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, "")
}

interface OverviewBeginnerFlowProps {
  readonly assets: readonly AssetImpactItem[]
  readonly materialChanges: readonly MorningDigestMaterialChange[]
  readonly cashDrainFlag: boolean
  readonly seriesBundles: WatchMacroResponse["seriesBundles"]
  readonly liveOverrideMap: ReadonlyMap<
    string,
    { readonly score: number; readonly verdict: AssetImpactItem["verdict"] }
  >
  readonly activeQuadrant: string | null
  readonly activeRegimeScore: number | null
  readonly macroData?: WatchMacroResponse | null
  readonly impactData?: WatchImpactResponse | null
  readonly workbenchData?: WatchQuantWorkbenchResponse | null
  readonly correlationsData?: WatchQuantCorrelationResponse | Record<string, unknown> | null
  readonly gexCtaData?: WatchGexCtaResponse | null
  readonly decisionSheetData?: WatchDecisionSheetResponse | null
  readonly waveCData?: WaveCIntelBundle | null
  readonly onNavigatePage?: (page: PageId) => void
}

export function OverviewBeginnerFlow({
  assets,
  materialChanges,
  cashDrainFlag,
  seriesBundles,
  liveOverrideMap,
  activeQuadrant,
  activeRegimeScore,
  macroData = null,
  impactData = null,
  workbenchData = null,
  correlationsData = null,
  gexCtaData = null,
  decisionSheetData = null,
  waveCData = null,
  onNavigatePage
}: OverviewBeginnerFlowProps) {
  return (
    <>
      <DailyAssetStoryCard
        assets={assets}
        materialChanges={materialChanges}
        cashDrainFlag={cashDrainFlag}
      />

      <MacroDominoMap
        seriesBundles={seriesBundles}
        assets={assets}
        macroData={macroData}
        impactData={impactData}
        workbenchData={workbenchData}
        correlationsData={correlationsData}
        gexCtaData={gexCtaData}
        decisionSheetData={decisionSheetData}
        waveCData={waveCData}
      />

      <HorizonAlignmentMatrix
        assets={assets}
        liveOverrides={liveOverrideMap}
        quadrant={activeQuadrant}
        decisionSheetData={decisionSheetData}
        gexCtaData={gexCtaData}
      />

      <RegimeTimelineRibbon
        activeQuadrant={activeQuadrant}
        activeRegimeScore={activeRegimeScore}
        macroData={macroData}
        onNavigatePage={onNavigatePage}
      />
    </>
  )
}

interface OverviewDailyDigestSectionProps {
  readonly locale: LocaleCode
  readonly isId: boolean
  readonly digest: MorningDigestPayload | null
  readonly vetoedSymbols?: ReadonlySet<string>
  readonly changes: readonly MorningDigestMaterialChange[]
  readonly todayEvents: readonly MorningDigestCalendarEvent[]
  readonly upcomingAuctions: readonly MorningDigestAuctionItem[]
  readonly auctionsTotalB: number | null
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function OverviewDailyDigestSection({
  locale,
  isId,
  digest,
  vetoedSymbols,
  changes,
  todayEvents,
  upcomingAuctions,
  auctionsTotalB,
  onNavigatePage,
  onOpenAssetDeepDive
}: OverviewDailyDigestSectionProps) {
  const digestExt = digest as MorningDigestWithVetoes | null
  const rawAligned = Array.isArray(digestExt?.aligned_assets) ? digestExt.aligned_assets : []
  const rawVetoed = Array.isArray(digestExt?.vetoed_assets) ? digestExt.vetoed_assets : []
  const vetoedSet = new Set<string>(vetoedSymbols ?? [])
  for (const v of rawVetoed) {
    if (v.symbol) vetoedSet.add(v.symbol.toUpperCase())
  }
  const alignedFiltered = rawAligned.filter((a) => !vetoedSet.has(a.symbol.toUpperCase()))
  const mergedVetoedMap = new Map<string, MorningDigestAssetItem>()
  for (const v of rawVetoed) {
    mergedVetoedMap.set(v.symbol.toUpperCase(), v)
  }
  for (const a of rawAligned) {
    const symUp = a.symbol.toUpperCase()
    if (vetoedSet.has(symUp) && !mergedVetoedMap.has(symUp)) {
      mergedVetoedMap.set(symUp, { ...a, direction: "FLAT_VETOED" })
    }
  }
  const vetoedList = Array.from(mergedVetoedMap.values())

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Pulse size={14} aria-hidden="true" className="text-[var(--accent-phi)]" />
              <h3 className="text-xs font-semibold text-foreground uppercase">
                {isId ? "Perubahan Material Hari Ini" : "Material Changes Today"}
              </h3>
              <Badge variant={(digest?.summary?.high_severity_count ?? 0) > 0 ? "loss" : "secondary"}>
                {changes.length}
              </Badge>
              <GlossaryTerm
                termKey="morning_digest"
                label={isId ? "Ringkasan Pagi" : "Morning Digest"}
                className="font-mono-num text-[10px]"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage("events_news")}
              className="font-mono-num cursor-pointer text-[11px] text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Arus Berita →" : "News Feed →"}
            </button>
          </div>

          {digest && (isId ? digest.headline_id : digest.headline_en) && (
            <p className="mb-2.5 rounded-[5px] border border-border/70 bg-secondary/30 px-2.5 py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              {isId ? digest.headline_id : digest.headline_en}
            </p>
          )}

          {changes.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-border p-3 text-xs text-[var(--ink-muted)]">
              {isId
                ? "Tidak ada perubahan makro material yang melewati ambang batas sejak kemarin."
                : "No material macro changes exceeded thresholds since yesterday."}
            </div>
          ) : (
            <div className="space-y-2">
              {changes.slice(0, 5).map((ch, idx) => (
                <div
                  key={`${ch.id}-${idx}`}
                  className="rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Badge
                        variant={
                          String(ch.severity ?? "").toUpperCase() === "HIGH"
                            ? "loss"
                            : String(ch.severity ?? "").toUpperCase() === "MEDIUM"
                              ? "warn"
                              : "secondary"
                        }
                      >
                        {ch.severity ?? "INFO"}
                      </Badge>
                      <span className="truncate font-semibold text-foreground">
                        {isId ? ch.title_id : ch.title_en}
                      </span>
                    </div>
                    {ch.metric && (
                      <span className="font-mono-num shrink-0 text-[10px] font-semibold text-[var(--accent-phi)]">
                        {localizeMaterialChangeMetric(
                          ch.metric,
                          isId,
                          (ch as { readonly metric_en?: string | null }).metric_en,
                          (ch as { readonly metric_id?: string | null }).metric_id
                        )}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[var(--ink-secondary)]">
                    {isId ? ch.detail_id : ch.detail_en}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <CalendarBlank size={14} className="text-[var(--accent-phi)]" />
              <h3 className="text-xs font-semibold text-foreground uppercase">
                {isId ? "Agenda Ekonomi Hari Ini (WIB)" : "Today's Schedule (WIB)"}
              </h3>
              <Badge variant="phi">{todayEvents.length}</Badge>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage("events_calendar")}
              className="font-mono-num cursor-pointer text-[11px] text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Kalender Penuh →" : "Full Calendar →"}
            </button>
          </div>

          {todayEvents.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-border p-3 text-xs text-[var(--ink-muted)]">
              {isId
                ? "Tidak ada rilis ekonomi terjadwal dalam 24 jam ke depan."
                : "No scheduled economic releases within the next 24 hours."}
            </div>
          ) : (
            <div className="space-y-1.5">
              {todayEvents.slice(0, 5).map((ev) => (
                <div
                  key={ev.event_uid}
                  className="rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono-num inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)]">
                        <Clock size={10} />
                        {ev.time_wib}
                      </span>
                      <Badge
                        variant={
                          ev.importance === "HIGH"
                            ? "loss"
                            : ev.importance === "MEDIUM"
                              ? "warn"
                              : "outline"
                        }
                      >
                        {ev.country}
                      </Badge>
                      <span className="truncate font-medium text-foreground">
                        {stripDuplicateCalendarCountryPrefix(ev.name, ev.country) || ev.name}
                      </span>
                    </div>
                  </div>
                  {(ev.actual !== null || ev.consensus !== null || ev.previous !== null) && (
                    <div className="font-mono-num mt-1 flex flex-wrap gap-2.5 text-[10px] text-[var(--ink-muted)]">
                      {ev.actual !== null && (
                        <span className="font-semibold text-foreground">
                          Act {formatEventNumber(ev.actual)}
                        </span>
                      )}
                      {ev.consensus !== null && (
                        <span>Cons {formatEventNumber(ev.consensus)}</span>
                      )}
                      {ev.previous !== null && <span>Prev {formatEventNumber(ev.previous)}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-2 rounded-[5px] border border-border bg-secondary/50 px-3 py-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[var(--ink-secondary)]">
                {isId ? "Lelang US Treasury (5 Hari Kerja):" : "US Treasury Auctions (5BD):"}
                <strong className="ml-1.5 text-foreground">
                  {typeof auctionsTotalB === "number" ? `$${auctionsTotalB.toFixed(1)}B` : "—"}
                </strong>
              </span>
              <a
                href={buildWikiUrl("/start-here/explained/00-overview/", locale)}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--accent-phi)] hover:underline"
              >
                {isId ? "Panduan membaca di Wiki ↗" : "Reading guide on Wiki ↗"}
              </a>
            </div>
            {upcomingAuctions.length > 0 && (
              <div className="space-y-1 border-t border-border/60 pt-1.5">
                {upcomingAuctions.slice(0, 4).map((auc, idx) => (
                  <div
                    key={`${auc.cusip ?? auc.issue_date ?? idx}-${idx}`}
                    className="font-mono-num flex items-center justify-between gap-2 text-[10px]"
                  >
                    <span className="truncate text-[var(--ink-secondary)]">
                      {(auc.issue_date ?? auc.auction_date ?? "—").slice(5)}{" "}
                      {auc.security_term ?? ""} {auc.security_type ?? ""}
                    </span>
                    <span className="shrink-0 font-semibold text-foreground">
                      {typeof auc.offering_amt_b === "number"
                        ? `$${auc.offering_amt_b.toFixed(1)}B`
                        : "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {vetoedList.length > 0 && (
        <Card className="space-y-2 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/15 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldWarning size={14} className="text-[var(--semantic-loss)]" />
              <span className="font-mono-num text-[10px] font-semibold text-[var(--semantic-loss)] uppercase">
                {isId ? "Aset Ditahan Veto Risiko (FLAT 0.00×)" : "Risk-Vetoed Assets (FLAT 0.00×)"}
              </span>
            </div>
            <Badge variant="loss">{vetoedList.length}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {vetoedList.map((a) => (
              <button
                key={a.symbol}
                type="button"
                onClick={() => onOpenAssetDeepDive(a.symbol)}
                className="flex cursor-pointer flex-col rounded-[5px] border border-[var(--semantic-loss)]/40 bg-card/85 px-3 py-2 text-left transition-colors hover:border-[var(--semantic-loss)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ShieldWarning size={12} className="text-[var(--semantic-loss)]" />
                    <span className="font-mono-num font-semibold text-foreground">{a.symbol}</span>
                    <Badge variant="loss" className="text-[9px]">
                      VETO
                    </Badge>
                  </div>
                  <div className="font-mono-num flex items-center gap-1.5 text-[10px] text-[var(--semantic-loss)]">
                    <span>20D {formatSigned(a.score_20d, 0)}</span>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span>1–5D {formatSigned(a.score_1_5d, 0)}</span>
                  </div>
                </div>
                {(a.top_fast_trigger || a.top_driver_label) && (
                  <div className="mt-1 truncate text-[10px] text-[var(--ink-secondary)]">
                    {a.top_fast_trigger ?? a.top_driver_label}
                  </div>
                )}
              </button>
            ))}
          </div>
        </Card>
      )}

      {alignedFiltered.length > 0 && (
        <Card className="space-y-2 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Aset Paling Searah (20D + 1–5D)" : "Most Aligned Assets (20D + 1–5D)"}
            </span>
            <Badge variant="phi">{alignedFiltered.length}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {alignedFiltered.slice(0, 6).map((a) => {
              const bull = a.direction === "BULLISH_ALIGNED" && a.score_20d > 0 && a.score_1_5d > 0
              return (
                <button
                  key={a.symbol}
                  type="button"
                  onClick={() => onOpenAssetDeepDive(a.symbol)}
                  className={cn(
                    "group flex cursor-pointer flex-col rounded-[5px] border px-3 py-2 text-left transition-colors",
                    bull
                      ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/30 hover:border-[var(--semantic-profit)]"
                      : "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)]/30 hover:border-[var(--semantic-loss)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {bull ? (
                        <TrendUp size={12} className="text-[var(--semantic-profit)]" />
                      ) : (
                        <TrendDown size={12} className="text-[var(--semantic-loss)]" />
                      )}
                      <span className="font-mono-num font-semibold text-foreground">{a.symbol}</span>
                    </div>
                    <div className="font-mono-num flex items-center gap-1.5 text-[10px]">
                      <span
                        style={{
                          color: bull ? "var(--semantic-profit)" : "var(--semantic-loss)"
                        }}
                      >
                        20D {formatSigned(a.score_20d, 0)}
                      </span>
                      <span className="text-[var(--ink-muted)]">·</span>
                      <span
                        style={{
                          color: bull ? "var(--semantic-profit)" : "var(--semantic-loss)"
                        }}
                      >
                        1–5D {formatSigned(a.score_1_5d, 0)}
                      </span>
                    </div>
                  </div>
                  {(a.top_driver_label || a.top_fast_trigger) && (
                    <div className="mt-1 truncate text-[10px] text-[var(--ink-secondary)]">
                      {a.top_driver_label
                        ? `${a.top_driver_label}${typeof a.top_driver_share_pct === "number" ? ` (${a.top_driver_share_pct.toFixed(0)}%)` : ""}`
                        : a.top_fast_trigger}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </Card>
      )}

      {Array.isArray(digest?.divergent_assets) && digest.divergent_assets.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Divergen 20D vs 1–5D:" : "Divergent 20D vs 1–5D:"}
            </span>
            {digest.divergent_assets.slice(0, 6).map((a) => (
              <button
                key={a.symbol}
                type="button"
                onClick={() => onOpenAssetDeepDive(a.symbol)}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/50 px-2 py-0.5 text-[11px] text-[var(--semantic-warn)]"
              >
                <span className="font-semibold">{a.symbol}</span>
                <span className="text-[10px] text-[var(--ink-secondary)]">
                  {formatSigned(a.score_20d, 0)}/{formatSigned(a.score_1_5d, 0)}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </>
  )
}
