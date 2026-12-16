import type { AssetImpactItem, WatchSeriesBundleEntry } from "@/lib/api"
import type { PageId } from "@/lib/navigation"
import {
  TRANSMISSION_CORE_ASSETS,
  TRANSMISSION_DEFAULT_ASSET_META,
  TRANSMISSION_FACTOR_TO_PIPE,
  TRANSMISSION_FILTER_TO_PIPE,
  TRANSMISSION_PIPE_CHANNELS,
  TRANSMISSION_PIPE_IDS,
  type TransmissionActionBucket,
  type TransmissionChannelFilter,
  type TransmissionCompactAssetId,
  type TransmissionCompactAssetNode,
  type TransmissionCoreAssetRow,
  type TransmissionDagInput,
  type TransmissionDagModel,
  type TransmissionEdge,
  type TransmissionGateId,
  type TransmissionGateNode,
  type TransmissionGateStatus,
  type TransmissionImpulseId,
  type TransmissionImpulseNode,
  type TransmissionInspectorCopy,
  type TransmissionPipeId,
  type TransmissionPipeNode,
  type TransmissionPolarity,
  type TransmissionProMetric,
  type TransmissionSpilloverRole,
  type TransmissionSynthesisHeaderModel,
  type TransmissionWeightSource,
  type VisibleGraphState
} from "./transmissionTypes"

type Rec = Record<string, unknown>

const asRec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null)
const asStr = (v: unknown): string | null => (typeof v === "string" && v.trim().length > 0 ? v.trim() : null)
const asNum = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) { const n = Number(v); if (Number.isFinite(n)) return n }
  return null
}
const clamp = (v: number, lo: number, hi: number): number => (!Number.isFinite(v) ? lo : Math.max(lo, Math.min(hi, v)))
const roundTo = (v: number, d = 2): number => {
  if (!Number.isFinite(v)) return 0
  const r = Math.round(v * 10 ** d) / 10 ** d
  return Object.is(r, -0) ? 0 : r
}
const fmtNum = (v: number | null, d = 2, sfx = ""): string => (v === null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}${sfx}`)
const fmtSigned = (v: number | null, d = 2, sfx = ""): string => (v === null || !Number.isFinite(v) ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(d)}${sfx}`)
const pm = (labelId: string, labelEn: string, value: string): TransmissionProMetric => ({ labelId, labelEn, value })
const makeInspector = (
  id: string, kind: TransmissionInspectorCopy["kind"], titleId: string, titleEn: string,
  beginnerId: string, beginnerEn: string, proMetrics: readonly TransmissionProMetric[],
  jumpPageId?: PageId | null, jumpSymbol?: string | null, seriesId?: string | null
): TransmissionInspectorCopy => ({ id, kind, titleId, titleEn, beginnerId, beginnerEn, proMetrics, jumpPageId, jumpSymbol, seriesId })

function readSeriesStats(bundles: Readonly<Record<string, WatchSeriesBundleEntry>> | null, ids: readonly string[]) {
  if (!bundles) return { seriesId: null as string | null, latest: null as number | null, delta20d: null as number | null, sparkline20d: [] as number[] }
  for (const id of ids) {
    const entry = bundles[id]
    if (!entry) continue
    const pts = (entry.points ?? []).map((p) => asNum(p?.[1])).filter((n): n is number => n !== null)
    if (pts.length > 0) {
      const latest = pts[pts.length - 1]!
      return { seriesId: id, latest, delta20d: pts.length >= 2 ? roundTo(latest - pts[Math.max(0, pts.length - 21)]!, 4) : null, sparkline20d: pts.slice(-20) }
    }
    const lat = asNum(entry.latest?.value)
    if (lat !== null) return { seriesId: id, latest: lat, delta20d: null, sparkline20d: [lat] }
  }
  return { seriesId: null, latest: null, delta20d: null, sparkline20d: [] }
}

const polarityFromDelta = (delta: number | null, eps: number, risingIsTightening: boolean): TransmissionPolarity =>
  delta === null || !Number.isFinite(delta) || Math.abs(delta) < eps ? "neutral" : (delta > 0) === risingIsTightening ? "tightening" : "easing"

const computeStrokeWidth = (weightPct: number | null, isDominant: boolean): number =>
  weightPct === null || !Number.isFinite(weightPct) ? (isDominant ? 2.0 : 1.2) : roundTo(clamp(1.1 + (clamp(weightPct, 0, 100) / 100) * 3.3, 1.1, 4.4), 2)

export function mapShapleyFactorToPipe(factorId: string): TransmissionPipeId | null {
  return TRANSMISSION_FACTOR_TO_PIPE[factorId.trim().toLowerCase()] ?? null
}

function extractGfevd(correlations: Rec | null, hubs: readonly string[]) {
  const sp = asRec(correlations?.spillover)
  if (!sp) return { to: null as number | null, from: null as number | null, net: null as number | null, role: "UNAVAILABLE" as TransmissionSpilloverRole, tci: null as number | null }
  const tci = asNum(sp.tci)
  const toM = asRec(sp.to), frM = asRec(sp.from), neM = asRec(sp.net)
  const tos = hubs.map((h) => asNum(toM?.[h])).filter((v): v is number => v !== null)
  const frs = hubs.map((h) => asNum(frM?.[h])).filter((v): v is number => v !== null)
  const nes = hubs.map((h) => asNum(neM?.[h])).filter((v): v is number => v !== null)
  if (nes.length === 0) return { to: null, from: null, net: null, role: "UNAVAILABLE" as TransmissionSpilloverRole, tci }
  const avg = (a: readonly number[]) => roundTo(a.reduce((s, x) => s + x, 0) / a.length, 2)
  const net = avg(nes)
  const role: TransmissionSpilloverRole = net >= 2 ? "TX" : net <= -2 ? "RX" : "NEUTRAL"
  return { to: tos.length > 0 ? avg(tos) : null, from: frs.length > 0 ? avg(frs) : null, net, role, tci }
}

function buildSheetMap(decisionSheet: TransmissionDagInput["decisionSheet"]) {
  const map = new Map<string, { readonly bucket: TransmissionActionBucket | null; readonly maxRiskScalar: number | null; readonly vetoActive: boolean }>()
  const root = asRec(decisionSheet), nested = asRec(root?.decisionSheet)
  const items = Array.isArray(root?.items) ? root.items : Array.isArray(nested?.items) ? nested.items : []
  for (const item of items) {
    const r = asRec(item), sym = asStr(r?.symbol)?.toUpperCase()
    if (!sym || !r) continue
    const b = String(r.bucket ?? r.actionBucket ?? r.action_bucket ?? "").trim().toUpperCase()
    const bucket: TransmissionActionBucket | null = b === "TOP_LONGS" || b === "TOP_SHORTS" || b === "WAIT_PULLBACK" || b === "FLAT_VETOED" ? b : null
    map.set(sym, { bucket, maxRiskScalar: asNum(r.maxRiskScalar ?? r.max_risk_scalar), vetoActive: Boolean(r.vetoActive ?? r.veto_active) })
  }
  return map
}

function extractGexMetrics(gexCta: TransmissionDagInput["gexCta"]) {
  const root = asRec(gexCta), gex = asRec(root?.gex) ?? asRec(asRec(root?.gexCta)?.gex)
  const rawProds = gex?.products
  const list: Rec[] = Array.isArray(rawProds)
    ? rawProds.map(asRec).filter((x): x is Rec => x !== null)
    : asRec(rawProds) ? Object.entries(asRec(rawProds)!).map(([k, v]) => ({ symbol: k, ...(asRec(v) ?? {}) })) : []
  let es1Regime: string | null = null, es1NetGex: number | null = null, negGammaCount = 0, totalActive = 0
  for (const p of list) {
    const sym = (asStr(p.symbol) ?? "").toUpperCase(), reg = (asStr(p.regime) ?? "").toUpperCase(), net = asNum(p.netGexUsd1Pct)
    if (!reg && net === null) continue
    totalActive += 1
    const isNeg = reg === "NEG_GAMMA" || reg === "ALL_NEG_GEX" || (net !== null && net < 0)
    if (isNeg) negGammaCount += 1
    if (sym === "ES1") { es1Regime = reg || (isNeg ? "NEG_GAMMA" : "POS_GAMMA"); es1NetGex = net }
  }
  return { es1Regime, es1NetGex, negGammaCount, totalActive }
}

const readPillarZ = (regime: Rec | null, key: "A" | "B" | "C" | "E"): number | null => {
  const pillars = asRec(regime?.pillars)
  const entry = asRec(pillars?.[key]) ?? asRec(pillars?.[`pillar_${key.toLowerCase()}`])
  return asNum(entry?.value ?? entry?.z)
}

function computeNetLiqSeries(macro: TransmissionDagInput["macro"], bundles: Readonly<Record<string, WatchSeriesBundleEntry>> | null) {
  const liqHist = Array.isArray(asRec(macro?.liquidity)?.history)
    ? (asRec(macro?.liquidity)!.history as unknown[]).map((h) => asNum(asRec(h)?.net_liquidity_b)).filter((n): n is number => n !== null)
    : []
  if (liqHist.length > 0) {
    const latest = liqHist[liqHist.length - 1]!
    return { latest, delta: liqHist.length >= 2 ? roundTo(latest - liqHist[Math.max(0, liqHist.length - 21)]!, 1) : null, spark: liqHist.slice(-20) }
  }
  const walcl = readSeriesStats(bundles, ["FRED:WALCL"]), tga = readSeriesStats(bundles, ["FRED:WTREGEN"]), rrp = readSeriesStats(bundles, ["FRED:RRPONTSYD"])
  if (walcl.latest !== null) {
    const latest = roundTo((walcl.latest - (tga.latest ?? 0) - (rrp.latest ?? 0) * 1000) / 1000, 1)
    return { latest, delta: walcl.delta20d !== null ? roundTo(walcl.delta20d / 1000, 1) : null, spark: walcl.sparkline20d.map((v) => roundTo(v / 1000, 1)) }
  }
  return { latest: null as number | null, delta: null as number | null, spark: [] as number[] }
}

function buildCoreAssetRows(
  assetsBySymbol: ReadonlyMap<string, AssetImpactItem>, workbench: TransmissionDagInput["workbench"],
  correlations: Rec | null, sheetMap: ReturnType<typeof buildSheetMap>,
  stockBondBreak: boolean, goldParadoxActive: boolean
): readonly TransmissionCoreAssetRow[] {
  const rollingAssets = asRec(workbench?.rollingShapley?.assets), ridge = asRec(correlations?.multivariateMacroBetas)
  const ridgeAssets = Array.isArray(ridge?.assets) ? (ridge.assets as unknown[]).map((x) => String(x).toUpperCase()) : []
  const ridgeFactors = Array.isArray(ridge?.factors) ? (ridge.factors as unknown[]).map(String) : []
  const ridgeMatrix = Array.isArray(ridge?.matrix) ? (ridge.matrix as readonly (readonly unknown[])[]) : []
  const ridgeR2 = asRec(ridge?.r2ByAsset), uni = asRec(correlations?.macroBetas)
  const uniAssets = Array.isArray(correlations?.assets) ? (correlations.assets as unknown[]).map((x) => String(x).toUpperCase()) : ridgeAssets
  const uniFactors = Array.isArray(uni?.factors) ? (uni.factors as unknown[]).map(String) : []
  const uniCells = Array.isArray(uni?.cells) ? (uni.cells as readonly (readonly unknown[])[]) : []
  const flipSet = new Set<string>()
  const breaks = asRec(correlations?.correlations)?.regimeBreaks
  if (Array.isArray(breaks)) {
    for (const br of breaks) {
      const r = asRec(br)
      if (r?.signFlip === true) {
        const a = asStr(r.assetA)?.toUpperCase(), b = asStr(r.assetB)?.toUpperCase()
        if (a) flipSet.add(a); if (b) flipSet.add(b)
      }
    }
  }
  const spNet = asRec(asRec(correlations?.spillover)?.net)

  return TRANSMISSION_CORE_ASSETS.map((symbol) => {
    const asset = assetsBySymbol.get(symbol) ?? null, [defName, defGroup] = TRANSMISSION_DEFAULT_ASSET_META[symbol] ?? [symbol, "FX" as const]
    const sheet = sheetMap.get(symbol)
    const pipeShares: Record<TransmissionPipeId, number> = { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }
    const bNum: Record<TransmissionPipeId, number> = { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }
    const bDen: Record<TransmissionPipeId, number> = { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }
    let macroR2Pct = asNum(asset?.active_drivers_now?.total_r2_pct), hasShapley = false
    const liveFactors = asset?.active_drivers_now?.factors ?? []

    if (liveFactors.length > 0) {
      hasShapley = true
      for (const f of liveFactors) {
        const pipe = mapShapleyFactorToPipe(f.id), sh = asNum(f.share_pct), b = asNum(f.ewma_beta)
        if (!pipe || sh === null) continue
        pipeShares[pipe] = roundTo(pipeShares[pipe] + sh, 1)
        if (b !== null) { const w = Math.max(0.1, sh); bNum[pipe] += b * w; bDen[pipe] += w }
      }
    } else {
      const latest = asRec(asRec(rollingAssets?.[symbol])?.latest), shapMap = asRec(latest?.shapleyR2), ewmaMap = asRec(latest?.ewmaBeta)
      const r2 = asNum(latest?.totalR2)
      if (macroR2Pct === null && r2 !== null) macroR2Pct = roundTo(r2 * 100, 1)
      if (shapMap) {
        const vals = Object.entries(shapMap).map(([k, v]) => [k, asNum(v)] as const).filter((x): x is readonly [string, number] => x[1] !== null && x[1] > 0)
        const tot = vals.reduce((acc, [, v]) => acc + v, 0)
        if (tot > 1e-9) {
          hasShapley = true
          for (const [k, v] of vals) {
            const pipe = mapShapleyFactorToPipe(k)
            if (!pipe) continue
            const share = (v / tot) * 100
            pipeShares[pipe] = roundTo(pipeShares[pipe] + share, 1)
            const b = asNum(ewmaMap?.[k])
            if (b !== null) { bNum[pipe] += b * share; bDen[pipe] += share }
          }
        }
      }
    }

    const ridgeBetas: Record<string, number | null> = {}, rIdx = ridgeAssets.indexOf(symbol)
    if (rIdx >= 0 && Array.isArray(ridgeMatrix[rIdx])) {
      for (let j = 0; j < ridgeFactors.length; j += 1) ridgeBetas[ridgeFactors[j]!] = asNum(ridgeMatrix[rIdx]![j])
    }
    if (macroR2Pct === null) { const rr2 = asNum(ridgeR2?.[symbol]); if (rr2 !== null) macroR2Pct = roundTo(rr2 * 100, 1) }
    const pipeBetas: Record<TransmissionPipeId, number | null> = {
      l2_rates: bDen.l2_rates > 0 ? roundTo(bNum.l2_rates / bDen.l2_rates, 3) : ridgeBetas["DFII10"] ?? ridgeBetas["DGS2"] ?? null,
      l2_liquidity: bDen.l2_liquidity > 0 ? roundTo(bNum.l2_liquidity / bDen.l2_liquidity, 3) : ridgeBetas["NET_LIQ"] ?? null,
      l2_credit: bDen.l2_credit > 0 ? roundTo(bNum.l2_credit / bDen.l2_credit, 3) : ridgeBetas["HY_OAS"] ?? ridgeBetas["VIX"] ?? null,
      l2_fx: bDen.l2_fx > 0 ? roundTo(bNum.l2_fx / bDen.l2_fx, 3) : ridgeBetas["DXY"] ?? null
    }

    const uIdx = uniAssets.indexOf(symbol)
    if (!hasShapley && uIdx >= 0 && Array.isArray(uniCells[uIdx])) {
      const r2P: Record<TransmissionPipeId, number> = { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }
      let sumR2 = 0
      for (let j = 0; j < uniFactors.length; j += 1) {
        const pipe = mapShapleyFactorToPipe(uniFactors[j]!), cR2 = asNum(asRec(uniCells[uIdx]![j])?.r2)
        if (pipe && cR2 !== null && cR2 > 0) { r2P[pipe] += cR2; sumR2 += cR2 }
      }
      if (sumR2 > 1e-6) for (const p of TRANSMISSION_PIPE_IDS) pipeShares[p] = roundTo((r2P[p] / sumR2) * 100, 1)
    }

    let topPipeId: TransmissionPipeId | null = null, bestShare = 0
    for (const p of TRANSMISSION_PIPE_IDS) if (pipeShares[p] > bestShare) { bestShare = pipeShares[p]; topPipeId = p }
    const sparkline30d = (asset?.price_eod?.sparkline_30d ?? []).map((pt) => asNum(pt?.[1])).filter((n): n is number => n !== null)
    const vetoActive = Boolean(sheet?.vetoActive || sheet?.bucket === "FLAT_VETOED" || (sheet?.maxRiskScalar !== null && sheet?.maxRiskScalar !== undefined && sheet.maxRiskScalar <= 0) || asset?.crypto_risk_context?.veto_active || asRec(asset?.fx_risk_context)?.carry_veto_active)
    const beta60Vs252Flip = flipSet.has(symbol) || (stockBondBreak && (symbol === "ES1" || symbol === "NQ1" || symbol === "YM1")) || (goldParadoxActive && symbol === "XAUUSD")
    return {
      symbol, name: asset?.name ?? defName, group: asset?.group ?? defGroup, score: asNum(asset?.score), verdict: asset?.verdict ?? "UNKNOWN",
      actionBucket: sheet?.bucket ?? null, maxRiskScalar: sheet?.maxRiskScalar ?? null, macroR2Pct, topPipeId, pipeShares, pipeBetas, ridgeBetas,
      beta60Vs252Flip, gfevdNet: asNum(spNet?.[symbol]), chg20dPct: asNum(asset?.price_eod?.chg_20d_pct), sparkline30d, vetoActive
    }
  })
}

export function buildMacroTransmissionDag(input: TransmissionDagInput): TransmissionDagModel {
  const macro = input.macro ?? null, bundles = input.seriesBundles ?? macro?.seriesBundles ?? null
  const regime = asRec(macro?.regime), deep = asRec(macro?.deepBundles), correlations = asRec(input.correlations)
  const assetsBySymbol = new Map<string, AssetImpactItem>()
  for (const a of input.assets ?? []) assetsBySymbol.set(a.symbol.toUpperCase(), a)

  const pillarA = readPillarZ(regime, "A"), pillarB = readPillarZ(regime, "B"), pillarC = readPillarZ(regime, "C"), pillarE = readPillarZ(regime, "E")
  const dalioQuadrant = asStr(asRec(regime?.quadrant)?.current) ?? "UNAVAILABLE"
  const growthS = readSeriesStats(bundles, ["FRED:GDPNOW", "FRED:CFNAIMA3"])
  const hgClose = readSeriesStats(bundles, ["PRICE:HG1", "HG1"]).latest ?? asNum(assetsBySymbol.get("HG1")?.price_eod?.close)
  const xauClose = readSeriesStats(bundles, ["PRICE:XAUUSD", "XAUUSD"]).latest ?? asNum(assetsBySymbol.get("XAUUSD")?.price_eod?.close)
  const cuAu = hgClose !== null && xauClose !== null && xauClose > 0 ? roundTo((hgClose / xauClose) * 1000, 2) : null
  const inflS = readSeriesStats(bundles, ["FRED:T5YIFR", "FRED:T10YIE"]), wtiS = readSeriesStats(bundles, ["FRED:DCOILWTICO", "PRICE:CL1"])
  const dgs2 = readSeriesStats(bundles, ["FRED:DGS2"])
  const jkRegime = asStr(asRec(asRec(deep?.daily_policy_pulse)?.jk_shock)?.regime) ?? asStr(asRec(asRec(macro?.morningDigest)?.summary)?.jk_regime)
  const isGrowthShock = (jkRegime ?? "").toUpperCase().includes("GROWTH") || (jkRegime ?? "").toUpperCase().includes("INFO")
  const fiscSum = asRec((asRec(deep?.fiscal_divergence) ?? asRec(deep?.g8_fiscal_divergence))?.summary)
  const usFiscBal = asNum(fiscSum?.us_fiscal_balance_pct), usFiscImp = asNum(fiscSum?.us_fiscal_impulse_pp)
  const dealerPct = readSeriesStats(bundles, ["FISCAL:AUCTION_10Y_DEALER_PCT"]), debtTot = readSeriesStats(bundles, ["FISCAL:DEBT_TOTAL"])
  let cbGold: number | null = null
  if (bundles) {
    let sum = 0, cnt = 0
    for (const [sid, e] of Object.entries(bundles)) {
      if (!sid.startsWith("IMF:IRFCL_GOLD_TONNES_")) continue
      const v = e?.points?.length ? asNum(e.points[e.points.length - 1]?.[1]) : asNum(e?.latest?.value)
      if (v !== null) { sum += v; cnt += 1 }
    }
    if (cnt > 0) cbGold = roundTo(sum, 0)
  }

  const tips10 = readSeriesStats(bundles, ["FRED:DFII10"]), acm10 = readSeriesStats(bundles, ["NYFED:ACMTP10"]), s2s10 = readSeriesStats(bundles, ["FRED:T10Y2Y"])
  const netLiq = computeNetLiqSeries(macro, bundles), liqPulse = asRec(deep?.daily_liquidity_pulse), liqTherm = asRec(liqPulse?.thermometer)
  const sofrIorbBp = asNum(liqTherm?.sofr_iorb_bp), cashDrainFlag = asRec(liqPulse?.cash_drain)?.flag === true, liqStatus = (asStr(liqPulse?.status) ?? "").toUpperCase()
  const xccyEur = asNum(liqTherm?.xccy_eurusd_bp), bisGli = readSeriesStats(bundles, ["GLOBAL:BIS_GLI_USD"]), liqCycle = input.workbench?.liquidityCycle ?? null
  const hyOas = readSeriesStats(bundles, ["FRED:BAMLH0A0HYM2"]), ebpVal = readSeriesStats(bundles, ["FEDBOARD:EBP"]).latest ?? asNum(asRec(deep?.ebp_latest)?.value)
  const moveIdx = readSeriesStats(bundles, ["YAHOO:MOVE"]), vix = readSeriesStats(bundles, ["FRED:VIXCLS"]), vxv = readSeriesStats(bundles, ["FRED:VXVCLS", "CBOE:VIX3M"])
  const vixRatio = asNum(asRec(macro?.volterm)?.vix_vix3m) ?? (vix.latest !== null && vxv.latest !== null && vxv.latest > 0 ? roundTo(vix.latest / vxv.latest, 2) : null)
  const broadUsd = readSeriesStats(bundles, ["FRED:DTWEXBGS"]), smileVal = asNum(asRec(regime?.dollar_smile)?.latest)
  const g8Diff = asNum(asRec(asRec(deep?.fx_g8_institutional)?.policy_diffusion)?.net_diffusion_pct)

  const gRates = extractGfevd(correlations, ["DFII10"]), gCredit = extractGfevd(correlations, ["HY_OAS", "VIX"]), gFx = extractGfevd(correlations, ["DXY"])
  const tci = gFx.tci ?? gRates.tci ?? gCredit.tci

  const sb = asRec(correlations?.stockBondBeta), sbBeta60 = asNum(sb?.beta60d), sbBeta252 = asNum(sb?.beta252d), sbRaw = (asStr(sb?.regime) ?? "").toUpperCase()
  const stockBondRegime: TransmissionSynthesisHeaderModel["regimeLens"]["stockBondRegime"] =
    sbRaw === "INFLATION_SUPPLY" || sbRaw === "INFLATION_POSITIVE" || (sbBeta60 !== null && sbBeta60 > 0.05) ? "INFLATION_SUPPLY"
      : sbRaw === "GROWTH_HEDGE" || (sbBeta60 !== null && sbBeta60 < -0.05) ? "GROWTH_HEDGE"
        : sbBeta60 !== null ? "NEUTRAL" : "UNKNOWN"
  const stockBondBreak = stockBondRegime === "INFLATION_SUPPLY"
  const sbStatus: TransmissionGateStatus = stockBondBreak ? "BREAK" : sbBeta60 !== null && sbBeta252 !== null && sbBeta60 * sbBeta252 < 0 ? "WATCH" : "NORMAL"

  const gp = asRec(correlations?.goldSafeHavenParadox), gpCorr60 = asNum(gp?.corrXauEs1_60d), gpStat = (asStr(gp?.status) ?? "").toUpperCase(), gpSev = (asStr(gp?.severity) ?? "").toUpperCase()
  const xauOverlay = Boolean(assetsBySymbol.get("XAUUSD")?.metals_regime_context?.defensive_long_overlay_active)
  const goldParadoxBreak = gp?.paradoxActive === true || gpStat === "EXPLOSIVE_PARADOX" || gpSev === "PARADOX"
  const gpStatus: TransmissionGateStatus = goldParadoxBreak ? "BREAK" : gpStat === "CO_MOVING" || gpSev === "WATCH" || gpSev === "ELEVATED" || xauOverlay ? "WATCH" : "NORMAL"

  const reserveBreak = cashDrainFlag || liqStatus === "ACUTE_SCARCITY" || (sofrIorbBp !== null && sofrIorbBp >= 10)
  const reserveWatch = !reserveBreak && (liqStatus === "TIGHTENING" || liqStatus === "WATCH" || (sofrIorbBp !== null && sofrIorbBp >= 5))
  const reserveGateStatus: TransmissionGateStatus = reserveBreak ? "BREAK" : reserveWatch ? "WATCH" : "NORMAL"
  const reserveLabel: TransmissionSynthesisHeaderModel["regimeLens"]["reserveStatus"] = reserveBreak ? "Scarce" : reserveWatch ? "Watch" : sofrIorbBp !== null || liqStatus.length > 0 ? "Ample" : "Unknown"

  const gex = extractGexMetrics(input.gexCta), sysRisk = asRec(correlations?.systemicRisk), arRec = asRec(sysRisk?.absorptionRatio), turbRec = asRec(sysRisk?.turbulence)
  const turbPct = asNum(turbRec?.percentile)
  const es1NegGamma = gex.es1Regime === "NEG_GAMMA" || gex.es1Regime === "ALL_NEG_GEX" || (gex.es1NetGex !== null && gex.es1NetGex < 0)
  const gexAmplifier = es1NegGamma || turbRec?.regimeShiftAlert === true || arRec?.fragilityAlert === true
  const gexGateStatus: TransmissionGateStatus = gexAmplifier ? "BREAK" : gex.negGammaCount >= 2 || (turbPct !== null && turbPct >= 75) ? "WATCH" : "NORMAL"

  const fullCoreAssets = buildCoreAssetRows(assetsBySymbol, input.workbench, correlations, buildSheetMap(input.decisionSheet), stockBondBreak, goldParadoxBreak)
  const coreBySym = new Map(fullCoreAssets.map((r) => [r.symbol, r]))
  const avgPipeShare = (pid: TransmissionPipeId): number | null => {
    const vals = fullCoreAssets.map((a) => a.pipeShares[pid]).filter((v) => v > 0)
    return vals.length > 0 ? roundTo(vals.reduce((s, v) => s + v, 0) / vals.length, 1) : null
  }

  const impulses: TransmissionImpulseNode[] = [
    {
      id: "l1_growth", layer: 1, labelId: "Pertumbuhan", labelEn: "Growth", shortLabel: "GROWTH",
      primaryValue: pillarA ?? growthS.latest, primaryFormatted: pillarA !== null ? `z ${fmtSigned(pillarA, 2)}` : fmtNum(growthS.latest, 2, "%"),
      delta20d: growthS.delta20d, deltaFormatted: growthS.delta20d !== null ? `20D ${fmtSigned(growthS.delta20d, 2)}` : dalioQuadrant,
      pillarId: "A", pillarZ: pillarA, subMetricId: `Dalio ${dalioQuadrant}${cuAu !== null ? ` · Cu/Au ${cuAu}` : ""}`, subMetricEn: `Dalio ${dalioQuadrant}${cuAu !== null ? ` · Cu/Au ${cuAu}` : ""}`,
      shockTag: dalioQuadrant !== "UNAVAILABLE" ? dalioQuadrant : null, polarity: pillarA !== null ? (pillarA >= 0.35 ? "easing" : pillarA <= -0.35 ? "tightening" : "neutral") : "neutral",
      sparkline20d: growthS.sparkline20d, seriesId: growthS.seriesId, jumpPageId: "macro_growth",
      inspector: makeInspector("l1_growth", "impulse", "L1 · Impuls Pertumbuhan (Pillar A)", "L1 · Growth Impulse (Pillar A)", "Mengukur momentum ekonomi riil lewat GDPNow, CFNAI, dan rasio Tembaga/Emas.", "Tracks real growth momentum via GDPNow, CFNAI, and the Copper/Gold ratio.", [pm("Pillar A Z", "Pillar A Z", fmtSigned(pillarA, 2)), pm("GDPNow/CFNAI", "GDPNow/CFNAI", fmtNum(growthS.latest, 2)), pm("Cu/Au ×1000", "Cu/Au ×1000", fmtNum(cuAu, 2)), pm("Dalio", "Dalio", dalioQuadrant)], "macro_growth", null, growthS.seriesId)
    },
    {
      id: "l1_inflation", layer: 1, labelId: "Inflasi & Pasokan", labelEn: "Inflation & Supply", shortLabel: "INFLATION",
      primaryValue: inflS.latest ?? pillarC, primaryFormatted: inflS.latest !== null ? fmtNum(inflS.latest, 2, "%") : pillarC !== null ? `z ${fmtSigned(pillarC, 2)}` : "—",
      delta20d: inflS.delta20d, deltaFormatted: inflS.delta20d !== null ? `20D ${fmtSigned(inflS.delta20d * 100, 0, " bp")}` : "—",
      pillarId: "C", pillarZ: pillarC, subMetricId: `Pillar C ${fmtSigned(pillarC, 2)}${wtiS.latest !== null ? ` · WTI $${fmtNum(wtiS.latest, 1)}` : ""}`, subMetricEn: `Pillar C ${fmtSigned(pillarC, 2)}${wtiS.latest !== null ? ` · WTI $${fmtNum(wtiS.latest, 1)}` : ""}`,
      shockTag: pillarC !== null && pillarC >= 0.5 ? "INFLATION_WARM" : null, polarity: polarityFromDelta(inflS.delta20d, 0.03, true),
      sparkline20d: inflS.sparkline20d, seriesId: inflS.seriesId, jumpPageId: "macro_inflation",
      inspector: makeInspector("l1_inflation", "impulse", "L1 · Impuls Inflasi & Pasokan (Pillar C)", "L1 · Inflation & Supply Impulse (Pillar C)", "Memantau ekspektasi inflasi Breakeven 5Y5Y/10Y dan minyak WTI sebagai pendorong yield.", "Monitors 5Y5Y/10Y inflation breakevens and WTI crude as yield pressure drivers.", [pm("Pillar C Z", "Pillar C Z", fmtSigned(pillarC, 2)), pm("Breakeven", "Breakeven", fmtNum(inflS.latest, 2, "%")), pm("WTI", "WTI", wtiS.latest !== null ? `$${fmtNum(wtiS.latest, 1)}` : "—")], "macro_inflation", null, inflS.seriesId)
    },
    {
      id: "l1_policy", layer: 1, labelId: "Kebijakan CB", labelEn: "CB Policy", shortLabel: "POLICY",
      primaryValue: dgs2.latest, primaryFormatted: fmtNum(dgs2.latest, 2, "%"),
      delta20d: dgs2.delta20d, deltaFormatted: dgs2.delta20d !== null ? `20D ${fmtSigned(dgs2.delta20d * 100, 0, " bp")}` : "—",
      pillarId: "B", pillarZ: pillarB, subMetricId: jkRegime ? `JK: ${jkRegime}` : `Pillar B ${fmtSigned(pillarB, 2)}`, subMetricEn: jkRegime ? `JK: ${jkRegime}` : `Pillar B ${fmtSigned(pillarB, 2)}`,
      shockTag: jkRegime, polarity: isGrowthShock ? "easing" : polarityFromDelta(dgs2.delta20d, 0.03, true),
      sparkline20d: dgs2.sparkline20d, seriesId: dgs2.seriesId ?? "FRED:DGS2", jumpPageId: "macro_rates",
      inspector: makeInspector("l1_policy", "impulse", "L1 · Kebijakan Bank Sentral (2Y & JK Shock)", "L1 · Central Bank Policy (2Y & JK Shock)", "Membedakan kenaikan yield 2Y akibat hawkish murni versus kejutan optimisme pertumbuhan.", "Separates 2Y yield moves driven by pure hawkish tightening versus growth information shocks.", [pm("US 2Y", "US 2Y", fmtNum(dgs2.latest, 2, "%")), pm("20D", "20D", dgs2.delta20d !== null ? fmtSigned(dgs2.delta20d * 100, 0, " bp") : "—"), pm("JK Shock", "JK Shock", jkRegime ?? "—"), pm("Pillar B Z", "Pillar B Z", fmtSigned(pillarB, 2))], "macro_rates", null, "FRED:DGS2")
    },
    {
      id: "l1_fiscal", layer: 1, labelId: "Fiskal & Kedaulatan", labelEn: "Fiscal & Sovereign", shortLabel: "FISCAL",
      primaryValue: usFiscBal ?? dealerPct.latest, primaryFormatted: usFiscBal !== null ? fmtSigned(usFiscBal, 1, "% GDP") : dealerPct.latest !== null ? `${fmtNum(dealerPct.latest, 1)}%` : "—",
      delta20d: dealerPct.delta20d ?? debtTot.delta20d, deltaFormatted: usFiscImp !== null ? `Imp ${fmtSigned(usFiscImp, 1, "pp")}` : dealerPct.delta20d !== null ? `20D ${fmtSigned(dealerPct.delta20d, 1, "%")}` : "—",
      pillarId: "E", pillarZ: pillarE, subMetricId: cbGold !== null ? `CB Gold ${cbGold.toLocaleString("en-US")}t` : `Dealer 10Y ${fmtNum(dealerPct.latest, 1, "%")}`, subMetricEn: cbGold !== null ? `CB Gold ${cbGold.toLocaleString("en-US")}t` : `10Y Dealer ${fmtNum(dealerPct.latest, 1, "%")}`,
      shockTag: usFiscBal !== null && usFiscBal <= -5 ? "FISCAL_DEFICIT" : null, polarity: usFiscBal !== null ? (usFiscBal <= -5 ? "tightening" : usFiscBal >= 0 ? "easing" : "neutral") : "neutral",
      sparkline20d: dealerPct.sparkline20d.length > 0 ? dealerPct.sparkline20d : debtTot.sparkline20d, seriesId: dealerPct.seriesId ?? debtTot.seriesId, jumpPageId: "liq_fiscal",
      inspector: makeInspector("l1_fiscal", "impulse", "L1 · Fiskal & Cadangan Kedaulatan", "L1 · Fiscal & Sovereign Reserves", "Defisit fiskal lebar dan lelang Treasury mendorong naik Term Premium serta diversifikasi emas bank sentral.", "Wide fiscal deficits and heavy Treasury supply lift term premia and sovereign gold buying.", [pm("Defisit AS", "US Fiscal Bal", fmtSigned(usFiscBal, 1, "%")), pm("Impuls Fiskal", "Fiscal Impulse", fmtSigned(usFiscImp, 1, "pp")), pm("Dealer 10Y", "10Y Dealer", fmtNum(dealerPct.latest, 1, "%")), pm("CB Gold", "CB Gold", cbGold !== null ? `${cbGold.toLocaleString("en-US")}t` : "—")], "liq_fiscal", null, dealerPct.seriesId ?? debtTot.seriesId)
    }
  ]

  const pipes: TransmissionPipeNode[] = [
    {
      id: "l2_rates", layer: 2, labelId: "Suku Bunga & Term Prem", labelEn: "Rates & Term Prem", shortLabel: "RATES · TIPS",
      seriesId: "FRED:DFII10", primaryValue: tips10.latest, primaryFormatted: fmtNum(tips10.latest, 2, "%"),
      delta20d: tips10.delta20d, deltaFormatted: tips10.delta20d !== null ? `20D ${fmtSigned(tips10.delta20d * 100, 0, " bp")}` : "—",
      subMetricId: `ACM ${fmtNum(acm10.latest, 2, "%")} · 2s10s ${fmtSigned(s2s10.latest, 2, "%")}`, subMetricEn: `ACM ${fmtNum(acm10.latest, 2, "%")} · 2s10s ${fmtSigned(s2s10.latest, 2, "%")}`,
      polarity: polarityFromDelta(tips10.delta20d, 0.03, true), sparkline20d: tips10.sparkline20d,
      gfevdTo: gRates.to, gfevdFrom: gRates.from, gfevdNet: gRates.net, gfevdRole: gRates.role, avgShapleySharePct: avgPipeShare("l2_rates"), jumpPageId: "macro_curve",
      inspector: makeInspector("l2_rates", "pipe", "L2 · Pipa Suku Bunga Riil & Term Premium (TIPS)", "L2 · Real Rates & Term Premium Pipe (TIPS)", "Suku bunga riil 10Y (TIPS) adalah tingkat diskonto global yang mengendalikan valuasi saham dan emas.", "10Y TIPS real yields anchor global asset discount rates across equities and precious metals.", [pm("10Y TIPS", "10Y TIPS", fmtNum(tips10.latest, 2, "%")), pm("ACM 10Y", "ACM 10Y", fmtNum(acm10.latest, 2, "%")), pm("2s10s", "2s10s", fmtSigned(s2s10.latest, 2, "%")), pm("GFEVD Net", "GFEVD Net", gRates.net !== null ? `${gRates.role} ${fmtSigned(gRates.net, 1, "%")}` : "—"), pm("Avg Shapley", "Avg Shapley", fmtNum(avgPipeShare("l2_rates"), 1, "%"))], "macro_curve", null, "FRED:DFII10")
    },
    {
      id: "l2_liquidity", layer: 2, labelId: "Likuiditas & Plumbing", labelEn: "Liquidity & Plumbing", shortLabel: "LIQUIDITY",
      seriesId: "FRED:WALCL", primaryValue: netLiq.latest, primaryFormatted: netLiq.latest !== null ? `$${(netLiq.latest / 1000).toFixed(2)}T` : liqCycle?.index !== null && liqCycle?.index !== undefined ? `Idx ${fmtNum(liqCycle.index, 1)}` : "—",
      delta20d: netLiq.delta, deltaFormatted: netLiq.delta !== null ? `20D ${fmtSigned(netLiq.delta, 0, "B")}` : sofrIorbBp !== null ? `SOFR ${fmtSigned(sofrIorbBp, 1, "bp")}` : "—",
      subMetricId: `SOFR−IORB ${fmtSigned(sofrIorbBp, 1, "bp")}${liqCycle?.phase ? ` · ${liqCycle.phase}` : ""}`, subMetricEn: `SOFR−IORB ${fmtSigned(sofrIorbBp, 1, "bp")}${liqCycle?.phase ? ` · ${liqCycle.phase}` : ""}`,
      polarity: reserveBreak ? "tightening" : polarityFromDelta(netLiq.delta, 15, false), sparkline20d: netLiq.spark,
      gfevdTo: null, gfevdFrom: null, gfevdNet: null, gfevdRole: "UNAVAILABLE", avgShapleySharePct: avgPipeShare("l2_liquidity"), jumpPageId: "liq_global",
      inspector: makeInspector("l2_liquidity", "pipe", "L2 · Pipa Likuiditas Neraca & Repo Plumbing", "L2 · Balance Sheet Liquidity & Repo Plumbing Pipe", "Fed Net Liquidity (WALCL−TGA−RRP) dan pipa repo SOFR mengalir langsung ke Bitcoin, ekuitas, dan dolar offshore.", "Fed Net Liquidity (WALCL−TGA−RRP) and SOFR plumbing transmit directly into crypto, equities, and offshore USD.", [pm("Fed Net Liq", "Fed Net Liq", netLiq.latest !== null ? `$${fmtNum(netLiq.latest, 0, "B")}` : "—"), pm("SOFR−IORB", "SOFR−IORB", fmtSigned(sofrIorbBp, 1, " bp")), pm("EUR 3M XCCY", "EUR 3M XCCY", fmtSigned(xccyEur, 1, " bp")), pm("Siklus Liq", "Liq Cycle", liqCycle ? `${liqCycle.phase} (${fmtNum(liqCycle.index, 1)})` : fmtNum(bisGli.latest, 1))], "liq_global", null, "FRED:WALCL")
    },
    {
      id: "l2_credit", layer: 2, labelId: "Kredit & Risiko", labelEn: "Credit & Risk", shortLabel: "CREDIT · VOL",
      seriesId: "FRED:BAMLH0A0HYM2", primaryValue: hyOas.latest, primaryFormatted: hyOas.latest !== null ? `${Math.round(hyOas.latest * 100)} bp` : "—",
      delta20d: hyOas.delta20d, deltaFormatted: hyOas.delta20d !== null ? `20D ${fmtSigned(hyOas.delta20d * 100, 0, " bp")}` : "—",
      subMetricId: `MOVE ${fmtNum(moveIdx.latest, 0)} · VIX/3M ${fmtNum(vixRatio, 2)}`, subMetricEn: `MOVE ${fmtNum(moveIdx.latest, 0)} · VIX/3M ${fmtNum(vixRatio, 2)}`,
      polarity: polarityFromDelta(hyOas.delta20d, 0.08, true), sparkline20d: hyOas.sparkline20d,
      gfevdTo: gCredit.to, gfevdFrom: gCredit.from, gfevdNet: gCredit.net, gfevdRole: gCredit.role, avgShapleySharePct: avgPipeShare("l2_credit"), jumpPageId: "risk_credit",
      inspector: makeInspector("l2_credit", "pipe", "L2 · Pipa Spread Kredit & Volatilitas", "L2 · Credit Spreads & Volatility Pipe", "Melebarnya HY OAS, EBP, MOVE, dan VIX/VIX3M memperbesar guncangan lintas aset secara non-linier.", "Widening HY OAS, EBP, MOVE, and VIX/VIX3M inversion amplify cross-asset drawdowns non-linearly.", [pm("HY OAS", "HY OAS", hyOas.latest !== null ? `${Math.round(hyOas.latest * 100)} bp` : "—"), pm("EBP", "EBP", fmtSigned(ebpVal, 2, "pp")), pm("MOVE", "MOVE", fmtNum(moveIdx.latest, 1)), pm("VIX/3M", "VIX/3M", fmtNum(vixRatio, 2)), pm("GFEVD Net", "GFEVD Net", gCredit.net !== null ? `${gCredit.role} ${fmtSigned(gCredit.net, 1, "%")}` : "—")], "risk_credit", null, "FRED:BAMLH0A0HYM2")
    },
    {
      id: "l2_fx", layer: 2, labelId: "Broad USD & Carry", labelEn: "Broad USD & Carry", shortLabel: "BROAD USD",
      seriesId: "FRED:DTWEXBGS", primaryValue: broadUsd.latest, primaryFormatted: fmtNum(broadUsd.latest, 2),
      delta20d: broadUsd.delta20d, deltaFormatted: broadUsd.delta20d !== null ? `20D ${fmtSigned(broadUsd.delta20d, 2)}` : "—",
      subMetricId: `Smile ${fmtSigned(smileVal, 2)}${g8Diff !== null ? ` · G8 ${fmtSigned(g8Diff, 0, "%")}` : ""}`, subMetricEn: `Smile ${fmtSigned(smileVal, 2)}${g8Diff !== null ? ` · G8 ${fmtSigned(g8Diff, 0, "%")}` : ""}`,
      polarity: polarityFromDelta(broadUsd.delta20d, 0.2, true), sparkline20d: broadUsd.sparkline20d,
      gfevdTo: gFx.to, gfevdFrom: gFx.from, gfevdNet: gFx.net, gfevdRole: gFx.role, avgShapleySharePct: avgPipeShare("l2_fx"), jumpPageId: "desk_global_fx",
      inspector: makeInspector("l2_fx", "pipe", "L2 · Pipa Broad USD (DTWEXBGS) & G8 Carry", "L2 · Broad USD (DTWEXBGS) & G8 Carry Pipe", "Penguatan indeks Broad USD (FRED:DTWEXBGS) memperketat likuiditas global dan menekan komoditas serta G8 FX.", "A firmer Trade-Weighted Broad USD (FRED:DTWEXBGS) tightens global liquidity across commodities and G8 FX.", [pm("DTWEXBGS", "DTWEXBGS", fmtNum(broadUsd.latest, 2)), pm("Dollar Smile", "Dollar Smile", fmtSigned(smileVal, 2)), pm("G8 Diff", "G8 Diff", fmtSigned(g8Diff, 0, "%")), pm("GFEVD Net", "GFEVD Net", gFx.net !== null ? `${gFx.role} ${fmtSigned(gFx.net, 1, "%")}` : "—"), pm("Avg Shapley", "Avg Shapley", fmtNum(avgPipeShare("l2_fx"), 1, "%"))], "desk_global_fx", null, "FRED:DTWEXBGS")
    }
  ]

  const gates: TransmissionGateNode[] = [
    {
      id: "r1_stock_bond", layer: 3, labelId: "Stock–Bond Flip", labelEn: "Stock–Bond Flip", shortLabel: "R1 · S–B FLIP",
      status: sbStatus, isActive: stockBondBreak, isAmplifier: false, metricFormatted: sbBeta60 !== null ? `β60 ${fmtSigned(sbBeta60, 2)}` : "—",
      summaryId: stockBondBreak ? "Korelasi positif (rezim inflasi)" : "Obligasi berfungsi sebagai hedge", summaryEn: stockBondBreak ? "Positive co-movement (inflation regime)" : "Bonds functioning as equity hedge",
      jumpPageId: "quant_matrix",
      inspector: makeInspector("r1_stock_bond", "gate", "L3 · Saklar R1: Stock–Bond Flip", "L3 · Gate R1: Stock–Bond Flip", stockBondBreak ? "Obligasi dan saham jatuh bersamaan (β > 0); durasi kehilangan fungsi lindung nilai." : "Obligasi bergerak berlawanan saham (β < 0), menjaga fungsi lindung nilai klasik.", stockBondBreak ? "Bonds and equities sell off together (β > 0); duration loses portfolio hedge value." : "Bonds move inversely to equities (β < 0), preserving classic duration hedging.", [pm("Beta 60H", "60D Beta", fmtSigned(sbBeta60, 2)), pm("Beta 252H", "252D Beta", fmtSigned(sbBeta252, 2)), pm("Rezim", "Regime", stockBondRegime)], "quant_matrix")
    },
    {
      id: "r2_gold_paradox", layer: 3, labelId: "Gold Paradox", labelEn: "Gold Paradox", shortLabel: "R2 · GOLD PARADOX",
      status: gpStatus, isActive: goldParadoxBreak, isAmplifier: false, metricFormatted: gpCorr60 !== null ? `ρ60 ${fmtSigned(gpCorr60, 2)}` : xauOverlay ? "OVERLAY" : "—",
      summaryId: goldParadoxBreak ? "Paradoks aktif: emas lepas dari rumus TIPS klasik" : "Hubungan klasik emas–TIPS normal", summaryEn: goldParadoxBreak ? "Paradox active: gold decoupled from classic TIPS drag" : "Classic gold–TIPS relationship intact",
      jumpPageId: "quant_matrix", jumpSymbol: "XAUUSD",
      inspector: makeInspector("r2_gold_paradox", "gate", "L3 · Saklar R2: Gold Paradox", "L3 · Gate R2: Gold Paradox", goldParadoxBreak ? "Emas reli searah ekuitas di tengah dominasi fiskal; kenaikan TIPS tidak otomatis menekan XAUUSD." : "Emas mempertahankan profil diversifikasi normal terhadap suku bunga riil dan saham AS.", goldParadoxBreak ? "Gold co-moves with equities under fiscal dominance; rising TIPS no longer mechanically caps XAUUSD." : "Gold maintains normal diversification dynamics versus real yields and US equities.", [pm("ρ60 XAU–ES1", "60D XAU–ES1", fmtSigned(gpCorr60, 2)), pm("Status", "Status", gpStat || "NORMAL"), pm("Metals Overlay", "Metals Overlay", xauOverlay ? "ACTIVE" : "OFF")], "quant_matrix", "XAUUSD")
    },
    {
      id: "r3_reserve_knee", layer: 3, labelId: "Reserve Knee", labelEn: "Reserve Knee", shortLabel: "R3 · RESERVE KNEE",
      status: reserveGateStatus, isActive: reserveBreak, isAmplifier: reserveBreak, metricFormatted: sofrIorbBp !== null ? `${fmtSigned(sofrIorbBp, 1)}bp` : reserveLabel,
      summaryId: reserveBreak ? "Kelangkaan cadangan / Cash-Drain aktif" : `Cadangan perbankan ${reserveLabel}`, summaryEn: reserveBreak ? "Reserve scarcity / Cash-Drain active" : `Bank reserves ${reserveLabel}`,
      jumpPageId: "liq_plumbing",
      inspector: makeInspector("r3_reserve_knee", "gate", "L3 · Saklar R3: Reserve Knee & Cash-Drain", "L3 · Gate R3: Reserve Knee & Cash-Drain", reserveBreak ? "Spread SOFR−IORB tinggi atau Cash-Drain aktif: cadangan bank menipis dan rawan guncangan repo." : "Cadangan kas sistem perbankan masih memadai tanpa tekanan akut di pasar repo SOFR.", reserveBreak ? "Elevated SOFR−IORB spread or Cash-Drain warns of scarce reserves and repo shock risk." : "System bank reserves remain ample with no acute SOFR repo plumbing squeeze.", [pm("SOFR−IORB", "SOFR−IORB", fmtSigned(sofrIorbBp, 1, " bp")), pm("Cash-Drain", "Cash-Drain", cashDrainFlag ? "ACTIVE" : "CLEAR"), pm("Status", "Status", reserveLabel)], "liq_plumbing")
    },
    {
      id: "r4_gex_cta", layer: 3, labelId: "GEX / Systemic", labelEn: "GEX / Systemic", shortLabel: "R4 · GEX / TURB",
      status: gexGateStatus, isActive: gexAmplifier, isAmplifier: gexAmplifier, metricFormatted: gex.es1Regime ? gex.es1Regime.replace("_", " ") : turbPct !== null ? `Turb P${Math.round(turbPct)}` : "—",
      summaryId: gexAmplifier ? "Amplifier aktif: Short-GEX / Turbulensi tinggi" : "Gamma dealer & korelasi sistemik terkendali", summaryEn: gexAmplifier ? "Amplifier active: Short-GEX / high systemic turbulence" : "Dealer gamma & systemic correlation contained",
      jumpPageId: "flow_cme",
      inspector: makeInspector("r4_gex_cta", "gate", "L3 · Amplifier R4: Dealer GEX & Turbulensi", "L3 · Amplifier R4: Dealer GEX & Turbulence", gexAmplifier ? "Dealer di zona Negative Gamma atau turbulensi ekstrem: guncangan makro diperbesar secara mekanis." : "Gamma dealer meredam volatilitas intraday dan turbulensi sistemik terkendali.", gexAmplifier ? "Dealers in Negative Gamma or extreme turbulence mechanically amplify macro shocks." : "Dealer gamma dampens intraday volatility while systemic turbulence stays contained.", [pm("ES1 GEX", "ES1 GEX", gex.es1Regime ?? "—"), pm("Neg-GEX", "Neg-GEX", `${gex.negGammaCount}/${gex.totalActive}`), pm("Turbulence", "Turbulence", turbPct !== null ? `P${Math.round(turbPct)}` : "—"), pm("ΔAR Z", "ΔAR Z", fmtSigned(asNum(arRec?.deltaArZ), 2))], "flow_cme")
    }
  ]

  const pickLead = (cands: readonly string[], fb: string) =>
    cands.reduce((best, s) => {
      const sc = coreBySym.get(s)?.score ?? asNum(assetsBySymbol.get(s)?.score)
      const bsc = coreBySym.get(best)?.score ?? asNum(assetsBySymbol.get(best)?.score)
      return sc !== null && (bsc === null || Math.abs(sc) > Math.abs(bsc)) ? s : best
    }, fb)
  const g8Lead = pickLead(["EURUSD", "USDJPY", "GBPUSD", "AUDUSD"], "EURUSD"), commLead = pickLead(["CL1", "HG1"], "CL1")

  const clusterDefs: readonly (readonly [TransmissionCompactAssetId, string, string, string, string, readonly string[]])[] = [
    ["l4_xau", "XAUUSD", "XAUUSD · Emas", "XAUUSD · Gold", "XAGUSD", ["XAUUSD", "XAGUSD"]],
    ["l4_eq", "ES1", "ES1 · Saham AS", "ES1 · US Equities", "NQ1", ["ES1", "NQ1", "YM1"]],
    ["l4_btc", "BTCUSD", "BTCUSD · Kripto", "BTCUSD · Crypto", "ETHUSD", ["BTCUSD", "ETHUSD"]],
    ["l4_g8fx", g8Lead, `G8 FX · ${g8Lead}`, `G8 FX · ${g8Lead}`, g8Lead === "EURUSD" ? "USDJPY" : "EURUSD", ["EURUSD", "USDJPY", "GBPUSD", "AUDUSD"]],
    ["l4_comm", commLead, "CL1 / HG1 · Komoditas", "CL1 / HG1 · Commodities", commLead === "CL1" ? "HG1" : "CL1", ["CL1", "HG1", "BZ1"]]
  ]

  const compactAssets: TransmissionCompactAssetNode[] = clusterDefs.map(([id, lead, labelId, labelEn, subTag, members]) => {
    const row = coreBySym.get(lead), topPipeId = row?.topPipeId ?? null
    const topShare = topPipeId && row && row.pipeShares[topPipeId] > 0 ? row.pipeShares[topPipeId] : null
    return {
      id, layer: 4, leadSymbol: lead, labelId, labelEn, subTag, members, score: row?.score ?? null, verdict: row?.verdict ?? "UNKNOWN",
      actionBucket: row?.actionBucket ?? null, macroR2Pct: row?.macroR2Pct ?? null, topPipeId, topPipeSharePct: topShare,
      pipeShares: row?.pipeShares ?? { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }, chg20dPct: row?.chg20dPct ?? null,
      vetoActive: row?.vetoActive ?? false, sparkline30d: row?.sparkline30d ?? [], jumpSymbol: lead,
      inspector: makeInspector(id, "asset", `L4 · Target ${labelId}`, `L4 · Target ${labelEn}`, `Skor makro ${lead} berada di ${row?.verdict ?? "UNKNOWN"} (${fmtSigned(row?.score ?? null, 0)}) dipimpin pipa ${topPipeId ?? "makro"}.`, `${lead} macro regime reads ${row?.verdict ?? "UNKNOWN"} (${fmtSigned(row?.score ?? null, 0)}), led by ${topPipeId ?? "macro"}.`, [pm("Skor 20H", "20D Score", fmtSigned(row?.score ?? null, 0)), pm("Macro R²", "Macro R²", fmtNum(row?.macroR2Pct ?? null, 1, "%")), pm("Bucket", "Bucket", row?.actionBucket ?? "—"), pm("Risk Scalar", "Risk Scalar", row?.maxRiskScalar !== null && row?.maxRiskScalar !== undefined ? `${row.maxRiskScalar.toFixed(2)}×` : "—")], "asset_deepdive", lead)
    }
  })

  const edges: TransmissionEdge[] = [], pipeById = new Map(pipes.map((p) => [p.id, p])), impById = new Map(impulses.map((n) => [n.id, n]))
  const l1Links: readonly (readonly [TransmissionImpulseId, TransmissionPipeId, boolean, string, string, string, string])[] = [
    ["l1_growth", "l2_rates", true, "Pertumbuhan → Suku Bunga", "Growth → Rates", "Pertumbuhan kuat mengangkat real yield lewat permintaan modal.", "Strong real growth lifts real yields via higher capital demand."],
    ["l1_growth", "l2_credit", false, "Pertumbuhan → Kredit", "Growth → Credit", "Pertumbuhan sehat menahan gagal bayar dan mempersempit HY OAS.", "Healthy growth keeps default risk contained and tightens HY OAS."],
    ["l1_inflation", "l2_rates", false, "Inflasi → Suku Bunga", "Inflation → Rates", "Breakeven inflasi dan energi menekan naik yield obligasi.", "Rising inflation breakevens and crude push nominal and real yields up."],
    ["l1_policy", "l2_rates", false, "Kebijakan CB → Suku Bunga", "CB Policy → Rates", isGrowthShock ? "Yield 2Y naik bersama saham (Growth Shock JK), bukan hawkish murni." : "Jalur 2Y mengalir langsung ke 10Y TIPS dan memperketat kondisi finansial.", isGrowthShock ? "2Y yields rise with equities (JK Growth Shock), not pure hawkish tightening." : "2Y policy repricing flows directly into 10Y TIPS real yields."],
    ["l1_policy", "l2_liquidity", false, "Kebijakan CB → Likuiditas", "CB Policy → Liquidity", "QT/QE neraca dan fasilitas repo menentukan cadangan perbankan.", "Central bank balance-sheet QT/QE and repo tools govern system reserves."],
    ["l1_fiscal", "l2_rates", false, "Fiskal → Term Premium", "Fiscal → Term Premium", "Defisit lebar dan suplai Treasury mendorong naik ACM Term Premium.", "Wide deficits and heavy Treasury issuance push ACM Term Premium higher."],
    ["l1_fiscal", "l2_liquidity", false, "Fiskal → Likuiditas (TGA)", "Fiscal → Liquidity (TGA)", "Lelang obligasi dan kenaikan kas TGA menyedot likuiditas cadangan.", "Treasury settlements and TGA cash rebuilds drain reserve liquidity."]
  ]
  for (const [source, target, invert, titleId, titleEn, explainId, explainEn] of l1Links) {
    const src = impById.get(source)!
    const w = src.pillarZ !== null ? roundTo(clamp(Math.abs(src.pillarZ) * 40, 10, 100), 1) : src.delta20d !== null ? roundTo(clamp(Math.abs(src.delta20d) * 120, 10, 100), 1) : null
    let pol: TransmissionPolarity = src.polarity
    if (invert && pol === "easing") pol = "tightening"; else if (invert && pol === "tightening") pol = "easing"
    const isDom = (w !== null && w >= 30) || pol !== "neutral", id = `${source}__${target}`
    edges.push({
      id, source, target, stage: "L1_L2", channel: TRANSMISSION_PIPE_CHANNELS[target], weightScore: w, shapleySharePct: null, beta: null,
      weightSource: src.pillarZ !== null ? "pillar_z" : "none", polarity: pol, isRegimeBreak: false, isAmplified: false, isDominant: isDom,
      strokeWidth: computeStrokeWidth(w, isDom), gateIds: [],
      inspector: makeInspector(id, "edge", titleId, titleEn, explainId, explainEn, [pm("Kekuatan", "Strength", fmtNum(w, 0, "%")), pm("Polaritas", "Polarity", pol.toUpperCase())], src.jumpPageId)
    })
  }
  for (const [source, titleId, titleEn, explainId, explainEn] of [
    ["l2_rates", "Real Yield (TIPS) → Broad USD (DTWEXBGS)", "Real Yield (TIPS) → Broad USD (DTWEXBGS)", "Real yield AS tinggi menarik modal global masuk ke Broad USD (FRED:DTWEXBGS).", "Higher US real yield differentials attract capital into Broad USD (FRED:DTWEXBGS)."],
    ["l2_liquidity", "Likuiditas → Broad USD", "Liquidity → Broad USD", "Kelangkaan dolar offshore dan tekanan repo mendorong lonjakan Broad USD.", "Offshore USD scarcity and repo stress drive sharp Broad USD squeezes."]
  ] as const) {
    const src = pipeById.get(source)!, w = src.gfevdNet !== null ? roundTo(clamp(Math.abs(src.gfevdNet) * 3.5, 15, 100), 1) : src.avgShapleySharePct
    const isBrk = source === "l2_liquidity" && reserveBreak, id = `${source}__l2_fx`
    edges.push({
      id, source, target: "l2_fx", stage: "L2_L2", channel: "fx", weightScore: w, shapleySharePct: null, beta: null,
      weightSource: src.gfevdNet !== null ? "gfevd" : "none", polarity: isBrk ? "regime_break" : src.polarity,
      isRegimeBreak: isBrk, isAmplified: isBrk, isDominant: true, strokeWidth: computeStrokeWidth(w, true), gateIds: isBrk ? ["r3_reserve_knee"] : [],
      inspector: makeInspector(id, "edge", titleId, titleEn, explainId, explainEn, [pm("GFEVD Net", "GFEVD Net", fmtSigned(src.gfevdNet, 1, "%")), pm("Polaritas", "Polarity", (isBrk ? "regime_break" : src.polarity).toUpperCase())], "desk_global_fx")
    })
  }

  for (const assetNode of compactAssets) {
    const leadRow = coreBySym.get(assetNode.leadSymbol)
    const top2 = new Set<TransmissionPipeId>(TRANSMISSION_PIPE_IDS.map((pid) => [pid, assetNode.pipeShares[pid]] as const).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]))
    for (const pipeId of TRANSMISSION_PIPE_IDS) {
      const pipe = pipeById.get(pipeId)!, rawShare = assetNode.pipeShares[pipeId]
      const shapleySharePct = rawShare > 0 ? roundTo(rawShare, 1) : null, beta = leadRow?.pipeBetas[pipeId] ?? null
      const gateIds: TransmissionGateId[] = []
      let isRegimeBreak = false, isAmplified = false
      if (pipeId === "l2_rates" && assetNode.id === "l4_xau" && goldParadoxBreak) { isRegimeBreak = true; gateIds.push("r2_gold_paradox") }
      if (pipeId === "l2_rates" && assetNode.id === "l4_eq" && stockBondBreak) { isRegimeBreak = true; gateIds.push("r1_stock_bond") }
      if (pipeId === "l2_liquidity" && (assetNode.id === "l4_btc" || assetNode.id === "l4_eq") && reserveBreak) { isRegimeBreak = true; gateIds.push("r3_reserve_knee") }
      if (gexAmplifier && ((assetNode.id === "l4_eq" && (pipeId === "l2_rates" || pipeId === "l2_credit")) || (assetNode.id === "l4_btc" && pipeId === "l2_credit"))) { isAmplified = true; gateIds.push("r4_gex_cta") }
      const pSign = pipe.delta20d !== null && Math.abs(pipe.delta20d) > 1e-6 ? Math.sign(pipe.delta20d) : 0
      const polarity: TransmissionPolarity = isRegimeBreak ? "regime_break"
        : pSign !== 0 && beta !== null && Math.abs(beta) >= 0.02 ? (pSign * Math.sign(beta) > 0 ? "easing" : "tightening")
          : assetNode.verdict === "TAILWIND" ? "easing" : assetNode.verdict === "HEADWIND" ? "tightening" : "neutral"
      const isDominant = (shapleySharePct !== null && shapleySharePct >= 15) || (top2.has(pipeId) && shapleySharePct !== null) || isRegimeBreak
      const weightSource: TransmissionWeightSource = shapleySharePct !== null
        ? (assetsBySymbol.get(assetNode.leadSymbol)?.active_drivers_now?.factors?.length || input.workbench?.rollingShapley?.assets?.[assetNode.leadSymbol]?.latest ? "shapley_r2" : "ridge_ols")
        : "none"
      const id = `${pipeId}__${assetNode.id}`
      edges.push({
        id, source: pipeId, target: assetNode.id, stage: "L2_L4", channel: TRANSMISSION_PIPE_CHANNELS[pipeId],
        weightScore: shapleySharePct, shapleySharePct, beta, weightSource, polarity, isRegimeBreak, isAmplified, isDominant,
        strokeWidth: computeStrokeWidth(shapleySharePct, isDominant), gateIds,
        inspector: makeInspector(id, "edge", `${pipe.labelId} → ${assetNode.leadSymbol}`, `${pipe.labelEn} → ${assetNode.leadSymbol}`, isRegimeBreak ? `Regime Break aktif pada jalur ${pipe.labelId} ke ${assetNode.leadSymbol}.` : `Pipa ${pipe.labelId} menyumbang ${fmtNum(shapleySharePct, 1, "%")} bobot Shapley ${assetNode.leadSymbol}.`, isRegimeBreak ? `Regime Break active on ${pipe.labelEn} into ${assetNode.leadSymbol}.` : `${pipe.labelEn} explains ${fmtNum(shapleySharePct, 1, "%")} Shapley share of ${assetNode.leadSymbol}.`, [pm("Shapley", "Shapley", fmtNum(shapleySharePct, 1, "%")), pm("Beta", "Beta", fmtSigned(beta, 2)), pm("Sumber", "Source", weightSource), pm("Gate", "Gates", gateIds.length > 0 ? gateIds.join(", ") : "—")], "asset_deepdive", assetNode.leadSymbol)
      })
    }
  }

  const domPipe = [...pipes].sort((a, b) => ((b.gfevdNet ?? -999) !== (a.gfevdNet ?? -999) ? (b.gfevdNet ?? -999) - (a.gfevdNet ?? -999) : (b.avgShapleySharePct ?? -1) - (a.avgShapleySharePct ?? -1)))[0]!
  const topShapDom = fullCoreAssets.reduce<number | null>((m, r) => (r.pipeShares[domPipe.id] > 0 && (m === null || r.pipeShares[domPipe.id] > m) ? r.pipeShares[domPipe.id] : m), null)
  const breakItems = gates.filter((g) => g.status !== "NORMAL").map((g) => ({ id: g.id, labelId: g.labelId, labelEn: g.labelEn, status: g.status as "BREAK" | "WATCH", detailId: g.summaryId, detailEn: g.summaryEn }))
  const activeCount = gates.filter((g) => g.status === "BREAK").length, watchCount = gates.filter((g) => g.status === "WATCH").length
  const r2Vals = fullCoreAssets.map((a) => a.macroR2Pct).filter((v): v is number => v !== null)
  const avgR2Pct = r2Vals.length > 0 ? roundTo(r2Vals.reduce((s, v) => s + v, 0) / r2Vals.length, 1) : null
  const sortedR2 = [...r2Vals].sort((a, b) => a - b), mid = Math.floor(sortedR2.length / 2)
  const medianR2Pct = sortedR2.length === 0 ? null : sortedR2.length % 2 === 1 ? roundTo(sortedR2[mid]!, 1) : roundTo((sortedR2[mid - 1]! + sortedR2[mid]!) / 2, 1)
  const r2Regime: TransmissionSynthesisHeaderModel["macroR2Confidence"]["regime"] = avgR2Pct === null ? "UNAVAILABLE" : avgR2Pct >= 45 ? "MACRO_DRIVEN" : avgR2Pct >= 25 ? "BALANCED" : "IDIOSYNCRATIC"

  const synthesis: TransmissionSynthesisHeaderModel = {
    dominantPipe: {
      pipeId: domPipe.id, labelId: domPipe.labelId, labelEn: domPipe.labelEn, gfevdNetTx: domPipe.gfevdNet, avgShapleySharePct: domPipe.avgShapleySharePct, topShapleySharePct: topShapDom, tci,
      summaryId: `${domPipe.labelId} (${domPipe.gfevdNet !== null ? `TX ${fmtSigned(domPipe.gfevdNet, 1, "%")}` : "Shapley"}) memimpin transmisi${tci !== null ? ` · TCI ${fmtNum(tci, 1)}%` : ""}.`,
      summaryEn: `${domPipe.labelEn} (${domPipe.gfevdNet !== null ? `TX ${fmtSigned(domPipe.gfevdNet, 1, "%")}` : "Shapley"}) leads transmission${tci !== null ? ` · TCI ${fmtNum(tci, 1)}%` : ""}.`
    },
    regimeLens: {
      dalioQuadrant, stockBondBeta60d: sbBeta60, stockBondRegime, reserveStatus: reserveLabel, sofrIorbBp,
      summaryId: `${dalioQuadrant} · S–B ${fmtSigned(sbBeta60, 2)} · Reserve ${reserveLabel}.`,
      summaryEn: `${dalioQuadrant} · S–B ${fmtSigned(sbBeta60, 2)} · Reserve ${reserveLabel}.`
    },
    regimeBreaks: {
      activeCount, watchCount, items: breakItems,
      summaryId: activeCount > 0 ? `${activeCount} Regime Break aktif (${breakItems.filter((i) => i.status === "BREAK").map((i) => i.labelId).join(", ")}).` : "Tidak ada Regime Break aktif; transmisi klasik berjalan normal.",
      summaryEn: activeCount > 0 ? `${activeCount} Regime Break active (${breakItems.filter((i) => i.status === "BREAK").map((i) => i.labelEn).join(", ")}).` : "No active Regime Breaks; classic macro transmission intact."
    },
    macroR2Confidence: {
      avgR2Pct, medianR2Pct, sampleCount: r2Vals.length, regime: r2Regime,
      summaryId: avgR2Pct !== null ? `Rata-rata Macro R² ${avgR2Pct}% (median ${medianR2Pct}%) · ${r2Regime === "MACRO_DRIVEN" ? "Pasar digerakkan makro" : r2Regime === "BALANCED" ? "Campuran makro & idiosinkratik" : "Dominan idiosinkratik"}.` : "Data Shapley Macro R² belum tersedia.",
      summaryEn: avgR2Pct !== null ? `Mean Macro R² ${avgR2Pct}% (median ${medianR2Pct}%) · ${r2Regime === "MACRO_DRIVEN" ? "Macro-driven tape" : r2Regime === "BALANCED" ? "Balanced macro/idiosyncratic" : "Idiosyncratic regime"}.` : "Live Shapley Macro R² unavailable."
    }
  }

  const inspectorById: Record<string, TransmissionInspectorCopy> = {}
  for (const n of [...impulses, ...pipes, ...gates, ...compactAssets]) inspectorById[n.id] = n.inspector
  for (const e of edges) inspectorById[e.id] = e.inspector
  return { asOfUtc: macro?.asOfUtc ?? asStr(correlations?.computedAtUtc) ?? null, synthesis, impulses, pipes, gates, compactAssets, fullCoreAssets, edges, inspectorById }
}

export function computeVisibleGraphState(dag: TransmissionDagModel, filter: TransmissionChannelFilter, focusedNodeId: string | null): VisibleGraphState {
  const allNodes = [...dag.impulses.map((n) => n.id), ...dag.pipes.map((n) => n.id), ...dag.gates.map((n) => n.id), ...dag.compactAssets.map((n) => n.id)]
  const nodeOpacity: Record<string, number> = {}, edgeOpacity: Record<string, number> = {}
  const hiNodes = new Set<string>(), hiEdges = new Set<string>()

  if (focusedNodeId) {
    if (dag.gates.some((g) => g.id === focusedNodeId)) {
      hiNodes.add(focusedNodeId)
      for (const e of dag.edges) if (e.gateIds.includes(focusedNodeId as TransmissionGateId)) { hiEdges.add(e.id); hiNodes.add(e.source); hiNodes.add(e.target) }
    } else {
      hiNodes.add(focusedNodeId)
      const isAssetFocus = dag.compactAssets.some((a) => a.id === focusedNodeId)
      const hasDomL2L4 = dag.edges.some((e) => e.stage === "L2_L4" && (e.isDominant || e.isRegimeBreak) && (!isAssetFocus || e.target === focusedNodeId))
      const travEdges = dag.edges.filter((e) => {
        if (isAssetFocus && e.stage === "L2_L2") return false
        return e.stage !== "L2_L4" || !hasDomL2L4 || e.isDominant || e.isRegimeBreak
      })
      const fwd = new Set([focusedNodeId]), bwd = new Set([focusedNodeId])
      let changed = true
      while (changed) {
        changed = false
        for (const e of travEdges) {
          if (fwd.has(e.source) && !fwd.has(e.target)) { fwd.add(e.target); changed = true }
          if (bwd.has(e.target) && !bwd.has(e.source)) { bwd.add(e.source); changed = true }
        }
      }
      for (const e of travEdges) {
        if ((fwd.has(e.source) && fwd.has(e.target)) || (bwd.has(e.source) && bwd.has(e.target))) {
          hiEdges.add(e.id); hiNodes.add(e.source); hiNodes.add(e.target)
          for (const g of e.gateIds) hiNodes.add(g)
        }
      }
    }
    for (const nid of allNodes) nodeOpacity[nid] = hiNodes.has(nid) ? 1 : 0.12
    for (const e of dag.edges) edgeOpacity[e.id] = hiEdges.has(e.id) ? 1 : 0.12
    return { filter, focusedNodeId, nodeOpacity, edgeOpacity, highlightedNodeIds: Array.from(hiNodes), highlightedEdgeIds: Array.from(hiEdges) }
  }

  if (filter === "all_active") {
    for (const nid of allNodes) { nodeOpacity[nid] = 1; hiNodes.add(nid) }
    for (const e of dag.edges) { edgeOpacity[e.id] = e.isDominant ? 1 : 0.1; if (e.isDominant) hiEdges.add(e.id) }
  } else if (filter === "regime_breaks") {
    for (const g of dag.gates) if (g.status !== "NORMAL") hiNodes.add(g.id)
    for (const e of dag.edges) {
      if (e.isRegimeBreak || e.isAmplified) { hiEdges.add(e.id); hiNodes.add(e.source); hiNodes.add(e.target); for (const g of e.gateIds) hiNodes.add(g) }
    }
    for (const nid of allNodes) nodeOpacity[nid] = hiNodes.has(nid) ? 1 : 0.12
    for (const e of dag.edges) edgeOpacity[e.id] = hiEdges.has(e.id) ? 1 : 0.12
  } else {
    const targetPipe = TRANSMISSION_FILTER_TO_PIPE[filter]
    if (targetPipe) hiNodes.add(targetPipe)
    for (const e of dag.edges) {
      if ((e.channel === filter || e.source === targetPipe || e.target === targetPipe) && (e.isDominant || e.stage !== "L2_L4")) {
        hiEdges.add(e.id); hiNodes.add(e.source); hiNodes.add(e.target); for (const g of e.gateIds) hiNodes.add(g)
      }
    }
    for (const nid of allNodes) nodeOpacity[nid] = hiNodes.has(nid) ? 1 : 0.12
    for (const e of dag.edges) edgeOpacity[e.id] = hiEdges.has(e.id) ? 1 : e.channel === filter ? 0.25 : 0.12
  }
  return { filter, focusedNodeId: null, nodeOpacity, edgeOpacity, highlightedNodeIds: Array.from(hiNodes), highlightedEdgeIds: Array.from(hiEdges) }
}
