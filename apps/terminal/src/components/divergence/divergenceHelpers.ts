import type {
  QuantDivergenceAssetEntry,
  QuantDivergenceClassification,
  QuantDivergenceComponentRecord
} from "@/lib/api"

export type DivergenceFilter =
  | "ALL"
  | "CONTRARIAN_BULLISH"
  | "CONTRARIAN_BEARISH"
  | "ALIGNED_BULLISH"
  | "ALIGNED_BEARISH"

export function toNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

export function toStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export function formatCompactNumber(val: number): string {
  const abs = Math.abs(val)
  const sign = val < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`
  return `${sign}${abs.toFixed(0)}`
}

export function classificationMeta(
  cls: QuantDivergenceClassification,
  isId: boolean
): {
  readonly label: string
  readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary"
} {
  if (cls === "CONTRARIAN_BULLISH") {
    return {
      label: isId ? "Contrarian Bullish" : "Contrarian Bullish",
      variant: "profit"
    }
  }
  if (cls === "CONTRARIAN_BEARISH") {
    return {
      label: isId ? "Contrarian Bearish" : "Contrarian Bearish",
      variant: "loss"
    }
  }
  if (cls === "ALIGNED_BULLISH") {
    return {
      label: isId ? "Searah Bullish" : "Aligned Bullish",
      variant: "phi"
    }
  }
  if (cls === "ALIGNED_BEARISH") {
    return {
      label: isId ? "Searah Bearish" : "Aligned Bearish",
      variant: "warn"
    }
  }
  return {
    label: isId ? "Seimbang" : "Balanced",
    variant: "secondary"
  }
}

export function isLeveragedSpeculatorAsset(asset: QuantDivergenceAssetEntry): boolean {
  const retail = asset.components?.retail
  if (retail?.cotLeveragedSpeculators) return true
  const src = (asset.retailSource ?? "").toLowerCase()
  if (src.includes("leveraged") || src.includes("hf") || src.includes("cta")) return true
  const crowding = retail?.cotRetailCrowding
  if (crowding && toStr(crowding.category)?.toLowerCase() === "lev") return true
  return false
}

export function isCommercialHedgerComponent(comp: Record<string, unknown>, symbol?: string): boolean {
  if (toNum(comp.commercialNet) !== null || toNum(comp.swapNet) !== null) return true
  const cat = (toStr(comp.category) ?? "").toLowerCase()
  if (cat.includes("prod") || cat.includes("comm") || cat.includes("swap")) return true
  return symbol === "XAUUSD" || symbol === "XAGUSD" || symbol === "HG1" || symbol === "CL1"
}

export interface StaleComponentPill {
  readonly key: string
  readonly label: string
  readonly title: string
}

const COMPONENT_SHORT_LABELS: Readonly<Record<string, string>> = {
  okxFunding: "OKX",
  okxLiqImbalance: "OKX Liq",
  spotEtfFlow: "Spot ETF",
  cnnFearGreed: "CNN F&G",
  cryptoFearGreed: "Crypto F&G",
  cmeOptionsSkew: "CME Options",
  cmeRnsk: "CME RNSK",
  deribitSurface: "Deribit Surface",
  onchainNetflow: "On-Chain Netflow",
  f13EtfCrowding: "13F ETF Crowding",
  insiderBuySellRatio: "Form 4 Insider",
  breadthDivergence: "Breadth Divergence",
  cotSmartMoney: "COT Smart Money",
  cotManagedMoney: "COT Managed Money",
  cotLeveragedSpeculators: "COT Leveraged",
  cotRetailCrowding: "COT Non-Rep"
}

export function formatStaleExcludedPill(
  key: string,
  ageHours: number | null | undefined,
  isId: boolean
): StaleComponentPill {
  const validHours = typeof ageHours === "number" && Number.isFinite(ageHours) ? ageHours : null
  if (key === "okxFunding") {
    const label = isId
      ? "OKX Tertunda (>48j · dikecualikan)"
      : "OKX Delayed (>48h · excluded)"
    const title =
      validHours !== null
        ? isId
          ? `OKX Funding tertunda (${validHours.toFixed(1)} jam > 48j) · dikecualikan dari skor`
          : `OKX Funding stale (${validHours.toFixed(1)}h > 48h) · excluded from score`
        : label
    return { key, label, title }
  }
  const shortName = COMPONENT_SHORT_LABELS[key] ?? key
  const label = isId
    ? `${shortName} Tertunda (dikecualikan)`
    : `${shortName} Stale (excluded)`
  const title =
    validHours !== null
      ? isId
        ? `${shortName} tertunda (${validHours.toFixed(1)} jam) · dikecualikan dari skor`
        : `${shortName} stale (${validHours.toFixed(1)}h) · excluded from score`
      : label
  return { key, label, title }
}

export function collectStaleExcludedPills(
  asset: QuantDivergenceAssetEntry,
  isId: boolean
): readonly StaleComponentPill[] {
  const pills: StaleComponentPill[] = []
  const seen = new Set<string>()
  const retailBucket = asset.components?.retail ?? {}
  const instBucket = asset.components?.institutional ?? {}
  const okxFunding = retailBucket.okxFunding
  if (okxFunding?.excludedStale === true) {
    pills.push(formatStaleExcludedPill("okxFunding", okxFunding.ageHours, isId))
    seen.add("okxFunding")
  }
  const buckets: readonly Readonly<Record<string, QuantDivergenceComponentRecord | undefined>>[] = [
    retailBucket,
    instBucket
  ]
  for (const bucket of buckets) {
    for (const [key, comp] of Object.entries(bucket ?? {})) {
      if (seen.has(key) || !comp || comp.excludedStale !== true) continue
      pills.push(formatStaleExcludedPill(key, comp.ageHours, isId))
      seen.add(key)
    }
  }
  return pills
}
