import { useEffect, useMemo, useState } from "react"
import { ArrowRight, BookOpen, CaretDown, CaretUp, Info, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8HeatmapMatrix } from "@/lib/api"
import { buildG8HeatmapCorrReceipt } from "@/lib/auditReceipts"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { CurrencyFlagBadge, CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { GlossaryTerm } from "../../../components/MicroGlossaryTerm"
import {
  filterHighCorrOverlaps,
  G8_HEATMAP_CURRENCIES,
  heatmapCorrelationStyle,
  heatmapToneStyle,
  PIT_CALIBRATED_FX_PAIRS,
  resolveHeatmapCellValue,
  type HeatmapLayerMode,
  type MomentumSubWindow
} from "./fxG8Helpers"

const MODE_OPTIONS: readonly {
  readonly id: HeatmapLayerMode
  readonly labelId: string
  readonly labelEn: string
  readonly advanced?: boolean
}[] = [
  { id: "macro", labelId: "Skor Makro", labelEn: "Macro Score" },
  { id: "momentum", labelId: "Momentum", labelEn: "Momentum" },
  { id: "yield2y", labelId: "Spread 2Y (bp)", labelEn: "2Y Spread (bp)", advanced: true },
  { id: "carryVol", labelId: "Carry / Vol", labelEn: "Carry / Vol", advanced: true },
  { id: "corr60d", labelId: "Korelasi 60H", labelEn: "60D Corr", advanced: true }
]

const MOMENTUM_SUBS: readonly { readonly id: MomentumSubWindow; readonly label: string }[] = [
  { id: "today", label: "Today" },
  { id: "4h", label: "4H" },
  { id: "1d", label: "1D" },
  { id: "5d", label: "5D" },
  { id: "20d", label: "20D" }
]

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

interface FxG8HeatmapMatrixProps {
  readonly isId: boolean
  readonly heatmap: FxG8HeatmapMatrix | null | undefined
}

export function FxG8HeatmapMatrix({ isId, heatmap }: FxG8HeatmapMatrixProps) {
  const { theme, uiMode, openAssetDeepDive, openGlossary } = useTerminal()
  const isQuant = uiMode === "quant"
  const [mode, setMode] = useState<HeatmapLayerMode>("macro")
  const [momentumWindow, setMomentumWindow] = useState<MomentumSubWindow>("today")
  const [showAdvancedModes, setShowAdvancedModes] = useState(false)
  const [selectedPair, setSelectedPair] = useState<string>("EURUSD")

  useEffect(() => {
    if (!isQuant) {
      setShowAdvancedModes(false)
    }
  }, [isQuant])

  useEffect(() => {
    const isAdv = Boolean(MODE_OPTIONS.find((m) => m.id === mode)?.advanced)
    if (!isQuant && !showAdvancedModes && isAdv) {
      setMode("macro")
    }
  }, [isQuant, showAdvancedModes, mode])

  const activeMode: HeatmapLayerMode =
    !isQuant && !showAdvancedModes && MODE_OPTIONS.find((m) => m.id === mode)?.advanced
      ? "macro"
      : mode

  const effectiveSelectedPair = useMemo(() => {
    if (heatmap?.matrix_28_pairs?.[selectedPair]) return selectedPair
    return heatmap?.top_divergences?.[0]?.pair ?? "EURUSD"
  }, [heatmap, selectedPair])

  const selectedEntry = heatmap?.matrix_28_pairs?.[effectiveSelectedPair] ?? null
  const selectedIsCalibrated = selectedEntry ? PIT_CALIBRATED_FX_PAIRS.has(selectedEntry.pair) : false
  const baseCcy = selectedEntry ? heatmap?.currencies?.[selectedEntry.base] : null
  const quoteCcy = selectedEntry ? heatmap?.currencies?.[selectedEntry.quote] : null
  const overlaps = useMemo(() => filterHighCorrOverlaps(heatmap, 0.75), [heatmap])

  if (!heatmap || Object.keys(heatmap.matrix_28_pairs ?? {}).length === 0) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu snapshot matriks 8×8 G8 FX (28 pasangan)."
          : "Awaiting 8×8 G8 FX heatmap matrix snapshot (28 pairs)."}
      </Card>
    )
  }

  const visibleModes =
    isQuant || showAdvancedModes
      ? MODE_OPTIONS
      : MODE_OPTIONS.filter((m) => !m.advanced)

  const factorRows =
    baseCcy && quoteCcy
      ? [
          {
            label: isId ? "Selisih Suku Bunga 2Y" : "2Y Rate Diff",
            base: baseCcy.components.rate_diff,
            quote: quoteCcy.components.rate_diff
          },
          {
            label: isId ? "Kemiringan Kurva 2s10s" : "Curve Slope",
            base: baseCcy.components.curve_slope,
            quote: quoteCcy.components.curve_slope
          },
          {
            label: isId ? "ToT Komoditas" : "Commodity ToT",
            base: baseCcy.components.tot_commodity,
            quote: quoteCcy.components.tot_commodity
          },
          {
            label: isId ? "Valuasi BIS REER" : "REER Valuation",
            base: baseCcy.components.reer_valuation,
            quote: quoteCcy.components.reer_valuation
          },
          {
            label: isId ? "Positioning COT" : "COT Positioning",
            base: baseCcy.components.cot_positioning,
            quote: quoteCcy.components.cot_positioning
          },
          {
            label: isId ? "Nada Bank Sentral" : "CB Tone",
            base: baseCcy.components.cb_tone,
            quote: quoteCcy.components.cb_tone
          }
        ]
      : []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/20 px-3.5 py-2.5 text-xs">
        <div className="flex items-start gap-2">
          <Info size={14} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
          <p className="leading-snug text-[var(--ink-secondary)]">
            <strong className="font-semibold text-foreground">
              {isId ? "Status Kalibrasi " : "Calibration Status "}
              <GlossaryTerm termKey="fx_carry_crash_gate" label="RQ-09" />:
            </strong>{" "}
            {isId
              ? "Hanya 3 major (EURUSD, USDJPY, GBPUSD) yang terkalibrasi PIT; 25 pasangan G8 lainnya berstatus Tampilan Saja (Display Only) hingga riset RQ-09 selesai."
              : "Only 3 majors (EURUSD, USDJPY, GBPUSD) are PIT-calibrated; the other 25 G8 pairs are Display Only pending RQ-09 empirical validation."}
          </p>
        </div>
        <Badge variant="warn">
          {isId ? "RQ-09 Display Only (25/28)" : "RQ-09 Display Only (25/28)"}
        </Badge>
      </div>

      {!isQuant && heatmap.top_divergences.length > 0 && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-mono-num text-xs font-semibold tracking-wider text-foreground uppercase">
                {isId
                  ? "Top-3 Divergensi Makro G8 Hari Ini"
                  : "Top-3 G8 Macro Divergences Today"}
              </h3>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                {isId
                  ? "Ringkasan bahasa sederhana untuk pasangan dengan kesenjangan fundamental terbesar."
                  : "Plain-language summary of the pairs with the widest macro backdrop divergence."}
              </p>
            </div>
            <Badge variant="outline">
              {isId ? "Tampilan Saja (RQ-09)" : "Display Only (RQ-09)"}
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {heatmap.top_divergences.slice(0, 3).map((item) => (
              <div
                key={item.pair}
                className="flex flex-col justify-between gap-2.5 rounded-[6px] border border-border bg-secondary/30 p-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CurrencyPairFlag symbol={item.pair} size="md" />
                      <span className="font-mono-num text-sm font-semibold text-foreground">
                        {item.pair}
                      </span>
                    </div>
                    <Badge
                      variant={
                        item.macro_score > 0
                          ? "profit"
                          : item.macro_score < 0
                            ? "loss"
                            : "secondary"
                      }
                    >
                      {fmtSigned(item.macro_score, 1)}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {isId ? item.summary_id : item.summary_en}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    2Y {fmtSigned(item.yield_2y_spread_bp, 0, "bp")}
                  </span>
                  <Button
                    variant="phi"
                    size="xs"
                    onClick={() => openAssetDeepDive(item.pair)}
                    className="min-h-[36px] gap-1 sm:min-h-7"
                  >
                    <span>{isId ? "Analisis Pair" : "Analyze Pair"}</span>
                    <ArrowRight size={11} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="space-y-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-mono-num text-xs font-semibold tracking-wider text-foreground uppercase">
                {isId
                  ? "Heatmap 8×8 G8 FX (28 Pasangan · 5 Lapisan)"
                  : "8×8 G8 FX Heatmap (28 Pairs · 5 Layers)"}
              </h2>
              <Badge variant="phi">
                DOL {fmtSigned(heatmap.dol_factor_z, 2, "σ")} · Carry {fmtSigned(heatmap.carry_factor_z, 2, "σ")}
              </Badge>
              {heatmap.as_of && (
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Per" : "As of"} {heatmap.as_of}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {activeMode === "corr60d"
                ? isId
                  ? "Mode korelasi 60H menggunakan palet non-PnL (biru = korelasi searah, ungu = korelasi berlawanan). Klik sel untuk mengganti jangkar."
                  : "60D Correlation mode uses a non-PnL scale (blue = positive correlation, violet = inverse correlation). Click any cell to change anchor."
                : isId
                  ? "Baris = Mata Uang Dasar, Kolom = Mata Uang Kuotasi. Klik sel mana pun untuk membuka inspektor faktor & tombol IMPACT."
                  : "Row = Base Currency, Column = Quote Currency. Click any cell to inspect factor decomposition and open IMPACT."}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {isQuant && <AuditMathButton receipt={buildG8HeatmapCorrReceipt(heatmap)} />}
            <button
              type="button"
              onClick={() => openGlossary("lustig_verdelhan_dol_carry")}
              className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary/40 text-[var(--ink-muted)] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] sm:min-h-7 sm:min-w-7"
              aria-label="Glossary DOL & Carry"
            >
              <BookOpen size={13} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleModes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={cn(
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] transition-colors sm:min-h-7",
                  activeMode === m.id
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {isId ? m.labelId : m.labelEn}
              </button>
            ))}
            {!isQuant && (
              <button
                type="button"
                onClick={() => setShowAdvancedModes((prev) => !prev)}
                className="font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[4px] border border-dashed border-border px-2.5 text-[11px] text-[var(--ink-muted)] hover:border-[var(--accent-phi)] hover:text-foreground sm:min-h-7"
              >
                <span>{isId ? "Mode Lanjutan" : "Advanced Modes"}</span>
                {showAdvancedModes ? <CaretUp size={11} /> : <CaretDown size={11} />}
              </button>
            )}
          </div>

          {activeMode === "momentum" && (
            <div className="flex flex-wrap items-center gap-1">
              {MOMENTUM_SUBS.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setMomentumWindow(sw.id)}
                  className={cn(
                    "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2 text-[10px] sm:min-h-7",
                    momentumWindow === sw.id
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-secondary/35 text-[var(--ink-muted)]"
                  )}
                >
                  {sw.label}
                </button>
              ))}
            </div>
          )}

          {activeMode === "corr60d" && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? `Jangkar 60H: ${effectiveSelectedPair}` : `60D Anchor: ${effectiveSelectedPair}`}
            </span>
          )}
        </div>

        {isQuant && overlaps.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-[5px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/25 px-3 py-2 text-[11px]">
            <ShieldWarning size={14} className="shrink-0 text-[var(--semantic-warn)]" />
            <span className="font-mono-num font-semibold text-[var(--semantic-warn)] uppercase">
              {isId ? "Penjaga Overlap |r| ≥ 0.75:" : "Overlap Guard |r| ≥ 0.75:"}
            </span>
            {overlaps.slice(0, 6).map((ov) => (
              <button
                key={`${ov.pair_a}-${ov.pair_b}`}
                type="button"
                onClick={() => setSelectedPair(ov.pair_a)}
                className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-card/85 px-1.5 py-0.5 text-[10px] text-foreground hover:border-[var(--accent-phi)]"
              >
                {ov.pair_a}/{ov.pair_b} ({fmtSigned(ov.corr_60d, 2)})
              </button>
            ))}
          </div>
        )}

        <div className="overflow-x-auto rounded-[5px] border border-border">
          <table className="w-full min-w-[640px] border-collapse text-center font-mono-num text-[11px]">
            <thead>
              <tr className="border-b border-border bg-secondary/75">
                <th className="px-2 py-2 text-left text-[10px] text-[var(--ink-muted)]">B \ Q</th>
                {G8_HEATMAP_CURRENCIES.map((colCcy) => (
                  <th key={colCcy} className="px-1.5 py-2">
                    <div className="flex items-center justify-center gap-1">
                      <CurrencyFlagBadge currency={colCcy} size="xs" />
                      <span className="text-[10px] font-semibold text-foreground">{colCcy}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {G8_HEATMAP_CURRENCIES.map((rowCcy) => (
                <tr key={rowCcy} className="border-b border-border/50 last:border-b-0">
                  <th className="bg-secondary/50 px-2 py-1.5 text-left">
                    <div className="flex items-center gap-1.5">
                      <CurrencyFlagBadge currency={rowCcy} size="xs" />
                      <span className="text-[10px] font-semibold text-foreground">{rowCcy}</span>
                    </div>
                  </th>
                  {G8_HEATMAP_CURRENCIES.map((colCcy) => {
                    if (rowCcy === colCcy) {
                      return (
                        <td
                          key={`${rowCcy}-${colCcy}`}
                          className="bg-secondary/35 px-1.5 py-2 text-[10px] text-[var(--ink-muted)]"
                        >
                          —
                        </td>
                      )
                    }
                    const cell = resolveHeatmapCellValue(
                      heatmap,
                      rowCcy,
                      colCcy,
                      activeMode,
                      momentumWindow,
                      effectiveSelectedPair
                    )
                    const tone =
                      activeMode === "corr60d"
                        ? heatmapCorrelationStyle(cell.normalizedTone, theme)
                        : heatmapToneStyle(cell.normalizedTone)
                    const isSelected = cell.canonicalPair === effectiveSelectedPair
                    return (
                      <td key={`${rowCcy}-${colCcy}`} className="p-0.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPair(cell.canonicalPair)}
                          style={{ backgroundColor: tone.backgroundColor, color: tone.color }}
                          className={cn(
                            "flex min-h-[36px] w-full cursor-pointer flex-col items-center justify-center rounded-[3px] px-1 py-1 text-[11px] font-semibold transition-all hover:ring-1 hover:ring-[var(--accent-phi)] sm:min-h-9",
                            isSelected && "ring-2 ring-[var(--accent-phi)]"
                          )}
                          title={`${rowCcy}/${colCcy} (${cell.canonicalPair})`}
                        >
                          <span>{cell.displayText}</span>
                          {activeMode === "corr60d" && !isSelected && cell.hasHighCorrOverlap && (
                            <span className="text-[8px] font-bold text-[var(--semantic-warn)]">
                              ≥0.75
                            </span>
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedEntry && (
          <div className="space-y-3 rounded-[6px] border border-[var(--accent-phi)]/40 bg-secondary/25 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CurrencyPairFlag symbol={selectedEntry.pair} size="md" />
                <span className="font-mono-num text-sm font-semibold text-foreground">
                  {selectedEntry.pair}
                </span>
                <Badge
                  variant={
                    selectedEntry.macro_score > 0
                      ? "profit"
                      : selectedEntry.macro_score < 0
                        ? "loss"
                        : "secondary"
                  }
                >
                  {isId ? "Skor" : "Score"} {fmtSigned(selectedEntry.macro_score, 1)}
                </Badge>
                <Badge variant={selectedIsCalibrated ? "phi" : "warn"}>
                  {selectedIsCalibrated
                    ? isId
                      ? "Terkalibrasi PIT"
                      : "PIT Calibrated"
                    : isId
                      ? "Tampilan Saja (RQ-09)"
                      : "Display Only (RQ-09)"}
                </Badge>
              </div>
              <Button
                variant="phi"
                size="xs"
                onClick={() => openAssetDeepDive(selectedEntry.pair)}
                className="min-h-[36px] gap-1 sm:min-h-7"
              >
                <span>{isId ? "Buka di IMPACT" : "Open in IMPACT"}</span>
                <ArrowRight size={11} />
              </Button>
            </div>

            <div className="font-mono-num grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-[4px] border border-border bg-card/85 p-2">
                <div className="text-[9px] text-[var(--ink-muted)] uppercase">2Y Spread</div>
                <div className="font-semibold text-foreground">
                  {fmtSigned(selectedEntry.yield_2y_spread_bp, 0, " bp")}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-card/85 p-2">
                <div className="text-[9px] text-[var(--ink-muted)] uppercase">Carry / Vol</div>
                <div className="font-semibold text-foreground">
                  {fmtSigned(selectedEntry.carry_to_vol, 2)}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-card/85 p-2">
                <div className="text-[9px] text-[var(--ink-muted)] uppercase">Today / 5D</div>
                <div className="font-semibold text-foreground">
                  {fmtSigned(selectedEntry.ret_today_live_pct, 2, "%")} /{" "}
                  {fmtSigned(selectedEntry.ret_5d_pct, 2, "%")}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-card/85 p-2">
                <div className="text-[9px] text-[var(--ink-muted)] uppercase">20D RV Ann</div>
                <div className="font-semibold text-foreground">
                  {isNum(selectedEntry.rv_20d_ann_pct) ? `${selectedEntry.rv_20d_ann_pct.toFixed(1)}%` : "—"}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-card/85 p-2">
                <div className="text-[9px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Korelasi ≥ 0.75" : "Peers ≥ 0.75"}
                </div>
                <div className="font-semibold text-foreground">
                  {selectedEntry.high_corr_peers.length > 0
                    ? selectedEntry.high_corr_peers
                        .slice(0, 2)
                        .map((p) => `${p.symbol} (${fmtSigned(p.corr_60d, 2)})`)
                        .join(", ")
                    : "—"}
                </div>
              </div>
            </div>

            {factorRows.length > 0 && (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                {factorRows.map((f) => {
                  const diffVal =
                    isNum(f.base) && isNum(f.quote) ? Number((f.base - f.quote).toFixed(1)) : null
                  return (
                    <div
                      key={f.label}
                      className="rounded-[4px] border border-border bg-card/75 px-2 py-1.5"
                    >
                      <div className="truncate text-[9px] text-[var(--ink-muted)]">{f.label}</div>
                      <div
                        className="font-mono-num text-[11px] font-semibold"
                        style={{
                          color: isNum(diffVal)
                            ? diffVal > 0
                              ? "var(--semantic-profit)"
                              : diffVal < 0
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                            : "var(--ink-muted)"
                        }}
                      >
                        {fmtSigned(diffVal, 1)}
                      </div>
                      {isQuant && (
                        <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                          {selectedEntry.base} {fmtSigned(f.base, 0)} · {selectedEntry.quote}{" "}
                          {fmtSigned(f.quote, 0)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
