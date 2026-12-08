import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { LiveVerdict } from "@phark/shared"
import { ArrowUpRight, CaretLeft, CaretRight, Star } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl, findNavItem } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { GlossaryTerm, MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import { inferAffectedSymbolsForEvent } from "@/components/SwingChecklistAndCountdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  dedupeCalendarEvents,
  dedupeNewsArticles,
  formatCalendarScheduleLine,
  formatCalVal,
  humanizeIntelToken,
  inferCalendarUnit,
  isCalendarEventRecord,
  matchesNewsVelocityTopic,
  normalizeCalendarCountry,
  normalizeCalendarImportance,
  normalizeIntelTicker,
  parseNewsVelocityTopics,
  standardizeIntelTickers,
  stripDuplicateCalendarCountryPrefix,
  type CalendarEventRow
} from "./events/intelHelpers"
import { IntelNewsToolbar } from "./events/IntelNewsToolbar"
import { IntelNewsFeedSplit, type FedCommunicationItem } from "./events/IntelNewsFeedSplit"
import { BreakingCatalystImpactCard } from "./events/BreakingCatalystImpactCard"
import { parseSentimentRadars, SentimentRadarsPanel } from "./events/SentimentRadarsPanel"

const CALENDAR_FILTERS = ["HIGH", "MED", "US", "ALL"] as const
const INTEL_PAGE_SIZE = 60

function IntelPaginationBar({
  page, totalPages, startIdx, total, isId, onPrev, onNext, embedded = false
}: {
  readonly page: number; readonly totalPages: number; readonly startIdx: number
  readonly total: number; readonly isId: boolean; readonly onPrev: () => void
  readonly onNext: () => void; readonly embedded?: boolean
}) {
  return (
    <div className={embedded ? "flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/20 px-4 py-2 text-xs" : "flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3.5 py-2 text-xs"}>
      <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
        {startIdx + 1}–{Math.min(total, startIdx + INTEL_PAGE_SIZE)} / {total}
      </span>
      <div className="flex items-center gap-1.5">
        <Button type="button" variant="outline" size="xs" disabled={page <= 1} onClick={onPrev}>
          <CaretLeft size={12} /><span>{isId ? "Sebelumnya" : "Prev"}</span>
        </Button>
        <span className="font-mono-num px-1 text-[11px] text-[var(--ink-secondary)]">{page} / {totalPages}</span>
        <Button type="button" variant="outline" size="xs" disabled={page >= totalPages} onClick={onNext}>
          <span>{isId ? "Berikutnya" : "Next"}</span><CaretRight size={12} />
        </Button>
      </div>
    </div>
  )
}

export function IntelWorkspace() {
  const { page, setPage, locale, timezone, uiMode, watchlist, openAssetDeepDive, openSeriesProvenance } = useTerminal()
  const beginnerMode = uiMode === "beginner"
  const isId = locale === "id"
  const [assetFilter, setAssetFilter] = useState("ALL")
  const [topicFilter, setTopicFilter] = useState("ALL")
  const [watchlistNewsOnly, setWatchlistNewsOnly] = useState(false)
  const [watchlistCalOnly, setWatchlistCalOnly] = useState(false)
  const [calFilter, setCalFilter] = useState<(typeof CALENDAR_FILTERS)[number]>("MED")
  const [calPage, setCalPage] = useState(1)
  const [newsPage, setNewsPage] = useState(1)
  const [expandedNewsId, setExpandedNewsId] = useState<string | null>(null)
  const navItem = findNavItem(page)
  const watchlistSet = useMemo(() => new Set(standardizeIntelTickers(watchlist)), [watchlist])

  useEffect(() => { setCalPage(1) }, [calFilter, watchlistCalOnly])
  useEffect(() => { setNewsPage(1) }, [assetFilter, topicFilter, watchlistNewsOnly])

  const newsQuery = useQuery({
    queryKey: ["watch", "news", watchlistNewsOnly ? "ALL" : assetFilter],
    queryFn: () =>
      watchApi.news(watchlistNewsOnly || assetFilter === "ALL" ? undefined : assetFilter, 80),
    enabled: page === "events_news"
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const calendarData = (macroQuery.data?.calendar ?? null) as {
    readonly events?: readonly CalendarEventRow[]
    readonly total?: number
  } | null

  const deep = (macroQuery.data?.deepBundles ?? null) as {
    readonly economic_surprise?: {
      readonly latest?: { readonly ts: string; readonly value: number; readonly state: string } | null
      readonly sigma_snapshot?: { readonly as_of: string; readonly n_indicators: number; readonly high_conf_count: number } | null
    } | null
    readonly earnings_risk?: {
      readonly weeks?: readonly { readonly week: string; readonly spx_pp: number; readonly ndx_pp: number; readonly state: string }[]
      readonly heavyweights?: readonly {
        readonly symbol: string
        readonly date: string
        readonly spx_weight?: number | null
        readonly ndx_weight?: number | null
        readonly eps_estimated?: number | null
        readonly eps_actual?: number | null
      }[]
    } | null
    readonly fed_communications?: readonly FedCommunicationItem[]
  } | null

  const filteredEvents = useMemo(
    () =>
      dedupeCalendarEvents(calendarData?.events ?? []).filter((ev) => {
        const imp = normalizeCalendarImportance(ev.importance ?? ev.impact)
        const country = normalizeCalendarCountry(ev)
        const label = ev.name ?? ev.title ?? ev.indicator_key ?? ""
        if (watchlistCalOnly && watchlistSet.size > 0) {
          const affected = standardizeIntelTickers(inferAffectedSymbolsForEvent(label))
          if (!affected.some((sym) => watchlistSet.has(sym))) return false
        }
        if (calFilter === "HIGH") return imp === "HIGH"
        if (calFilter === "MED") return imp === "HIGH" || imp === "MEDIUM"
        if (calFilter === "US") return country === "US"
        return true
      }),
    [calendarData?.events, calFilter, watchlistCalOnly, watchlistSet]
  )

  if (page === "events_news") {
    const rawArticles = newsQuery.data?.articles ?? []
    const dedupedArticles = dedupeNewsArticles(rawArticles)
    const watchlistFiltered = watchlistNewsOnly
      ? dedupedArticles.filter((art) =>
          standardizeIntelTickers(art.assetsJson).some((sym) => watchlistSet.has(sym))
        )
      : dedupedArticles
    const articles =
      topicFilter !== "ALL"
        ? watchlistFiltered.filter((art) => matchesNewsVelocityTopic(art, topicFilter))
        : watchlistFiltered
    const totalNewsPages = Math.max(1, Math.ceil(articles.length / INTEL_PAGE_SIZE))
    const safeNewsPage = Math.min(newsPage, totalNewsPages)
    const newsStartIdx = (safeNewsPage - 1) * INTEL_PAGE_SIZE
    const pagedArticles = articles.slice(newsStartIdx, newsStartIdx + INTEL_PAGE_SIZE)
    const fedComms = deep?.fed_communications ?? []
    const rawVelocityTopics = parseNewsVelocityTopics(newsQuery.data?.velocity)
    const velocityTopics = rawVelocityTopics.map((vt) => ({
      ...vt,
      recentCount:
        vt.topic === "ALL"
          ? watchlistFiltered.length
          : watchlistFiltered.filter((art) => matchesNewsVelocityTopic(art, vt.topic)).length
    }))
    const parsedRadars = parseSentimentRadars(newsQuery.data?.radars, dedupedArticles)
    const bullAssets = (parsedRadars?.assets ?? []).filter((a) => a.stance === "BULLISH").map((a) => a.asset)
    const bearAssets = (parsedRadars?.assets ?? []).filter((a) => a.stance === "BEARISH").map((a) => a.asset)
    const topSpike = velocityTopics.find((v) => v.topic !== "ALL" && (v.state === "NEWS_SPIKE" || v.state === "ELEVATED"))
    const newsVerdict: LiveVerdict = {
      headline: isId
        ? `Arus berita aktif (${articles.length} artikel): ${bullAssets.length} aset sentimen bullish${bullAssets.length > 0 ? ` (${bullAssets.slice(0, 3).join(", ")})` : ""}, ${bearAssets.length} bearish${bearAssets.length > 0 ? ` (${bearAssets.slice(0, 3).join(", ")})` : ""}${topSpike ? `, kecepatan topik tertinggi ${topSpike.topic} ${topSpike.velocityRatio.toFixed(1)}× (n=${topSpike.recentCount})` : ""}.`
        : `Active news wire (${articles.length} articles): ${bullAssets.length} bullish sentiment assets${bullAssets.length > 0 ? ` (${bullAssets.slice(0, 3).join(", ")})` : ""}, ${bearAssets.length} bearish${bearAssets.length > 0 ? ` (${bearAssets.slice(0, 3).join(", ")})` : ""}${topSpike ? `, top topic velocity ${topSpike.topic} ${topSpike.velocityRatio.toFixed(1)}× (n=${topSpike.recentCount})` : ""}.`,
      watchNextId:
        "Konfirmasi lonjakan topik berita dengan sentimen multi-aset dan komunikasi The Fed sebelum mengambil keputusan posisi swing.",
      watchNextEn:
        "Cross-check news velocity spikes against multi-asset sentiment scores and Fed communications before adjusting swing positions.",
      severity: topSpike && topSpike.recentCount >= 5 && topSpike.state === "NEWS_SPIKE" ? "watch" : "calm",
      staleWarning: null,
      simulationNote: null,
      minObsNote: null,
      tier: "A"
    }

    return (
      <div className="space-y-4">
        <LiveVerdictBanner
          verdict={newsVerdict}
          label={isId ? "Kesimpulan Live · Arus Berita & The Fed" : "Live Verdict · News & Fed Wire"}
        />

        <BreakingCatalystImpactCard onOpenAssetDeepDive={openAssetDeepDive} />

        {beginnerMode && (
          <div className="rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/30 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <strong className="text-foreground">
              {isId ? "Panduan Pemula: " : "Beginner Guide: "}
            </strong>
            {isId
              ? "Halaman ini merangkum berita makro, skor sentimen per aset, kecepatan topik berita, dan nada komunikasi pejabat The Fed. Gunakan skor sentimen sebagai konfirmasi katalis, bukan pemicu tunggal saat sampel berita masih kecil."
              : "This page aggregates macro headlines, per-asset sentiment scores, topic velocity spikes, and Federal Reserve tone. Use news sentiment as catalyst confirmation alongside macro regime signals rather than acting on small-sample headlines alone."}
          </div>
        )}

        <IntelNewsToolbar
          isId={isId}
          assetFilter={assetFilter}
          topicFilter={topicFilter}
          watchlistNewsOnly={watchlistNewsOnly}
          watchlistCount={watchlist.length}
          articleCount={articles.length}
          velocityTopics={velocityTopics}
          onToggleWatchlistOnly={() => {
            setWatchlistNewsOnly((prev) => !prev)
            setAssetFilter("ALL")
            setTopicFilter("ALL")
          }}
          onSelectAsset={(sym) => {
            setWatchlistNewsOnly(false)
            setTopicFilter("ALL")
            setAssetFilter(sym === "ALL" ? "ALL" : normalizeIntelTicker(sym))
          }}
          onSelectTopic={(topic) => {
            setWatchlistNewsOnly(false)
            setAssetFilter("ALL")
            setTopicFilter((prev) => (topic === "ALL" || prev === topic ? "ALL" : topic))
          }}
        />

        <SentimentRadarsPanel
          parsed={parsedRadars}
          isId={isId}
          timezone={timezone}
          onSelectAssetFilter={(sym) => {
            setWatchlistNewsOnly(false)
            setTopicFilter("ALL")
            setAssetFilter(normalizeIntelTicker(sym))
          }}
          onOpenAssetDeepDive={openAssetDeepDive}
        />

        <IntelNewsFeedSplit
          isId={isId}
          timezone={timezone}
          articles={pagedArticles}
          newsPending={newsQuery.isPending}
          newsError={newsQuery.isError}
          onRetryNews={() => void newsQuery.refetch()}
          expandedNewsId={expandedNewsId}
          onToggleNewsId={(id) => setExpandedNewsId((prev) => (prev === id ? null : id))}
          fedComms={fedComms}
          macroPending={macroQuery.isPending}
          macroError={macroQuery.isError}
          onRetryMacro={() => void macroQuery.refetch()}
          onOpenAssetDeepDive={openAssetDeepDive}
        />

        {articles.length > INTEL_PAGE_SIZE && (
          <IntelPaginationBar
            page={safeNewsPage}
            totalPages={totalNewsPages}
            startIdx={newsStartIdx}
            total={articles.length}
            isId={isId}
            onPrev={() => setNewsPage((p) => Math.max(1, p - 1))}
            onNext={() => setNewsPage((p) => Math.min(totalNewsPages, p + 1))}
          />
        )}
      </div>
    )
  }

  const totalCalPages = Math.max(1, Math.ceil(filteredEvents.length / INTEL_PAGE_SIZE))
  const safeCalPage = Math.min(calPage, totalCalPages)
  const calStartIdx = (safeCalPage - 1) * INTEL_PAGE_SIZE
  const pagedEvents = filteredEvents.slice(calStartIdx, calStartIdx + INTEL_PAGE_SIZE)

  const esi = deep?.economic_surprise?.latest ?? null
  const earningsWeeks = deep?.earnings_risk?.weeks ?? []
  const earningsHeavyweights = deep?.earnings_risk?.heavyweights ?? []

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              US Economic Surprise Index (<GlossaryTerm termKey="economic_surprise" label="ESI" />)
            </div>
            <button
              type="button"
              onClick={() => openSeriesProvenance("ESI:US")}
              className="font-mono-num cursor-pointer text-[10px] text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Sumber Data" : "Provenance"}
            </button>
          </div>
          {macroQuery.isPending ? (
            <div className="mt-1.5 space-y-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-36" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openSeriesProvenance("ESI:US")}
              className="mt-1 block w-full cursor-pointer text-left"
            >
              <div
                className="font-mono-num text-2xl font-semibold"
                style={{
                  color:
                    esi === null || esi.value === 0
                      ? "var(--ink-muted)"
                      : esi.value > 0
                        ? "var(--semantic-warn)"
                        : "var(--accent-phi)"
                }}
              >
                {esi ? `${formatSigned(esi.value, 2)}σ` : "—"}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {esi
                  ? `${esi.ts} · ${humanizeIntelToken(esi.state, isId)} · ${esi.value > 0 ? (isId ? "Data AS lebih kuat (yield/USD cenderung naik)" : "Hotter US data (hawkish bias)") : esi.value < 0 ? (isId ? "Data AS melemah (bias dovish)" : "Softer US data (dovish bias)") : isId ? "Sesuai konsensus" : "In line"}`
                  : "—"}
              </div>
            </button>
          )}
        </Card>

        <Card className="p-3.5 md:col-span-2">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              {isId
                ? "Jadwal Earnings Mega-Cap (SPX / NDX · % Bobot Indeks)"
                : "Mega-Cap Earnings Schedule (SPX / NDX · % Index Cap)"}
            </div>
            <GlossaryTerm
              termKey="earnings_heavy_week"
              label={isId ? "Risiko Pekan Earnings" : "Earnings Risk"}
              className="text-[10px]"
            />
          </div>
          {macroQuery.isPending ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : earningsWeeks.length === 0 && earningsHeavyweights.length === 0 ? (
            <div className="text-xs text-[var(--ink-muted)]">
              {isId ? "Belum ada jadwal earnings mega-cap terdekat." : "No upcoming mega-cap earnings windows."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {earningsWeeks.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {earningsWeeks.slice(-4).map((w) => (
                    <div key={w.week} className="rounded-[4px] border border-border bg-secondary/40 p-2 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-[10px]">{w.week}</span>
                        <Badge variant={w.state === "HEAVY" ? "warn" : "outline"} className="text-[9px]">
                          {humanizeIntelToken(w.state, isId)}
                        </Badge>
                      </div>
                      <div className="font-mono-num mt-1 text-[11px] font-semibold">
                        SPX {w.spx_pp.toFixed(1)}% cap · NDX {w.ndx_pp.toFixed(1)}% cap
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {earningsHeavyweights.length > 0 && (
                <div className="border-t border-border/60 pt-2">
                  <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Emiten Berbobot Besar Terdekat" : "Upcoming Index Heavyweights"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {earningsHeavyweights.slice(0, 8).map((hw) => (
                      <div
                        key={`${hw.symbol}-${hw.date}`}
                        className="font-mono-num inline-flex flex-wrap items-center gap-1.5 rounded-[4px] border border-border bg-secondary/30 px-2 py-1 text-[10px]"
                      >
                        <span className="font-semibold text-[var(--accent-phi)]">{hw.symbol}</span>
                        <span className="text-[var(--ink-muted)]">{hw.date}</span>
                        {typeof hw.spx_weight === "number" && hw.spx_weight > 0 && (
                          <span className="text-foreground">SPX {hw.spx_weight.toFixed(1)}%</span>
                        )}
                        {typeof hw.ndx_weight === "number" && hw.ndx_weight > 0 && (
                          <span className="text-foreground">NDX {hw.ndx_weight.toFixed(1)}%</span>
                        )}
                        {typeof hw.eps_estimated === "number" && (
                          <span className="text-[var(--ink-secondary)]">
                            EPS Est ${hw.eps_estimated.toFixed(2)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {esi && (
        <LiveVerdictBanner
          input={{
            metricId: "ESI",
            label: "US Economic Surprise Index",
            lang: locale,
            value: esi.value,
            unit: "sigma",
            asOf: esi.ts,
            freq: "D",
            delta: null,
            deltaWindowLabel: "20d",
            polarity: "higher_tighter"
          }}
        />
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              {macroQuery.isPending
                ? isId
                  ? "Jadwal Rilis & Surprise"
                  : "Release Schedule & Surprises"
                : isId
                  ? `Jadwal Rilis & Surprise (${filteredEvents.length} Event)`
                  : `Release Schedule & Surprises (${filteredEvents.length} Events)`}
            </span>
            {macroQuery.isPending && (
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId ? "Menyinkronkan jadwal..." : "Syncing schedule..."}
              </span>
            )}
            <GlossaryTerm termKey="economic_surprise" label="Surprise Z" className="text-[11px]" />
            <GlossaryTerm termKey="earnings_heavy_week" label="Earnings Cap" className="text-[11px]" />
            <MicroGlossaryTerm term="Hawkish" className="text-[11px]" />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setWatchlistCalOnly((prev) => !prev)}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[10px] sm:min-h-7 sm:px-2",
                watchlistCalOnly
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
              )}
            >
              <Star size={11} weight={watchlistCalOnly ? "fill" : "regular"} />
              <span>
                {isId
                  ? `Watchlist Saya (${watchlistSet.size})`
                  : `My Watchlist (${watchlistSet.size})`}
              </span>
            </button>
            {CALENDAR_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setCalFilter(f)}
                className={cn(
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[10px] sm:min-h-7 sm:px-2",
                  calFilter === f
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="border-b border-border/60 bg-secondary/20 px-4 py-1.5 font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId
            ? "Polaritas Surprise Z: + berarti aktual di atas konsensus; untuk inflasi (CPI/PCE/PPI) dan klaim pengangguran, kejutan + bersifat hawkish/tekanan bagi aset berisiko."
            : "Surprise Z polarity: + means actual printed above consensus; for inflation (CPI/PCE/PPI) and jobless claims, a + surprise is hawkish/tightening for risk assets."}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-secondary/40 text-[10px] text-[var(--ink-muted)] uppercase">
                <th className="px-3 py-2">{isId ? `Waktu (${timezone})` : `Time (${timezone})`}</th>
                <th className="px-3 py-2">{isId ? "Negara" : "Country"}</th>
                <th className="px-3 py-2">{isId ? "Indikator" : "Indicator"}</th>
                <th className="px-3 py-2">Impact</th>
                <th className="px-3 py-2 text-right">Actual</th>
                <th className="px-3 py-2 text-right">Forecast</th>
                <th className="px-3 py-2 text-right">Prev</th>
                <th className="px-3 py-2 text-right">Surprise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {macroQuery.isPending ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`cal-skel-${i}`}>
                    <td colSpan={8} className="px-3 py-2">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              ) : macroQuery.isError ? (
                <tr>
                  <td colSpan={8} className="px-3 py-5 text-center text-xs text-[var(--semantic-loss)]">
                    <div className="flex items-center justify-center gap-3">
                      <span>{isId ? "Gagal memuat jadwal kalender ekonomi." : "Failed to load economic calendar."}</span>
                      <Button variant="outline" size="xs" onClick={() => void macroQuery.refetch()}>
                        {isId ? "Coba lagi" : "Retry"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Tidak ada jadwal rilis untuk filter ini." : "No calendar releases match this filter."}
                  </td>
                </tr>
              ) : (
                pagedEvents.map((ev, idx) => {
                  const ts = ev.ts_utc ?? ev.release_ts ?? ev.event_ts
                  const timeText = formatTimestamp(ts, timezone)
                  const countryCode = normalizeCalendarCountry(ev)
                  const rawLabel = (ev.name ?? ev.title ?? ev.indicator_key ?? "Macro Release").replace(/\s+/g, " ").trim()
                  const label = stripDuplicateCalendarCountryPrefix(rawLabel, countryCode) || rawLabel
                  const scheduleLine = formatCalendarScheduleLine(timeText, countryCode || "GLB", label)
                  const rawImp = normalizeCalendarImportance(ev.importance ?? ev.impact)
                  const isHighImpact = rawImp === "HIGH"
                  const forecast = ev.consensus ?? ev.forecast
                  const unit = inferCalendarUnit(ev)
                  const surprise =
                    typeof ev.surprise_z === "number" && Number.isFinite(ev.surprise_z)
                      ? ev.surprise_z
                      : null
                  return (
                    <tr
                      key={`${ev.event_uid ?? ts ?? "ev"}-${calStartIdx + idx}`}
                      title={
                        isHighImpact
                          ? `${scheduleLine} (${isId ? "Klik untuk Audit Event-Study" : "Click for Event-Study Audit"})`
                          : scheduleLine
                      }
                      tabIndex={isHighImpact ? 0 : undefined}
                      role={isHighImpact ? "button" : undefined}
                      onClick={isHighImpact ? () => setPage("quant_events_audit") : undefined}
                      onKeyDown={
                        isHighImpact
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault()
                                setPage("quant_events_audit")
                              }
                            }
                          : undefined
                      }
                      className={cn(
                        "hover:bg-secondary/35",
                        isHighImpact &&
                          "cursor-pointer focus-visible:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                      )}
                    >
                      <td className="font-mono-num px-3 py-2 whitespace-nowrap text-[11px] text-[var(--ink-secondary)]">{timeText}</td>
                      <td className="font-mono-num px-3 py-2 font-semibold whitespace-nowrap">{countryCode || "—"}</td>
                      <td className="px-3 py-2 font-medium text-foreground">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{label}</span>
                          {isHighImpact && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setPage("quant_events_audit")
                              }}
                              className="font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-0.5 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/35 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] hover:border-[var(--accent-phi)] sm:min-h-0"
                            >
                              <span>{isId ? "Simulasi Skenario" : "Simulate Scenario"}</span>
                              <ArrowUpRight size={10} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)] sm:hidden">{scheduleLine}</div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={rawImp === "HIGH" ? "loss" : rawImp === "MEDIUM" ? "warn" : "outline"}>{rawImp}</Badge>
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right font-semibold text-foreground">{formatCalVal(ev.actual, unit)}</td>
                      <td className="font-mono-num px-3 py-2 text-right text-[var(--ink-secondary)]">{formatCalVal(forecast, unit)}</td>
                      <td className="font-mono-num px-3 py-2 text-right text-[var(--ink-muted)]">{formatCalVal(ev.previous, unit)}</td>
                      <td className="font-mono-num px-3 py-2 text-right">
                        {surprise !== null ? (
                          <Badge variant={Math.abs(surprise) >= 1.5 ? "phi" : "secondary"} className="normal-case">
                            <span className="normal-case">{formatSigned(surprise, 2)}σ</span>
                          </Badge>
                        ) : "—"}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredEvents.length > INTEL_PAGE_SIZE && (
          <IntelPaginationBar
            page={safeCalPage}
            totalPages={totalCalPages}
            startIdx={calStartIdx}
            total={filteredEvents.length}
            isId={isId}
            embedded
            onPrev={() => setCalPage((p) => Math.max(1, p - 1))}
            onNext={() => setCalPage((p) => Math.min(totalCalPages, p + 1))}
          />
        )}
      </Card>

      <CollapsibleDeepDive
        title={isId ? "Ekspor CSV & Metodologi Surprise Z-Score" : "CSV Export & Surprise Methodology"}
        csvFilename="economic_calendar"
        csvRows={filteredEvents.slice(0, 120).filter(isCalendarEventRecord)}
        wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
        isId={isId}
      >
        <p className="text-xs text-[var(--ink-secondary)]">
          {isId
            ? "Surprise Z-score dikalibrasi secara historis per indikator ekonomi AS agar perbandingan kejutan antar rilis (CPI, NFP, ISM, GDP) berada pada skala standar yang sama."
            : "Surprise Z-scores are historically calibrated per US release so shocks across CPI, NFP, ISM, and GDP are comparable on a unified standard scale."}
        </p>
      </CollapsibleDeepDive>
    </div>
  )
}
