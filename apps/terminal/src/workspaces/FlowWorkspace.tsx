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

const COT_CATEGORY_GLOSSARY: Record<string, string> = {
  "Asset Manager": "cot_asset_manager",
  "Leveraged Funds": "cot_leveraged_funds",
  "Managed Money": "cot_managed_money",
  "Producer/Merchant": "cot_producer_commercial",
  "Swap Dealer": "cot_swap_dealer"
}

export function FlowWorkspace() {
  const { locale, openGlossary } = useTerminal()
  const [domain, setDomain] = useState<WatchDomainName>("cot")
  const [entity, setEntity] = useState<string>("")

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", domain, entity],
    queryFn: () => watchApi.flowDomain(domain, entity || undefined, 400)
  })

  const isId = locale === "id"
  const activeTab = FLOW_TABS.find((t) => t.domain === domain) ?? FLOW_TABS[0]

  const latestCotChart = useMemo(() => {
    if (domain !== "cot") return []
    const rows = flowQuery.data?.rawRows ?? []
    if (rows.length === 0) return []
    const targetEntity = entity || rows[0]?.entityKey
    const entityRows = rows.filter((r) => r.entityKey === targetEntity)
    const latestDate = entityRows[0]?.recordTs
    return entityRows
      .filter((r) => r.recordTs === latestDate)
      .map((r) => {
        const p = r.payloadJson
        const longV = typeof p.long === "number" ? p.long : 0
        const shortV = typeof p.short === "number" ? p.short : 0
        return {
          category: String(p.category ?? r.subKey),
          net: longV - shortV,
          long: longV,
          short: shortV,
          spread: typeof p.spread === "number" ? p.spread : 0,
          oi: typeof p.open_interest_all === "number" ? p.open_interest_all : 0,
          pctOi: typeof p.pct_of_oi === "number" ? p.pct_of_oi : null,
          reportType: String(p.report_type ?? ""),
          reportDate: r.recordTs
        }
      })
  }, [domain, flowQuery.data?.rawRows, entity])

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
                {e}
              </option>
            ))}
          </select>
        )}
      </div>

      {domain === "cot" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <FunnelPanel
              title={
                isId
                  ? `Anatomi Lengkap COT CFTC (${entity || flowQuery.data?.rawRows[0]?.entityKey || "—"})`
                  : `Complete CFTC COT Anatomy (${entity || flowQuery.data?.rawRows[0]?.entityKey || "—"})`
              }
              stage="RAW"
              glossaryKey="cot_asset_manager"
              asOfUtc={flowQuery.data?.summaryAsOfUtc}
              beginnerSummary={
                isId
                  ? "Semua pelaku asli CFTC ditampilkan utuh (Asset Manager, Leveraged Funds, Managed Money, Producer/Commercial, Swap Dealer, Non-Reportables) supaya kamu bisa menangkap 'faktor X' sebelum meringkas ke Speculator vs Commercial."
                  : "Every raw CFTC category (Asset Manager, Leveraged Funds, Managed Money, Producer/Commercial, Swap Dealer) is shown in full before local synthesis."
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
                        width={130}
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
                            key={c.category}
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
              title={isId ? "Penjelasan Pelaku COT & Kombinasi Lokal" : "COT Participants & Local Synthesis"}
              stage="LOCAL"
              glossaryKey="cot_leveraged_funds"
            >
              <div className="space-y-2 text-xs">
                {latestCotChart.map((row) => {
                  const gKey = COT_CATEGORY_GLOSSARY[row.category]
                  return (
                    <div
                      key={row.category}
                      className="hairline-subtle flex items-center justify-between gap-2 p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <span>{row.category}</span>
                          {gKey && (
                            <button
                              type="button"
                              onClick={() => openGlossary(gKey)}
                              style={{ color: "var(--accent-phi)" }}
                              title="Penjelasan kategori"
                            >
                              <BookOpen size={13} />
                            </button>
                          )}
                        </div>
                        <div className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                          L {formatNumber(row.long, 0)} · S {formatNumber(row.short, 0)} · Spr {formatNumber(row.spread, 0)}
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
                        </div>
                      </div>
                    </div>
                  )
                })}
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
