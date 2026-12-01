import { useMemo, useState } from "react"
import { ArrowSquareOut, CheckCircle, Clock, ShieldWarning, WarningCircle } from "@phosphor-icons/react"
import type { WatchSignalRow } from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"

interface PlaybookPanelProps {
  readonly symbol: string
  readonly isRealtimePlaybook: boolean
  readonly asOfUtc: string | null | undefined
  readonly playbookData: Record<string, unknown> | null
  readonly levelsData: Record<string, unknown> | null
  readonly signals: readonly WatchSignalRow[]
  readonly currentOffset: number
  readonly isId: boolean
}

interface ScenarioDetail {
  readonly trigger_condition?: string
  readonly invalidation_rationale?: string
  readonly risk_reward_ratio?: number
  readonly timing_gate?: {
    readonly current_cycle?: string
    readonly is_optimal_window?: boolean
    readonly execution_notes?: string
  }
  readonly decision_system_validation?: {
    readonly market_structure?: {
      readonly m15_trend?: string
      readonly h1_trend?: string
      readonly h4_trend?: string
      readonly structural_confluence?: string
    }
    readonly multi_horizon_acceptance?: {
      readonly prior_day?: string
      readonly london_desk?: string
      readonly midweek_72h?: string
      readonly weekly?: string
    }
    readonly liquidity_magnets?: {
      readonly tier1_90m_npoc?: number | null
      readonly tier2_session_npoc?: number | null
      readonly tier3_weekly_virgin_poc?: number | null
      readonly tier4_monthly_virgin_poc?: number | null
    }
  }
}

export function PlaybookPanel({
  symbol,
  isRealtimePlaybook,
  asOfUtc,
  playbookData,
  levelsData,
  signals,
  currentOffset,
  isId
}: PlaybookPanelProps) {
  const [horizonFilter, setHorizonFilter] = useState<"ALL" | "INTRADAY" | "SWING">("ALL")

  const { priceAction, auctionCtx, catalysts, frictions, tailwinds } = useMemo(() => {
    const cacheArr = Array.isArray(playbookData?.cache) ? playbookData.cache : []
    const cachedPayload = (
      cacheArr[0] && typeof cacheArr[0] === "object" && "payload" in cacheArr[0]
        ? (cacheArr[0] as { payload?: Record<string, unknown> }).payload
        : null
    ) as Record<string, unknown> | null

    const outerLevels = (levelsData?.levels ?? levelsData ?? {}) as Record<string, unknown>
    const aCtx = (
      outerLevels.auction_context && typeof outerLevels.auction_context === "object"
        ? outerLevels.auction_context
        : cachedPayload?.auction_context && typeof cachedPayload.auction_context === "object"
          ? cachedPayload.auction_context
          : null
    ) as Record<string, unknown> | null

    const pa = (cachedPayload?.price_action ?? null) as {
      readonly vwap?: number
      readonly atr_14?: number
      readonly vwap_state?: string
      readonly volatility_ratio?: number
    } | null

    const cat = (cachedPayload?.catalysts ?? null) as {
      readonly intraday_fast_stance?: string
      readonly intraday_fast_score?: number
      readonly intraday_articles_4h?: number
    } | null

    const md = (cachedPayload?.multi_domain ?? null) as {
      readonly friction_warnings?: readonly string[]
      readonly tailwinds?: readonly string[]
    } | null

    const topFrictions = Array.isArray(cachedPayload?.friction_warnings)
      ? (cachedPayload.friction_warnings as string[])
      : Array.isArray(md?.friction_warnings)
        ? [...md.friction_warnings]
        : []

    const topTailwinds = Array.isArray(cachedPayload?.tailwinds)
      ? (cachedPayload.tailwinds as string[])
      : Array.isArray(md?.tailwinds)
        ? [...md.tailwinds]
        : []

    return {
      priceAction: pa,
      auctionCtx: aCtx,
      catalysts: cat,
      frictions: topFrictions,
      tailwinds: topTailwinds
    }
  }, [playbookData, levelsData])

  const filteredSignals = useMemo(() => {
    if (horizonFilter === "ALL") return signals
    return signals.filter((s) => s.horizon.toUpperCase() === horizonFilter)
  }, [signals, horizonFilter])

  return (
    <FunnelPanel
      title={isId ? `Playbook Eksekusi (7 Aspek) · ${symbol}` : `Execution Playbook (7 Aspects) · ${symbol}`}
      stage="MAIN"
      asOfUtc={asOfUtc}
      beginnerSummary={
        isId
          ? "Playbook merangkum 7 aspek realtime: Level AMT, Aksi Harga/Open Type, Skenario If-Then (R:R ≥ 1.5), Timing Gate Quarterly Theory, Struktur M15/H1/H4, Liquidity Magnets, dan Rem Risiko/Katalis."
          : "Playbook synthesizes 7 realtime aspects: AMT levels, Price Action/Open Type, If-Then scenarios (R:R ≥ 1.5), Quarterly Timing Gate, M15/H1/H4 structure, Liquidity Magnets, and Risk/Catalyst Gates."
      }
      headerRight={
        isRealtimePlaybook ? (
          <div className="flex items-center gap-1">
            {(["ALL", "INTRADAY", "SWING"] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonFilter(h)}
                className="font-mono-num rounded-[4px] px-1.5 py-0.5 text-[10px]"
                style={{
                  background: horizonFilter === h ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                  color: horizonFilter === h ? "var(--accent-phi)" : "var(--ink-secondary)"
                }}
              >
                {h}
              </button>
            ))}
          </div>
        ) : undefined
      }
      rawContent={
        playbookData ? (
          <pre
            className="font-mono-num max-h-96 overflow-auto rounded-[4px] p-3 text-[11px]"
            style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
          >
            {JSON.stringify(playbookData, null, 2)}
          </pre>
        ) : undefined
      }
    >
      {!isRealtimePlaybook ? (
        <div className="hairline-subtle flex items-start gap-2.5 p-3 text-xs leading-relaxed">
          <WarningCircle size={18} className="mt-0.5 shrink-0" style={{ color: "var(--semantic-warn)" }} />
          <div>
            <div className="font-semibold">
              {isId ? "Playbook dinonaktifkan untuk feed delayed 10 menit" : "Playbook disabled on 10m delayed CME feed"}
            </div>
            <p className="mt-1" style={{ color: "var(--ink-secondary)" }}>
              {isId
                ? `${symbol} tetap tersedia untuk chart konteks, level sesi, COT, dan Futures Flow. Pilih aset realtime (XAUUSD, XAGUSD, EURUSD, GBPUSD, USDJPY, BTCUSD, ETHUSD, CL1, BZ1, HG1) untuk skenario eksekusi.`
                : `${symbol} remains available for context levels, COT, and Futures Flow. Select a realtime instrument for live Playbook setups.`}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {(auctionCtx || priceAction || catalysts) && (
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {typeof auctionCtx?.open_type === "string" && (
                <div className="hairline-subtle p-2">
                  <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Open Type / Auction</div>
                  <div className="font-mono-num truncate font-semibold">{String(auctionCtx.open_type)}</div>
                  {typeof auctionCtx.value_migration === "string" && (
                    <div className="font-mono-num truncate text-[10px]" style={{ color: "var(--ink-secondary)" }}>
                      {String(auctionCtx.value_migration)}
                    </div>
                  )}
                </div>
              )}
              {(priceAction || typeof auctionCtx?.participant_activity === "string") && (
                <div className="hairline-subtle p-2">
                  <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>VWAP / ATR / Activity</div>
                  <div className="font-mono-num truncate font-semibold">
                    {priceAction?.vwap_state ?? String(auctionCtx?.participant_activity ?? "—")}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-secondary)" }}>
                    ATR14 {priceAction?.atr_14 !== undefined ? formatPrice(priceAction.atr_14) : "—"} · Vol×
                    {priceAction?.volatility_ratio ?? "—"}
                  </div>
                </div>
              )}
              {catalysts?.intraday_fast_stance && (
                <div className="hairline-subtle col-span-2 flex items-center justify-between p-2">
                  <span style={{ color: "var(--ink-muted)" }}>
                    {isId ? "Katalis Berita Cepat (4j)" : "Fast News Catalyst (4h)"}
                  </span>
                  <span
                    className="font-mono-num font-semibold"
                    style={{
                      color:
                        catalysts.intraday_fast_stance === "BULLISH"
                          ? "var(--semantic-profit)"
                          : catalysts.intraday_fast_stance === "BEARISH"
                            ? "var(--semantic-loss)"
                            : "var(--ink-secondary)"
                    }}
                  >
                    {catalysts.intraday_fast_stance} ({formatSigned(catalysts.intraday_fast_score, 2)} ·{" "}
                    {catalysts.intraday_articles_4h ?? 0} art)
                  </span>
                </div>
              )}
            </div>
          )}

          {(frictions.length > 0 || tailwinds.length > 0) && (
            <div className="space-y-1 text-[11px]">
              {frictions.slice(0, 3).map((w, i) => (
                <div
                  key={`f-${i}`}
                  className="flex items-start gap-1.5 rounded-[4px] px-2 py-1.5"
                  style={{ background: "rgba(248, 113, 113, 0.08)", border: "1px solid rgba(248, 113, 113, 0.25)", color: "var(--semantic-loss)" }}
                >
                  <ShieldWarning size={13} className="mt-0.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
              {tailwinds.slice(0, 2).map((t, i) => (
                <div
                  key={`t-${i}`}
                  className="flex items-start gap-1.5 rounded-[4px] px-2 py-1.5"
                  style={{ background: "rgba(52, 211, 153, 0.08)", border: "1px solid rgba(52, 211, 153, 0.25)", color: "var(--semantic-profit)" }}
                >
                  <CheckCircle size={13} className="mt-0.5 shrink-0" />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          )}

          {filteredSignals.length === 0 ? (
            <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Belum ada skenario Playbook pada filter ini." : "No Playbook scenarios match this filter."}
            </div>
          ) : (
            <div className="max-h-[640px] space-y-2.5 overflow-y-auto pr-1">
              {filteredSignals.slice(0, 8).map((sig) => {
                const isLong = sig.direction === "LONG"
                const dirColor = isLong ? "var(--semantic-profit)" : "var(--semantic-loss)"
                const detail = (sig.payloadJson ?? {}) as ScenarioDetail
                const tg = detail.timing_gate
                const dsv = detail.decision_system_validation
                const ms = dsv?.market_structure
                const lm = dsv?.liquidity_magnets
                const journalUrl = `https://ark.srikresna.tech/journal/new?symbol=${encodeURIComponent(sig.symbol)}&direction=${encodeURIComponent(sig.direction.toLowerCase())}`
                return (
                  <article key={sig.signalId} className="hairline-subtle space-y-2 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-num font-semibold" style={{ color: dirColor }}>
                            {isLong ? "↗ LONG" : "↘ SHORT"}
                          </span>
                          <span className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                            [{sig.horizon}]
                          </span>
                          {typeof detail.risk_reward_ratio === "number" && (
                            <span
                              className="font-mono-num rounded-[2px] px-1 py-0.5 text-[10px] font-semibold"
                              style={{ background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }}
                            >
                              R:R {detail.risk_reward_ratio.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-medium">{sig.scenarioName}</div>
                      </div>
                      <span
                        className="font-mono-num shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
                      >
                        {sig.status}
                      </span>
                    </div>

                    <div className="font-mono-num grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <div style={{ color: "var(--ink-muted)" }}>Entry</div>
                        <div className="font-semibold">
                          {formatPrice(sig.entryPrice !== null ? sig.entryPrice + currentOffset : null)}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: "var(--semantic-loss)" }}>SL</div>
                        <div>
                          {formatPrice(sig.stopLoss !== null ? sig.stopLoss + currentOffset : null)}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: "var(--semantic-profit)" }}>TP1</div>
                        <div>
                          {formatPrice(sig.tp1 !== null ? sig.tp1 + currentOffset : null)}
                        </div>
                      </div>
                    </div>

                    {detail.trigger_condition && (
                      <div className="text-[11px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                        <strong style={{ color: "var(--ink-primary)" }}>
                          {isId ? "Syarat Trigger: " : "Trigger: "}
                        </strong>
                        {detail.trigger_condition}
                      </div>
                    )}

                    {detail.invalidation_rationale && (
                      <div className="text-[11px] leading-snug" style={{ color: "var(--ink-muted)" }}>
                        <strong style={{ color: "var(--semantic-loss)" }}>
                          {isId ? "Alasan SL: " : "Invalidation: "}
                        </strong>
                        {detail.invalidation_rationale}
                      </div>
                    )}

                    {(tg || ms) && (
                      <div
                        className="space-y-1 pt-1.5 font-mono-num text-[10px]"
                        style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--ink-secondary)" }}
                      >
                        {tg?.current_cycle && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 truncate">
                              <Clock size={11} style={{ color: "var(--accent-phi)" }} />
                              {tg.current_cycle}
                            </span>
                            <span
                              className="shrink-0 font-semibold"
                              style={{ color: tg.is_optimal_window ? "var(--semantic-profit)" : "var(--semantic-warn)" }}
                            >
                              {tg.is_optimal_window ? "OPTIMAL" : "CAUTION"}
                            </span>
                          </div>
                        )}
                        {ms && (
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span>
                              M15:{ms.m15_trend ?? "—"} · H1:{ms.h1_trend ?? "—"} · H4:{ms.h4_trend ?? "—"}
                            </span>
                            <span style={{ color: ms.structural_confluence === "CONFIRMED_ALIGNED" ? "var(--semantic-profit)" : "var(--semantic-warn)" }}>
                              {ms.structural_confluence ?? "—"}
                            </span>
                          </div>
                        )}
                        {lm && (lm.tier1_90m_npoc || lm.tier2_session_npoc || lm.tier3_weekly_virgin_poc) && (
                          <div style={{ color: "var(--ink-muted)" }}>
                            Magnets: 90m {lm.tier1_90m_npoc ? formatPrice(lm.tier1_90m_npoc + currentOffset) : "—"} · Sess{" "}
                            {lm.tier2_session_npoc ? formatPrice(lm.tier2_session_npoc + currentOffset) : "—"} · Wk{" "}
                            {lm.tier3_weekly_virgin_poc ? formatPrice(lm.tier3_weekly_virgin_poc + currentOffset) : "—"}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px]" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                      <span className="font-mono-num" style={{ color: "var(--ink-secondary)" }}>
                        MFE {formatSigned(sig.mfeR, 2)} · MAE {formatSigned(sig.maeR, 2)} · R {formatSigned(sig.rMultiple, 2)}
                      </span>
                      <a
                        href={journalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium hover:opacity-80"
                        style={{ color: "var(--accent-phi)" }}
                      >
                        {isId ? "Log ke Jurnal" : "Log to Journal"}
                        <ArrowSquareOut size={12} />
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
