import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend,
  Cell
} from "recharts"
import type { WatchDomainRawRow } from "@/lib/api"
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

interface FuturesFlowSectionProps {
  readonly summary: Record<string, unknown> | null
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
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

export function FuturesFlowSection({ summary, rawRows, asOfUtc, isId }: FuturesFlowSectionProps) {
  const parsed = summary as {
    readonly roots?: Record<string, Omit<FuturesRootInfo, "root">>
    readonly term_structure?: Record<string, readonly TermPoint[]>
    readonly options_summary?: readonly OptionsSummaryRow[]
    readonly cvol_surface?: readonly CvolSurfaceRow[]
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

  const [selectedTermKey, setSelectedTermKey] = useState<string>("")
  const activeTermKey = selectedTermKey || termKeys[0] || ""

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
  const cvolList = parsed?.cvol_surface ?? []
  const [selectedOpt, setSelectedOpt] = useState<string>("")
  const activeOpt =
    optionsList.find((o) => o.product_code === selectedOpt) ?? optionsList[0] ?? null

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
                              { name: "ΔPrice", value: `${d.x >= 0 ? "+" : ""}${d.x}%`, color: d.x >= 0 ? "#34d399" : "#f87171" },
                              { name: "ΔOI", value: `${d.y >= 0 ? "+" : ""}${d.y}%`, color: "#d4b26a" },
                              { name: "Open Interest", value: d.oi, color: "#60a5fa" }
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
                              ? "#34d399"
                              : entry.quadrant === "SHORT_COVERING"
                                ? "#d4b26a"
                                : entry.quadrant === "NEW_SHORTS"
                                  ? "#f87171"
                                  : "#a78bfa"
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
                    <Bar yAxisId="right" dataKey="open_interest" name="Open Interest" fill="rgba(96, 165, 250, 0.45)" radius={[2, 2, 0, 0]}  isAnimationActive={false}/>
                    <Line yAxisId="left" type="monotone" dataKey="settle" name="Settle Price" stroke="#d4b26a" strokeWidth={2}  isAnimationActive={false}/>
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
                <Bar dataKey="call_oi" name="Call OI" fill="#34d399" radius={[2, 2, 0, 0]}  isAnimationActive={false}/>
                <Bar dataKey="put_oi" name="Put OI" fill="#f87171" radius={[2, 2, 0, 0]}  isAnimationActive={false}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </FunnelPanel>
      )}

      {cvolList.length > 0 && (
        <FunnelPanel
          title={isId ? `Chart 4 · Permukaan Volatilitas CME CVOL (${cvolList.length} Produk · Skew & Convexity)` : `Chart 4 · CME CVOL Volatility Surface (${cvolList.length} Products · Skew & Convexity)`}
          stage="LOCAL"
          glossaryKey="cvol_surface"
          beginnerSummary={
            isId
              ? "CME CVOL mengukur volatilitas tersirat 30-hari resmi lintas Obligasi, Logam, Energi, dan FX. Skew positif (UpVar > DnVar) menandakan permintaan opsi Call naik; Skew negatif menandakan hedging sisi bawah."
              : "Official CME 30-day implied volatility across Rates, Metals, Energy, and FX separating upside (UpVar) vs downside (DnVar) skew and tail convexity."
          }
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {cvolList.map((cv) => (
              <div key={cv.symbol} className="hairline-subtle space-y-1 p-2.5 text-xs">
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
              </div>
            ))}
          </div>
        </FunnelPanel>
      )}
    </div>
  )
}
