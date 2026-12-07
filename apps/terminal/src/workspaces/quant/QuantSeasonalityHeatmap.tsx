import { GridFour } from "@phosphor-icons/react"
import type { QuantSeasonalityBundle, QuantSeasonalityWindowKey } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ASSET_SHORT_NAMES, formatSignedPct, getHeatmapCellStyle } from "./quantUiHelpers"

export interface QuantSeasonalityHeatmapProps {
  readonly bundle: QuantSeasonalityBundle
  readonly assetSymbols: readonly string[]
  readonly activeSymbol: string
  readonly windowKey: QuantSeasonalityWindowKey
  readonly monthHeaders: readonly string[]
  readonly currentMonthIdx: number
  readonly theme: "dark" | "light"
  readonly isId: boolean
  readonly onSelectAsset: (symbol: string) => void
}

export function QuantSeasonalityHeatmap({
  bundle,
  assetSymbols,
  activeSymbol,
  windowKey,
  monthHeaders,
  currentMonthIdx,
  theme,
  isId,
  onSelectAsset
}: QuantSeasonalityHeatmapProps) {
  return (
    <Card>
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2 text-sm">
            <GridFour size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? `Heatmap Bulanan 12 Bulan × ${assetSymbols.length} Aset (${windowKey})`
                : `12-Month × ${assetSymbols.length}-Asset Monthly Heatmap (${windowKey})`}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Klik baris aset mana saja untuk menyorot grafik jalur YTD dan kuartalan. Kolom berbingkai emas menunjukkan bulan berjalan."
              : "Click any asset row to focus its YTD trajectory and quarterly breakdown. Gold-highlighted column marks the current calendar month."}
          </CardDescription>
        </div>
        <Badge variant="outline" className="font-mono-num text-[10px]">
          {isId ? "Median % · Win Rate %" : "Median % · Win Rate %"}
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-separate border-spacing-0.5 text-[10px]">
            <thead>
              <tr className="font-mono-num text-[var(--ink-muted)]">
                <th className="sticky left-0 z-10 bg-card px-2 py-1.5 text-left font-semibold">
                  {isId ? "Aset" : "Asset"}
                </th>
                <th className="px-1.5 py-1.5 text-right font-semibold">nY</th>
                {monthHeaders.map((mLabel, idx) => {
                  const isCurr = idx + 1 === currentMonthIdx
                  return (
                    <th
                      key={mLabel}
                      className={cn(
                        "rounded-[3px] px-1.5 py-1.5 text-center font-semibold",
                        isCurr && "bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      )}
                    >
                      {mLabel}
                    </th>
                  )
                })}
                <th className="px-2 py-1.5 text-right font-semibold">YTD</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {assetSymbols.map((sym) => {
                const entry = bundle.assets[sym]
                if (!entry) return null
                const slice = entry.windows[windowKey]
                const isActiveRow = activeSymbol === sym
                return (
                  <tr
                    key={sym}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectAsset(sym)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        onSelectAsset(sym)
                      }
                    }}
                    className={cn(
                      "cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]",
                      isActiveRow && "bg-[var(--accent-phi-soft)]/25"
                    )}
                  >
                    <td
                      className={cn(
                        "sticky left-0 z-10 bg-card px-2 py-1.5 font-semibold whitespace-nowrap",
                        isActiveRow
                          ? "text-[var(--accent-phi)]"
                          : "text-foreground hover:text-[var(--accent-phi)]"
                      )}
                    >
                      <div>{sym}</div>
                      <div className="text-[9px] font-normal text-[var(--ink-muted)]">
                        {ASSET_SHORT_NAMES[sym] ?? entry.name}
                      </div>
                    </td>
                    <td className="px-1.5 py-1.5 text-right text-[10px] whitespace-nowrap text-[var(--ink-muted)]">
                      {slice?.nYears ?? 0}Y
                    </td>
                    {monthHeaders.map((mLabel, idx) => {
                      const mObj = slice?.months.find((m) => m.month === idx + 1)
                      const med = mObj?.medianPct ?? null
                      const wr = mObj?.winRatePct ?? null
                      const isCurr = idx + 1 === currentMonthIdx
                      const style = getHeatmapCellStyle(med, theme, 4.5)
                      return (
                        <td
                          key={`${sym}-${mLabel}`}
                          title={`${sym} ${mLabel}: Median ${formatSignedPct(med, 2)}, Win Rate ${wr !== null ? `${formatNumber(wr, 0)}%` : "—"} (n=${mObj?.nYears ?? 0})`}
                          className={cn(
                            "rounded-[3px] px-1 py-1 text-center",
                            isCurr && "ring-1 ring-[var(--accent-phi)]"
                          )}
                          style={style}
                        >
                          <div className="font-semibold">
                            {formatSignedPct(med, 1)}
                          </div>
                          <div className="text-[9px] opacity-80">
                            {wr !== null ? `${formatNumber(wr, 0)}%` : ""}
                          </div>
                        </td>
                      )
                    })}
                    <td
                      className="px-2 py-1.5 text-right font-semibold whitespace-nowrap"
                      style={{
                        color:
                          entry.ytdCurrentPct === null
                            ? "var(--ink-muted)"
                            : entry.ytdCurrentPct > 0
                              ? "var(--semantic-profit)"
                              : entry.ytdCurrentPct < 0
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                      }}
                    >
                      {formatSignedPct(entry.ytdCurrentPct, 1)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
