import type { AssetImpactDriver, AssetImpactItem } from "@/lib/api"
import {
  TRANSMISSION_CORE_ASSETS,
  TRANSMISSION_DEFAULT_ASSET_META,
  TRANSMISSION_FACTOR_TO_PIPE,
  TRANSMISSION_PIPE_IDS,
  type TransmissionActionBucket,
  type TransmissionCompactAssetId,
  type TransmissionCoreAssetRow,
  type TransmissionDagInput,
  type TransmissionPipeId
} from "./transmissionTypes"

type Rec = Record<string, unknown>

const CORE_SET = new Set<string>(TRANSMISSION_CORE_ASSETS)
const GROUP_ORDER: Readonly<Record<string, number>> = {
  METALS: 0,
  ENERGY: 1,
  INDICES: 2,
  FX: 3,
  FX_CROSS: 4,
  CRYPTO: 5,
  UNKNOWN: 6
}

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

export function mapShapleyFactorToPipe(factorId: string): TransmissionPipeId | null {
  return TRANSMISSION_FACTOR_TO_PIPE[factorId.trim().toLowerCase()] ?? null
}

function mapDriverToPipe(driver: AssetImpactDriver): TransmissionPipeId | null {
  const directSeries = driver.link_series ? mapShapleyFactorToPipe(driver.link_series) : null
  if (directSeries) return directSeries
  const directId = mapShapleyFactorToPipe(driver.id)
  if (directId) return directId
  const blob = `${driver.id} ${driver.label} ${driver.link_series ?? ""}`.toLowerCase()
  if (
    blob.includes("tips") ||
    blob.includes("real_yield") ||
    blob.includes("real yield") ||
    blob.includes("dgs") ||
    blob.includes("2y") ||
    blob.includes("10y") ||
    blob.includes("yield") ||
    blob.includes("rate") ||
    blob.includes("breakeven") ||
    blob.includes("acmtp") ||
    blob.includes("fed") ||
    blob.includes("cb ") ||
    blob.includes("policy")
  ) {
    return "l2_rates"
  }
  if (
    blob.includes("liq") ||
    blob.includes("sofr") ||
    blob.includes("rrp") ||
    blob.includes("tga") ||
    blob.includes("walcl") ||
    blob.includes("reserve") ||
    blob.includes("gli") ||
    blob.includes("xccy") ||
    blob.includes("plumbing") ||
    blob.includes("m2")
  ) {
    return "l2_liquidity"
  }
  if (
    blob.includes("hy_oas") ||
    blob.includes("hy oas") ||
    blob.includes("oas") ||
    blob.includes("credit") ||
    blob.includes("ebp") ||
    blob.includes("vix") ||
    blob.includes("move") ||
    blob.includes("vol") ||
    blob.includes("gex") ||
    blob.includes("cot") ||
    blob.includes("skew") ||
    blob.includes("stress")
  ) {
    return "l2_credit"
  }
  if (
    blob.includes("dxy") ||
    blob.includes("usd") ||
    blob.includes("fx") ||
    blob.includes("carry") ||
    blob.includes("dollar") ||
    blob.includes("dtwex") ||
    blob.includes("reer")
  ) {
    return "l2_fx"
  }
  if (driver.domain === "FLOW") return "l2_credit"
  return null
}

function isExtendedDisplayOnly(symbol: string, asset: AssetImpactItem | null): boolean {
  if (!CORE_SET.has(symbol)) return true
  if (!asset) return false
  if (asset.group === "FX_CROSS") return true
  const calStatus = asStr(asRec(asset)?.calibration_status)?.toUpperCase() ?? ""
  return calStatus.includes("DISPLAY_ONLY")
}

export interface SheetMapEntry {
  readonly bucket: TransmissionActionBucket | null
  readonly maxRiskScalar: number | null
  readonly vetoActive: boolean
}

export function buildAllAssetRows(
  assetsBySymbol: ReadonlyMap<string, AssetImpactItem>,
  workbench: TransmissionDagInput["workbench"],
  correlations: Rec | null,
  sheetMap: ReadonlyMap<string, SheetMapEntry>,
  stockBondBreak: boolean,
  goldParadoxActive: boolean
): readonly TransmissionCoreAssetRow[] {
  const rollingAssets = asRec(workbench?.rollingShapley?.assets)
  const ridge = asRec(correlations?.multivariateMacroBetas)
  const ridgeAssets = Array.isArray(ridge?.assets)
    ? (ridge.assets as unknown[]).map((x) => String(x).toUpperCase())
    : []
  const ridgeFactors = Array.isArray(ridge?.factors)
    ? (ridge.factors as unknown[]).map(String)
    : []
  const ridgeMatrix = Array.isArray(ridge?.matrix)
    ? (ridge.matrix as readonly (readonly unknown[])[])
    : []
  const ridgeR2 = asRec(ridge?.r2ByAsset)
  const uni = asRec(correlations?.macroBetas)
  const uniAssets = Array.isArray(correlations?.assets)
    ? (correlations.assets as unknown[]).map((x) => String(x).toUpperCase())
    : ridgeAssets
  const uniFactors = Array.isArray(uni?.factors)
    ? (uni.factors as unknown[]).map(String)
    : []
  const uniCells = Array.isArray(uni?.cells)
    ? (uni.cells as readonly (readonly unknown[])[])
    : []
  const flipSet = new Set<string>()
  const breaks = asRec(correlations?.correlations)?.regimeBreaks
  if (Array.isArray(breaks)) {
    for (const br of breaks) {
      const r = asRec(br)
      if (r?.signFlip === true) {
        const a = asStr(r.assetA)?.toUpperCase()
        const b = asStr(r.assetB)?.toUpperCase()
        if (a) flipSet.add(a)
        if (b) flipSet.add(b)
      }
    }
  }
  const spNet = asRec(asRec(correlations?.spillover)?.net)

  const extraSymbols = Array.from(assetsBySymbol.keys())
    .filter((sym) => !CORE_SET.has(sym))
    .sort((a, b) => {
      const ga = GROUP_ORDER[assetsBySymbol.get(a)?.group ?? "UNKNOWN"] ?? 6
      const gb = GROUP_ORDER[assetsBySymbol.get(b)?.group ?? "UNKNOWN"] ?? 6
      return ga !== gb ? ga - gb : a.localeCompare(b)
    })

  const orderedSymbols: string[] = [...TRANSMISSION_CORE_ASSETS, ...extraSymbols]

  return orderedSymbols.map((symbol) => {
    const asset = assetsBySymbol.get(symbol) ?? null
    const [defName, defGroup] = TRANSMISSION_DEFAULT_ASSET_META[symbol] ?? [
      symbol,
      "FX" as const
    ]
    const sheet = sheetMap.get(symbol)
    const pipeShares: Record<TransmissionPipeId, number> = {
      l2_rates: 0,
      l2_liquidity: 0,
      l2_credit: 0,
      l2_fx: 0
    }
    const bNum: Record<TransmissionPipeId, number> = {
      l2_rates: 0,
      l2_liquidity: 0,
      l2_credit: 0,
      l2_fx: 0
    }
    const bDen: Record<TransmissionPipeId, number> = {
      l2_rates: 0,
      l2_liquidity: 0,
      l2_credit: 0,
      l2_fx: 0
    }
    let macroR2Pct = asNum(asset?.active_drivers_now?.total_r2_pct)
    let hasShapley = false
    const liveFactors = asset?.active_drivers_now?.factors ?? []

    if (liveFactors.length > 0) {
      hasShapley = true
      for (const f of liveFactors) {
        const pipe = mapShapleyFactorToPipe(f.id)
        const sh = asNum(f.share_pct)
        const b = asNum(f.ewma_beta)
        if (!pipe || sh === null) continue
        pipeShares[pipe] = roundTo(pipeShares[pipe] + sh, 1)
        if (b !== null) {
          const w = Math.max(0.1, sh)
          bNum[pipe] += b * w
          bDen[pipe] += w
        }
      }
    } else {
      const latest = asRec(asRec(rollingAssets?.[symbol])?.latest)
      const shapMap = asRec(latest?.shapleyR2)
      const ewmaMap = asRec(latest?.ewmaBeta)
      const r2 = asNum(latest?.totalR2)
      if (macroR2Pct === null && r2 !== null) macroR2Pct = roundTo(r2 * 100, 1)
      if (shapMap) {
        const vals = Object.entries(shapMap)
          .map(([k, v]) => [k, asNum(v)] as const)
          .filter((x): x is readonly [string, number] => x[1] !== null && x[1] > 0)
        const tot = vals.reduce((acc, [, v]) => acc + v, 0)
        if (tot > 1e-9) {
          hasShapley = true
          for (const [k, v] of vals) {
            const pipe = mapShapleyFactorToPipe(k)
            if (!pipe) continue
            const share = (v / tot) * 100
            pipeShares[pipe] = roundTo(pipeShares[pipe] + share, 1)
            const b = asNum(ewmaMap?.[k])
            if (b !== null) {
              bNum[pipe] += b * share
              bDen[pipe] += share
            }
          }
        }
      }
    }

    const ridgeBetas: Record<string, number | null> = {}
    const rIdx = ridgeAssets.indexOf(symbol)
    if (rIdx >= 0 && Array.isArray(ridgeMatrix[rIdx])) {
      for (let j = 0; j < ridgeFactors.length; j += 1) {
        ridgeBetas[ridgeFactors[j]!] = asNum(ridgeMatrix[rIdx]![j])
      }
    }
    if (macroR2Pct === null) {
      const rr2 = asNum(ridgeR2?.[symbol])
      if (rr2 !== null) macroR2Pct = roundTo(rr2 * 100, 1)
    }

    const uIdx = uniAssets.indexOf(symbol)
    if (!hasShapley && uIdx >= 0 && Array.isArray(uniCells[uIdx])) {
      const r2P: Record<TransmissionPipeId, number> = {
        l2_rates: 0,
        l2_liquidity: 0,
        l2_credit: 0,
        l2_fx: 0
      }
      let sumR2 = 0
      for (let j = 0; j < uniFactors.length; j += 1) {
        const pipe = mapShapleyFactorToPipe(uniFactors[j]!)
        const cR2 = asNum(asRec(uniCells[uIdx]![j])?.r2)
        if (pipe && cR2 !== null && cR2 > 0) {
          r2P[pipe] += cR2
          sumR2 += cR2
        }
      }
      if (sumR2 > 1e-6) {
        hasShapley = true
        for (const p of TRANSMISSION_PIPE_IDS) {
          pipeShares[p] = roundTo((r2P[p] / sumR2) * 100, 1)
        }
      }
    }

    if (!hasShapley && asset?.drivers && asset.drivers.length > 0) {
      const dW: Record<TransmissionPipeId, number> = {
        l2_rates: 0,
        l2_liquidity: 0,
        l2_credit: 0,
        l2_fx: 0
      }
      let sumW = 0
      for (const drv of asset.drivers) {
        const pipe = mapDriverToPipe(drv)
        const w = Math.abs(asNum(drv.weight) ?? 1)
        const imp = asNum(drv.impact) ?? 0
        const contrib = Math.max(0.1, w * (Math.abs(imp) > 0 ? Math.abs(imp) : 0.5))
        if (!pipe) continue
        dW[pipe] += contrib
        sumW += contrib
      }
      if (sumW > 1e-6) {
        for (const p of TRANSMISSION_PIPE_IDS) {
          pipeShares[p] = roundTo((dW[p] / sumW) * 100, 1)
        }
      }
    }

    const pipeBetas: Record<TransmissionPipeId, number | null> = {
      l2_rates:
        bDen.l2_rates > 0
          ? roundTo(bNum.l2_rates / bDen.l2_rates, 3)
          : ridgeBetas["DFII10"] ?? ridgeBetas["DGS2"] ?? null,
      l2_liquidity:
        bDen.l2_liquidity > 0
          ? roundTo(bNum.l2_liquidity / bDen.l2_liquidity, 3)
          : ridgeBetas["NET_LIQ"] ?? null,
      l2_credit:
        bDen.l2_credit > 0
          ? roundTo(bNum.l2_credit / bDen.l2_credit, 3)
          : ridgeBetas["HY_OAS"] ?? ridgeBetas["VIX"] ?? null,
      l2_fx:
        bDen.l2_fx > 0
          ? roundTo(bNum.l2_fx / bDen.l2_fx, 3)
          : ridgeBetas["DXY"] ?? null
    }

    let topPipeId: TransmissionPipeId | null = null
    let bestShare = 0
    for (const p of TRANSMISSION_PIPE_IDS) {
      if (pipeShares[p] > bestShare) {
        bestShare = pipeShares[p]
        topPipeId = p
      }
    }

    const sparkline30d = (asset?.price_eod?.sparkline_30d ?? [])
      .map((pt) => asNum(pt?.[1]))
      .filter((n): n is number => n !== null)
    const vetoActive = Boolean(
      sheet?.vetoActive ||
        sheet?.bucket === "FLAT_VETOED" ||
        (sheet?.maxRiskScalar !== null &&
          sheet?.maxRiskScalar !== undefined &&
          sheet.maxRiskScalar <= 0) ||
        asset?.crypto_risk_context?.veto_active ||
        asRec(asset?.fx_risk_context)?.carry_veto_active
    )
    const beta60Vs252Flip =
      flipSet.has(symbol) ||
      (stockBondBreak && (symbol === "ES1" || symbol === "NQ1" || symbol === "YM1" || symbol === "RTY1")) ||
      (goldParadoxActive && symbol === "XAUUSD")

    return {
      symbol,
      name: asset?.name ?? defName,
      group: asset?.group ?? defGroup,
      isCore: CORE_SET.has(symbol),
      isDisplayOnly: isExtendedDisplayOnly(symbol, asset),
      score: asNum(asset?.score),
      verdict: asset?.verdict ?? "UNKNOWN",
      actionBucket: sheet?.bucket ?? null,
      maxRiskScalar: sheet?.maxRiskScalar ?? null,
      macroR2Pct,
      topPipeId,
      pipeShares,
      pipeBetas,
      ridgeBetas,
      beta60Vs252Flip,
      gfevdNet: asNum(spNet?.[symbol]),
      chg20dPct: asNum(asset?.price_eod?.chg_20d_pct),
      sparkline30d,
      vetoActive
    }
  })
}

export function resolveAssetClusterId(row: TransmissionCoreAssetRow): TransmissionCompactAssetId {
  if (row.symbol === "HG1" || row.group === "ENERGY") return "l4_comm"
  if (row.group === "METALS") return "l4_xau"
  if (row.group === "INDICES") return "l4_eq"
  if (row.group === "CRYPTO") return "l4_btc"
  if (row.group === "FX" || row.group === "FX_CROSS") return "l4_g8fx"
  return "l4_comm"
}

export function buildClusterMembers(
  allRows: readonly TransmissionCoreAssetRow[]
): Readonly<Record<TransmissionCompactAssetId, readonly TransmissionCoreAssetRow[]>> {
  const buckets: Record<TransmissionCompactAssetId, TransmissionCoreAssetRow[]> = {
    l4_xau: [],
    l4_eq: [],
    l4_btc: [],
    l4_g8fx: [],
    l4_comm: []
  }
  for (const row of allRows) {
    buckets[resolveAssetClusterId(row)].push(row)
  }
  return buckets
}
