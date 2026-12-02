import type { WatchDomainRawRow, WatchSeriesBundleEntry } from "@/lib/api"

export type BundleMap = Readonly<Record<string, WatchSeriesBundleEntry>>

export function bundleLatest(bundles: BundleMap | undefined, sid: string): { readonly ts: string; readonly value: number } | null {
  return bundles?.[sid]?.latest ?? null
}

export function bundlePoints(bundles: BundleMap | undefined, sid: string): readonly (readonly [string, number])[] {
  return bundles?.[sid]?.points ?? []
}

export function computeYoYSeries(
  pts: readonly (readonly [string, number])[],
  lag = 12
): readonly (readonly [string, number])[] {
  if (pts.length <= lag) return []
  const out: [string, number][] = []
  for (let i = lag; i < pts.length; i += 1) {
    const prev = pts[i - lag][1]
    const cur = pts[i][1]
    if (prev > 0) {
      out.push([pts[i][0], Number((((cur / prev) - 1) * 100).toFixed(2))])
    }
  }
  return out
}

export function mergeMonthlyTimelines(
  seriesList: readonly {
    readonly key: string
    readonly points: readonly (readonly [string, number])[]
  }[],
  maxMonths = 48
): Record<string, string | number>[] {
  const byYm = new Map<string, Record<string, string | number>>()
  for (const s of seriesList) {
    for (const [ts, val] of s.points) {
      const ym = ts.slice(0, 7)
      const slot = byYm.get(ym) ?? { ts: ym }
      slot[s.key] = Number(val.toFixed(2))
      byYm.set(ym, slot)
    }
  }
  return Array.from(byYm.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-maxMonths)
    .map((x) => x[1])
}

export function mergeDateTimelines(
  seriesList: readonly {
    readonly key: string
    readonly points: readonly (readonly [string, number])[]
  }[],
  maxPoints = 90
): Record<string, string | number>[] {
  const byDate = new Map<string, Record<string, string | number>>()
  for (const s of seriesList) {
    for (const [ts, val] of s.points) {
      const d = ts.slice(0, 10)
      const slot = byDate.get(d) ?? { ts: d }
      slot[s.key] = Number(val.toFixed(2))
      byDate.set(d, slot)
    }
  }
  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-maxPoints)
    .map((x) => x[1])
}

export function parseSomaSummary(raw: readonly WatchDomainRawRow[]) {
  const summaryRows = raw.filter((r) => r.subKey.startsWith("soma_summary"))
  const wamRows = raw.filter((r) => r.subKey.startsWith("soma_wam"))

  const latestDate = summaryRows[0]?.recordTs ?? null
  const latestSummaryRows = summaryRows.filter((r) => r.recordTs === latestDate)
  const firstPayload = latestSummaryRows[0]?.payloadJson
  const hasBucketCols =
    firstPayload !== undefined &&
    (typeof firstPayload.bills === "number" || typeof firstPayload.notes_bonds === "number")

  const breakdown = hasBucketCols && firstPayload
    ? [
        { type: "Bills", parB: Number((Number(firstPayload.bills ?? 0) / 1e9).toFixed(1)), roll30B: 0, roll90B: 0 },
        { type: "Notes & Bonds", parB: Number((Number(firstPayload.notes_bonds ?? 0) / 1e9).toFixed(1)), roll30B: 0, roll90B: 0 },
        { type: "TIPS", parB: Number((Number(firstPayload.tips ?? 0) / 1e9).toFixed(1)), roll30B: 0, roll90B: 0 },
        { type: "FRN", parB: Number((Number(firstPayload.frn ?? 0) / 1e9).toFixed(1)), roll30B: 0, roll90B: 0 }
      ].filter((x) => x.parB > 0)
    : latestSummaryRows
        .map((r) => {
          const p = r.payloadJson
          const par = Number(p.total_par ?? p.par_value ?? 0)
          const roll30 = Number(p.rolling_off_30d ?? 0)
          const roll90 = Number(p.rolling_off_90d ?? 0)
          return {
            type: String(p.security_type ?? r.subKey.replace("soma_summary:", "")),
            parB: Number((par / 1e9).toFixed(1)),
            roll30B: Number((roll30 / 1e9).toFixed(1)),
            roll90B: Number((roll90 / 1e9).toFixed(1))
          }
        })
        .filter((x) => x.parB > 0)

  const totals = firstPayload
    ? {
        totalParB: Number((Number(firstPayload.total_par ?? 0) / 1e9).toFixed(1)),
        roll30B: Number((Number(firstPayload.rolling_off_30d ?? 0) / 1e9).toFixed(1)),
        roll90B: Number((Number(firstPayload.rolling_off_90d ?? 0) / 1e9).toFixed(1)),
        avgMaturityYears:
          typeof firstPayload.avg_maturity_years === "number"
            ? Number(firstPayload.avg_maturity_years.toFixed(2))
            : null,
        nCusips: typeof firstPayload.n_cusips === "number" ? firstPayload.n_cusips : null
      }
    : null

  const wamAllRows = wamRows.filter((r) => {
    const wt = String(r.payloadJson.wam_type ?? "").toLowerCase()
    return wt === "" || wt === "all"
  })
  const wamFromTable = [...wamAllRows]
    .reverse()
    .slice(-40)
    .map((r) => {
      const p = r.payloadJson
      const wam = Number(p.years ?? p.wam_years ?? p.weighted_avg_maturity ?? p.wam ?? 0)
      return {
        ts: r.recordTs.slice(0, 10),
        wamYears: Number(wam.toFixed(2))
      }
    })
    .filter((x) => x.wamYears > 0)

  const wamHistory =
    wamFromTable.length > 1
      ? wamFromTable
      : [...summaryRows]
          .reverse()
          .slice(-40)
          .map((r) => ({
            ts: r.recordTs.slice(0, 10),
            wamYears: Number(Number(r.payloadJson.avg_maturity_years ?? 0).toFixed(2))
          }))
          .filter((x) => x.wamYears > 0)

  return { latestDate, breakdown, totals, wamHistory }
}

export function parseFiscalFallback(raw: readonly WatchDomainRawRow[]) {
  const avgRateRows = raw.filter((r) => r.subKey.startsWith("fd_avg_rates"))
  const expRows = raw.filter((r) => r.subKey.startsWith("fd_interest_expense"))
  const aucRows = raw.filter((r) => r.subKey.startsWith("fd_auctions"))

  const latestRateDate = avgRateRows[0]?.recordTs ?? null
  const avgRates = avgRateRows
    .filter((r) => r.recordTs === latestRateDate)
    .map((r) => ({
      desc: String(r.payloadJson.security_desc ?? r.entityKey).slice(0, 22),
      rate: Number(Number(r.payloadJson.avg_interest_rate ?? r.payloadJson.avg_interest_rate_amt ?? 0).toFixed(2))
    }))
    .filter((x) => x.rate > 0)
    .slice(0, 8)

  const latestExpDate = expRows[0]?.recordTs ?? null
  const interestExpenses = expRows
    .filter((r) => r.recordTs === latestExpDate)
    .map((r) => {
      const fullCat = String(r.payloadJson.expense_catg_desc ?? r.entityKey)
      return {
        rawCategory: fullCat,
        category: fullCat.slice(0, 26),
        monthB: Number((Number(r.payloadJson.current_month_expense_amt ?? r.payloadJson.month_amt ?? 0) / 1e9).toFixed(2)),
        fytdB: Number((Number(r.payloadJson.fytd_expense_amt ?? r.payloadJson.fytd_amt ?? 0) / 1e9).toFixed(1))
      }
    })
    .filter((x) => x.fytdB > 0 || x.monthB > 0)
    .slice(0, 6)

  const recentAuctions = aucRows.slice(0, 8).map((r) => ({
    term: String(r.payloadJson.security_term ?? r.entityKey),
    type: String(r.payloadJson.security_type ?? ""),
    issueDate: r.recordTs.slice(0, 10),
    btc: Number(r.payloadJson.bid_to_cover_ratio ?? r.payloadJson.bid_to_cover ?? 0),
    highYield: Number(r.payloadJson.high_yield ?? 0)
  }))

  return { latestRateDate, avgRates, latestExpDate, interestExpenses, recentAuctions }
}
