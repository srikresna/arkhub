import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { WatchDomainName } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { CotFunnelSection, formatContractLabel } from "./flow/CotFunnelSection"
import { FuturesFlowSection } from "./flow/FuturesFlowSection"
import {
  CryptoDerivSection,
  EtfFlowsSection,
  FinraSection,
  SecInsiderSection
} from "./flow/FinraEtfCryptoInsiderSections"

const FLOW_TABS: readonly { readonly domain: WatchDomainName; readonly label: string; readonly glossary?: string }[] = [
  { domain: "cot", label: "COT (Full CFTC Anatomy)", glossary: "cot_asset_manager" },
  { domain: "futures_flow", label: "CME Futures Flow", glossary: "futures_flow" },
  { domain: "finra", label: "FINRA Dark Pool", glossary: "finra_short" },
  { domain: "etf_flows", label: "ETF Flows", glossary: "etf_flows" },
  { domain: "crypto_deriv", label: "Crypto Derivatives", glossary: "crypto_deriv" },
  { domain: "insider", label: "SEC Form 4 Insiders", glossary: "sec_insider" }
]

export function FlowWorkspace() {
  const { locale, openGlossary } = useTerminal()
  const [domain, setDomain] = useState<WatchDomainName>("cot")
  const [entity, setEntity] = useState<string>("")

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", domain, entity],
    queryFn: () => watchApi.flowDomain(domain, entity || undefined, domain === "cot" ? 1200 : 500)
  })

  const isId = locale === "id"
  const activeTab = FLOW_TABS.find((t) => t.domain === domain) ?? FLOW_TABS[0]
  const effectiveEntity = entity || flowQuery.data?.entityKey || ""
  const rawRows = flowQuery.data?.rawRows ?? []
  const summary = flowQuery.data?.summary ?? null
  const asOfUtc = flowQuery.data?.summaryAsOfUtc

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
            value={effectiveEntity}
            onChange={(e) => setEntity(e.target.value)}
            className="font-mono-num rounded-[4px] px-2.5 py-1.5 text-xs"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", color: "var(--ink-primary)" }}
          >
            {domain !== "cot" && (
              <option value="">
                {isId ? "Semua Entitas / Kontrak" : "All Entities / Contracts"} (
                {flowQuery.data.availableEntities.length})
              </option>
            )}
            {flowQuery.data.availableEntities.map((e) => (
              <option key={e} value={e}>
                {domain === "cot" ? formatContractLabel(e) : e}
              </option>
            ))}
          </select>
        )}
      </div>

      {flowQuery.isLoading && (
        <div className="hairline-panel p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
          {isId ? `Memuat data & chart ${activeTab.label}...` : `Loading ${activeTab.label} data & charts...`}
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
          {domain === "cot" && (
            <CotFunnelSection
              rawRows={rawRows}
              summary={summary}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
              openGlossary={openGlossary}
            />
          )}
          {domain === "futures_flow" && (
            <FuturesFlowSection
              summary={summary}
              rawRows={rawRows}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {domain === "finra" && (
            <FinraSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {domain === "etf_flows" && (
            <EtfFlowsSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {domain === "crypto_deriv" && (
            <CryptoDerivSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {domain === "insider" && (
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
            ? `Lapisan 1 Corong · Tabel Bahan Mentah Penuh · ${activeTab.label} (${flowQuery.data?.rawCount ?? 0} baris)`
            : `Funnel Stage 1 · Full Raw Anatomy Table · ${activeTab.label} (${flowQuery.data?.rawCount ?? 0} rows)`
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
                    {domain === "cot" ? formatContractLabel(row.entityKey) : row.entityKey}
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
