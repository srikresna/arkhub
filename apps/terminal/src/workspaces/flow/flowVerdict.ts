import type { LiveVerdict, VerdictInput } from "@phark/shared"
import type { WatchDomainRawRow } from "@/lib/api"
import { formatContractLabel } from "./CotFunnelSection"
import { formatCmeProductLabel } from "./FuturesFlowSection"
import { CME_ID_TO_ROOT, CME_ROOT_TO_ID } from "./futuresFlowTypes"

export type FlowSubView =
  | "cot"
  | "futures_flow"
  | "etf_flows"
  | "sovereign_physical"
  | "finra"
  | "insider"
  | "crypto_deriv"

export const SYMBOL_TO_COT_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "088691",
  XAGUSD: "084691",
  HG1: "085692",
  CL1: "067651",
  BZ1: "06765T",
  ES1: "13874+",
  NQ1: "209742",
  YM1: "12460+",
  DXY: "098662",
  EURUSD: "099741",
  GBPUSD: "096742",
  USDJPY: "097741",
  AUDUSD: "232741",
  USDCAD: "090741",
  USDCHF: "092741",
  NZDUSD: "112741",
  BTCUSD: "133741",
  ETHUSD: "146021"
}

export const SYMBOL_TO_CME_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "437",
  XAGUSD: "458",
  HG1: "438",
  PL1: "446",
  CL1: "425",
  BZ1: "424",
  ES1: "133",
  NQ1: "146",
  YM1: "318",
  EURUSD: "58",
  GBPUSD: "42",
  USDJPY: "69",
  AUDUSD: "37",
  USDCAD: "48",
  USDCHF: "86",
  NZDUSD: "39",
  BTCUSD: "8478",
  ETHUSD: "8995"
}

export const SYMBOL_TO_CRYPTO_ENTITY: Readonly<Record<string, string>> = {
  BTCUSD: "BTC-USDT-SWAP",
  ETHUSD: "ETH-USDT-SWAP"
}

export function isSovereignPhysicalEntity(entity: string): boolean {
  const low = entity.toLowerCase()
  return (
    low === "flows_periodic" ||
    low.startsWith("tic_") ||
    low.startsWith("pboc") ||
    low.startsWith("lbma") ||
    low.startsWith("lme_") ||
    low.startsWith("cnn_") ||
    low.includes("sovereign")
  )
}

export interface FlowVerdictResult {
  readonly verdictInput: VerdictInput | null
  readonly directVerdict: LiveVerdict | null
}

interface ComputeFlowVerdictParams {
  readonly subView: FlowSubView
  readonly finraRollupPoints: readonly (readonly [string, number])[]
  readonly effectiveEntity: string
  readonly etfAssetMetric?: "btc" | "eth" | "gld" | "slv"
  readonly locale: VerdictInput["lang"]
  readonly isId: boolean
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly summary: Record<string, unknown> | null
  readonly asOfUtc: string | null | undefined
}

function resolveEtfMetric(
  etfAssetMetric: "btc" | "eth" | "gld" | "slv" | undefined,
  effectiveEntity: string
): "btc" | "eth" | "gld" | "slv" {
  if (etfAssetMetric) return etfAssetMetric
  const low = effectiveEntity.toLowerCase()
  if (low.includes("eth")) return "eth"
  if (low.includes("gld") || low.includes("gold")) return "gld"
  if (low.includes("slv") || low.includes("silver")) return "slv"
  return "btc"
}

function computeSovereignStaleWarning(
  periods: readonly (string | null | undefined)[],
  asOfUtc: string | null | undefined,
  isId: boolean
): string | null {
  const candidates = [...periods, asOfUtc]
    .filter((p): p is string => typeof p === "string" && p.trim().length >= 7)
    .map((p) => {
      const clean = p.trim().slice(0, 10)
      const normalized = clean.length === 7 ? `${clean}-01` : clean
      const ts = Date.parse(normalized)
      return Number.isFinite(ts) ? { raw: clean, ts } : null
    })
    .filter((x): x is { raw: string; ts: number } => x !== null)
  if (candidates.length === 0) {
    return isId
      ? "Tanggal rilis terakhir cadangan fisik belum tersedia."
      : "Latest physical reserve release date is unavailable."
  }
  const latest = candidates.reduce((a, b) => (b.ts > a.ts ? b : a))
  const ageDays = Math.floor((Date.now() - latest.ts) / 86_400_000)
  if (ageDays > 45) {
    return isId
      ? `Data bulanan terbaru bertanggal ${latest.raw} (${ageDays} hari lalu). Rilis cadangan bank sentral dan brankas fisik memiliki jeda pelaporan 1 bulan.`
      : `Latest monthly print is dated ${latest.raw} (${ageDays}d old). Central bank and physical vault reports carry a 1-month publication lag.`
  }
  return null
}

export function computeFlowVerdict({
  subView,
  finraRollupPoints,
  effectiveEntity,
  etfAssetMetric,
  locale,
  isId,
  rawRows,
  summary,
  asOfUtc
}: ComputeFlowVerdictParams): FlowVerdictResult {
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
    const entityRows = rawRows.filter((r) => r.entityKey === target)
    const combinedRows = entityRows.filter((r) => String(r.payloadJson.report_type ?? "").endsWith("_c"))
    const scopedRows = combinedRows.length > 0 ? combinedRows : entityRows
    const reportTypes = Array.from(
      new Set(scopedRows.map((r) => String(r.payloadJson.report_type ?? "")).filter(Boolean))
    )
    const primaryReportType =
      reportTypes.find((rt) => rt.startsWith("tff") || rt.startsWith("disagg")) ??
      reportTypes[0] ??
      ""
    const rows = primaryReportType
      ? scopedRows.filter((r) => String(r.payloadJson.report_type ?? "") === primaryReportType)
      : scopedRows
    const targetCat = primaryReportType.startsWith("tff")
      ? "lev"
      : primaryReportType.startsWith("disagg")
        ? "mm"
        : "noncomm"
    const byDate = new Map<string, number>()
    for (const r of rows) {
      const p = r.payloadJson
      const code = String(p.category ?? r.subKey).toLowerCase()
      if (code === targetCat || (!primaryReportType && (code === "lev" || code === "mm" || code === "noncomm"))) {
        const longV = typeof p.long === "number" ? p.long : 0
        const shortV = typeof p.short === "number" ? p.short : 0
        byDate.set(r.recordTs, longV - shortV)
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
      const label = target ? `${formatContractLabel(target)} (52W Net)` : "COT (52W Net)"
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
    const rawSum = summary as {
      readonly roots?: Readonly<
        Record<
          string,
          {
            readonly quadrant?: string
            readonly delta_oi_pct?: number | null
            readonly trade_date?: string
          }
        >
      >
      readonly futures_roots?: readonly {
        readonly root: string
        readonly quadrant?: string
        readonly delta_oi_pct?: number | null
        readonly trade_date?: string
      }[]
    } | null
    const rootList = rawSum?.roots
      ? Object.entries(rawSum.roots).map(([root, info]) => ({ root, ...info }))
      : (rawSum?.futures_roots ?? [])
    const entityTrim = effectiveEntity.trim()
    const entityUpper = entityTrim.toUpperCase()
    const bridgedRoot = (CME_ID_TO_ROOT[entityTrim] ?? CME_ID_TO_ROOT[entityUpper] ?? entityUpper).toUpperCase()
    const bridgedId = (CME_ROOT_TO_ID[entityUpper] ?? entityTrim).toUpperCase()
    const chosen =
      (entityTrim
        ? rootList.find((r) => {
            const rk = r.root.trim().toUpperCase()
            return rk === entityUpper || rk === bridgedRoot || rk === bridgedId
          })
        : undefined) ??
      rootList[0] ??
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
        readonly daily?: readonly {
          readonly date: string
          readonly btc_etf_musd?: number | null
          readonly eth_etf_musd?: number | null
          readonly gld_tonnes?: number | null
          readonly slv_shares?: number | null
        }[]
      } | null
    )?.daily
    const activeMetric = resolveEtfMetric(etfAssetMetric, effectiveEntity)
    if (activeMetric === "btc" || activeMetric === "eth") {
      const label = activeMetric === "eth" ? "ETH Spot ETF" : "BTC Spot ETF"
      const recent = (daily ?? [])
        .map((r) => ({
          date: r.date,
          val: activeMetric === "eth" ? r.eth_etf_musd : r.btc_etf_musd
        }))
        .filter((r): r is { date: string; val: number } => typeof r.val === "number" && Number.isFinite(r.val))
        .slice(-5)
      if (recent.length > 0) {
        const net5d = recent.reduce((acc, r) => acc + r.val, 0)
        return {
          verdictInput: {
            metricId: "ETF_FLOW",
            label,
            lang: locale,
            value: Number(net5d.toFixed(1)),
            unit: "$M",
            asOf: recent[recent.length - 1].date,
            freq: "D",
            delta: null,
            deltaWindowLabel: isId ? "5h" : "5d",
            extra: { symbol: label }
          },
          directVerdict: null
        }
      }
      return { verdictInput: null, directVerdict: null }
    }

    const isGld = activeMetric === "gld"
    const label = isGld ? "GLD Gold ETF" : "SLV Silver ETF"
    const stockSeries = (daily ?? [])
      .map((r) => ({
        date: r.date,
        val: isGld ? r.gld_tonnes : r.slv_shares
      }))
      .filter((r): r is { date: string; val: number } => typeof r.val === "number" && Number.isFinite(r.val))
    if (stockSeries.length >= 2) {
      const latest = stockSeries[stockSeries.length - 1]
      const base = stockSeries[Math.max(0, stockSeries.length - 6)]
      const delta = latest.val - base.val
      const unitLabel = isGld ? "t" : "shares"
      const formattedDelta = isGld
        ? `${delta > 0 ? "+" : ""}${delta.toFixed(2)} ${unitLabel}`
        : `${delta > 0 ? "+" : ""}${Math.round(delta).toLocaleString("en-US")} ${unitLabel}`
      const formattedLevel = isGld
        ? `${latest.val.toFixed(1)} ${unitLabel}`
        : `${Math.round(latest.val).toLocaleString("en-US")} ${unitLabel}`
      const severity = delta > 0 ? "opportunity" : delta < 0 ? "watch" : "calm"
      const headline = isId
        ? `${label} (${latest.date}): kepemilikan fisik ${formattedLevel} dengan perubahan 5 hari ${formattedDelta}. ${delta > 0 ? "Penambahan stok fisik mendukung permintaan logam." : delta < 0 ? "Pengurangan stok fisik menandakan arus keluar sementara." : "Kepemilikan fisik stabil tanpa perubahan bersih."}`
        : `${label} (${latest.date}): physical holdings at ${formattedLevel} with 5-day change of ${formattedDelta}. ${delta > 0 ? "Physical accumulation supports metal demand." : delta < 0 ? "Net physical redemptions signal near-term outflow pressure." : "Physical holdings are flat over the 5-day window."}`
      return {
        verdictInput: null,
        directVerdict: {
          headline,
          watchNextId: `Pantau arus harian ${label} berikutnya untuk melihat apakah akumulasi atau penarikan fisik berlanjut.`,
          watchNextEn: `Watch subsequent daily ${label} holdings prints to confirm whether physical creations or redemptions persist.`,
          severity,
          staleWarning: null,
          simulationNote: null,
          minObsNote: null,
          tier: "A"
        }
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
      const staleWarning = computeSovereignStaleWarning(
        [pboc?.period, lbmaGold?.period],
        asOfUtc,
        isId
      )
      return {
        verdictInput: null,
        directVerdict: {
          headline,
          watchNextId:
            "Pantau rilis bulanan cadangan emas PBoC serta persediaan fisik LBMA/LME di awal bulan berikutnya untuk konfirmasi berlanjutnya akumulasi struktural.",
          watchNextEn:
            "Watch next monthly PBoC gold reserve updates and LBMA/LME physical inventory prints at month-turn to confirm sustained structural accumulation.",
          severity: accum ? "opportunity" : "calm",
          staleWarning,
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
}
