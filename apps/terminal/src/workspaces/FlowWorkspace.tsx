import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { WatchDomainName } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { buildWikiUrl, findNavItem } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { RichMetricChart } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { CotFunnelSection, formatContractLabel } from "./flow/CotFunnelSection"
import { FuturesFlowSection, formatCmeProductLabel } from "./flow/FuturesFlowSection"
import {
  CryptoDerivSection,
  EtfFlowsSection,
  FinraSection,
  SecInsiderSection,
  SovereignPhysicalSection
} from "./flow/FinraEtfCryptoInsiderSections"

type FlowSubView = "cot" | "futures_flow" | "etf_flows" | "sovereign_physical" | "finra" | "insider" | "crypto_deriv"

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
  const { page, locale, openGlossary } = useTerminal()
  const isId = locale === "id"

  const [etfMode, setEtfMode] = useState<"etf_flows" | "sovereign_physical">("etf_flows")
  const [equityMode, setEquityMode] = useState<"finra" | "insider">("finra")
  const [entityByPage, setEntityByPage] = useState<Record<string, string>>({})

  const subView: FlowSubView =
    page === "flow_cme"
      ? "futures_flow"
      : page === "flow_etf"
        ? etfMode
        : page === "flow_equity"
          ? equityMode
          : page === "flow_crypto"
            ? "crypto_deriv"
            : "cot"

  const apiDomain: WatchDomainName =
    subView === "sovereign_physical" ? "etf_flows" : subView

  const entity = entityByPage[subView] ?? ""
  const setEntity = (val: string) =>
    setEntityByPage((prev) => ({ ...prev, [subView]: val }))

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", apiDomain, entity],
    queryFn: () =>
      watchApi.flowDomain(apiDomain, entity || undefined, apiDomain === "cot" ? 1200 : 500)
  })

  const breadthQuery = useQuery({
    queryKey: ["watch", "series-batch", "breadth"],
    queryFn: () =>
      watchApi.seriesBatch(["BREADTH:PCT_ADVANCING", "BREADTH:EW_CW_SPREAD"], "1Y"),
    enabled: page === "flow_equity"
  })

  const effectiveEntity = entity || flowQuery.data?.entityKey || ""
  const allRawRows = flowQuery.data?.rawRows ?? []
  const rawRows =
    subView === "sovereign_physical"
      ? allRawRows.filter((r) => isSovereignPhysicalEntity(r.entityKey) || r.source === "flows_periodic")
      : subView === "etf_flows"
        ? allRawRows.filter((r) => !isSovereignPhysicalEntity(r.entityKey) && r.source !== "flows_periodic")
        : allRawRows

  const visibleEntities = (flowQuery.data?.availableEntities ?? []).filter((e) =>
    subView === "sovereign_physical"
      ? isSovereignPhysicalEntity(e)
      : subView === "etf_flows"
        ? !isSovereignPhysicalEntity(e)
        : true
  )

  const summary = flowQuery.data?.summary ?? null
  const asOfUtc = flowQuery.data?.summaryAsOfUtc
  const navItem = findNavItem(page)

  const formatEntityLabel = (e: string) => {
    if (apiDomain === "cot") return formatContractLabel(e)
    if (apiDomain === "futures_flow") return formatCmeProductLabel(e)
    return e
  }

  const finraRollupPoints = useMemo(() => {
    const rollup = flowQuery.data?.dailyRollup ?? []
    return rollup.map((r) => [r.tradeDate, Number((r.shortRatio * 100).toFixed(2))] as const)
  }, [flowQuery.data?.dailyRollup])

  const breadthAdvPoints = breadthQuery.data?.series["BREADTH:PCT_ADVANCING"]?.points ?? []
  const breadthSpreadPoints = breadthQuery.data?.series["BREADTH:EW_CW_SPREAD"]?.points ?? []

  const verdictInput = useMemo(() => {
    if (subView === "finra" && finraRollupPoints.length > 0) {
      const last = finraRollupPoints[finraRollupPoints.length - 1]
      const prev = finraRollupPoints[Math.max(0, finraRollupPoints.length - 6)]
      return {
        metricId: "FINRA_SHORT",
        label: effectiveEntity || "FINRA Dark Pool",
        lang: locale,
        value: last[1],
        unit: "%",
        asOf: last[0],
        freq: "D" as const,
        delta: last[1] - prev[1],
        deltaWindowLabel: isId ? "5h" : "5d",
        extra: { symbol: effectiveEntity || "Market" }
      }
    }
    return null
  }, [subView, finraRollupPoints, effectiveEntity, locale, isId])

  const csvRows = useMemo(
    () =>
      rawRows.slice(0, 200).map((row) => ({
        date: row.recordTs,
        entity: row.entityKey,
        sub_key: row.subKey,
        source: row.source,
        payload: JSON.stringify(row.payloadJson)
      })),
    [rawRows]
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {page === "flow_etf" && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEtfMode("etf_flows")}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px]",
                  etfMode === "etf_flows"
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                )}
              >
                {isId ? "Arus Spot ETF" : "Spot ETF Flows"}
              </button>
              <button
                type="button"
                onClick={() => setEtfMode("sovereign_physical")}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px]",
                  etfMode === "sovereign_physical"
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                )}
              >
                {isId ? "Cadangan Sovereign & Fisik" : "Sovereign & Physical"}
              </button>
            </div>
          )}

          {page === "flow_equity" && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEquityMode("finra")}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px]",
                  equityMode === "finra"
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                )}
              >
                {isId ? "Breadth & FINRA Dark Pool" : "Breadth & FINRA Dark Pool"}
              </button>
              <button
                type="button"
                onClick={() => setEquityMode("insider")}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-[11px]",
                  equityMode === "insider"
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                )}
              >
                {isId ? "SEC Form 4 Insiders" : "SEC Form 4 Insiders"}
              </button>
            </div>
          )}

          {page !== "flow_etf" && page !== "flow_equity" && (
            <span className="text-xs text-[var(--ink-secondary)]">
              {isId ? navItem.subtitleId : navItem.subtitleEn}
            </span>
          )}
        </div>

        {visibleEntities.length > 0 && (
          <select
            value={effectiveEntity}
            onChange={(e) => setEntity(e.target.value)}
            aria-label={isId ? "Pilih kontrak atau entitas" : "Select contract or entity"}
            className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2.5 text-xs text-foreground"
          >
            {apiDomain !== "cot" && (
              <option value="">
                {isId ? "Semua Entitas" : "All Entities"} ({visibleEntities.length})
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

      {page === "flow_equity" && equityMode === "finra" && breadthAdvPoints.length > 1 && (
        <RichMetricChart
          title={isId ? "Ekuitas Breadth · % Saham Naik (Advancing)" : "Equity Breadth · % Advancing"}
          seriesId="BREADTH:PCT_ADVANCING"
          unit="%"
          points={breadthAdvPoints}
          defaultRange="3M"
          overlayOptions={
            breadthSpreadPoints.length > 1
              ? [
                  {
                    id: "BREADTH:EW_CW_SPREAD",
                    label: "Equal-Weight vs Cap-Weight Spread",
                    unit: "%",
                    points: breadthSpreadPoints
                  }
                ]
              : []
          }
          wikiHref={buildWikiUrl(navItem.wikiSlug)}
          height={240}
        />
      )}

      {page === "flow_equity" && equityMode === "finra" && finraRollupPoints.length > 1 && (
        <RichMetricChart
          title={
            isId
              ? `FINRA Dark Pool · Rasio Short Volume Teragregasi (${effectiveEntity || "All"})`
              : `FINRA Dark Pool · Aggregated Daily Short Ratio (${effectiveEntity || "All"})`
          }
          subtitle={
            isId
              ? "Volume-weighted lintas seluruh venue FINRA per tanggal perdagangan (SUM short / SUM total)"
              : "Volume-weighted across all FINRA venues per trade date (SUM short / SUM total)"
          }
          unit="%"
          points={finraRollupPoints}
          defaultRange="3M"
          wikiHref={buildWikiUrl(navItem.wikiSlug)}
          height={240}
        />
      )}

      {verdictInput && <LiveVerdictBanner input={verdictInput} />}

      {flowQuery.isLoading && (
        <div className="hairline-panel p-6 text-center text-xs text-[var(--ink-muted)]">
          {isId ? "Memuat data arus institusi..." : "Loading institutional flow data..."}
        </div>
      )}

      {flowQuery.isError && (
        <div className="hairline-panel flex items-center justify-between p-4 text-xs text-[var(--semantic-loss)]">
          <span>{isId ? "Gagal memuat data domain Flow." : "Failed to load Flow domain data."}</span>
          <button
            type="button"
            onClick={() => flowQuery.refetch()}
            className="cursor-pointer rounded-[4px] bg-secondary px-2.5 py-1 font-medium text-foreground"
          >
            {isId ? "Coba lagi" : "Retry"}
          </button>
        </div>
      )}

      {!flowQuery.isLoading && !flowQuery.isError && (
        <>
          {subView === "cot" && (
            <CotFunnelSection
              rawRows={rawRows}
              summary={summary}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
              openGlossary={openGlossary}
            />
          )}
          {subView === "futures_flow" && (
            <FuturesFlowSection
              summary={summary}
              rawRows={rawRows}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {subView === "finra" && (
            <FinraSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {subView === "etf_flows" && (
            <EtfFlowsSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {subView === "sovereign_physical" && (
            <SovereignPhysicalSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {subView === "crypto_deriv" && (
            <CryptoDerivSection
              summary={summary}
              rawRows={rawRows}
              activeEntity={effectiveEntity}
              asOfUtc={asOfUtc}
              isId={isId}
            />
          )}
          {subView === "insider" && (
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

      <CollapsibleDeepDive
        title={
          isId
            ? `Tabel Data Mentah & Audit Payload (${rawRows.length} baris)`
            : `Raw Domain Table & Payload Audit (${rawRows.length} rows)`
        }
        badge={apiDomain.toUpperCase()}
        csvFilename={`flow_${subView}`}
        csvRows={csvRows}
        wikiHref={buildWikiUrl(navItem.wikiSlug)}
        isId={isId}
      >
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[var(--ink-muted)]">
                <th className="py-1.5 pr-3">Date / TS</th>
                <th className="py-1.5 pr-3">Entity</th>
                <th className="py-1.5 pr-3">Sub-Key</th>
                <th className="py-1.5 pr-3">Source</th>
                <th className="py-1.5">Raw Fields</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {rawRows.slice(0, 100).map((row) => (
                <tr
                  key={`${row.domain}-${row.entityKey}-${row.recordTs}-${row.subKey}`}
                  className="border-b border-border/60"
                >
                  <td className="py-1.5 pr-3 whitespace-nowrap">{row.recordTs}</td>
                  <td className="py-1.5 pr-3 font-semibold text-[var(--accent-phi)]">
                    {formatEntityLabel(row.entityKey)}
                  </td>
                  <td className="py-1.5 pr-3">{row.subKey}</td>
                  <td className="py-1.5 pr-3">{row.source}</td>
                  <td className="max-w-xl truncate py-1.5 text-[11px] text-[var(--ink-secondary)]">
                    {JSON.stringify(row.payloadJson)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
