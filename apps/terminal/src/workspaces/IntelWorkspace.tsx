import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned, formatTimestamp } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"

const ASSET_FILTERS = ["ALL", "XAUUSD", "XAGUSD", "BTCUSD", "ETHUSD", "EURUSD", "GBPUSD", "USDJPY", "CL1", "ES1", "NQ1"]
const CALENDAR_FILTERS = ["ALL", "HIGH", "MED", "US"] as const

type CalendarEventRow = {
  readonly event_uid?: string
  readonly ts_utc?: string
  readonly release_ts?: string
  readonly event_ts?: string
  readonly country?: string | null
  readonly name?: string | null
  readonly title?: string | null
  readonly indicator_key?: string | null
  readonly importance?: string | null
  readonly impact?: string | null
  readonly consensus?: number | string | null
  readonly forecast?: number | string | null
  readonly actual?: number | string | null
  readonly previous?: number | string | null
  readonly surprise_z?: number | null
}

function formatCalVal(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—"
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return "—"
    return Number.isInteger(v) ? String(v) : v.toFixed(2)
  }
  return String(v)
}

export function IntelWorkspace() {
  const { locale, timezone } = useTerminal()
  const [assetFilter, setAssetFilter] = useState("ALL")
  const [calFilter, setCalFilter] = useState<(typeof CALENDAR_FILTERS)[number]>("ALL")

  const newsQuery = useQuery({
    queryKey: ["watch", "news", assetFilter],
    queryFn: () => watchApi.news(assetFilter === "ALL" ? undefined : assetFilter, 80)
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const isId = locale === "id"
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
      readonly heavyweights?: readonly { readonly symbol: string; readonly date: string; readonly spx_weight: number; readonly ndx_weight: number }[]
    } | null
    readonly fed_communications?: readonly {
      readonly kind: string
      readonly label: string
      readonly ts: string
      readonly tone_score: number | null
      readonly stance: string
    }[]
  } | null

  const filteredEvents = (calendarData?.events ?? []).filter((ev) => {
    const imp = String(ev.importance ?? ev.impact ?? "").toLowerCase()
    const country = String(ev.country ?? "").toUpperCase()
    if (calFilter === "HIGH") return imp === "high" || imp === "3"
    if (calFilter === "MED") return imp === "high" || imp === "medium" || imp === "med" || imp === "2" || imp === "3"
    if (calFilter === "US") return country === "US" || country === "USD"
    return true
  })

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="space-y-4 xl:col-span-8">
        <FunnelPanel
          title={isId ? "AI News Sentiment Radar (7-Dimensi · InferHub GLM-5.3)" : "AI News Sentiment Radar (7-Dimension)"}
          stage="LOCAL"
          asOfUtc={newsQuery.data?.asOfUtc}
          beginnerSummary={
            isId
              ? "Setiap berita dianalisis menjadi skor arah (Bullish/Bearish), kanal transmisi makro, kutipan bukti asli, dan alasan logisnya — klik tautan untuk mengecek berita sumber secara langsung."
              : "Each headline is scored with direction, macro transmission channel, direct evidence quote, and rationale — click any link to inspect the original article."
          }
          headerRight={
            <div className="flex flex-wrap items-center gap-1">
              {ASSET_FILTERS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAssetFilter(a)}
                  className="font-mono-num rounded-[4px] px-2 py-0.5 text-[10px]"
                  style={{
                    background: assetFilter === a ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: assetFilter === a ? "var(--accent-phi)" : "var(--ink-secondary)"
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-2.5">
            {(newsQuery.data?.articles ?? []).length === 0 ? (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Belum ada artikel berita intelijen yang tersinkronisasi." : "No synced news intelligence articles yet."}
              </div>
            ) : (
              (newsQuery.data?.articles ?? []).map((art) => {
                const score = art.sentimentScore ?? 0
                const color =
                  score > 0.1
                    ? "var(--semantic-profit)"
                    : score < -0.1
                      ? "var(--semantic-loss)"
                      : "var(--ink-secondary)"
                return (
                  <article key={art.newsId} className="hairline-subtle space-y-2 p-3 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]" style={{ color: "var(--ink-muted)" }}>
                          <span className="font-mono-num font-semibold">{art.source}</span>
                          <span>·</span>
                          <span className="font-mono-num">{formatTimestamp(art.publishedAt, timezone)}</span>
                          {art.assetsJson.map((sym) => (
                            <span
                              key={sym}
                              className="font-mono-num rounded-[2px] px-1.5 py-0.5"
                              style={{ background: "var(--bg-surface)", color: "var(--accent-phi)" }}
                            >
                              {sym}
                            </span>
                          ))}
                        </div>
                        <h3 className="mt-1 text-sm font-semibold leading-snug">{art.title}</h3>
                      </div>
                      <span
                        className="font-mono-num rounded-[4px] px-2 py-1 text-xs font-semibold"
                        style={{ background: "var(--bg-surface)", color }}
                      >
                        {formatSigned(score, 2)}
                      </span>
                    </div>

                    {art.summary && (
                      <p className="leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                        {art.summary}
                      </p>
                    )}

                    {art.dimensionsJson?.perAsset && art.dimensionsJson.perAsset.length > 0 && (
                      <div className="space-y-1.5 pt-1" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                        {art.dimensionsJson.perAsset.map((d, idx) => (
                          <div key={`${d.asset}-${idx}`} className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                            <span className="font-mono-num font-semibold" style={{ color: "var(--ink-primary)" }}>
                              [{d.asset} · {d.stance} · {d.macroChannel}]
                            </span>{" "}
                            {d.rationale}{" "}
                            <span style={{ color: "var(--ink-muted)" }}>
                              (“{d.evidenceQuote}” · {d.evidenceLevel})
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
                        className="inline-flex items-center gap-1 text-[11px] underline hover:opacity-80"
                        style={{ color: "var(--accent-phi)" }}
                      >
                        {isId ? "Baca sumber asli" : "Read original source"}
                        <ArrowSquareOut size={12} />
                      </a>
                    )}
                  </article>
                )
              })
            )}
          </div>
        </FunnelPanel>
      </div>

      <div className="space-y-4 xl:col-span-4">
        {(deep?.economic_surprise?.latest || (deep?.earnings_risk?.weeks?.length ?? 0) > 0) && (
          <FunnelPanel
            title={isId ? "Surprise Momentum (ESI) & Radar Pekan Earnings Mega-Cap" : "Economic Surprise (ESI) & Mega-Cap Earnings Radar"}
            stage="LOCAL"
            glossaryKey="earnings_heavy_week"
            beginnerSummary={
              isId
                ? "ESI mengukur tren kejutan rilis makro AS terhadap konsensus; Radar Earnings menandai pekan ketika ≥15% bobot kapitalisasi SPX/NDX melaporkan laba kuartalan."
                : "Tracks US Economic Surprise Index momentum alongside upcoming weeks with ≥15 pp of SPX/NDX mega-cap earnings weight."
            }
          >
            <div className="space-y-2.5 text-xs">
              {deep?.economic_surprise?.latest && (
                <div className="hairline-subtle flex items-center justify-between p-2.5">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase" style={{ color: "var(--ink-muted)" }}>
                      US Economic Surprise Index (ESI)
                    </div>
                    <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-secondary)" }}>
                      {deep.economic_surprise.latest.ts}
                      {deep.economic_surprise.sigma_snapshot
                        ? ` · ${deep.economic_surprise.sigma_snapshot.n_indicators} σ-calibrated`
                        : ""}
                    </div>
                  </div>
                  <div className="font-mono-num text-base font-semibold" style={{ color: deep.economic_surprise.latest.value >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}>
                    {formatSigned(deep.economic_surprise.latest.value, 2)}σ
                  </div>
                </div>
              )}

              {deep?.earnings_risk?.weeks && deep.earnings_risk.weeks.length > 0 && (
                <div className="space-y-1">
                  <div className="font-mono-num text-[10px] uppercase" style={{ color: "var(--ink-muted)" }}>
                    {isId ? "Bobot Indeks Rilis Earnings Mingguan" : "Weekly Heavyweight Earnings Weight"}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {deep.earnings_risk.weeks.slice(-4).map((w) => (
                      <div key={w.week} className="hairline-subtle p-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-num text-[10px]">{w.week}</span>
                          <span
                            className="font-mono-num text-[9px] font-semibold"
                            style={{ color: w.state === "HEAVY" ? "var(--semantic-loss)" : "var(--ink-muted)" }}
                          >
                            {w.state}
                          </span>
                        </div>
                        <div className="font-mono-num mt-0.5 text-[11px] font-semibold">
                          SPX {w.spx_pp.toFixed(1)}% · NDX {w.ndx_pp.toFixed(1)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </FunnelPanel>
        )}

        <FunnelPanel
          title={isId ? `Kalender Ekonomi & Surprise (${filteredEvents.length})` : `Macro Calendar & Surprise (${filteredEvents.length})`}
          stage="RAW"
          asOfUtc={macroQuery.data?.asOfUtc}
          beginnerSummary={
            isId
              ? "Pasar paling kencang bergerak saat angka aktual melenceng jauh dari konsensus ekonom (surprise), bukan dari angkanya sendirian."
              : "Markets react sharpest to the surprise gap between actual releases and consensus forecasts."
          }
          headerRight={
            <div className="flex items-center gap-1">
              {CALENDAR_FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCalFilter(f)}
                  className="font-mono-num rounded-[4px] px-1.5 py-0.5 text-[10px]"
                  style={{
                    background: calFilter === f ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: calFilter === f ? "var(--accent-phi)" : "var(--ink-secondary)"
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          }
        >
          <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1 text-xs">
            {filteredEvents.length === 0 ? (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Tidak ada event pada filter ini." : "No events match this filter."}
              </div>
            ) : (
              filteredEvents.slice(0, 60).map((ev, idx) => {
                const label = ev.name ?? ev.title ?? ev.indicator_key ?? "Macro Release"
                const ts = ev.ts_utc ?? ev.release_ts ?? ev.event_ts
                const rawImp = String(ev.importance ?? ev.impact ?? "").toUpperCase()
                const impLabel = rawImp || "MACRO"
                const impColor =
                  rawImp === "HIGH"
                    ? "var(--semantic-loss)"
                    : rawImp === "MEDIUM" || rawImp === "MED"
                      ? "var(--semantic-warn)"
                      : "var(--ink-muted)"
                const forecast = ev.consensus ?? ev.forecast
                const surprise = typeof ev.surprise_z === "number" && Number.isFinite(ev.surprise_z) ? ev.surprise_z : null
                return (
                  <div key={`${ev.event_uid ?? ts ?? "ev"}-${idx}`} className="hairline-subtle p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {ev.country && (
                            <span
                              className="font-mono-num shrink-0 rounded-[2px] px-1 py-0.5 text-[9px] font-semibold"
                              style={{ background: "var(--bg-surface)", color: "var(--ink-secondary)" }}
                            >
                              {ev.country}
                            </span>
                          )}
                          <span className="truncate font-medium" title={label}>
                            {label}
                          </span>
                        </div>
                      </div>
                      <span
                        className="font-mono-num shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ background: "var(--bg-surface)", color: impColor }}
                      >
                        {impLabel}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      <span>{formatTimestamp(ts, timezone)}</span>
                      <span className="flex items-center gap-1.5">
                        <span>
                          A:{formatCalVal(ev.actual)} · F:{formatCalVal(forecast)} · P:{formatCalVal(ev.previous)}
                        </span>
                        {surprise !== null && (
                          <span
                            className="rounded-[2px] px-1 py-0.5 text-[10px] font-semibold"
                            style={{
                              background: "var(--bg-surface)",
                              color:
                                Math.abs(surprise) >= 1.5
                                  ? "var(--accent-phi)"
                                  : "var(--ink-secondary)"
                            }}
                          >
                            z:{formatSigned(surprise, 2)}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </FunnelPanel>
      </div>
    </div>
  )
}
