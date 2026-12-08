import { ArrowRight, Database, ShieldWarning, Star } from "@phosphor-icons/react"
import type {
  AssetImpactItem,
  CrmTradeJournalItem,
  CrmTradingPlanItem
} from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { ASSET_GROUPS_ORDER, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import {
  CrmReverseSyncPill,
  evaluateCrmSyncForAsset
} from "@/components/CrmBridgeActions"
import {
  PreEventExposureBadge,
  type NextHighImpactInfo
} from "@/components/SwingChecklistAndCountdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { isAssetVetoActive } from "@/workspaces/impact/impactHelpers"

export interface OverviewRecomputedAsset {
  readonly canonical: AssetImpactItem
  readonly live: {
    readonly symbol: string
    readonly score: number
    readonly verdict: AssetImpactItem["verdict"]
    readonly baselineScore: number
    readonly riskGateOverridden: boolean
  }
}

export function isAssetDisplayOnlyPendingRq09(asset: AssetImpactItem): boolean {
  const topStatus = (asset as { readonly calibration_status?: string | null }).calibration_status
  if (String(topStatus ?? "").trim().toUpperCase() === "DISPLAY_ONLY_PENDING_RQ09") return true
  return asset.drivers.some(
    (d) => String(d.calibration_status ?? "").trim().toUpperCase() === "DISPLAY_ONLY_PENDING_RQ09"
  )
}

function signedChangeColor(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val) || val === 0) return "var(--ink-secondary)"
  return val > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function verdictVariant(verdict: AssetImpactItem["verdict"]): "profit" | "loss" | "warn" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  return "warn"
}

interface OverviewPinnedWatchlistProps {
  readonly isId: boolean
  readonly pinnedWatchlistItems: readonly OverviewRecomputedAsset[]
  readonly vetoedSymbols?: ReadonlySet<string>
  readonly activePlans: readonly CrmTradingPlanItem[]
  readonly openTrades: readonly CrmTradeJournalItem[]
  readonly nextHighImpact: NextHighImpactInfo | null
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function OverviewPinnedWatchlist({
  isId,
  pinnedWatchlistItems,
  vetoedSymbols,
  activePlans,
  openTrades,
  nextHighImpact,
  onOpenAssetDeepDive
}: OverviewPinnedWatchlistProps) {
  if (pinnedWatchlistItems.length === 0) return null

  return (
    <Card className="space-y-2.5 border-[var(--accent-phi)]/35 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Star size={14} weight="fill" className="text-[var(--accent-phi)]" />
          <h2 className="text-xs font-semibold text-foreground uppercase">
            {isId ? "Fokus Saya · Watchlist Pribadi" : "My Focus · Pinned Watchlist"}
          </h2>
          <Badge variant="phi">{pinnedWatchlistItems.length}</Badge>
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId
            ? "Close · 1D / 5D / 20D · Skor 20D · 1–5D Fast · Risk Gate"
            : "Close · 1D / 5D / 20D · 20D Score · 1–5D Fast · Risk Gate"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {pinnedWatchlistItems.map(({ canonical, live }) => {
          const eod = canonical.price_eod
          const fast = canonical.fast_daily_bias
          const hasCryptoVeto = Boolean(canonical.crypto_risk_context?.veto_active)
          const hasFxCarryVeto = Boolean(canonical.fx_risk_context?.carry_veto_active)
          const isVetoedBySheet = Boolean(vetoedSymbols?.has(canonical.symbol.toUpperCase()))
          const isDisplayOnly = isAssetDisplayOnlyPendingRq09(canonical)
          const hasMetalsOverlay = Boolean(
            canonical.metals_regime_context?.defensive_long_overlay_active
          )
          const crmStatus = evaluateCrmSyncForAsset(
            canonical.symbol,
            live.verdict,
            isAssetVetoActive(canonical, vetoedSymbols),
            activePlans,
            openTrades
          )
          return (
            <button
              key={canonical.symbol}
              type="button"
              onClick={() => onOpenAssetDeepDive(canonical.symbol)}
              className="flex cursor-pointer flex-col gap-1.5 rounded-[5px] border border-border bg-secondary/35 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)] hover:bg-secondary/60"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-sm font-semibold text-foreground">
                    {canonical.symbol}
                  </span>
                  <Badge variant={verdictVariant(live.verdict)} className="text-[9px]">
                    20D {formatSigned(live.score, 0)}
                  </Badge>
                  {fast && (
                    <Badge
                      variant={
                        fast.verdict === "BULLISH_1_5D"
                          ? "profit"
                          : fast.verdict === "BEARISH_1_5D"
                            ? "loss"
                            : "secondary"
                      }
                      className="text-[9px]"
                    >
                      1–5D {formatSigned(fast.score, 0)}
                    </Badge>
                  )}
                </div>
                <span className="font-mono-num text-xs font-semibold text-foreground">
                  {eod ? formatPrice(eod.close) : "—"}
                </span>
              </div>

              <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-secondary)]">
                <span>
                  1D{" "}
                  <strong style={{ color: signedChangeColor(eod?.chg_1d_pct) }}>
                    {eod?.chg_1d_pct !== null && eod?.chg_1d_pct !== undefined
                      ? `${formatSigned(eod.chg_1d_pct, 2)}%`
                      : "—"}
                  </strong>
                </span>
                <span>
                  5D{" "}
                  <strong style={{ color: signedChangeColor(eod?.chg_5d_pct) }}>
                    {eod?.chg_5d_pct !== null && eod?.chg_5d_pct !== undefined
                      ? `${formatSigned(eod.chg_5d_pct, 2)}%`
                      : "—"}
                  </strong>
                </span>
                <span>
                  20D{" "}
                  <strong style={{ color: signedChangeColor(eod?.chg_20d_pct) }}>
                    {eod?.chg_20d_pct !== null && eod?.chg_20d_pct !== undefined
                      ? `${formatSigned(eod.chg_20d_pct, 2)}%`
                      : "—"}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {isDisplayOnly && (
                  <Badge variant="warn" className="text-[9px]">
                    DISPLAY ONLY
                  </Badge>
                )}
                {hasCryptoVeto && (
                  <Badge variant="loss" className="text-[9px]">
                    {isId ? "Proteksi Risiko Kripto" : "Crypto Risk Guardrail"}
                  </Badge>
                )}
                {hasFxCarryVeto && (
                  <Badge variant="loss" className="text-[9px]">
                    {isId ? "Veto Carry FX" : "FX Carry Veto"}
                  </Badge>
                )}
                {!hasCryptoVeto && !hasFxCarryVeto && isVetoedBySheet && (
                  <Badge variant="loss" className="text-[9px]">
                    {isId ? "VETO / FLAT (0.00×)" : "VETO / FLAT (0.00×)"}
                  </Badge>
                )}
                {hasMetalsOverlay && (
                  <Badge variant="phi" className="text-[9px]">
                    {isId ? "Overlay Defensif Logam" : "Metals Defensive Overlay"}
                  </Badge>
                )}
                {!hasCryptoVeto && !hasFxCarryVeto && !isVetoedBySheet && !hasMetalsOverlay && (
                  <Badge variant="outline" className="text-[9px]">
                    {isId ? "GERBANG BERSIH" : "GATE CLEAR"}
                  </Badge>
                )}
                <PreEventExposureBadge symbol={canonical.symbol} nextEvent={nextHighImpact} />
                <CrmReverseSyncPill status={crmStatus} compact />
              </div>
            </button>
          )
        })}
      </div>
    </Card>
  )
}

export interface VerdictCounts {
  readonly total: number
  readonly tailwind: number
  readonly mixed: number
  readonly headwind: number
}

interface OverviewAssetMapProps {
  readonly isId: boolean
  readonly modified: boolean
  readonly watchlistOnly: boolean
  readonly onToggleWatchlistOnly: () => void
  readonly watchlistCount: number
  readonly watchlistSet: ReadonlySet<string>
  readonly catalogCountLabel: string
  readonly counts: { readonly tailwind: number; readonly mixed: number; readonly headwind: number }
  readonly pitCounts?: VerdictCounts
  readonly displayOnlyCounts?: VerdictCounts
  readonly visibleAssets: readonly OverviewRecomputedAsset[]
  readonly vetoedSymbols?: ReadonlySet<string>
  readonly activePlans: readonly CrmTradingPlanItem[]
  readonly openTrades: readonly CrmTradeJournalItem[]
  readonly nextHighImpact: NextHighImpactInfo | null
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onToggleWatchlistSymbol: (symbol: string) => void
  readonly onNavigatePage: (page: PageId) => void
}

export function OverviewAssetMap({
  isId,
  modified,
  watchlistOnly,
  onToggleWatchlistOnly,
  watchlistCount,
  watchlistSet,
  catalogCountLabel,
  counts,
  pitCounts,
  displayOnlyCounts,
  visibleAssets,
  vetoedSymbols,
  activePlans,
  openTrades,
  nextHighImpact,
  onOpenAssetDeepDive,
  onToggleWatchlistSymbol,
  onNavigatePage
}: OverviewAssetMapProps) {
  const headlineCounts = pitCounts ?? {
    total: visibleAssets.length,
    tailwind: counts.tailwind,
    mixed: counts.mixed,
    headwind: counts.headwind
  }
  const hasDisplaySplit = Boolean(displayOnlyCounts && displayOnlyCounts.total > 0)

  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {isId
                ? `Peta ${visibleAssets.length || 39} Aset Utama`
                : `${visibleAssets.length || 39}-Asset Market Map`}
            </h2>
            {hasDisplaySplit && (
              <Badge variant="phi" className="text-[10px]">
                {isId ? `${headlineCounts.total} PIT Terkalibrasi:` : `${headlineCounts.total} PIT-Calibrated:`}
              </Badge>
            )}
            <Badge variant="profit">▲ {headlineCounts.tailwind} Tailwind</Badge>
            <Badge variant="warn">● {headlineCounts.mixed} Mixed</Badge>
            <Badge variant="loss">▼ {headlineCounts.headwind} Headwind</Badge>
            {hasDisplaySplit && displayOnlyCounts && (
              <Badge variant="outline" className="font-mono-num text-[10px]">
                {displayOnlyCounts.total} DISPLAY ONLY: ▲{displayOnlyCounts.tailwind} · ●
                {displayOnlyCounts.mixed} · ▼{displayOnlyCounts.headwind}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Klik aset mana pun untuk membuka grafik harga historis, overlay driver makro, dan dekomposisi Shapley R²."
              : "Click any instrument to inspect its full historical price chart, macro driver overlays, and Shapley R² attribution."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant={watchlistOnly ? "phi" : "outline"}
            size="xs"
            onClick={onToggleWatchlistOnly}
            className="gap-1"
          >
            <Star size={12} weight={watchlistOnly ? "fill" : "regular"} />
            <span>Watchlist ({watchlistCount})</span>
          </Button>
          <Button variant="outline" size="xs" onClick={() => onNavigatePage("catalog")} className="gap-1">
            <Database size={12} />
            <span>
              {isId ? `Jelajahi ${catalogCountLabel} Seri` : `Browse ${catalogCountLabel} Series`}
            </span>
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => onNavigatePage("macro_compass")}
            className="gap-1"
          >
            <span>{isId ? "Kompas 6-Pilar" : "6-Pillar Compass"}</span>
            <ArrowRight size={11} />
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {watchlistOnly && visibleAssets.length === 0 ? (
          <div className="rounded-[5px] border border-dashed border-border p-4 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Belum ada aset di Watchlist Anda. Klik ikon bintang pada kartu aset untuk menandai."
              : "No assets in your watchlist yet. Click the star icon on any asset card to pin it."}
          </div>
        ) : (
          ASSET_GROUPS_ORDER.map((groupDef) => {
            const items = visibleAssets.filter((a) => a.canonical.group === groupDef.group)
            if (items.length === 0) return null
            return (
              <div key={groupDef.group} className="space-y-1.5">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? groupDef.labelId : groupDef.labelEn}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map(({ canonical, live }) => {
                    const eod = canonical.price_eod
                    const scoreChanged = modified && live.score !== live.baselineScore
                    const isWatched = watchlistSet.has(canonical.symbol)
                    const isDisplayOnly = isAssetDisplayOnlyPendingRq09(canonical)
                    const hasCryptoVeto = Boolean(canonical.crypto_risk_context?.veto_active)
                    const hasFxCarryVeto = Boolean(canonical.fx_risk_context?.carry_veto_active)
                    const hasAnyVeto = isAssetVetoActive(canonical, vetoedSymbols)
                    const cardCrmSync = evaluateCrmSyncForAsset(
                      canonical.symbol,
                      live.verdict,
                      hasAnyVeto,
                      activePlans,
                      openTrades
                    )
                    return (
                      <div
                        key={canonical.symbol}
                        className="ark-interactive-card group relative flex flex-col justify-between rounded-[6px] border border-border bg-secondary/35 p-3 hover:border-[var(--accent-phi)] hover:bg-secondary/60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenAssetDeepDive(canonical.symbol)}
                            className="min-w-0 flex-1 cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-num text-sm font-semibold text-foreground">
                                {canonical.symbol}
                              </span>
                              {live.riskGateOverridden && (
                                <ShieldWarning size={13} className="text-[var(--semantic-warn)]" />
                              )}
                            </div>
                            <div className="truncate text-[11px] text-[var(--ink-muted)]">
                              {canonical.name}
                            </div>
                            {(isDisplayOnly ||
                              cardCrmSync.hasActive ||
                              hasAnyVeto ||
                              Boolean(nextHighImpact?.affectedSymbols.includes(canonical.symbol))) && (
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                {isDisplayOnly && (
                                  <Badge variant="warn" className="text-[9px]">
                                    DISPLAY ONLY
                                  </Badge>
                                )}
                                {hasCryptoVeto && (
                                  <Badge variant="loss" className="text-[9px]">
                                    {isId ? "Proteksi Risiko Kripto" : "Crypto Risk Guardrail"}
                                  </Badge>
                                )}
                                {hasFxCarryVeto && (
                                  <Badge variant="loss" className="text-[9px]">
                                    {isId ? "Veto Carry FX" : "FX Carry Veto"}
                                  </Badge>
                                )}
                                {!hasCryptoVeto && !hasFxCarryVeto && hasAnyVeto && (
                                  <Badge variant="loss" className="text-[9px]">
                                    {isId ? "VETO / FLAT (0.00×)" : "VETO / FLAT (0.00×)"}
                                  </Badge>
                                )}
                                <PreEventExposureBadge
                                  symbol={canonical.symbol}
                                  nextEvent={nextHighImpact}
                                />
                                <CrmReverseSyncPill status={cardCrmSync} compact />
                              </div>
                            )}
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onToggleWatchlistSymbol(canonical.symbol)
                              }}
                              aria-label={
                                isWatched
                                  ? isId
                                    ? `Hapus ${canonical.symbol} dari watchlist`
                                    : `Remove ${canonical.symbol} from watchlist`
                                  : isId
                                    ? `Tambah ${canonical.symbol} ke watchlist`
                                    : `Add ${canonical.symbol} to watchlist`
                              }
                              className={cn(
                                "inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] transition-colors hover:bg-card",
                                isWatched
                                  ? "text-[var(--accent-phi)]"
                                  : "text-[var(--ink-muted)] hover:text-foreground"
                              )}
                            >
                              <Star size={12} weight={isWatched ? "fill" : "regular"} />
                            </button>
                            <Badge variant={verdictVariant(live.verdict)}>{live.verdict}</Badge>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenAssetDeepDive(canonical.symbol)}
                          className="mt-2.5 flex w-full cursor-pointer items-baseline justify-between gap-2 text-left"
                        >
                          <div className="font-mono-num text-xs font-semibold text-foreground">
                            {eod ? formatPrice(eod.close) : "—"}
                            {eod && eod.chg_1d_pct !== null && (
                              <span
                                className="ml-1.5 text-[10px]"
                                style={{ color: signedChangeColor(eod.chg_1d_pct) }}
                              >
                                {formatSigned(eod.chg_1d_pct, 2)}%
                              </span>
                            )}
                          </div>

                          <div className="font-mono-num text-right text-xs">
                            <span
                              className="font-semibold"
                              style={{
                                color:
                                  live.score === 0
                                    ? "var(--ink-secondary)"
                                    : live.verdict === "TAILWIND"
                                      ? "var(--semantic-profit)"
                                      : live.verdict === "HEADWIND"
                                        ? "var(--semantic-loss)"
                                        : "var(--semantic-warn)"
                              }}
                            >
                              {formatSigned(live.score, 0)}
                            </span>
                            {scoreChanged && (
                              <span className="ml-1 text-[10px] text-[var(--ink-muted)]">
                                (PIT {formatSigned(live.baselineScore, 0)})
                              </span>
                            )}
                          </div>
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>
    </Card>
  )
}
