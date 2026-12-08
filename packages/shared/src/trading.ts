import type { AssetClass, TradeDirection, TradeWatchSnapshot } from "./schemas"
import { getKillzoneSessionAndWeekday } from "./killzones"
import {
  computeWatchSignalAttribution,
  type WatchAttributionTradeSample,
  type WatchSignalAttribution
} from "./tradingWatchAttribution"

export {
  classifyWatchAlignmentTier,
  computeWatchSignalAttribution,
  type WatchAlignmentTier,
  type WatchAlphaDecomposition,
  type WatchAttributionBucketRow,
  type WatchSignalAttribution
} from "./tradingWatchAttribution"

export interface JournalRecordForAnalytics {
  id: string
  assetClass: AssetClass
  symbol: string
  direction: TradeDirection
  entryPrice?: number | null
  stopLoss?: number | null
  exitPrice?: number | null
  riskAmount?: number | null
  netPnl: number | null
  rMultiple: number | null
  openedAt: string
  closedAt: string | null
  planAdherence?: string | null
  dailyPlanId?: string | null
  mistakeTags?: readonly string[]
  setupTags?: readonly string[]
  watchSnapshot?: TradeWatchSnapshot | null
}

export interface EquityPoint {
  date: string
  symbol: string
  tradeR: number
  cumulativeR: number
  tradePnl: number
  cumulativePnl: number
}

export interface CalendarDay {
  date: string
  tradeCount: number
  netPnl: number
  totalR: number
}

export interface AssetBreakdownRow {
  assetClass: AssetClass
  trades: number
  wins: number
  winrate: number
  totalR: number
  netPnl: number
}

export interface PerformanceBucketRow {
  key: string
  label: string
  trades: number
  wins: number
  losses: number
  winrate: number
  totalR: number
  avgR: number
  netPnl: number
}

export interface MistakeBreakdownRow {
  tag: string
  count: number
  totalR: number
  avgR: number
}

export interface EdgeInsightItem {
  kind: "edge" | "leak" | "discipline"
  titleId: string
  titleEn: string
  detailId: string
  detailEn: string
}

export interface PlanAdherenceAnalytics {
  onPlan: PerformanceBucketRow
  offPlan: PerformanceBucketRow
  adherencePct: number | null
  costOfIndisciplineR: number
}

export interface JournalAnalyticsSummary {
  totalTrades: number
  closedTrades: number
  wins: number
  losses: number
  breakeven: number
  winrate: number
  totalR: number
  averageR: number
  netPnl: number
  profitFactor: number | null
  expectancyR: number
  equityCurve: EquityPoint[]
  calendarDays: CalendarDay[]
  assetBreakdown: AssetBreakdownRow[]
  sessionBreakdown: PerformanceBucketRow[]
  weekdayBreakdown: PerformanceBucketRow[]
  symbolBreakdown: PerformanceBucketRow[]
  planAdherence: PlanAdherenceAnalytics
  mistakeBreakdown: MistakeBreakdownRow[]
  insights: EdgeInsightItem[]
  watchAttribution: WatchSignalAttribution
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Number(value.toFixed(decimals))
  return Object.is(rounded, -0) ? 0 : rounded
}

export function computeRMultiple(params: {
  direction: TradeDirection
  entryPrice: number
  stopLoss?: number | null
  exitPrice?: number | null
  riskAmount?: number | null
  netPnl?: number | null
}): number | null {
  if (
    typeof params.riskAmount === "number" &&
    Number.isFinite(params.riskAmount) &&
    params.riskAmount > 0 &&
    typeof params.netPnl === "number" &&
    Number.isFinite(params.netPnl)
  ) {
    const ratio = params.netPnl / params.riskAmount
    return Number.isFinite(ratio) ? roundTo(ratio, 2) : null
  }

  if (
    !Number.isFinite(params.entryPrice) ||
    typeof params.stopLoss !== "number" ||
    !Number.isFinite(params.stopLoss) ||
    typeof params.exitPrice !== "number" ||
    !Number.isFinite(params.exitPrice)
  ) {
    return null
  }

  const riskDistance = Math.abs(params.entryPrice - params.stopLoss)
  if (!Number.isFinite(riskDistance) || riskDistance <= 0) {
    return null
  }

  const priceDelta =
    params.direction === "long"
      ? params.exitPrice - params.entryPrice
      : params.entryPrice - params.exitPrice

  const ratio = priceDelta / riskDistance
  return Number.isFinite(ratio) ? roundTo(ratio, 2) : null
}

interface MutableBucket {
  key: string
  label: string
  trades: number
  closed: number
  wins: number
  losses: number
  totalR: number
  rCount: number
  netPnl: number
}

function createBucket(key: string, label: string): MutableBucket {
  return {
    key,
    label,
    trades: 0,
    closed: 0,
    wins: 0,
    losses: 0,
    totalR: 0,
    rCount: 0,
    netPnl: 0
  }
}

function addTradeToBucket(
  bucket: MutableBucket,
  r: number | null,
  pnl: number,
  hasOutcome: boolean
) {
  bucket.trades += 1
  if (hasOutcome) {
    bucket.closed += 1
    const indicator = r !== null ? r : pnl
    if (indicator > 0) bucket.wins += 1
    else if (indicator < 0) bucket.losses += 1
  }
  if (r !== null) {
    bucket.totalR += r
    bucket.rCount += 1
  }
  bucket.netPnl += pnl
}

function finalizeBucket(b: MutableBucket): PerformanceBucketRow {
  const denom = b.closed > 0 ? b.closed : b.trades
  return {
    key: b.key,
    label: b.label,
    trades: b.trades,
    wins: b.wins,
    losses: b.losses,
    winrate: denom > 0 ? roundTo((b.wins / denom) * 100, 1) : 0,
    totalR: roundTo(b.totalR, 2),
    avgR: b.rCount > 0 ? roundTo(b.totalR / b.rCount, 2) : 0,
    netPnl: roundTo(b.netPnl, 2)
  }
}

const SESSION_DEFS: { key: string; label: string }[] = [
  { key: "asian", label: "I · Asian" },
  { key: "london", label: "II · London" },
  { key: "ny_am", label: "III · NY AM" },
  { key: "ny_pm", label: "IV · NY PM" }
]

const WEEKDAY_DEFS: { key: string; label: string }[] = [
  { key: "1", label: "Mon" },
  { key: "2", label: "Tue" },
  { key: "3", label: "Wed" },
  { key: "4", label: "Thu" },
  { key: "5", label: "Fri" }
]

function mapNyWeekdayKey(nyWeekday: string): string | null {
  if (nyWeekday.startsWith("Mon")) return "1"
  if (nyWeekday.startsWith("Tue")) return "2"
  if (nyWeekday.startsWith("Wed")) return "3"
  if (nyWeekday.startsWith("Thu")) return "4"
  if (nyWeekday.startsWith("Fri")) return "5"
  return null
}

export function computeJournalAnalytics(
  trades: readonly JournalRecordForAnalytics[]
): JournalAnalyticsSummary {
  const ordered = trades
    .map((trade) => {
      const openedDate = new Date(trade.openedAt)
      const ts = openedDate.getTime()
      return {
        trade,
        openedDate,
        sortTs: Number.isFinite(ts) ? ts : 0,
        hasValidDate: Number.isFinite(ts)
      }
    })
    .sort((a, b) => a.sortTs - b.sortTs)

  let wins = 0
  let losses = 0
  let breakeven = 0
  let grossProfit = 0
  let grossLoss = 0
  let totalR = 0
  let netPnl = 0
  let rCount = 0

  const equityCurve: EquityPoint[] = []
  const calendarMap = new Map<string, CalendarDay>()
  const assetMap = new Map<
    AssetClass,
    { trades: number; closed: number; wins: number; totalR: number; netPnl: number }
  >()
  const sessionMap = new Map<string, MutableBucket>(
    SESSION_DEFS.map((s) => [s.key, createBucket(s.key, s.label)])
  )
  const weekdayMap = new Map<string, MutableBucket>(
    WEEKDAY_DEFS.map((w) => [w.key, createBucket(w.key, w.label)])
  )
  const symbolMap = new Map<string, MutableBucket>()
  const onPlanBucket = createBucket("on_plan", "On-Plan")
  const offPlanBucket = createBucket("off_plan", "Off-Plan")
  const mistakeMap = new Map<string, { count: number; totalR: number }>()
  const watchSamples: WatchAttributionTradeSample[] = []

  for (const item of ordered) {
    const t = item.trade
    const validNetPnl =
      typeof t.netPnl === "number" && Number.isFinite(t.netPnl) ? t.netPnl : null
    const explicitR =
      typeof t.rMultiple === "number" && Number.isFinite(t.rMultiple) ? t.rMultiple : null
    const canDeriveRiskR =
      typeof t.riskAmount === "number" &&
      Number.isFinite(t.riskAmount) &&
      t.riskAmount > 0 &&
      validNetPnl !== null
    const canDerivePriceR =
      typeof t.entryPrice === "number" &&
      Number.isFinite(t.entryPrice) &&
      t.entryPrice !== 0

    const r =
      explicitR ??
      (canDeriveRiskR || canDerivePriceR
        ? computeRMultiple({
            direction: t.direction,
            entryPrice: t.entryPrice ?? 0,
            stopLoss: t.stopLoss,
            exitPrice: t.exitPrice,
            riskAmount: t.riskAmount,
            netPnl: validNetPnl
          })
        : null)

    const pnl = validNetPnl ?? 0
    const hasOutcome = validNetPnl !== null || r !== null

    if (hasOutcome) {
      const indicator = r !== null ? r : pnl
      if (indicator > 0) {
        wins += 1
      } else if (indicator < 0) {
        losses += 1
      } else {
        breakeven += 1
      }
    }

    if (pnl > 0) {
      grossProfit += pnl
    } else if (pnl < 0) {
      grossLoss += Math.abs(pnl)
    }

    if (r !== null) {
      totalR += r
      rCount += 1
    }

    netPnl += pnl

    const dayKey = (t.closedAt ?? t.openedAt).slice(0, 10)
    equityCurve.push({
      date: dayKey,
      symbol: t.symbol,
      tradeR: roundTo(r ?? 0, 2),
      cumulativeR: roundTo(totalR, 2),
      tradePnl: roundTo(pnl, 2),
      cumulativePnl: roundTo(netPnl, 2)
    })

    const existingDay = calendarMap.get(dayKey) ?? {
      date: dayKey,
      tradeCount: 0,
      netPnl: 0,
      totalR: 0
    }
    existingDay.tradeCount += 1
    existingDay.netPnl += pnl
    existingDay.totalR += r ?? 0
    calendarMap.set(dayKey, existingDay)

    const bucket = assetMap.get(t.assetClass) ?? {
      trades: 0,
      closed: 0,
      wins: 0,
      totalR: 0,
      netPnl: 0
    }
    bucket.trades += 1
    if (hasOutcome) {
      bucket.closed += 1
      if ((r !== null ? r : pnl) > 0) {
        bucket.wins += 1
      }
    }
    bucket.totalR += r ?? 0
    bucket.netPnl += pnl
    assetMap.set(t.assetClass, bucket)

    if (item.hasValidDate) {
      const { activeSession, nyWeekday } = getKillzoneSessionAndWeekday(item.openedDate)
      const sessBucket = sessionMap.get(activeSession)
      if (sessBucket) {
        addTradeToBucket(sessBucket, r, pnl, hasOutcome)
      }
      const wdKey = mapNyWeekdayKey(nyWeekday)
      const wdBucket = wdKey ? weekdayMap.get(wdKey) : undefined
      if (wdBucket) {
        addTradeToBucket(wdBucket, r, pnl, hasOutcome)
      }
    }

    const symKey = t.symbol.toUpperCase()
    const symBucket = symbolMap.get(symKey) ?? createBucket(symKey, symKey)
    addTradeToBucket(symBucket, r, pnl, hasOutcome)
    symbolMap.set(symKey, symBucket)

    const isOnPlan =
      t.planAdherence === "aligned" ||
      t.planAdherence === "revised_plan" ||
      (Boolean(t.dailyPlanId) && t.planAdherence !== "off_plan")
    if (isOnPlan) {
      addTradeToBucket(onPlanBucket, r, pnl, hasOutcome)
    } else {
      addTradeToBucket(offPlanBucket, r, pnl, hasOutcome)
    }

    watchSamples.push({
      symbol: t.symbol,
      direction: t.direction,
      r,
      pnl,
      hasOutcome,
      isOnPlan,
      watchSnapshot: t.watchSnapshot ?? null
    })

    if (t.mistakeTags && t.mistakeTags.length > 0) {
      for (const rawTag of t.mistakeTags) {
        const tag = rawTag.trim()
        if (!tag) continue
        const cur = mistakeMap.get(tag) ?? { count: 0, totalR: 0 }
        cur.count += 1
        cur.totalR += r ?? 0
        mistakeMap.set(tag, cur)
      }
    }
  }

  const closedTrades = wins + losses + breakeven
  const winrate = closedTrades > 0 ? roundTo((wins / closedTrades) * 100, 1) : 0
  const averageR = rCount > 0 ? roundTo(totalR / rCount, 2) : 0
  const rawProfitFactor = grossLoss > 0 ? grossProfit / grossLoss : null
  const profitFactor =
    rawProfitFactor !== null
      ? Number.isFinite(rawProfitFactor)
        ? roundTo(rawProfitFactor, 2)
        : null
      : grossProfit > 0
        ? null
        : 0

  const assetBreakdown: AssetBreakdownRow[] = Array.from(assetMap.entries()).map(
    ([assetClass, stat]) => {
      const denom = stat.closed > 0 ? stat.closed : stat.trades
      return {
        assetClass,
        trades: stat.trades,
        wins: stat.wins,
        winrate: denom > 0 ? roundTo((stat.wins / denom) * 100, 1) : 0,
        totalR: roundTo(stat.totalR, 2),
        netPnl: roundTo(stat.netPnl, 2)
      }
    }
  )

  const calendarDays: CalendarDay[] = Array.from(calendarMap.values()).map((day) => ({
    date: day.date,
    tradeCount: day.tradeCount,
    netPnl: roundTo(day.netPnl, 2),
    totalR: roundTo(day.totalR, 2)
  }))

  const sessionBreakdown = SESSION_DEFS.map((s) => finalizeBucket(sessionMap.get(s.key)!))
  const weekdayBreakdown = WEEKDAY_DEFS.map((w) => finalizeBucket(weekdayMap.get(w.key)!))
  const symbolBreakdown = Array.from(symbolMap.values())
    .map(finalizeBucket)
    .sort((a, b) => b.trades - a.trades || b.totalR - a.totalR)
    .slice(0, 8)

  const onPlanFinal = finalizeBucket(onPlanBucket)
  const offPlanFinal = finalizeBucket(offPlanBucket)
  const totalPlanTagged = onPlanFinal.trades + offPlanFinal.trades
  const adherencePct =
    totalPlanTagged > 0 ? roundTo((onPlanFinal.trades / totalPlanTagged) * 100, 1) : null
  const costOfIndisciplineR =
    offPlanFinal.totalR < 0 ? roundTo(Math.abs(offPlanFinal.totalR), 2) : 0

  const mistakeBreakdown: MistakeBreakdownRow[] = Array.from(mistakeMap.entries())
    .map(([tag, stat]) => ({
      tag,
      count: stat.count,
      totalR: roundTo(stat.totalR, 2),
      avgR: stat.count > 0 ? roundTo(stat.totalR / stat.count, 2) : 0
    }))
    .sort((a, b) => b.count - a.count || a.totalR - b.totalR)

  const insights: EdgeInsightItem[] = []
  const activeSessions = sessionBreakdown.filter((s) => s.trades >= 1)
  if (activeSessions.length > 0) {
    const best = [...activeSessions].sort((a, b) => b.totalR - a.totalR || b.winrate - a.winrate)[0]
    if (best && best.totalR > 0) {
      insights.push({
        kind: "edge",
        titleId: `Edge Terkuat: ${best.label}`,
        titleEn: `Strongest Edge: ${best.label}`,
        detailId: `Menghasilkan +${best.totalR.toFixed(2)}R (${best.winrate}% WR, avg ${best.avgR > 0 ? "+" : ""}${best.avgR.toFixed(2)}R dari ${best.trades} trade).`,
        detailEn: `Generated +${best.totalR.toFixed(2)}R (${best.winrate}% WR, avg ${best.avgR > 0 ? "+" : ""}${best.avgR.toFixed(2)}R across ${best.trades} trades).`
      })
    }
    const worst = [...activeSessions].sort((a, b) => a.totalR - b.totalR)[0]
    if (worst && worst.totalR < 0) {
      insights.push({
        kind: "leak",
        titleId: `Kebocoran Sesi: ${worst.label}`,
        titleEn: `Session Leak: ${worst.label}`,
        detailId: `Tercatat ${worst.totalR.toFixed(2)}R (${worst.winrate}% WR dari ${worst.trades} trade). Pertimbangkan filter ekstra di sesi ini.`,
        detailEn: `Recorded ${worst.totalR.toFixed(2)}R (${worst.winrate}% WR across ${worst.trades} trades). Consider tightening setups in this session.`
      })
    }
  }

  if (offPlanFinal.trades > 0 && offPlanFinal.totalR < 0) {
    insights.push({
      kind: "discipline",
      titleId: `Biaya Indisiplin: -${costOfIndisciplineR.toFixed(2)}R`,
      titleEn: `Cost of Indiscipline: -${costOfIndisciplineR.toFixed(2)}R`,
      detailId: `${offPlanFinal.trades} trade di luar Daily Plan menyumbang ${offPlanFinal.totalR.toFixed(2)}R, sedangkan trade On-Plan menghasilkan ${onPlanFinal.totalR > 0 ? "+" : ""}${onPlanFinal.totalR.toFixed(2)}R.`,
      detailEn: `${offPlanFinal.trades} off-plan trades cost ${offPlanFinal.totalR.toFixed(2)}R, whereas On-Plan trades delivered ${onPlanFinal.totalR > 0 ? "+" : ""}${onPlanFinal.totalR.toFixed(2)}R.`
    })
  } else if (onPlanFinal.trades >= 2 && onPlanFinal.totalR > 0) {
    insights.push({
      kind: "discipline",
      titleId: `Disiplin Plan Terbayar (+${onPlanFinal.totalR.toFixed(2)}R)`,
      titleEn: `Plan Discipline Pays (+${onPlanFinal.totalR.toFixed(2)}R)`,
      detailId: `${onPlanFinal.trades} trade mengikuti Daily Plan dengan winrate ${onPlanFinal.winrate}% (avg +${onPlanFinal.avgR.toFixed(2)}R).`,
      detailEn: `${onPlanFinal.trades} trades followed your Daily Plan at ${onPlanFinal.winrate}% WR (avg +${onPlanFinal.avgR.toFixed(2)}R).`
    })
  }

  const watchAttribution = computeWatchSignalAttribution(watchSamples, averageR)

  return {
    totalTrades: ordered.length,
    closedTrades,
    wins,
    losses,
    breakeven,
    winrate,
    totalR: roundTo(totalR, 2),
    averageR,
    netPnl: roundTo(netPnl, 2),
    profitFactor,
    expectancyR: averageR,
    equityCurve,
    calendarDays,
    assetBreakdown,
    sessionBreakdown,
    weekdayBreakdown,
    symbolBreakdown,
    planAdherence: {
      onPlan: onPlanFinal,
      offPlan: offPlanFinal,
      adherencePct,
      costOfIndisciplineR
    },
    mistakeBreakdown,
    insights,
    watchAttribution
  }
}
