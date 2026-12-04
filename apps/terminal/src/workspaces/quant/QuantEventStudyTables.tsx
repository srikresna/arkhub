import { QUANT_CORE_ASSETS } from "@phark/shared"
import type { QuantEventBucketSlice, QuantEventRecentPrint } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { getQuadrantBadgeVariant } from "./quantUiHelpers"

export interface QuantEventStudyTablesProps {
  readonly eventType: string
  readonly activeSlice: QuantEventBucketSlice | null
  readonly recentPrints: readonly QuantEventRecentPrint[]
  readonly isId: boolean
  readonly onOpenAssetDeepDive: (symbol: string) => void
}

export function QuantEventStudyTables({
  eventType,
  activeSlice,
  recentPrints,
  isId,
  onOpenAssetDeepDive
}: QuantEventStudyTablesProps) {
  return (
    <>
      {activeSlice && Object.keys(activeSlice.assets).length > 0 && (
        <div className="overflow-x-auto rounded-[6px] border border-border">
          <table className="w-full min-w-[700px] border-collapse text-xs">
            <thead>
              <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                <th className="px-3 py-2 text-left">{isId ? "Aset" : "Asset"}</th>
                <th className="px-2 py-2 text-right">D0 Med</th>
                <th className="px-2 py-2 text-right">D0 Hit%</th>
                <th className="px-2 py-2 text-right">D+1 Med</th>
                <th className="px-2 py-2 text-right">D+1 Hit%</th>
                <th className="px-2 py-2 text-right">D+5 Med</th>
                <th className="px-2 py-2 text-right">D+5 IQR</th>
                <th className="px-3 py-2 text-right">D+5 Hit%</th>
              </tr>
            </thead>
            <tbody className="font-mono-num divide-y divide-border/60">
              {QUANT_CORE_ASSETS.filter((sym) => Boolean(activeSlice.assets[sym])).map((sym) => {
                const row = activeSlice.assets[sym]!
                return (
                  <tr key={sym} className="hover:bg-secondary/35">
                    <td className="px-3 py-1.5 font-semibold text-foreground">
                      <button
                        type="button"
                        onClick={() => onOpenAssetDeepDive(sym)}
                        className="cursor-pointer hover:text-[var(--accent-phi)] hover:underline"
                      >
                        {sym}
                      </button>
                    </td>
                    {(["D0", "D+1"] as const)
                      .map((h) => {
                        const st = row[h]
                        return (
                          <td key={`${sym}-${h}-med`} className="px-2 py-1.5 text-right" colSpan={1}>
                            <span
                              style={{
                                color:
                                  st.median !== null
                                    ? st.median >= 0
                                      ? "var(--semantic-profit)"
                                      : "var(--semantic-loss)"
                                    : "var(--ink-muted)"
                              }}
                            >
                              {st.median !== null ? `${formatSigned(st.median, 2)}%` : "—"}
                            </span>
                          </td>
                        )
                      })
                      .flatMap((medCell, idx) => {
                        const h = idx === 0 ? "D0" : "D+1"
                        const st = row[h]
                        return [
                          medCell,
                          <td
                            key={`${sym}-${h}-hit`}
                            className="px-2 py-1.5 text-right text-[var(--ink-secondary)]"
                          >
                            {st.hitRate !== null ? `${formatNumber(st.hitRate, 0)}%` : "—"}
                          </td>
                        ]
                      })}
                    <td
                      className="px-2 py-1.5 text-right font-semibold"
                      style={{
                        color:
                          row["D+5"].median !== null
                            ? row["D+5"].median >= 0
                              ? "var(--semantic-profit)"
                              : "var(--semantic-loss)"
                            : "var(--ink-muted)"
                      }}
                    >
                      {row["D+5"].median !== null ? `${formatSigned(row["D+5"].median, 2)}%` : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                      {row["D+5"].iqr !== null ? `${formatNumber(row["D+5"].iqr, 2)}%` : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-right text-foreground">
                      {row["D+5"].hitRate !== null ? `${formatNumber(row["D+5"].hitRate, 0)}%` : "—"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="space-y-2">
        <div className="text-xs font-semibold text-foreground">
          {isId ? `Rilis Terbaru (${eventType})` : `Recent Releases (${eventType})`}
        </div>
        {recentPrints.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-border bg-secondary/25 px-3 py-4 text-center text-xs text-[var(--ink-muted)]">
            {isId ? "Tidak ada rilis terbaru yang cocok dengan filter." : "No recent releases match the active filter."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[6px] border border-border">
            <table className="w-full min-w-[780px] border-collapse text-xs">
              <thead>
                <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-2 text-left">{isId ? "Tanggal" : "Date"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Aktual" : "Actual"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Konsensus" : "Cons."}</th>
                  <th className="px-2 py-2 text-right">Z</th>
                  <th className="px-2 py-2 text-left">{isId ? "Kuadran" : "Quadrant"}</th>
                  <th className="px-2 py-2 text-left">JK Shock</th>
                  <th className="px-2 py-2 text-right">ES1 D0</th>
                  <th className="px-2 py-2 text-right">XAU D0</th>
                  <th className="px-2 py-2 text-right">DXY D0</th>
                  <th className="px-2.5 py-2 text-right">BTC D+5</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                {recentPrints.slice(0, 12).map((pr) => {
                  const es0 = pr.returns.ES1?.d0 ?? null
                  const xau0 = pr.returns.XAUUSD?.d0 ?? null
                  const dxy0 = pr.returns.DXY?.d0 ?? null
                  const btc5 = pr.returns.BTCUSD?.d5 ?? null
                  return (
                    <tr key={`${pr.date}-${pr.indicatorKey}`} className="hover:bg-secondary/35">
                      <td className="px-2.5 py-1.5 font-medium text-foreground">{pr.date}</td>
                      <td className="px-2 py-1.5 text-right text-foreground">
                        {pr.actual !== null ? formatNumber(pr.actual, 2) : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                        {pr.consensus !== null ? formatNumber(pr.consensus, 2) : "—"}
                      </td>
                      <td
                        className="px-2 py-1.5 text-right font-semibold"
                        style={{
                          color:
                            pr.surpriseZ > 1
                              ? "var(--semantic-profit)"
                              : pr.surpriseZ < -1
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                        }}
                      >
                        {formatSigned(pr.surpriseZ, 2)}σ
                      </td>
                      <td className="px-2 py-1.5">
                        <Badge variant={getQuadrantBadgeVariant(pr.quadrant)}>{pr.quadrant}</Badge>
                      </td>
                      <td className="px-2 py-1.5">
                        <Badge
                          variant={
                            pr.jkGroup === "PURE_MONETARY"
                              ? "loss"
                              : pr.jkGroup === "CB_INFO"
                                ? "profit"
                                : "secondary"
                          }
                        >
                          {pr.jkGroup === "PURE_MONETARY"
                            ? "MP"
                            : pr.jkGroup === "CB_INFO"
                              ? "CBI"
                              : "QUIET"}
                        </Badge>
                      </td>
                      {[es0, xau0, dxy0, btc5].map((val, idx) => (
                        <td
                          key={idx}
                          className="px-2 py-1.5 text-right"
                          style={{
                            color:
                              val !== null
                                ? val >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                          }}
                        >
                          {val !== null ? `${formatSigned(val, 2)}%` : "—"}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
