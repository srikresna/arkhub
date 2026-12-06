import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  ShieldWarning,
  WarningCircle
} from "@phosphor-icons/react"
import type { AssetImpactItem } from "@/lib/api"
import { formatNumber, formatPrice, formatSigned, humanizeStatusToken } from "@/lib/format"
import { cn } from "@/lib/utils"
import { CrmBridgeActions } from "@/components/CrmBridgeActions"
import { Badge } from "@/components/ui/badge"
import {
  formatRuleToken,
  type NormalizedActionSheetRow
} from "./dailyActionSheetHelpers"

interface DailyActionSheetRowsProps {
  readonly isId: boolean
  readonly items: readonly NormalizedActionSheetRow[]
  readonly assetsBySymbol: ReadonlyMap<string, AssetImpactItem>
  readonly regimeScore: number | null
  readonly dalioQuadrant: string | null
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

function buildFallbackAssetItem(row: NormalizedActionSheetRow): AssetImpactItem {
  return {
    symbol: row.symbol,
    name: row.name,
    group: row.group,
    score: row.score20d,
    verdict: row.verdict20d,
    tailwind_count: row.score20d > 0 ? 1 : 0,
    headwind_count: row.score20d < 0 ? 1 : 0,
    verdict_id: formatRuleToken(row.ruleFired, true),
    verdict_en: formatRuleToken(row.ruleFired, false),
    price_eod:
      row.spotPrice !== null
        ? {
            source_symbol: row.symbol,
            as_of: new Date().toISOString().slice(0, 10),
            close: row.spotPrice,
            chg_1d_pct: null,
            chg_5d_pct: null,
            chg_20d_pct: null,
            range_52w_pos_pct: null,
            sparkline_30d: []
          }
        : null,
    fast_daily_bias:
      row.scoreFast1_5d !== null
        ? {
            horizon: "1-5D",
            score: row.scoreFast1_5d,
            verdict:
              row.scoreFast1_5d >= 15
                ? "BULLISH_1_5D"
                : row.scoreFast1_5d <= -15
                  ? "BEARISH_1_5D"
                  : "NEUTRAL_1_5D",
            active_signals: 1,
            drivers: []
          }
        : null,
    drivers: []
  }
}

function scalarTone(scalar: number, vetoActive: boolean): "loss" | "warn" | "profit" | "phi" {
  if (vetoActive || scalar <= 0) return "loss"
  if (scalar < 0.75) return "warn"
  if (scalar >= 1) return "profit"
  return "phi"
}

function renderDirectionBadge(row: NormalizedActionSheetRow) {
  if (row.direction === "LONG") {
    return (
      <Badge variant="profit" className="gap-0.5">
        <ArrowUpRight size={10} weight="bold" />
        <span>LONG · {row.horizon}</span>
      </Badge>
    )
  }
  if (row.direction === "SHORT") {
    return (
      <Badge variant="loss" className="gap-0.5">
        <ArrowDownRight size={10} weight="bold" />
        <span>SHORT · {row.horizon}</span>
      </Badge>
    )
  }
  return (
    <Badge variant="secondary" className="gap-0.5">
      <Minus size={10} weight="bold" />
      <span>FLAT</span>
    </Badge>
  )
}

function renderCrmConflictPill(row: NormalizedActionSheetRow, isId: boolean) {
  const c = row.crmConflict
  if (c.conflictStatus === "FLAT" || c.openTradeCount === 0) return null
  if (c.conflictStatus === "CONFLICT_VETO") {
    return (
      <Badge variant="loss" className="gap-1">
        <ShieldWarning size={10} weight="fill" />
        <span>
          {c.openDirection} ({c.openTradeCount}) · {isId ? "Lawan Veto" : "Fights Veto"}
        </span>
      </Badge>
    )
  }
  if (c.conflictStatus === "CONFLICT_HEADWIND") {
    return (
      <Badge variant="warn" className="gap-1">
        <WarningCircle size={10} weight="fill" />
        <span>
          {c.openDirection} ({c.openTradeCount}) · {isId ? "Konflik" : "Conflict"}
        </span>
      </Badge>
    )
  }
  return (
    <Badge variant="phi">
      {c.openDirection} ({c.openTradeCount}) · {isId ? "Searah" : "Aligned"}
    </Badge>
  )
}

function renderExpectancyCell(row: NormalizedActionSheetRow) {
  const exp = row.conditionalExpectancy
  if (!exp) {
    return <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">—</span>
  }
  const med = exp.directionalMedian20dPct ?? exp.median20dPct
  return (
    <div className="font-mono-num space-y-0.5 text-[10px]">
      <div className="flex flex-wrap items-center gap-1">
        <span
          className="font-semibold"
          style={{
            color:
              exp.hitRate20dPct !== null && exp.hitRate20dPct >= 55
                ? "var(--semantic-profit)"
                : exp.hitRate20dPct !== null && exp.hitRate20dPct < 45
                  ? "var(--semantic-loss)"
                  : "var(--ink-primary)"
          }}
        >
          {exp.hitRate20dPct !== null ? `${formatNumber(exp.hitRate20dPct, 0)}%` : "—"}
        </span>
        <span className="text-[var(--ink-muted)]">·</span>
        <span
          style={{
            color:
              med !== null && med > 0
                ? "var(--semantic-profit)"
                : med !== null && med < 0
                  ? "var(--semantic-loss)"
                  : "var(--ink-secondary)"
          }}
        >
          {med !== null ? `${formatSigned(med, 1)}%` : "—"}
        </span>
      </div>
      <div className="text-[9px] text-[var(--ink-muted)]">
        CVaR5{" "}
        <span className="text-[var(--semantic-loss)]">
          {exp.cvar5_20dPct !== null ? `${formatSigned(exp.cvar5_20dPct, 1)}%` : "—"}
        </span>{" "}
        · N={exp.sampleN}
        {exp.usedFallback ? " (Unc.)" : ""}
      </div>
    </div>
  )
}

export function DailyActionSheetRows({
  isId,
  items,
  assetsBySymbol,
  regimeScore,
  dalioQuadrant,
  onOpenAssetDeepDive
}: DailyActionSheetRowsProps) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[840px] border-collapse text-left text-[11px]">
          <thead>
            <tr className="font-mono-num border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="py-2 pr-1.5">#</th>
              <th className="px-1.5 py-2">{isId ? "Aset" : "Asset"}</th>
              <th className="px-1.5 py-2">{isId ? "Arah" : "Direction"}</th>
              <th className="px-1.5 py-2">20D / 1–5D / Div</th>
              <th className="px-1.5 py-2">{isId ? "Skala & Aturan" : "Scalar & Rule"}</th>
              <th className="px-1.5 py-2">{isId ? "Trigger / SL" : "Trigger / SL"}</th>
              <th className="px-1.5 py-2">FV · ATR · σ_J</th>
              <th className="px-1.5 py-2">{isId ? "Ekspektansi" : "Expectancy"}</th>
              <th className="py-2 pl-1.5 text-right">CRM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {items.map((row) => {
              const assetItem = assetsBySymbol.get(row.symbol) ?? buildFallbackAssetItem(row)
              const refPx = row.spotPrice ?? undefined
              const stretchHigh = row.stretch20Atr !== null && Math.abs(row.stretch20Atr) >= 2.0
              const wfDecaying =
                row.walkforwardStatus?.toUpperCase() === "UNDERPERFORMING" ||
                row.walkforwardStatus?.toUpperCase() === "DECAYING"
              return (
                <tr key={row.symbol} className="hover:bg-secondary/30">
                  <td className="font-mono-num py-2 pr-1.5 font-semibold text-[var(--ink-muted)]">
                    #{row.rank}
                  </td>
                  <td className="px-1.5 py-2">
                    <button
                      type="button"
                      onClick={() => onOpenAssetDeepDive(row.symbol)}
                      className="cursor-pointer text-left hover:underline"
                    >
                      <div className="font-mono-num font-semibold text-[var(--accent-phi)]">
                        {row.symbol}
                      </div>
                      <div className="max-w-[92px] truncate text-[10px] text-[var(--ink-muted)]">
                        {row.name}
                      </div>
                    </button>
                  </td>
                  <td className="px-1.5 py-2">
                    <div className="flex flex-col items-start gap-1">
                      {renderDirectionBadge(row)}
                      {renderCrmConflictPill(row, isId)}
                    </div>
                  </td>
                  <td className="px-1.5 py-2">
                    <div className="font-mono-num flex flex-wrap items-center gap-1">
                      <Badge
                        variant={
                          row.verdict20d === "TAILWIND"
                            ? "profit"
                            : row.verdict20d === "HEADWIND"
                              ? "loss"
                              : "warn"
                        }
                      >
                        20D {formatSigned(row.score20d, 0)}
                      </Badge>
                      {row.scoreFast1_5d !== null && (
                        <Badge variant="outline">1–5D {formatSigned(row.scoreFast1_5d, 0)}</Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {row.divergenceClass && (
                        <Badge variant="secondary" className="text-[9px]">
                          {humanizeStatusToken(row.divergenceClass)}
                        </Badge>
                      )}
                      {row.walkforwardStatus && (
                        <Badge variant={wfDecaying ? "warn" : "outline"} className="text-[9px]">
                          WF: {humanizeStatusToken(row.walkforwardStatus)}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-1.5 py-2">
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant={scalarTone(row.maxRiskScalar, row.vetoActive)}>
                        {row.maxRiskScalar.toFixed(2)}×
                      </Badge>
                      <span
                        className="font-mono-num max-w-[110px] truncate text-[10px] text-[var(--ink-secondary)]"
                        title={row.rulesApplied.join(" | ")}
                      >
                        {formatRuleToken(row.ruleFired, isId)}
                      </span>
                    </div>
                  </td>
                  <td className="font-mono-num px-1.5 py-2 whitespace-nowrap">
                    <div className="text-foreground">
                      <span className="text-[10px] text-[var(--ink-muted)]">E: </span>
                      {row.entryTrigger !== null ? formatPrice(row.entryTrigger, refPx) : "—"}
                    </div>
                    <div className="text-[var(--semantic-loss)]">
                      <span className="text-[10px] text-[var(--ink-muted)]">SL: </span>
                      {row.invalidationLevel !== null
                        ? formatPrice(row.invalidationLevel, refPx)
                        : "—"}
                    </div>
                    {row.invalidationReason && (
                      <div
                        className="max-w-[115px] truncate text-[9px] text-[var(--ink-muted)]"
                        title={row.invalidationReason}
                      >
                        {row.invalidationReason}
                      </div>
                    )}
                  </td>
                  <td className="font-mono-num px-1.5 py-2 text-[10px] whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span className="text-[var(--ink-muted)]">FV:</span>
                      <span className="text-foreground">
                        {row.fairValueZ !== null ? `${formatSigned(row.fairValueZ, 2)}σ` : "—"}
                      </span>
                      {row.fairValueRegimeDecoupled && (
                        <Badge variant="warn" className="px-1 py-0 text-[8px]">
                          Decoupled
                        </Badge>
                      )}
                    </div>
                    <div
                      style={{
                        color: stretchHigh ? "var(--semantic-warn)" : "var(--ink-secondary)"
                      }}
                    >
                      ATR: {row.stretch20Atr !== null ? `${formatSigned(row.stretch20Atr, 2)}` : "—"}
                    </div>
                    <div className="text-[var(--ink-muted)]">
                      σ_J:{" "}
                      <span
                        className={cn(
                          row.upcomingEvent48h?.highImpactFlag && "font-semibold text-[var(--semantic-warn)]"
                        )}
                      >
                        {row.impliedEventMovePct !== null
                          ? `±${formatNumber(row.impliedEventMovePct, 2)}%`
                          : "—"}
                      </span>
                    </div>
                  </td>
                  <td className="px-1.5 py-2">{renderExpectancyCell(row)}</td>
                  <td className="py-2 pl-1.5 text-right whitespace-nowrap">
                    <CrmBridgeActions
                      asset={assetItem}
                      liveScore={row.score20d}
                      liveVerdict={row.verdict20d}
                      regimeScore={regimeScore}
                      quadrant={dalioQuadrant}
                      actionRow={row}
                      compactJournalOnly
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:hidden">
        {items.map((row) => {
          const assetItem = assetsBySymbol.get(row.symbol) ?? buildFallbackAssetItem(row)
          const refPx = row.spotPrice ?? undefined
          return (
            <div
              key={row.symbol}
              className="space-y-2 rounded-[5px] border border-border bg-secondary/30 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAssetDeepDive(row.symbol)}
                  className="min-w-0 cursor-pointer text-left"
                >
                  <div className="font-mono-num flex items-center gap-1.5">
                    <span className="text-[10px] text-[var(--ink-muted)]">#{row.rank}</span>
                    <span className="text-sm font-semibold text-[var(--accent-phi)]">
                      {row.symbol}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-[var(--ink-muted)]">{row.name}</div>
                </button>
                <div className="flex flex-col items-end gap-1">
                  {renderDirectionBadge(row)}
                  <Badge variant={scalarTone(row.maxRiskScalar, row.vetoActive)}>
                    {row.maxRiskScalar.toFixed(2)}× · {formatRuleToken(row.ruleFired, isId)}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Badge
                  variant={
                    row.verdict20d === "TAILWIND"
                      ? "profit"
                      : row.verdict20d === "HEADWIND"
                        ? "loss"
                        : "warn"
                  }
                >
                  20D {formatSigned(row.score20d, 0)}
                </Badge>
                {row.scoreFast1_5d !== null && (
                  <Badge variant="outline">1–5D {formatSigned(row.scoreFast1_5d, 0)}</Badge>
                )}
                {row.walkforwardStatus && (
                  <Badge variant="outline">WF: {humanizeStatusToken(row.walkforwardStatus)}</Badge>
                )}
                {renderCrmConflictPill(row, isId)}
              </div>

              <div className="font-mono-num grid grid-cols-2 gap-2 rounded-[4px] border border-border/70 bg-background/40 p-2 text-[10px]">
                <div>
                  <div className="text-[9px] text-[var(--ink-muted)] uppercase">Trigger / SL</div>
                  <div className="text-foreground">
                    E: {row.entryTrigger !== null ? formatPrice(row.entryTrigger, refPx) : "—"}
                  </div>
                  <div className="text-[var(--semantic-loss)]">
                    SL:{" "}
                    {row.invalidationLevel !== null
                      ? formatPrice(row.invalidationLevel, refPx)
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--ink-muted)] uppercase">
                    FV · Stretch · σ_J
                  </div>
                  <div className="text-foreground">
                    FV {row.fairValueZ !== null ? `${formatSigned(row.fairValueZ, 2)}σ` : "—"} ·{" "}
                    {row.stretch20Atr !== null ? `${formatSigned(row.stretch20Atr, 1)}A` : "—"}
                  </div>
                  <div className="text-[var(--ink-muted)]">
                    σ_J{" "}
                    {row.impliedEventMovePct !== null
                      ? `±${formatNumber(row.impliedEventMovePct, 2)}%`
                      : "—"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                {renderExpectancyCell(row)}
                <CrmBridgeActions
                  asset={assetItem}
                  liveScore={row.score20d}
                  liveVerdict={row.verdict20d}
                  regimeScore={regimeScore}
                  quadrant={dalioQuadrant}
                  actionRow={row}
                  compactJournalOnly
                />
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
