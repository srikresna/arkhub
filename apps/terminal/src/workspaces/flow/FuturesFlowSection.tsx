import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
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
  Legend,
  Cell
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import type { WatchDomainRawRow } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"

interface FuturesRootInfo {
  readonly root: string
  readonly settle?: number
  readonly signal?: string
  readonly quadrant?: string
  readonly delta_oi?: number
  readonly delta_oi_pct?: number
  readonly delta_price?: number
  readonly delta_price_pct?: number
  readonly open_interest?: number
  readonly contract_month?: string
  readonly trade_date?: string
  readonly interpretation?: string
}

interface TermPoint {
  readonly month: string
  readonly settle: number
  readonly volume: number
  readonly open_interest: number
}

interface OptionsSummaryRow {
  readonly product_code: string
  readonly trade_date: string
  readonly front_contract?: string | null
  readonly underlying_settle?: number | null
  readonly max_pain?: number | null
  readonly call_oi: number
  readonly put_oi: number
  readonly pcr_oi: number | null
  readonly call_wall: number | null
  readonly put_wall: number | null
  readonly top_strikes: readonly {
    readonly strike: number
    readonly call_oi: number
    readonly put_oi: number
  }[]
}

interface CvolSurfaceRow {
  readonly symbol: string
  readonly label: string
  readonly group: string
  readonly trade_date: string
  readonly cvol: number | null
  readonly atm: number | null
  readonly skew: number | null
  readonly upvar: number | null
  readonly dnvar: number | null
  readonly convexity: number | null
  readonly skew_regime: string
}

interface OptionsHistoryPoint {
  readonly trade_date: string
  readonly call_oi: number
  readonly put_oi: number
  readonly call_vol: number
  readonly put_vol: number
  readonly pcr_oi: number | null
}

interface CvolHistoryPoint {
  readonly trade_date: string
  readonly cvol: number | null
  readonly atm: number | null
  readonly skew: number | null
  readonly upvar: number | null
  readonly dnvar: number | null
  readonly convexity: number | null
}

interface FuturesFlowSectionProps {
  readonly summary: Record<string, unknown> | null
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly activeSymbol?: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
}

const SYMBOL_TO_TERM_ROOT: Readonly<Record<string, string>> = {
  XAUUSD: "GC",
  XAGUSD: "SI",
  HG1: "HG",
  CL1: "CL",
  BZ1: "CL",
  ES1: "ES",
  NQ1: "NQ",
  YM1: "YM",
  EURUSD: "6E",
  GBPUSD: "6B",
  USDJPY: "6J",
  BTCUSD: "BTC",
  ETHUSD: "ETH"
}

const SYMBOL_TO_OPT_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "437",
  XAGUSD: "458",
  HG1: "438",
  ES1: "133",
  NQ1: "146",
  YM1: "318",
  EURUSD: "58",
  GBPUSD: "42",
  BTCUSD: "8478"
}

const SYMBOL_TO_CVOL_SYM: Readonly<Record<string, string>> = {
  XAUUSD: "GCVL",
  XAGUSD: "SIVL",
  HG1: "HGVL",
  ES1: "ESVL",
  NQ1: "NQVL",
  EURUSD: "EUVL",
  GBPUSD: "BPVL",
  USDJPY: "JYVL"
}

const CME_PRODUCT_LABELS: Readonly<Record<string, string>> = {
  "305": "ZQ · Fed Funds",
  "8463": "SR1 · 1M SOFR",
  "8462": "SR3 · 3M SOFR",
  "10247": "ESR · €STR",
  "437": "GC · Gold",
  "458": "SI · Silver",
  "446": "PL · Platinum",
  "438": "HG · Copper",
  "133": "ES · S&P 500",
  "146": "NQ · Nasdaq-100",
  "318": "YM · Dow Jones",
  "58": "6E · Euro FX",
  "42": "6B · British Pound",
  "8478": "BTC · Bitcoin CME"
}

const MONTH_ORDER: Readonly<Record<string, number>> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12
}

export function formatCmeProductLabel(key: string): string {
  return CME_PRODUCT_LABELS[key] ?? `CME ${key}`
}

function expirySortKey(month: string): number {
  const parts = month.trim().toUpperCase().split(/\s+/)
  if (parts.length < 2) return Number.MAX_SAFE_INTEGER
  const m = MONTH_ORDER[parts[0].slice(0, 3)] ?? 99
  const rawY = Number(parts[1])
  if (!Number.isFinite(rawY)) return Number.MAX_SAFE_INTEGER
  const y = rawY < 100 ? 2000 + rawY : rawY
  return y * 100 + m
}

export function FuturesFlowSection({ summary, rawRows, activeSymbol, asOfUtc, isId }: FuturesFlowSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const parsed = summary as {
    readonly roots?: Record<string, Omit<FuturesRootInfo, "root">>
    readonly term_structure?: Record<string, readonly TermPoint[]>
    readonly options_summary?: readonly OptionsSummaryRow[]
    readonly options_history?: Record<string, readonly OptionsHistoryPoint[]>
    readonly cvol_surface?: readonly CvolSurfaceRow[]
    readonly cvol_history?: Record<string, readonly CvolHistoryPoint[]>
  } | null

  const roots = useMemo<FuturesRootInfo[]>(
    () => Object.entries(parsed?.roots ?? {}).map(([root, info]) => ({ root, ...info })),
    [parsed?.roots]
  )

  const termKeys = useMemo(() => {
    const keys = Object.keys(parsed?.term_structure ?? {})
    if (keys.length > 0) return keys
    const fromRaw = new Set<string>()
    for (const r of rawRows) {
      if (r.subKey.startsWith("settle:")) fromRaw.add(r.entityKey)
    }
    return Array.from(fromRaw).slice(0, 12)
  }, [parsed?.term_structure, rawRows])

  const symKey = (activeSymbol ?? "").toUpperCase()
  const mappedTermRoot = SYMBOL_TO_TERM_ROOT[symKey] ?? ""
  const mappedOptCode = SYMBOL_TO_OPT_CODE[symKey] ?? ""
  const mappedCvolSym = SYMBOL_TO_CVOL_SYM[symKey] ?? "GCVL"

  const [selectedTermKey, setSelectedTermKey] = useState<string>("")
  const activeTermKey =
    selectedTermKey ||
    (mappedTermRoot && termKeys.includes(mappedTermRoot) ? mappedTermRoot : "") ||
    termKeys[0] ||
    ""

  const termPoints = useMemo<TermPoint[]>(() => {
    const fromSummary = parsed?.term_structure?.[activeTermKey]
    const rawList: TermPoint[] =
      fromSummary && fromSummary.length > 0
        ? [...fromSummary]
        : (() => {
            const matches = rawRows.filter(
              (r) => r.entityKey === activeTermKey && r.subKey.startsWith("settle:")
            )
            if (matches.length === 0) return []
            const latestDt = matches[0].recordTs
            return matches
              .filter((r) => r.recordTs === latestDt && typeof r.payloadJson.settle === "number")
              .slice(0, 8)
              .map((r) => ({
                month: String(r.payloadJson.month ?? r.subKey.replace("settle:", "")),
                settle: Number(r.payloadJson.settle),
                volume: Number(r.payloadJson.volume ?? 0),
                open_interest: Number(r.payloadJson.open_interest ?? 0)
              }))
          })()
    return rawList.sort((a, b) => expirySortKey(a.month) - expirySortKey(b.month))
  }, [parsed?.term_structure, activeTermKey, rawRows])

  const optionsList = parsed?.options_summary ?? []
  const optionsHistoryMap = parsed?.options_history ?? {}
  const cvolList = parsed?.cvol_surface ?? []
  const cvolHistoryMap = parsed?.cvol_history ?? {}
  const [selectedOpt, setSelectedOpt] = useState<string>("")
  const activeOpt =
    optionsList.find((o) => o.product_code === selectedOpt) ??
    optionsList.find((o) => o.product_code === mappedOptCode) ??
    optionsList[0] ??
    null
  const activeOptHistory = useMemo(
    () => (activeOpt ? [...(optionsHistoryMap[activeOpt.product_code] ?? [])] : []),
    [activeOpt, optionsHistoryMap]
  )

  const cvolSymbols = useMemo(() => {
    if (cvolList.length > 0) return cvolList.map((c) => c.symbol)
    return Object.keys(cvolHistoryMap)
  }, [cvolList, cvolHistoryMap])
  const [selectedCvolSym, setSelectedCvolSym] = useState<string>(mappedCvolSym)
  const activeCvolSym =
    cvolSymbols.includes(selectedCvolSym)
      ? selectedCvolSym
      : cvolSymbols.includes(mappedCvolSym)
        ? mappedCvolSym
        : (cvolSymbols[0] ?? "")
  const activeCvolHistory = useMemo(() => {
    const fromSum = cvolHistoryMap[activeCvolSym]
    if (fromSum && fromSum.length > 0) return [...fromSum]
    return rawRows
      .filter((r) => r.subKey === "cvol" && r.entityKey === activeCvolSym)
      .sort((a, b) => a.recordTs.localeCompare(b.recordTs))
      .map((r) => ({
        trade_date: r.recordTs.slice(0, 10),
        cvol: typeof r.payloadJson.cvol === "number" ? Number(r.payloadJson.cvol.toFixed(2)) : null,
        atm: typeof r.payloadJson.atm === "number" ? Number(r.payloadJson.atm.toFixed(2)) : null,
        skew: typeof r.payloadJson.skew === "number" ? Number(r.payloadJson.skew.toFixed(2)) : null,
        upvar: typeof r.payloadJson.upvar === "number" ? Number(r.payloadJson.upvar.toFixed(2)) : null,
        dnvar: typeof r.payloadJson.dnvar === "number" ? Number(r.payloadJson.dnvar.toFixed(2)) : null,
        convexity:
          typeof r.payloadJson.convexity === "number"
            ? Number(r.payloadJson.convexity.toFixed(3))
            : null
      }))
  }, [cvolHistoryMap, activeCvolSym, rawRows])

  const scatterData = useMemo(
    () =>
      roots.map((r) => ({
        name: r.root,
        x: Number((r.delta_price_pct ?? 0).toFixed(2)),
        y: Number((r.delta_oi_pct ?? 0).toFixed(2)),
        oi: Math.max(1000, r.open_interest ?? 1000),
        quadrant: r.quadrant ?? "UNKNOWN"
      })),
    [roots]
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Chart 1 · Peta 4-Kuadran CME (ΔHarga % × ΔOpen Interest %)" : "Chart 1 · CME 4-Quadrant Matrix (ΔPrice % × ΔOI %)"}
            stage="LOCAL"
            glossaryKey="futures_flow"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Kanan-Atas = NEW LONGS (reli sehat uang baru). Kanan-Bawah = SHORT COVERING (reli rapuh). Kiri-Atas = NEW SHORTS (tekanan jual kuat). Kiri-Bawah = LONG LIQUIDATION (aksi cuci posisi)."
                : "Top-Right = NEW LONGS (fresh conviction). Bottom-Right = SHORT COVERING (fragile bounce). Top-Left = NEW SHORTS. Bottom-Left = LONG LIQUIDATION."
            }
          >
            {scatterData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ left: 8, right: 16, top: 10, bottom: 8 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis type="number" dataKey="x" name="ΔPrice %" unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis type="number" dataKey="y" name="ΔOI %" unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={42} />
                    <ZAxis type="number" dataKey="oi" range={[70, 260]} />
                    <ReferenceLine x={0} stroke="var(--border-strong)" />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Tooltip
                      cursor={RECHARTS_LINE_CURSOR}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null
                        const d = payload[0]?.payload as (typeof scatterData)[number] | undefined
                        if (!d) return null
                        return (
                          <ChartTooltip
                            active
                            label={`${d.name} · ${d.quadrant}`}
                            payload={[
                              { name: "ΔPrice", value: `${d.x >= 0 ? "+" : ""}${d.x}%`, color: d.x >= 0 ? palette.emerald : palette.rose },
                              { name: "ΔOI", value: `${d.y >= 0 ? "+" : ""}${d.y}%`, color: palette.gold },
                              { name: "Open Interest", value: d.oi, color: palette.blue }
                            ]}
                          />
                        )
                      }}
                    />
                    <Scatter name="CME Roots" data={scatterData} isAnimationActive={false}>
                      {scatterData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={
                            entry.quadrant === "NEW_LONGS"
                              ? palette.emerald
                              : entry.quadrant === "SHORT_COVERING"
                                ? palette.gold
                                : entry.quadrant === "NEW_SHORTS"
                                  ? palette.rose
                                  : palette.violet
                          }
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu sinkronisasi matriks CME Futures Flow." : "Awaiting CME Futures Flow matrix."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={
              isId
                ? `Chart 2 · Kurva Kontrak & Open Interest (${activeTermKey ? formatCmeProductLabel(activeTermKey) : "—"})`
                : `Chart 2 · Expiry Term Structure & OI (${activeTermKey ? formatCmeProductLabel(activeTermKey) : "—"})`
            }
            stage="RAW"
            glossaryKey="futures_flow"
            beginnerSummary={
              isId
                ? "Kurva harga settle antar bulan jatuh tempo menunjukkan Contango (kontrak jauh lebih mahal) vs Backwardation (pasokan fisik ketat sekarang), disandingkan batang Open Interest."
                : "Futures settle curve across maturities separates Contango from physical tightness (Backwardation), paired with contract Open Interest."
            }
            headerRight={
              termKeys.length > 1 ? (
                <select
                  value={activeTermKey}
                  onChange={(e) => setSelectedTermKey(e.target.value)}
                  className="font-mono-num min-h-7 rounded-[4px] px-2 py-1 text-[11px]"
                  style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
                >
                  {termKeys.map((k) => (
                    <option key={k} value={k}>
                      {formatCmeProductLabel(k)}
                    </option>
                  ))}
                </select>
              ) : undefined
            }
          >
            {termPoints.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={termPoints} margin={{ left: 4, right: 8, top: 6, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="month" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis yAxisId="left" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} domain={["auto", "auto"]} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="right" dataKey="open_interest" name="Open Interest" fill={palette.blueFill} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Line yAxisId="left" type="monotone" dataKey="settle" name="Settle Price" stroke={palette.gold} strokeWidth={2} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Belum ada data kurva expiry untuk produk ini." : "No expiry term structure rows for this product yet."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      {roots.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {roots.map((item) => {
            const bull = item.quadrant === "NEW_LONGS" || item.quadrant === "SHORT_COVERING"
            const qColor = bull ? "var(--semantic-profit)" : "var(--semantic-loss)"
            return (
              <div key={item.root} className="hairline-subtle space-y-1.5 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-sm font-semibold" style={{ color: "var(--accent-phi)" }}>
                    {item.root} · {item.contract_month ?? ""}
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold" style={{ color: qColor }}>
                    {item.quadrant ?? "—"}
                  </span>
                </div>
                <div className="font-mono-num text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  Settle {formatNumber(item.settle, 2)} ({(item.delta_price_pct ?? 0) >= 0 ? "+" : ""}
                  {formatNumber(item.delta_price_pct, 2)}%) · ΔOI {(item.delta_oi ?? 0) >= 0 ? "+" : ""}
                  {formatNumber(item.delta_oi, 0)}
                </div>
                <p className="text-[11px] leading-snug" style={{ color: "var(--ink-muted)" }}>
                  {item.interpretation ?? item.signal ?? "—"}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {activeOpt && activeOpt.top_strikes.length > 0 && (
        <FunnelPanel
          title={isId ? `Chart 3 · Dinding Options CME (Call vs Put OI · ${activeOpt.product_code})` : `Chart 3 · CME Options OI Walls (${activeOpt.product_code})`}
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
                PCR {activeOpt.pcr_oi ?? "—"} · Call Wall {activeOpt.call_wall ?? "—"} · Put Wall {activeOpt.put_wall ?? "—"}
                {activeOpt.max_pain !== null && activeOpt.max_pain !== undefined ? ` · MaxPain ${activeOpt.max_pain}` : ""}
              </span>
              {optionsList.length > 1 && (
                <select
                  value={activeOpt.product_code}
                  onChange={(e) => setSelectedOpt(e.target.value)}
                  className="font-mono-num rounded-[4px] px-2 py-0.5 text-[10px]"
                  style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
                >
                  {optionsList.map((o) => (
                    <option key={o.product_code} value={o.product_code}>
                      {o.product_code}
                    </option>
                  ))}
                </select>
              )}
            </div>
          }
        >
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
                    ? `Tren Put/Call Ratio & Total OI (${activeOpt.product_code} · ${activeOptHistory.length} hari)`
                    : `Put/Call Ratio & Total OI Trend (${activeOpt.product_code} · ${activeOptHistory.length}D)`}
                </span>
                <span>
                  {activeOptHistory[0].trade_date} → {activeOptHistory[activeOptHistory.length - 1].trade_date}
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={activeOptHistory} margin={{ left: 4, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="trade_date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                    <YAxis yAxisId="oi" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                    <YAxis yAxisId="pcr" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="oi" dataKey="call_oi" name="Call OI" fill={palette.emeraldFill} isAnimationActive={false} />
                    <Bar yAxisId="oi" dataKey="put_oi" name="Put OI" fill={palette.roseFill} isAnimationActive={false} />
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
          title={isId ? `Chart 4 · Permukaan Volatilitas CME CVOL (${cvolList.length} Produk · Skew & Convexity)` : `Chart 4 · CME CVOL Volatility Surface (${cvolList.length} Products · Skew & Convexity)`}
          stage="LOCAL"
          glossaryKey="cvol_surface"
          beginnerSummary={
            isId
              ? "CME CVOL mengukur volatilitas tersirat 30-hari resmi lintas Obligasi, Logam, Energi, dan FX. Skew positif (UpVar > DnVar) menandakan permintaan opsi Call naik; Skew negatif menandakan hedging sisi bawah."
              : "Official CME 30-day implied volatility across Rates, Metals, Energy, and FX separating upside (UpVar) vs downside (DnVar) skew and tail convexity."
          }
          headerRight={
            cvolSymbols.length > 0 ? (
              <select
                value={activeCvolSym}
                onChange={(e) => setSelectedCvolSym(e.target.value)}
                className="font-mono-num rounded-[4px] px-2 py-0.5 text-[11px]"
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
                  onClick={() => setSelectedCvolSym(cv.symbol)}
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
                      {cv.group}
                    </span>
                  </div>
                  <div className="truncate text-[10px]" style={{ color: "var(--ink-secondary)" }}>
                    {cv.label}
                  </div>
                  <div className="font-mono-num text-sm font-semibold">
                    {cv.cvol !== null ? cv.cvol.toFixed(2) : "—"}
                  </div>
                  <div className="font-mono-num flex items-center justify-between text-[10px]">
                    <span style={{ color: (cv.skew ?? 0) >= 1.5 ? "var(--semantic-profit)" : (cv.skew ?? 0) <= -1.5 ? "var(--semantic-loss)" : "var(--ink-muted)" }}>
                      Skew {cv.skew !== null ? `${cv.skew >= 0 ? "+" : ""}${cv.skew.toFixed(2)}` : "—"}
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
                  <LineChart data={activeCvolHistory} margin={{ left: 4, right: 12 }}>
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
