import type { QuantEventBucketSlice, QuantEventRecentPrint } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import {
  getQuadrantBadgeVariant,
  orderQuantAssets,
  resolveEventStudyAssetAction
} from "./quantUiHelpers"

export interface QuantEventStudyTablesProps {
  readonly eventType: string
  readonly activeSlice: QuantEventBucketSlice | null
  readonly recentPrints: readonly QuantEventRecentPrint[]
  readonly isId: boolean
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
}

export function QuantEventStudyTables({
  eventType,
  activeSlice,
  recentPrints,
  isId,
  onOpenAssetDeepDive,
  onOpenSeriesProvenance
}: QuantEventStudyTablesProps) {
  return (
    <>
      {activeSlice && Object.keys(activeSlice.assets ?? {}).length > 0 && (
        <div className="overflow-x-auto rounded-[6px] border border-border">
          <table className="w-full min-w-[700px] border-collapse text-xs">
            <thead>
              <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                <th className="px-3 py-2 text-left">{isId ? "Aset" : "Asset"}</th>
                <th className="px-2 py-2 text-right">n (D0/D+5)</th>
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
              {orderQuantAssets(Object.keys(activeSlice.assets ?? {}))
                .filter((sym) => Boolean(activeSlice.assets?.[sym]))
                .map((sym) => {
                const row = activeSlice.assets?.[sym]
                const d0N = row?.["D0"]?.n ?? 0
                const d5 = row?.["D+5"]
                const d5N = d5?.n ?? 0
                const lowCellN = d0N < 5 || d5N < 5
                const d5Med = typeof d5?.median === "number" && Number.isFinite(d5.median) ? d5.median : null
                const d5Iqr = typeof d5?.iqr === "number" && Number.isFinite(d5.iqr) ? d5.iqr : null
                const d5Hit = typeof d5?.hitRate === "number" && Number.isFinite(d5.hitRate) ? d5.hitRate : null
                const assetAction = resolveEventStudyAssetAction(sym)
                return (
                  <tr key={sym} className="hover:bg-secondary/35">
                    <td className="px-3 py-1.5 font-semibold text-foreground">
                      {assetAction.kind === "deep_dive" ? (
                        <button
                          type="button"
                          data-impact-symbol={assetAction.symbol}
                          onClick={() => onOpenAssetDeepDive(assetAction.symbol)}
                          className="cursor-pointer hover:text-[var(--accent-phi)] hover:underline"
                        >
                          {sym}
                        </button>
                      ) : onOpenSeriesProvenance ? (
                        <button
                          type="button"
                          data-provenance-series={assetAction.seriesId}
                          title={
                            isId
                              ? `Buka riwayat seri ${assetAction.seriesId}`
                              : `Open ${assetAction.seriesId} series provenance`
                          }
                          onClick={() => onOpenSeriesProvenance(assetAction.seriesId)}
                          className="cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--accent-phi)] hover:underline"
                        >
                          {sym}
                        </button>
                      ) : (
                        <span
                          className="text-[var(--ink-secondary)]"
                          title={isId ? "ETF non-matriks IMPACT" : "Non-IMPACT ETF proxy"}
                        >
                          {sym}
                        </span>
                      )}
                    </td>
                    <td
                      className="px-2 py-1.5 text-right text-[10px] whitespace-nowrap"
                      style={{
                        color: lowCellN ? "var(--semantic-warn)" : "var(--ink-secondary)"
                      }}
                    >
                      {d0N}/{d5N}
                    </td>
                    {(["D0", "D+1"] as const)
                      .map((h) => {
                        const st = row?.[h]
                        const med = typeof st?.median === "number" && Number.isFinite(st.median) ? st.median : null
                        return (
                          <td
                            key={`${sym}-${h}-med`}
                            className="px-2 py-1.5 text-right"
                            title={`${sym} ${h}: n=${st?.n ?? 0}`}
                            colSpan={1}
                          >
                            <span
                              style={{
                                color:
                                  med === null
                                    ? "var(--ink-muted)"
                                    : med > 0
                                      ? "var(--semantic-profit)"
                                      : med < 0
                                        ? "var(--semantic-loss)"
                                        : "var(--ink-secondary)"
                              }}
                            >
                              {med !== null ? `${formatSigned(med, 2)}%` : "—"}
                            </span>
                          </td>
                        )
                      })
                      .flatMap((medCell, idx) => {
                        const h = idx === 0 ? "D0" : "D+1"
                        const st = row?.[h]
                        const hit = typeof st?.hitRate === "number" && Number.isFinite(st.hitRate) ? st.hitRate : null
                        return [
                          medCell,
                          <td
                            key={`${sym}-${h}-hit`}
                            className="px-2 py-1.5 text-right text-[var(--ink-secondary)]"
                          >
                            {hit !== null ? `${formatNumber(hit, 0)}%` : "—"}
                          </td>
                        ]
                      })}
                    <td
                      className="px-2 py-1.5 text-right font-semibold"
                      style={{
                        color:
                          d5Med === null
                            ? "var(--ink-muted)"
                            : d5Med > 0
                              ? "var(--semantic-profit)"
                              : d5Med < 0
                                ? "var(--semantic-loss)"
                                : "var(--ink-secondary)"
                      }}
                    >
                      {d5Med !== null ? `${formatSigned(d5Med, 2)}%` : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                      {d5Iqr !== null ? `${formatNumber(d5Iqr, 2)}%` : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-right text-foreground">
                      {d5Hit !== null ? `${formatNumber(d5Hit, 0)}%` : "—"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-foreground">
            {isId ? `Rilis Terbaru (${eventType})` : `Recent Releases (${eventType})`}
          </div>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId
              ? "+σ = di atas konsensus (dampak bergantung jenis rilis)"
              : "+σ = above consensus (direction is release-dependent)"}
          </span>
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
                  const es0 = pr.returns?.ES1?.d0 ?? null
                  const xau0 = pr.returns?.XAUUSD?.d0 ?? null
                  const dxy0 = pr.returns?.DXY?.d0 ?? null
                  const btc5 = pr.returns?.BTCUSD?.d5 ?? null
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
                        title={
                          isId
                            ? "+σ berarti aktual di atas konsensus; −σ berarti di bawah konsensus"
                            : "+σ means actual printed above consensus; −σ means below consensus"
                        }
                        style={{
                          color:
                            !Number.isFinite(pr.surpriseZ) || pr.surpriseZ === 0
                              ? "var(--ink-muted)"
                              : Math.abs(pr.surpriseZ) >= 1
                                ? "var(--accent-phi)"
                                : "var(--ink-secondary)"
                        }}
                      >
                        {Number.isFinite(pr.surpriseZ) ? `${formatSigned(pr.surpriseZ, 2)}σ` : "—"}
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
                              val === null
                                ? "var(--ink-muted)"
                                : val > 0
                                  ? "var(--semantic-profit)"
                                  : val < 0
                                    ? "var(--semantic-loss)"
                                    : "var(--ink-secondary)"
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
