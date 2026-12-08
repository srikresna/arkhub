import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { WatchDomainName } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type I095CryptoInstBundle, type I095MetalsEnergyBundle, type I096CotMatrix30Bundle } from "@/lib/api"
import { formatEiaWowChange, isFiniteNum as isNum } from "@/lib/i096Format"
import { buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { RichMetricChart } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { ContrarianDivergenceStrip } from "@/components/InstRetailDivergencePanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CotFunnelSection, formatContractLabel } from "./flow/CotFunnelSection"
import { FuturesFlowSection, formatCmeProductLabel } from "./flow/FuturesFlowSection"
import { FlowDivergenceView } from "./flow/FlowDivergenceView"
import { FlowHyperliquidFundingCard } from "./flow/FlowHyperliquidFundingCard"
import { formatEtfEntityLabel, humanizeDomainBadge } from "./flow/flowLabels"
import {
  CryptoDerivSection,
  EtfFlowsSection,
  FinraSection,
  SecInsiderSection,
  SovereignPhysicalSection
} from "./flow/FinraEtfCryptoInsiderSections"
import { ExtendedBreadthCard, F13EtfCrowdingCard, OfacShadowFleetCard, SectorRotationCorporateCard } from "./flow/FlowI092Panels"
import { QuantGexCtaRvPanel } from "./quant/QuantGexCtaRvPanel"
import {
  computeFlowVerdict,
  isSovereignPhysicalEntity,
  SYMBOL_TO_CME_CODE,
  SYMBOL_TO_COT_CODE,
  SYMBOL_TO_CRYPTO_ENTITY,
  type FlowSubView
} from "./flow/flowVerdict"

const ENTITY_TO_SYMBOL_MAP: Readonly<Record<string, string>> = {
  GC: "XAUUSD", OG: "XAUUSD", GOLD: "XAUUSD", SI: "XAGUSD", SILVER: "XAGUSD",
  HG: "HG1", COPPER: "HG1", CL: "CL1", LO: "CL1", CRUDE: "CL1", BZ: "BZ1",
  ES: "ES1", NQ: "NQ1", YM: "YM1", BTC: "BTCUSD", "BTC-USDT-SWAP": "BTCUSD",
  ETH: "ETHUSD", "ETH-USDT-SWAP": "ETHUSD", DX: "DXY", "6E": "EURUSD", EUR: "EURUSD",
  "6J": "USDJPY", JPY: "USDJPY", "6B": "GBPUSD", GBP: "GBPUSD", "6A": "AUDUSD",
  AUD: "AUDUSD", "6C": "USDCAD", CAD: "USDCAD", "6S": "USDCHF", CHF: "USDCHF",
  "6N": "NZDUSD", NZD: "NZDUSD"
}

export function resolveFlowDeepDiveSymbol(input: {
  readonly page: PageId
  readonly subView: FlowSubView
  readonly effectiveEntity: string
  readonly etfAssetMetric: "btc" | "eth" | "gld" | "slv"
  readonly activeSymbol: string
}): string {
  const ent = input.effectiveEntity.trim().toUpperCase()
  if (ent && ENTITY_TO_SYMBOL_MAP[ent]) return ENTITY_TO_SYMBOL_MAP[ent]
  if (ent.startsWith("BTC")) return "BTCUSD"
  if (ent.startsWith("ETH")) return "ETHUSD"
  if (input.page === "flow_etf") {
    const map = { btc: "BTCUSD", eth: "ETHUSD", gld: "XAUUSD", slv: "XAGUSD" } as const
    return map[input.etfAssetMetric]
  }
  if (input.page === "flow_equity") return "ES1"
  if (input.page === "flow_crypto") return "BTCUSD"
  return input.activeSymbol || "XAUUSD"
}

export interface FlowDeskBridgeSummary {
  readonly targetPage: PageId
  readonly badge: string
  readonly summaryId: string
  readonly summaryEn: string
}

export function resolveFlowDeskBridge(
  subView: FlowSubView,
  deepBundles: Record<string, unknown> | null | undefined,
  isId: boolean
): FlowDeskBridgeSummary | null {
  const metals = (deepBundles?.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
  const crypto = (deepBundles?.i095_crypto_inst ?? null) as I095CryptoInstBundle | null
  const cot30 = (deepBundles?.i096_cot_matrix_30 ?? null) as I096CotMatrix30Bundle | null

  if (subView === "cot" || subView === "futures_flow" || subView === "sovereign_physical") {
    const gcReg = metals?.comex_stocks?.find((c) => c.metal.toUpperCase() === "GOLD")?.registered_pct ?? null
    const crude = metals?.eia_weekly?.rows?.find((r) => r.series_id === "WCESTUS1") ?? null
    const metrics = [
      cot30 && isNum(cot30.crowded_count) ? `COT Crowded ${cot30.crowded_count}/${cot30.total_contracts ?? 30}` : null,
      isNum(gcReg) ? `COMEX Gold Reg ${gcReg.toFixed(1)}%` : null,
      crude && isNum(crude.wow_change) ? `EIA Crude ${formatEiaWowChange(crude.wow_change, crude.unit)}` : null
    ].filter(Boolean).join(" · ")
    return {
      targetPage: "desk_commodities",
      badge: isId ? "DESK KOMODITAS" : "COMMODITIES DESK",
      summaryId: metrics
        ? `Stok fisik COMEX, inventaris EIA & matriks COT 30-kontrak: ${metrics}.`
        : "Stok fisik COMEX, kurva CME Basis-Momentum, inventaris EIA & matriks COT penuh tersedia di Meja Komoditas Fisik.",
      summaryEn: metrics
        ? `COMEX physical vaults, EIA inventories & 30-contract COT matrix: ${metrics}.`
        : "COMEX vault stocks, CME Basis-Momentum curves, EIA inventories & full COT matrix live on the Physical Commodities Desk."
    }
  }

  if (subView === "crypto_deriv") {
    const btcOpt = crypto?.deribit?.find((d) => d.currency.toUpperCase() === "BTC") ?? null
    const usdt = crypto?.stablecoins?.find((s) => s.symbol.toUpperCase() === "USDT") ?? null
    const usdc = crypto?.stablecoins?.find((s) => s.symbol.toUpperCase() === "USDC") ?? null
    const fiatB = isNum(usdt?.circulating_usd_b) || isNum(usdc?.circulating_usd_b) ? (usdt?.circulating_usd_b ?? 0) + (usdc?.circulating_usd_b ?? 0) : null
    const metrics = [
      isNum(btcOpt?.dvol_close) ? `BTC DVOL ${btcOpt.dvol_close.toFixed(1)}` : null,
      isNum(fiatB) ? `Fiat Dry Powder $${fiatB.toFixed(1)}B` : null
    ].filter(Boolean).join(" · ")
    return {
      targetPage: "desk_crypto_inst",
      badge: isId ? "DESK KRIPTO" : "CRYPTO DESK",
      summaryId: metrics
        ? `Permukaan opsi Deribit, likuiditas stablecoin & siklus on-chain: ${metrics}.`
        : "Permukaan opsi Deribit DVOL/VRP/RR25, perbandingan Fiat vs USDe & MVRV on-chain tersedia di Meja Institusi Kripto.",
      summaryEn: metrics
        ? `Deribit options surface, stablecoin liquidity & on-chain cycle: ${metrics}.`
        : "Deribit DVOL/VRP/RR25 surface, Fiat vs USDe stablecoins & on-chain MVRV live on the Crypto Institutional Desk."
    }
  }

  return null
}

export function FlowWorkspace() {
  const { page, setPage, locale, activeSymbol, openAssetDeepDive, openGlossary } = useTerminal()
  const isId = locale === "id"
  const isDivergencePage = page === "flow_divergence"
  const [etfMode, setEtfMode] = useState<"etf_flows" | "sovereign_physical">("etf_flows")
  const [etfAssetMetric, setEtfAssetMetric] = useState<"btc" | "eth" | "gld" | "slv">("btc")
  const [equityMode, setEquityMode] = useState<"finra" | "insider">("finra")
  const [entityByPage, setEntityByPage] = useState<Record<string, string>>({})

  const subView: FlowSubView =
    page === "flow_cme" ? "futures_flow" : page === "flow_etf" ? etfMode : page === "flow_equity" ? equityMode : page === "flow_crypto" ? "crypto_deriv" : "cot"
  const apiDomain: WatchDomainName = subView === "sovereign_physical" ? "etf_flows" : subView

  const defaultEntityForSymbol = useMemo(() => {
    const sym = activeSymbol.toUpperCase()
    if (subView === "cot") return SYMBOL_TO_COT_CODE[sym] ?? ""
    if (subView === "futures_flow") return SYMBOL_TO_CME_CODE[sym] ?? ""
    if (subView === "crypto_deriv") return SYMBOL_TO_CRYPTO_ENTITY[sym] ?? ""
    return ""
  }, [activeSymbol, subView])

  const hasExplicitEntity = Object.prototype.hasOwnProperty.call(entityByPage, subView)
  const entity = hasExplicitEntity ? entityByPage[subView] : defaultEntityForSymbol
  const setEntity = (val: string) => setEntityByPage((prev) => ({ ...prev, [subView]: val }))

  const flowQuery = useQuery({
    queryKey: ["watch", "flow", apiDomain, entity],
    queryFn: async ({ signal }) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 12_000)
      const onParentAbort = () => controller.abort()
      signal.addEventListener("abort", onParentAbort, { once: true })
      try {
        return await watchApi.flowDomain(apiDomain, entity || undefined, apiDomain === "cot" ? 1200 : 500, { signal: controller.signal })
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
    queryFn: () => watchApi.seriesBatch(["BREADTH:PCT_ADVANCING", "BREADTH:EW_CW_SPREAD"], "1Y"),
    enabled: page === "flow_equity"
  })

  const macroQuery = useQuery({ queryKey: ["watch", "macro"], queryFn: watchApi.macro, enabled: !isDivergencePage })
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
    subView === "sovereign_physical" ? isSovereignPhysicalEntity(e) : subView === "etf_flows" ? !isSovereignPhysicalEntity(e) : true
  )

  const summary = flowQuery.data?.summary ?? null
  const asOfUtc = flowQuery.data?.summaryAsOfUtc
  const navItem = findNavItem(page)

  const formatEntityLabel = (e: string) =>
    apiDomain === "cot" ? formatContractLabel(e) : apiDomain === "futures_flow" ? formatCmeProductLabel(e) : apiDomain === "etf_flows" ? formatEtfEntityLabel(e) : e

  const finraRollupPoints = useMemo(() => (flowQuery.data?.dailyRollup ?? []).map((r) => [r.tradeDate, Number((r.shortRatio * 100).toFixed(2))] as const), [flowQuery.data?.dailyRollup])
  const breadthAdvPoints = breadthQuery.data?.series["BREADTH:PCT_ADVANCING"]?.points ?? []
  const breadthSpreadPoints = breadthQuery.data?.series["BREADTH:EW_CW_SPREAD"]?.points ?? []

  const deepDiveSymbol = useMemo(
    () => resolveFlowDeepDiveSymbol({ page, subView, effectiveEntity, etfAssetMetric, activeSymbol }),
    [page, subView, effectiveEntity, etfAssetMetric, activeSymbol]
  )
  const deskBridge = useMemo(() => resolveFlowDeskBridge(subView, deepBundles, isId), [subView, deepBundles, isId])

  const { verdictInput, directVerdict } = useMemo(
    () => computeFlowVerdict({ subView, finraRollupPoints, effectiveEntity, etfAssetMetric, locale, isId, rawRows, summary, asOfUtc }),
    [subView, finraRollupPoints, effectiveEntity, etfAssetMetric, locale, isId, rawRows, summary, asOfUtc]
  )

  const csvRows = useMemo(
    () => rawRows.slice(0, 200).map((row) => ({ date: row.recordTs, entity: row.entityKey, sub_key: row.subKey, source: row.source, payload: JSON.stringify(row.payloadJson) })),
    [rawRows]
  )

  if (isDivergencePage) return <FlowDivergenceView />

  return (
    <div className="space-y-4">
      <ContrarianDivergenceStrip onOpenDivergencePage={() => setPage("flow_divergence")} />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {page === "flow_etf" && (
            <div className="flex flex-wrap items-center gap-1">
              {(["etf_flows", "sovereign_physical"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setEtfMode(m)}
                  className={cn(
                    "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
                    etfMode === m ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]" : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                  )}
                >
                  {m === "etf_flows" ? (isId ? "Arus Spot ETF" : "Spot ETF Flows") : isId ? "Cadangan Sovereign & Fisik" : "Sovereign & Physical"}
                </button>
              ))}
            </div>
          )}

          {page === "flow_equity" && (
            <div className="flex flex-wrap items-center gap-1">
              {(["finra", "insider"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setEquityMode(m)}
                  className={cn(
                    "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] sm:min-h-7",
                    equityMode === m ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]" : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                  )}
                >
                  {m === "finra" ? "Breadth & FINRA Dark Pool" : "SEC Form 4 Insiders"}
                </button>
              ))}
            </div>
          )}

          {page !== "flow_etf" && page !== "flow_equity" && (
            <span className="text-xs text-[var(--ink-secondary)]">{isId ? navItem.subtitleId : navItem.subtitleEn}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {visibleEntities.length > 0 && (
            <select
              value={effectiveEntity}
              onChange={(e) => setEntity(e.target.value)}
              aria-label={isId ? "Pilih kontrak atau entitas" : "Select contract or entity"}
              className="font-mono-num min-h-[36px] rounded-[4px] border border-border bg-secondary px-2.5 text-xs text-foreground sm:min-h-8"
            >
              {apiDomain !== "cot" && (
                <option value="">{isId ? "Semua Entitas" : "All Entities"} ({visibleEntities.length})</option>
              )}
              {visibleEntities.map((e) => (
                <option key={e} value={e}>{formatEntityLabel(e)}</option>
              ))}
            </select>
          )}
          <Button
            variant="outline"
            size="xs"
            onClick={() => openAssetDeepDive(deepDiveSymbol)}
            className="font-mono-num min-h-[36px] border-[var(--accent-phi)]/55 text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/40 sm:min-h-8"
          >
            <span>{isId ? `Analisis ${deepDiveSymbol} →` : `Analyze ${deepDiveSymbol} →`}</span>
          </Button>
        </div>
      </div>

      {page === "flow_equity" && equityMode === "finra" && breadthAdvPoints.length > 1 && (
        <RichMetricChart
          key="flow-equity-breadth-advancing"
          title={isId ? "Keluasan Pasar Saham · % Saham Naik (Advancing)" : "Equity Market Breadth · % Advancing"}
          subtitle={isId ? "Persentase konstituen S&P 500 yang ditutup naik pada hari perdagangan" : "Percentage of S&P 500 constituents advancing on the trading day"}
          seriesId="BREADTH:PCT_ADVANCING"
          unit="%"
          points={breadthAdvPoints}
          defaultRange="3M"
          overlayOptions={
            breadthSpreadPoints.length > 1
              ? [{ id: "BREADTH:EW_CW_SPREAD", label: "Equal-Weight vs Cap-Weight Spread", unit: "%", points: breadthSpreadPoints }]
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
          seriesId={`FINRA:SHORT_RATIO_${(effectiveEntity || "ALL").toUpperCase()}`}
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
            {isId ? `Gagal memuat data ${humanizeDomainBadge(apiDomain)}.` : `Failed to load ${humanizeDomainBadge(apiDomain)} data.`}
            {flowQuery.error instanceof Error && flowQuery.error.message ? ` (${flowQuery.error.message})` : ""}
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
            <CotFunnelSection rawRows={rawRows} summary={summary} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} openGlossary={openGlossary} />
          )}
          {subView === "futures_flow" && (
            <FuturesFlowSection summary={summary} rawRows={rawRows} activeSymbol={activeSymbol} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} />
          )}
          {subView === "finra" && (
            <div className="space-y-4">
              <FinraSection summary={summary} rawRows={rawRows} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} />
              <ExtendedBreadthCard isId={isId} deepBundles={deepBundles} asOfUtc={macroAsOfUtc} />
              <SectorRotationCorporateCard isId={isId} deepBundles={deepBundles} asOfUtc={macroAsOfUtc} />
            </div>
          )}
          {subView === "etf_flows" && (
            <div className="space-y-4">
              <EtfFlowsSection summary={summary} rawRows={rawRows} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} assetMetric={etfAssetMetric} onAssetMetricChange={setEtfAssetMetric} />
              <F13EtfCrowdingCard isId={isId} deepBundles={deepBundles} asOfUtc={macroAsOfUtc} />
            </div>
          )}
          {subView === "sovereign_physical" && (
            <div className="space-y-4">
              <SovereignPhysicalSection summary={summary} rawRows={rawRows} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} />
              <OfacShadowFleetCard isId={isId} deepBundles={deepBundles} asOfUtc={macroAsOfUtc} />
            </div>
          )}
          {subView === "crypto_deriv" && (
            <div className="space-y-4">
              <CryptoDerivSection summary={summary} rawRows={rawRows} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} />
              <FlowHyperliquidFundingCard isId={isId} deepBundles={deepBundles} asOfUtc={macroAsOfUtc} />
            </div>
          )}
          {subView === "insider" && (
            <div className="space-y-4">
              <SecInsiderSection summary={summary} rawRows={rawRows} activeEntity={effectiveEntity} asOfUtc={asOfUtc} isId={isId} />
              <SectorRotationCorporateCard isId={isId} deepBundles={deepBundles} asOfUtc={macroAsOfUtc} />
            </div>
          )}
        </div>
      )}

      {page === "flow_cme" && <QuantGexCtaRvPanel />}

      {deskBridge && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge variant="phi" className="shrink-0 text-[9px]">{deskBridge.badge}</Badge>
            <span className="text-[var(--ink-secondary)]">{isId ? deskBridge.summaryId : deskBridge.summaryEn}</span>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => setPage(deskBridge.targetPage)}
            className="font-mono-num shrink-0 gap-1 border-[var(--accent-phi)]/55 text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/40"
          >
            <span>{isId ? "Buka Desk Penuh →" : "Open Full Desk →"}</span>
          </Button>
        </Card>
      )}

      <CollapsibleDeepDive
        title={isId ? `Tabel Data Mentah & Rincian Audit (${rawRows.length} baris)` : `Raw Domain Table & Audit Details (${rawRows.length} ${rawRows.length === 1 ? "row" : "rows"})`}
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
                <tr key={`${row.domain}-${row.entityKey}-${row.recordTs}-${row.subKey}-${row.source}`} className="border-b border-border/60">
                  <td className="py-1.5 pr-3 whitespace-nowrap">{row.recordTs}</td>
                  <td className="py-1.5 pr-3 font-semibold text-[var(--accent-phi)]">{formatEntityLabel(row.entityKey)}</td>
                  <td className="py-1.5 pr-3">{row.subKey}</td>
                  <td className="py-1.5 pr-3">{row.source}</td>
                  <td className="max-w-xl truncate py-1.5 text-[11px] text-[var(--ink-secondary)]">{JSON.stringify(row.payloadJson)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
