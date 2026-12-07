import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { ArrowsLeftRight, ChartBar } from "@phosphor-icons/react"
import type { WatchQuantCorrelationResponse } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  getNeutralDivergingCellStyle,
  humanizeMacroLabel,
  MACRO_FACTOR_SHORT_LABELS
} from "./quantUiHelpers"

export interface QuantMacroBetaSpilloverProps {
  readonly corrData: WatchQuantCorrelationResponse
  readonly selectedPair: { readonly seriesA: string; readonly seriesB: string }
  readonly theme: "dark" | "light"
  readonly isId: boolean
  readonly onSelectPair: (pair: { readonly seriesA: string; readonly seriesB: string }) => void
}

export function QuantMacroBetaSpillover({
  corrData,
  selectedPair,
  theme,
  isId,
  onSelectPair
}: QuantMacroBetaSpilloverProps) {
  const [betaMode, setBetaMode] = useState<"macro" | "inst_stress">("macro")

  const hasInstStressBetas = Boolean(
    corrData.instStressBetas && corrData.instStressBetas.factors.length > 0
  )
  const activeBetaBlock =
    betaMode === "inst_stress" && corrData.instStressBetas
      ? corrData.instStressBetas
      : corrData.macroBetas

  const transmitterColor = theme === "light" ? "#0369a1" : "#38bdf8"
  const receiverColor = theme === "light" ? "#7e22ce" : "#c084fc"

  const spilloverBars = useMemo(
    () =>
      corrData.spillover.hubs.map((hub) => ({
        hub,
        hubLabel: humanizeMacroLabel(hub),
        to: corrData.spillover.to[hub] ?? 0,
        from: corrData.spillover.from[hub] ?? 0,
        net: corrData.spillover.net[hub] ?? 0
      })),
    [corrData]
  )

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Card className="min-w-0 xl:col-span-7">
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <ChartBar size={16} className="text-[var(--accent-phi)]" />
              <span>
                {betaMode === "inst_stress"
                  ? isId
                    ? `Tabel Beta Stres Institusi 14×${activeBetaBlock.factors.length} (${activeBetaBlock.windowDays}D)`
                    : `14×${activeBetaBlock.factors.length} Institutional Stress Beta Matrix (${activeBetaBlock.windowDays}D)`
                  : isId
                    ? `Tabel Beta Faktor Makro 14×${activeBetaBlock.factors.length} (${activeBetaBlock.windowDays}D)`
                    : `14×${activeBetaBlock.factors.length} Macro-Factor Rolling Beta Matrix (${activeBetaBlock.windowDays}D)`}
              </span>
            </CardTitle>
            <CardDescription>
              {betaMode === "inst_stress"
                ? isId
                  ? "Sensitivitas OLS harian terhadap 6 faktor stres institusi (OFR FSI, VVIX, COR1M, MOVE, Baa−Aaa, BTC DVOL)."
                  : "Rolling OLS sensitivities to the 6 institutional stress factors (OFR FSI, VVIX, COR1M, MOVE, Baa−Aaa, BTC DVOL)."
                : isId
                  ? "Sensitivitas OLS harian tiap aset terhadap 8 pendorong makro utama beserta nilai R²."
                  : "Rolling OLS sensitivities of each asset to the 8 macro risk factors with explanatory R²."}
            </CardDescription>
          </div>
          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => setBetaMode("macro")}
              className={cn(
                "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[10px] font-medium transition-colors",
                betaMode === "macro"
                  ? "bg-card text-[var(--accent-phi)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {isId ? "Faktor Makro (8)" : "Macro Factors (8)"}
            </button>
            <button
              type="button"
              onClick={() => setBetaMode("inst_stress")}
              className={cn(
                "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[10px] font-medium transition-colors",
                betaMode === "inst_stress"
                  ? "bg-card text-[var(--accent-phi)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {isId ? "Stres Institusi (6)" : "Institutional Stress (6)"}
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {betaMode === "inst_stress" && !hasInstStressBetas ? (
            <div className="rounded-[6px] border border-dashed border-border bg-secondary/25 px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Matriks beta stres institusi (OFR FSI, VVIX, COR1M, MOVE, Baa−Aaa, BTC DVOL) menunggu sinkronisasi server."
                : "Institutional stress beta matrix (OFR FSI, VVIX, COR1M, MOVE, Baa−Aaa, BTC DVOL) awaiting server sync."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-separate border-spacing-0.5 text-[10px]">
                <thead>
                  <tr className="font-mono-num text-[var(--ink-muted)]">
                    <th className="sticky left-0 z-10 bg-card px-2 py-1 text-left font-semibold">
                      {isId ? "Aset" : "Asset"}
                    </th>
                    {activeBetaBlock.factors.map((fac) => (
                      <th key={fac} className="px-1.5 py-1 text-center font-semibold">
                        {MACRO_FACTOR_SHORT_LABELS[fac] ?? fac}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono-num">
                  {corrData.assets.map((sym, rIdx) => (
                    <tr key={sym}>
                      <td className="sticky left-0 z-10 bg-card px-2 py-1 font-semibold text-foreground">
                        {sym}
                      </td>
                      {activeBetaBlock.factors.map((fac, cIdx) => {
                        const cell = activeBetaBlock.cells[rIdx]?.[cIdx]
                        const beta = cell?.beta ?? null
                        const r2 = cell?.r2 ?? null
                        const style = getNeutralDivergingCellStyle(beta, theme, 2.5)
                        const isSame = sym === fac
                        const isSelectedMacro =
                          !isSame &&
                          ((selectedPair.seriesA === fac && selectedPair.seriesB === sym) ||
                            (selectedPair.seriesA === sym && selectedPair.seriesB === fac))
                        return (
                          <td
                            key={`${sym}-${fac}`}
                            role={!isSame ? "button" : undefined}
                            tabIndex={!isSame ? 0 : undefined}
                            title={`${sym} vs ${fac}: β=${beta !== null ? formatSigned(beta, 3) : "—"}, R²=${r2 !== null ? `${(r2 * 100).toFixed(1)}%` : "—"} (n=${cell?.n ?? 0})`}
                            onClick={() => {
                              if (!isSame) {
                                onSelectPair({ seriesA: fac, seriesB: sym })
                              }
                            }}
                            onKeyDown={(e) => {
                              if (!isSame && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault()
                                onSelectPair({ seriesA: fac, seriesB: sym })
                              }
                            }}
                            className={cn(
                              "rounded-[3px] px-1.5 py-1 text-center transition-all",
                              !isSame &&
                                "cursor-pointer hover:ring-1 hover:ring-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]",
                              isSelectedMacro && "ring-2 ring-[var(--accent-phi)]"
                            )}
                            style={style}
                          >
                            <div className="font-semibold">
                              {beta !== null ? formatSigned(beta, 2) : "—"}
                            </div>
                            <div className="text-[9px] opacity-75">
                              {r2 !== null ? `R² ${(r2 * 100).toFixed(0)}%` : ""}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0 xl:col-span-5">
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <ArrowsLeftRight size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId ? "Penularan Terarah 8 Hub (" : ""}
                <GlossaryTerm termKey="diebold_yilmaz_spillover" label="Diebold–Yilmaz" />
                {isId ? ")" : " 8-Hub Directional Spillover"}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Mengukur sumber pemancar (Net > 0) dan penerima guncangan (Net < 0) antar 8 hub makro inti."
                : "Identifies net shock transmitters (Net > 0) versus receivers (Net < 0) across the 8 core macro hubs."}
            </CardDescription>
          </div>
          <Badge variant="phi">
            TCI {corrData.spillover.tci !== null ? `${formatNumber(corrData.spillover.tci, 1)}%` : "—"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[5px] border border-border bg-secondary/35 p-2">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Pemancar Terbesar" : "Top Transmitter"}
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color: corrData.spillover.topTransmitter ? transmitterColor : "var(--ink-muted)"
                }}
              >
                {corrData.spillover.topTransmitter
                  ? `${humanizeMacroLabel(corrData.spillover.topTransmitter.hub)} (${formatSigned(corrData.spillover.topTransmitter.net, 1)}%)`
                  : "—"}
              </div>
            </div>
            <div className="rounded-[5px] border border-border bg-secondary/35 p-2">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Penerima Terbesar" : "Top Receiver"}
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color: corrData.spillover.topReceiver ? receiverColor : "var(--ink-muted)"
                }}
              >
                {corrData.spillover.topReceiver
                  ? `${humanizeMacroLabel(corrData.spillover.topReceiver.hub)} (${formatSigned(corrData.spillover.topReceiver.net, 1)}%)`
                  : "—"}
              </div>
            </div>
          </div>

          <div className="max-w-full overflow-x-auto">
            <div className="h-52 min-w-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={spilloverBars} margin={{ top: 6, right: 8, left: -12, bottom: 20 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="hubLabel"
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    height={44}
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  />
                  <YAxis
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(v) =>
                          typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)
                        }
                      />
                    }
                    cursor={RECHARTS_BAR_CURSOR}
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Bar dataKey="net" name={isId ? "Spillover Bersih (%)" : "Net Spillover (%)"} isAnimationActive={false}>
                    {spilloverBars.map((entry) => (
                      <Cell
                        key={entry.hub}
                        fill={
                          entry.net > 0
                            ? transmitterColor
                            : entry.net < 0
                              ? receiverColor
                              : "var(--ink-muted)"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[280px] border-collapse text-xs">
              <thead>
                <tr className="font-mono-num border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="py-1 text-left">Hub</th>
                  <th className="py-1 text-right">To %</th>
                  <th className="py-1 text-right">From %</th>
                  <th className="py-1 text-right">Net %</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                {spilloverBars.map((row) => (
                  <tr key={row.hub}>
                    <td className="py-1 font-semibold whitespace-nowrap text-foreground">{row.hubLabel}</td>
                    <td className="py-1 text-right text-[var(--ink-secondary)]">
                      {formatNumber(row.to, 1)}%
                    </td>
                    <td className="py-1 text-right text-[var(--ink-secondary)]">
                      {formatNumber(row.from, 1)}%
                    </td>
                    <td
                      className="py-1 text-right font-semibold"
                      style={{
                        color:
                          row.net > 0
                            ? transmitterColor
                            : row.net < 0
                              ? receiverColor
                              : "var(--ink-muted)"
                      }}
                    >
                      {formatSigned(row.net, 1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
