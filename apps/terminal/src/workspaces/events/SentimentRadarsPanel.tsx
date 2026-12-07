import { useMemo, useState } from "react"
import { ArrowUpRight, Quotes } from "@phosphor-icons/react"
import type { WatchTimezone } from "@phark/shared"
import { formatSigned, formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { cleanIntelText, humanizeIntelToken } from "./intelHelpers"

export interface SentimentRadarQuote {
  readonly source: string
  readonly title: string
  readonly stance: string
  readonly quote: string
  readonly rationale: string
  readonly publishedAtUtc: string | null
}

export interface SentimentRadarAssetItem {
  readonly asset: string
  readonly stance: "BULLISH" | "BEARISH" | "NEUTRAL" | string
  readonly netStanceScore: number
  readonly confidence: number
  readonly sampleCount: number
  readonly catalysts: readonly (readonly [string, number])[]
  readonly topQuotes: readonly SentimentRadarQuote[]
}

export interface ParsedSentimentRadars {
  readonly windowDays: number
  readonly asOf: string | null
  readonly assets: readonly SentimentRadarAssetItem[]
}

export function parseSentimentRadars(
  raw: Record<string, unknown> | null | undefined
): ParsedSentimentRadars | null {
  if (!raw || typeof raw !== "object") return null
  const rawAssets = Array.isArray(raw.assets) ? raw.assets : []
  const assets: SentimentRadarAssetItem[] = []
  for (const item of rawAssets) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    const asset = typeof rec.asset === "string" ? rec.asset.trim().toUpperCase() : ""
    if (!asset) continue
    const netStanceScore =
      typeof rec.net_stance_score === "number" && Number.isFinite(rec.net_stance_score)
        ? rec.net_stance_score
        : 0
    const confidence =
      typeof rec.confidence === "number" && Number.isFinite(rec.confidence) ? rec.confidence : 0
    const sampleCount =
      typeof rec.sample_count === "number" && Number.isFinite(rec.sample_count)
        ? rec.sample_count
        : 0
    const stance = typeof rec.stance === "string" ? rec.stance.trim().toUpperCase() : "NEUTRAL"
    const catalystsRaw =
      rec.catalysts && typeof rec.catalysts === "object" && !Array.isArray(rec.catalysts)
        ? (rec.catalysts as Record<string, unknown>)
        : {}
    const catalysts = Object.entries(catalystsRaw)
      .filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
    const quotesRaw = Array.isArray(rec.top_quotes) ? rec.top_quotes : []
    const topQuotes: SentimentRadarQuote[] = []
    for (const q of quotesRaw) {
      if (!q || typeof q !== "object" || Array.isArray(q)) continue
      const qr = q as Record<string, unknown>
      const quote = typeof qr.quote === "string" ? qr.quote : ""
      if (!quote) continue
      topQuotes.push({
        source: typeof qr.source === "string" ? qr.source : "—",
        title: typeof qr.title === "string" ? qr.title : "",
        stance: typeof qr.stance === "string" ? qr.stance.toUpperCase() : "NEUTRAL",
        quote,
        rationale: typeof qr.rationale === "string" ? qr.rationale : "",
        publishedAtUtc: typeof qr.published_at_utc === "string" ? qr.published_at_utc : null
      })
    }
    assets.push({
      asset,
      stance,
      netStanceScore,
      confidence,
      sampleCount,
      catalysts,
      topQuotes
    })
  }
  if (assets.length === 0) return null
  const windowDays =
    typeof raw.window_days === "number" && Number.isFinite(raw.window_days) ? raw.window_days : 3
  const asOf = typeof raw.as_of === "string" ? raw.as_of : null
  return { windowDays, asOf, assets }
}

function stanceVariant(stance: string): "profit" | "loss" | "secondary" {
  const s = stance.toUpperCase()
  if (s === "BULLISH") return "profit"
  if (s === "BEARISH") return "loss"
  return "secondary"
}

interface SentimentRadarsPanelProps {
  readonly parsed: ParsedSentimentRadars | null
  readonly isId: boolean
  readonly timezone: WatchTimezone
  readonly onSelectAssetFilter: (sym: string) => void
  readonly onOpenAssetDeepDive: (sym: string) => void
}

export function SentimentRadarsPanel({
  parsed,
  isId,
  timezone,
  onSelectAssetFilter,
  onOpenAssetDeepDive
}: SentimentRadarsPanelProps) {
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null)

  const sortedAssets = useMemo(() => {
    if (!parsed) return []
    return [...parsed.assets].sort(
      (a, b) =>
        Math.abs(b.netStanceScore) - Math.abs(a.netStanceScore) || b.sampleCount - a.sampleCount
    )
  }, [parsed])

  if (!parsed || sortedAssets.length === 0) return null

  const activeItem =
    (selectedAsset ? sortedAssets.find((a) => a.asset === selectedAsset) : null) ??
    sortedAssets.find((a) => a.topQuotes.length > 0) ??
    null
  const bullCount = sortedAssets.filter((a) => a.stance === "BULLISH").length
  const bearCount = sortedAssets.filter((a) => a.stance === "BEARISH").length

  return (
    <Card className="space-y-3 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
            {isId
              ? `Ringkasan Sentimen Berita Multi-Aset (${sortedAssets.length} Aset · ${parsed.windowDays}H)`
              : `Multi-Asset News Sentiment Summary (${sortedAssets.length} Assets · ${parsed.windowDays}D)`}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)]">
            {isId
              ? "Agregasi sikap berita terverifikasi per aset beserta katalis dominan dan kutipan bukti. Klik aset untuk melihat kutipan."
              : "Time-decayed news stance aggregation per tracked asset with dominant macro catalysts and evidence quotes. Click an asset to inspect quotes."}
          </div>
        </div>
        <div className="font-mono-num flex flex-wrap items-center gap-1.5 text-[10px]">
          <Badge variant="profit">{bullCount} Bullish</Badge>
          <Badge variant="loss">{bearCount} Bearish</Badge>
          {parsed.asOf && (
            <span className="text-[var(--ink-muted)]">
              {formatTimestamp(parsed.asOf, timezone)}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {sortedAssets.map((item) => {
          const isSelected = activeItem?.asset === item.asset
          const scoreColor =
            item.netStanceScore > 0
              ? "var(--semantic-profit)"
              : item.netStanceScore < 0
                ? "var(--semantic-loss)"
                : "var(--ink-muted)"
          return (
            <button
              key={item.asset}
              type="button"
              onClick={() => setSelectedAsset((prev) => (prev === item.asset ? null : item.asset))}
              className={cn(
                "flex cursor-pointer flex-col gap-1 rounded-[5px] border p-2 text-left transition-colors",
                isSelected
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35"
                  : "border-border bg-secondary/35 hover:border-[var(--border-strong)]"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-num text-[11px] font-semibold text-foreground">
                  {item.asset}
                </span>
                <Badge variant={stanceVariant(item.stance)} className="px-1 py-0 text-[8px]">
                  {humanizeIntelToken(item.stance, isId)}
                </Badge>
              </div>
              <div className="font-mono-num flex items-baseline justify-between gap-1">
                <span className="text-sm font-semibold" style={{ color: scoreColor }}>
                  {item.sampleCount > 0 ? formatSigned(item.netStanceScore, 2) : "—"}
                </span>
                <span className="text-[9px] text-[var(--ink-muted)]">
                  n={item.sampleCount} · {Math.round(item.confidence * 100)}%
                </span>
              </div>
              {item.catalysts.length > 0 && (
                <div className="truncate font-mono-num text-[9px] text-[var(--ink-secondary)]">
                  {item.catalysts
                    .slice(0, 2)
                    .map(([ch, share]) => `${humanizeIntelToken(ch, isId)} ${Math.round(share * 100)}%`)
                    .join(" · ")}
                </div>
              )}
            </button>
          )
        })}
      </div>

      {activeItem && (
        <div className="space-y-2 rounded-[5px] border border-border bg-secondary/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Quotes size={13} className="text-[var(--accent-phi)]" />
              <span className="font-mono-num font-semibold text-foreground">
                {activeItem.asset}
              </span>
              <Badge variant={stanceVariant(activeItem.stance)}>
                {humanizeIntelToken(activeItem.stance, isId)} ({formatSigned(activeItem.netStanceScore, 2)})
              </Badge>
              {activeItem.catalysts.map(([ch, share]) => (
                <Badge key={ch} variant="outline" className="text-[9px]">
                  {humanizeIntelToken(ch, isId)} {Math.round(share * 100)}%
                </Badge>
              ))}
            </div>
            <div className="flex items-center gap-2 font-mono-num text-[10px]">
              <button
                type="button"
                onClick={() => onSelectAssetFilter(activeItem.asset)}
                className="cursor-pointer text-[var(--accent-phi)] hover:underline"
              >
                {isId ? "Filter Berita" : "Filter Feed"}
              </button>
              <button
                type="button"
                onClick={() => onOpenAssetDeepDive(activeItem.asset)}
                className="inline-flex cursor-pointer items-center gap-0.5 text-[var(--accent-phi)] hover:underline"
              >
                <span>{isId ? "Analisis Aset" : "Deep Dive"}</span>
                <ArrowUpRight size={11} />
              </button>
            </div>
          </div>

          {activeItem.topQuotes.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {activeItem.topQuotes.slice(0, 3).map((q, idx) => (
                <div
                  key={`${activeItem.asset}-q-${idx}`}
                  className="space-y-1 rounded-[4px] border border-border/80 bg-card/80 p-2.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1 font-mono-num text-[9px] text-[var(--ink-muted)]">
                    <span className="truncate font-semibold text-foreground">{q.source}</span>
                    <Badge variant={stanceVariant(q.stance)} className="px-1 py-0 text-[8px]">
                      {humanizeIntelToken(q.stance, isId)}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-[var(--ink-primary)]">
                    “{cleanIntelText(q.quote, 150)}”
                  </p>
                  {q.rationale && (
                    <p className="line-clamp-2 text-[10px] text-[var(--ink-secondary)]">
                      {cleanIntelText(q.rationale, 130)}
                    </p>
                  )}
                  {q.publishedAtUtc && (
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                      {formatTimestamp(q.publishedAtUtc, timezone)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? `Belum ada kutipan bukti terbaru untuk ${activeItem.asset} pada jendela ${parsed.windowDays} hari.`
                : `No evidence quotes recorded for ${activeItem.asset} in the ${parsed.windowDays}-day window.`}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
