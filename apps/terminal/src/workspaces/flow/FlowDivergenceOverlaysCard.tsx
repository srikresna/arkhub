import { ChartBar, Info, Stack, UsersThree } from "@phosphor-icons/react"
import type {
  QuantBreadthDivergenceSignal,
  QuantDivergenceMarketOverlays,
  QuantF13EtfCrowdingEntry,
  QuantInsiderOpenBuySellSignal
} from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { formatCompactNumber } from "@/components/divergence/divergenceHelpers"

const F13_ETF_ORDER = ["SPY", "QQQ", "GLD", "TLT", "HYG"] as const

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function f13StateMeta(
  state: string,
  isId: boolean,
  pcr?: number | null
): { readonly label: string; readonly variant: "profit" | "loss" | "warn" | "secondary" } {
  if (state === "BEARISH_HEDGED") {
    return { label: isId ? "Hedge Bearish" : "Bearish Hedged", variant: "loss" }
  }
  if (state === "BULLISH_CROWDED" || (isFiniteNum(pcr) && pcr <= 0.65)) {
    return { label: isId ? "Call Padat (Waspada)" : "Crowded Calls (Cautious)", variant: "warn" }
  }
  return { label: isId ? "Seimbang" : "Balanced", variant: "secondary" }
}

function insiderStateMeta(
  state: string,
  isId: boolean
): { readonly label: string; readonly variant: "profit" | "loss" | "secondary" } {
  if (state === "ACCUMULATION") {
    return { label: isId ? "Akumulasi" : "Accumulation", variant: "profit" }
  }
  if (state === "DISTRIBUTION") {
    return { label: isId ? "Distribusi" : "Distribution", variant: "loss" }
  }
  return { label: isId ? "Netral" : "Neutral", variant: "secondary" }
}

function breadthStateMeta(
  state: string,
  isId: boolean
): { readonly label: string; readonly variant: "profit" | "warn" | "secondary" } {
  if (state === "BROAD_ROTATION") {
    return { label: isId ? "Rotasi Luas" : "Broad Rotation", variant: "profit" }
  }
  if (state === "MEGACAP_NARROW") {
    return { label: isId ? "Sempit Megacap" : "Megacap Narrow", variant: "warn" }
  }
  return { label: isId ? "Seimbang" : "Balanced", variant: "secondary" }
}

function InsiderBuySellCard({
  signal,
  isId
}: {
  readonly signal: QuantInsiderOpenBuySellSignal
  readonly isId: boolean
}) {
  const meta = insiderStateMeta(signal.state, isId)
  return (
    <div className="flex flex-col justify-between gap-2.5 rounded-[6px] border border-border bg-secondary/25 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <UsersThree size={14} className="shrink-0 text-[var(--accent-phi)]" />
          <div>
            <div className="text-xs font-semibold text-foreground">
              {isId ? "Rasio Beli/Jual Insider Pasar Terbuka" : "Open-Market Insider Buy/Sell Ratio"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              SEC <GlossaryTerm termKey="sec_insider" label="Form 4" /> (P/S) · {signal.asOf}
            </div>
          </div>
        </div>
        <Badge variant={meta.variant} className="text-[9px]">
          {meta.label}
        </Badge>
      </div>

      <div className="font-mono-num grid grid-cols-3 gap-2">
        <div className="rounded-[4px] border border-border bg-card/80 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">P/S Ratio</div>
          <div className="mt-0.5 text-base font-semibold text-foreground">
            {formatNumber(signal.ratio, 3)}x
          </div>
        </div>
        <div className="rounded-[4px] border border-border bg-card/80 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Skor Inst." : "Inst. Score"}
          </div>
          <div
            className="mt-0.5 text-base font-semibold"
            style={{
              color:
                signal.score >= 20
                  ? "var(--semantic-profit)"
                  : signal.score <= -20
                    ? "var(--semantic-loss)"
                    : "var(--ink-primary)"
            }}
          >
            {formatSigned(signal.score, 1)}
          </div>
        </div>
        <div className="rounded-[4px] border border-border bg-card/80 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "Beli / Jual" : "Buys / Sells"}
          </div>
          <div className="mt-0.5 text-xs font-semibold text-foreground">
            {isFiniteNum(signal.buyCount) || isFiniteNum(signal.sellCount)
              ? `${signal.buyCount ?? "—"} / ${signal.sellCount ?? "—"}`
              : isFiniteNum(signal.sampleSize)
                ? `n=${signal.sampleSize}`
                : "—"}
          </div>
        </div>
      </div>

      <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
        <span>
          {isFiniteNum(signal.buyUsd) && isFiniteNum(signal.sellUsd)
            ? `${isId ? "Nilai" : "Value"}: $${formatCompactNumber(signal.buyUsd)} / $${formatCompactNumber(signal.sellUsd)}`
            : `${isId ? "Sumber" : "Source"}: ${signal.source}`}
        </span>
        {isFiniteNum(signal.windowDays) && (
          <span>
            {signal.windowDays}D {isId ? "jendela" : "window"}
          </span>
        )}
      </div>
    </div>
  )
}

function BreadthDivergenceCard({
  signal,
  isId
}: {
  readonly signal: QuantBreadthDivergenceSignal
  readonly isId: boolean
}) {
  const meta = breadthStateMeta(signal.state, isId)
  return (
    <div className="flex flex-col justify-between gap-2.5 rounded-[6px] border border-border bg-secondary/25 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ChartBar size={14} className="shrink-0 text-[var(--accent-phi)]" />
          <div>
            <div className="text-xs font-semibold text-foreground">
              {isId ? "Divergensi Breadth S&P 500 vs NDX-100" : "SP500 vs NDX100 Breadth Divergence"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Rotasi luas vs konsentrasi megacap" : "Broad rotation vs megacap concentration"} ·{" "}
              {signal.asOf}
            </div>
          </div>
        </div>
        <Badge variant={meta.variant} className="text-[9px]">
          {meta.label}
        </Badge>
      </div>

      <div className="font-mono-num grid grid-cols-2 gap-2">
        <div className="rounded-[4px] border border-border bg-card/80 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "% Naik (Advancing)" : "% Advancing"}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-1 text-xs">
            <span className="text-[var(--ink-secondary)]">SP500</span>
            <strong className="text-foreground">{formatNumber(signal.sp500PctAdvancing, 1)}%</strong>
          </div>
          <div className="flex items-baseline justify-between gap-1 text-xs">
            <span className="text-[var(--ink-secondary)]">NDX100</span>
            <strong className="text-foreground">{formatNumber(signal.ndx100PctAdvancing, 1)}%</strong>
          </div>
          <div className="mt-1 border-t border-border/60 pt-1 text-[10px] text-[var(--ink-secondary)]">
            Spread:{" "}
            <strong className="text-foreground">
              {formatSigned(signal.pctAdvancingSpreadPp, 1)} pp
            </strong>
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-card/80 p-2">
          <div className="text-[9px] text-[var(--ink-muted)] uppercase">
            {isId ? "% Di Atas MA50" : "% Above 50-DMA"}
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-1 text-xs">
            <span className="text-[var(--ink-secondary)]">SP500</span>
            <strong className="text-foreground">
              {isFiniteNum(signal.sp500PctAboveMa50)
                ? `${formatNumber(signal.sp500PctAboveMa50, 1)}%`
                : "—"}
            </strong>
          </div>
          <div className="flex items-baseline justify-between gap-1 text-xs">
            <span className="text-[var(--ink-secondary)]">NDX100</span>
            <strong className="text-foreground">
              {isFiniteNum(signal.ndx100PctAboveMa50)
                ? `${formatNumber(signal.ndx100PctAboveMa50, 1)}%`
                : "—"}
            </strong>
          </div>
          <div className="mt-1 border-t border-border/60 pt-1 text-[10px] text-[var(--ink-secondary)]">
            Spread:{" "}
            <strong className="text-foreground">
              {isFiniteNum(signal.pctAboveMa50SpreadPp)
                ? `${formatSigned(signal.pctAboveMa50SpreadPp, 1)} pp`
                : "—"}
            </strong>
          </div>
        </div>
      </div>

      <div className="font-mono-num flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
        <span>{isId ? "Skor Rotasi (ES1 + / NQ1 −)" : "Rotation Score (ES1 + / NQ1 −)"}</span>
        <strong
          style={{
            color:
              signal.score >= 20
                ? "var(--semantic-profit)"
                : signal.score <= -20
                  ? "var(--semantic-warn)"
                  : "var(--ink-primary)"
          }}
        >
          {formatSigned(signal.score, 1)}
        </strong>
      </div>
    </div>
  )
}

export function FlowDivergenceOverlaysCard({
  overlays,
  isId
}: {
  readonly overlays: QuantDivergenceMarketOverlays | null | undefined
  readonly isId: boolean
}) {
  if (!overlays) return null

  const f13Map = overlays.f13EtfCrowding ?? null
  const f13Rows: readonly QuantF13EtfCrowdingEntry[] = f13Map
    ? [
        ...F13_ETF_ORDER.map((sym) => f13Map[sym]).filter(
          (row): row is QuantF13EtfCrowdingEntry => Boolean(row)
        ),
        ...Object.values(f13Map).filter(
          (row) => !F13_ETF_ORDER.includes(row.symbol as (typeof F13_ETF_ORDER)[number])
        )
      ]
    : []

  const insider = overlays.insiderOpenBuySell ?? null
  const breadth = overlays.breadthDivergence ?? null

  if (f13Rows.length === 0 && !insider && !breadth) return null

  const symbolStrip = f13Rows.map((row) => row.symbol).join(" · ")
  const etfCountLabel = isId
    ? `${f13Rows.length} ETF`
    : `${f13Rows.length} ${f13Rows.length === 1 ? "ETF" : "ETFs"}`

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Stack size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? "Overlay Pasar Institusional (13F ETF Crowding, Insider Form 4 & Breadth)"
                : "Institutional Market Overlays (13F ETF Crowding, Insider Form 4 & Breadth)"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Tiga konfirmasi lintas-pasar yang memperkaya skor institusional: kepadatan opsi 13F ETF utama, rasio beli/jual pasar terbuka eksekutif, dan divergensi breadth SP500 vs NDX100."
              : "Cross-market institutional confirmations feeding the divergence engine: quarterly 13F ETF put/call crowding, open-market insider P/S ratios, and SP500 vs NDX100 breadth rotation."}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {f13Rows.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Kepadatan " : ""}
                <GlossaryTerm termKey="f13_etf_crowding" label="13F" />{" "}
                {isId ? `ETF Utama (${symbolStrip})` : `Institutional ETF Crowding (${symbolStrip})`}
              </div>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {etfCountLabel}
              </span>
            </div>

            <div className="overflow-x-auto rounded-[6px] border border-border">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary/60 text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="px-3 py-2">ETF</th>
                    <th className="px-3 py-2 text-right">
                      <GlossaryTerm termKey="f13_etf_crowding" label="PCR" />
                    </th>
                    <th className="px-3 py-2 text-right">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            tabIndex={0}
                            className="inline-flex cursor-help items-center justify-end gap-1 underline decoration-dotted underline-offset-2 focus-visible:rounded-[2px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]"
                          >
                            <span>Δ P/C (%)</span>
                            <Info size={11} aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-[260px] text-[11px] normal-case">
                          {isId
                            ? "Perubahan rasio Put/Call 13F. Naik (+) berwarna merah karena proteksi Put (hedge bearish) bertambah; turun (−) berwarna hijau karena tekanan hedge mereda."
                            : "Quarterly change in 13F Put/Call ratio. Positive (+) is red because bearish Put hedging increased; negative (−) is green because hedging pressure eased."}
                        </TooltipContent>
                      </Tooltip>
                    </th>
                    <th className="px-3 py-2 text-right">Z-PCR</th>
                    <th className="px-3 py-2 text-right">{isId ? "Pemegang 13F" : "13F Holders"}</th>
                    <th className="px-3 py-2 text-right">{isId ? "Nilai 13F" : "13F Value"}</th>
                    <th className="px-3 py-2 text-right">{isId ? "Skor" : "Score"}</th>
                    <th className="px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-border/60">
                  {f13Rows.map((row) => {
                    const meta = f13StateMeta(row.state, isId, row.putCallRatio)
                    return (
                      <tr key={row.symbol} className="hover:bg-secondary/20">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-foreground">{row.symbol}</div>
                          <div className="text-[10px] text-[var(--ink-muted)]">
                            {row.asOf} · {row.nQuarters}Q
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-foreground">
                          {formatNumber(row.putCallRatio, 3)}
                        </td>
                        <td
                          className="px-3 py-2 text-right whitespace-nowrap"
                          style={{
                            color: isFiniteNum(row.putCallRatioChange)
                              ? row.putCallRatioChange > 0
                                ? "var(--semantic-loss)"
                                : row.putCallRatioChange < 0
                                  ? "var(--semantic-profit)"
                                  : "var(--ink-secondary)"
                              : "var(--ink-muted)"
                          }}
                        >
                          {isFiniteNum(row.putCallRatioChange)
                            ? `${formatSigned(row.putCallRatioChange, 2)}%`
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-[var(--ink-secondary)]">
                          {isFiniteNum(row.putCallZ) ? `${formatSigned(row.putCallZ, 2)}σ` : "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-foreground">
                          {isFiniteNum(row.investorsHolding)
                            ? row.investorsHolding.toLocaleString("en-US")
                            : "—"}
                          {isFiniteNum(row.investorsChange) && (
                            <span className="ml-1 text-[10px] text-[var(--ink-muted)]">
                              ({row.investorsChange >= 0 ? "+" : ""}
                              {row.investorsChange})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right text-[var(--ink-secondary)]">
                          {isFiniteNum(row.totalInvestedUsd)
                            ? `$${formatCompactNumber(row.totalInvestedUsd)}`
                            : "—"}
                        </td>
                        <td
                          className="px-3 py-2 text-right font-semibold"
                          style={{
                            color:
                              row.score >= 20
                                ? "var(--semantic-profit)"
                                : row.score <= -20
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-primary)"
                          }}
                        >
                          {formatSigned(row.score, 1)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Badge variant={meta.variant} className="text-[9px]">
                            {meta.label}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(insider || breadth) && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {insider && <InsiderBuySellCard signal={insider} isId={isId} />}
            {breadth && <BreadthDivergenceCard signal={breadth} isId={isId} />}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
