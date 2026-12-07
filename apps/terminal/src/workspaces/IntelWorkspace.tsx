import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, CaretDown, CaretRight, Star } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl, findNavItem } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { GlossaryEnrichedText, MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import { inferAffectedSymbolsForEvent } from "@/components/SwingChecklistAndCountdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  cleanIntelText,
  dedupeCalendarEvents,
  formatCalVal,
  humanizeIntelToken,
  isCalendarEventRecord,
  matchesNewsVelocityTopic,
  normalizeCalendarImportance,
  parseNewsVelocityTopics,
  type CalendarEventRow
} from "./events/intelHelpers"
import { IntelNewsToolbar } from "./events/IntelNewsToolbar"

const CALENDAR_FILTERS = ["HIGH", "MED", "US", "ALL"] as const

export function IntelWorkspace() {
  const { page, locale, timezone, watchlist, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const [assetFilter, setAssetFilter] = useState("ALL")
  const [topicFilter, setTopicFilter] = useState("ALL")
  const [watchlistNewsOnly, setWatchlistNewsOnly] = useState(false)
  const [watchlistCalOnly, setWatchlistCalOnly] = useState(false)
  const [calFilter, setCalFilter] = useState<(typeof CALENDAR_FILTERS)[number]>("MED")
  const [expandedNewsId, setExpandedNewsId] = useState<string | null>(null)
  const navItem = findNavItem(page)
  const watchlistSet = useMemo(() => new Set(watchlist), [watchlist])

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
    } | null
    readonly fed_communications?: readonly {
      readonly kind: string
      readonly label: string
      readonly ts: string
      readonly tone_score: number | null
      readonly stance: string
      readonly summary?: string | null
    }[]
  } | null

  const filteredEvents = useMemo(
    () =>
      dedupeCalendarEvents(calendarData?.events ?? []).filter((ev) => {
        const imp = String(ev.importance ?? ev.impact ?? "").toLowerCase()
        const country = String(ev.country ?? "").toUpperCase()
        const label = ev.name ?? ev.title ?? ev.indicator_key ?? ""
        if (watchlistCalOnly && watchlistSet.size > 0) {
          const affected = inferAffectedSymbolsForEvent(label)
          if (!affected.some((sym) => watchlistSet.has(sym))) return false
        }
        if (calFilter === "HIGH") return imp === "high" || imp === "3"
        if (calFilter === "MED")
          return imp === "high" || imp === "medium" || imp === "med" || imp === "2" || imp === "3"
        if (calFilter === "US") return country === "US" || country === "USD"
        return true
      }),
    [calendarData?.events, calFilter, watchlistCalOnly, watchlistSet]
  )

  if (page === "events_news") {
    const rawArticles = newsQuery.data?.articles ?? []
    const dedupedArticles = (() => {
      const seen = new Map<string, (typeof rawArticles)[number]>()
      const keys: string[] = []
      for (const art of rawArticles) {
        const key = cleanIntelText(art.title).toLowerCase()
        const prev = seen.get(key)
        if (!prev) {
          seen.set(key, art)
          keys.push(key)
        } else if ((art.summary?.length ?? 0) > (prev.summary?.length ?? 0)) {
          seen.set(key, art)
        }
      }
      return keys.map((k) => seen.get(k)!).filter(Boolean)
    })()
    const watchlistFiltered = watchlistNewsOnly
      ? dedupedArticles.filter((art) => art.assetsJson.some((sym) => watchlistSet.has(sym.toUpperCase())))
      : dedupedArticles
    const articles =
      topicFilter !== "ALL"
        ? watchlistFiltered.filter((art) => matchesNewsVelocityTopic(art, topicFilter))
        : watchlistFiltered
    const fedComms = deep?.fed_communications ?? []
    const velocityTopics = parseNewsVelocityTopics(newsQuery.data?.velocity)

    return (
      <div className="space-y-4">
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
            setAssetFilter(sym)
          }}
          onSelectTopic={(topic) => {
            setWatchlistNewsOnly(false)
            setAssetFilter("ALL")
            setTopicFilter((prev) => (topic === "ALL" || prev === topic ? "ALL" : topic))
          }}
        />

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <Card className="overflow-hidden xl:col-span-8">
            <div className="divide-y divide-border/80">
              {newsQuery.isPending ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-9" />
                  <Skeleton className="h-9" />
                  <Skeleton className="h-9" />
                  <Skeleton className="h-9" />
                </div>
              ) : newsQuery.isError ? (
                <div className="flex items-center justify-between gap-2 p-4 text-xs text-[var(--semantic-loss)]">
                  <span>
                    {isId ? "Gagal memuat berita tersinkronisasi." : "Failed to load synced articles."}
                  </span>
                  <Button variant="outline" size="xs" onClick={() => void newsQuery.refetch()}>
                    {isId ? "Coba lagi" : "Retry"}
                  </Button>
                </div>
              ) : articles.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Belum ada berita tersinkronisasi untuk filter ini." : "No synced articles match this filter."}
                </div>
              ) : (
                articles.map((art) => {
                  const score = art.sentimentScore ?? 0
                  const expanded = expandedNewsId === art.newsId
                  return (
                    <div key={art.newsId} className="text-xs">
                      <div className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-secondary/45">
                        <button
                          type="button"
                          onClick={() => setExpandedNewsId(expanded ? null : art.newsId)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                        >
                          {expanded ? (
                            <CaretDown size={13} className="shrink-0 text-[var(--accent-phi)]" />
                          ) : (
                            <CaretRight size={13} className="shrink-0 text-[var(--ink-muted)]" />
                          )}
                          <span className="font-mono-num hidden shrink-0 text-[10px] text-[var(--ink-muted)] sm:inline">
                            {formatTimestamp(art.publishedAt, timezone)}
                          </span>
                          <span className="truncate font-medium text-foreground" title={cleanIntelText(art.title)}>
                            {cleanIntelText(art.title)}
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {art.assetsJson.slice(0, 2).map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => openAssetDeepDive(sym)}
                              className="hidden cursor-pointer sm:inline-flex"
                              aria-label={`${isId ? "Buka bedah aset" : "Open asset deep dive"} ${sym}`}
                            >
                              <Badge variant="outline" className="text-[9px] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]">
                                {sym}
                              </Badge>
                            </button>
                          ))}
                          <Badge
                            variant={score > 0.1 ? "profit" : score < -0.1 ? "loss" : "secondary"}
                          >
                            {formatSigned(score, 2)}
                          </Badge>
                        </div>
                      </div>

                      {expanded && (
                        <div className="space-y-2 border-t border-border/60 bg-secondary/25 px-4 py-3">
                          <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                            <span className="font-semibold text-foreground">{art.source}</span>
                            <span>·</span>
                            <span>{formatTimestamp(art.publishedAt, timezone)}</span>
                            {art.assetsJson.map((sym) => (
                              <button
                                key={sym}
                                type="button"
                                onClick={() => openAssetDeepDive(sym)}
                                className="cursor-pointer transition-opacity hover:opacity-80"
                              >
                                <Badge variant="phi" className="text-[9px]">
                                  {sym}
                                </Badge>
                              </button>
                            ))}
                          </div>
                          {art.summary && (
                            <p className="leading-relaxed text-[var(--ink-secondary)]">
                              {cleanIntelText(art.summary)}
                            </p>
                          )}
                          {art.dimensionsJson?.perAsset && art.dimensionsJson.perAsset.length > 0 && (
                            <div className="space-y-1 border-t border-border/60 pt-2">
                              {art.dimensionsJson.perAsset.map((d, idx) => (
                                <div key={`${d.asset}-${idx}`} className="text-[11px] text-[var(--ink-secondary)]">
                                  <button
                                    type="button"
                                    onClick={() => openAssetDeepDive(d.asset)}
                                    className="font-mono-num mr-1 cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                                  >
                                    [{d.asset} · {humanizeIntelToken(d.stance, isId)} · {humanizeIntelToken(d.macroChannel, isId)}]
                                  </button>
                                  {cleanIntelText(d.rationale)}{" "}
                                  <span className="text-[var(--ink-muted)]">
                                    (“{cleanIntelText(d.evidenceQuote)}”)
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {art.url && (
                            <a
                              href={art.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-phi)] hover:underline"
                            >
                              {isId ? "Buka artikel asli" : "Read original source"}
                              <ArrowSquareOut size={12} />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </Card>

          <Card className="space-y-2.5 p-4 text-xs xl:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Nada Komunikasi & Survei The Fed" : "Fed Communications & Survey Tone"}
              </div>
              <MicroGlossaryTerm term="Hawkish" className="text-[11px]" />
            </div>
            {macroQuery.isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </div>
            ) : macroQuery.isError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/30 p-3 text-[var(--semantic-loss)]">
                <span>
                  {isId ? "Gagal memuat komunikasi The Fed." : "Failed to load Fed communications."}
                </span>
                <Button variant="outline" size="xs" onClick={() => void macroQuery.refetch()}>
                  {isId ? "Coba Lagi" : "Retry"}
                </Button>
              </div>
            ) : fedComms.length === 0 ? (
              <div className="text-[var(--ink-muted)]">
                {isId ? "Belum ada skor komunikasi The Fed terbaru." : "No recent Fed communications scored."}
              </div>
            ) : (
              <div className="space-y-2">
                {fedComms.map((fc, idx) => {
                  const cleanedLabel = cleanIntelText(fc.label)
                  const cleanedSummary = cleanIntelText(fc.summary, 220)
                  return (
                  <div
                    key={`${fc.kind}-${fc.ts}-${idx}`}
                    className="rounded-[5px] border border-border bg-secondary/35 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{cleanedLabel}</span>
                      <Badge
                        variant={
                          fc.stance.toUpperCase().includes("HAWK")
                            ? "loss"
                            : fc.stance.toUpperCase().includes("DOV")
                              ? "profit"
                              : "secondary"
                        }
                      >
                        {humanizeIntelToken(fc.stance, isId)}
                      </Badge>
                    </div>
                    <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                      {fc.ts}
                      {fc.tone_score !== null ? ` · tone ${formatSigned(fc.tone_score, 2)}` : ""}
                    </div>
                    {cleanedSummary && (
                      <p className="mt-1 line-clamp-3 text-[11px] text-[var(--ink-secondary)]">
                        <GlossaryEnrichedText text={cleanedSummary} />
                      </p>
                    )}
                  </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    )
  }

  const esi = deep?.economic_surprise?.latest ?? null
  const earningsWeeks = deep?.earnings_risk?.weeks ?? []

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="p-3.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            US Economic Surprise Index (ESI)
          </div>
          {macroQuery.isPending ? (
            <div className="mt-1.5 space-y-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-36" />
            </div>
          ) : (
            <div>
              <div
                className="font-mono-num mt-1 text-2xl font-semibold"
                style={{
                  color:
                    esi === null
                      ? "var(--ink-muted)"
                      : esi.value >= 0
                        ? "var(--semantic-profit)"
                        : "var(--semantic-loss)"
                }}
              >
                {esi ? `${formatSigned(esi.value, 2)}σ` : "—"}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {esi ? `${esi.ts} · ${humanizeIntelToken(esi.state, isId)}` : "—"}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-3.5 md:col-span-2">
          <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Radar Pekan Earnings Mega-Cap (SPX / NDX)" : "Mega-Cap Earnings Weight Radar"}
          </div>
          {macroQuery.isPending ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          ) : earningsWeeks.length === 0 ? (
            <div className="text-xs text-[var(--ink-muted)]">
              {isId ? "Belum ada jadwal earnings mega-cap terdekat." : "No upcoming mega-cap earnings windows."}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {earningsWeeks.slice(-4).map((w) => (
                <div key={w.week} className="rounded-[4px] border border-border bg-secondary/40 p-2 text-xs">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px]">{w.week}</span>
                    <Badge variant={w.state === "HEAVY" ? "loss" : "outline"} className="text-[9px]">
                      {humanizeIntelToken(w.state, isId)}
                    </Badge>
                  </div>
                  <div className="font-mono-num mt-1 text-[11px] font-semibold">
                    SPX {w.spx_pp.toFixed(1)}% · NDX {w.ndx_pp.toFixed(1)}%
                  </div>
                </div>
              ))}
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
            zScore: esi.value,
            polarity: "higher_looser"
          }}
        />
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              {macroQuery.isPending
                ? isId
                  ? "Jadwal Rilis & Surprise (Memuat...)"
                  : "Release Schedule & Surprises (Loading...)"
                : isId
                  ? `Jadwal Rilis & Surprise (${filteredEvents.length} Event)`
                  : `Release Schedule & Surprises (${filteredEvents.length} Events)`}
            </span>
            <MicroGlossaryTerm term="Hawkish" className="text-[11px]" />
            <MicroGlossaryTerm term="Contango" className="text-[11px]" />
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
              <span>{isId ? "Watchlist Saya" : "My Watchlist"}</span>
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
                filteredEvents.slice(0, 60).map((ev, idx) => {
                  const label = ev.name ?? ev.title ?? ev.indicator_key ?? "Macro Release"
                  const ts = ev.ts_utc ?? ev.release_ts ?? ev.event_ts
                  const rawImp = normalizeCalendarImportance(ev.importance ?? ev.impact)
                  const forecast = ev.consensus ?? ev.forecast
                  const surprise =
                    typeof ev.surprise_z === "number" && Number.isFinite(ev.surprise_z)
                      ? ev.surprise_z
                      : null
                  return (
                    <tr key={`${ev.event_uid ?? ts ?? "ev"}-${idx}`} className="hover:bg-secondary/35">
                      <td className="font-mono-num px-3 py-2 whitespace-nowrap text-[11px] text-[var(--ink-secondary)]">
                        {formatTimestamp(ts, timezone)}
                      </td>
                      <td className="font-mono-num px-3 py-2 font-semibold">{ev.country ?? "—"}</td>
                      <td className="px-3 py-2 font-medium text-foreground">{label}</td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            rawImp === "HIGH"
                              ? "loss"
                              : rawImp === "MEDIUM"
                                ? "warn"
                                : "outline"
                          }
                        >
                          {rawImp}
                        </Badge>
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right font-semibold text-foreground">
                        {formatCalVal(ev.actual)}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right text-[var(--ink-secondary)]">
                        {formatCalVal(forecast)}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right text-[var(--ink-muted)]">
                        {formatCalVal(ev.previous)}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right">
                        {surprise !== null ? (
                          <Badge
                            variant={Math.abs(surprise) >= 1.5 ? "phi" : "secondary"}
                            className="normal-case"
                          >
                            <span className="normal-case">{formatSigned(surprise, 2)}σ</span>
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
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
