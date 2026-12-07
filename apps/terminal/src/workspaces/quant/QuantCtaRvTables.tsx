import { useMemo, useState } from "react"
import { BookOpen, FunnelSimple, Lightning, Scales, TrendUp } from "@phosphor-icons/react"
import { buildCtaVolControlReceipt } from "@/lib/auditReceipts"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatAssetPrice } from "./QuantGexProfileChart"
import {
  fmtSigned,
  humanizeTrendState,
  normalizeCtaRows,
  normalizeExecRows,
  normalizeRvMatrix,
  trendBadgeVariant
} from "./quantCtaRvNormalizers"
import { QuantRvMatrixTable } from "./QuantRvMatrixTable"

type Rec = Record<string, unknown>
type TableTabKey = "cta" | "execution" | "rv"

export interface QuantCtaRvTablesProps {
  readonly cta: Rec | null | undefined
  readonly executionLadder: Rec | null | undefined
  readonly rvMatrix: Rec | null | undefined
  readonly assets: Rec | null | undefined
  readonly asOfUtc?: string | null
  readonly isId: boolean
  readonly activeSymbol?: string
  readonly defaultTab?: TableTabKey
  readonly onOpenAssetDeepDive?: (symbol: string) => void
  readonly openGlossary: (key: string) => void
}

const GROUPS = ["ALL", "INDICES", "METALS", "ENERGY", "FX", "CRYPTO"] as const

export function QuantCtaRvTables({
  cta,
  executionLadder,
  rvMatrix,
  assets,
  asOfUtc,
  isId,
  activeSymbol,
  defaultTab = "cta",
  onOpenAssetDeepDive,
  openGlossary
}: QuantCtaRvTablesProps) {
  const [tab, setTab] = useState<TableTabKey>(defaultTab)
  const [groupFilter, setGroupFilter] = useState<string>("ALL")
  const [onlyFlagged, setOnlyFlagged] = useState(false)

  const ctaRows = useMemo(
    () => normalizeCtaRows(cta, assets, executionLadder),
    [cta, assets, executionLadder]
  )
  const execRows = useMemo(
    () => normalizeExecRows(executionLadder, assets),
    [executionLadder, assets]
  )
  const rvBundle = useMemo(() => normalizeRvMatrix(rvMatrix), [rvMatrix])

  const filteredCta = useMemo(
    () =>
      ctaRows.filter((row) => {
        if (groupFilter !== "ALL" && row.group !== groupFilter) return false
        if (onlyFlagged && !row.alreadyDeleveraging && Math.abs(row.compositeScore ?? 0) < 1) {
          return false
        }
        return true
      }),
    [ctaRows, groupFilter, onlyFlagged]
  )

  const filteredExec = useMemo(
    () =>
      execRows.filter((row) => {
        if (groupFilter !== "ALL" && row.group !== groupFilter) return false
        if (onlyFlagged && !row.squeezeActive && Math.abs(row.stretch20Atr ?? 0) < 2) {
          return false
        }
        return true
      }),
    [execRows, groupFilter, onlyFlagged]
  )

  const activeNorm = (activeSymbol ?? "").toUpperCase()

  const ctaReceipt = useMemo(() => {
    if (ctaRows.length === 0) return null
    const leadRow = ctaRows.find((r) => r.targetVolPct !== null) ?? ctaRows[0]
    return buildCtaVolControlReceipt({
      asOf: (asOfUtc ?? "").slice(0, 10) || "—",
      selectedSymbol: activeSymbol,
      targetVolPct: leadRow?.targetVolPct ?? 10,
      maxLeverage: leadRow?.maxLeverage ?? 1.5,
      rows: ctaRows.map((row) => ({
        symbol: row.symbol,
        cta: {
          compositeScore: row.compositeScore,
          state: row.state,
          pivots: {
            fullShort: row.pivotStrongShort,
            halfShort: row.pivotShort,
            flat: row.pivotFlat,
            halfLong: row.pivotLong,
            fullLong: row.pivotStrongLong
          }
        },
        volControl: {
          rv10Pct: row.rv10Pct,
          rv20Pct: row.rv20Pct,
          rv60Pct: row.rv60Pct,
          rvMaxPct: row.rvMaxPct,
          leverage: row.leverage,
          maxLeverage: row.maxLeverage,
          targetVolPct: row.targetVolPct,
          triggerMove1dPct: row.triggerMove1dPct,
          deltaLeverage2Sigma: row.deltaLeverage2Sigma,
          deltaLeverage3Sigma: row.deltaLeverage3Sigma
        }
      }))
    })
  }, [ctaRows, asOfUtc, activeSymbol])

  return (
    <Card className="min-w-0 max-w-full overflow-hidden">
      <CardHeader>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="phi">SYSTEMATIC & RV</Badge>
          <CardTitle className="line-clamp-2 leading-snug">
            {isId
              ? "Pivot Tren CTA, Vol-Control, Tangga Eksekusi & Matriks RV 10-Pasangan"
              : "CTA Trend Pivots, Vol-Control, Swing Execution Ladder & 10-Pair RV Matrix"}
          </CardTitle>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ctaReceipt && <AuditMathButton receipt={ctaReceipt} />}
          {tab === "cta" && (
            <>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => openGlossary("cta_trend_pivots")}
                className="font-mono-num min-h-[36px] sm:min-h-7"
              >
                <BookOpen size={13} />
                <span>CTA</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => openGlossary("vol_control_deleveraging")}
                className="font-mono-num min-h-[36px] sm:min-h-7"
              >
                <BookOpen size={13} />
                <span>Vol-Ctrl</span>
              </Button>
            </>
          )}
          {tab === "rv" && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => openGlossary("rv_pair_matrix")}
              className="font-mono-num min-h-[36px] sm:min-h-7"
            >
              <BookOpen size={13} />
              <span>RV Matrix</span>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="min-w-0 max-w-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: "cta" as const,
                  icon: TrendUp,
                  labelId: `CTA & Vol-Control (${ctaRows.length})`,
                  labelEn: `CTA & Vol-Control (${ctaRows.length})`
                },
                {
                  id: "execution" as const,
                  icon: Lightning,
                  labelId: `Tangga Eksekusi (${execRows.length})`,
                  labelEn: `Execution Ladder (${execRows.length})`
                },
                {
                  id: "rv" as const,
                  icon: Scales,
                  labelId: `Matriks RV (${rvBundle.okCount}/${rvBundle.totalPairs})`,
                  labelEn: `10-Pair RV Matrix (${rvBundle.okCount}/${rvBundle.totalPairs})`
                }
              ] as const
            ).map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id)
                    setOnlyFlagged(false)
                  }}
                  className={cn(
                    "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-[11px] transition-colors sm:min-h-7",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                  )}
                >
                  <Icon size={13} />
                  <span>{isId ? item.labelId : item.labelEn}</span>
                </button>
              )
            })}
          </div>

          {tab !== "rv" ? (
            <div className="flex flex-wrap items-center gap-1">
              {GROUPS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setGroupFilter(grp)}
                  className={cn(
                    "font-mono-num min-h-[30px] cursor-pointer rounded-[4px] border px-2 text-[10px] uppercase transition-colors sm:min-h-6",
                    groupFilter === grp
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-secondary/40 text-[var(--ink-muted)] hover:text-foreground"
                  )}
                >
                  {grp}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOnlyFlagged((v) => !v)}
                className={cn(
                  "font-mono-num inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-[4px] border px-2 text-[10px] transition-colors sm:min-h-6",
                  onlyFlagged
                    ? "border-[var(--semantic-warn)] bg-[var(--semantic-warn-soft)] font-semibold text-[var(--semantic-warn)]"
                    : "border-border bg-secondary/40 text-[var(--ink-muted)] hover:text-foreground"
                )}
              >
                <FunnelSimple size={11} />
                <span>
                  {tab === "cta"
                    ? isId
                      ? "Ekstrem/Delev"
                      : "Extreme/Delev"
                    : "Stretch/Squeeze"}
                </span>
              </button>
            </div>
          ) : (
            <Badge variant="phi">
              {isId ? "Kuadran Dalio" : "Dalio Quadrant"}: {rvBundle.currentQuadrant}
            </Badge>
          )}
        </div>

        {tab === "cta" && (
          <div className="w-full max-w-full overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full min-w-[700px] text-left text-[11px]">
              <thead>
                <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-1.5 py-1.5">{isId ? "Aset" : "Asset"}</th>
                  <th className="px-1.5 py-1.5">20/50/100/200</th>
                  <th className="px-1.5 py-1.5">Comp</th>
                  <th className="px-1.5 py-1.5">Pivots</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">RV Max</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">Lev</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">|r*| 1D</th>
                  <th className="px-1.5 py-1.5 text-right whitespace-nowrap">ΔL ±2σ/±3σ</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {filteredCta.map((row) => {
                  const isAct = row.symbol.toUpperCase() === activeNorm
                  const sColor =
                    row.compositeScore === null
                      ? "var(--ink-muted)"
                      : row.compositeScore >= 0.25
                        ? "var(--semantic-profit)"
                        : row.compositeScore <= -0.25
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                  return (
                    <tr
                      key={row.symbol}
                      className={cn(
                        "transition-colors hover:bg-secondary/35",
                        isAct && "bg-[var(--accent-phi-soft)]/25"
                      )}
                    >
                      <td className="px-1.5 py-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenAssetDeepDive?.(row.symbol)}
                          className="cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                        >
                          {row.symbol}
                        </button>
                        <div className="text-[9px] text-[var(--ink-muted)]">
                          {row.group} · {formatAssetPrice(row.close, row.close)}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-[10px] whitespace-nowrap">
                        <div className="text-[var(--ink-secondary)]">
                          {fmtSigned(row.h20, 1)} / {fmtSigned(row.h50, 1)}
                        </div>
                        <div className="text-[var(--ink-muted)]">
                          {fmtSigned(row.h100, 1)} / {fmtSigned(row.h200, 1)}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 whitespace-nowrap">
                        <div className="font-semibold" style={{ color: sColor }}>
                          {fmtSigned(row.compositeScore, 2)}
                        </div>
                        <Badge
                          variant={trendBadgeVariant(row.state)}
                          className="mt-0.5 px-1 py-0 text-[9px] tracking-normal"
                        >
                          {humanizeTrendState(row.state, isId)}
                        </Badge>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[10px]">
                          <span className="whitespace-nowrap">
                            <span className="text-[9px] text-[var(--ink-muted)]">0 </span>
                            <span className="font-semibold text-foreground">
                              {formatAssetPrice(row.pivotFlat, row.close)}
                            </span>
                            {row.flatDistancePct !== null && (
                              <span className="ml-0.5 text-[9px] text-[var(--ink-muted)]">
                                ({fmtSigned(row.flatDistancePct, 1, "%")})
                              </span>
                            )}
                          </span>
                          <span className="whitespace-nowrap text-[var(--semantic-loss)]">
                            <span className="text-[9px] opacity-75">-2σ </span>
                            {formatAssetPrice(row.pivotStrongShort, row.close)}
                          </span>
                          <span className="whitespace-nowrap text-[var(--semantic-profit)]">
                            <span className="text-[9px] opacity-75">+2σ </span>
                            {formatAssetPrice(row.pivotStrongLong, row.close)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[9px] text-[var(--ink-secondary)]">
                          <span className="whitespace-nowrap">
                            <span className="text-[var(--ink-muted)]">-1σ </span>
                            {formatAssetPrice(row.pivotShort, row.close)}
                          </span>
                          <span className="whitespace-nowrap">
                            <span className="text-[var(--ink-muted)]">+1σ </span>
                            {formatAssetPrice(row.pivotLong, row.close)}
                          </span>
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap">
                        <div className="text-foreground">
                          {row.rvMaxPct !== null ? `${row.rvMaxPct.toFixed(1)}%` : "—"}
                        </div>
                        {row.dominantWindow && (
                          <div className="text-[9px] text-[var(--ink-muted)]">{row.dominantWindow}</div>
                        )}
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap">
                        <div className="font-semibold text-foreground">
                          {row.leverage !== null ? `${row.leverage.toFixed(2)}x` : "—"}
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[9px] text-[var(--ink-muted)]">
                          {row.maxLeverage !== null && <span>max {row.maxLeverage.toFixed(1)}x</span>}
                          {row.alreadyDeleveraging && (
                            <Badge variant="warn" className="px-1 py-0 text-[8px] tracking-normal">
                              DELEV
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap">
                        <span
                          className="font-semibold"
                          style={{
                            color:
                              row.triggerMove1dPct !== null && row.triggerMove1dPct <= 1.5
                                ? "var(--semantic-loss)"
                                : "var(--ink-primary)"
                          }}
                        >
                          {row.triggerMove1dPct !== null ? `±${row.triggerMove1dPct.toFixed(2)}%` : "—"}
                        </span>
                      </td>
                      <td className="px-1.5 py-1.5 text-right text-[10px] whitespace-nowrap">
                        <div className="text-[var(--semantic-warn)]">
                          <span className="text-[9px] text-[var(--ink-muted)]">2σ </span>
                          {row.deltaLeverage2Sigma !== null ? `${fmtSigned(row.deltaLeverage2Sigma, 2)}x` : "—"}
                        </div>
                        <div className="text-[var(--semantic-loss)]">
                          <span className="text-[9px] text-[var(--ink-muted)]">3σ </span>
                          {row.deltaLeverage3Sigma !== null ? `${fmtSigned(row.deltaLeverage3Sigma, 2)}x` : "—"}
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filteredCta.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-xs text-[var(--ink-muted)]">
                      {isId ? "Tidak ada aset CTA yang cocok dengan filter." : "No CTA assets match the active filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "execution" && (
          <div className="w-full max-w-full overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full min-w-[700px] text-left text-[11px]">
              <thead>
                <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-1.5 py-1.5">{isId ? "Aset" : "Asset"}</th>
                  <th className="px-1.5 py-1.5 text-right">ATR(14)</th>
                  <th className="px-1.5 py-1.5 text-right">20D Str</th>
                  <th className="px-1.5 py-1.5 text-right">50/200D</th>
                  <th className="px-1.5 py-1.5">Squeeze</th>
                  <th className="px-1.5 py-1.5">PWH/PWL</th>
                  <th className="px-1.5 py-1.5">PMH/PML</th>
                  <th className="px-1.5 py-1.5">Flip · CW/PW</th>
                  <th className="px-1.5 py-1.5 text-right">{isId ? "Carry" : "Carry/Vol"}</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {filteredExec.map((row) => {
                  const isAct = row.symbol.toUpperCase() === activeNorm
                  const abs20 = row.stretch20Atr !== null ? Math.abs(row.stretch20Atr) : 0
                  const stretchSevere = abs20 >= 3.0
                  const stretchWarn = abs20 >= 2.0 && abs20 < 3.0
                  return (
                    <tr
                      key={row.symbol}
                      className={cn(
                        "transition-colors hover:bg-secondary/35",
                        isAct && "bg-[var(--accent-phi-soft)]/25"
                      )}
                    >
                      <td className="px-1.5 py-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenAssetDeepDive?.(row.symbol)}
                          className="cursor-pointer font-semibold text-[var(--accent-phi)] hover:underline"
                        >
                          {row.symbol}
                        </button>
                        <div className="text-[10px] text-foreground">
                          {formatAssetPrice(row.close, row.close)}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap">
                        <div className="font-semibold text-foreground">
                          {row.atrPct !== null ? `${row.atrPct.toFixed(2)}%` : "—"}
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[9px] text-[var(--ink-muted)]">
                          <span>{formatAssetPrice(row.atr14, row.close)}</span>
                          <Badge
                            variant={row.isOhlcTrueRange ? "outline" : "warn"}
                            className="px-1 py-0 text-[8px] tracking-normal"
                          >
                            {row.isOhlcTrueRange ? "OHLC" : "CLS"}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap">
                        <div
                          className="font-semibold"
                          style={{
                            color: stretchSevere
                              ? "var(--semantic-loss)"
                              : stretchWarn
                                ? "var(--semantic-warn)"
                                : "var(--ink-primary)"
                          }}
                        >
                          {fmtSigned(row.stretch20Atr, 2, " ATR")}
                        </div>
                        {(stretchSevere || stretchWarn) && (
                          <Badge
                            variant={stretchSevere ? "loss" : "warn"}
                            className="mt-0.5 px-1 py-0 text-[8px] tracking-normal"
                          >
                            {stretchSevere ? "≥3 ATR" : "≥2 ATR"}
                          </Badge>
                        )}
                      </td>
                      <td className="px-1.5 py-1.5 text-right text-[10px] whitespace-nowrap text-[var(--ink-secondary)]">
                        {fmtSigned(row.stretch50Atr, 1)} / {fmtSigned(row.stretch200Atr, 1)}
                      </td>
                      <td className="px-1.5 py-1.5 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="text-foreground">
                            BB {row.bbWidth20Pctile !== null ? `P${row.bbWidth20Pctile.toFixed(0)}` : "—"}
                          </span>
                          <span className="text-[var(--ink-muted)]">
                            · RV {row.rv10To60Ratio !== null ? `${row.rv10To60Ratio.toFixed(2)}x` : "—"}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[9px] text-[var(--ink-muted)]">
                          {row.bbWidth20Pct !== null && <span>BBW {row.bbWidth20Pct.toFixed(2)}%</span>}
                          {row.squeezeActive && (
                            <Badge variant="phi" className="px-1 py-0 text-[8px] tracking-normal">
                              SQUEEZE
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-[10px] whitespace-nowrap">
                        <div className="text-[var(--semantic-profit)]">{formatAssetPrice(row.pwh, row.close)}</div>
                        <div className="text-[var(--semantic-loss)]">{formatAssetPrice(row.pwl, row.close)}</div>
                      </td>
                      <td className="px-1.5 py-1.5 text-[10px] whitespace-nowrap">
                        <div className="text-[var(--ink-primary)]">{formatAssetPrice(row.pmh, row.close)}</div>
                        <div className="text-[var(--ink-secondary)]">{formatAssetPrice(row.pml, row.close)}</div>
                      </td>
                      <td className="px-1.5 py-1.5 text-[10px] whitespace-nowrap">
                        <div className="font-semibold text-[var(--accent-phi)]">
                          {row.zeroGammaFlip !== null ? `F ${formatAssetPrice(row.zeroGammaFlip, row.close)}` : "F —"}
                        </div>
                        <div className="text-[9px] text-[var(--ink-muted)]">
                          {row.callWall !== null ? `C ${formatAssetPrice(row.callWall, row.close)}` : "C —"} ·{" "}
                          {row.putWall !== null ? `P ${formatAssetPrice(row.putWall, row.close)}` : "P —"}
                        </div>
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap">
                        <div
                          className="font-semibold"
                          style={{
                            color:
                              row.carryToVolSharpe === null
                                ? "var(--ink-muted)"
                                : row.carryToVolSharpe > 0
                                  ? "var(--semantic-profit)"
                                  : row.carryToVolSharpe < 0
                                    ? "var(--semantic-loss)"
                                    : "var(--ink-secondary)"
                          }}
                        >
                          {row.carryToVolSharpe !== null ? fmtSigned(row.carryToVolSharpe, 2) : "—"}
                        </div>
                        {row.carryAnnPct !== null && (
                          <div className="text-[9px] text-[var(--ink-muted)]">
                            {fmtSigned(row.carryAnnPct, 1, "%/y")}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {filteredExec.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-xs text-[var(--ink-muted)]">
                      {isId
                        ? "Tidak ada aset tangga eksekusi yang cocok dengan filter."
                        : "No execution ladder assets match the active filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "rv" && <QuantRvMatrixTable pairs={rvBundle.pairs} isId={isId} />}
      </CardContent>
    </Card>
  )
}
