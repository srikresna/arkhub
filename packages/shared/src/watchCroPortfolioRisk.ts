import type { SeriesMap } from "./watchCalcEngine"
import { normalizeCrmSymbolWithSign } from "./watchCanonicalSizing"
import {
  applyLedoitWolfDiagonalShrinkage,
  buildLogReturnMap,
  computeMeucciCorrelationPca,
  computeSampleCovariance,
  type CroMeucciPcaResult
} from "./watchCroPcaMath"
import {
  computeCroHorizonVar,
  computeCroPortfolioEventVar,
  CRO_Z_95,
  extractUpcoming72hEvents,
  type CroHorizonVarMetrics,
  type CroPortfolioEventVar,
  type CroUpcomingEventInput
} from "./watchCroVarEvents"
import { meanOf, resolveSeries, roundTo } from "./watchQuantMatrix"

export {
  computeCroHorizonVar,
  computeCroPortfolioEventVar,
  extractUpcoming72hEvents,
  type CroEventShockItem,
  type CroHorizonVarMetrics,
  type CroPortfolioEventVar,
  type CroUpcomingEventInput
} from "./watchCroVarEvents"

export interface CroPositionInput {
  readonly tradeId?: string | null
  readonly symbol: string
  readonly direction: "LONG" | "SHORT" | "long" | "short"
  readonly notionalUsd: number
  readonly riskUsd?: number | null
  readonly riskPct?: number | null
}

export interface CroCandidateTradeInput {
  readonly symbol: string
  readonly direction: "LONG" | "SHORT" | "long" | "short"
  readonly notionalUsd?: number | null
  readonly riskUsd?: number | null
  readonly riskPct?: number | null
  readonly stopDistancePct?: number | null
}

export interface CroPositionRiskBreakdown {
  readonly symbol: string
  readonly direction: "LONG" | "SHORT" | "FLAT"
  readonly signedNotionalUsd: number
  readonly absNotionalUsd: number
  readonly equityWeight: number
  readonly riskUsd: number
  readonly riskPct: number
  readonly standaloneVolAnnPct: number
  readonly marginalVar95_5dPct: number
  readonly componentVar95_5dPct: number
  readonly componentVar95_5dUsd: number
  readonly componentVar95_20dPct: number
  readonly componentVar95_20dUsd: number
  readonly componentVarPct: number
  readonly tradeCount: number
}

export type CroPreTradeVerdict = "DIVERSIFYING" | "ADDITIVE" | "CONCENTRATING_WARNING"

export interface CroSnapshotCore {
  readonly accountEquityUsd: number
  readonly grossNotionalUsd: number
  readonly netNotionalUsd: number
  readonly grossLeverageRatio: number
  readonly netLeverageRatio: number
  readonly totalBookHeatUsd: number
  readonly totalBookHeatPct: number
  readonly positionCount: number
  readonly observationDays: number
  readonly positions: readonly CroPositionRiskBreakdown[]
  readonly pca: CroMeucciPcaResult
  readonly var5d: CroHorizonVarMetrics
  readonly var20d: CroHorizonVarMetrics
  readonly eventVar: CroPortfolioEventVar
}

export interface CroPreTradeMarginalResult {
  readonly candidate: {
    readonly rawSymbol: string
    readonly canonicalSymbol: string
    readonly effectiveDirection: "LONG" | "SHORT"
    readonly notionalUsd: number
    readonly equityWeight: number
    readonly riskUsd: number
    readonly riskPct: number
  }
  readonly before: {
    readonly var5dPct: number
    readonly var5dUsd: number
    readonly cvar20dPct: number
    readonly cvar20dUsd: number
    readonly bookHeatPct: number
    readonly nEffShannon: number
    readonly nEffHhi: number
    readonly pc1SharePct: number
  }
  readonly after: {
    readonly var5dPct: number
    readonly var5dUsd: number
    readonly cvar20dPct: number
    readonly cvar20dUsd: number
    readonly bookHeatPct: number
    readonly nEffShannon: number
    readonly nEffHhi: number
    readonly pc1SharePct: number
  }
  readonly deltaVar5dPct: number
  readonly deltaVar5dUsd: number
  readonly deltaCvar20dPct: number
  readonly deltaCvar20dUsd: number
  readonly deltaBookHeatPct: number
  readonly deltaBookHeatUsd: number
  readonly deltaNEffShannon: number
  readonly deltaNEffHhi: number
  readonly deltaPc1SharePct: number
  readonly maxCorrWithOpenBook: number | null
  readonly verdict: CroPreTradeVerdict
  readonly rationale: string
}

export interface CroPortfolioRiskResult extends CroSnapshotCore {
  readonly preTradeSimulation: CroPreTradeMarginalResult | null
}

export interface CroPortfolioRiskInput {
  readonly accountEquityUsd: number
  readonly positions: readonly CroPositionInput[]
  readonly seriesMap: SeriesMap
  readonly eventIntelligence?: Record<string, unknown> | null
  readonly upcomingEvents?: readonly CroUpcomingEventInput[] | null
  readonly candidateTrade?: CroCandidateTradeInput | null
  readonly windowDays?: number
  readonly nowMs?: number
}

interface AggregatedPosition {
  readonly symbol: string
  signedNotionalUsd: number
  riskUsd: number
  tradeCount: number
}

function aggregatePositions(
  positions: readonly CroPositionInput[],
  accountEquityUsd: number
): AggregatedPosition[] {
  const bySymbol = new Map<string, AggregatedPosition>()
  for (const pos of positions) {
    const rawSym = pos.symbol.trim()
    if (!rawSym) continue
    const notional = Number(pos.notionalUsd)
    if (!Number.isFinite(notional) || Math.abs(notional) <= 1e-9) continue
    const mapping = normalizeCrmSymbolWithSign(rawSym)
    const dirSign: 1 | -1 = pos.direction.toUpperCase() === "SHORT" ? -1 : 1
    const effectiveSign = dirSign * mapping.sign
    const signedNotional = effectiveSign * Math.abs(notional)
    const resolvedRiskUsd =
      typeof pos.riskUsd === "number" && Number.isFinite(pos.riskUsd) && pos.riskUsd > 0
        ? pos.riskUsd
        : typeof pos.riskPct === "number" &&
            Number.isFinite(pos.riskPct) &&
            pos.riskPct > 0 &&
            accountEquityUsd > 0
          ? (pos.riskPct / 100) * accountEquityUsd
          : 0

    const cur = bySymbol.get(mapping.asset) ?? {
      symbol: mapping.asset,
      signedNotionalUsd: 0,
      riskUsd: 0,
      tradeCount: 0
    }
    cur.signedNotionalUsd += signedNotional
    cur.riskUsd += resolvedRiskUsd
    cur.tradeCount += 1
    bySymbol.set(mapping.asset, cur)
  }
  return Array.from(bySymbol.values()).filter((p) => Math.abs(p.signedNotionalUsd) > 1e-6)
}

function buildAlignedReturnPanel(
  symbols: readonly string[],
  seriesMap: SeriesMap,
  windowDays: number
): {
  readonly alignedDates: string[]
  readonly panel: number[][]
} {
  const returnMaps = new Map<string, Map<string, number>>()
  for (const sym of symbols) {
    const pts = resolveSeries(seriesMap, [`PRICE:${sym}`, sym])
    returnMaps.set(sym, buildLogReturnMap(pts, true))
  }

  if (symbols.length === 0) {
    return { alignedDates: [], panel: [] }
  }

  const firstMap = returnMaps.get(symbols[0]!) ?? new Map<string, number>()
  const strictCommon: string[] = []
  for (const dt of firstMap.keys()) {
    let allPresent = true
    for (let i = 1; i < symbols.length; i += 1) {
      if (!returnMaps.get(symbols[i]!)?.has(dt)) {
        allPresent = false
        break
      }
    }
    if (allPresent) strictCommon.push(dt)
  }
  strictCommon.sort()

  let chosenDates = strictCommon
  if (strictCommon.length < 20) {
    const unionSet = new Set<string>()
    for (const rMap of returnMaps.values()) {
      for (const dt of rMap.keys()) unionSet.add(dt)
    }
    const unionSorted = Array.from(unionSet).sort()
    const minPresent = Math.max(1, Math.ceil(symbols.length * 0.5))
    chosenDates = unionSorted.filter((dt) => {
      let count = 0
      for (const sym of symbols) {
        if (returnMaps.get(sym)?.has(dt)) count += 1
      }
      return count >= minPresent
    })
  }

  const sliced = chosenDates.length > windowDays ? chosenDates.slice(-windowDays) : chosenDates
  const panel: number[][] = sliced.map((dt) =>
    symbols.map((sym) => returnMaps.get(sym)?.get(dt) ?? 0)
  )
  return { alignedDates: sliced, panel }
}

function evaluatePortfolioCore(input: {
  readonly accountEquityUsd: number
  readonly positions: readonly CroPositionInput[]
  readonly seriesMap: SeriesMap
  readonly events: readonly CroUpcomingEventInput[]
  readonly windowDays: number
}): CroSnapshotCore {
  const eq = Math.max(
    1,
    Number.isFinite(input.accountEquityUsd) && input.accountEquityUsd > 0
      ? input.accountEquityUsd
      : 100_000
  )
  const aggregated = aggregatePositions(input.positions, eq)
  const symbols = aggregated.map((p) => p.symbol)
  const equityWeights = aggregated.map((p) => p.signedNotionalUsd / eq)

  const grossNotionalUsd = roundTo(
    aggregated.reduce((acc, p) => acc + Math.abs(p.signedNotionalUsd), 0),
    2
  )
  const netNotionalUsd = roundTo(
    aggregated.reduce((acc, p) => acc + p.signedNotionalUsd, 0),
    2
  )
  const totalBookHeatUsd = roundTo(
    aggregated.reduce((acc, p) => acc + p.riskUsd, 0),
    2
  )
  const totalBookHeatPct = roundTo((totalBookHeatUsd / eq) * 100, 3)

  const { alignedDates, panel } = buildAlignedReturnPanel(
    symbols,
    input.seriesMap,
    input.windowDays
  )
  const n = symbols.length

  const { covariance: sampleCov, means } =
    panel.length >= 2 && n > 0
      ? computeSampleCovariance(panel)
      : {
          covariance: Array.from({ length: n }, (_, i) =>
            Array.from({ length: n }, (_, j) => (i === j ? 0.0001 : 0))
          ),
          means: new Array<number>(n).fill(0)
        }
  const shrunk = applyLedoitWolfDiagonalShrinkage(panel, sampleCov, means)
  const cov = shrunk.covariance

  const sigmaW = new Array<number>(n).fill(0)
  let portDailyVar = 0
  for (let i = 0; i < n; i += 1) {
    let sw = 0
    for (let j = 0; j < n; j += 1) {
      sw += cov[i]![j]! * equityWeights[j]!
    }
    sigmaW[i] = sw
    portDailyVar += equityWeights[i]! * sw
  }
  const portDailyVol = Math.sqrt(Math.max(0, portDailyVar))

  const pca = computeMeucciCorrelationPca({
    symbols,
    equityWeights,
    alignedDates,
    returnPanel: panel,
    seriesMap: input.seriesMap,
    windowTargetDays: input.windowDays,
    annualizationDays: 252
  })

  const var5d = computeCroHorizonVar({
    horizonDays: 5,
    equityWeights,
    panel,
    dailyPortfolioVol: portDailyVol,
    accountEquityUsd: eq
  })
  const var20d = computeCroHorizonVar({
    horizonDays: 20,
    equityWeights,
    panel,
    dailyPortfolioVol: portDailyVol,
    accountEquityUsd: eq
  })

  const sqrt5 = Math.sqrt(5)
  const sqrt20 = Math.sqrt(20)
  const positionsBreakdown: CroPositionRiskBreakdown[] = aggregated.map((pos, i) => {
    const w = equityWeights[i]!
    const assetDailyVol = Math.sqrt(Math.max(0, cov[i]?.[i] ?? 0))
    const marginalDailyVol = portDailyVol > 1e-14 ? sigmaW[i]! / portDailyVol : 0
    const compDailyVol = w * marginalDailyVol
    const compSharePct =
      portDailyVol > 1e-14 ? (compDailyVol / portDailyVol) * 100 : n > 0 ? 100 / n : 0
    const marginalVar5dPct = CRO_Z_95 * marginalDailyVol * sqrt5 * 100
    const compVar5dPct = CRO_Z_95 * compDailyVol * sqrt5 * 100
    const compVar20dPct = CRO_Z_95 * compDailyVol * sqrt20 * 100

    return {
      symbol: pos.symbol,
      direction: pos.signedNotionalUsd > 0 ? "LONG" : pos.signedNotionalUsd < 0 ? "SHORT" : "FLAT",
      signedNotionalUsd: roundTo(pos.signedNotionalUsd, 2),
      absNotionalUsd: roundTo(Math.abs(pos.signedNotionalUsd), 2),
      equityWeight: roundTo(w, 4),
      riskUsd: roundTo(pos.riskUsd, 2),
      riskPct: roundTo((pos.riskUsd / eq) * 100, 3),
      standaloneVolAnnPct: roundTo(assetDailyVol * Math.sqrt(252) * 100, 2),
      marginalVar95_5dPct: roundTo(marginalVar5dPct, 3),
      componentVar95_5dPct: roundTo(compVar5dPct, 3),
      componentVar95_5dUsd: roundTo((compVar5dPct / 100) * eq, 2),
      componentVar95_20dPct: roundTo(compVar20dPct, 3),
      componentVar95_20dUsd: roundTo((compVar20dPct / 100) * eq, 2),
      componentVarPct: roundTo(compSharePct, 2),
      tradeCount: pos.tradeCount
    }
  })

  const eventVar = computeCroPortfolioEventVar({
    symbols,
    equityWeights,
    correlationMatrix: pca.correlationMatrix,
    accountEquityUsd: eq,
    events: input.events,
    windowHours: 72
  })

  return {
    accountEquityUsd: roundTo(eq, 2),
    grossNotionalUsd,
    netNotionalUsd,
    grossLeverageRatio: roundTo(grossNotionalUsd / eq, 4),
    netLeverageRatio: roundTo(netNotionalUsd / eq, 4),
    totalBookHeatUsd,
    totalBookHeatPct,
    positionCount: aggregated.length,
    observationDays: panel.length,
    positions: positionsBreakdown,
    pca,
    var5d,
    var20d,
    eventVar
  }
}

function resolveCandidatePosition(
  candidate: CroCandidateTradeInput,
  accountEquityUsd: number,
  seriesMap: SeriesMap
): {
  readonly pos: CroPositionInput
  readonly canonicalSymbol: string
  readonly effectiveDirection: "LONG" | "SHORT"
  readonly riskUsd: number
  readonly riskPct: number
} {
  const mapping = normalizeCrmSymbolWithSign(candidate.symbol)
  const rawDir: "LONG" | "SHORT" = candidate.direction.toUpperCase() === "SHORT" ? "SHORT" : "LONG"
  const effSign: 1 | -1 = ((rawDir === "SHORT" ? -1 : 1) * mapping.sign) as 1 | -1
  const effectiveDirection: "LONG" | "SHORT" = effSign < 0 ? "SHORT" : "LONG"

  const riskUsd =
    typeof candidate.riskUsd === "number" && Number.isFinite(candidate.riskUsd) && candidate.riskUsd > 0
      ? candidate.riskUsd
      : typeof candidate.riskPct === "number" &&
          Number.isFinite(candidate.riskPct) &&
          candidate.riskPct > 0
        ? (candidate.riskPct / 100) * accountEquityUsd
        : 0

  let notionalUsd =
    typeof candidate.notionalUsd === "number" &&
    Number.isFinite(candidate.notionalUsd) &&
    Math.abs(candidate.notionalUsd) > 0
      ? Math.abs(candidate.notionalUsd)
      : 0

  if (notionalUsd <= 0 && riskUsd > 0) {
    let stopPct =
      typeof candidate.stopDistancePct === "number" &&
      Number.isFinite(candidate.stopDistancePct) &&
      candidate.stopDistancePct > 0
        ? candidate.stopDistancePct
        : 0
    if (stopPct <= 0) {
      const pts = resolveSeries(seriesMap, [`PRICE:${mapping.asset}`, mapping.asset])
      const rMap = buildLogReturnMap(pts, true)
      const recent = Array.from(rMap.values()).slice(-20)
      if (recent.length >= 5) {
        const m = meanOf(recent)
        const v = recent.reduce((acc, r) => acc + (r - m) ** 2, 0) / Math.max(1, recent.length - 1)
        stopPct = Math.max(0.5, Math.sqrt(v) * 1.5 * 100)
      } else {
        stopPct = 2.0
      }
    }
    notionalUsd = riskUsd / (stopPct / 100)
  }

  const riskPct = accountEquityUsd > 0 ? (riskUsd / accountEquityUsd) * 100 : 0
  return {
    pos: {
      symbol: mapping.asset,
      direction: effectiveDirection,
      notionalUsd,
      riskUsd,
      riskPct
    },
    canonicalSymbol: mapping.asset,
    effectiveDirection,
    riskUsd,
    riskPct
  }
}

export function computeCroPortfolioRisk(input: CroPortfolioRiskInput): CroPortfolioRiskResult {
  const nowMs = input.nowMs ?? Date.now()
  const windowDays = Math.max(30, Math.min(504, Math.floor(input.windowDays ?? 252)))
  const events =
    input.upcomingEvents && input.upcomingEvents.length > 0
      ? input.upcomingEvents
      : extractUpcoming72hEvents(input.eventIntelligence, nowMs, 72)

  const before = evaluatePortfolioCore({
    accountEquityUsd: input.accountEquityUsd,
    positions: input.positions,
    seriesMap: input.seriesMap,
    events,
    windowDays
  })

  if (!input.candidateTrade) {
    return {
      ...before,
      preTradeSimulation: null
    }
  }

  const resolvedCand = resolveCandidatePosition(
    input.candidateTrade,
    before.accountEquityUsd,
    input.seriesMap
  )

  if (resolvedCand.pos.notionalUsd <= 0) {
    return {
      ...before,
      preTradeSimulation: null
    }
  }

  const after = evaluatePortfolioCore({
    accountEquityUsd: before.accountEquityUsd,
    positions: [...input.positions, resolvedCand.pos],
    seriesMap: input.seriesMap,
    events,
    windowDays
  })

  const candSign = resolvedCand.effectiveDirection === "SHORT" ? -1 : 1
  const candIdx = after.pca.symbols.indexOf(resolvedCand.canonicalSymbol)
  let maxSignedCorr: number | null = null
  if (candIdx >= 0) {
    for (const openPos of before.positions) {
      const openIdx = after.pca.symbols.indexOf(openPos.symbol)
      if (openIdx < 0) continue
      const openSign = openPos.signedNotionalUsd < 0 ? -1 : 1
      const rawRho = after.pca.correlationMatrix[candIdx]?.[openIdx]
      if (typeof rawRho === "number" && Number.isFinite(rawRho)) {
        const signedRho = candSign * openSign * rawRho
        if (maxSignedCorr === null || signedRho > maxSignedCorr) {
          maxSignedCorr = roundTo(signedRho, 4)
        }
      }
    }
  }

  const deltaVar5dPct = roundTo(after.var5d.parametricVar95Pct - before.var5d.parametricVar95Pct, 3)
  const deltaVar5dUsd = roundTo(after.var5d.parametricVar95Usd - before.var5d.parametricVar95Usd, 2)
  const deltaCvar20dPct = roundTo(after.var20d.parametricEs95Pct - before.var20d.parametricEs95Pct, 3)
  const deltaCvar20dUsd = roundTo(after.var20d.parametricEs95Usd - before.var20d.parametricEs95Usd, 2)
  const deltaBookHeatPct = roundTo(after.totalBookHeatPct - before.totalBookHeatPct, 3)
  const deltaBookHeatUsd = roundTo(after.totalBookHeatUsd - before.totalBookHeatUsd, 2)
  const deltaNEffShannon = roundTo(after.pca.nEffShannon - before.pca.nEffShannon, 3)
  const deltaNEffHhi = roundTo(after.pca.nEffHhi - before.pca.nEffHhi, 3)
  const deltaPc1SharePct = roundTo(after.pca.pc1RiskSharePct - before.pca.pc1RiskSharePct, 2)

  let verdict: CroPreTradeVerdict = "ADDITIVE"
  let rationale = `Candidate ${resolvedCand.effectiveDirection} ${resolvedCand.canonicalSymbol} adds +${deltaVar5dPct.toFixed(2)}% 5D VaR (${deltaNEffShannon >= 0 ? "+" : ""}${deltaNEffShannon.toFixed(2)} N_eff).`

  const highCorrConflict = maxSignedCorr !== null && maxSignedCorr > 0.7
  const concentratesFactor =
    (after.pca.concentrationAlert && (deltaNEffShannon < -0.05 || deltaPc1SharePct > 3)) ||
    highCorrConflict ||
    after.totalBookHeatPct > 6.0

  if (before.positionCount > 0 && concentratesFactor) {
    verdict = "CONCENTRATING_WARNING"
    rationale = highCorrConflict
      ? `High same-direction correlation (rho=${maxSignedCorr?.toFixed(2)}) with open book concentrates PC1 to ${after.pca.pc1RiskSharePct.toFixed(1)}% (N_eff ${after.pca.nEffShannon.toFixed(2)}); 0.50x correlation haircut advised.`
      : `Trade deepens factor concentration (N_eff ${after.pca.nEffShannon.toFixed(2)}, PC1 ${after.pca.pc1RiskSharePct.toFixed(1)}%, book heat ${after.totalBookHeatPct.toFixed(2)}%).`
  } else if (
    before.positionCount > 0 &&
    (deltaNEffShannon > 0.05 ||
      (before.var5d.parametricVar95Pct > 0 && deltaVar5dPct <= 0) ||
      (maxSignedCorr !== null && maxSignedCorr < -0.25))
  ) {
    verdict = "DIVERSIFYING"
    rationale = `Trade improves diversification (N_eff ${before.pca.nEffShannon.toFixed(2)} -> ${after.pca.nEffShannon.toFixed(2)}, Δ5D VaR ${deltaVar5dPct >= 0 ? "+" : ""}${deltaVar5dPct.toFixed(2)}%).`
  }

  return {
    ...before,
    preTradeSimulation: {
      candidate: {
        rawSymbol: input.candidateTrade.symbol.trim().toUpperCase(),
        canonicalSymbol: resolvedCand.canonicalSymbol,
        effectiveDirection: resolvedCand.effectiveDirection,
        notionalUsd: roundTo(resolvedCand.pos.notionalUsd, 2),
        equityWeight: roundTo(
          (candSign * resolvedCand.pos.notionalUsd) / before.accountEquityUsd,
          4
        ),
        riskUsd: roundTo(resolvedCand.riskUsd, 2),
        riskPct: roundTo(resolvedCand.riskPct, 3)
      },
      before: {
        var5dPct: before.var5d.parametricVar95Pct,
        var5dUsd: before.var5d.parametricVar95Usd,
        cvar20dPct: before.var20d.parametricEs95Pct,
        cvar20dUsd: before.var20d.parametricEs95Usd,
        bookHeatPct: before.totalBookHeatPct,
        nEffShannon: before.pca.nEffShannon,
        nEffHhi: before.pca.nEffHhi,
        pc1SharePct: before.pca.pc1RiskSharePct
      },
      after: {
        var5dPct: after.var5d.parametricVar95Pct,
        var5dUsd: after.var5d.parametricVar95Usd,
        cvar20dPct: after.var20d.parametricEs95Pct,
        cvar20dUsd: after.var20d.parametricEs95Usd,
        bookHeatPct: after.totalBookHeatPct,
        nEffShannon: after.pca.nEffShannon,
        nEffHhi: after.pca.nEffHhi,
        pc1SharePct: after.pca.pc1RiskSharePct
      },
      deltaVar5dPct,
      deltaVar5dUsd,
      deltaCvar20dPct,
      deltaCvar20dUsd,
      deltaBookHeatPct,
      deltaBookHeatUsd,
      deltaNEffShannon,
      deltaNEffHhi,
      deltaPc1SharePct,
      maxCorrWithOpenBook: maxSignedCorr,
      verdict,
      rationale
    }
  }
}
