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
import { ContrarianDivergenceStrip } from "@/components/InstRetailDivergencePanel"
import { CotFunnelSection, formatContractLabel } from "./flow/CotFunnelSection"
import { FuturesFlowSection, formatCmeProductLabel } from "./flow/FuturesFlowSection"
import { FlowDivergenceView } from "./flow/FlowDivergenceView"
import { FlowHyperliquidFundingCard } from "./flow/FlowHyperliquidFundingCard"
import {
  formatEtfEntityLabel,
  humanizeDomainBadge
} from "./flow/flowLabels"
import {
  CryptoDerivSection,
  EtfFlowsSection,
  FinraSection,
  SecInsiderSection,
  SovereignPhysicalSection
} from "./flow/FinraEtfCryptoInsiderSections"
import {
  ExtendedBreadthCard,
  F13EtfCrowdingCard,
  OfacShadowFleetCard,
  SectorRotationCorporateCard
} from "./flow/FlowI092Panels"
import { FlowI095CryptoInstCard } from "./flow/FlowI095CryptoInstCard"
import { FlowI095MetalsEnergyCard } from "./flow/FlowI095MetalsEnergyCard"
import { FlowI096CotExpandedCard } from "./flow/FlowI096CotExpandedCard"
import { FlowI096CryptoCharts } from "./flow/FlowI096CryptoCharts"
import { FlowI096EnergyChart } from "./flow/FlowI096EnergyChart"
import { QuantGexCtaRvPanel } from "./quant/QuantGexCtaRvPanel"
import {
  computeFlowVerdict,
  isSovereignPhysicalEntity,
  SYMBOL_TO_CME_CODE,
  SYMBOL_TO_COT_CODE,
  SYMBOL_TO_CRYPTO_ENTITY,
  type FlowSubView
} from "./flow/flowVerdict"

export function FlowWorkspace() {
  const { page, setPage, locale, activeSymbol, openGlossary } = useTerminal()
  const isId = locale === "id"
  const isDivergencePage = page === "flow_divergence"

  const [etfMode, setEtfMode] = useState<"etf_flows" | "sovereign_physical">("etf_flows")
  const [etfAssetMetric, setEtfAssetMetric] = useState<"btc" | "eth" | "gld" | "slv">("btc")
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

  const defaultEntityForSymbol = useMemo(() => {
    const sym = activeSymbol.toUpperCase()
    if (subView === "cot") return SYMBOL_TO_COT_CODE[sym] ?? ""
    if (subView === "futures_flow") return SYMBOL_TO_CME_CODE[sym] ?? ""
    if (subView === "crypto_deriv") return SYMBOL_TO_CRYPTO_ENTITY[sym] ?? ""
    return ""
  }, [activeSymbol, subView])

  const hasExplicitEntity = Object.prototype.hasOwnProperty.call(entityByPage, subView)
  const entity = hasExplicitEntity ? entityByPage[subView] : defaultEntityForSymbol
  const setEntity = (val: string) =>
    setEntityByPage((prev) => ({ ...prev, [subView]: val }))

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", apiDomain, entity],
    queryFn: async ({ signal }) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 12_000)
      const onParentAbort = () => controller.abort()
      signal.addEventListener("abort", onParentAbort, { once: true })
      try {
        return await watchApi.flowDomain(
          apiDomain,
          entity || undefined,
          apiDomain === "cot" ? 1200 : 500,
          { signal: controller.signal }
        )
      } finally {
        clearTimeout(timer)
        signal.removeEventListener("abort", onParentAbort)
      }
    },
    retry: 1,
    retryDelay: 1000,
    enabled: !isDivergencePage
  })

  const breadthQuery = useQuery({
    queryKey: ["watch", "series-batch", "breadth"],
    queryFn: () =>
      watchApi.seriesBatch(["BREADTH:PCT_ADVANCING", "BREADTH:EW_CW_SPREAD"], "1Y"),
    enabled: page === "flow_equity"
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro,
    enabled: !isDivergencePage
  })

  const deepBundles = macroQuery.data?.deepBundles ?? null
  const macroAsOfUtc = macroQuery.data?.asOfUtc ?? null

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
    if (apiDomain === "etf_flows") return formatEtfEntityLabel(e)
    return e
  }

  const finraRollupPoints = useMemo(() => {
    const rollup = flowQuery.data?.dailyRollup ?? []
    return rollup.map((r) => [r.tradeDate, Number((r.shortRatio * 100).toFixed(2))] as const)
  }, [flowQuery.data?.dailyRollup])

  const breadthAdvPoints = breadthQuery.data?.series["BREADTH:PCT_ADVANCING"]?.points ?? []
  const breadthSpreadPoints = breadthQuery.data?.series["BREADTH:EW_CW_SPREAD"]?.points ?? []

  const { verdictInput, directVerdict } = useMemo(
    () =>
      computeFlowVerdict({
        subView,
        finraRollupPoints,
        effectiveEntity,
        etfAssetMetric,
        locale,
        isId,
        rawRows,
        summary,
        asOfUtc
      }),
    [subView, finraRollupPoints, effectiveEntity, etfAssetMetric, locale, isId, rawRows, summary, asOfUtc]
  )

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

  if (isDivergencePage) {
    return <FlowDivergenceView />
  }

  return (
    <div className="space-y-4">
      <ContrarianDivergenceStrip onOpenDivergencePage={() => setPage("flow_divergence")} />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {page === "flow_etf" && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setEtfMode("etf_flows")}
                className={cn(
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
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
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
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
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setEquityMode("finra")}
                className={cn(
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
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
                  "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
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
            className="font-mono-num min-h-[36px] rounded-[4px] border border-border bg-secondary px-2.5 text-xs text-foreground sm:min-h-8"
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
          key="flow-equity-breadth-advancing"
          title={isId ? "Ekuitas Breadth · % Saham Naik (Advancing)" : "Equity Breadth · % Advancing"}
          subtitle={
            isId
              ? "Persentase konstituen S&P 500 yang ditutup naik pada hari perdagangan"
              : "Percentage of S&P 500 constituents advancing on the trading day"
          }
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
          wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
          height={240}
        />
      )}

      {page === "flow_equity" && equityMode === "finra" && finraRollupPoints.length > 1 && (
        <RichMetricChart
          key={`flow-finra-short-${effectiveEntity || "all"}`}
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
          wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
          height={240}
        />
      )}

      {(verdictInput || directVerdict) && (
        <LiveVerdictBanner
          input={verdictInput}
          verdict={directVerdict}
          label={isId ? `Kesimpulan Live · ${navItem.labelId}` : `Live Verdict · ${navItem.labelEn}`}
        />
      )}

      {flowQuery.isLoading && (
        <div className="hairline-panel p-6 text-center text-xs text-[var(--ink-muted)]">
          {isId ? "Memuat data arus institusi..." : "Loading institutional flow data..."}
        </div>
      )}

      {flowQuery.isError && (
        <div className="hairline-panel flex flex-wrap items-center justify-between gap-2 p-4 text-xs text-[var(--semantic-loss)]">
          <span>
            {isId
              ? `Gagal memuat data ${humanizeDomainBadge(apiDomain)}.`
              : `Failed to load ${humanizeDomainBadge(apiDomain)} data.`}
            {flowQuery.error instanceof Error && flowQuery.error.message
              ? ` (${flowQuery.error.message})`
              : ""}
          </span>
          <button
            type="button"
            onClick={() => flowQuery.refetch()}
            className="min-h-[36px] cursor-pointer rounded-[4px] bg-secondary px-3 py-1 font-medium text-foreground sm:min-h-7"
          >
            {isId ? "Coba lagi" : "Retry"}
          </button>
        </div>
      )}

      {!flowQuery.isLoading && !flowQuery.isError && (
        <div className="space-y-4">
          {subView === "cot" && (
            <div className="space-y-4">
              <CotFunnelSection
                rawRows={rawRows}
                summary={summary}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
                openGlossary={openGlossary}
              />
              <FlowI096CotExpandedCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
                activeEntity={effectiveEntity}
                onSelectContract={(code) => setEntity(code)}
              />
              <FlowI095MetalsEnergyCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
          {subView === "futures_flow" && (
            <div className="space-y-4">
              <FuturesFlowSection
                summary={summary}
                rawRows={rawRows}
                activeSymbol={activeSymbol}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
              />
              <FlowI095MetalsEnergyCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
              <FlowI096EnergyChart
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
          {subView === "finra" && (
            <div className="space-y-4">
              <FinraSection
                summary={summary}
                rawRows={rawRows}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
              />
              <ExtendedBreadthCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
              <SectorRotationCorporateCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
          {subView === "etf_flows" && (
            <div className="space-y-4">
              <EtfFlowsSection
                summary={summary}
                rawRows={rawRows}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
                assetMetric={etfAssetMetric}
                onAssetMetricChange={setEtfAssetMetric}
              />
              <F13EtfCrowdingCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
          {subView === "sovereign_physical" && (
            <div className="space-y-4">
              <SovereignPhysicalSection
                summary={summary}
                rawRows={rawRows}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
              />
              <FlowI095MetalsEnergyCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
              <FlowI096EnergyChart
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
              <OfacShadowFleetCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
          {subView === "crypto_deriv" && (
            <div className="space-y-4">
              <CryptoDerivSection
                summary={summary}
                rawRows={rawRows}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
              />
              <FlowHyperliquidFundingCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
              <FlowI095CryptoInstCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
              <FlowI096CryptoCharts
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
          {subView === "insider" && (
            <div className="space-y-4">
              <SecInsiderSection
                summary={summary}
                rawRows={rawRows}
                activeEntity={effectiveEntity}
                asOfUtc={asOfUtc}
                isId={isId}
              />
              <SectorRotationCorporateCard
                isId={isId}
                deepBundles={deepBundles}
                asOfUtc={macroAsOfUtc}
              />
            </div>
          )}
        </div>
      )}

      {page === "flow_cme" && <QuantGexCtaRvPanel />}

      <CollapsibleDeepDive
        title={
          isId
            ? `Tabel Data Mentah & Rincian Audit (${rawRows.length} baris)`
            : `Raw Domain Table & Audit Details (${rawRows.length} ${rawRows.length === 1 ? "row" : "rows"})`
        }
        badge={humanizeDomainBadge(apiDomain)}
        csvFilename={`flow_${subView}`}
        csvRows={csvRows}
        wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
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
                  key={`${row.domain}-${row.entityKey}-${row.recordTs}-${row.subKey}-${row.source}`}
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
