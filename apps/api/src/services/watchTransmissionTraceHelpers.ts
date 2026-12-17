import type {
  TraceActionBucket,
  TraceCatalystItem,
  TraceDriverDomain,
  TraceDriverItem,
  TraceGateCheck,
  TraceGateStatus,
  TraceLineageGap,
  TracePillarId,
  TracePillarLineageItem,
  TracePillarPart,
  TracePipeId,
  TracePositioningSnapshot,
  TraceRawDomainRow,
  TraceRawSeriesObservation,
  TraceWaveCContext,
  WatchTransmissionTraceResponse
} from "@phark/shared"
import {
  asNum,
  asRec,
  asStr,
  collectTraceSeriesIds,
  CORE_SYMBOL_SET,
  mapDriverToPipeAndPillars,
  PILLAR_META,
  resolveRawDomainTargets,
  roundTo,
  summarizeDomainPayload,
  type RawDomainRowLike,
  type RawDomainTarget,
  type RawSeriesRowLike,
  type SeriesMetaLike
} from "./watchTransmissionTraceMappers"

export {
  asNum,
  asRec,
  asStr,
  collectTraceSeriesIds,
  mapDriverToPipeAndPillars,
  resolveRawDomainTargets,
  summarizeDomainPayload,
  type RawDomainRowLike,
  type RawDomainTarget,
  type RawSeriesRowLike,
  type SeriesMetaLike
}

export interface AssembleTraceArgs {
  readonly symbol: string
  readonly previewMode: boolean
  readonly asOfUtc: string | null
  readonly snapshots: Readonly<Record<string, unknown>>
  readonly seriesRows: readonly RawSeriesRowLike[]
  readonly seriesMeta: ReadonlyMap<string, SeriesMetaLike>
  readonly domainRows: readonly RawDomainRowLike[]
}

export function assembleTransmissionTrace(args: AssembleTraceArgs): WatchTransmissionTraceResponse {
  const sym = args.symbol.trim().toUpperCase()
  const impactRoot = asRec(args.snapshots["assets:impact"])
  const assetList = Array.isArray(impactRoot?.assets) ? impactRoot!.assets : []
  const assetRec = assetList.map(asRec).find((a) => asStr(a?.symbol)?.toUpperCase() === sym) ?? null
  const regimeRec = asRec(args.snapshots["regime"])
  const deepRec = asRec(args.snapshots["macro:deep_bundles"])
  const diagRec = asRec(args.snapshots["quant:diagnostics_2025"])
  const sheetRoot = asRec(args.snapshots["quant:daily_action_sheet"])
  const gexRoot = asRec(args.snapshots["quant:gex_cta_execution"])
  const waveCRoot = asRec(args.snapshots["quant:wave_c_intel"])
  const instDivRoot = asRec(args.snapshots["quant:inst_retail_divergence"])
  const catRoot = asRec(args.snapshots["quant:news_catalyst_impact"])

  const seriesGrouped = new Map<string, [string, number][]>()
  for (const row of args.seriesRows) {
    const list = seriesGrouped.get(row.series_id)
    const pt: [string, number] = [String(row.ts), Number(row.value)]
    if (list) list.push(pt)
    else seriesGrouped.set(row.series_id, [pt])
  }
  const getSeriesLatest = (sid: string) => {
    const pts = seriesGrouped.get(sid) ?? []
    if (pts.length === 0) return { latestTs: null as string | null, latestValue: null as number | null, delta20d: null as number | null, recent: [] as (readonly [string, number])[] }
    const last = pts[pts.length - 1]!
    const base = pts[Math.max(0, pts.length - 21)]!
    return {
      latestTs: last[0],
      latestValue: roundTo(last[1], 4),
      delta20d: pts.length >= 2 ? roundTo(last[1] - base[1], 4) : null,
      recent: pts.slice(-5)
    }
  }

  const rawDrivers = Array.isArray(assetRec?.drivers) ? assetRec!.drivers : []
  const driversByDomain: Record<TraceDriverDomain, TraceDriverItem[]> = { MACRO: [], FLOW: [], INTEL: [] }
  const seriesLinkedDrivers = new Map<string, string[]>()
  const primaryPillarSet = new Set<TracePillarId>()
  let macroContrib = 0
  let flowContrib = 0
  let intelContrib = 0
  let activeDriverCount = 0

  for (const d of rawDrivers) {
    const r = asRec(d)
    if (!r) continue
    const id = asStr(r.id) ?? "driver"
    const label = asStr(r.label) ?? id
    const domRaw = (asStr(r.domain) ?? "MACRO").toUpperCase()
    const domain: TraceDriverDomain = domRaw === "FLOW" || domRaw === "INTEL" ? domRaw : "MACRO"
    const impRaw = asNum(r.impact) ?? 0
    const impact: -1 | 0 | 1 = impRaw > 0 ? 1 : impRaw < 0 ? -1 : 0
    const weight = asNum(r.weight) ?? 0
    const signedContribution = roundTo(impact * weight, 1)
    if (impact !== 0 && weight > 0) activeDriverCount += 1
    if (domain === "MACRO") macroContrib += signedContribution
    else if (domain === "FLOW") flowContrib += signedContribution
    else intelContrib += signedContribution
    const linkSeries = asStr(r.link_series)
    const mapped = mapDriverToPipeAndPillars(id, label, domain, linkSeries)
    for (const p of mapped.pillarIds) primaryPillarSet.add(p)
    if (linkSeries) {
      const arr = seriesLinkedDrivers.get(linkSeries) ?? []
      arr.push(label)
      seriesLinkedDrivers.set(linkSeries, arr)
    }
    driversByDomain[domain].push({
      id,
      label,
      domain,
      impact,
      weight,
      signedContribution,
      reading: asStr(r.reading) ?? "—",
      reasonId: asStr(r.reason_id) ?? "",
      reasonEn: asStr(r.reason_en) ?? "",
      pipeId: mapped.pipeId,
      pillarIds: mapped.pillarIds,
      linkSeries,
      rawDomains: mapped.rawDomains,
      linkWorkspace: asStr(r.link_workspace) ?? domain
    })
  }
  for (const dom of ["MACRO", "FLOW", "INTEL"] as const) {
    driversByDomain[dom].sort((a, b) => Math.abs(b.signedContribution) - Math.abs(a.signedContribution) || b.weight - a.weight)
  }

  const pipeShares: Record<TracePipeId, number> = { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }
  const pipeBetas: Record<TracePipeId, number | null> = { l2_rates: null, l2_liquidity: null, l2_credit: null, l2_fx: null }
  const activeDriversNow = asRec(assetRec?.active_drivers_now)
  const shapFactors = Array.isArray(activeDriversNow?.factors) ? activeDriversNow!.factors : []
  for (const f of shapFactors) {
    const r = asRec(f)
    const fid = asStr(r?.id) ?? ""
    const mapped = mapDriverToPipeAndPillars(fid, fid, "MACRO", fid)
    const sh = asNum(r?.share_pct)
    const beta = asNum(r?.ewma_beta)
    if (mapped.pipeId && sh !== null) {
      pipeShares[mapped.pipeId] = roundTo(pipeShares[mapped.pipeId] + sh, 1)
      if (beta !== null && pipeBetas[mapped.pipeId] === null) pipeBetas[mapped.pipeId] = roundTo(beta, 2)
    }
  }
  if (Object.values(pipeShares).every((v) => v <= 0)) {
    const allDrv = [...driversByDomain.MACRO, ...driversByDomain.FLOW, ...driversByDomain.INTEL]
    let totalW = 0
    const rawW: Record<TracePipeId, number> = { l2_rates: 0, l2_liquidity: 0, l2_credit: 0, l2_fx: 0 }
    for (const d of allDrv) {
      if (d.pipeId && d.weight > 0) {
        rawW[d.pipeId] += d.weight
        totalW += d.weight
      }
    }
    if (totalW > 0) {
      for (const pid of ["l2_rates", "l2_liquidity", "l2_credit", "l2_fx"] as const) {
        pipeShares[pid] = roundTo((rawW[pid] / totalW) * 100, 1)
      }
    }
  }
  let topPipeId: TracePipeId | null = null
  let bestShare = 0
  for (const pid of ["l2_rates", "l2_liquidity", "l2_credit", "l2_fx"] as const) {
    if (pipeShares[pid] > bestShare) {
      bestShare = pipeShares[pid]
      topPipeId = pid
    }
  }

  const sheetItems = Array.isArray(sheetRoot?.items)
    ? sheetRoot!.items
    : Array.isArray(asRec(sheetRoot?.decisionSheet)?.items)
      ? (asRec(sheetRoot?.decisionSheet)!.items as unknown[])
      : []
  const sheetRow = sheetItems.map(asRec).find((r) => asStr(r?.symbol)?.toUpperCase() === sym) ?? null
  const rawBucket = (asStr(sheetRow?.bucket ?? sheetRow?.actionBucket ?? sheetRow?.action_bucket) ?? "").toUpperCase()
  const actionBucket: TraceActionBucket | null =
    rawBucket === "TOP_LONGS" || rawBucket === "TOP_SHORTS" || rawBucket === "WAIT_PULLBACK" || rawBucket === "FLAT_VETOED"
      ? rawBucket
      : null

  const vetoReasons: string[] = []
  const cryptoCtx = asRec(assetRec?.crypto_risk_context)
  const fxCtx = asRec(assetRec?.fx_risk_context)
  if (cryptoCtx?.veto_active === true && Array.isArray(cryptoCtx.veto_reasons)) {
    for (const vr of cryptoCtx.veto_reasons) {
      const s = asStr(vr)
      if (s) vetoReasons.push(s)
    }
  }
  if (fxCtx?.carry_veto_active === true) vetoReasons.push("FX_CARRY_VETO")
  const vetoActive = Boolean(sheetRow?.vetoActive ?? sheetRow?.veto_active ?? cryptoCtx?.veto_active ?? fxCtx?.carry_veto_active)

  const harAssets = Array.isArray(asRec(waveCRoot?.har_rsv_cjm)?.assets) ? (asRec(waveCRoot?.har_rsv_cjm)!.assets as unknown[]) : []
  const harRow = harAssets.map(asRec).find((r) => asStr(r?.symbol)?.toUpperCase() === sym) ?? null
  const straddles = Array.isArray(asRec(waveCRoot?.nowcast_residual_straddle)?.straddles)
    ? (asRec(waveCRoot?.nowcast_residual_straddle)!.straddles as unknown[])
    : []
  const straddleRow = straddles.map(asRec).find((r) => asStr(r?.symbol)?.toUpperCase() === sym) ?? null
  const oilRegime = asStr(asRec(waveCRoot?.oil_physical_balance)?.regime)
  const bojRisk = asStr(asRec(asRec(waveCRoot?.boj_boe_watch)?.boj)?.intervention_risk)
  const boeStance = asStr(asRec(asRec(waveCRoot?.boj_boe_watch)?.boe)?.mpc_stance)
  const charmSummary = asStr(asRec(waveCRoot?.charm_vanna_timeline)?.regime ?? asRec(waveCRoot?.charm_vanna_timeline)?.net_bias)

  const waveC: TraceWaveCContext = {
    harVol5dPct: asNum(harRow?.har_vol_5d_pct ?? harRow?.forecast_5d_pct),
    harVol20dPct: asNum(harRow?.har_vol_20d_pct ?? harRow?.forecast_20d_pct),
    cjmJumpProbPct: asNum(harRow?.cjm_jump_prob_pct ?? harRow?.jump_prob_pct),
    cjmRegime: asStr(harRow?.cjm_regime ?? harRow?.vol_regime),
    straddleImpliedMovePct: asNum(straddleRow?.implied_move_pct),
    straddleRvRatio: asNum(straddleRow?.iv_rv_ratio),
    straddleEventName: asStr(straddleRow?.event_name ?? straddleRow?.event),
    charmVannaRegime: charmSummary,
    oilPhysicalRegime: sym === "CL1" || sym === "BZ1" ? oilRegime : null,
    bojRisk: sym.includes("JPY") ? bojRisk : null,
    boeStance: sym.includes("GBP") ? boeStance : null
  }

  const instAssets = asRec(instDivRoot?.assets)
  const instRow = asRec(instAssets?.[sym])
  const smartComp = asRec(asRec(asRec(instRow?.components)?.institutional)?.cotSmartMoney)
  const retailComp = asRec(asRec(asRec(instRow?.components)?.retail)?.cotRetailCrowding)
  const instScore = asNum(instRow?.instScore)
  const retailScore = asNum(instRow?.retailScore)
  const positioning: TracePositioningSnapshot = {
    available: instRow !== null,
    asOf: asStr(instRow?.asOf),
    instScore,
    retailScore,
    divergenceGap: instScore !== null && retailScore !== null ? roundTo(instScore - retailScore, 1) : null,
    summaryId: asStr(instRow?.summaryId),
    summaryEn: asStr(instRow?.summaryEn),
    smartMoneyNet: asNum(smartComp?.net),
    smartMoneyZ52w: asNum(smartComp?.z52w),
    retailNet: asNum(retailComp?.net),
    retailZ52w: asNum(retailComp?.z52w),
    retailSource: asStr(instRow?.retailSource)
  }

  const sbRec = asRec(diagRec?.stockBondBeta)
  const sbBeta60 = asNum(sbRec?.beta60d)
  const sbStatus: TraceGateStatus = (asStr(sbRec?.regime) ?? "").toUpperCase().includes("INFLATION") || (sbBeta60 !== null && sbBeta60 > 0.05) ? "BREAK" : "NORMAL"
  const gpRec = asRec(diagRec?.goldSafeHavenParadox)
  const gpCorr60 = asNum(gpRec?.corrXauEs1_60d)
  const gpStatus: TraceGateStatus = gpRec?.paradoxActive === true || (asStr(gpRec?.status) ?? "").toUpperCase() === "EXPLOSIVE_PARADOX" ? "BREAK" : "NORMAL"
  const liqPulse = asRec(deepRec?.daily_liquidity_pulse)
  const sofrBp = asNum(asRec(liqPulse?.thermometer)?.sofr_iorb_bp)
  const liqStat = (asStr(liqPulse?.status) ?? "").toUpperCase()
  const r3Status: TraceGateStatus = asRec(liqPulse?.cash_drain)?.flag === true || liqStat === "ACUTE_SCARCITY" || (sofrBp !== null && sofrBp >= 10) ? "BREAK" : liqStat === "WATCH" || liqStat === "TIGHTENING" || (sofrBp !== null && sofrBp >= 5) ? "WATCH" : "NORMAL"
  const gexProds = asRec(asRec(gexRoot?.gex)?.products)
  const es1Gex = asRec(gexProds?.ES1)
  const es1Regime = (asStr(es1Gex?.regime) ?? "POS_GAMMA").toUpperCase()
  const r4Status: TraceGateStatus = es1Regime.includes("NEG") || (waveC.cjmJumpProbPct !== null && waveC.cjmJumpProbPct >= 35) ? "BREAK" : waveC.cjmJumpProbPct !== null && waveC.cjmJumpProbPct >= 20 ? "WATCH" : "NORMAL"
  const absGap = positioning.divergenceGap !== null ? Math.abs(positioning.divergenceGap) : 0
  const r5Status: TraceGateStatus = absGap >= 45 || (positioning.smartMoneyZ52w !== null && Math.abs(positioning.smartMoneyZ52w) >= 2.0) ? "BREAK" : absGap >= 25 ? "WATCH" : "NORMAL"

  const group = asStr(assetRec?.group) ?? "UNKNOWN"
  const gates: TraceGateCheck[] = [
    {
      id: "r1_stock_bond",
      shortLabel: "R1 · S-B FLIP",
      labelId: "Korelasi Saham–Obligasi",
      labelEn: "Stock–Bond Beta Flip",
      status: sbStatus,
      appliesToAsset: group === "INDICES" || sym === "XAUUSD" || sym === "DXY",
      metric: sbBeta60 !== null ? `β60 ${sbBeta60 > 0 ? "+" : ""}${sbBeta60.toFixed(2)}` : "—",
      effectId: sbStatus === "BREAK" ? "Obligasi gagal jadi lindung nilai saham; kenaikan yield menekan valuasi." : "Korelasi saham-obligasi dalam koridor normal.",
      effectEn: sbStatus === "BREAK" ? "Bonds fail to hedge equities; rising yields compress valuations." : "Stock-bond correlation remains in normal corridor.",
      jumpPageId: "quant_matrix"
    },
    {
      id: "r2_gold_paradox",
      shortLabel: "R2 · GOLD PARADOX",
      labelId: "Paradoks Emas–Ekuitas",
      labelEn: "Gold Safe-Haven Paradox",
      status: gpStatus,
      appliesToAsset: sym === "XAUUSD" || sym === "XAGUSD" || group === "INDICES",
      metric: gpCorr60 !== null ? `ρ60 ${gpCorr60 > 0 ? "+" : ""}${gpCorr60.toFixed(2)}` : "—",
      effectId: gpStatus === "BREAK" ? "Emas bergerak searah ekuitas (rezim debasement/likuiditas)." : "Korelasi emas terhadap ekuitas dalam rentang wajar.",
      effectEn: gpStatus === "BREAK" ? "Gold co-moves with equities (debasement/liquidity regime)." : "Gold-equity correlation within normal range.",
      jumpPageId: "quant_matrix"
    },
    {
      id: "r3_reserve_knee",
      shortLabel: "R3 · RESERVE KNEE",
      labelId: "Likuiditas Cadangan & Repo",
      labelEn: "Reserve Knee & Repo",
      status: r3Status,
      appliesToAsset: group === "CRYPTO" || group === "INDICES" || group === "FX",
      metric: sofrBp !== null ? `SOFR-IORB ${sofrBp > 0 ? "+" : ""}${sofrBp.toFixed(1)} bp` : liqStat || "—",
      effectId: r3Status === "NORMAL" ? "Cadangan perbankan memadai tanpa tekanan repo." : "Spread repo SOFR-IORB memperingatkan penyempitan likuiditas.",
      effectEn: r3Status === "NORMAL" ? "Banking reserves ample with calm repo plumbing." : "Elevated SOFR-IORB flags tightening reserve plumbing.",
      jumpPageId: "liq_plumbing"
    },
    {
      id: "r4_gex_cta",
      shortLabel: "R4 · GEX & CJM",
      labelId: "Gamma Dealer & Jump Risk",
      labelEn: "Dealer GEX & Jump Risk",
      status: r4Status,
      appliesToAsset: true,
      metric: waveC.cjmJumpProbPct !== null ? `${es1Regime} · Jump ${waveC.cjmJumpProbPct.toFixed(0)}%` : es1Regime,
      effectId: r4Status === "BREAK" ? "Amplifier volatilitas aktif: pergerakan intraday rawan overshoot." : "Dealer gamma menahan volatilitas intraday tetap terukur.",
      effectEn: r4Status === "BREAK" ? "Volatility amplifier active: intraday moves prone to overshoot." : "Dealer gamma dampens intraday realized swings.",
      jumpPageId: "quant_matrix"
    },
    {
      id: "r5_flow_crowding",
      shortLabel: "R5 · FLOW & COT",
      labelId: "Arus Institusi vs Ritel",
      labelEn: "Institutional vs Retail Flow",
      status: r5Status,
      appliesToAsset: positioning.available || driversByDomain.FLOW.length > 0,
      metric: positioning.available && instScore !== null && retailScore !== null
        ? `Inst ${instScore > 0 ? "+" : ""}${instScore.toFixed(0)} vs Ret ${retailScore > 0 ? "+" : ""}${retailScore.toFixed(0)}`
        : `${driversByDomain.FLOW.length} flow drivers`,
      effectId: positioning.summaryId ?? "Konfirmasi arus COT, CME OI, dan ETF terhadap bias makro.",
      effectEn: positioning.summaryEn ?? "COT, CME OI, and ETF flow confirmation against macro bias.",
      jumpPageId: "flow_divergence"
    }
  ]

  const rawCats = Array.isArray(catRoot?.activeCatalysts) ? catRoot!.activeCatalysts : []
  const activeCatalysts: TraceCatalystItem[] = rawCats.slice(0, 6).map((c) => {
    const r = asRec(c)
    const arch = asStr(r?.archetype) ?? "CATALYST"
    const affected = asRec(r?.assetImpacts ?? r?.impacts)
    const symImp = asRec(affected?.[sym])
    const matchesAsset = Boolean(symImp) || (arch.includes("BOJ") && sym.includes("JPY")) || (arch.includes("BOE") && sym.includes("GBP")) || (arch.includes("OIL") && (sym === "CL1" || sym === "BZ1"))
    return {
      archetype: arch,
      label: asStr(r?.label) ?? arch,
      headline: asStr(r?.headline) ?? "",
      source: asStr(r?.source),
      severity: asStr(r?.severity),
      matchesAsset,
      empiricalD1Pct: asNum(symImp?.d1MedianPct ?? symImp?.d1_median_pct),
      empiricalD5Pct: asNum(symImp?.d5MedianPct ?? symImp?.d5_median_pct)
    }
  })

  const seriesLinkedPillars = new Map<string, TracePillarId[]>()
  const pillarsRoot = asRec(regimeRec?.pillars)
  const pillars: TracePillarLineageItem[] = (["A", "B", "C", "D", "E", "F"] as const).map((pid) => {
    const pRec = asRec(pillarsRoot?.[pid])
    const linRec = asRec(pRec?.lineage)
    const partsRaw = Array.isArray(linRec?.parts_detail) ? (linRec!.parts_detail as unknown[]) : []
    const parts: TracePillarPart[] = partsRaw.map((part) => {
      const pr = asRec(part)
      const sid = asStr(pr?.series_id) ?? ""
      if (sid) {
        const arr = seriesLinkedPillars.get(sid) ?? []
        if (!arr.includes(pid)) arr.push(pid)
        seriesLinkedPillars.set(sid, arr)
      }
      const stats = sid ? getSeriesLatest(sid) : { latestValue: null, delta20d: null }
      return {
        seriesId: sid,
        role: asStr(pr?.role) ?? "z",
        z: asNum(pr?.z),
        sign: asNum(pr?.sign),
        weight: asNum(pr?.weight),
        window: asNum(pr?.window),
        nObs: asNum(pr?.n_obs),
        ts: asStr(pr?.ts),
        contribution: asNum(pr?.contribution ?? pr?.weighted_z),
        latestValue: stats.latestValue,
        delta20d: stats.delta20d
      }
    })
    const snapLin = asRec(args.snapshots[`lineage:pillar:${pid}`])
    const gapsRaw = Array.isArray(snapLin?.gaps) ? (snapLin!.gaps as unknown[]) : []
    const gaps: TraceLineageGap[] = gapsRaw.slice(0, 8).map((g) => {
      const gr = asRec(g)
      return {
        code: asStr(gr?.code) ?? "info",
        level: asStr(gr?.level) ?? "L1",
        nodeId: asStr(gr?.node_id) ?? "",
        severity: asStr(gr?.severity) ?? "info",
        messageId: asStr(gr?.message_id) ?? asStr(gr?.message_en) ?? "",
        messageEn: asStr(gr?.message_en) ?? asStr(gr?.message_id) ?? ""
      }
    })
    return {
      pillarId: pid,
      labelId: PILLAR_META[pid].id,
      labelEn: PILLAR_META[pid].en,
      isPrimaryForAsset: primaryPillarSet.has(pid),
      value: asNum(pRec?.value ?? pRec?.z),
      weight: asNum(pRec?.weight),
      weightedZ: asNum(pRec?.weighted_z),
      state: asStr(pRec?.state) ?? "UNKNOWN",
      ts: asStr(pRec?.ts),
      zFormula: asStr(linRec?.z_formula),
      parts,
      gaps
    }
  })

  const seriesObservations: TraceRawSeriesObservation[] = Array.from(seriesGrouped.keys())
    .sort((a, b) => {
      const aLinked = (seriesLinkedDrivers.get(a)?.length ?? 0) > 0 ? 0 : 1
      const bLinked = (seriesLinkedDrivers.get(b)?.length ?? 0) > 0 ? 0 : 1
      return aLinked !== bLinked ? aLinked - bLinked : a.localeCompare(b)
    })
    .map((sid) => {
      const stats = getSeriesLatest(sid)
      const meta = args.seriesMeta.get(sid)
      return {
        seriesId: sid,
        label: meta?.label?.trim() || sid,
        source: meta?.source ?? null,
        unit: meta?.unit ?? null,
        frequency: meta?.frequency ?? null,
        latestTs: stats.latestTs,
        latestValue: stats.latestValue,
        delta20d: stats.delta20d,
        recentPoints: stats.recent,
        linkedDrivers: seriesLinkedDrivers.get(sid) ?? [],
        linkedPillars: seriesLinkedPillars.get(sid) ?? []
      }
    })

  const domainRawRows: TraceRawDomainRow[] = args.domainRows.slice(0, 18).map((row) => ({
    domain: String(row.domain),
    entityKey: String(row.entity_key),
    recordTs: String(row.record_ts),
    subKey: String(row.sub_key),
    source: String(row.source),
    summaryMetrics: summarizeDomainPayload(row.payload_json)
  }))

  const priceEod = asRec(assetRec?.price_eod)
  const spNet = asRec(asRec(diagRec?.spillover)?.net)
  const verdRaw = (asStr(assetRec?.verdict) ?? "UNKNOWN").toUpperCase()
  const verdict = verdRaw === "TAILWIND" || verdRaw === "MIXED" || verdRaw === "HEADWIND" ? verdRaw : "UNKNOWN"
  const calStat = (asStr(assetRec?.calibration_status) ?? "").toUpperCase()
  const isCore = CORE_SYMBOL_SET.has(sym)

  return {
    symbol: sym,
    name: asStr(assetRec?.name) ?? sym,
    group,
    isCore,
    isDisplayOnly: !isCore || group === "FX_CROSS" || calStat.includes("DISPLAY_ONLY"),
    asOfUtc: args.asOfUtc,
    previewMode: args.previewMode,
    stage5Outcome: {
      score: asNum(assetRec?.score),
      verdict,
      actionBucket,
      maxRiskScalar: asNum(sheetRow?.maxRiskScalar ?? sheetRow?.max_risk_scalar),
      vetoActive,
      vetoReasons,
      macroR2Pct: asNum(activeDriversNow?.total_r2_pct),
      chg1dPct: asNum(priceEod?.chg_1d_pct),
      chg5dPct: asNum(priceEod?.chg_5d_pct),
      chg20dPct: asNum(priceEod?.chg_20d_pct),
      closePrice: asNum(priceEod?.close),
      priceAsOf: asStr(priceEod?.as_of),
      scoreWaterfall: {
        macroContribution: roundTo(macroContrib, 1),
        flowContribution: roundTo(flowContrib, 1),
        intelContribution: roundTo(intelContrib, 1),
        activeDriverCount,
        totalDriverCount: rawDrivers.length
      },
      waveC
    },
    stage4GatesAndFlow: {
      gates,
      positioning,
      activeCatalysts
    },
    stage3DriversAndPipes: {
      topPipeId,
      pipeShares,
      pipeBetas,
      gfevdNet: asNum(spNet?.[sym]),
      driversByDomain
    },
    stage2PillarsAndFormulas: {
      dalioQuadrant: asStr(asRec(regimeRec?.quadrant)?.current) ?? "UNAVAILABLE",
      regimeScore: asNum(asRec(regimeRec?.regime)?.value),
      regimeState: asStr(asRec(regimeRec?.regime)?.state),
      pillars
    },
    stage1RawEvidence: {
      seriesCount: seriesObservations.length,
      domainRowCount: domainRawRows.length,
      seriesObservations,
      domainRawRows
    }
  }
}
