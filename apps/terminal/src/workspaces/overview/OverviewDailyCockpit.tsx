import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  computePodShopDailyCircuitBreaker,
  type PodShopOpenRiskLeg
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type AssetImpactItem, type CrmTradeJournalItem } from "@/lib/api"
import { useLiveTapeState } from "@/lib/liveTapeStore"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

interface OverviewDailyCockpitProps {
  readonly isId: boolean
  readonly impactAssets: readonly AssetImpactItem[]
  readonly openTrades: readonly CrmTradeJournalItem[]
  readonly activeRegimeScore: number | null
  readonly activeQuadrant: string | null
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

function fmtTzClock(now: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(now)
  } catch {
    return "--:--"
  }
}

function fmtSignedPct(v: number | null | undefined, digits = 2): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "-"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}%`
}

export function OverviewDailyCockpit({
  isId,
  impactAssets,
  openTrades,
  activeRegimeScore,
  activeQuadrant,
  onOpenAssetDeepDive
}: OverviewDailyCockpitProps) {
  const { setPage } = useTerminal()
  const tape = useLiveTapeState()
  const [clockNow, setClockNow] = useState(() => new Date())

  useEffect(() => {
    const t = setInterval(() => setClockNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])

  const tapeSeedQuery = useQuery({
    queryKey: ["watch", "intraday", "tape"],
    queryFn: watchApi.intradayTape,
    staleTime: 30_000,
    retry: false
  })

  const healthQuery = useQuery({
    queryKey: ["watch", "intraday", "health"],
    queryFn: watchApi.intradayHealth,
    staleTime: 30_000,
    retry: false
  })

  const daily = tape.dailyState ?? tapeSeedQuery.data?.dailyState ?? null
  const feeds = healthQuery.data?.feeds ?? []
  const liveFeedCount = feeds.filter((f) => f.status === "LIVE").length
  const blockedFeedCount = feeds.filter((f) => f.status === "NETWORK_BLOCKED").length

  const circuitBreaker = useMemo(() => {
    const openLegs: PodShopOpenRiskLeg[] = openTrades.map((tr) => ({
      symbol: String(tr.symbol || "ES1"),
      direction: String(tr.direction || "LONG").toUpperCase() === "SHORT" ? "SHORT" : "LONG",
      liveStopRiskR:
        typeof tr.riskPercent === "number" && Number.isFinite(tr.riskPercent) && tr.riskPercent > 0
          ? Math.max(0.25, Math.min(2.0, tr.riskPercent))
          : 1.0
    }))
    return computePodShopDailyCircuitBreaker({
      realizedRToday: 0,
      unrealizedMtmR: 0,
      consecutiveLosses: 0,
      openLegs,
      negGammaRegime:
        daily?.cboe0dte?.gex0dteOiProxyUsdM !== undefined &&
        daily?.cboe0dte?.gex0dteOiProxyUsdM !== null &&
        daily.cboe0dte.gex0dteOiProxyUsdM < 0
    })
  }, [openTrades, daily])

  const topActionable = useMemo(() => {
    return [...impactAssets]
      .filter((a) => typeof a.score === "number" && Math.abs(a.score) >= 20)
      .sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
      .slice(0, 4)
  }, [impactAssets])

  const sessionBadge = daily?.sessionState ?? "ASIA_LONDON_24H"
  const playability = daily?.playabilityRegime ?? "MIXED_CAUTION"
  const quad = daily?.indexQuad ?? null
  const synthDxy = daily?.syntheticDxy ?? null
  const cboe0dte = daily?.cboe0dte ?? null
  const letf = daily?.letfEodFlow ?? null
  const shock = daily?.priceFirstShock ?? null
  const forcedFlows = daily?.forcedFlows ?? []

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 font-mono-num">
          <span className="font-semibold text-[var(--ink-primary)]">
            WIB {fmtTzClock(clockNow, "Asia/Jakarta")}
          </span>
          <span className="text-[var(--ink-secondary)]">
            TYO {fmtTzClock(clockNow, "Asia/Tokyo")}
          </span>
          <span className="text-[var(--ink-secondary)]">
            LDN {fmtTzClock(clockNow, "Europe/London")}
          </span>
          <span className="text-[var(--ink-secondary)]">
            NY {fmtTzClock(clockNow, "America/New_York")}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="font-mono-num text-[10px]">
            {sessionBadge}
          </Badge>
          {tape.sseDisconnected ? (
            <Badge variant="loss" className="text-[10px]">
              SSE_DISCONNECTED
            </Badge>
          ) : tape.feedStale ? (
            <Badge variant="warn" className="text-[10px]">
              FEED_STALE
            </Badge>
          ) : (
            <Badge variant="profit" className="text-[10px]">
              {isId ? `LIVE (${liveFeedCount}/${feeds.length || 3} feed)` : `LIVE (${liveFeedCount}/${feeds.length || 3} feeds)`}
            </Badge>
          )}
          {blockedFeedCount > 0 && (
            <Badge variant="outline" className="text-[10px] text-[var(--semantic-warn)]">
              NETWORK_BLOCKED: {blockedFeedCount}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              {isId ? "1. Playability Gate & Frontier Vol" : "1. Playability Gate & Frontier Vol"}
            </h2>
            <Badge variant={playability === "NO_TRADE_EVENT" ? "loss" : playability === "TREND_PLAYABLE" ? "profit" : "warn"} className="text-[10px]">
              {playability}
            </Badge>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Macro vs Dispersion</div>
              <div className="font-mono-num mt-0.5 text-xs font-semibold">
                {daily?.dispersionRegime ?? "AWAITING"}
              </div>
            </div>
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Hidden Tail-Bid</div>
              <div className="font-mono-num mt-0.5 text-xs font-semibold">
                {daily?.hiddenTailBid ? "ELEVATED (VVIX/SKEW)" : "NORMAL"}
              </div>
            </div>
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">0DTE Magnet (CBOE 15m)</div>
              <div className="font-mono-num mt-0.5 text-xs font-semibold">
                {cboe0dte?.status === "OK" && cboe0dte.topGammaMagnets?.[0]
                  ? `${cboe0dte.topGammaMagnets[0].strike.toFixed(0)} ($${cboe0dte.unsignedGammaMagnetUsdM ?? 0}M)`
                  : cboe0dte?.status ?? "GAMMA_UNAVAILABLE"}
              </div>
            </div>
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">3x LETF EOD Flow</div>
              <div className="font-mono-num mt-0.5 text-xs font-semibold">
                {letf?.totalFlowUsdB !== null && letf?.totalFlowUsdB !== undefined
                  ? `${letf.totalFlowUsdB > 0 ? "+" : ""}$${letf.totalFlowUsdB.toFixed(1)}B (${letf.direction})`
                  : "NEUTRAL"}
              </div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span>
              {isId
                ? `Rezim 20D: ${activeQuadrant ?? "-"} (${activeRegimeScore !== null ? activeRegimeScore.toFixed(2) : "-"}) · DISPLAY_ONLY`
                : `20D Regime: ${activeQuadrant ?? "-"} (${activeRegimeScore !== null ? activeRegimeScore.toFixed(2) : "-"}) · DISPLAY_ONLY`}
            </span>
            {shock?.active && (
              <Badge variant="loss" className="text-[10px]">
                {shock.direction} ({shock.maxZ}σ · {shock.badge})
              </Badge>
            )}
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              {isId ? "2. Mesin 3-Sesi & 4-Index Quad" : "2. 3-Session Engine & 4-Index Quad"}
            </h2>
            <Badge variant="outline" className="font-mono-num text-[10px]">
              {daily?.activeShock ?? "NOISE_UNCLASSIFIED"}
            </Badge>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(["ES", "NQ", "RTY", "RSP"] as const).map((k) => {
              const item = quad?.assets?.[k]
              return (
                <div key={k} className="rounded border border-border/70 p-2">
                  <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                    <span className="font-semibold text-[var(--ink-primary)]">{k}</span>
                    <span>{item?.stretchSigma !== null && item?.stretchSigma !== undefined ? `${item.stretchSigma}σ` : "-"}</span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-xs font-semibold">
                    {item ? fmtSignedPct(item.changePct) : "-"}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num">
            <Badge variant="secondary">Quad: {quad?.regime ?? "BALANCED"}</Badge>
            <Badge variant="outline">NQ/RTY: {fmtSignedPct(quad?.nqToRtyPct)}</Badge>
            <Badge variant="outline">RSP/SPY: {fmtSignedPct(quad?.rspToSpyPct)}</Badge>
            <Badge variant="outline">
              RVX/VIX: {typeof quad?.rvxToVix === "number" ? quad.rvxToVix.toFixed(2) : "-"}
            </Badge>
            <Badge variant="outline">
              Synth DXY: {synthDxy?.price ? `${synthDxy.price.toFixed(2)} (${synthDxy.status})` : synthDxy?.status ?? "IDLE"}
            </Badge>
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              {isId ? "3. Pohon Skenario & Forced-Flow" : "3. Scenario Tree & Forced-Flow"}
            </h2>
            <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => setPage("quant_events_audit")}>
              {isId ? "Buka Playbook 1-Klik" : "Open 1-Click Playbook"}
            </Button>
          </div>
          <div className="mt-2 space-y-1.5">
            {forcedFlows.slice(0, 3).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded border border-border/60 px-2 py-1 text-[11px]"
              >
                <span className="truncate font-medium text-[var(--ink-primary)]">{ev.label}</span>
                <span className="font-mono-num shrink-0 text-[var(--ink-secondary)]">
                  {ev.windowWib} ({ev.minutesAway >= 0 ? `T-${ev.minutesAway}m` : "LIVE"})
                </span>
              </div>
            ))}
            {forcedFlows.length === 0 && (
              <div className="text-[11px] text-[var(--ink-muted)]">
                {isId ? "Jadwal fixing terdekat muncul saat daemon intraday aktif." : "Upcoming fixing schedule appears once intraday daemon is streaming."}
              </div>
            )}
          </div>
          {topActionable.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {topActionable.map((a) => (
                <Button
                  key={a.symbol}
                  size="sm"
                  variant="secondary"
                  className="h-6 px-2 font-mono-num text-[10px]"
                  onClick={() => onOpenAssetDeepDive(a.symbol)}
                >
                  {a.symbol} ({a.score > 0 ? "+" : ""}{a.score.toFixed(0)})
                </Button>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              {isId ? "4. Pod-Shop Correlated Heat & Circuit-Breaker" : "4. Pod-Shop Correlated Heat & Circuit-Breaker"}
            </h2>
            <Badge
              variant={
                circuitBreaker.gate === "LOCKOUT"
                  ? "loss"
                  : circuitBreaker.gate === "HALF_SIZE"
                    ? "warn"
                    : "profit"
              }
              className="font-mono-num text-[10px]"
            >
              {circuitBreaker.gate} ({circuitBreaker.riskScalar.toFixed(2)}x)
            </Badge>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">DD Efektif</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {circuitBreaker.ddEffR.toFixed(2)}R
              </div>
            </div>
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Correlated Heat</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {circuitBreaker.correlatedOpenHeatR.toFixed(2)}R
              </div>
            </div>
            <div className="rounded border border-border/70 p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Total Stress</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {circuitBreaker.totalStressR.toFixed(2)}R
              </div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span>
              {isId
                ? `Posisi terbuka CRM: ${openTrades.length} · Batas: 0,50x di 2,5R / -1,5R · Lockout di 3,5R / -2,0R`
                : `Open CRM trades: ${openTrades.length} · Caps: 0.50x at 2.5R / -1.5R · Lockout at 3.5R / -2.0R`}
            </span>
          </div>
        </Card>
      </div>
    </div>
  )
}
