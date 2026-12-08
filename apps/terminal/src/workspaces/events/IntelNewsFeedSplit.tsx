import { ArrowSquareOut, CaretDown, CaretRight } from "@phosphor-icons/react"
import type { WatchTimezone } from "@phark/shared"
import type { WatchNewsArticleRow } from "@/lib/api"
import { formatSigned, formatTimestamp } from "@/lib/format"
import { GlossaryEnrichedText, MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cleanIntelText, humanizeIntelToken, normalizeIntelTicker, standardizeIntelTickers } from "./intelHelpers"

export interface FedCommunicationItem {
  readonly kind: string
  readonly label: string
  readonly ts: string
  readonly tone_score: number | null
  readonly stance: string
  readonly summary?: string | null
}

interface IntelNewsFeedSplitProps {
  readonly isId: boolean
  readonly timezone: WatchTimezone
  readonly articles: readonly WatchNewsArticleRow[]
  readonly newsPending: boolean
  readonly newsError: boolean
  readonly onRetryNews: () => void
  readonly expandedNewsId: string | null
  readonly onToggleNewsId: (id: string) => void
  readonly fedComms: readonly FedCommunicationItem[]
  readonly macroPending: boolean
  readonly macroError: boolean
  readonly onRetryMacro: () => void
  readonly onOpenAssetDeepDive: (sym: string) => void
}

export function IntelNewsFeedSplit({
  isId,
  timezone,
  articles,
  newsPending,
  newsError,
  onRetryNews,
  expandedNewsId,
  onToggleNewsId,
  fedComms,
  macroPending,
  macroError,
  onRetryMacro,
  onOpenAssetDeepDive
}: IntelNewsFeedSplitProps) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <Card className="overflow-hidden xl:col-span-8">
        <div className="divide-y divide-border/80">
          {newsPending ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
            </div>
          ) : newsError ? (
            <div className="flex items-center justify-between gap-2 p-4 text-xs text-[var(--semantic-loss)]">
              <span>
                {isId ? "Gagal memuat berita tersinkronisasi." : "Failed to load synced articles."}
              </span>
              <Button variant="outline" size="xs" onClick={onRetryNews}>
                {isId ? "Coba lagi" : "Retry"}
              </Button>
            </div>
          ) : articles.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--ink-muted)]">
              {isId ? "Belum ada berita tersinkronisasi untuk filter ini." : "No synced articles match this filter."}
            </div>
          ) : (
            articles.map((art) => {
              const score =
                typeof art.sentimentScore === "number" && Number.isFinite(art.sentimentScore)
                  ? art.sentimentScore
                  : null
              const expanded = expandedNewsId === art.newsId
              return (
                <div key={art.newsId} className="text-xs">
                  <div className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-secondary/45">
                    <button
                      type="button"
                      onClick={() => onToggleNewsId(art.newsId)}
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
                      {standardizeIntelTickers(art.assetsJson).slice(0, 2).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onOpenAssetDeepDive(sym)}
                          className="hidden cursor-pointer sm:inline-flex"
                          aria-label={`${isId ? "Buka analisis aset" : "Open asset deep dive"} ${sym}`}
                        >
                          <Badge variant="outline" className="text-[9px] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]">
                            {sym}
                          </Badge>
                        </button>
                      ))}
                      <Badge
                        variant={
                          score === null
                            ? "secondary"
                            : score > 0.1
                              ? "profit"
                              : score < -0.1
                                ? "loss"
                                : "secondary"
                        }
                      >
                        {score !== null ? formatSigned(score, 2) : "—"}
                      </Badge>
                    </div>
                  </div>

                  {expanded && (
                    <div className="space-y-2 border-t border-border/60 bg-secondary/25 px-4 py-3">
                      <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                        <span className="font-semibold text-foreground">{art.source}</span>
                        <span>·</span>
                        <span>{formatTimestamp(art.publishedAt, timezone)}</span>
                        {standardizeIntelTickers(art.assetsJson).map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => onOpenAssetDeepDive(sym)}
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
                          {art.dimensionsJson.perAsset.map((d, idx) => {
                            const normSym = normalizeIntelTicker(d.asset) || d.asset
                            return (
                              <div key={`${normSym}-${idx}`} className="text-[11px] text-[var(--ink-secondary)]">
                                <button
                                  type="button"
                                  onClick={() => onOpenAssetDeepDive(normSym)}
                                  className="font-mono-num mr-1 cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                                >
                                  [{normSym} · {humanizeIntelToken(d.stance, isId)} · {humanizeIntelToken(d.macroChannel, isId)}]
                                </button>
                                {cleanIntelText(d.rationale)}{" "}
                                <span className="text-[var(--ink-muted)]">
                                  (“{cleanIntelText(d.evidenceQuote)}”)
                                </span>
                              </div>
                            )
                          })}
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
        {macroPending ? (
          <div className="space-y-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : macroError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/30 p-3 text-[var(--semantic-loss)]">
            <span>
              {isId ? "Gagal memuat komunikasi The Fed." : "Failed to load Fed communications."}
            </span>
            <Button variant="outline" size="xs" onClick={onRetryMacro}>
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
                    {formatTimestamp(fc.ts, timezone)}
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
  )
}
