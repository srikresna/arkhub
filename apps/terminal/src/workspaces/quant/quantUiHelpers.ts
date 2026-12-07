import { QUANT_CORE_ASSETS } from "@phark/shared"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"

export const IMPACT_ASSET_SYMBOLS: ReadonlySet<string> = new Set(
  ASSET_GROUPS_ORDER.flatMap((g) => g.symbols)
)

export function isImpactAssetSymbol(symbol: string): boolean {
  return IMPACT_ASSET_SYMBOLS.has(symbol.trim().toUpperCase())
}

export type EventStudyAssetAction =
  | { readonly kind: "deep_dive"; readonly symbol: string }
  | { readonly kind: "provenance"; readonly seriesId: string }

export function resolveEventStudyAssetAction(symbol: string): EventStudyAssetAction {
  const normalized = symbol.trim().toUpperCase()
  if (IMPACT_ASSET_SYMBOLS.has(normalized)) {
    return { kind: "deep_dive", symbol: normalized }
  }
  return { kind: "provenance", seriesId: `PRICE:${normalized}` }
}

export interface PillarMeta {
  readonly id: "A" | "B" | "C" | "D" | "E" | "F"
  readonly labelId: string
  readonly labelEn: string
  readonly shortId: string
  readonly shortEn: string
}

export const PILLAR_META: readonly PillarMeta[] = [
  { id: "A", labelId: "Pilar A · Suku Bunga & Kurva", labelEn: "Pillar A · Policy & Curve", shortId: "Pilar A", shortEn: "Pillar A" },
  { id: "B", labelId: "Pilar B · Real Yield & Term Premium", labelEn: "Pillar B · Real Yield & Term", shortId: "Pilar B", shortEn: "Pillar B" },
  { id: "C", labelId: "Pilar C · Jangkar Inflasi", labelEn: "Pillar C · Inflation Anchor", shortId: "Pilar C", shortEn: "Pillar C" },
  { id: "D", labelId: "Pilar D · Pertumbuhan & Tenaga Kerja", labelEn: "Pillar D · Growth & Labor", shortId: "Pilar D", shortEn: "Pillar D" },
  { id: "E", labelId: "Pilar E · Likuiditas Bersih", labelEn: "Pillar E · Net Liquidity", shortId: "Pilar E", shortEn: "Pillar E" },
  { id: "F", labelId: "Pilar F · Kredit & Volatilitas", labelEn: "Pillar F · Credit & Volatility", shortId: "Pilar F", shortEn: "Pillar F" }
]

export const FACTOR_PALETTE_DARK: Readonly<Record<string, string>> = {
  dxy_daily: "#60a5fa",
  real_yield_10y: "#f59e0b",
  yield_2y: "#a78bfa",
  breakeven_10y: "#34d399",
  hy_oas: "#f87171",
  oil_cl1: "#fb923c",
  vix_vol: "#e879f9"
}

export const FACTOR_PALETTE_LIGHT: Readonly<Record<string, string>> = {
  dxy_daily: "#1d4ed8",
  real_yield_10y: "#b45309",
  yield_2y: "#6d28d9",
  breakeven_10y: "#047857",
  hy_oas: "#b91c1c",
  oil_cl1: "#c2410c",
  vix_vol: "#a21caf"
}

export const DEFAULT_FACTOR_LABELS: Readonly<Record<string, { readonly id: string; readonly en: string }>> = {
  dxy_daily: { id: "Dolar AS (DXY)", en: "US Dollar (DXY)" },
  real_yield_10y: { id: "Real Yield 10Y", en: "10Y Real Yield" },
  yield_2y: { id: "Yield 2Y", en: "2Y Treasury Yield" },
  breakeven_10y: { id: "Ekspektasi Inflasi 10Y", en: "10Y Breakeven" },
  hy_oas: { id: "Spread Kredit HY", en: "HY Credit Spread" },
  oil_cl1: { id: "Minyak WTI (CL1)", en: "WTI Crude (CL1)" },
  vix_vol: { id: "Volatilitas (VIX)", en: "Volatility (VIX)" }
}

export const MACRO_FACTOR_SHORT_LABELS: Readonly<Record<string, string>> = {
  DXY: "DXY",
  DFII10: "10Y Real",
  DGS2: "2Y Yield",
  T10YIE: "10Y BEI",
  HY_OAS: "HY OAS",
  CL1: "WTI",
  VIX: "VIX",
  NET_LIQ: "Net Liq",
  OFR_FSI: "OFR FSI",
  VVIX: "VVIX",
  COR1M: "COR1M",
  MOVE: "MOVE",
  BAA_AAA: "Baa−Aaa",
  BTC_DVOL: "BTC DVOL"
}

export const ASSET_SHORT_NAMES: Readonly<Record<string, string>> = {
  XAUUSD: "Gold",
  XAGUSD: "Silver",
  HG1: "Copper",
  CL1: "WTI Oil",
  BZ1: "Brent",
  ES1: "S&P 500",
  NQ1: "Nasdaq 100",
  YM1: "Dow Jones",
  DXY: "US Dollar",
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  BTCUSD: "Bitcoin",
  ETHUSD: "Ethereum"
}

function extractPillarNum(entry: unknown): number | null {
  if (typeof entry === "number" && Number.isFinite(entry)) return Number(entry.toFixed(2))
  if (!entry || typeof entry !== "object") return null
  const rec = entry as Record<string, unknown>
  const raw =
    typeof rec.z === "number" && Number.isFinite(rec.z)
      ? rec.z
      : typeof rec.value === "number" && Number.isFinite(rec.value)
        ? rec.value
        : typeof rec.score === "number" && Number.isFinite(rec.score)
          ? rec.score
          : null
  return raw !== null ? Number(raw.toFixed(2)) : null
}

function parsePillarsNode(pillars: unknown): number[] | null {
  const order = ["A", "B", "C", "D", "E", "F"]
  if (Array.isArray(pillars) && pillars.length > 0) {
    const byId = new Map<string, number>()
    for (const p of pillars) {
      if (!p || typeof p !== "object") continue
      const rec = p as Record<string, unknown>
      const rawId = String(rec.id ?? rec.block ?? rec.pillar ?? "").trim().toUpperCase()
      const id = rawId.startsWith("PILLAR_") ? rawId.slice(7) : rawId
      const val = extractPillarNum(rec)
      if (id && val !== null) byId.set(id, val)
    }
    if (byId.size > 0) return order.map((id) => byId.get(id) ?? 0)
  }
  if (pillars && typeof pillars === "object" && !Array.isArray(pillars)) {
    const rec = pillars as Record<string, unknown>
    let found = false
    const vec = order.map((id) => {
      const val = extractPillarNum(rec[id] ?? rec[id.toLowerCase()])
      if (val !== null) {
        found = true
        return val
      }
      return 0
    })
    if (found) return vec
  }
  return null
}

export function extractBootstrapPillarVector(regime: Record<string, unknown> | null | undefined): number[] {
  if (!regime) return [0, 0, 0, 0, 0, 0]
  const nested =
    regime.regime && typeof regime.regime === "object" && !Array.isArray(regime.regime)
      ? (regime.regime as Record<string, unknown>)
      : null
  return (
    parsePillarsNode(regime.pillars) ??
    parsePillarsNode(nested?.pillars) ??
    [0, 0, 0, 0, 0, 0]
  )
}

const QUANT_BADGE_LABELS: Readonly<Record<string, { readonly id: string; readonly en: string }>> = {
  DISPERSION_WATCH: { id: "Waspada Dispersi", en: "Dispersion Watch" },
  SQUEEZE_ACTIVE: { id: "Squeeze Aktif", en: "Squeeze Active" },
  DELEVERAGING_SHOCK: { id: "Guncangan Deleveraging", en: "Deleveraging Shock" },
  TIGHT_PHYSICAL: { id: "Fisik Ketat", en: "Tight Physical" },
  RATE_DRIVEN: { id: "Didorong Suku Bunga", en: "Rate Driven" },
  HEDGE_REBALANCING: { id: "Rebalancing Lindung Nilai", en: "Hedge Rebalancing" },
  HY_OAS: { id: "HY OAS", en: "HY OAS" },
  DFII10: { id: "10Y Real", en: "10Y Real" },
  MIXED: { id: "Campuran", en: "Mixed" },
  CALM: { id: "Tenang", en: "Calm" },
  NORMAL: { id: "Normal", en: "Normal" },
  ELEVATED: { id: "Meningkat", en: "Elevated" },
  STRESS: { id: "Stres", en: "Stress" },
  HIGH_STRESS: { id: "Stres Tinggi", en: "High Stress" },
  AMPLE: { id: "Longgar", en: "Ample" },
  BENIGN: { id: "Aman", en: "Benign" },
  FRAGILE: { id: "Rapuh", en: "Fragile" },
  CROWDED: { id: "Padat", en: "Crowded" },
  CRITICAL: { id: "Kritis", en: "Critical" }
}

export function humanizeQuantBadge(raw: string | null | undefined, isId = false): string {
  if (!raw) return "—"
  const key = raw.trim().toUpperCase()
  const mapped = QUANT_BADGE_LABELS[key]
  if (mapped) return isId ? mapped.id : mapped.en
  if (!key.includes("_")) return raw.trim()
  return key
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ")
}

export function humanizeMacroLabel(text: string): string {
  const direct = MACRO_FACTOR_SHORT_LABELS[text.trim()]
  if (direct) return direct
  return text
    .replace(/\bHY_OAS\b/g, "HY OAS")
    .replace(/\bDFII10\b/g, "10Y Real")
}

export function normalizeSignedZero(val: number, digits = 1): number {
  const threshold = 0.5 * 10 ** -digits
  return Math.abs(val) < threshold ? 0 : val
}

export function formatSignedPct(val: number | null | undefined, digits = 1): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const clean = normalizeSignedZero(val, digits)
  if (clean === 0) return `${(0).toFixed(digits)}%`
  const prefix = clean > 0 ? "+" : ""
  return `${prefix}${clean.toFixed(digits)}%`
}

export function getNeutralDivergingCellStyle(
  value: number | null,
  theme: "dark" | "light",
  scaleMax = 1
): { readonly backgroundColor: string; readonly color: string } {
  if (value === null || !Number.isFinite(value)) {
    return {
      backgroundColor: "transparent",
      color: "var(--ink-muted)"
    }
  }
  const norm = Math.max(-1, Math.min(1, value / Math.max(scaleMax, 1e-6)))
  const mag = Math.abs(norm)
  if (mag < 0.05) {
    return {
      backgroundColor: theme === "dark" ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)",
      color: "var(--ink-secondary)"
    }
  }
  if (norm > 0) {
    const alpha = theme === "dark" ? 0.16 + mag * 0.52 : 0.1 + mag * 0.42
    return {
      backgroundColor: theme === "dark"
        ? `rgba(56, 189, 248, ${alpha.toFixed(2)})`
        : `rgba(2, 132, 199, ${alpha.toFixed(2)})`,
      color: mag > 0.55 ? (theme === "dark" ? "#f8fafc" : "#082f49") : "var(--ink-primary)"
    }
  }
  const alpha = theme === "dark" ? 0.16 + mag * 0.52 : 0.1 + mag * 0.42
  return {
    backgroundColor: theme === "dark"
      ? `rgba(192, 132, 252, ${alpha.toFixed(2)})`
      : `rgba(126, 34, 206, ${alpha.toFixed(2)})`,
    color: mag > 0.55 ? (theme === "dark" ? "#faf5ff" : "#3b0764") : "var(--ink-primary)"
  }
}

export function getHeatmapCellStyle(
  value: number | null,
  theme: "dark" | "light",
  scaleMax = 1
): { readonly backgroundColor: string; readonly color: string } {
  if (value === null || !Number.isFinite(value)) {
    return {
      backgroundColor: "transparent",
      color: "var(--ink-muted)"
    }
  }
  const norm = Math.max(-1, Math.min(1, value / Math.max(scaleMax, 1e-6)))
  const mag = Math.abs(norm)
  if (mag < 0.05) {
    return {
      backgroundColor: theme === "dark" ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)",
      color: "var(--ink-secondary)"
    }
  }
  if (norm > 0) {
    const alpha = theme === "dark" ? 0.14 + mag * 0.56 : 0.1 + mag * 0.44
    return {
      backgroundColor: `rgba(20, 148, 98, ${alpha.toFixed(2)})`,
      color: mag > 0.55 ? (theme === "dark" ? "#f8fafc" : "#052e16") : "var(--ink-primary)"
    }
  }
  const alpha = theme === "dark" ? 0.14 + mag * 0.56 : 0.1 + mag * 0.44
  return {
    backgroundColor: `rgba(204, 48, 48, ${alpha.toFixed(2)})`,
    color: mag > 0.55 ? (theme === "dark" ? "#fff5f5" : "#450a0a") : "var(--ink-primary)"
  }
}

export function getQuadrantBadgeVariant(
  quadrant: string | null | undefined
): "profit" | "loss" | "warn" | "phi" | "secondary" {
  const q = (quadrant ?? "").toUpperCase()
  if (q === "GOLDILOCKS") return "profit"
  if (q === "REFLATION") return "phi"
  if (q === "STAGFLATION") return "warn"
  if (q === "DEFLATION") return "loss"
  return "secondary"
}

export function getSignalOptions(discoveredIds: readonly string[], isId: boolean) {
  const defaults: { readonly id: string; readonly label: string }[] = [
    {
      id: "SIGNAL:REGIME_SCORE",
      label: isId ? "Skor Rezim Utama" : "Master Regime Score"
    },
    ...PILLAR_META.map((p) => ({
      id: `SIGNAL:PILLAR_${p.id}`,
      label: isId ? p.labelId : p.labelEn
    })),
    ...QUANT_CORE_ASSETS.map((sym) => ({
      id: `SIGNAL:IMPACT_${sym}`,
      label: isId ? `Skor Dampak · ${sym}` : `Impact Score · ${sym}`
    }))
  ]
  const seen = new Set(defaults.map((d) => d.id))
  const extras = discoveredIds
    .filter((id) => !seen.has(id))
    .map((id) => ({ id, label: id.replace(/^SIGNAL:/, "") }))
  return [...defaults, ...extras]
}

export function orderQuantAssets(availableKeys: readonly string[]): string[] {
  const core = QUANT_CORE_ASSETS as readonly string[]
  if (availableKeys.length === 0) return [...core]
  const seen = new Set<string>()
  const unique: string[] = []
  for (const key of availableKeys) {
    if (key && !seen.has(key)) {
      seen.add(key)
      unique.push(key)
    }
  }
  const orderedCore = core.filter((s) => seen.has(s))
  const coreSet = new Set(core)
  const extras = unique.filter((s) => !coreSet.has(s))
  return [...orderedCore, ...extras]
}
