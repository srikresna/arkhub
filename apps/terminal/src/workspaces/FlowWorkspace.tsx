import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  CartesianGrid
} from "recharts"
import { BookOpen } from "@phosphor-icons/react"
import type { WatchDomainName } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"

const FLOW_TABS: readonly { readonly domain: WatchDomainName; readonly label: string; readonly glossary?: string }[] = [
  { domain: "cot", label: "COT (Full CFTC Anatomy)", glossary: "cot_asset_manager" },
  { domain: "futures_flow", label: "CME Futures Flow", glossary: "futures_flow" },
  { domain: "finra", label: "FINRA Dark Pool", glossary: "finra_short" },
  { domain: "etf_flows", label: "ETF Flows" },
  { domain: "crypto_deriv", label: "Crypto Derivatives" },
  { domain: "insider", label: "SEC Form 4 Insiders" }
]

const COT_CONTRACT_LABELS: Record<string, string> = {
  "067651": "WTI Crude Oil (CL)",
  "076651": "Platinum (PL)",
  "084691": "Silver (SI)",
  "085692": "Copper (HG)",
  "088691": "Gold (GC)",
  "096742": "British Pound (6B)",
  "097741": "Japanese Yen (6J)",
  "098662": "US Dollar Index (DX)",
  "099741": "Euro FX (6E)",
  "133741": "Bitcoin CME (BTC)",
  "13874+": "S&P 500 E-mini (ES)",
  "146021": "Ether CME (ETH)",
  "209742": "Nasdaq-100 E-mini (NQ)",
  "232741": "Australian Dollar (6A)"
}

const COT_CATEGORY_META: Record<string, { readonly label: string; readonly glossary?: string; readonly bucket: "SPEC" | "COMM" | "OTHER" }> = {
  am: { label: "Asset Manager (TFF)", glossary: "cot_asset_manager", bucket: "SPEC" },
  lev: { label: "Leveraged Funds (TFF)", glossary: "cot_leveraged_funds", bucket: "SPEC" },
  dealer: { label: "Dealer / Intermediary (TFF)", glossary: "cot_swap_dealer", bucket: "COMM" },
  mm: { label: "Managed Money (Disagg)", glossary: "cot_managed_money", bucket: "SPEC" },
  prod: { label: "Producer / Merchant (Disagg)", glossary: "cot_producer_commercial", bucket: "COMM" },
  swap: { label: "Swap Dealer (Disagg)", glossary: "cot_swap_dealer", bucket: "COMM" },
  other: { label: "Other Reportables", bucket: "OTHER" },
  nonrep: { label: "Non-Reportables (Retail)", bucket: "OTHER" }
}

function formatContractLabel(code: string): string {
  const name = COT_CONTRACT_LABELS[code]
  return name ? `${name} · ${code}` : code
}

export function FlowWorkspace() {
  const { locale, openGlossary } = useTerminal()
  const [domain, setDomain] = useState<WatchDomainName>("cot")
  const [entity, setEntity] = useState<string>("")
  const [cotScope, setCotScope] = useState<"combined" | "futures">("combined")

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", domain, entity],
    queryFn: () => watchApi.flowDomain(domain, entity || undefined, 400)
  })

  const isId = locale === "id"
  const activeTab = FLOW_TABS.find((t) => t.domain === domain) ?? FLOW_TABS[0]

  const activeCotEntity = entity || (domain === "cot" ? flowQuery.data?.rawRows[0]?.entityKey ?? "" : "")

  const latestCotChart = useMemo(() => {
    if (domain !== "cot") return []
    const rows = flowQuery.data?.rawRows ?? []
    if (rows.length === 0) return []
    const targetEntity = entity || rows[0]?.entityKey
    const entityRows = rows.filter((r) => r.entityKey === targetEntity)
    const latestDate = entityRows[0]?.recordTs
    const dateRows = entityRows.filter((r) => r.recordTs === latestDate)
    const preferCombined = cotScope === "combined"
    const scopedRows = dateRows.filter((r) => {
      const rt = String(r.payloadJson.report_type ?? "")
      const isCombined = rt.endsWith("_c")
      return preferCombined ? isCombined : !isCombined
    })
    const chosen = scopedRows.length > 0 ? scopedRows : dateRows
    return chosen.map((r) => {
      const p = r.payloadJson
      const catCode = String(p.category ?? r.subKey).toLowerCase()
      const meta = COT_CATEGORY_META[catCode]
      const longV = typeof p.long === "number" ? p.long : 0
      const shortV = typeof p.short === "number" ? p.short : 0
      const dLong = typeof p.change_long === "number" ? p.change_long : null
      const dShort = typeof p.change_short === "number" ? p.change_short : null
      return {
        code: catCode,
        category: meta?.label ?? catCode,
        glossary: meta?.glossary,
        bucket: meta?.bucket ?? "OTHER",
        net: longV - shortV,
        long: longV,
        short: shortV,
        changeNet: dLong !== null && dShort !== null ? dLong - dShort : null,
        spread: typeof p.spread === "number" ? p.spread : 0,
        oi: typeof p.open_interest_all === "number" ? p.open_interest_all : 0,
        pctOi: typeof p.pct_of_oi === "number" ? p.pct_of_oi : null,
        top4Long: typeof p.conc_top4_long === "number" ? p.conc_top4_long : null,
        top4Short: typeof p.conc_top4_short === "number" ? p.conc_top4_short : null,
        reportType: String(p.report_type ?? ""),
        reportDate: r.recordTs
      }
    })
  }, [domain, flowQuery.data?.rawRows, entity, cotScope])

  const cotLocalSynthesis = useMemo(() => {
    if (latestCotChart.length === 0) return null
    const specNet = latestCotChart
      .filter((r) => r.bucket === "SPEC")
      .reduce((acc, r) => acc + r.net, 0)
    const commNet = latestCotChart
      .filter((r) => r.bucket === "COMM")
      .reduce((acc, r) => acc + r.net, 0)
    const am = latestCotChart.find((r) => r.code === "am")
    const lev = latestCotChart.find((r) => r.code === "lev")
    return { specNet, commNet, amNet: am?.net ?? null, levNet: lev?.net ?? null, reportDate: latestCotChart[0]?.reportDate }
  }, [latestCotChart])

  const futuresRoots = useMemo(() => {
    if (domain !== "futures_flow") return []
    const summary = flowQuery.data?.summary as {
      readonly roots?: Record<
        string,
        {
          readonly product?: string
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
      >
    } | null
    return Object.entries(summary?.roots ?? {}).map(([root, info]) => ({ root, ...info }))
  }, [domain, flowQuery.data?.summary])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {FLOW_TABS.map((t) => (
            <button
              key={t.domain}
              type="button"
              onClick={() => {
                setDomain(t.domain)
                setEntity("")
              }}
              className="font-mono-num rounded-[4px] px-3 py-1.5 text-xs font-medium"
              style={{
                background: domain === t.domain ? "var(--accent-phi-soft)" : "var(--bg-surface)",
                color: domain === t.domain ? "var(--accent-phi)" : "var(--ink-secondary)",
                border:
                  domain === t.domain
                    ? "1px solid var(--border-strong)"
                    : "1px solid var(--border-subtle)"
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {flowQuery.data && flowQuery.data.availableEntities.length > 0 && (
          <select
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
            className="font-mono-num rounded-[4px] px-2.5 py-1.5 text-xs"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
          >
            <option value="">
              {isId ? "Semua Entitas / Kontrak" : "All Entities / Contracts"} (
              {flowQuery.data.availableEntities.length})
            </option>
            {flowQuery.data.availableEntities.map((e) => (
              <option key={e} value={e}>
                {domain === "cot" ? formatContractLabel(e) : e}
              </option>
            ))}
          </select>
        )}
      </div>

      {domain === "futures_flow" && futuresRoots.length > 0 && (
        <FunnelPanel
          title={isId ? `Matriks Kuadran CME Futures Flow (${futuresRoots.length} kontrak)` : `CME Futures Flow Quadrant Matrix (${futuresRoots.length} roots)`}
          stage="LOCAL"
          glossaryKey="futures_flow"
          asOfUtc={flowQuery.data?.summaryAsOfUtc}
          beginnerSummary={
            isId
              ? "Kombinasi arah harga dan perubahan Open Interest (OI) membedakan reli kuat (uang baru masuk) vs reli rapuh (short covering semata)."
              : "Combining price direction with Open Interest change separates fresh conviction inflows from fragile short covering."
          }
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {futuresRoots.map((item) => {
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
        </FunnelPanel>
      )}

      {domain === "cot" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <FunnelPanel
              title={
                isId
                  ? `Anatomi Lengkap COT CFTC (${activeCotEntity ? formatContractLabel(activeCotEntity) : "—"})`
                  : `Complete CFTC COT Anatomy (${activeCotEntity ? formatContractLabel(activeCotEntity) : "—"})`
              }
              stage="RAW"
              glossaryKey="cot_asset_manager"
              asOfUtc={flowQuery.data?.summaryAsOfUtc}
              beginnerSummary={
                isId
                  ? "Semua pelaku asli CFTC ditampilkan utuh (Asset Manager, Leveraged Funds, Managed Money, Producer/Commercial, Swap Dealer, Non-Reportables) supaya kamu bisa menangkap 'faktor X' sebelum meringkas ke Speculator vs Commercial."
                  : "Every raw CFTC category (Asset Manager, Leveraged Funds, Managed Money, Producer/Commercial, Swap Dealer) is shown in full before local synthesis."
              }
              headerRight={
                <div className="flex items-center gap-1">
                  {(["combined", "futures"] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setCotScope(sc)}
                      className="font-mono-num rounded-[4px] px-2 py-0.5 text-[10px] uppercase"
                      style={{
                        background: cotScope === sc ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                        color: cotScope === sc ? "var(--accent-phi)" : "var(--ink-secondary)"
                      }}
                    >
                      {sc === "combined" ? "F+O Combined" : "Futures Only"}
                    </button>
                  ))}
                </div>
              }
            >
              {latestCotChart.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={latestCotChart} layout="vertical" margin={{ left: 20, right: 20 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis type="number" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                      <YAxis
                        type="category"
                        dataKey="category"
                        width={175}
                        tick={{ fill: "var(--ink-primary)", fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-strong)",
                          fontSize: 11
                        }}
                      />
                      <ReferenceLine x={0} stroke="var(--border-strong)" />
                      <Bar dataKey="net" radius={[2, 2, 2, 2]}>
                        {latestCotChart.map((c) => (
                          <Cell
                            key={c.code}
                            fill={c.net >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                  {isId ? "Menunggu sinkronisasi data COT." : "Awaiting COT raw sync."}
                </div>
              )}
            </FunnelPanel>
          </div>

          <div className="lg:col-span-5">
            <FunnelPanel
              title={isId ? "Kombinasi Lokal & Penjelasan Pelaku COT" : "Local Synthesis & COT Participants"}
              stage="LOCAL"
              glossaryKey="cot_leveraged_funds"
            >
              {cotLocalSynthesis && (
                <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="hairline-subtle p-2.5">
                    <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                      Speculator Net ({cotLocalSynthesis.reportDate})
                    </div>
                    <div
                      className="font-mono-num mt-0.5 text-sm font-semibold"
                      style={{ color: cotLocalSynthesis.specNet >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}
                    >
                      {cotLocalSynthesis.specNet >= 0 ? "+" : ""}
                      {formatNumber(cotLocalSynthesis.specNet, 0)}
                    </div>
                  </div>
                  <div className="hairline-subtle p-2.5">
                    <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                      Commercial / Dealer Net
                    </div>
                    <div
                      className="font-mono-num mt-0.5 text-sm font-semibold"
                      style={{ color: cotLocalSynthesis.commNet >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}
                    >
                      {cotLocalSynthesis.commNet >= 0 ? "+" : ""}
                      {formatNumber(cotLocalSynthesis.commNet, 0)}
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-2 text-xs">
                {latestCotChart.map((row) => (
                  <div
                    key={row.code}
                    className="hairline-subtle flex items-center justify-between gap-2 p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span>{row.category}</span>
                        {row.glossary && (
                          <button
                            type="button"
                            onClick={() => openGlossary(row.glossary!)}
                            style={{ color: "var(--accent-phi)" }}
                            title="Penjelasan kategori"
                          >
                            <BookOpen size={13} />
                          </button>
                        )}
                      </div>
                      <div className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                        L {formatNumber(row.long, 0)} · S {formatNumber(row.short, 0)} · Spr {formatNumber(row.spread, 0)}
                        {row.changeNet !== null ? ` · ΔNet ${row.changeNet >= 0 ? "+" : ""}${formatNumber(row.changeNet, 0)}` : ""}
                      </div>
                    </div>
                    <div className="font-mono-num text-right">
                      <div
                        className="font-semibold"
                        style={{
                          color: row.net >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
                        }}
                      >
                        {row.net >= 0 ? "+" : ""}
                        {formatNumber(row.net, 0)}
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                        OI {formatNumber(row.oi, 0)}
                        {row.top4Long !== null ? ` · T4 ${row.top4Long}%` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </FunnelPanel>
          </div>
        </div>
      )}

      <FunnelPanel
        title={
          isId
            ? `Tabel Bahan Mentah Penuh · ${activeTab.label} (${flowQuery.data?.rawCount ?? 0} baris)`
            : `Full Raw Anatomy Table · ${activeTab.label} (${flowQuery.data?.rawCount ?? 0} rows)`
        }
        stage="RAW"
        glossaryKey={activeTab.glossary}
        asOfUtc={flowQuery.data?.summaryAsOfUtc}
        rawContent={
          flowQuery.data?.summary ? (
            <pre
              className="font-mono-num max-h-96 overflow-auto rounded-[4px] p-3 text-[11px]"
              style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
            >
              {JSON.stringify(flowQuery.data.summary, null, 2)}
            </pre>
          ) : undefined
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                <th className="py-1.5 pr-3">Date / TS</th>
                <th className="py-1.5 pr-3">Entity</th>
                <th className="py-1.5 pr-3">Sub-Key / Category</th>
                <th className="py-1.5 pr-3">Source</th>
                <th className="py-1.5">Raw Fields</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {(flowQuery.data?.rawRows ?? []).slice(0, 100).map((row) => (
                <tr
                  key={`${row.domain}-${row.entityKey}-${row.recordTs}-${row.subKey}`}
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <td className="py-1.5 pr-3 whitespace-nowrap">{row.recordTs}</td>
                  <td className="py-1.5 pr-3 font-semibold" style={{ color: "var(--accent-phi)" }}>
                    {row.entityKey}
                  </td>
                  <td className="py-1.5 pr-3">{row.subKey}</td>
                  <td className="py-1.5 pr-3">{row.source}</td>
                  <td className="max-w-xl truncate py-1.5 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                    {JSON.stringify(row.payloadJson)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </FunnelPanel>
    </div>
  )
}
