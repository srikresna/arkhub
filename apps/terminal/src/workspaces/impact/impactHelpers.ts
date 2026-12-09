import type { RecomputedAssetImpact } from "@phark/shared"
import type { AssetImpactItem } from "@/lib/api"
import { normalizeSignedCurrencyText } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { SYMBOL_TO_OPT_CODE } from "@/workspaces/flow/futuresFlowTypes"

export const ASSET_MACRO_OVERLAY_IDS = [
  "FRED:DFII10",
  "FRED:DTWEXBGS",
  "FRED:DGS2",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "FRED:T10Y3M",
  "PRICE:CL1",
  "PRICE:HG1"
] as const

export const CANONICAL_SYMBOL_ALIASES: Readonly<Record<string, string>> = {
  GC1: "XAUUSD",
  SI1: "XAGUSD",
  US500: "ES1",
  SPX: "ES1",
  WTI: "CL1",
  BRENT: "BZ1"
}

const DISPLAY_ONLY_RQ09_STATUSES: ReadonlySet<string> = new Set([
  "DISPLAY_ONLY_PENDING_RQ09",
  "DISPLAY_ONLY_RQ09_V2"
])

export function isDisplayOnlyRq09Status(raw: string | null | undefined): boolean {
  return DISPLAY_ONLY_RQ09_STATUSES.has(String(raw ?? "").trim().toUpperCase())
}

export function isAssetDisplayOnlyPendingRq09(asset: AssetImpactItem): boolean {
  const rawAsset = asset as {
    readonly calibration_status?: string | null
    readonly empirical_status?: string | null
  }
  if (isDisplayOnlyRq09Status(rawAsset.calibration_status)) return true
  if (isDisplayOnlyRq09Status(rawAsset.empirical_status)) return true
  if (isDisplayOnlyRq09Status(asset.fx_risk_context?.empirical_status)) return true
  return asset.drivers.some((d) => isDisplayOnlyRq09Status(d.calibration_status))
}

export function resolveImpactSelectedAsset(
  assets: readonly AssetImpactItem[],
  activeSymbol: string
): AssetImpactItem | null {
  if (assets.length === 0) return null
  const normalized = activeSymbol.trim().toUpperCase().replace(/!$/, "")
  const direct = assets.find((a) => a.symbol.toUpperCase() === normalized)
  if (direct) return direct
  const aliased = CANONICAL_SYMBOL_ALIASES[normalized]
  if (aliased) {
    const matched = assets.find((a) => a.symbol.toUpperCase() === aliased)
    if (matched) return matched
  }
  return assets[0] ?? null
}

export const SYMBOL_TO_CME_OPT_CODE: Readonly<Record<string, string>> = SYMBOL_TO_OPT_CODE

export const INVERSE_CME_FX_SYMBOLS: ReadonlySet<string> = new Set([
  "USDJPY",
  "USDCAD",
  "USDCHF"
])

export interface CmeOptionWallRow {
  readonly product_code: string
  readonly call_wall: number | null
  readonly put_wall: number | null
  readonly max_pain?: number | null
}

export interface NormalizedCmeWalls {
  readonly callWall: number | null
  readonly putWall: number | null
  readonly maxPain: number | null
  readonly inverted: boolean
}

export function normalizeCmeOptionWallRow(
  symbol: string,
  row: CmeOptionWallRow
): NormalizedCmeWalls {
  const sym = symbol.trim().toUpperCase()
  const isInverse = INVERSE_CME_FX_SYMBOLS.has(sym)
  const rawCall =
    typeof row.call_wall === "number" && Number.isFinite(row.call_wall) ? row.call_wall : null
  const rawPut =
    typeof row.put_wall === "number" && Number.isFinite(row.put_wall) ? row.put_wall : null
  const rawMaxPain =
    typeof row.max_pain === "number" && Number.isFinite(row.max_pain) ? row.max_pain : null

  if (!isInverse) {
    return { callWall: rawCall, putWall: rawPut, maxPain: rawMaxPain, inverted: false }
  }

  const decimals = sym === "USDJPY" ? 2 : 4
  const invertStrike = (value: number | null): number | null => {
    if (value === null || value <= 0) return null
    return Number((1 / value).toFixed(decimals))
  }

  return {
    callWall: invertStrike(rawPut),
    putWall: invertStrike(rawCall),
    maxPain: invertStrike(rawMaxPain),
    inverted: true
  }
}

export function buildCmeReferenceLevelsForSymbol(
  symbol: string | null | undefined,
  optionsSummary: readonly CmeOptionWallRow[] | null | undefined
): readonly {
  readonly id: string
  readonly label: string
  readonly value: number
  readonly color: string
}[] {
  if (!symbol || !optionsSummary || optionsSummary.length === 0) return []
  const sym = symbol.trim().toUpperCase()
  const optCode = SYMBOL_TO_CME_OPT_CODE[sym]
  if (!optCode) return []
  const row = optionsSummary.find((o) => o.product_code.toUpperCase() === optCode.toUpperCase())
  if (!row) return []
  const walls = normalizeCmeOptionWallRow(sym, row)
  const out: {
    readonly id: string
    readonly label: string
    readonly value: number
    readonly color: string
  }[] = []
  if (walls.callWall !== null) {
    out.push({
      id: "cme_call_wall",
      label: "CME Call Wall",
      value: walls.callWall,
      color: "var(--semantic-profit)"
    })
  }
  if (walls.putWall !== null) {
    out.push({
      id: "cme_put_wall",
      label: "CME Put Wall",
      value: walls.putWall,
      color: "var(--semantic-loss)"
    })
  }
  if (walls.maxPain !== null) {
    out.push({
      id: "cme_max_pain",
      label: "CME Max Pain",
      value: walls.maxPain,
      color: "var(--accent-phi)"
    })
  }
  return out
}

export function isAssetVetoActive(
  asset: Pick<AssetImpactItem, "symbol" | "crypto_risk_context" | "fx_risk_context">,
  vetoedSymbols?: ReadonlySet<string> | null
): boolean {
  return Boolean(
    asset.crypto_risk_context?.veto_active ||
      asset.fx_risk_context?.carry_veto_active ||
      vetoedSymbols?.has(asset.symbol.toUpperCase())
  )
}

export interface ShapleyViewData {
  readonly source: "PIT" | "SIMULATED"
  readonly totalR2Pct: number
  readonly windowDays: number
  readonly halfLifeDays: number
  readonly excludedOwnVol: readonly string[]
  readonly factors: readonly {
    readonly id: string
    readonly label: string
    readonly shapleyR2Pct: number
    readonly ewmaBeta: number
    readonly rank: "ACTIVE_DOMINANT" | "SECONDARY" | "DORMANT"
  }[]
}

export function canonicalAssetToRecomputed(asset: AssetImpactItem): RecomputedAssetImpact {
  return {
    symbol: asset.symbol,
    name: asset.name,
    group: asset.group,
    presetId: "swing_20d_default",
    isModified: false,
    modifiedCount: 0,
    score: asset.score,
    verdict: asset.verdict,
    baselineScore: asset.score,
    baselineVerdict: asset.verdict,
    deltaFromBaseline: 0,
    tailwindCount: asset.tailwind_count,
    headwindCount: asset.headwind_count,
    verdictId: asset.verdict_id,
    verdictEn: asset.verdict_en,
    riskGateOverridden: false,
    baselineRiskGateActive: Boolean(
      isAssetVetoActive(asset) ||
        asset.metals_regime_context?.defensive_long_overlay_active
    ),
    overriddenGates: [],
    drivers: asset.drivers.map((d) => ({
      id: d.id,
      domain: d.domain,
      label: d.label,
      reading: d.reading,
      impact: d.impact > 0 ? 1 : d.impact < 0 ? -1 : 0,
      baseWeight: d.weight,
      effectiveWeight: d.weight,
      disabled: false,
      recomputedFromRaw: false,
      riskGateOverridden: false,
      reasonId: d.reason_id,
      reasonEn: d.reason_en,
      linkSeries: d.link_series ?? null,
      linkWorkspace: d.link_workspace ?? null,
      calibrationStatus: d.calibration_status ?? null
    }))
  }
}

export function verdictVariant(verdict: AssetImpactItem["verdict"]): "profit" | "loss" | "warn" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  return "warn"
}

export function resolveDriverPage(
  linkWorkspace: string | null | undefined,
  linkSeries: string | null | undefined,
  domain: string
): PageId | null {
  const sid = (linkSeries ?? "").toUpperCase()
  if (
    sid.startsWith("XCCY:") ||
    sid.startsWith("SNB:") ||
    sid.startsWith("RBA:") ||
    sid.startsWith("BOC:") ||
    sid.startsWith("RBNZ:") ||
    sid.startsWith("MOF_BOJ:")
  )
    return "desk_global_fx"
  if (sid.includes("DFII") || sid.includes("T10Y") || sid.includes("ACMTP")) return "macro_curve"
  if (sid.includes("DGS2") || sid.includes("DFF") || sid.includes("FEDWATCH")) return "macro_rates"
  if (sid.includes("CPI") || sid.includes("PCE") || sid.includes("GSCPI") || sid.includes("COPPER"))
    return "macro_inflation"
  if (sid.includes("ICSA") || sid.includes("CFNAI") || sid.includes("SAHM") || sid.includes("UNRATE"))
    return "macro_growth"
  if (sid.includes("WALCL") || sid.includes("WRESBAL") || sid.includes("RRP") || sid.includes("NET_LIQ"))
    return "liq_global"
  if (sid.includes("SOFR") || sid.includes("IORB") || sid.includes("ANFCI") || sid.includes("SRF"))
    return "liq_plumbing"
  if (sid.includes("TGA") || sid.includes("DEBT") || sid.includes("AUCTION")) return "liq_fiscal"
  if (sid.includes("BAML") || sid.includes("OAS") || sid.includes("CMDI") || sid.includes("EBP"))
    return "risk_credit"
  if (
    sid.includes("VIX") ||
    sid.includes("MOVE") ||
    sid.includes("SKEW") ||
    sid.includes("GPRD") ||
    sid.includes("DTWEX")
  )
    return "risk_vol"
  if (sid.includes("COT")) return "flow_cot"
  if (sid.includes("CME") || sid.includes("CVOL")) return "flow_cme"
  if (sid.includes("ETF") || sid.includes("PBOC") || sid.includes("LBMA") || sid.includes("LME"))
    return "flow_etf"
  if (sid.includes("FINRA") || sid.includes("BREADTH") || sid.includes("INSIDER")) return "flow_equity"
  if (sid.includes("OKX") || sid.includes("FUNDING") || sid.includes("CRYPTO")) return "flow_crypto"

  const dom = domain.toLowerCase()
  if (dom === "cot") return "flow_cot"
  if (dom === "futures_flow" || dom === "cme") return "flow_cme"
  if (dom === "etf_flows" || dom === "sovereign") return "flow_etf"
  if (dom === "finra" || dom === "insider" || dom === "breadth") return "flow_equity"
  if (dom === "crypto_deriv") return "flow_crypto"
  if (dom === "calendar") return "events_calendar"
  if (dom === "news") return "events_news"

  const ws = (linkWorkspace ?? "").toUpperCase()
  if (ws === "MACRO") return "macro_compass"
  if (ws === "FLOW") return "flow_cot"
  if (ws === "INTEL") return "events_news"
  return null
}

export function isCreditOasDriver(driver: {
  readonly id: string
  readonly linkSeries?: string | null
  readonly link_series?: string | null
}): boolean {
  const series = driver.linkSeries ?? driver.link_series ?? ""
  return (
    driver.id === "credit_oas" ||
    driver.id.includes("credit_oas") ||
    series === "BAMLH0A0HYM2" ||
    series.includes("BAMLH0A0HYM2")
  )
}

const IMPACT_TOKEN_LABELS: Readonly<Record<string, string>> = {
  NEUTRAL_1_5D: "Neutral (1–5D)",
  BEARISH_1_5D: "Bearish (1–5D)",
  BULLISH_1_5D: "Bullish (1–5D)",
  NEW_LONGS: "New Longs",
  NEW_SHORTS: "New Shorts",
  CROWDED_LONG: "Crowded Long",
  CROWDED_SHORT: "Crowded Short",
  HEAVY_OUTFLOW: "Heavy Outflow",
  HEAVY_INFLOW: "Heavy Inflow",
  DEFENSIVE_HEADWIND: "Defensive Headwind",
  DEFENSIVE_TAILWIND: "Defensive Tailwind",
  LONG_VOL_SCALED: "Long (Vol-Scaled)",
  VETO_CASH: "Cash Veto",
  LONG_LIQUIDATION: "Long Liquidation",
  SHORT_COVERING: "Short Covering",
  HEDGE_REBALANCING: "Hedge Rebalancing",
  RATE_DRIVEN: "Rate Driven",
  FUTURES_FLOW: "Futures Flow",
  CRYPTO_DERIV: "Crypto Deriv",
  ETF_FLOWS: "ETF Flows",
  ACTIVE_DOMINANT: "Dominant",
  SECONDARY: "Secondary",
  DORMANT: "Dormant",
  TAILWIND: "Tailwind",
  HEADWIND: "Headwind",
  NEUTRAL: "Neutral",
  DISPLAY_ONLY_PENDING_RQ09: "Display Only (RQ-09)",
  DISPLAY_ONLY_RQ09_V2: "Display Only (RQ-09v2)",
  CALIBRATED_RQ09_V2: "Calibrated (RQ-09v2)",
  CALIBRATED_CORE: "Calibrated (Core PIT)"
}

export function humanizeImpactToken(raw: string | null | undefined): string {
  const s = (raw ?? "").trim()
  if (!s) return "—"
  const up = s.toUpperCase()
  if (IMPACT_TOKEN_LABELS[up]) return IMPACT_TOKEN_LABELS[up]
  return s
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export function humanizeImpactText(raw: string | null | undefined): string {
  if (!raw) return ""
  const normalized = normalizeSignedCurrencyText(raw)
  return normalized.replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (token) => humanizeImpactToken(token))
}

export function buildHyOas3yTooltip(isId: boolean, disclosureText?: string | null): string {
  const base = isId
    ? "HY OAS (D-032) menggunakan jendela 3 tahun terbatas lisensi (2023–2026), dilengkapi CMDI untuk histori lebih panjang."
    : "HY OAS (D-032) uses a license-bounded 3-year window (2023–2026), supplemented by CMDI for longer history."
  const extra = disclosureText?.trim()
  return extra ? `${base} (${extra})` : base
}
