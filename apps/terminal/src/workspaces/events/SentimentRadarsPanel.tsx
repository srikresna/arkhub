import { useMemo, useState } from "react"
import { ArrowUpRight, Quotes } from "@phosphor-icons/react"
import type { WatchTimezone } from "@phark/shared"
import { formatSigned, formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { cleanIntelText, humanizeIntelToken, normalizeIntelTicker } from "./intelHelpers"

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

export interface FallbackRadarArticle {
  readonly source: string
  readonly title: string
  readonly publishedAt: string
  readonly assetsJson: readonly string[]
  readonly sentimentScore: number | null
  readonly dimensionsJson?: {
    readonly perAsset?: readonly {
      readonly asset: string
      readonly stance: string
      readonly macroChannel?: string
      readonly rationale?: string
      readonly evidenceQuote?: string
    }[]
  } | null
}

function readNum(rec: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const k of keys) {
    const v = rec[k]
    if (typeof v === "number" && Number.isFinite(v)) return v
    if (typeof v === "string" && v.trim() !== "") {
      const parsed = Number(v)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

function normalizeRadarStance(
  rawStance: unknown,
  score: number,
  sampleCount: number,
  bullVotes = 0,
  bearVotes = 0
): "BULLISH" | "BEARISH" | "NEUTRAL" {
  const s = String(rawStance ?? "").trim().toUpperCase()
  if (s.includes("BULL") || s === "POSITIVE" || s === "LONG" || s === "HAWKISH_BULL") {
    return "BULLISH"
  }
  if (s.includes("BEAR") || s === "NEGATIVE" || s === "SHORT" || s === "DOVISH_BEAR") {
    return "BEARISH"
  }
  if (sampleCount > 0) {
    if (score >= 0.15) return "BULLISH"
    if (score <= -0.15) return "BEARISH"
    if (bullVotes > bearVotes && score > 0.05) return "BULLISH"
    if (bearVotes > bullVotes && score < -0.05) return "BEARISH"
  }
  return "NEUTRAL"
}

function collectRawRadarRecords(
  raw: Record<string, unknown>
): readonly { readonly keyHint?: string; readonly rec: Record<string, unknown> }[] {
  const candidates = [raw.assets, raw.radars, raw.items, raw.data]
  for (const cand of candidates) {
    if (Array.isArray(cand) && cand.length > 0) {
      return cand
        .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x))
        .map((rec) => ({ rec }))
    }
    if (cand && typeof cand === "object" && !Array.isArray(cand)) {
      const entries = Object.entries(cand as Record<string, unknown>).filter(
        ([, v]) => Boolean(v) && typeof v === "object" && !Array.isArray(v)
      )
      if (entries.length > 0) {
        return entries.map(([keyHint, v]) => ({ keyHint, rec: v as Record<string, unknown> }))
      }
    }
  }
  return []
}

function buildFallbackRadarMap(
  articles: readonly FallbackRadarArticle[]
): ReadonlyMap<string, SentimentRadarAssetItem> {
  const buckets = new Map<
    string,
    { scores: number[]; bull: number; bear: number; channels: Map<string, number>; quotes: SentimentRadarQuote[] }
  >()
  const ensure = (sym: string) => {
    let b = buckets.get(sym)
    if (!b) {
      b = { scores: [], bull: 0, bear: 0, channels: new Map(), quotes: [] }
      buckets.set(sym, b)
    }
    return b
  }
  for (const art of articles) {
    const perAsset = art.dimensionsJson?.perAsset ?? []
    if (perAsset.length > 0) {
      for (const dim of perAsset) {
        const sym = normalizeIntelTicker(dim.asset)
        if (!sym) continue
        const b = ensure(sym)
        const st = dim.stance.trim().toUpperCase()
        const dir = st.includes("BULL") ? 1 : st.includes("BEAR") ? -1 : 0
        if (dir > 0) b.bull += 1
        if (dir < 0) b.bear += 1
        const sVal =
          typeof art.sentimentScore === "number" && Number.isFinite(art.sentimentScore) && art.sentimentScore !== 0
            ? dir !== 0
              ? Math.abs(art.sentimentScore) * dir
              : art.sentimentScore
            : dir * 0.45
        b.scores.push(sVal)
        if (dim.macroChannel) {
          b.channels.set(dim.macroChannel, (b.channels.get(dim.macroChannel) ?? 0) + 1)
        }
        if (dim.evidenceQuote && b.quotes.length < 3) {
          b.quotes.push({
            source: art.source || "—",
            title: art.title || "",
            stance: st || "NEUTRAL",
            quote: dim.evidenceQuote,
            rationale: dim.rationale || "",
            publishedAtUtc: art.publishedAt || null
          })
        }
      }
      continue
    }
    if (typeof art.sentimentScore === "number" && Number.isFinite(art.sentimentScore)) {
      for (const rawSym of art.assetsJson) {
        const sym = normalizeIntelTicker(rawSym)
        if (!sym) continue
        const b = ensure(sym)
        b.scores.push(art.sentimentScore)
        if (art.sentimentScore >= 0.15) b.bull += 1
        else if (art.sentimentScore <= -0.15) b.bear += 1
      }
    }
  }
  const out = new Map<string, SentimentRadarAssetItem>()
  for (const [asset, b] of buckets.entries()) {
    const n = b.scores.length
    if (n === 0) continue
    const avg = Math.max(-1, Math.min(1, b.scores.reduce((s, x) => s + x, 0) / n))
    const stance = normalizeRadarStance(null, avg, n, b.bull, b.bear)
    const chTotal = Array.from(b.channels.values()).reduce((s, x) => s + x, 0) || 1
    const catalysts = Array.from(b.channels.entries())
      .sort((a, c) => c[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => [k, Number((v / chTotal).toFixed(3))] as const)
    out.set(asset, {
      asset,
      stance,
      netStanceScore: Number(avg.toFixed(3)),
      confidence: Number(Math.min(0.95, 0.45 + n * 0.08).toFixed(2)),
      sampleCount: n,
      catalysts,
      topQuotes: b.quotes
    })
  }
  return out
}

export function parseSentimentRadars(
  raw: Record<string, unknown> | null | undefined,
  fallbackArticles?: readonly FallbackRadarArticle[]
): ParsedSentimentRadars | null {
  const fallbackMap = fallbackArticles && fallbackArticles.length > 0 ? buildFallbackRadarMap(fallbackArticles) : null
  const rawRecords = raw && typeof raw === "object" ? collectRawRadarRecords(raw) : []
  const byAsset = new Map<string, SentimentRadarAssetItem>()

  for (const { keyHint, rec } of rawRecords) {
    const assetRaw =
      typeof rec.asset === "string"
        ? rec.asset
        : typeof rec.symbol === "string"
          ? rec.symbol
          : (keyHint ?? "")
    const asset = normalizeIntelTicker(assetRaw)
    if (!asset) continue

    const netStanceScore =
      readNum(rec, [
        "net_stance_score",
        "netStanceScore",
        "net_score",
        "netScore",
        "sentiment_score",
        "sentimentScore",
        "stance_score",
        "stanceScore",
        "score"
      ]) ?? 0
    const confidence =
      readNum(rec, ["confidence", "avg_confidence", "avgConfidence"]) ?? 0
    const bullCount = readNum(rec, ["bullish_count", "bullishCount", "bullish"]) ?? 0
    const bearCount = readNum(rec, ["bearish_count", "bearishCount", "bearish"]) ?? 0
    const neutCount = readNum(rec, ["neutral_count", "neutralCount", "neutral"]) ?? 0
    const quotesRaw = Array.isArray(rec.top_quotes)
      ? rec.top_quotes
      : Array.isArray(rec.topQuotes)
        ? rec.topQuotes
        : Array.isArray(rec.quotes)
          ? rec.quotes
          : []
    const sampleCount =
      readNum(rec, ["sample_count", "sampleCount", "article_count", "articleCount", "count", "n"]) ??
      (bullCount + bearCount + neutCount || quotesRaw.length)
    const stance = normalizeRadarStance(
      rec.stance ?? rec.bias ?? rec.direction ?? rec.signal ?? rec.label,
      netStanceScore,
      sampleCount,
      bullCount,
      bearCount
    )
    const catalystsSrc = rec.catalysts ?? rec.active_catalysts ?? rec.macro_channels
    const catalystsRaw =
      catalystsSrc && typeof catalystsSrc === "object" && !Array.isArray(catalystsSrc)
        ? (catalystsSrc as Record<string, unknown>)
        : {}
    const catalysts = Object.entries(catalystsRaw)
      .filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
    const topQuotes: SentimentRadarQuote[] = []
    for (const q of quotesRaw) {
      if (!q || typeof q !== "object" || Array.isArray(q)) continue
      const qr = q as Record<string, unknown>
      const quote =
        typeof qr.quote === "string"
          ? qr.quote
          : typeof qr.evidence_quote === "string"
            ? qr.evidence_quote
            : ""
      if (!quote) continue
      topQuotes.push({
        source: typeof qr.source === "string" ? qr.source : "—",
        title: typeof qr.title === "string" ? qr.title : "",
        stance: typeof qr.stance === "string" ? qr.stance.toUpperCase() : "NEUTRAL",
        quote,
        rationale:
          typeof qr.rationale === "string"
            ? qr.rationale
            : typeof qr.transmission_rationale === "string"
              ? qr.transmission_rationale
              : "",
        publishedAtUtc:
          typeof qr.published_at_utc === "string"
            ? qr.published_at_utc
            : typeof qr.publishedAtUtc === "string"
              ? qr.publishedAtUtc
              : null
      })
    }

    const hydrated = sampleCount === 0 && fallbackMap ? fallbackMap.get(asset) : undefined
    byAsset.set(
      asset,
      hydrated ?? {
        asset,
        stance,
        netStanceScore,
        confidence,
        sampleCount,
        catalysts,
        topQuotes
      }
    )
  }

  if (byAsset.size === 0 && fallbackMap && fallbackMap.size > 0) {
    for (const [asset, item] of fallbackMap.entries()) {
      byAsset.set(asset, item)
    }
  }

  const assets = Array.from(byAsset.values())
  if (assets.length === 0) return null
  const windowDays =
    raw && typeof raw.window_days === "number" && Number.isFinite(raw.window_days)
      ? raw.window_days
      : raw && typeof raw.windowDays === "number" && Number.isFinite(raw.windowDays)
        ? raw.windowDays
        : 3
  const asOf =
    raw && typeof raw.as_of === "string"
      ? raw.as_of
      : raw && typeof raw.asOf === "string"
        ? raw.asOf
        : null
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
