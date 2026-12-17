import type { TracePillarId } from "@phark/shared"
import type { PageId } from "@/lib/navigation"
import type {
  TransmissionCatalystPill,
  TransmissionDagInput,
  TransmissionEcosystemOverlay,
  TransmissionFlowGateAsset,
  TransmissionGateStatus,
  TransmissionPillarSummary
} from "./transmissionTypes"

type Rec = Record<string, unknown>

const asRec = (v: unknown): Rec | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null

const asStr = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : null

const asNum = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

const roundTo = (v: number, d = 2): number => {
  if (!Number.isFinite(v)) return 0
  const r = Math.round(v * 10 ** d) / 10 ** d
  return Object.is(r, -0) ? 0 : r
}

const SIX_PILLAR_CONFIG: readonly {
  readonly id: TracePillarId
  readonly shortId: string
  readonly shortEn: string
  readonly page: PageId
  readonly fallbackSeries: string
}[] = [
  { id: "A", shortId: "A · Kebijakan", shortEn: "A · Policy", page: "macro_rates", fallbackSeries: "FRED:DGS2" },
  { id: "B", shortId: "B · Real Yield", shortEn: "B · Real Yield", page: "macro_curve", fallbackSeries: "FRED:DFII10" },
  { id: "C", shortId: "C · Inflasi", shortEn: "C · Inflation", page: "macro_inflation", fallbackSeries: "FRED:PCEPILFE" },
  { id: "D", shortId: "D · Pertumbuhan", shortEn: "D · Growth", page: "macro_growth", fallbackSeries: "FRED:CFNAIMA3" },
  { id: "E", shortId: "E · Likuiditas", shortEn: "E · Liquidity", page: "liq_global", fallbackSeries: "FRED:WALCL" },
  { id: "F", shortId: "F · Stres & Vol", shortEn: "F · Stress/Vol", page: "risk_credit", fallbackSeries: "FRED:ANFCI" }
]

export function buildTransmissionEcosystem(input: TransmissionDagInput): TransmissionEcosystemOverlay {
  const regimeRec = asRec(input.macro?.regime)
  const pillarsRoot = asRec(regimeRec?.pillars)

  const sixPillars: TransmissionPillarSummary[] = SIX_PILLAR_CONFIG.map((cfg) => {
    const pRec = asRec(pillarsRoot?.[cfg.id]) ?? asRec(pillarsRoot?.[`pillar_${cfg.id.toLowerCase()}`])
    const linRec = asRec(pRec?.lineage)
    const parts = Array.isArray(linRec?.parts_detail) ? (linRec!.parts_detail as unknown[]) : []
    const firstSeries = parts.map((p) => asStr(asRec(p)?.series_id)).find(Boolean) ?? cfg.fallbackSeries
    return {
      pillarId: cfg.id,
      shortLabelId: cfg.shortId,
      shortLabelEn: cfg.shortEn,
      value: asNum(pRec?.value ?? pRec?.z),
      weight: asNum(pRec?.weight),
      state: asStr(pRec?.state) ?? "UNAVAILABLE",
      zFormula: asStr(linRec?.z_formula),
      partsCount: parts.length,
      primarySeriesId: firstSeries,
      jumpPageId: cfg.page
    }
  })

  const waveC = asRec(input.waveC)
  const harAssets = Array.isArray(asRec(waveC?.har_rsv_cjm)?.assets)
    ? (asRec(waveC?.har_rsv_cjm)!.assets as unknown[])
    : []
  let maxJumpProbPct: number | null = null
  let maxJumpSymbol: string | null = null
  for (const item of harAssets) {
    const r = asRec(item)
    const jp = asNum(r?.cjm_jump_prob_pct ?? r?.jump_prob_pct)
    const sym = asStr(r?.symbol)
    if (jp !== null && (maxJumpProbPct === null || jp > maxJumpProbPct)) {
      maxJumpProbPct = roundTo(jp, 1)
      maxJumpSymbol = sym
    }
  }

  const straddles = Array.isArray(asRec(waveC?.nowcast_residual_straddle)?.straddles)
    ? (asRec(waveC?.nowcast_residual_straddle)!.straddles as unknown[])
    : []
  let topStraddleLabel: string | null = null
  let topStraddleIvRv: number | null = null
  for (const st of straddles) {
    const r = asRec(st)
    const ratio = asNum(r?.iv_rv_ratio)
    const sym = asStr(r?.symbol)
    const ev = asStr(r?.event_name ?? r?.event)
    if (ratio !== null && (topStraddleIvRv === null || ratio > topStraddleIvRv)) {
      topStraddleIvRv = roundTo(ratio, 2)
      topStraddleLabel = sym && ev ? `${sym} · ${ev}` : (sym ?? ev)
    }
  }

  const wbRec = asRec(input.workbench)
  const catRoot = asRec(wbRec?.newsCatalystImpact)
  const rawCats = Array.isArray(catRoot?.activeCatalysts) ? (catRoot!.activeCatalysts as unknown[]) : []
  const activeCatalysts: TransmissionCatalystPill[] = rawCats.slice(0, 4).map((c) => {
    const r = asRec(c)
    return {
      archetype: asStr(r?.archetype) ?? "CATALYST",
      label: asStr(r?.label) ?? asStr(r?.archetype) ?? "Catalyst",
      headline: asStr(r?.headline) ?? "",
      severity: asStr(r?.severity)
    }
  })

  const instRoot = asRec(wbRec?.instRetailDivergence)
  const instAssets = asRec(instRoot?.assets)
  const divergentAssets: TransmissionFlowGateAsset[] = []
  let trackedCount = 0
  let extremeCount = 0
  if (instAssets) {
    for (const [sym, val] of Object.entries(instAssets)) {
      const r = asRec(val)
      const instScore = asNum(r?.instScore)
      const retailScore = asNum(r?.retailScore)
      if (instScore === null || retailScore === null) continue
      trackedCount += 1
      const gap = roundTo(instScore - retailScore, 1)
      if (Math.abs(gap) >= 45) extremeCount += 1
      if (Math.abs(gap) >= 20) {
        divergentAssets.push({ symbol: sym.toUpperCase(), instScore: roundTo(instScore, 1), retailScore: roundTo(retailScore, 1), gap })
      }
    }
  }
  divergentAssets.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
  const topDiv = divergentAssets[0] ?? null
  const flowStatus: TransmissionGateStatus =
    extremeCount >= 2 || (topDiv && Math.abs(topDiv.gap) >= 50)
      ? "BREAK"
      : divergentAssets.length >= 1
        ? "WATCH"
        : "NORMAL"

  return {
    catalysts: {
      oilPhysicalRegime: asStr(asRec(waveC?.oil_physical_balance)?.regime),
      bojRisk: asStr(asRec(asRec(waveC?.boj_boe_watch)?.boj)?.intervention_risk),
      boeStance: asStr(asRec(asRec(waveC?.boj_boe_watch)?.boe)?.mpc_stance),
      maxJumpProbPct,
      maxJumpSymbol,
      topStraddleLabel,
      topStraddleIvRv,
      activeCatalysts
    },
    sixPillars,
    flowGate: {
      status: flowStatus,
      trackedCount,
      extremeCount,
      topDivergence: topDiv,
      divergentAssets: divergentAssets.slice(0, 6),
      summaryId: topDiv
        ? `Divergensi terkuat ${topDiv.symbol} (Inst ${topDiv.instScore > 0 ? "+" : ""}${topDiv.instScore} vs Ritel ${topDiv.retailScore > 0 ? "+" : ""}${topDiv.retailScore}); ${extremeCount} aset ekstrem.`
        : trackedCount > 0
          ? `${trackedCount} aset COT dipantau tanpa divergensi ekstrem.`
          : "Arus COT & ETF selaras dengan bias makro.",
      summaryEn: topDiv
        ? `Strongest divergence in ${topDiv.symbol} (Inst ${topDiv.instScore > 0 ? "+" : ""}${topDiv.instScore} vs Retail ${topDiv.retailScore > 0 ? "+" : ""}${topDiv.retailScore}); ${extremeCount} extreme.`
        : trackedCount > 0
          ? `${trackedCount} COT assets monitored without extreme divergence.`
          : "COT & ETF flows aligned with macro baseline."
    }
  }
}
