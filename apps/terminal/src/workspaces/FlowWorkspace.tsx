import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { WatchDomainName } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { CotFunnelSection, formatContractLabel } from "./flow/CotFunnelSection"
import { FuturesFlowSection, formatCmeProductLabel } from "./flow/FuturesFlowSection"
import {
  CryptoDerivSection,
  EtfFlowsSection,
  FinraSection,
  SecInsiderSection,
  SovereignPhysicalSection
} from "./flow/FinraEtfCryptoInsiderSections"

type FlowTabId = WatchDomainName | "sovereign_physical"

const FLOW_TABS: readonly {
  readonly id: FlowTabId
  readonly apiDomain: WatchDomainName
  readonly labelId: string
  readonly labelEn: string
  readonly glossary?: string
}[] = [
  { id: "cot", apiDomain: "cot", labelId: "COT (Full CFTC Anatomy)", labelEn: "COT (Full CFTC Anatomy)", glossary: "cot_asset_manager" },
  { id: "futures_flow", apiDomain: "futures_flow", labelId: "CME Futures Flow", labelEn: "CME Futures Flow", glossary: "futures_flow" },
  { id: "finra", apiDomain: "finra", labelId: "FINRA Dark Pool", labelEn: "FINRA Dark Pool", glossary: "finra_short" },
  { id: "etf_flows", apiDomain: "etf_flows", labelId: "ETF Flows", labelEn: "ETF Flows", glossary: "etf_flows" },
  { id: "sovereign_physical", apiDomain: "etf_flows", labelId: "Sovereign & Fisik", labelEn: "Sovereign & Physical", glossary: "sovereign_physical_flows" },
  { id: "crypto_deriv", apiDomain: "crypto_deriv", labelId: "Crypto Derivatives", labelEn: "Crypto Derivatives", glossary: "crypto_deriv" },
  { id: "insider", apiDomain: "insider", labelId: "SEC Form 4 Insiders", labelEn: "SEC Form 4 Insiders", glossary: "sec_insider" }
]

function isSovereignPhysicalEntity(entity: string): boolean {
  const low = entity.toLowerCase()
  return (
    low.startsWith("tic_") ||
    low.startsWith("pboc") ||
    low.startsWith("lbma") ||
    low.startsWith("lme_") ||
    low.startsWith("cnn_") ||
    low.includes("sovereign")
  )
}

export function FlowWorkspace() {
  const { locale, openGlossary } = useTerminal()
  const [tabId, setTabId] = useState<FlowTabId>("cot")
  const [entity, setEntity] = useState<string>("")

  const activeTab = FLOW_TABS.find((t) => t.id === tabId) ?? FLOW_TABS[0]
  const domain = activeTab.apiDomain

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", domain, entity],
    queryFn: () => watchApi.flowDomain(domain, entity || undefined, domain === "cot" ? 1200 : 500)
  })

  const isId = locale === "id"
  const activeTabLabel = isId ? activeTab.labelId : activeTab.labelEn
  const effectiveEntity = entity || flowQuery.data?.entityKey || ""
  const allRawRows = flowQuery.data?.rawRows ?? []
  const rawRows =
    tabId === "sovereign_physical"
      ? allRawRows.filter((r) => isSovereignPhysicalEntity(r.entityKey) || r.source === "flows_periodic")
      : tabId === "etf_flows"
        ? allRawRows.filter((r) => !isSovereignPhysicalEntity(r.entityKey) && r.source !== "flows_periodic")
        : allRawRows
  const visibleEntities = (flowQuery.data?.availableEntities ?? []).filter((e) =>
    tabId === "sovereign_physical"
      ? isSovereignPhysicalEntity(e)
      : tabId === "etf_flows"
        ? !isSovereignPhysicalEntity(e)
        : true
  )
  const summary = flowQuery.data?.summary ?? null
  const asOfUtc = flowQuery.data?.summaryAsOfUtc

  const formatEntityLabel = (e: string) => {
    if (domain === "cot") return formatContractLabel(e)
    if (domain === "futures_flow") return formatCmeProductLabel(e)
    return e
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {FLOW_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTabId(t.id)
                setEntity("")
              }}
              className="font-mono-num min-h-8 cursor-pointer rounded-[4px] px-3 py-1.5 text-xs font-medium"
              style={{
                background: tabId === t.id ? "var(--accent-phi-soft)" : "var(--bg-surface)",
                color: tabId === t.id ? "var(--accent-phi)" : "var(--ink-secondary)",
                border:
                  tabId === t.id
                    ? "1px solid var(--border-strong)"
                    : "1px solid var(--border-subtle)"
              }}
            >
              {isId ? t.labelId : t.labelEn}
            </button>
          ))}
        </div>

        {visibleEntities.length > 0 && (
          <select
            value={effectiveEntity}
            onChange={(e) => setEntity(e.target.value)}
            className="font-mono-num min-h-8 rounded-[4px] px-2.5 py-1.5 text-xs"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", color: "var(--ink-primary)" }}
          >
            {domain !== "cot" && (
              <option value="">
                {isId ? "Semua Entitas / Kontrak" : "All Entities / Contracts"} (
                {visibleEntities.length})
              </option>
            )}
            {visibleEntities.map((e) => (
              <option key={e} value={e}>
                {formatEntityLabel(e)}
              </option>
            ))}
          </select>
        )}
      </div>

      {flowQuery.isLoading && (
        <div className="hairline-panel p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
          {isId ? `Memuat data & chart ${activeTabLabel}...` : `Loading ${activeTabLabel} data & charts...`}
        </div>
      )}

      {flowQuery.isError && (
        <div className="hairline-panel flex items-center justify-between p-4 text-xs" style={{ color: "var(--semantic-loss)" }}>
          <span>{isId ? "Gagal memuat data domain Flow." : "Failed to load Flow domain data."}</span>
          <button
            type="button"
            onClick={() => flowQuery.refetch()}
            className="rounded-[4px] px-2.5 py-1 font-medium"
            style={{ background: "var(--bg-subtle)", color: "var(--ink-primary)" }}
          >
            {isId ? "Coba lagi" : "Retry"}
          </button>
        </div>
      )}

      {!flowQuery.isLoading && !flowQuery.isError && (
        <>
          {tabId === "cot" && (
            <CotFunnelSection
              rawRows={rawRows}
              summary={summary}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
              openGlossary={openGlossary}
            />
          )}
          {tabId === "futures_flow" && (
            <FuturesFlowSection
              summary={summary}
              rawRows={rawRows}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {tabId === "finra" && (
            <FinraSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {tabId === "etf_flows" && (
            <EtfFlowsSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {tabId === "sovereign_physical" && (
            <SovereignPhysicalSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {tabId === "crypto_deriv" && (
            <CryptoDerivSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {tabId === "insider" && (
            <SecInsiderSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
        </>
      )}

      <FunnelPanel
        title={
          isId
            ? `Lapisan 1 Corong · Tabel Bahan Mentah Penuh · ${activeTabLabel} (${rawRows.length} baris)`
            : `Funnel Stage 1 · Full Raw Anatomy Table · ${activeTabLabel} (${rawRows.length} rows)`
        }
        stage="RAW"
        glossaryKey={activeTab.glossary}
        asOfUtc={asOfUtc}
        rawContent={
          summary ? (
            <pre
              className="font-mono-num max-h-96 overflow-auto rounded-[4px] p-3 text-[11px]"
              style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
            >
              {JSON.stringify(summary, null, 2)}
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
              {rawRows.slice(0, 100).map((row) => (
                <tr
                  key={`${row.domain}-${row.entityKey}-${row.recordTs}-${row.subKey}`}
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <td className="py-1.5 pr-3 whitespace-nowrap">{row.recordTs}</td>
                  <td className="py-1.5 pr-3 font-semibold" style={{ color: "var(--accent-phi)" }}>
                    {formatEntityLabel(row.entityKey)}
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
