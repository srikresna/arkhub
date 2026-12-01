import { useMemo, useState } from "react"
import { ArrowSquareOut, CheckCircle, Clock, ShieldWarning, WarningCircle } from "@phosphor-icons/react"
import type { WatchSignalRow } from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { BorderBeam } from "@/components/magicui/border-beam"
import { asRecord, unwrapLevelsRoot, unwrapPlaybookPayload, type JsonMap } from "./deskHelpers"

interface PlaybookPanelProps {
  readonly symbol: string
  readonly isRealtimePlaybook: boolean
  readonly asOfUtc: string | null | undefined
  readonly playbookData: JsonMap | null
  readonly levelsData: JsonMap | null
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
    readonly liquidity_magnets?: {
      readonly tier1_90m_npoc?: number | null
      readonly tier2_session_npoc?: number | null
      readonly tier3_weekly_virgin_poc?: number | null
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
    const cachedPayload = unwrapPlaybookPayload(playbookData)
    const { auction } = unwrapLevelsRoot(levelsData)
    const aCtx = Object.keys(auction).length > 0 ? auction : asRecord(cachedPayload?.auction_context)
    const pa = asRecord(cachedPayload?.price_action) as {
      readonly vwap?: number
      readonly atr_14?: number
      readonly vwap_state?: string
      readonly volatility_ratio?: number
    } | null
    const cat = asRecord(cachedPayload?.catalysts) as {
      readonly intraday_fast_stance?: string
      readonly intraday_fast_score?: number
      readonly intraday_articles_4h?: number
    } | null
    const md = asRecord(cachedPayload?.multi_domain) as {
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
          ? "Playbook merangkum 7 aspek realtime: Level AMT, Aksi Harga/Open Type, Skenario If-Then (R:R ≥ 1.5), Timing Gate Quarterly Theory, Struktur M15/H1/H4, Liquidity Magnets, dan Rem Risiko."
          : "Synthesizes 7 realtime aspects: AMT levels, Price Action/Open Type, If-Then scenarios (R:R ≥ 1.5), Quarterly Timing Gate, M15/H1/H4 structure, Liquidity Magnets, and Risk Gates."
      }
      headerRight={
        isRealtimePlaybook ? (
          <Tabs
            value={horizonFilter}
            onValueChange={(v) => setHorizonFilter(v as "ALL" | "INTRADAY" | "SWING")}
          >
            <TabsList className="h-6">
              <TabsTrigger value="ALL" className="h-5 px-2 text-[10px]">
                ALL
              </TabsTrigger>
              <TabsTrigger value="INTRADAY" className="h-5 px-2 text-[10px]">
                INTRA
              </TabsTrigger>
              <TabsTrigger value="SWING" className="h-5 px-2 text-[10px]">
                SWING
              </TabsTrigger>
            </TabsList>
          </Tabs>
        ) : undefined
      }
      rawContent={
        playbookData ? (
          <pre className="font-mono-num max-h-96 overflow-auto rounded-[4px] bg-secondary p-3 text-[11px] text-[var(--ink-secondary)]">
            {JSON.stringify(playbookData, null, 2)}
          </pre>
        ) : undefined
      }
    >
      {!isRealtimePlaybook ? (
        <div className="flex items-start gap-2.5 rounded-[4px] border border-border bg-secondary p-3 text-xs leading-relaxed">
          <WarningCircle size={18} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
          <div>
            <div className="font-semibold text-foreground">
              {isId ? "Playbook dinonaktifkan untuk feed delayed 10 menit" : "Playbook disabled on 10m delayed CME feed"}
            </div>
            <p className="mt-1 text-[var(--ink-secondary)]">
              {isId
                ? `${symbol} tetap tersedia untuk chart konteks, AMT Profile, Struktur MTF, COT, dan Futures Flow. Pilih salah satu dari 10 aset realtime untuk skenario eksekusi.`
                : `${symbol} remains available for context levels, AMT Profile, Structure, COT, and Futures Flow. Pick one of the 10 realtime symbols for live Playbook setups.`}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {(auctionCtx || priceAction || catalysts) && (
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {typeof auctionCtx?.open_type === "string" && (
                <div className="rounded-[4px] border border-border bg-secondary p-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">Open Type / Auction</div>
                  <div className="font-mono-num truncate font-semibold">{String(auctionCtx.open_type)}</div>
                  {typeof auctionCtx.value_migration === "string" && (
                    <div className="font-mono-num truncate text-[10px] text-[var(--ink-secondary)]">
                      {String(auctionCtx.value_migration)}
                    </div>
                  )}
                </div>
              )}
              {(priceAction || typeof auctionCtx?.participant_activity === "string") && (
                <div className="rounded-[4px] border border-border bg-secondary p-2">
                  <div className="text-[10px] text-[var(--ink-muted)]">VWAP / ATR / Activity</div>
                  <div className="font-mono-num truncate font-semibold">
                    {priceAction?.vwap_state ?? String(auctionCtx?.participant_activity ?? "—")}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                    ATR14 {priceAction?.atr_14 !== undefined ? formatPrice(priceAction.atr_14) : "—"} · Vol×
                    {priceAction?.volatility_ratio ?? "—"}
                  </div>
                </div>
              )}
              {catalysts?.intraday_fast_stance && (
                <div className="col-span-2 flex items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-1.5">
                  <span className="text-[var(--ink-muted)]">
                    {isId ? "Katalis Berita Cepat (4j)" : "Fast News Catalyst (4h)"}
                  </span>
                  <Badge
                    variant={
                      catalysts.intraday_fast_stance === "BULLISH"
                        ? "profit"
                        : catalysts.intraday_fast_stance === "BEARISH"
                          ? "loss"
                          : "secondary"
                    }
                  >
                    {catalysts.intraday_fast_stance} ({formatSigned(catalysts.intraday_fast_score, 2)} ·{" "}
                    {catalysts.intraday_articles_4h ?? 0})
                  </Badge>
                </div>
              )}
            </div>
          )}

          {(frictions.length > 0 || tailwinds.length > 0) && (
            <div className="space-y-1 text-[11px]">
              {frictions.slice(0, 2).map((w, i) => (
                <div
                  key={`f-${i}`}
                  className="flex items-start gap-1.5 rounded-[4px] border border-[var(--semantic-loss)]/25 bg-[var(--semantic-loss-soft)] px-2 py-1.5 text-[var(--semantic-loss)]"
                >
                  <ShieldWarning size={13} className="mt-0.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
              {tailwinds.slice(0, 2).map((t, i) => (
                <div
                  key={`t-${i}`}
                  className="flex items-start gap-1.5 rounded-[4px] border border-[var(--semantic-profit)]/25 bg-[var(--semantic-profit-soft)] px-2 py-1.5 text-[var(--semantic-profit)]"
                >
                  <CheckCircle size={13} className="mt-0.5 shrink-0" />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          )}

          {filteredSignals.length === 0 ? (
            <div className="rounded-[4px] border border-border bg-secondary p-3 text-xs text-[var(--ink-muted)]">
              {isId ? "Belum ada skenario Playbook pada filter ini." : "No Playbook scenarios match this filter."}
            </div>
          ) : (
            <ScrollArea className="h-[540px] pr-2">
              <div className="space-y-2.5">
                {filteredSignals.slice(0, 8).map((sig, idx) => {
                  const isLong = sig.direction === "LONG"
                  const isLiveSignal = sig.status === "ACTIVE" || sig.status === "PENDING_TRIGGER"
                  const detail = (sig.payloadJson ?? {}) as ScenarioDetail
                  const tg = detail.timing_gate
                  const dsv = detail.decision_system_validation
                  const ms = dsv?.market_structure
                  const lm = dsv?.liquidity_magnets
                  const journalUrl = `https://ark.srikresna.tech/journal/new?symbol=${encodeURIComponent(sig.symbol)}&direction=${encodeURIComponent(sig.direction.toLowerCase())}`
                  return (
                    <article
                      key={sig.signalId}
                      className="relative space-y-2 overflow-hidden rounded-[6px] border border-border bg-secondary p-3 text-xs"
                    >
                      {idx === 0 && isLiveSignal && <BorderBeam size={56} duration={7} borderWidth={1} />}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={isLong ? "profit" : "loss"}>
                              {isLong ? "↗ LONG" : "↘ SHORT"}
                            </Badge>
                            <Badge variant="outline">{sig.horizon}</Badge>
                            {typeof detail.risk_reward_ratio === "number" && (
                              <Badge variant="phi">R:R {detail.risk_reward_ratio.toFixed(2)}</Badge>
                            )}
                          </div>
                          <div className="mt-1 font-semibold text-foreground">{sig.scenarioName}</div>
                        </div>
                        <Badge variant={isLiveSignal ? "profit" : "secondary"}>{sig.status}</Badge>
                      </div>

                      <div className="font-mono-num grid grid-cols-3 gap-2 rounded-[4px] bg-card p-2 text-[11px]">
                        <div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Entry</div>
                          <div className="font-semibold">
                            {formatPrice(sig.entryPrice !== null ? sig.entryPrice + currentOffset : null)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[var(--semantic-loss)]">SL</div>
                          <div>
                            {formatPrice(sig.stopLoss !== null ? sig.stopLoss + currentOffset : null)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[var(--semantic-profit)]">TP1</div>
                          <div>
                            {formatPrice(sig.tp1 !== null ? sig.tp1 + currentOffset : null)}
                          </div>
                        </div>
                      </div>

                      {detail.trigger_condition && (
                        <div className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                          <strong className="text-foreground">
                            {isId ? "Trigger: " : "Trigger: "}
                          </strong>
                          {detail.trigger_condition}
                        </div>
                      )}

                      {detail.invalidation_rationale && (
                        <div className="text-[11px] leading-snug text-[var(--ink-muted)]">
                          <strong className="text-[var(--semantic-loss)]">
                            {isId ? "Alasan SL: " : "Invalidation: "}
                          </strong>
                          {detail.invalidation_rationale}
                        </div>
                      )}

                      {(tg || ms) && (
                        <>
                          <Separator />
                          <div className="font-mono-num space-y-1 text-[10px] text-[var(--ink-secondary)]">
                            {tg?.current_cycle && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Clock size={11} className="text-[var(--accent-phi)]" />
                                  {tg.current_cycle}
                                </span>
                                <Badge variant={tg.is_optimal_window ? "profit" : "warn"}>
                                  {tg.is_optimal_window ? "OPTIMAL" : "CAUTION"}
                                </Badge>
                              </div>
                            )}
                            {ms && (
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span>
                                  M15:{ms.m15_trend ?? "—"} · H1:{ms.h1_trend ?? "—"} · H4:{ms.h4_trend ?? "—"}
                                </span>
                                <span
                                  style={{
                                    color:
                                      ms.structural_confluence === "CONFIRMED_ALIGNED"
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-warn)"
                                  }}
                                >
                                  {ms.structural_confluence ?? "—"}
                                </span>
                              </div>
                            )}
                            {lm && (lm.tier1_90m_npoc || lm.tier2_session_npoc || lm.tier3_weekly_virgin_poc) && (
                              <div className="text-[var(--ink-muted)]">
                                Magnets: 90m {lm.tier1_90m_npoc ? formatPrice(lm.tier1_90m_npoc + currentOffset) : "—"} · Sess{" "}
                                {lm.tier2_session_npoc ? formatPrice(lm.tier2_session_npoc + currentOffset) : "—"} · Wk{" "}
                                {lm.tier3_weekly_virgin_poc ? formatPrice(lm.tier3_weekly_virgin_poc + currentOffset) : "—"}
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      <Separator />
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono-num text-[var(--ink-secondary)]">
                          MFE {formatSigned(sig.mfeR, 2)} · MAE {formatSigned(sig.maeR, 2)} · R{" "}
                          {formatSigned(sig.rMultiple, 2)}
                        </span>
                        <Button variant="ghost" size="xs" asChild className="text-[var(--accent-phi)]">
                          <a href={journalUrl} target="_blank" rel="noreferrer">
                            {isId ? "Log Jurnal" : "Journal"}
                            <ArrowSquareOut size={12} />
                          </a>
                        </Button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </ScrollArea>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
