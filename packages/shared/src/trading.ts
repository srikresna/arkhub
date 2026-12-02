import type { AssetClass, TradeDirection } from "./schemas"
import { getKillzoneSnapshot } from "./killzones"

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
    params.riskAmount !== undefined &&
    params.riskAmount !== null &&
    params.riskAmount > 0 &&
    params.netPnl !== undefined &&
    params.netPnl !== null
  ) {
    return Number((params.netPnl / params.riskAmount).toFixed(2))
  }

  if (
    params.stopLoss === undefined ||
    params.stopLoss === null ||
    params.exitPrice === undefined ||
    params.exitPrice === null
  ) {
    return null
  }

  const riskDistance = Math.abs(params.entryPrice - params.stopLoss)
  if (riskDistance === 0) {
    return null
  }

  const priceDelta =
    params.direction === "long"
      ? params.exitPrice - params.entryPrice
      : params.entryPrice - params.exitPrice

  return Number((priceDelta / riskDistance).toFixed(2))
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
    winrate: denom > 0 ? Number(((b.wins / denom) * 100).toFixed(1)) : 0,
    totalR: Number(b.totalR.toFixed(2)),
    avgR: b.rCount > 0 ? Number((b.totalR / b.rCount).toFixed(2)) : 0,
    netPnl: Number(b.netPnl.toFixed(2))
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

function detectNyWeekday(iso: string): string {
  const str = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short"
  }).format(new Date(iso))
  if (str.startsWith("Mon")) return "1"
  if (str.startsWith("Tue")) return "2"
  if (str.startsWith("Wed")) return "3"
  if (str.startsWith("Thu")) return "4"
  if (str.startsWith("Fri")) return "5"
  return "1"
}

export function computeJournalAnalytics(
  trades: readonly JournalRecordForAnalytics[]
): JournalAnalyticsSummary {
  const ordered = [...trades].sort(
    (a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime()
  )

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
  const assetMap = new Map<AssetClass, { trades: number; wins: number; totalR: number; netPnl: number }>()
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

  for (const t of ordered) {
    const r =
      t.rMultiple ??
      (t.entryPrice !== undefined && t.entryPrice !== null && t.entryPrice !== 0
        ? computeRMultiple({
            direction: t.direction,
            entryPrice: t.entryPrice,
            stopLoss: t.stopLoss,
            exitPrice: t.exitPrice,
            riskAmount: t.riskAmount,
            netPnl: t.netPnl
          })
        : null)

    const pnl = t.netPnl ?? 0
    const hasOutcome = t.netPnl !== null || r !== null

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
      tradeR: Number((r ?? 0).toFixed(2)),
      cumulativeR: Number(totalR.toFixed(2)),
      tradePnl: Number(pnl.toFixed(2)),
      cumulativePnl: Number(netPnl.toFixed(2))
    })

    const existingDay = calendarMap.get(dayKey) ?? {
      date: dayKey,
      tradeCount: 0,
      netPnl: 0,
      totalR: 0
    }
    existingDay.tradeCount += 1
    existingDay.netPnl = Number((existingDay.netPnl + pnl).toFixed(2))
    existingDay.totalR = Number((existingDay.totalR + (r ?? 0)).toFixed(2))
    calendarMap.set(dayKey, existingDay)

    const bucket = assetMap.get(t.assetClass) ?? {
      trades: 0,
      wins: 0,
      totalR: 0,
      netPnl: 0
    }
    bucket.trades += 1
    if ((r !== null ? r : pnl) > 0) {
      bucket.wins += 1
    }
    bucket.totalR = Number((bucket.totalR + (r ?? 0)).toFixed(2))
    bucket.netPnl = Number((bucket.netPnl + pnl).toFixed(2))
    assetMap.set(t.assetClass, bucket)

    const openedDate = new Date(t.openedAt)
    if (!Number.isNaN(openedDate.getTime())) {
      const kz = getKillzoneSnapshot(openedDate)
      const sessBucket = sessionMap.get(kz.activeSession)
      if (sessBucket) {
        addTradeToBucket(sessBucket, r, pnl, hasOutcome)
      }
      const wdKey = detectNyWeekday(t.openedAt)
      const wdBucket = weekdayMap.get(wdKey)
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
  const winrate = closedTrades > 0 ? Number(((wins / closedTrades) * 100).toFixed(1)) : 0
  const averageR = rCount > 0 ? Number((totalR / rCount).toFixed(2)) : 0
  const profitFactor =
    grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? null : 0

  const assetBreakdown: AssetBreakdownRow[] = Array.from(assetMap.entries()).map(
    ([assetClass, stat]) => ({
      assetClass,
      trades: stat.trades,
      wins: stat.wins,
      winrate: stat.trades > 0 ? Number(((stat.wins / stat.trades) * 100).toFixed(1)) : 0,
      totalR: stat.totalR,
      netPnl: stat.netPnl
    })
  )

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
    totalPlanTagged > 0 ? Number(((onPlanFinal.trades / totalPlanTagged) * 100).toFixed(1)) : null
  const costOfIndisciplineR =
    offPlanFinal.totalR < 0 ? Number(Math.abs(offPlanFinal.totalR).toFixed(2)) : 0

  const mistakeBreakdown: MistakeBreakdownRow[] = Array.from(mistakeMap.entries())
    .map(([tag, stat]) => ({
      tag,
      count: stat.count,
      totalR: Number(stat.totalR.toFixed(2)),
      avgR: stat.count > 0 ? Number((stat.totalR / stat.count).toFixed(2)) : 0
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

  return {
    totalTrades: ordered.length,
    closedTrades,
    wins,
    losses,
    breakeven,
    winrate,
    totalR: Number(totalR.toFixed(2)),
    averageR,
    netPnl: Number(netPnl.toFixed(2)),
    profitFactor,
    expectancyR: averageR,
    equityCurve,
    calendarDays: Array.from(calendarMap.values()),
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
    insights
  }
}
