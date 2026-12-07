import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend
} from "recharts"
import type { ChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import {
  formatCmeProductLabel,
  type CvolHistoryPoint,
  type CvolSurfaceRow,
  type OptionsHistoryPoint,
  type OptionsSummaryRow
} from "./futuresFlowTypes"
import { humanizeFlowToken } from "./flowLabels"

interface FuturesOptionsCvolPanelsProps {
  readonly isId: boolean
  readonly palette: ChartPalette
  readonly optionsList: readonly OptionsSummaryRow[]
  readonly activeOpt: OptionsSummaryRow | null
  readonly activeOptHistory: readonly OptionsHistoryPoint[]
  readonly onSelectOpt: (code: string) => void
  readonly cvolList: readonly CvolSurfaceRow[]
  readonly cvolSymbols: readonly string[]
  readonly activeCvolSym: string
  readonly activeCvolHistory: readonly CvolHistoryPoint[]
  readonly onSelectCvolSym: (sym: string) => void
}

const INVERSE_CME_OPT_CODES: Readonly<
  Record<string, { readonly futures: string; readonly ccy: string; readonly spot: string }>
> = {
  JPU: { futures: "6J", ccy: "JPY", spot: "USDJPY" },
  CAU: { futures: "6C", ccy: "CAD", spot: "USDCAD" },
  CHU: { futures: "6S", ccy: "CHF", spot: "USDCHF" }
}

function isYieldVolCvol(cv: CvolSurfaceRow): boolean {
  const sym = cv.symbol.toUpperCase()
  return sym.endsWith("VY") || cv.label.toLowerCase().includes("yield")
}

export function FuturesOptionsCvolPanels({
  isId,
  palette,
  optionsList,
  activeOpt,
  activeOptHistory,
  onSelectOpt,
  cvolList,
  cvolSymbols,
  activeCvolSym,
  activeCvolHistory,
  onSelectCvolSym
}: FuturesOptionsCvolPanelsProps) {
  const inverseOpt = activeOpt ? (INVERSE_CME_OPT_CODES[activeOpt.product_code.toUpperCase()] ?? null) : null
  return (
    <div className="space-y-4">
      {activeOpt && activeOpt.top_strikes.length > 0 && (
        <FunnelPanel
          title={
            isId
              ? `Chart 3 · Dinding Options CME (Call vs Put OI · ${formatCmeProductLabel(activeOpt.product_code)})`
              : `Chart 3 · CME Options OI Walls (${formatCmeProductLabel(activeOpt.product_code)})`
          }
          stage="LOCAL"
          glossaryKey="cme_options_walls"
          beginnerSummary={
            isId
              ? "Call Wall (batang hijau tertinggi) sering menjadi resisten alami karena dealer hedging; Put Wall (batang merah tertinggi) sering menjadi bantalan support; Max Pain menandai titik magnet expiry."
              : "Tallest Call OI strike acts as a hedging resistance wall; tallest Put OI strike acts as a support cushion; Max Pain marks the expiry magnet."
          }
          headerRight={
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-[11px]" style={{ color: "var(--accent-phi)" }}>
                PCR{" "}
                {typeof activeOpt.pcr_oi === "number" && Number.isFinite(activeOpt.pcr_oi)
                  ? activeOpt.pcr_oi.toFixed(2)
                  : "—"}{" "}
                · Call Wall {activeOpt.call_wall ?? "—"} · Put Wall {activeOpt.put_wall ?? "—"}
                {activeOpt.max_pain !== null && activeOpt.max_pain !== undefined ? ` · MaxPain ${activeOpt.max_pain}` : ""}
              </span>
              {optionsList.length > 1 && (
                <select
                  value={activeOpt.product_code}
                  onChange={(e) => onSelectOpt(e.target.value)}
                  className="font-mono-num min-h-[36px] rounded-[4px] px-2 py-0.5 text-[10px] sm:min-h-7"
                  style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
                >
                  {optionsList.map((o) => (
                    <option key={o.product_code} value={o.product_code}>
                      {formatCmeProductLabel(o.product_code)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          }
        >
          {inverseOpt && (
            <div
              className="mb-3 flex flex-wrap items-center gap-2 rounded-[4px] border px-3 py-1.5 text-[11px]"
              style={{
                borderColor: "var(--semantic-warn)",
                background: "var(--semantic-warn-soft)",
                color: "var(--ink-primary)"
              }}
            >
              <span
                className="font-mono-num rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold uppercase"
                style={{ background: "var(--bg-surface)", color: "var(--semantic-warn)" }}
              >
                INVERSE QUOTE ({activeOpt.product_code} / {inverseOpt.spot})
              </span>
              <span style={{ color: "var(--ink-secondary)" }}>
                {isId
                  ? `Opsi ${activeOpt.product_code} berbasis futures ${inverseOpt.futures} (${inverseOpt.ccy} per USD, kebalikan dari spot ${inverseOpt.spot}). Call Wall ${activeOpt.product_code} bekerja sebagai support spot ${inverseOpt.spot}, sedangkan Put Wall bekerja sebagai resisten spot ${inverseOpt.spot}.`
                  : `${activeOpt.product_code} options settle on ${inverseOpt.futures} (${inverseOpt.ccy} per USD, inverse of spot ${inverseOpt.spot}). ${activeOpt.product_code} Call Wall maps to spot ${inverseOpt.spot} support, and Put Wall maps to spot ${inverseOpt.spot} resistance.`}
              </span>
            </div>
          )}
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[...activeOpt.top_strikes]} margin={{ left: 4, right: 12 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="strike" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="call_oi" name="Call OI" fill={palette.emerald} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="put_oi" name="Put OI" fill={palette.rose} radius={[2, 2, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {activeOptHistory.length >= 2 && (
            <div className="mt-4 border-t border-border/70 pt-3">
              <div className="font-mono-num mb-2 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                <span>
                  {isId
                    ? `Tren Put/Call Ratio & Total OI (${formatCmeProductLabel(activeOpt.product_code)} · ${activeOptHistory.length} hari)`
                    : `Put/Call Ratio & Total OI Trend (${formatCmeProductLabel(activeOpt.product_code)} · ${activeOptHistory.length}D)`}
                </span>
                <span>
                  {activeOptHistory[0].trade_date} → {activeOptHistory[activeOptHistory.length - 1].trade_date}
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={[...activeOptHistory]} margin={{ left: 4, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="trade_date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                    <YAxis yAxisId="oi" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                    <YAxis yAxisId="pcr" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend
                      wrapperStyle={{ fontSize: 11, color: "var(--ink-secondary)" }}
                      formatter={(value) => <span style={{ color: "var(--ink-secondary)" }}>{value}</span>}
                    />
                    <Bar yAxisId="oi" dataKey="call_oi" name="Call OI" fill={palette.emerald} fillOpacity={0.38} isAnimationActive={false} />
                    <Bar yAxisId="oi" dataKey="put_oi" name="Put OI" fill={palette.rose} fillOpacity={0.38} isAnimationActive={false} />
                    <Line yAxisId="pcr" type="monotone" dataKey="pcr_oi" name="PCR OI" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </FunnelPanel>
      )}

      {(cvolList.length > 0 || activeCvolHistory.length > 0) && (
        <FunnelPanel
          title={
            isId
              ? `Chart 4 · Permukaan Volatilitas CME CVOL (${cvolList.length} Produk · Skew & Convexity)`
              : `Chart 4 · CME CVOL Volatility Surface (${cvolList.length} Products · Skew & Convexity)`
          }
          stage="LOCAL"
          glossaryKey="cvol_surface"
          beginnerSummary={
            isId
              ? "CME CVOL mengukur volatilitas tersirat 30-hari resmi lintas Obligasi, Logam, Energi, dan FX. Pada aset harga, skew positif menandakan permintaan opsi Call naik; pada yield-vol obligasi (*VY), skew positif mencerminkan hedging kenaikan yield (tekanan jual obligasi)."
              : "Official CME 30-day implied volatility across Rates, Metals, Energy, and FX. On price assets, positive skew reflects upside Call demand; on Treasury yield-vol (*VY), positive skew reflects higher-yield / bond-selloff hedging."
          }
          headerRight={
            cvolSymbols.length > 0 ? (
              <select
                value={activeCvolSym}
                onChange={(e) => onSelectCvolSym(e.target.value)}
                className="font-mono-num min-h-[36px] rounded-[4px] px-2 py-0.5 text-[11px] sm:min-h-7"
                style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
              >
                {cvolSymbols.map((sym) => {
                  const row = cvolList.find((c) => c.symbol === sym)
                  return (
                    <option key={sym} value={sym}>
                      {sym}{row ? ` · ${row.label}` : ""}
                    </option>
                  )
                })}
              </select>
            ) : undefined
          }
        >
          {cvolList.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {cvolList.map((cv) => (
                <button
                  key={cv.symbol}
                  type="button"
                  onClick={() => onSelectCvolSym(cv.symbol)}
                  className="hairline-subtle cursor-pointer space-y-1 p-2.5 text-left text-xs transition-colors"
                  style={
                    cv.symbol === activeCvolSym
                      ? { borderColor: "var(--accent-phi)", background: "var(--accent-phi-soft)" }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num font-semibold" style={{ color: "var(--accent-phi)" }}>
                      {cv.symbol}
                    </span>
                    <span className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                      {humanizeFlowToken(cv.group)}
                    </span>
                  </div>
                  <div className="truncate text-[10px]" style={{ color: "var(--ink-secondary)" }}>
                    {cv.label}
                  </div>
                  <div className="font-mono-num text-sm font-semibold">
                    {cv.cvol !== null ? cv.cvol.toFixed(2) : "—"}
                  </div>
                  <div className="font-mono-num flex items-center justify-between text-[10px]">
                    <span
                      style={{
                        color:
                          cv.skew === null
                            ? "var(--ink-muted)"
                            : isYieldVolCvol(cv)
                              ? cv.skew >= 1.5
                                ? "var(--semantic-loss)"
                                : cv.skew <= -1.5
                                  ? "var(--semantic-profit)"
                                  : "var(--ink-muted)"
                              : cv.skew >= 1.5
                                ? "var(--semantic-profit)"
                                : cv.skew <= -1.5
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-muted)"
                      }}
                    >
                      Skew {cv.skew !== null ? `${cv.skew > 0 ? "+" : ""}${cv.skew.toFixed(2)}` : "—"}
                    </span>
                    <span style={{ color: "var(--ink-muted)" }}>
                      Cvx {cv.convexity !== null ? cv.convexity.toFixed(2) : "—"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
          {activeCvolHistory.length >= 2 && (
            <div className="mt-4 border-t border-border/70 pt-3">
              <div className="font-mono-num mb-2 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                <span>
                  {isId
                    ? `Tren Implied Vol & Skew CME CVOL · ${activeCvolSym} (${activeCvolHistory.length} hari)`
                    : `CME CVOL & Skew History · ${activeCvolSym} (${activeCvolHistory.length}D)`}
                </span>
                <span>
                  {activeCvolHistory[0].trade_date} → {activeCvolHistory[activeCvolHistory.length - 1].trade_date}
                </span>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[...activeCvolHistory]} margin={{ left: 4, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="trade_date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                    <YAxis yAxisId="vol" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} domain={["auto", "auto"]} />
                    <YAxis yAxisId="skw" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine yAxisId="skw" y={0} stroke="var(--border-strong)" />
                    <Line yAxisId="vol" type="monotone" dataKey="cvol" name="CVOL 30D" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line yAxisId="vol" type="monotone" dataKey="atm" name="ATM Vol" stroke={palette.blue} strokeWidth={1.4} strokeDasharray="4 3" dot={false} connectNulls isAnimationActive={false} />
                    <Line yAxisId="skw" type="monotone" dataKey="skew" name="Skew" stroke={palette.violet} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </FunnelPanel>
      )}
    </div>
  )
}
