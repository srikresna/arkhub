import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { LiveVerdict, VerdictInput, WatchDomainName } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { buildWikiUrl, findNavItem } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { RichMetricChart } from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import {
  ContrarianDivergenceStrip,
  InstRetailDivergencePanel
} from "@/components/InstRetailDivergencePanel"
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

const SYMBOL_TO_COT_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "088691",
  XAGUSD: "084691",
  HG1: "085692",
  CL1: "067651",
  BZ1: "067651",
  ES1: "13874+",
  NQ1: "209742",
  YM1: "13874+",
  DXY: "098662",
  EURUSD: "099741",
  GBPUSD: "096742",
  USDJPY: "097741",
  BTCUSD: "133741",
  ETHUSD: "146021"
}

const SYMBOL_TO_CME_CODE: Readonly<Record<string, string>> = {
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

const SYMBOL_TO_CRYPTO_ENTITY: Readonly<Record<string, string>> = {
  BTCUSD: "BTC-USDT-SWAP",
  ETHUSD: "ETH-USDT-SWAP"
}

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
  const { page, setPage, locale, activeSymbol, openGlossary } = useTerminal()
  const isId = locale === "id"
  const isDivergencePage = page === "flow_divergence"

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
    queryFn: () =>
      watchApi.flowDomain(apiDomain, entity || undefined, apiDomain === "cot" ? 1200 : 500),
    enabled: !isDivergencePage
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

  const { verdictInput, directVerdict } = useMemo<{
    readonly verdictInput: VerdictInput | null
    readonly directVerdict: LiveVerdict | null
  }>(() => {
    if (subView === "finra" && finraRollupPoints.length > 0) {
      const last = finraRollupPoints[finraRollupPoints.length - 1]
      const prev = finraRollupPoints[Math.max(0, finraRollupPoints.length - 6)]
      return {
        verdictInput: {
          metricId: "FINRA_SHORT",
          label: effectiveEntity || "FINRA Dark Pool",
          lang: locale,
          value: last[1],
          unit: "%",
          asOf: last[0],
          freq: "D",
          delta: last[1] - prev[1],
          deltaWindowLabel: isId ? "5h" : "5d",
          extra: { symbol: effectiveEntity || "Market" }
        },
        directVerdict: null
      }
    }

    if (subView === "cot") {
      const target = effectiveEntity || rawRows[0]?.entityKey || ""
      const rows = rawRows.filter((r) => r.entityKey === target)
      const byDate = new Map<string, number>()
      for (const r of rows) {
        const p = r.payloadJson
        const code = String(p.category ?? r.subKey).toLowerCase()
        if (code === "am" || code === "lev" || code === "mm" || code === "noncomm") {
          const longV = typeof p.long === "number" ? p.long : 0
          const shortV = typeof p.short === "number" ? p.short : 0
          byDate.set(r.recordTs, (byDate.get(r.recordTs) ?? 0) + (longV - shortV))
        }
      }
      const sorted = Array.from(byDate.entries()).sort((a, b) => a[0].localeCompare(b[0]))
      if (sorted.length >= 8) {
        const vals = sorted.slice(-52).map((x) => x[1])
        const latest = vals[vals.length - 1]
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length
        const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length)
        const z = std > 1e-9 ? Number(((latest - mean) / std).toFixed(2)) : 0
        const prevSlice = vals.slice(0, -1)
        const prevZ =
          prevSlice.length >= 8
            ? (() => {
                const pm = prevSlice.reduce((a, b) => a + b, 0) / prevSlice.length
                const ps = Math.sqrt(prevSlice.reduce((a, b) => a + (b - pm) ** 2, 0) / prevSlice.length)
                return ps > 1e-9 ? (prevSlice[prevSlice.length - 1] - pm) / ps : 0
              })()
            : null
        const label = target ? formatContractLabel(target) : "COT"
        return {
          verdictInput: {
            metricId: "COT_Z",
            label,
            lang: locale,
            value: z,
            unit: "z",
            asOf: sorted[sorted.length - 1][0],
            freq: "W",
            delta: prevZ !== null ? Number((z - prevZ).toFixed(2)) : null,
            deltaWindowLabel: "1W",
            extra: { symbol: label }
          },
          directVerdict: null
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    if (subView === "futures_flow") {
      const roots = (
        summary as {
          readonly futures_roots?: readonly {
            readonly root: string
            readonly quadrant?: string
            readonly delta_oi_pct?: number | null
            readonly trade_date?: string
          }[]
        } | null
      )?.futures_roots
      const chosen =
        (effectiveEntity ? roots?.find((r) => r.root === effectiveEntity) : undefined) ??
        roots?.[0] ??
        null
      if (chosen) {
        const label = formatCmeProductLabel(chosen.root)
        return {
          verdictInput: {
            metricId: "CME_VOI",
            label,
            lang: locale,
            value: typeof chosen.delta_oi_pct === "number" ? chosen.delta_oi_pct : null,
            unit: "%",
            asOf: chosen.trade_date ?? asOfUtc?.slice(0, 10) ?? null,
            freq: "D",
            delta: null,
            deltaWindowLabel: "1D",
            state: chosen.quadrant ?? "NEUTRAL",
            extra: { symbol: label }
          },
          directVerdict: null
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    if (subView === "etf_flows") {
      const daily = (
        summary as {
          readonly daily?: readonly { readonly date: string; readonly btc_etf_musd?: number }[]
        } | null
      )?.daily
      const recent = (daily ?? []).slice(-5)
      if (recent.length > 0) {
        const net5d = recent.reduce((acc, r) => acc + Number(r.btc_etf_musd ?? 0), 0)
        return {
          verdictInput: {
            metricId: "ETF_FLOW",
            label: "BTC Spot ETF",
            lang: locale,
            value: Number(net5d.toFixed(1)),
            unit: "$M",
            asOf: recent[recent.length - 1].date,
            freq: "D",
            delta: null,
            deltaWindowLabel: isId ? "5h" : "5d",
            extra: { symbol: "BTC Spot ETF" }
          },
          directVerdict: null
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    if (subView === "sovereign_physical") {
      const sov = (
        summary as {
          readonly sovereign_physical?: {
            readonly pboc_gold?: {
              readonly latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
              readonly delta?: number | null
            }
            readonly lbma_vaults?: {
              readonly gold_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
              readonly gold_delta?: number | null
            }
          } | null
        } | null
      )?.sovereign_physical
      const pboc = sov?.pboc_gold?.latest
      const pbocDelta = sov?.pboc_gold?.delta ?? null
      const lbmaGold = sov?.lbma_vaults?.gold_latest
      if (pboc || lbmaGold) {
        const accum = (pbocDelta ?? 0) > 0
        const headline = isId
          ? `Cadangan fisik sovereign: PBoC Gold ${pboc ? `${pboc.value.toFixed(1)} ${pboc.unit}` : "—"}${pbocDelta !== null ? ` (Δ ${pbocDelta >= 0 ? "+" : ""}${pbocDelta.toFixed(2)})` : ""}, LBMA Gold ${lbmaGold ? `${lbmaGold.value.toFixed(0)} ${lbmaGold.unit}` : "—"}. ${accum ? "Akumulasi emas bank sentral tetap menjadi penopang struktural logam mulia." : "Perubahan cadangan fisik bergerak stabil tanpa lonjakan akumulasi baru."}`
          : `Sovereign physical reserves: PBoC Gold ${pboc ? `${pboc.value.toFixed(1)} ${pboc.unit}` : "—"}${pbocDelta !== null ? ` (Δ ${pbocDelta >= 0 ? "+" : ""}${pbocDelta.toFixed(2)})` : ""}, LBMA Gold ${lbmaGold ? `${lbmaGold.value.toFixed(0)} ${lbmaGold.unit}` : "—"}. ${accum ? "Continued central-bank gold accumulation provides structural support for precious metals." : "Physical reserve levels are steady without an acute accumulation spike."}`
        return {
          verdictInput: null,
          directVerdict: {
            headline,
            watchNextId:
              "Pantau rilis bulanan cadangan emas PBoC serta persediaan fisik LBMA/LME di awal bulan berikutnya untuk konfirmasi berlanjutnya akumulasi struktural.",
            watchNextEn:
              "Watch next monthly PBoC gold reserve updates and LBMA/LME physical inventory prints at month-turn to confirm sustained structural accumulation.",
            severity: accum ? "opportunity" : "calm",
            staleWarning: null,
            simulationNote: null,
            minObsNote: null,
            tier: "A"
          }
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    if (subView === "insider") {
      const breadth = (
        summary as {
          readonly breadth?: {
            readonly buyers_count?: number
            readonly sellers_count?: number
            readonly buy_sell_ratio?: number
          }
        } | null
      )?.breadth
      if (breadth && typeof breadth.buy_sell_ratio === "number") {
        const ratio = breadth.buy_sell_ratio
        const buyers = breadth.buyers_count ?? 0
        const sellers = breadth.sellers_count ?? 0
        const strongBuy = ratio >= 0.6
        const heavySell = ratio <= 0.15
        const headline = isId
          ? `SEC Form 4 (7h): Rasio Beli/Jual ${ratio.toFixed(2)} (${buyers} pembeli vs ${sellers} penjual). ${strongBuy ? "Klaster pembelian open-market oleh eksekutif mengindikasikan keyakinan valuasi internal." : heavySell ? "Aktivitas penjualan eksekutif mendominasi jauh di atas pembelian terbuka." : "Aktivitas transaksi orang dalam berada pada kisaran normal."}`
          : `SEC Form 4 (7d): Buy/Sell ratio at ${ratio.toFixed(2)} (${buyers} buyers vs ${sellers} sellers). ${strongBuy ? "Clustered open-market executive buying signals internal valuation conviction." : heavySell ? "Executive open-market selling significantly outweighs insider buying." : "Insider transaction breadth remains within normal seasonal bounds."}`
        return {
          verdictInput: null,
          directVerdict: {
            headline,
            watchNextId:
              "Pantau kemunculan klaster pembelian baru (≥ 3 eksekutif di emiten yang sama) atau lonjakan rasio beli/jual di atas 0,60 pada jendela 7 hari.",
            watchNextEn:
              "Watch for fresh executive cluster buys (≥ 3 officers in the same ticker) or a 7-day buy/sell ratio push above 0.60.",
            severity: strongBuy ? "opportunity" : heavySell ? "watch" : "calm",
            staleWarning: null,
            simulationNote: null,
            minObsNote: null,
            tier: "A"
          }
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    if (subView === "crypto_deriv") {
      const cryptoSum = summary as {
        readonly series?: Record<string, readonly { readonly ts: string; readonly funding_ann_pct?: number | null }[]>
      } | null
      const inst =
        effectiveEntity ||
        Object.keys(cryptoSum?.series ?? {})[0] ||
        rawRows[0]?.entityKey ||
        "BTC-USDT-SWAP"
      const pts = cryptoSum?.series?.[inst] ?? []
      const last = pts[pts.length - 1]
      if (last && typeof last.funding_ann_pct === "number") {
        const perPeriodPct = Number((last.funding_ann_pct / (3 * 365)).toFixed(4))
        return {
          verdictInput: {
            metricId: "CRYPTO_FUNDING",
            label: inst,
            lang: locale,
            value: perPeriodPct,
            unit: "%",
            asOf: last.ts,
            freq: "D",
            delta: null,
            deltaWindowLabel: "8H",
            extra: { symbol: inst }
          },
          directVerdict: null
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    return { verdictInput: null, directVerdict: null }
  }, [subView, finraRollupPoints, effectiveEntity, locale, isId, rawRows, summary, asOfUtc])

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
    return <InstRetailDivergencePanel />
  }

  return (
    <div className="space-y-4">
      <ContrarianDivergenceStrip onOpenDivergencePage={() => setPage("flow_divergence")} />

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
          wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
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
              activeSymbol={activeSymbol}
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
            ? `Tabel Data Mentah & Rincian Audit (${rawRows.length} baris)`
            : `Raw Domain Table & Audit Details (${rawRows.length} rows)`
        }
        badge={apiDomain.toUpperCase()}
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
