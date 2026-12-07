import { useEffect, useMemo, useState } from "react"
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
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
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import {
  CME_ENTITY_TO_CVOL_SYM,
  CME_ENTITY_TO_OPT_CODE,
  CME_ROOT_TO_ID,
  expirySortKey,
  formatCmeProductLabel,
  SYMBOL_TO_CVOL_SYM,
  SYMBOL_TO_OPT_CODE,
  SYMBOL_TO_TERM_ROOT,
  type CvolHistoryPoint,
  type CvolSurfaceRow,
  type FuturesFlowSectionProps,
  type FuturesRootInfo,
  type OptionsHistoryPoint,
  type OptionsSummaryRow,
  type TermPoint
} from "./futuresFlowTypes"
import { FuturesOptionsCvolPanels } from "./FuturesOptionsCvolPanels"
import { humanizeFlowToken } from "./flowLabels"

export { formatCmeProductLabel }

export function FuturesFlowSection({
  summary,
  rawRows,
  activeSymbol,
  activeEntity,
  asOfUtc,
  isId
}: FuturesFlowSectionProps) {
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
  const entityTrim = (activeEntity ?? "").trim()
  const entityUpper = entityTrim.toUpperCase()
  const mappedTermRoot = SYMBOL_TO_TERM_ROOT[symKey] ?? ""
  const mappedOptCode = SYMBOL_TO_OPT_CODE[symKey] ?? ""
  const mappedCvolSym = SYMBOL_TO_CVOL_SYM[symKey] ?? "GCVL"

  const preferredTermKey =
    (entityTrim && termKeys.includes(entityTrim) ? entityTrim : "") ||
    (entityUpper && CME_ROOT_TO_ID[entityUpper] && termKeys.includes(CME_ROOT_TO_ID[entityUpper])
      ? CME_ROOT_TO_ID[entityUpper]
      : "") ||
    (mappedTermRoot && termKeys.includes(mappedTermRoot) ? mappedTermRoot : "") ||
    termKeys[0] ||
    ""

  const [selectedTermKey, setSelectedTermKey] = useState<string>("")
  useEffect(() => {
    setSelectedTermKey("")
  }, [entityTrim, symKey])
  const activeTermKey =
    (selectedTermKey && termKeys.includes(selectedTermKey) ? selectedTermKey : "") ||
    preferredTermKey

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
  const preferredOptCode =
    (entityUpper && optionsList.some((o) => o.product_code === entityUpper) ? entityUpper : "") ||
    CME_ENTITY_TO_OPT_CODE[entityTrim] ||
    CME_ENTITY_TO_OPT_CODE[entityUpper] ||
    mappedOptCode
  const [selectedOpt, setSelectedOpt] = useState<string>("")
  useEffect(() => {
    setSelectedOpt("")
  }, [entityTrim, symKey])
  const activeOpt =
    optionsList.find((o) => o.product_code === selectedOpt) ??
    optionsList.find((o) => o.product_code === preferredOptCode) ??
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
  const preferredCvolSym =
    (entityUpper && cvolSymbols.includes(entityUpper) ? entityUpper : "") ||
    CME_ENTITY_TO_CVOL_SYM[entityTrim] ||
    CME_ENTITY_TO_CVOL_SYM[entityUpper] ||
    mappedCvolSym
  const [selectedCvolSym, setSelectedCvolSym] = useState<string>(preferredCvolSym)
  useEffect(() => {
    setSelectedCvolSym(preferredCvolSym)
  }, [preferredCvolSym])
  const activeCvolSym =
    cvolSymbols.includes(selectedCvolSym)
      ? selectedCvolSym
      : cvolSymbols.includes(preferredCvolSym)
        ? preferredCvolSym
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
      roots
        .filter(
          (r) =>
            typeof r.delta_price_pct === "number" &&
            Number.isFinite(r.delta_price_pct) &&
            typeof r.delta_oi_pct === "number" &&
            Number.isFinite(r.delta_oi_pct)
        )
        .map((r) => ({
          name: r.root,
          x: Number((r.delta_price_pct as number).toFixed(2)),
          y: Number((r.delta_oi_pct as number).toFixed(2)),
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
            title={
              isId
                ? "Chart 1 · Peta 4-Kuadran CME (ΔHarga % × ΔOpen Interest %)"
                : "Chart 1 · CME 4-Quadrant Matrix (ΔPrice % × ΔOI %)"
            }
            stage="LOCAL"
            glossaryKey="futures_flow"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Kanan-Atas = New Longs (reli sehat uang baru). Kanan-Bawah = Short Covering (reli rapuh). Kiri-Atas = New Shorts (tekanan jual kuat). Kiri-Bawah = Long Liquidation (penutupan paksa posisi long)."
                : "Top-Right = New Longs (fresh conviction). Bottom-Right = Short Covering (fragile bounce). Top-Left = New Shorts. Bottom-Left = Long Liquidation."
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
                            label={`${formatCmeProductLabel(d.name)} · ${humanizeFlowToken(d.quadrant)}`}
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
                  className="font-mono-num min-h-[36px] rounded-[4px] px-2 py-1 text-[11px] sm:min-h-7"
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
                    <Legend
                      wrapperStyle={{ fontSize: 11, color: "var(--ink-secondary)" }}
                      formatter={(value) => <span style={{ color: "var(--ink-secondary)" }}>{value}</span>}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="open_interest"
                      name="Open Interest"
                      fill={palette.blue}
                      fillOpacity={theme === "light" ? 0.35 : 0.28}
                      stroke={palette.blue}
                      strokeWidth={1}
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Line yAxisId="left" type="monotone" dataKey="settle" name="Settle Price" stroke={palette.gold} strokeWidth={2} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center px-4 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId
                  ? "Belum ada data kurva jatuh tempo untuk kontrak ini. Pilih produk futures lain pada pemilih kanan atas atau tunggu rilis settle CME harian berikutnya."
                  : "No expiry term structure rows available for this contract yet. Select another futures root in the top-right selector or await the next daily CME settlement sync."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      {roots.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {roots.map((item) => {
            const qColor =
              item.quadrant === "NEW_LONGS"
                ? "var(--semantic-profit)"
                : item.quadrant === "SHORT_COVERING"
                  ? palette.gold
                  : item.quadrant === "NEW_SHORTS"
                    ? "var(--semantic-loss)"
                    : item.quadrant === "LONG_LIQUIDATION"
                      ? palette.violet
                      : "var(--ink-muted)"
            return (
              <div key={item.root} className="hairline-subtle space-y-1.5 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-sm font-semibold" style={{ color: "var(--accent-phi)" }}>
                    {item.root} · {item.contract_month ?? ""}
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold" style={{ color: qColor }}>
                    {humanizeFlowToken(item.quadrant)}
                  </span>
                </div>
                <div className="font-mono-num text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  Settle{" "}
                  {typeof item.settle === "number"
                    ? formatNumber(item.settle, Math.abs(item.settle) < 1 || item.root.toUpperCase() === "6J" ? 4 : 2)
                    : "—"}{" "}
                  (
                  {typeof item.delta_price_pct === "number"
                    ? `${item.delta_price_pct > 0 ? "+" : ""}${formatNumber(item.delta_price_pct, 2)}%`
                    : "—"}
                  ) · ΔOI{" "}
                  {typeof item.delta_oi === "number"
                    ? `${item.delta_oi > 0 ? "+" : ""}${formatNumber(item.delta_oi, 0)}`
                    : "—"}
                </div>
                <p className="text-[11px] leading-snug" style={{ color: "var(--ink-muted)" }}>
                  {item.interpretation ?? (item.signal ? humanizeFlowToken(item.signal) : "—")}
                </p>
              </div>
            )
          })}
        </div>
      )}

      <FuturesOptionsCvolPanels
        isId={isId}
        palette={palette}
        optionsList={optionsList}
        activeOpt={activeOpt}
        activeOptHistory={activeOptHistory}
        onSelectOpt={setSelectedOpt}
        cvolList={cvolList}
        cvolSymbols={cvolSymbols}
        activeCvolSym={activeCvolSym}
        activeCvolHistory={activeCvolHistory}
        onSelectCvolSym={setSelectedCvolSym}
      />
    </div>
  )
}
