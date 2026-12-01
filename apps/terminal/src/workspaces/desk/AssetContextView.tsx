import { useMemo } from "react"
import { ArrowRight, CheckCircle, Newspaper, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatSigned } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  asNumber,
  asRecord,
  asString,
  mapSymbolToSentimentKey,
  trendTone,
  unwrapPlaybookPayload,
  type JsonMap
} from "./deskHelpers"

interface AssetContextViewProps {
  readonly symbol: string
  readonly playbookData: JsonMap | null
  readonly sentimentRadars: JsonMap | null
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
}

export function AssetContextView({
  symbol,
  playbookData,
  sentimentRadars,
  asOfUtc,
  isId
}: AssetContextViewProps) {
  const { setWorkspace } = useTerminal()

  const payload = useMemo(() => unwrapPlaybookPayload(playbookData), [playbookData])
  const multiDomain = asRecord(payload?.multi_domain)
  const intermarket = asRecord(multiDomain?.domain_4_intermarket)
  const eventsDomain = asRecord(multiDomain?.domain_3_events)
  const cryptoFlows = asRecord(multiDomain?.domain_2_flows)
  const catalysts = asRecord(payload?.catalysts)

  const frictions = useMemo<string[]>(() => {
    const direct = Array.isArray(payload?.friction_warnings) ? payload.friction_warnings : []
    const nested = Array.isArray(multiDomain?.friction_warnings) ? multiDomain.friction_warnings : []
    return Array.from(new Set([...direct, ...nested].map(String)))
  }, [payload, multiDomain])

  const tailwinds = useMemo<string[]>(() => {
    const direct = Array.isArray(payload?.tailwinds) ? payload.tailwinds : []
    const nested = Array.isArray(multiDomain?.tailwinds) ? multiDomain.tailwinds : []
    return Array.from(new Set([...direct, ...nested].map(String)))
  }, [payload, multiDomain])

  const matchedRadar = useMemo(() => {
    if (!sentimentRadars) return null
    const targetKey = mapSymbolToSentimentKey(symbol)
    const radars = asRecord(sentimentRadars.radars) ?? sentimentRadars
    return asRecord(radars[targetKey]) ?? asRecord(radars[symbol.toUpperCase()]) ?? null
  }, [sentimentRadars, symbol])

  const intermarketCards = [
    {
      label: "US 10Y Yield (TNX 1H)",
      val: asNumber(intermarket?.tnx_1h_change_pct),
      suffix: "%",
      noteId: "Yield naik = tekanan bagi Emas & Nasdaq",
      noteEn: "Rising yields pressure Gold & Nasdaq"
    },
    {
      label: "US Dollar Index (DXY 1H)",
      val: asNumber(intermarket?.dxy_1h_change_pct),
      suffix: "%",
      noteId: "Dolar menguat = headwind komoditas & EUR/GBP",
      noteEn: "Stronger USD weighs on commodities & FX majors"
    },
    {
      label: "Semi Alpha (SMH − SPY 1H)",
      val: asNumber(intermarket?.semi_alpha_1h_pct),
      suffix: "%",
      noteId: "Semikonduktor outperform = risk-on kuat",
      noteEn: "Semiconductor leadership signals risk-on appetite"
    },
    {
      label: "S&P 500 Breadth (Adv %)",
      val: asNumber(intermarket?.sp500_advance_ratio_pct),
      suffix: "%",
      noteId: "> 60% = partisipasi luas; < 40% = distribusi",
      noteEn: "> 60% = broad participation; < 40% = distribution"
    }
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? `Mikrostruktur Intermarket 1H · ${symbol}` : `1H Intermarket Microstructure · ${symbol}`}
            stage="LOCAL"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Tidak ada aset yang bergerak sendirian. Cek Dolar (DXY), Yield Obligasi (TNX), dan Breadth saham dalam 1 jam terakhir agar tidak melawan arus besar lintas pasar."
                : "Cross-asset 1H momentum across DXY, US10Y (TNX), Semi Alpha, and S&P500 Breadth keeps intraday trades aligned."
            }
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {intermarketCards.map((c) => (
                <div key={c.label} className="rounded-[4px] border border-border bg-secondary p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {c.label}
                  </div>
                  <div
                    className="font-mono-num mt-1 text-lg font-semibold"
                    style={{
                      color:
                        c.val === null
                          ? "var(--ink-muted)"
                          : c.val > 0
                            ? "var(--semantic-profit)"
                            : c.val < 0
                              ? "var(--semantic-loss)"
                              : "var(--ink-primary)"
                    }}
                  >
                    {c.val !== null ? `${c.label.includes("Breadth") ? c.val.toFixed(1) : formatSigned(c.val, 2)}${c.suffix}` : "—"}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                    {isId ? c.noteId : c.noteEn}
                  </div>
                </div>
              ))}
            </div>

            {(eventsDomain || cryptoFlows) && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {eventsDomain && (
                  <div className="rounded-[4px] border border-border bg-secondary/60 p-2.5 text-xs">
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Risiko Kalender 24 Jam" : "24H Event Risk"}
                    </div>
                    <div className="mt-1 font-medium text-foreground">
                      {asString(eventsDomain.next_high_impact_event) ??
                        (isId ? "Tidak ada rilis high-impact 24j ke depan" : "No high-impact print in next 24h")}
                    </div>
                    {asString(eventsDomain.news_velocity_state) && (
                      <div className="mt-1">
                        <Badge variant={trendTone(asString(eventsDomain.news_velocity_state))}>
                          News Velocity: {asString(eventsDomain.news_velocity_state)}
                        </Badge>
                      </div>
                    )}
                  </div>
                )}

                {cryptoFlows && Object.keys(cryptoFlows).length > 0 && (
                  <div className="rounded-[4px] border border-border bg-secondary/60 p-2.5 text-xs">
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      Realtime Crypto Deriv Flow
                    </div>
                    <pre className="font-mono-num mt-1 max-h-24 overflow-auto text-[10px] text-[var(--ink-secondary)]">
                      {JSON.stringify(cryptoFlows, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? `Katalis Berita & Radar Sentimen · ${symbol}` : `Fast News Catalyst & Sentiment Radar · ${symbol}`}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Merangkum sentimen berita 4 jam terakhir (fast catalyst) dan radar sentimen multi-hari agar kamu tahu narasi apa yang sedang menggerakkan pasar."
                : "Combines 4-hour fast news catalysts with multi-day NLP sentiment stance and transmission rationale."
            }
          >
            <div className="space-y-3 text-xs">
              <div className="rounded-[4px] border border-border bg-secondary p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <Newspaper size={14} className="text-[var(--accent-phi)]" />
                    {isId ? "Katalis Cepat (4 Jam)" : "Intraday Fast Catalyst (4H)"}
                  </span>
                  <Badge variant={trendTone(asString(catalysts?.intraday_fast_stance))}>
                    {asString(catalysts?.intraday_fast_stance) ?? "NEUTRAL"}
                  </Badge>
                </div>
                <div className="font-mono-num mt-1.5 text-[11px] text-[var(--ink-secondary)]">
                  Score: {formatSigned(asNumber(catalysts?.intraday_fast_score), 2)} ·{" "}
                  {asNumber(catalysts?.intraday_articles_4h) ?? 0} {isId ? "artikel" : "articles"}
                </div>
              </div>

              {matchedRadar ? (
                <div className="space-y-2 rounded-[4px] border border-border bg-secondary p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      Multi-Day Sentiment Radar ({mapSymbolToSentimentKey(symbol)})
                    </span>
                    <Badge variant={trendTone(asString(matchedRadar.stance ?? matchedRadar.net_stance))}>
                      {asString(matchedRadar.stance ?? matchedRadar.net_stance) ?? "NEUTRAL"}
                    </Badge>
                  </div>
                  <div className="font-mono-num text-[11px] text-foreground">
                    Net Score: {formatSigned(asNumber(matchedRadar.score ?? matchedRadar.net_score), 2)} ·{" "}
                    {asNumber(matchedRadar.article_count ?? matchedRadar.articles) ?? 0} articles
                  </div>
                  {asString(matchedRadar.dominant_channel) && (
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      Channel: <strong>{asString(matchedRadar.dominant_channel)}</strong>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-[4px] border border-border bg-secondary/50 p-3 text-[11px] text-[var(--ink-muted)]">
                  {isId
                    ? "Belum ada radar sentimen multi-hari khusus simbol ini. Cek tab INTEL untuk berita makro global."
                    : "No dedicated multi-day sentiment radar matched for this symbol yet."}
                </div>
              )}

              <div className="flex items-center justify-between rounded-[4px] border border-border bg-secondary/50 px-3 py-2">
                <span className="text-[11px] text-[var(--ink-secondary)]">
                  {isId
                    ? "Konteks EOD (COT, CME Options, ETF) dipisah dari Playbook:"
                    : "EOD Context (COT, CME Options, ETF) stays separate:"}
                </span>
                <Button variant="phi" size="xs" onClick={() => setWorkspace("FLOW")}>
                  {isId ? "Buka FLOW" : "Open FLOW"}
                  <ArrowRight size={12} />
                </Button>
              </div>
            </div>
          </FunnelPanel>
        </div>
      </div>

      <FunnelPanel
        title={isId ? "Tailwind Pendukung & Rem Risiko (Friction Warnings)" : "Execution Tailwinds & Risk Friction Gates"}
        stage="MAIN"
        beginnerSummary={
          isId
            ? "Hijau adalah faktor pendukung setup; merah adalah peringatan rem risiko (misalnya volume divergence atau news risk) yang mewajibkan ukuran posisi lebih kecil."
            : "Green lists confirming tailwinds; red highlights active friction gates requiring reduced size or patience."
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-profit)] uppercase">
              Tailwinds ({tailwinds.length})
            </div>
            {tailwinds.length > 0 ? (
              tailwinds.map((t, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded-[4px] border border-[var(--semantic-profit)]/25 bg-[var(--semantic-profit-soft)] px-2.5 py-2 text-xs text-[var(--semantic-profit)]"
                >
                  <CheckCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{t}</span>
                </div>
              ))
            ) : (
              <div className="rounded-[4px] border border-border bg-secondary p-2.5 text-xs text-[var(--ink-muted)]">
                {isId ? "Belum ada tailwind khusus yang aktif saat ini." : "No active tailwind flags right now."}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-loss)] uppercase">
              Friction Warnings ({frictions.length})
            </div>
            {frictions.length > 0 ? (
              frictions.map((w, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded-[4px] border border-[var(--semantic-loss)]/25 bg-[var(--semantic-loss-soft)] px-2.5 py-2 text-xs text-[var(--semantic-loss)]"
                >
                  <ShieldWarning size={14} className="mt-0.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))
            ) : (
              <div className="rounded-[4px] border border-border bg-secondary p-2.5 text-xs text-[var(--ink-muted)]">
                {isId ? "Tidak ada rem risiko aktif saat ini." : "No active risk friction warnings."}
              </div>
            )}
          </div>
        </div>
      </FunnelPanel>
    </div>
  )
}
