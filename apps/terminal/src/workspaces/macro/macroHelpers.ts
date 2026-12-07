import type { WatchDomainRawRow, WatchSeriesBundleEntry } from "@/lib/api"

export type BundleMap = Readonly<Record<string, WatchSeriesBundleEntry>>

export function bundleLatest(bundles: BundleMap | undefined, sid: string): { readonly ts: string; readonly value: number } | null {
  return bundles?.[sid]?.latest ?? null
}

export function bundlePoints(bundles: BundleMap | undefined, sid: string): readonly (readonly [string, number])[] {
  return bundles?.[sid]?.points ?? []
}

function parseIsoDateParts(ts: string): { readonly year: number; readonly month: number; readonly day: number; readonly ms: number } | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(ts.trim())
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const day = m[3] ? Number(m[3]) : 1
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) return null
  return { year, month, day, ms: Date.UTC(year, month - 1, day) }
}

function shiftCalendarMonths(year: number, month: number, lagMonths: number): { readonly year: number; readonly month: number } {
  const total = year * 12 + (month - 1) - lagMonths
  const prevYear = Math.floor(total / 12)
  const prevMonth = ((total % 12) + 12) % 12 + 1
  return { year: prevYear, month: prevMonth }
}

function daysInUtcMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function computeYoYSeries(
  pts: readonly (readonly [string, number])[],
  lag = 12
): readonly (readonly [string, number])[] {
  if (pts.length < 2) return []
  const parsed = pts
    .map(([ts, val]) => {
      const parts = parseIsoDateParts(ts)
      return parts && Number.isFinite(val) ? { ts, val, ...parts } : null
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.ms - b.ms)
  if (parsed.length < 2) return []

  const gaps: number[] = []
  for (let i = 1; i < parsed.length; i += 1) {
    const d = (parsed[i].ms - parsed[i - 1].ms) / 86_400_000
    if (d > 0) gaps.push(d)
  }
  gaps.sort((a, b) => a - b)
  const medianGap = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 30

  const out: [string, number][] = []
  if (medianGap >= 20) {
    const byYm = new Map<string, number>()
    for (const p of parsed) {
      const ym = `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}`
      byYm.set(ym, p.val)
    }
    for (const p of parsed) {
      const target = shiftCalendarMonths(p.year, p.month, lag)
      const targetYm = `${String(target.year).padStart(4, "0")}-${String(target.month).padStart(2, "0")}`
      const prev = byYm.get(targetYm)
      if (prev !== undefined && prev > 0) {
        out.push([p.ts, Number((((p.val / prev) - 1) * 100).toFixed(2))])
      }
    }
    return out
  }

  const maxDiffMs = 10 * 86_400_000
  for (const p of parsed) {
    const target = shiftCalendarMonths(p.year, p.month, lag)
    const clampedDay = Math.min(p.day, daysInUtcMonth(target.year, target.month))
    const targetMs = Date.UTC(target.year, target.month - 1, clampedDay)
    let bestVal: number | null = null
    let bestDiff = Number.POSITIVE_INFINITY
    for (const cand of parsed) {
      const diff = Math.abs(cand.ms - targetMs)
      if (diff <= maxDiffMs && diff < bestDiff) {
        bestDiff = diff
        bestVal = cand.val
      }
    }
    if (bestVal !== null && bestVal > 0) {
      out.push([p.ts, Number((((p.val / bestVal) - 1) * 100).toFixed(2))])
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

const TREASURY_EXPENSE_LABELS: Readonly<Record<string, string>> = {
  "TREASURY NOTES": "Treasury Notes",
  "TREASURY BONDS": "Treasury Bonds",
  "TREASURY BILLS": "Treasury Bills",
  "GOVERNMENT ACCOUNT SERIES": "Gov. Account Series",
  "TREASURY INFLATION-PROTECTED SECURITIES (TIPS)": "Treasury TIPS",
  "TREASURY INFLATION-INDEXED NOTES": "TIPS Notes",
  "TREASURY INFLATION-INDEXED BONDS": "TIPS Bonds",
  "FLOATING RATE NOTES": "Floating Rate Notes",
  "SAVINGS BONDS": "Savings Bonds",
  "SPECIAL ISSUES": "Special Issues",
  "DOMESTIC SERIES": "Domestic Series",
  "FOREIGN SERIES": "Foreign Series",
  "STATE AND LOCAL GOVERNMENT SERIES": "SLGS"
}

const EXPENSE_ACRONYMS = new Set(["TIPS", "FRN", "SLGS", "US", "GAS", "STRIPS", "FICA"])

function humanizeExpenseCategory(typeDesc: string, catgDesc: string, entityKey: string): {
  readonly rawCategory: string
  readonly category: string
} {
  const cleanType = typeDesc.replace(/\s+/g, " ").trim()
  const cleanCatg = catgDesc.replace(/\s+/g, " ").trim()
  const primary = cleanType || cleanCatg || entityKey.replace(/\s+/g, " ").trim()
  const stripped = primary.replace(/^INTEREST EXPENSE ON\s+/i, "").trim() || primary
  const upper = stripped.toUpperCase()
  const mapped = TREASURY_EXPENSE_LABELS[upper]
  if (mapped) {
    return { rawCategory: primary, category: mapped }
  }
  const readable =
    stripped === upper
      ? stripped
          .split(" ")
          .filter(Boolean)
          .map((w) =>
            EXPENSE_ACRONYMS.has(w)
              ? w
              : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
          )
          .join(" ")
      : stripped
  return { rawCategory: primary, category: readable }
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
  const mappedExpenses = expRows
    .filter((r) => r.recordTs === latestExpDate)
    .map((r) => {
      const typeDesc = typeof r.payloadJson.expense_type_desc === "string" ? r.payloadJson.expense_type_desc : ""
      const catgDesc = typeof r.payloadJson.expense_catg_desc === "string" ? r.payloadJson.expense_catg_desc : ""
      const { rawCategory, category } = humanizeExpenseCategory(typeDesc, catgDesc, r.entityKey)
      return {
        isBare: r.subKey === "fd_interest_expense",
        rawCategory,
        category,
        monthB: Number((Number(r.payloadJson.current_month_expense_amt ?? r.payloadJson.month_amt ?? 0) / 1e9).toFixed(2)),
        fytdB: Number((Number(r.payloadJson.fytd_expense_amt ?? r.payloadJson.fytd_amt ?? 0) / 1e9).toFixed(1))
      }
    })
    .filter((x) => x.fytdB > 0 || x.monthB > 0)
    .sort((a, b) => Number(a.isBare) - Number(b.isBare) || b.fytdB - a.fytdB || b.monthB - a.monthB)

  const seenKeyedAmounts = new Set<string>()
  const seenCategories = new Set<string>()
  const dedupedExpenses: {
    readonly rawCategory: string
    readonly category: string
    readonly monthB: number
    readonly fytdB: number
  }[] = []

  for (const item of mappedExpenses) {
    const amtKey = `${item.fytdB.toFixed(1)}|${item.monthB.toFixed(2)}`
    const catKey = item.category.trim().toLowerCase()
    if (item.isBare && seenKeyedAmounts.has(amtKey)) continue
    if (seenCategories.has(catKey)) continue
    seenCategories.add(catKey)
    if (!item.isBare) seenKeyedAmounts.add(amtKey)
    dedupedExpenses.push({
      rawCategory: item.rawCategory,
      category: item.category,
      monthB: item.monthB,
      fytdB: item.fytdB
    })
  }

  const interestExpenses = dedupedExpenses
    .sort((a, b) => b.fytdB - a.fytdB || b.monthB - a.monthB)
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
