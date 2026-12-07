import type { WatchDataDisclosures, WatchSeriesBundleEntry } from "@/lib/api"

export interface CurveSeriesItem {
  readonly series_id?: string
  readonly latest?: { readonly ts?: string; readonly value?: number } | null
  readonly points?: readonly (readonly [string, number])[]
}

export interface IdentityCheckRow {
  readonly id: string
  readonly glossary_key?: string
  readonly label: string
  readonly status: string
  readonly value: number
  readonly as_of?: string | null
  readonly detail: string
}

export interface MacroRegimePayload {
  readonly disclosures?: WatchDataDisclosures | null
  readonly regime?: {
    readonly value?: number
    readonly state?: string
    readonly ts?: string
    readonly delta_20d?: number | null
    readonly delta_5d?: number | null
    readonly prior_value?: number | null
  }
  readonly pillars?: Record<
    string,
    {
      readonly value?: number | null
      readonly state?: string | null
      readonly ts?: string | null
      readonly lineage?: { readonly z_formula?: string } | null
    }
  >
  readonly quadrant?: {
    readonly current?: string
    readonly growth_z?: number | null
    readonly inflation_heat?: number | null
    readonly trail_12m?: readonly {
      readonly ym: string
      readonly growth_z: number
      readonly inflation_heat: number
      readonly quadrant: string
    }[]
  }
  readonly dollar_smile?: {
    readonly latest?: number | null
    readonly history?: readonly { readonly ts: string; readonly value: number }[]
  }
  readonly identity_checks?: readonly IdentityCheckRow[]
}

export interface NominalCurveRow {
  readonly seriesId: string
  readonly tenor: string
  readonly today: number
  readonly ago1m: number | null
  readonly ago1y: number | null
  readonly ts: string | null
  readonly sourceLabel: string
  readonly pillarTag: string | null
  readonly derived: boolean
}

export interface RealSpreadRow {
  readonly seriesId: string
  readonly label: string
  readonly kind: string
  readonly value: number
  readonly ts: string | null
  readonly sourceTag: string
  readonly derived: boolean
}

export interface FedWatchMeetingRow {
  readonly meeting: string
  readonly ease: number
  readonly hold: number
  readonly hike: number
  readonly impliedRate?: number | null
}

export interface FedWatchHistoryPoint {
  readonly date: string
  readonly ease: number
  readonly hold: number
  readonly hike: number
  readonly impliedRate: number | null
}

export interface LiquidityPayload {
  readonly series?: readonly {
    readonly series_id?: string
    readonly latest?: { readonly ts?: string; readonly value?: number } | null
  }[]
  readonly history?: readonly {
    readonly ts: string
    readonly walcl_b: number
    readonly tga_b: number
    readonly rrp_b: number
    readonly net_liquidity_b: number
  }[]
}

export interface VolCurveRow {
  readonly seriesId: string
  readonly tenor: string
  readonly value: number
  readonly ts: string | null
}

function pointNearDaysAgo(
  pts: readonly (readonly [string, number])[] | undefined,
  latestTs: string | null | undefined,
  calendarDaysBack: number,
  toleranceDays: number
): number | null {
  if (!pts || pts.length < 2 || !latestTs) return null
  const latestMs = Date.parse(latestTs.slice(0, 10))
  if (Number.isNaN(latestMs)) return null
  const targetMs = latestMs - calendarDaysBack * 86_400_000
  let bestVal: number | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const ms = Date.parse(pts[i][0].slice(0, 10))
    if (Number.isNaN(ms)) continue
    if (ms > targetMs + 2 * 86_400_000) continue
    const diffDays = Math.abs(targetMs - ms) / 86_400_000
    if (diffDays <= toleranceDays && diffDays < bestDiff) {
      bestDiff = diffDays
      bestVal = pts[i][1]
    }
    if (ms < targetMs - toleranceDays * 86_400_000) break
  }
  return bestVal !== null && Number.isFinite(bestVal) ? Number(bestVal.toFixed(2)) : null
}

function buildMatchedDiffPoints(
  ptsA: readonly (readonly [string, number])[] | undefined,
  ptsB: readonly (readonly [string, number])[] | undefined
): readonly (readonly [string, number])[] {
  if (!ptsA || !ptsB || ptsA.length === 0 || ptsB.length === 0) return []
  const mapB = new Map<string, number>()
  for (const [ts, v] of ptsB) mapB.set(ts.slice(0, 10), v)
  const out: [string, number][] = []
  for (const [ts, vA] of ptsA) {
    const d = ts.slice(0, 10)
    const vB = mapB.get(d)
    if (vB !== undefined && Number.isFinite(vA) && Number.isFinite(vB)) {
      out.push([d, Number((vA - vB).toFixed(2))])
    }
  }
  return out
}

export function deriveCurveTables(
  rawCurve: Record<string, unknown> | null | undefined,
  bundles: Readonly<Record<string, WatchSeriesBundleEntry>> | undefined,
  isId = true
): {
  readonly nominalCurve: readonly NominalCurveRow[]
  readonly realAndSpreads: readonly RealSpreadRow[]
} {
  const curve = (rawCurve ?? null) as { readonly series?: readonly CurveSeriesItem[] } | null
  const list = curve?.series ?? []
  const byId = new Map<string, CurveSeriesItem>()
  for (const s of list) {
    if (s.series_id) byId.set(s.series_id, s)
  }
  const getSeries = (sid: string): CurveSeriesItem | null => {
    const fromCurve = byId.get(sid)
    if (fromCurve && typeof fromCurve.latest?.value === "number") return fromCurve
    const fromBundle = bundles?.[sid]
    if (fromBundle?.latest && typeof fromBundle.latest.value === "number") {
      return { series_id: sid, latest: fromBundle.latest, points: fromBundle.points }
    }
    return null
  }
  const dgs10 = getSeries("FRED:DGS10")
  const dgs2 = getSeries("FRED:DGS2")
  const dgs30 = getSeries("FRED:DGS30")
  const nom: NominalCurveRow[] = []
  const pushNom = (sid: string, tenor: string, sourceLabel: string, pillarTag: string | null) => {
    const s = getSeries(sid)
    if (!s || typeof s.latest?.value !== "number") return
    const lts = s.latest.ts ?? null
    nom.push({
      seriesId: sid,
      tenor,
      today: Number(s.latest.value.toFixed(2)),
      ago1m: pointNearDaysAgo(s.points, lts, 30, 12),
      ago1y: pointNearDaysAgo(s.points, lts, 365, 21),
      ts: lts,
      sourceLabel,
      pillarTag,
      derived: false
    })
  }
  const pillarALabel = isId ? "Pilar A" : "Pillar A"
  pushNom("FRED:DFF", "O/N", "FRED EFFR", pillarALabel)
  pushNom("TREASURY:PAR_1M", "1M", "Treasury Par", null)
  pushNom("TREASURY:PAR_3M", "3M", "Treasury Par", "Front-End")
  pushNom("TREASURY:PAR_6M", "6M", "Treasury Par", null)
  pushNom("TREASURY:PAR_1Y", "1Y", "Treasury Par", null)
  pushNom("FRED:DGS2", "2Y", "FRED CMT", pillarALabel)
  pushNom("TREASURY:PAR_3Y", "3Y", "Treasury Par", null)
  pushNom("TREASURY:PAR_5Y", "5Y", "Treasury Par", "Belly")
  pushNom("TREASURY:PAR_7Y", "7Y", "Treasury Par", null)
  pushNom("FRED:DGS10", "10Y", "FRED CMT", "Benchmark")
  pushNom("TREASURY:PAR_20Y", "20Y", "Treasury Par", null)
  pushNom("FRED:DGS30", "30Y", "FRED CMT", "Long End")

  const realSpec: readonly (readonly [string, string, string])[] = [
    ["FRED:DFII5", "5Y TIPS Real", "TIPS"],
    ["FRED:DFII10", "10Y TIPS Real", "TIPS"],
    ["FRED:DFII20", "20Y TIPS Real", "TIPS"],
    ["FRED:DFII30", "30Y TIPS Real", "TIPS"],
    ["FRED:T5YIE", "5Y Breakeven", "Inflation"],
    ["FRED:T10YIE", "10Y Breakeven", "Inflation"],
    ["FRED:T5YIFR", "5Y5Y Fwd Infl", "Inflation"],
    ["FRED:T10Y3M", "10Y−3M Spread", "Spread"]
  ]
  const real: RealSpreadRow[] = []
  for (const [sid, label, kind] of realSpec) {
    const s = getSeries(sid)
    if (!s || typeof s.latest?.value !== "number") continue
    real.push({
      seriesId: sid,
      label,
      kind,
      value: Number(s.latest.value.toFixed(2)),
      ts: s.latest.ts ?? null,
      sourceTag: sid,
      derived: false
    })
  }
  if (dgs10 && dgs2) {
    const m = buildMatchedDiffPoints(dgs10.points, dgs2.points)
    const last = m[m.length - 1]
    if (last) {
      real.push({
        seriesId: "FRED:DGS10",
        label: "2s10s (10Y−2Y)",
        kind: "Spread",
        value: last[1],
        ts: last[0],
        sourceTag: "DGS10−DGS2",
        derived: true
      })
    }
  }
  if (dgs30 && dgs2) {
    const m = buildMatchedDiffPoints(dgs30.points, dgs2.points)
    const last = m[m.length - 1]
    if (last) {
      real.push({
        seriesId: "FRED:DGS30",
        label: "2s30s (30Y−2Y)",
        kind: "Spread",
        value: last[1],
        ts: last[0],
        sourceTag: "DGS30−DGS2",
        derived: true
      })
    }
  }
  if (dgs30 && dgs10) {
    const m = buildMatchedDiffPoints(dgs30.points, dgs10.points)
    const last = m[m.length - 1]
    if (last) {
      real.push({
        seriesId: "FRED:DGS30",
        label: "10s30s (30Y−10Y)",
        kind: "Spread",
        value: last[1],
        ts: last[0],
        sourceTag: "DGS30−DGS10",
        derived: true
      })
    }
  }
  return { nominalCurve: nom, realAndSpreads: real }
}

export function deriveFedWatchData(rawFedwatch: Record<string, unknown> | null | undefined): {
  readonly fedwatchMeetings: readonly FedWatchMeetingRow[]
  readonly ecbMeetings: readonly FedWatchMeetingRow[]
  readonly ecbAsOfDate: string | null
  readonly fedwatchHistory: Readonly<Record<string, readonly FedWatchHistoryPoint[]>>
} {
  const fw = (rawFedwatch ?? null) as {
    readonly meetings?: readonly {
      readonly meeting_date: string
      readonly prob_ease: number
      readonly prob_hold: number
      readonly prob_hike: number
      readonly implied_rate?: number | null
    }[]
    readonly ecb_as_of_date?: string | null
    readonly ecb_meetings?: readonly {
      readonly meeting_date: string
      readonly prob_ease: number
      readonly prob_hold: number
      readonly prob_hike: number
      readonly implied_rate?: number | null
    }[]
    readonly history_by_meeting?: Record<
      string,
      readonly {
        readonly date: string
        readonly prob_ease: number
        readonly prob_hold: number
        readonly prob_hike: number
        readonly implied_rate?: number | null
      }[]
    >
  } | null
  const scaleProbRow = (ease: number, hold: number, hike: number) => {
    const e = Number.isFinite(ease) ? ease : 0
    const h = Number.isFinite(hold) ? hold : 0
    const k = Number.isFinite(hike) ? hike : 0
    const rowSum = e + h + k
    const mult = rowSum > 0 && rowSum <= 1.5 ? 100 : 1
    return {
      ease: Number((e * mult).toFixed(1)),
      hold: Number((h * mult).toFixed(1)),
      hike: Number((k * mult).toFixed(1))
    }
  }
  const mapMeeting = (m: {
    readonly meeting_date: string
    readonly prob_ease: number
    readonly prob_hold: number
    readonly prob_hike: number
    readonly implied_rate?: number | null
  }): FedWatchMeetingRow => {
    const scaled = scaleProbRow(m.prob_ease, m.prob_hold, m.prob_hike)
    return {
      meeting: m.meeting_date.slice(0, 10),
      ease: scaled.ease,
      hold: scaled.hold,
      hike: scaled.hike,
      impliedRate: m.implied_rate
    }
  }
  const meetings = (fw?.meetings ?? []).slice(0, 8).map(mapMeeting)
  const ecbMeetings = (fw?.ecb_meetings ?? []).map(mapMeeting)
  const history: Record<string, readonly FedWatchHistoryPoint[]> = {}
  for (const [md, rows] of Object.entries(fw?.history_by_meeting ?? {})) {
    history[md.slice(0, 10)] = rows.map((r) => {
      const scaled = scaleProbRow(r.prob_ease, r.prob_hold, r.prob_hike)
      return {
        date: r.date.slice(0, 10),
        ease: scaled.ease,
        hold: scaled.hold,
        hike: scaled.hike,
        impliedRate: r.implied_rate ?? null
      }
    })
  }
  return {
    fedwatchMeetings: meetings,
    ecbMeetings,
    ecbAsOfDate: fw?.ecb_as_of_date ?? null,
    fedwatchHistory: history
  }
}

export function deriveVolTermData(
  rawVolterm: Record<string, unknown> | null | undefined,
  bundles: Readonly<Record<string, WatchSeriesBundleEntry>> | undefined
): {
  readonly volCurve: readonly VolCurveRow[]
  readonly volRatio: { readonly ratio: number | null; readonly state: string | null }
  readonly vixVix3mRatio: number | null
} {
  const vt = (rawVolterm ?? null) as {
    readonly series?: readonly CurveSeriesItem[]
    readonly ratio_9d_vix?: number | null
    readonly vix_vix3m_ratio?: number | null
    readonly state?: string | null
    readonly ratio?: {
      readonly ratio?: number | null
      readonly state?: string | null
      readonly vix9d?: number | null
      readonly vix?: number | null
      readonly ts?: string | null
      readonly mixed_date?: boolean | null
    } | null
  } | null
  const specs: readonly { readonly ids: readonly string[]; readonly tenor: string }[] = [
    { ids: ["CBOE:VIX9D"], tenor: "9D" },
    { ids: ["FRED:VIXCLS", "CBOE:VIX"], tenor: "30D (VIX)" },
    { ids: ["CBOE:VIX3M", "FRED:VXVCLS", "CBOE:VXV"], tenor: "3M (VIX3M)" }
  ]
  const byId = new Map((vt?.series ?? []).filter((s) => s.series_id).map((s) => [s.series_id!, s]))
  const nestedRatio = vt?.ratio && typeof vt.ratio === "object" ? vt.ratio : null
  const ratioTs =
    nestedRatio && !nestedRatio.mixed_date && typeof nestedRatio.ts === "string" && nestedRatio.ts.length >= 10
      ? nestedRatio.ts.slice(0, 10)
      : null

  const resolved = specs
    .map(({ ids, tenor }) => {
      for (const sid of ids) {
        const fromVt = byId.get(sid)
        const fromBundle = bundles?.[sid]
        const s = fromVt?.latest && typeof fromVt.latest.value === "number" ? fromVt : fromBundle
        const latest = s?.latest
        if (latest && typeof latest.value === "number" && Number.isFinite(latest.value)) {
          const byDate = new Map<string, number>()
          for (const pt of fromVt?.points ?? fromBundle?.points ?? []) {
            if (typeof pt[0] === "string" && pt[0].length >= 10 && typeof pt[1] === "number" && Number.isFinite(pt[1])) {
              byDate.set(pt[0].slice(0, 10), pt[1])
            }
          }
          if (typeof latest.ts === "string" && latest.ts.length >= 10) {
            byDate.set(latest.ts.slice(0, 10), latest.value)
          }
          if (ratioTs) {
            if (tenor === "9D" && typeof nestedRatio?.vix9d === "number" && Number.isFinite(nestedRatio.vix9d)) {
              byDate.set(ratioTs, nestedRatio.vix9d)
            } else if (tenor === "30D (VIX)" && typeof nestedRatio?.vix === "number" && Number.isFinite(nestedRatio.vix)) {
              byDate.set(ratioTs, nestedRatio.vix)
            }
          }
          return {
            seriesId: sid,
            tenor,
            latestValue: latest.value,
            latestTs: latest.ts ?? null,
            byDate
          }
        }
      }
      return null
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)

  const isStaggered =
    resolved.length >= 2 &&
    new Set(
      resolved.map((r) => (typeof r.latestTs === "string" && r.latestTs.length >= 10 ? r.latestTs.slice(0, 10) : null))
    ).size > 1

  let alignedDate: string | null = null
  if (isStaggered) {
    const commonDates = Array.from(resolved[0].byDate.keys())
      .filter((d) => resolved.every((r) => r.byDate.has(d)))
      .sort()
    if (commonDates.length > 0) {
      alignedDate = commonDates[commonDates.length - 1]
    }
  }

  const out: VolCurveRow[] = resolved.map((r) => {
    const targetDate = isStaggered ? (alignedDate ?? (ratioTs && r.byDate.has(ratioTs) ? ratioTs : null)) : null
    const matchedVal = targetDate !== null ? r.byDate.get(targetDate) : undefined
    const val = matchedVal !== undefined ? matchedVal : r.latestValue
    const ts = matchedVal !== undefined ? targetDate : r.latestTs
    return {
      seriesId: r.seriesId,
      tenor: r.tenor,
      value: Number(val.toFixed(2)),
      ts
    }
  })

  const rawRatio = nestedRatio?.ratio ?? vt?.ratio_9d_vix ?? null
  const ratioVal = typeof rawRatio === "number" && Number.isFinite(rawRatio) ? rawRatio : null
  const stateVal = nestedRatio?.state ?? vt?.state ?? null
  const vixRow = out.find((r) => r.tenor === "30D (VIX)")
  const vix3mRow = out.find((r) => r.tenor === "3M (VIX3M)")
  const computedVix3mRatio =
    vixRow && vix3mRow && vix3mRow.value > 0
      ? Number((vixRow.value / vix3mRow.value).toFixed(3))
      : null
  const rawVix3mRatio = vt?.vix_vix3m_ratio
  const vixVix3mRatio =
    typeof rawVix3mRatio === "number" && Number.isFinite(rawVix3mRatio)
      ? rawVix3mRatio
      : computedVix3mRatio

  return {
    volCurve: out,
    volRatio: { ratio: ratioVal, state: stateVal },
    vixVix3mRatio
  }
}
