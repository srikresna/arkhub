import type { AssetClass, TradeDirection } from "./schemas"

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
    assetBreakdown
  }
}
