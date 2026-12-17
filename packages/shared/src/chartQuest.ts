import type { AssetClass } from "./schemas"

export type QuestKind = "daily" | "campaign"

export type QuestStatus = "draft" | "approved" | "scheduled" | "published" | "archived"

export type QuestVisibility = "public" | "member_only"

export type QuestDifficulty = "standard" | "advanced" | "trap"

export type QuestSourceSurface = "web_member" | "web_public" | "embed" | "tma"

export type QuestAction = "long" | "short" | "no_trade"

export type QuestOrderType = "market" | "limit"

export type QuestOutcome = "tp" | "sl" | "expired" | "unfilled" | "no_trade_good" | "no_trade_missed"

export type QuestOptimalRegime = "directional_long" | "directional_short" | "no_trade_trap"

export interface QuestCandle {
  t: number
  o: number
  h: number
  l: number
  c: number
  v: number
}

export interface QuestBlindPayload {
  htfTf: string
  mtfTf: string
  ltfTf: string
  htfBars: QuestCandle[]
  mtfBars: QuestCandle[]
  ltfBars: QuestCandle[]
  cutoffSyntheticTs: number
  sessionLabel: string
  atrLtfRebased: number
  spreadBps: number
  hints?: string[]
}

export interface QuestSealedPayload {
  symbol: string
  assetClass: AssetClass
  realCutoffTs: number
  scaleFactor: number
  optimalRegime: QuestOptimalRegime
  regimeTag: string
  macroEvent?: {
    title: string
    impact?: string
    actual?: string
    forecast?: string
    previous?: string
  } | null
  mentorNote?: string | null
  futureLtfBars: QuestCandle[]
  future1mBars: QuestCandle[]
}

export interface SniperTicketInput {
  action: QuestAction
  orderType?: QuestOrderType | null
  entryPriceRebased?: number | null
  slPriceRebased?: number | null
  tpPriceRebased?: number | null
  confidencePct: number
  playbookTag?: string | null
  invalidationNote?: string | null
  timeframesViewed: string[]
}

export interface QuestEvaluationResult {
  outcome: QuestOutcome
  simulatedR: number
  plannedRr: number | null
  fillPriceRebased: number | null
  exitPriceRebased: number | null
  fillBarTs: number | null
  exitBarTs: number | null
  maeR: number
  mfeR: number
  brierScore: number | null
  processScore: number
  calibrationScore: number
  outcomeScore: number
  compositeScore: number
  questPhiPoints: number
  timeframesCount: number
}

export interface GamificationChartQuestInput {
  id: string
  scenarioId: string
  scenarioKind: QuestKind
  activeDateKey: string | null
  effectiveAt: Date | string
  processScore: number
  calibrationScore: number
  outcomeScore: number
  simulatedR: number
  outcome: QuestOutcome
  brierScore: number | null
  timeframesCount: number
}

export interface CalibrationBinStat {
  label: string
  minPct: number
  maxPct: number
  count: number
  avgPredictedPct: number | null
  realizedHitPct: number | null
}

const VALID_MTF_PHASES = new Set(["htf", "mtf", "ltf"])
const BOUNDARY_EPSILON = 1e-9

const CALIBRATION_BINS: readonly { label: string; minPct: number; maxPct: number }[] = [
  { label: "50-60", minPct: 50, maxPct: 60 },
  { label: "65-75", minPct: 65, maxPct: 75 },
  { label: "80-95", minPct: 80, maxPct: 95 }
]

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function roundTo(value: number, decimals: number): number {
  return Number(value.toFixed(decimals))
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function resolveCutoffClose(blind: QuestBlindPayload): number {
  return blind.ltfBars[blind.ltfBars.length - 1]?.c ?? 100.0
}

function countDistinctTimeframes(timeframesViewed: readonly string[]): number {
  const distinct = new Set<string>()
  for (const tf of timeframesViewed) {
    const norm = tf.trim().toLowerCase()
    if (VALID_MTF_PHASES.has(norm)) {
      distinct.add(norm)
    }
  }
  return distinct.size
}

function computeProcessScore(
  ticket: SniperTicketInput,
  plannedRr: number | null,
  timeframesCount: number
): number {
  const mtfScore = timeframesCount === 3 ? 20 : timeframesCount === 2 ? 10 : 0
  const hasPlaybookTag = Boolean(ticket.playbookTag?.trim())
  const hasInvalidationNote = Boolean(ticket.invalidationNote?.trim())
  const preCommitScore =
    hasPlaybookTag && hasInvalidationNote ? 15 : hasPlaybookTag || hasInvalidationNote ? 8 : 0

  let riskStructureScore = 0
  if (ticket.action === "no_trade") {
    riskStructureScore = hasPlaybookTag || hasInvalidationNote ? 15 : 8
  } else if (plannedRr !== null) {
    riskStructureScore = plannedRr >= 1.2 ? 15 : plannedRr >= 1.0 ? 8 : 0
  }

  return mtfScore + riskStructureScore + preCommitScore
}

function computeCalibrationFromHit(
  confidencePct: number,
  hit: boolean
): { brierScore: number; calibrationScore: number } {
  const p = confidencePct / 100
  const y = hit ? 1 : 0
  const brierScore = roundTo((p - y) ** 2, 6)
  const calibrationScore = clamp(Math.round(25 * (1 - brierScore)), 2, 25)
  return { brierScore, calibrationScore }
}

export function validateSniperTicket(
  ticket: SniperTicketInput,
  blind: QuestBlindPayload
): { ok: true; plannedRr: number | null } | { ok: false; code: string; message: string } {
  if (
    !Number.isInteger(ticket.confidencePct) ||
    ticket.confidencePct < 50 ||
    ticket.confidencePct > 95 ||
    ticket.confidencePct % 5 !== 0
  ) {
    return {
      ok: false,
      code: "INVALID_CONFIDENCE",
      message: "Confidence must be an integer between 50 and 95 in steps of 5."
    }
  }

  if (ticket.action === "no_trade") {
    return { ok: true, plannedRr: null }
  }

  if (ticket.action !== "long" && ticket.action !== "short") {
    return {
      ok: false,
      code: "INVALID_ACTION",
      message: "Action must be long, short, or no_trade."
    }
  }

  if (ticket.orderType !== "market" && ticket.orderType !== "limit") {
    return {
      ok: false,
      code: "INVALID_ORDER_TYPE",
      message: "Order type must be market or limit."
    }
  }

  if (!isFiniteNumber(ticket.slPriceRebased) || !isFiniteNumber(ticket.tpPriceRebased)) {
    return {
      ok: false,
      code: "INVALID_PRICE_LEVELS",
      message: "Stop loss and take profit must be finite numbers."
    }
  }

  if (!isFiniteNumber(blind.atrLtfRebased) || blind.atrLtfRebased <= 0) {
    return {
      ok: false,
      code: "INVALID_ATR",
      message: "Scenario LTF ATR must be a positive finite number."
    }
  }

  const cutoffClose = resolveCutoffClose(blind)
  let entry = cutoffClose
  if (ticket.orderType === "limit") {
    if (!isFiniteNumber(ticket.entryPriceRebased)) {
      return {
        ok: false,
        code: "INVALID_ENTRY_PRICE",
        message: "Limit orders require a finite entry price."
      }
    }
    entry = ticket.entryPriceRebased
    if (Math.abs(entry - cutoffClose) - BOUNDARY_EPSILON > 2.0 * blind.atrLtfRebased) {
      return {
        ok: false,
        code: "LIMIT_TOO_FAR",
        message: "Limit entry must be within 2.0 ATR of the cutoff close."
      }
    }
  }

  const sl = ticket.slPriceRebased
  const tp = ticket.tpPriceRebased

  if (ticket.action === "long" && !(sl < entry && tp > entry)) {
    return {
      ok: false,
      code: "INVALID_DIRECTION_LEVELS",
      message: "Long orders require SL below entry and TP above entry."
    }
  }

  if (ticket.action === "short" && !(sl > entry && tp < entry)) {
    return {
      ok: false,
      code: "INVALID_DIRECTION_LEVELS",
      message: "Short orders require SL above entry and TP below entry."
    }
  }

  const riskDistance = Math.abs(entry - sl)
  if (riskDistance + BOUNDARY_EPSILON < 0.15 * blind.atrLtfRebased) {
    return {
      ok: false,
      code: "MICRO_STOP_REJECTED",
      message: "Stop loss distance must be at least 0.15 ATR."
    }
  }

  const plannedRr = roundTo(Math.abs(tp - entry) / riskDistance, 6)
  return { ok: true, plannedRr }
}

export function computeQuestSingleAttemptPhi(scores: {
  processScore: number
  calibrationScore: number
  outcomeScore: number
  outcome: QuestOutcome
  simulatedR: number
}): number {
  const base = Math.round((scores.processScore + scores.calibrationScore) * 0.6)
  const qualifiesForBonus =
    scores.outcome === "tp" ||
    (scores.outcome === "expired" && scores.simulatedR > 0) ||
    scores.outcome === "no_trade_good"
  const bonus = qualifiesForBonus ? Math.round(scores.outcomeScore * 0.6) : 0
  return Math.min(60, base + bonus)
}

export function evaluateQuestAttempt(
  ticket: SniperTicketInput,
  blind: QuestBlindPayload,
  sealed: QuestSealedPayload
): QuestEvaluationResult {
  const validation = validateSniperTicket(ticket, blind)
  if (!validation.ok) {
    throw new Error(validation.message)
  }

  const timeframesCount = countDistinctTimeframes(ticket.timeframesViewed)
  const plannedRr = validation.plannedRr
  const processScore = computeProcessScore(ticket, plannedRr, timeframesCount)

  if (ticket.action === "no_trade") {
    const outcome: QuestOutcome =
      sealed.optimalRegime === "no_trade_trap" ? "no_trade_good" : "no_trade_missed"
    const simulatedR = 0
    const { brierScore, calibrationScore } = computeCalibrationFromHit(
      ticket.confidencePct,
      outcome === "no_trade_good"
    )
    const outcomeScore = outcome === "no_trade_good" ? 22 : 8
    const compositeScore = processScore + calibrationScore + outcomeScore
    const questPhiPoints = computeQuestSingleAttemptPhi({
      processScore,
      calibrationScore,
      outcomeScore,
      outcome,
      simulatedR
    })
    return {
      outcome,
      simulatedR,
      plannedRr: null,
      fillPriceRebased: null,
      exitPriceRebased: null,
      fillBarTs: null,
      exitBarTs: null,
      maeR: 0,
      mfeR: 0,
      brierScore,
      processScore,
      calibrationScore,
      outcomeScore,
      compositeScore,
      questPhiPoints,
      timeframesCount
    }
  }

  const isLong = ticket.action === "long"
  const cutoffClose = resolveCutoffClose(blind)
  const orderEntry = ticket.orderType === "limit" ? ticket.entryPriceRebased! : cutoffClose
  const sl = ticket.slPriceRebased!
  const tp = ticket.tpPriceRebased!
  const riskDistance = Math.abs(orderEntry - sl)
  const halfSpread = (blind.spreadBps / 10000) * 100 * 0.5
  const bars = sealed.future1mBars

  let fillIndex = -1
  let fillPrice = 0
  let fillBarTs: number | null = null

  if (ticket.orderType === "market") {
    if (bars.length > 0) {
      fillIndex = 0
      fillPrice = roundTo(isLong ? bars[0].o + halfSpread : bars[0].o - halfSpread, 6)
      fillBarTs = bars[0].t
    } else {
      fillPrice = roundTo(isLong ? cutoffClose + halfSpread : cutoffClose - halfSpread, 6)
      const { brierScore, calibrationScore } = computeCalibrationFromHit(ticket.confidencePct, false)
      const outcomeScore = Math.round(clamp((0 + 1.0) / 3.5, 0, 1) * 25)
      const compositeScore = processScore + calibrationScore + outcomeScore
      const questPhiPoints = computeQuestSingleAttemptPhi({
        processScore,
        calibrationScore,
        outcomeScore,
        outcome: "expired",
        simulatedR: 0
      })
      return {
        outcome: "expired",
        simulatedR: 0,
        plannedRr,
        fillPriceRebased: fillPrice,
        exitPriceRebased: fillPrice,
        fillBarTs: null,
        exitBarTs: null,
        maeR: 0,
        mfeR: 0,
        brierScore,
        processScore,
        calibrationScore,
        outcomeScore,
        compositeScore,
        questPhiPoints,
        timeframesCount
      }
    }
  } else {
    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i]
      const triggered = isLong ? bar.l <= orderEntry : bar.h >= orderEntry
      if (triggered) {
        fillIndex = i
        fillPrice = roundTo(isLong ? orderEntry + halfSpread : orderEntry - halfSpread, 6)
        fillBarTs = bar.t
        break
      }
    }
  }

  if (fillIndex === -1) {
    const calibrationScore = 10
    const outcomeScore = 0
    const compositeScore = processScore + calibrationScore + outcomeScore
    const questPhiPoints = computeQuestSingleAttemptPhi({
      processScore,
      calibrationScore,
      outcomeScore,
      outcome: "unfilled",
      simulatedR: 0
    })
    return {
      outcome: "unfilled",
      simulatedR: 0,
      plannedRr,
      fillPriceRebased: null,
      exitPriceRebased: null,
      fillBarTs: null,
      exitBarTs: null,
      maeR: 0,
      mfeR: 0,
      brierScore: null,
      processScore,
      calibrationScore,
      outcomeScore,
      compositeScore,
      questPhiPoints,
      timeframesCount
    }
  }

  let maeR = 0
  let mfeR = 0
  let outcome: QuestOutcome = "expired"
  let exitBarTs: number | null = bars[bars.length - 1].t
  let exitPriceRebased: number = bars[bars.length - 1].c
  let simulatedR = 0

  let exited = false
  for (let i = fillIndex; i < bars.length; i++) {
    const bar = bars[i]
    const slHit = isLong ? bar.l - halfSpread <= sl : bar.h + halfSpread >= sl
    const tpHit = isLong ? bar.h - halfSpread >= tp : bar.l + halfSpread <= tp

    if (slHit) {
      maeR = Math.max(maeR, 1.0)
      outcome = "sl"
      simulatedR = -1.0
      exitBarTs = bar.t
      exitPriceRebased = sl
      exited = true
      break
    }

    const adversePrice = isLong ? bar.l - halfSpread : bar.h + halfSpread
    const favorablePrice = isLong ? bar.h - halfSpread : bar.l + halfSpread
    const barAdverseR = Math.max(0, (isLong ? fillPrice - adversePrice : adversePrice - fillPrice) / riskDistance)
    maeR = Math.max(maeR, barAdverseR)

    if (tpHit) {
      mfeR = Math.max(mfeR, plannedRr ?? 0)
      outcome = "tp"
      simulatedR = plannedRr ?? 0
      exitBarTs = bar.t
      exitPriceRebased = tp
      exited = true
      break
    }

    const barFavorableR = Math.max(
      0,
      (isLong ? favorablePrice - fillPrice : fillPrice - favorablePrice) / riskDistance
    )
    mfeR = Math.max(mfeR, barFavorableR)
  }

  if (!exited) {
    const finalClose = bars[bars.length - 1].c
    const rawSignedR = isLong
      ? (finalClose - fillPrice) / riskDistance
      : (fillPrice - finalClose) / riskDistance
    simulatedR = roundTo(clamp(rawSignedR, -1.0, plannedRr ?? rawSignedR), 6)
    exitBarTs = bars[bars.length - 1].t
    exitPriceRebased = finalClose
  }

  maeR = roundTo(maeR, 6)
  mfeR = roundTo(mfeR, 6)
  const { brierScore, calibrationScore } = computeCalibrationFromHit(
    ticket.confidencePct,
    simulatedR > 0
  )
  const outcomeScore = Math.round(clamp((simulatedR + 1.0) / 3.5, 0, 1) * 25)
  const compositeScore = processScore + calibrationScore + outcomeScore
  const questPhiPoints = computeQuestSingleAttemptPhi({
    processScore,
    calibrationScore,
    outcomeScore,
    outcome,
    simulatedR
  })

  return {
    outcome,
    simulatedR,
    plannedRr,
    fillPriceRebased: fillPrice,
    exitPriceRebased,
    fillBarTs,
    exitBarTs,
    maeR,
    mfeR,
    brierScore,
    processScore,
    calibrationScore,
    outcomeScore,
    compositeScore,
    questPhiPoints,
    timeframesCount
  }
}

export function computeCalibrationBins(
  attempts: readonly { confidencePct: number; brierScore: number | null; hit: boolean | null }[]
): CalibrationBinStat[] {
  const accumulators = CALIBRATION_BINS.map((bin) => ({
    ...bin,
    count: 0,
    sumPredictedPct: 0,
    hitCount: 0
  }))

  for (const attempt of attempts) {
    if (attempt.brierScore === null || attempt.hit === null) continue
    const target = accumulators.find(
      (bin) => attempt.confidencePct >= bin.minPct && attempt.confidencePct <= bin.maxPct
    )
    if (!target) continue
    target.count += 1
    target.sumPredictedPct += attempt.confidencePct
    if (attempt.hit) target.hitCount += 1
  }

  return accumulators.map((bin) => ({
    label: bin.label,
    minPct: bin.minPct,
    maxPct: bin.maxPct,
    count: bin.count,
    avgPredictedPct: bin.count > 0 ? roundTo(bin.sumPredictedPct / bin.count, 2) : null,
    realizedHitPct: bin.count > 0 ? roundTo((bin.hitCount / bin.count) * 100, 2) : null
  }))
}
