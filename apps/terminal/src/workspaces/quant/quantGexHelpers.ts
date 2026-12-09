type Rec = Record<string, unknown>

export interface NormalizedGexGammaPoint {
  readonly spotPrice: number
  readonly pctFromSpot: number
  readonly netGexUsd1Pct: number
}

export interface NormalizedGexExpiry {
  readonly contractId: string
  readonly dte: number
  readonly underlying: number | null
  readonly solvedCount: number
}

export interface NormalizedGexOiWall {
  readonly strike: number
  readonly oi: number
}

export interface NormalizedGexTopGammaStrike {
  readonly strike: number
  readonly absGammaOi: number | null
  readonly absGammaUsd1Pct: number
}

export interface NormalizedGexSignFreeLevels {
  readonly totalAbsGammaUsd1Pct: number
  readonly callOiWalls: readonly NormalizedGexOiWall[]
  readonly putOiWalls: readonly NormalizedGexOiWall[]
  readonly topGammaStrikes: readonly NormalizedGexTopGammaStrike[]
  readonly gammaConcentrationTop3Pct: number
}

export type GexSignConfidence =
  | "FLOW_INFERRED"
  | "HIGH_PROXY"
  | "COT_TILTED_PROXY"
  | "LOW_CONFIDENCE_PROXY"
  | string

export interface NormalizedGexDealerSignDiag {
  readonly signMethod: string
  readonly signConfidence: GexSignConfidence
  readonly cotNetOptDelta: number | null
  readonly cotNetToGross: number | null
  readonly cotTiltMultiplier: number | null
  readonly strikeFlowCoveragePct: number | null
  readonly disclaimer: string | null
}

export interface NormalizedGexProduct {
  readonly symbol: string
  readonly productCode: string
  readonly underlyingCode: string
  readonly tradeDate: string | null
  readonly status: string
  readonly reason: string | null
  readonly dteWindowUsed: string | null
  readonly isInverseQuoted: boolean
  readonly multiplier: number | null
  readonly spotPrice: number | null
  readonly nativeFuturesPrice: number | null
  readonly zeroGammaFlip: number | null
  readonly flipDistancePct: number | null
  readonly regime: string
  readonly callWall: number | null
  readonly callWallOi: number | null
  readonly putWall: number | null
  readonly putWallOi: number | null
  readonly totalCallOi: number
  readonly totalPutOi: number
  readonly putCallOiRatio: number | null
  readonly netGexUsd1Pct: number | null
  readonly netVannaUsd1Vol: number | null
  readonly netCharmUsd1Day: number | null
  readonly charmSignConvention: string
  readonly contractsIncluded: number
  readonly expiriesIncluded: readonly NormalizedGexExpiry[]
  readonly gammaProfile: readonly NormalizedGexGammaPoint[]
  readonly proxyDisclaimer: string | null
  readonly signFreeLevels: NormalizedGexSignFreeLevels | null
  readonly dealerSignDiag: NormalizedGexDealerSignDiag | null
}

export interface NormalizedDeribitSurface {
  readonly symbol: string
  readonly currency: string
  readonly asOf: string | null
  readonly underlyingPrice: number | null
  readonly dvolClose: number | null
  readonly atmIv7d: number | null
  readonly atmIv30d: number | null
  readonly atmIv90d: number | null
  readonly ivTermSlope30_7: number | null
  readonly rr25_30d: number | null
  readonly bf25_30d: number | null
  readonly totalOiContracts: number | null
  readonly totalOiUsd: number | null
  readonly putCallOiRatio: number | null
  readonly maxPainNearExpiry: number | null
  readonly vrp30d: number | null
}

export interface GexMarkerPlacement {
  readonly position: "insideTopLeft" | "insideTopRight" | "insideBottomLeft" | "insideBottomRight"
  readonly dy: number
}

export function asRec(v: unknown): Rec | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null
}

export function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

export function asStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export function formatAssetPrice(val: number | null | undefined, ref?: number | null): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const mag = Math.abs(ref ?? val)
  const digits = mag < 0.1 ? 5 : mag < 10 ? 4 : mag < 500 ? 2 : mag < 5000 ? 2 : 1
  return val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
}

export function formatCompactUsdSigned(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const sign = val > 0 ? "+" : val < 0 ? "-" : ""
  const abs = Math.abs(val)
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`
  return `${sign}$${abs.toFixed(0)}`
}

export function formatCompactUsdUnsigned(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const abs = Math.abs(val)
  if (abs >= 1e9) return `$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `$${(abs / 1e3).toFixed(0)}K`
  return `$${abs.toFixed(0)}`
}

export function formatOiShort(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "-"
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M`
  if (val >= 1e3) return `${(val / 1e3).toFixed(1)}K`
  return `${Math.round(val)}`
}

function parseOiWalls(raw: unknown): readonly NormalizedGexOiWall[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => {
      const r = asRec(entry)
      if (!r) return null
      const strike = asNum(r.strike)
      const oi = asNum(r.oi)
      if (strike === null || oi === null) return null
      return { strike, oi }
    })
    .filter((x): x is NormalizedGexOiWall => x !== null)
}

function parseTopGammaStrikes(raw: unknown): readonly NormalizedGexTopGammaStrike[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => {
      const r = asRec(entry)
      if (!r) return null
      const strike = asNum(r.strike)
      const absGammaUsd1Pct = asNum(r.absGammaUsd1Pct)
      if (strike === null || absGammaUsd1Pct === null) return null
      return {
        strike,
        absGammaOi: asNum(r.absGammaOi),
        absGammaUsd1Pct
      }
    })
    .filter((x): x is NormalizedGexTopGammaStrike => x !== null)
}

function parseSignFreeLevels(raw: unknown): NormalizedGexSignFreeLevels | null {
  const r = asRec(raw)
  if (!r) return null
  const totalAbsGammaUsd1Pct = asNum(r.totalAbsGammaUsd1Pct)
  const gammaConcentrationTop3Pct = asNum(r.gammaConcentrationTop3Pct)
  const callOiWalls = parseOiWalls(r.callOiWalls)
  const putOiWalls = parseOiWalls(r.putOiWalls)
  const topGammaStrikes = parseTopGammaStrikes(r.topGammaStrikes)
  if (
    totalAbsGammaUsd1Pct === null &&
    gammaConcentrationTop3Pct === null &&
    callOiWalls.length === 0 &&
    putOiWalls.length === 0 &&
    topGammaStrikes.length === 0
  ) {
    return null
  }
  return {
    totalAbsGammaUsd1Pct: totalAbsGammaUsd1Pct ?? 0,
    callOiWalls,
    putOiWalls,
    topGammaStrikes,
    gammaConcentrationTop3Pct: gammaConcentrationTop3Pct ?? 0
  }
}

function parseDealerSignDiag(raw: unknown): NormalizedGexDealerSignDiag | null {
  const r = asRec(raw)
  if (!r) return null
  const signMethod = asStr(r.signMethod)
  const signConfidence = asStr(r.signConfidence)
  if (!signMethod && !signConfidence) return null
  return {
    signMethod: signMethod ?? "UNSIGNED_OI_PROXY",
    signConfidence: signConfidence ?? "LOW_CONFIDENCE_PROXY",
    cotNetOptDelta: asNum(r.cotNetOptDelta),
    cotNetToGross: asNum(r.cotNetToGross),
    cotTiltMultiplier: asNum(r.cotTiltMultiplier),
    strikeFlowCoveragePct: asNum(r.strikeFlowCoveragePct),
    disclaimer: asStr(r.disclaimer)
  }
}

export function dealerSignConfidenceMeta(
  confidence: string | null | undefined,
  isId: boolean
): {
  readonly code: string
  readonly label: string
  readonly variant: "profit" | "phi" | "warn" | "secondary"
} {
  const norm = (confidence ?? "").trim().toUpperCase()
  if (norm === "FLOW_INFERRED") {
    return {
      code: "FLOW_INFERRED",
      label: isId ? "Aliran Taker Langsung" : "Flow-Inferred",
      variant: "profit"
    }
  }
  if (norm === "HIGH_PROXY") {
    return {
      code: "HIGH_PROXY",
      label: isId ? "Proksi Keyakinan Tinggi" : "High-Confidence Proxy",
      variant: "phi"
    }
  }
  if (norm === "COT_TILTED_PROXY") {
    return {
      code: "COT_TILTED_PROXY",
      label: isId ? "Proksi Tilt COT" : "COT-Tilted Proxy",
      variant: "warn"
    }
  }
  return {
    code: norm || "LOW_CONFIDENCE_PROXY",
    label: isId ? "Proksi OI Tanpa Tanda" : "Low-Confidence Proxy",
    variant: "secondary"
  }
}

export function humanizeDealerSignMethod(
  method: string | null | undefined,
  isId: boolean
): string {
  const norm = (method ?? "").trim().toUpperCase()
  if (norm === "DERIBIT_TAKER_FLOW_INFERRED") {
    return isId ? "Aliran Taker Buy/Sell Deribit" : "Deribit Taker Buy/Sell Flow"
  }
  if (norm === "COT_CALIBRATED_DOI_DIV") {
    return isId ? "COT Combined-Futures + ΔOI×ΔIV" : "COT Combined-Futures + ΔOI×ΔIV"
  }
  if (norm === "COT_TILTED_DOI_DIV") {
    return isId ? "Tilt Opsi COT + ΔOI×ΔIV" : "COT Option Tilt + ΔOI×ΔIV"
  }
  if (norm === "UNSIGNED_OI_PROXY") {
    return isId ? "Proksi +1 Call / -1 Put Tanpa Tanda" : "Unsigned +1 Call / -1 Put Proxy"
  }
  if (!norm) return isId ? "Proksi OI Tanpa Tanda" : "Unsigned OI Proxy"
  return norm
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export const DEFAULT_PROXY_DISCLAIMER_EN =
  "Unsigned CME open-interest dealer proxy (+1 Call / -1 Put assumption); not customer-tagged OPRA/ISEE dealer inventory. Especially noisy in commodities and FX where producers hedge upside or carry books skew flows."

export const DEFAULT_PROXY_DISCLAIMER_ID =
  "Proksi dealer berbasis open-interest CME tanpa tanda pelaku (+1 Call / -1 Put); bukan inventaris dealer berlabel pelanggan (OPRA/ISEE). Lebih bising pada komoditas dan FX karena lindung nilai produsen atau aliran carry."

export function buildLocalizedGexDisclaimer(
  product: NormalizedGexProduct | null | undefined,
  bundleProxyDisclaimer: string | null | undefined,
  isId: boolean
): string {
  const diag = product?.dealerSignDiag ?? null
  const conf = (diag?.signConfidence ?? "").trim().toUpperCase()
  if (isId) {
    if (conf === "FLOW_INFERRED") {
      return "Tanda posisi dealer diinferensi langsung dari aliran taker buy/sell opsi Deribit (FLOW_INFERRED); level struktural |Γ|·OI tanpa tanda tetap 100% faktual tanpa asumsi posisi dealer."
    }
    if (conf === "HIGH_PROXY") {
      return "Tanda dealer dikalibrasi menggunakan delta opsi dealer CFTC COT Combined−Futures dan aliran strike bergulir CME ΔOI×ΔIV_adj (HIGH_PROXY); bukan inventaris berlabel pelanggan OPRA/ISEE. Level struktural |Γ|·OI tetap 100% faktual."
    }
    if (conf === "COT_TILTED_PROXY") {
      return "Tanda dealer disesuaikan memakai tilt delta opsi CFTC COT Combined−Futures dan aliran bergulir CME ΔOI×ΔIV_adj (COT_TILTED_PROXY); lebih bising saat lindung nilai produsen atau aliran carry mendominasi. Level struktural |Γ|·OI tetap 100% faktual."
    }
    return DEFAULT_PROXY_DISCLAIMER_ID
  }
  if (diag?.disclaimer) return diag.disclaimer
  if (conf === "FLOW_INFERRED") {
    return "Dealer signs inferred directly from Deribit options taker buy/sell flow (FLOW_INFERRED); sign-free |Γ|·OI structural levels remain 100% factual without dealer-sign assumptions."
  }
  if (conf === "HIGH_PROXY") {
    return "Dealer signs calibrated via CFTC COT Combined−Futures dealer option delta and CME rolling ΔOI×ΔIV_adj strike flow (HIGH_PROXY); not customer-tagged OPRA/ISEE inventory. Sign-free |Γ|·OI structural levels remain 100% factual."
  }
  if (conf === "COT_TILTED_PROXY") {
    return "Dealer signs tilted using CFTC COT Combined−Futures option delta and CME rolling ΔOI×ΔIV_adj flow (COT_TILTED_PROXY); noisier where producer hedging or carry books skew flows. Sign-free |Γ|·OI structural levels remain 100% factual."
  }
  return product?.proxyDisclaimer ?? bundleProxyDisclaimer ?? DEFAULT_PROXY_DISCLAIMER_EN
}

export function getZeroGammaFlipCaption(
  product: NormalizedGexProduct | null | undefined,
  isId: boolean
): string {
  const isNegativeCotTilt = (product?.dealerSignDiag?.cotTiltMultiplier ?? 1) < 0
  if (isNegativeCotTilt) {
    return isId
      ? "Di Bawah Flip = Positive Gamma (tilt dealer COT negatif)"
      : "Below Flip = Positive Gamma (negative COT dealer tilt)"
  }
  return isId
    ? "Di atas Flip = Gamma Positif (terbalik untuk USD/CCY)"
    : "Above Flip = Positive Gamma (inverted for USD/CCY)"
}

export function normalizeGexProduct(symKey: string, raw: unknown): NormalizedGexProduct | null {
  const r = asRec(raw)
  if (!r) return null
  const rawProf = Array.isArray(r.gammaProfile) ? r.gammaProfile : []
  const gammaProfile: NormalizedGexGammaPoint[] = rawProf
    .map((pt) => {
      const p = asRec(pt)
      if (!p) return null
      const spotPrice = asNum(p.spotPrice ?? p.spot)
      const pctFromSpot = asNum(p.pctFromSpot)
      const netGexUsd1Pct = asNum(p.netGexUsd1Pct)
      if (spotPrice === null || netGexUsd1Pct === null) return null
      return {
        spotPrice,
        pctFromSpot: pctFromSpot ?? 0,
        netGexUsd1Pct
      }
    })
    .filter((x): x is NormalizedGexGammaPoint => x !== null)
    .sort((a, b) => a.spotPrice - b.spotPrice)

  const rawExp = Array.isArray(r.expiriesIncluded) ? r.expiriesIncluded : []
  const expiriesIncluded: NormalizedGexExpiry[] = rawExp
    .map((item) => {
      const e = asRec(item)
      if (!e) return null
      const contractId = asStr(e.contractId)
      const dte = asNum(e.dte)
      if (!contractId || dte === null) return null
      return {
        contractId,
        dte,
        underlying: asNum(e.underlying),
        solvedCount: asNum(e.solvedCount) ?? 0
      }
    })
    .filter((x): x is NormalizedGexExpiry => x !== null)

  return {
    symbol: asStr(r.symbol) ?? symKey,
    productCode: asStr(r.productCode) ?? symKey,
    underlyingCode: asStr(r.underlyingCode) ?? symKey,
    tradeDate: asStr(r.tradeDate),
    status: asStr(r.status) ?? "unavailable",
    reason: asStr(r.reason),
    dteWindowUsed: asStr(r.dteWindowUsed),
    isInverseQuoted: Boolean(r.isInverseQuoted),
    multiplier: asNum(r.multiplier),
    spotPrice: asNum(r.spotPrice),
    nativeFuturesPrice: asNum(r.nativeFuturesPrice),
    zeroGammaFlip: asNum(r.zeroGammaFlip),
    flipDistancePct: asNum(r.flipDistancePct),
    regime: asStr(r.regime) ?? "UNAVAILABLE",
    callWall: asNum(r.callWall),
    callWallOi: asNum(r.callWallOi),
    putWall: asNum(r.putWall),
    putWallOi: asNum(r.putWallOi),
    totalCallOi: asNum(r.totalCallOi) ?? 0,
    totalPutOi: asNum(r.totalPutOi) ?? 0,
    putCallOiRatio: asNum(r.putCallOiRatio),
    netGexUsd1Pct: asNum(r.netGexUsd1Pct),
    netVannaUsd1Vol: asNum(r.netVannaUsd1Vol),
    netCharmUsd1Day: asNum(r.netCharmUsd1Day),
    charmSignConvention: asStr(r.charmSignConvention) ?? "dDelta_dt_per_calendar_day",
    contractsIncluded: asNum(r.contractsIncluded) ?? 0,
    expiriesIncluded,
    gammaProfile,
    proxyDisclaimer: asStr(r.proxyDisclaimer),
    signFreeLevels: parseSignFreeLevels(r.signFreeLevels),
    dealerSignDiag: parseDealerSignDiag(r.dealerSignDiag)
  }
}

export function normalizeDeribitSurface(raw: unknown): readonly NormalizedDeribitSurface[] {
  const rec = asRec(raw)
  if (!rec) return []
  return Object.entries(rec)
    .map(([symKey, val]) => {
      const r = asRec(val)
      if (!r) return null
      return {
        symbol: asStr(r.symbol) ?? symKey,
        currency: asStr(r.currency) ?? symKey.replace("USD", ""),
        asOf: asStr(r.asOf),
        underlyingPrice: asNum(r.underlyingPrice),
        dvolClose: asNum(r.dvolClose),
        atmIv7d: asNum(r.atmIv7d),
        atmIv30d: asNum(r.atmIv30d),
        atmIv90d: asNum(r.atmIv90d),
        ivTermSlope30_7: asNum(r.ivTermSlope30_7),
        rr25_30d: asNum(r.rr25_30d),
        bf25_30d: asNum(r.bf25_30d),
        totalOiContracts: asNum(r.totalOiContracts),
        totalOiUsd: asNum(r.totalOiUsd),
        putCallOiRatio: asNum(r.putCallOiRatio),
        maxPainNearExpiry: asNum(r.maxPainNearExpiry),
        vrp30d: asNum(r.vrp30d)
      }
    })
    .filter((x): x is NormalizedDeribitSurface => x !== null)
}

export function computeGexMarkerPlacements(input: {
  readonly minSpot: number
  readonly maxSpot: number
  readonly spotPrice: number | null
  readonly zeroGammaFlip: number | null
  readonly callWall: number | null
  readonly putWall: number | null
}): {
  readonly spot: GexMarkerPlacement
  readonly flip: GexMarkerPlacement
  readonly cw: GexMarkerPlacement
  readonly pw: GexMarkerPlacement
} {
  const span = Math.max(1e-9, input.maxSpot - input.minSpot)
  const spotRight =
    input.spotPrice !== null &&
    input.zeroGammaFlip !== null &&
    input.spotPrice >= input.zeroGammaFlip
  const topClose =
    input.spotPrice !== null &&
    input.zeroGammaFlip !== null &&
    Math.abs(input.spotPrice - input.zeroGammaFlip) / span < 0.16
  const cwRight =
    input.callWall !== null &&
    input.putWall !== null &&
    input.callWall >= input.putWall
  const wallClose =
    input.callWall !== null &&
    input.putWall !== null &&
    Math.abs(input.callWall - input.putWall) / span < 0.18
  return {
    spot: { position: spotRight ? "insideTopRight" : "insideTopLeft", dy: 2 },
    flip: {
      position: spotRight ? "insideTopLeft" : "insideTopRight",
      dy: topClose ? 18 : 2
    },
    cw: { position: cwRight ? "insideBottomRight" : "insideBottomLeft", dy: -4 },
    pw: {
      position: cwRight ? "insideBottomLeft" : "insideBottomRight",
      dy: wallClose ? -22 : -4
    }
  }
}
