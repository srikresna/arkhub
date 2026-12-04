import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  ScatterChart,
  Scatter,
  CartesianGrid
} from "recharts"
import {
  BookOpen,
  CheckCircle,
  Database,
  GitBranch,
  WarningCircle
} from "@phosphor-icons/react"
import {
  isModifiedFromDefault,
  PILLAR_IDS,
  RESET_TO_DEFAULT,
  WATCH_PRESETS,
  type PillarId
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { buildSeriesVerdictInput } from "@/lib/seriesHelper"
import { isDeltaFavorable } from "@/lib/seriesPolarity"
import { cn } from "@/lib/utils"
import { PresetControlBar } from "@/components/PresetControlBar"
import {
  RichMetricChart,
  type OverlaySeriesOption,
  type RawFoundationCardItem
} from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { RegimeTimelineRibbon } from "@/components/RegimeTimelineRibbon"
import { LiquidityCycleGauge } from "@/components/LiquidityCycleGauge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { buildPillarConclusion } from "./macro/macroSynthesis"
import {
  MacroInflationGrowthChapter,
  MacroPolicyRatesChapter
} from "./macro/MacroRatesInflationChapters"
import {
  MacroCreditGeoChapter,
  MacroLiquidityFiscalChapter
} from "./macro/MacroLiquidityRiskChapters"
import {
  MacroDailyPulsePanel,
  type DailyLiquidityPulseData,
  type DailyPolicyPulseData
} from "./macro/MacroDailyPulsePanel"

const DALIO_QUADRANTS: readonly {
  readonly id: "stagflation" | "reflation" | "deflation" | "goldilocks"
  readonly matchKeys: readonly string[]
  readonly titleId: string
  readonly titleEn: string
  readonly axesId: string
  readonly axesEn: string
  readonly tailwindsId: string
  readonly tailwindsEn: string
  readonly headwindsId: string
  readonly headwindsEn: string
}[] = [
  {
    id: "stagflation",
    matchKeys: ["stagflation"],
    titleId: "Stagflasi",
    titleEn: "Stagflation",
    axesId: "Pertumbuhan ↓ · Inflasi ↑",
    axesEn: "Growth ↓ · Inflation ↑",
    tailwindsId: "XAUUSD, CL1/BZ1, Kas/T-Bills",
    tailwindsEn: "XAUUSD, CL1/BZ1, Cash/T-Bills",
    headwindsId: "NQ1/ES1, Obligasi Panjang, Kripto",
    headwindsEn: "NQ1/ES1, Long Bonds, Crypto"
  },
  {
    id: "reflation",
    matchKeys: ["reflation"],
    titleId: "Reflasi",
    titleEn: "Reflation",
    axesId: "Pertumbuhan ↑ · Inflasi ↑",
    axesEn: "Growth ↑ · Inflation ↑",
    tailwindsId: "CL1/BZ1, HG1, XAUUSD, YM1",
    tailwindsEn: "CL1/BZ1, HG1, XAUUSD, YM1",
    headwindsId: "Obligasi Nominal Durasi Panjang",
    headwindsEn: "Nominal Long Bonds"
  },
  {
    id: "deflation",
    matchKeys: ["deflation"],
    titleId: "Deflasi",
    titleEn: "Deflation",
    axesId: "Pertumbuhan ↓ · Inflasi ↓",
    axesEn: "Growth ↓ · Inflation ↓",
    tailwindsId: "US Treasury, DXY, XAUUSD (real yield turun)",
    tailwindsEn: "US Treasuries, DXY, XAUUSD (falling real yield)",
    headwindsId: "Energi, Tembaga, Saham Siklikal",
    headwindsEn: "Energy, Copper, Cyclicals"
  },
  {
    id: "goldilocks",
    matchKeys: ["goldilocks", "disinflationary"],
    titleId: "Goldilocks (Disinflasi)",
    titleEn: "Goldilocks",
    axesId: "Pertumbuhan ↑ · Inflasi ↓",
    axesEn: "Growth ↑ · Inflation ↓",
    tailwindsId: "NQ1/ES1, BTCUSD/ETHUSD, Kredit",
    tailwindsEn: "NQ1/ES1, BTCUSD/ETHUSD, Credit",
    headwindsId: "Safe-Haven USD, VIX",
    headwindsEn: "Safe-Haven USD, VIX"
  }
]

const PILLAR_LABELS: Readonly<Record<PillarId, { readonly id: string; readonly en: string; readonly glossary: string }>> = {
  A: { id: "Pilar A · Policy & Kurva", en: "Pillar A · Policy & Curve", glossary: "pillar_a" },
  B: { id: "Pilar B · Real Yield & Term", en: "Pillar B · Real Yield & Term", glossary: "pillar_b" },
  C: { id: "Pilar C · Inflasi vs 2%", en: "Pillar C · Inflation vs 2%", glossary: "pillar_c" },
  D: { id: "Pilar D · Pertumbuhan & Kerja", en: "Pillar D · Growth & Labor", glossary: "pillar_d" },
  E: { id: "Pilar E · Likuiditas & Reserves", en: "Pillar E · Liquidity & Reserves", glossary: "pillar_e" },
  F: { id: "Pilar F · Kredit & Volatilitas", en: "Pillar F · Credit & Volatility", glossary: "pillar_f" }
}

interface HeroPageSpec {
  readonly primaryId: string
  readonly verdictId: string
  readonly titleId: string
  readonly titleEn: string
  readonly unit: string
  readonly freq: string
  readonly overlays: readonly { readonly id: string; readonly label: string; readonly unit: string }[]
  readonly referenceZero?: boolean
}

const MACRO_PAGE_SPECS: Readonly<Partial<Record<PageId, HeroPageSpec>>> = {
  macro_rates: {
    primaryId: "FRED:DGS2",
    verdictId: "FRED:DGS2",
    titleId: "Yield US 2Y Treasury (Jangkar Suku Bunga Kebijakan)",
    titleEn: "US 2Y Treasury Yield (Policy Rate Anchor)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:DFF", label: "Fed Funds (EFFR %)", unit: "%" },
      { id: "FRED:ECBDFR", label: "ECB Deposit Rate (%)", unit: "%" },
      { id: "FRED:DGS10", label: "US 10Y Treasury (%)", unit: "%" },
      { id: "FRED:DTWEXBGS", label: "Broad USD Index", unit: "" }
    ]
  },
  macro_curve: {
    primaryId: "FRED:DFII10",
    verdictId: "FRED:DFII10",
    titleId: "10Y TIPS Real Yield (Biaya Modal Riil)",
    titleEn: "10Y TIPS Real Yield (Real Cost of Capital)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:DGS10", label: "10Y Nominal Yield (%)", unit: "%" },
      { id: "FRED:T10YIE", label: "10Y Breakeven Inflation (%)", unit: "%" },
      { id: "FRED:T10Y3M", label: "10Y−3M Curve Spread (%)", unit: "%" },
      { id: "NYFED:ACMTP10", label: "ACM 10Y Term Premium (%)", unit: "%" }
    ],
    referenceZero: true
  },
  macro_inflation: {
    primaryId: "FRED:T10YIE",
    verdictId: "FRED:PCEPILFE",
    titleId: "Ekspektasi Inflasi Pasar 10Y Breakeven (%)",
    titleEn: "Market 10Y Breakeven Inflation Expectations (%)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:T5YIFR", label: "5Y5Y Forward Inflation (%)", unit: "%" },
      { id: "FRED:PCEPILFE", label: "Core PCE Index", unit: "" },
      { id: "NYFED:GSCPI", label: "NY Fed Supply Chain (GSCPI)", unit: "σ" },
      { id: "PRICE:CL1", label: "WTI Crude Oil (CL1)", unit: "$" }
    ]
  },
  macro_growth: {
    primaryId: "FRED:ICSA",
    verdictId: "FRED:ICSA",
    titleId: "Klaim Pengangguran Awal Mingguan AS (ICSA)",
    titleEn: "US Weekly Initial Jobless Claims (ICSA)",
    unit: "",
    freq: "W",
    overlays: [
      { id: "FRED:CCSA", label: "Continued Claims (CCSA)", unit: "" },
      { id: "FRED:CFNAIMA3", label: "Chicago Fed CFNAI-MA3", unit: "" },
      { id: "FRED:UNRATE", label: "US Unemployment Rate (%)", unit: "%" },
      { id: "FRED:SAHMREALTIME", label: "Sahm Rule Indicator (pp)", unit: "pp" }
    ]
  },
  liq_global: {
    primaryId: "FRED:WALCL",
    verdictId: "NET_LIQUIDITY",
    titleId: "Neraca Total The Fed (WALCL · $M)",
    titleEn: "Federal Reserve Total Assets (WALCL · $M)",
    unit: "$M",
    freq: "W",
    overlays: [
      { id: "FRED:WRESBAL", label: "Bank Reserves ($M)", unit: "$M" },
      { id: "FISCAL:TGA_DAILY", label: "Treasury General Account ($M)", unit: "$M" },
      { id: "FRED:RRPONTSYD", label: "Overnight Reverse Repo ($B)", unit: "$B" },
      { id: "PRICE:BTCUSD", label: "BTCUSD EOD Price", unit: "$" }
    ]
  },
  liq_plumbing: {
    primaryId: "FRED:ANFCI",
    verdictId: "FRED:ANFCI",
    titleId: "Chicago Fed Adjusted National Financial Conditions (ANFCI)",
    titleEn: "Chicago Fed Adjusted National Financial Conditions (ANFCI)",
    unit: "",
    freq: "W",
    overlays: [
      { id: "FRED:SOFR", label: "SOFR Rate (%)", unit: "%" },
      { id: "FRED:IORB", label: "IORB Rate (%)", unit: "%" },
      { id: "NYFED:SOFR_P99", label: "SOFR 99th Percentile (%)", unit: "%" },
      { id: "NYFED:SRF_TOTAL", label: "Standing Repo Facility ($)", unit: "$" }
    ],
    referenceZero: true
  },
  liq_fiscal: {
    primaryId: "FISCAL:DEBT_TOTAL",
    verdictId: "TREASURY_AUCTION",
    titleId: "Total Utang Publik AS (US Treasury Fiscal Data)",
    titleEn: "US Total Public Debt Outstanding",
    unit: "$",
    freq: "D",
    overlays: [
      { id: "FRED:DGS10", label: "US 10Y Treasury Yield (%)", unit: "%" },
      { id: "FRED:DGS30", label: "US 30Y Treasury Yield (%)", unit: "%" },
      { id: "NYFED:ACMTP10", label: "ACM 10Y Term Premium (%)", unit: "%" }
    ]
  },
  risk_credit: {
    primaryId: "FRED:BAMLH0A0HYM2",
    verdictId: "FRED:BAMLH0A0HYM2",
    titleId: "US High-Yield Corporate Credit Spread (HY OAS %)",
    titleEn: "US High-Yield Corporate Credit Spread (HY OAS %)",
    unit: "%",
    freq: "D",
    overlays: [
      { id: "FRED:BAMLC0A0CM", label: "US Investment-Grade OAS (%)", unit: "%" },
      { id: "EODHD:CMDI", label: "NY Fed CMDI Distress", unit: "" },
      { id: "FEDBOARD:EBP", label: "Fed Excess Bond Premium (pp)", unit: "pp" },
      { id: "PRICE:ES1", label: "S&P 500 Futures (ES1)", unit: "" }
    ]
  },
  risk_vol: {
    primaryId: "FRED:VIXCLS",
    verdictId: "VIX_TERM",
    titleId: "Indeks Volatilitas Ekuitas CBOE VIX",
    titleEn: "CBOE VIX Equity Implied Volatility",
    unit: "",
    freq: "D",
    overlays: [
      { id: "FRED:DTWEXBGS", label: "Broad USD Index", unit: "" },
      { id: "YAHOO:MOVE", label: "ICE BofA MOVE (Bond Vol)", unit: "" },
      { id: "CBOE:SKEW", label: "CBOE SKEW Tail Risk", unit: "" },
      { id: "GEO:GPRD", label: "Geopolitical Risk Daily (GPRD)", unit: "" }
    ]
  }
}

interface CurveSeriesItem {
  readonly series_id?: string
  readonly latest?: { readonly ts?: string; readonly value?: number } | null
  readonly points?: readonly (readonly [string, number])[]
}

interface IdentityCheckRow {
  readonly id: string
  readonly glossary_key?: string
  readonly label: string
  readonly status: string
  readonly value: number
  readonly as_of?: string | null
  readonly detail: string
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

export function MacroWorkspace() {
  const {
    page,
    locale,
    calcParams,
    openGlossary,
    openPillarProvenance,
    openCatalogSeries
  } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const navItem = findNavItem(page)
  const heroSpec = MACRO_PAGE_SPECS[page] ?? null

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const heroBatchIds = useMemo(() => {
    if (!heroSpec) return []
    return [heroSpec.primaryId, ...heroSpec.overlays.map((o) => o.id)]
  }, [heroSpec])

  const heroBatchQuery = useQuery({
    queryKey: ["watch", "series-batch", "macro", page],
    queryFn: () => watchApi.seriesBatch(heroBatchIds, "MAX"),
    enabled: heroBatchIds.length > 0
  })

  const bundles = macroQuery.data?.seriesBundles
  const deepBundles = macroQuery.data?.deepBundles ?? null
  const asOfUtc = macroQuery.data?.asOfUtc
  const dailyPulseTyped = (deepBundles ?? null) as {
    readonly daily_policy_pulse?: DailyPolicyPulseData | null
    readonly daily_liquidity_pulse?: DailyLiquidityPulseData | null
  } | null
  const dailyPolicyPulse = dailyPulseTyped?.daily_policy_pulse ?? null
  const dailyLiquidityPulse = dailyPulseTyped?.daily_liquidity_pulse ?? null

  const {
    data: computeData,
    isComputing,
    isError: isComputeError,
    refetch: refetchCompute
  } = useWatchCompute({
    disabled: page !== "macro_compass"
  })
  const liveMacro = computeData?.macro ?? null

  const regime = (macroQuery.data?.regime ?? null) as {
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
  } | null

  const { nominalCurve, realAndSpreads } = useMemo(() => {
    const curve = macroQuery.data?.curve as { readonly series?: readonly CurveSeriesItem[] } | null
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
    const t10y3m = getSeries("FRED:T10Y3M")
    const nom: {
      readonly seriesId: string
      readonly tenor: string
      readonly today: number
      readonly ago1m: number | null
      readonly ago1y: number | null
      readonly ts: string | null
      readonly sourceLabel: string
      readonly pillarTag: string | null
      readonly derived: boolean
    }[] = []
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
    pushNom("FRED:DFF", "O/N", "FRED EFFR", "Pilar A")
    pushNom("TREASURY:PAR_1M", "1M", "Treasury Par", null)
    pushNom("TREASURY:PAR_3M", "3M", "Treasury Par", "Front-End")
    pushNom("TREASURY:PAR_6M", "6M", "Treasury Par", null)
    pushNom("TREASURY:PAR_1Y", "1Y", "Treasury Par", null)
    pushNom("FRED:DGS2", "2Y", "FRED CMT", "Pilar A")
    pushNom("TREASURY:PAR_5Y", "5Y", "Treasury Par", "Belly")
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
    const real: {
      readonly seriesId: string
      readonly label: string
      readonly kind: string
      readonly value: number
      readonly ts: string | null
      readonly sourceTag: string
      readonly derived: boolean
    }[] = []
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
    if (dgs30 && dgs10 && t10y3m) {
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
  }, [macroQuery.data?.curve, bundles])

  const { fedwatchMeetings, fedwatchHistory } = useMemo(() => {
    const fw = macroQuery.data?.fedwatch as {
      readonly meetings?: readonly {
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
    const meetings = (fw?.meetings ?? []).slice(0, 8).map((m) => ({
      meeting: m.meeting_date.slice(0, 10),
      ease: Number((m.prob_ease > 1 ? m.prob_ease : m.prob_ease * 100).toFixed(1)),
      hold: Number((m.prob_hold > 1 ? m.prob_hold : m.prob_hold * 100).toFixed(1)),
      hike: Number((m.prob_hike > 1 ? m.prob_hike : m.prob_hike * 100).toFixed(1)),
      impliedRate: m.implied_rate
    }))
    const history: Record<
      string,
      readonly {
        readonly date: string
        readonly ease: number
        readonly hold: number
        readonly hike: number
        readonly impliedRate: number | null
      }[]
    > = {}
    for (const [md, rows] of Object.entries(fw?.history_by_meeting ?? {})) {
      history[md.slice(0, 10)] = rows.map((r) => ({
        date: r.date.slice(0, 10),
        ease: Number((r.prob_ease > 1 ? r.prob_ease : r.prob_ease * 100).toFixed(1)),
        hold: Number((r.prob_hold > 1 ? r.prob_hold : r.prob_hold * 100).toFixed(1)),
        hike: Number((r.prob_hike > 1 ? r.prob_hike : r.prob_hike * 100).toFixed(1)),
        impliedRate: r.implied_rate ?? null
      }))
    }
    return { fedwatchMeetings: meetings, fedwatchHistory: history }
  }, [macroQuery.data?.fedwatch])

  const liquidityData = (macroQuery.data?.liquidity ?? null) as {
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
  } | null

  const { volCurve, volRatio } = useMemo(() => {
    const vt = macroQuery.data?.volterm as {
      readonly series?: readonly CurveSeriesItem[]
      readonly ratio_9d_vix?: number | null
      readonly state?: string | null
    } | null
    const specs: readonly (readonly [string, string])[] = [
      ["CBOE:VIX9D", "9D"],
      ["FRED:VIXCLS", "30D (VIX)"],
      ["CBOE:VIX3M", "3M"]
    ]
    const byId = new Map((vt?.series ?? []).filter((s) => s.series_id).map((s) => [s.series_id!, s]))
    const out = specs
      .map(([sid, tenor]) => {
        const s = byId.get(sid) ?? bundles?.[sid]
        const latest = s?.latest
        if (!latest || typeof latest.value !== "number") return null
        return { seriesId: sid, tenor, value: Number(latest.value.toFixed(2)), ts: latest.ts ?? null }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
    return {
      volCurve: out,
      volRatio: { ratio: vt?.ratio_9d_vix ?? null, state: vt?.state ?? null }
    }
  }, [macroQuery.data?.volterm, bundles])

  const heroPoints = useMemo(() => {
    if (!heroSpec) return []
    const fromBatch = heroBatchQuery.data?.series[heroSpec.primaryId]?.points ?? []
    if (fromBatch.length >= 2) return fromBatch
    return bundles?.[heroSpec.primaryId]?.points ?? []
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroOverlays = useMemo<OverlaySeriesOption[]>(() => {
    if (!heroSpec) return []
    const out: OverlaySeriesOption[] = []
    for (const o of heroSpec.overlays) {
      const pts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
      if (pts.length < 2) continue
      out.push({ id: o.id, label: o.label, unit: o.unit, points: pts })
    }
    return out
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroFoundationCards = useMemo<RawFoundationCardItem[]>(() => {
    if (!heroSpec) return []
    return heroSpec.overlays
      .map((o) => {
        const pts = heroBatchQuery.data?.series[o.id]?.points ?? bundles?.[o.id]?.points ?? []
        if (pts.length === 0) return null
        const latest = pts[pts.length - 1]
        const prev = pts[Math.max(0, pts.length - 21)]
        const diff = latest[1] - prev[1]
        return {
          id: o.id,
          seriesId: o.id,
          overlayId: o.id,
          label: o.label.split("(")[0].trim(),
          valueText: `${formatNumber(latest[1], 2)}${o.unit ? ` ${o.unit}` : ""}`,
          deltaText: `20D ${formatSigned(diff, 2)}`,
          deltaPositive: isDeltaFavorable(o.id, diff),
          ts: latest[0]
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [heroSpec, heroBatchQuery.data?.series, bundles])

  const heroVerdictInput = useMemo(() => {
    if (!heroSpec) return null
    return buildSeriesVerdictInput({
      metricId: heroSpec.verdictId,
      label: isId ? heroSpec.titleId : heroSpec.titleEn,
      unit: heroSpec.unit,
      freq: heroSpec.freq,
      points: heroPoints,
      lang: locale,
      params: RESET_TO_DEFAULT
    })
  }, [heroSpec, isId, heroPoints, locale])

  if (macroQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-80" />
      </div>
    )
  }

  if (macroQuery.isError) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[var(--semantic-loss)]">
            {isId ? "Gagal memuat data ekonomi makro" : "Failed to load macro economy data"}
          </div>
          <div className="text-[var(--ink-secondary)]">
            {isId
              ? "Periksa koneksi API terminal lalu coba muat ulang."
              : "Check terminal API connectivity and retry."}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void macroQuery.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </Card>
    )
  }

  if (page === "macro_compass") {
    const activeScore =
      modified && liveMacro
        ? liveMacro.regimeScore
        : (regime?.regime?.value ?? liveMacro?.regimeScore ?? null)
    const activeState =
      modified && liveMacro
        ? liveMacro.regimeLabel
        : (regime?.regime?.state ?? liveMacro?.regimeLabel ?? null)
    const activeQuad =
      modified && liveMacro
        ? liveMacro.quadrant
        : (regime?.quadrant?.current ?? liveMacro?.quadrant ?? "—")
    const regimeDelta = (() => {
      if (modified && liveMacro && activeScore !== null) {
        const base =
          typeof regime?.regime?.value === "number"
            ? regime.regime.value
            : liveMacro.ghostBaseline.regimeScore
        return Number((activeScore - base).toFixed(2))
      }
      if (typeof regime?.regime?.delta_20d === "number") {
        return Number(regime.regime.delta_20d.toFixed(2))
      }
      if (typeof regime?.regime?.delta_5d === "number") {
        return Number(regime.regime.delta_5d.toFixed(2))
      }
      if (
        typeof regime?.regime?.value === "number" &&
        typeof regime?.regime?.prior_value === "number"
      ) {
        return Number((regime.regime.value - regime.regime.prior_value).toFixed(2))
      }
      return null
    })()

    const pillarBars = PILLAR_IDS.map((blk: PillarId) => {
      const canon = regime?.pillars?.[blk]
      const liveP = liveMacro?.pillars[blk]
      const z = modified && liveP?.z !== null && liveP?.z !== undefined
        ? liveP.z
        : (typeof canon?.value === "number" ? canon.value : (liveP?.z ?? 0))
      const pitZ = typeof canon?.value === "number" ? canon.value : (liveMacro?.ghostBaseline.pillarScores[blk] ?? 0)
      const w = calcParams.pillarWeights[blk]
      const state = modified && liveP ? liveP.state : (canon?.state ?? liveP?.state ?? "N/A")
      return {
        block: blk,
        weightPct: Math.round(w * 100),
        z: Number(z.toFixed(2)),
        pitZ: Number(pitZ.toFixed(2)),
        contrib: Number((z * w).toFixed(3)),
        state,
        formula: canon?.lineage?.z_formula ?? "",
        conclusion: buildPillarConclusion(blk, z, state)
      }
    })

    const trail = regime?.quadrant?.trail_12m ?? []
    const currentQuadLow = String(activeQuad).toLowerCase()

    return (
      <div className="space-y-4">
        <PresetControlBar
          collapseInBeginner
          isComputing={isComputing}
          isError={isComputeError}
          onRetry={() => void refetchCompute()}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="space-y-3 p-4 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Kompas Rezim Makro 6-Pilar (A–F)" : "6-Pillar Macro Regime Compass (A–F)"}
                </div>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span
                    className="font-mono-num text-3xl font-semibold"
                    style={{
                      color:
                        (activeScore ?? 0) > 0.3
                          ? "var(--semantic-profit)"
                          : (activeScore ?? 0) < -0.3
                            ? "var(--semantic-loss)"
                            : "var(--accent-phi)"
                    }}
                  >
                    {activeScore !== null ? formatSigned(activeScore, 2) : "—"}
                  </span>
                  {activeState && (
                    <Badge
                      variant={
                        (activeScore ?? 0) > 0.3
                          ? "profit"
                          : (activeScore ?? 0) < -0.3
                            ? "loss"
                            : "phi"
                      }
                    >
                      {activeState}
                    </Badge>
                  )}
                  {modified && typeof regime?.regime?.value === "number" && (
                    <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                      PIT: {formatSigned(regime.regime.value, 2)}
                    </span>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => openGlossary("regime_score")}
                className="gap-1"
              >
                <BookOpen size={12} />
                <span>{isId ? "Rumus" : "Formula"}</span>
              </Button>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pillarBars} margin={{ left: 0, right: 8 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="block" tick={{ fill: "var(--ink-primary)", fontSize: 11 }} />
                  <YAxis domain={[-3, 3]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Bar dataKey="z" name="Active Z" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                    {pillarBars.map((p) => (
                      <Cell
                        key={p.block}
                        fill={p.z > 0.2 ? "#34d399" : p.z < -0.2 ? "#f87171" : "#d4b26a"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="space-y-3 p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "Kuadran Dalio 4-Musim · Pertumbuhan × Inflasi"
                  : "Dalio 4-Quadrant Growth × Inflation"}
              </div>
              <Badge variant="phi">{activeQuad}</Badge>
            </div>

            {trail.length > 0 && (
              <div className="relative h-48 w-full">
                <span className="font-mono-num pointer-events-none absolute top-2 left-11 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--semantic-loss)] uppercase">
                  {isId ? "Stagflasi" : "Stagflation"}
                </span>
                <span className="font-mono-num pointer-events-none absolute top-2 right-4 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--semantic-warn)] uppercase">
                  {isId ? "Reflasi" : "Reflation"}
                </span>
                <span className="font-mono-num pointer-events-none absolute bottom-7 left-11 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--ink-secondary)] uppercase">
                  {isId ? "Deflasi" : "Deflation"}
                </span>
                <span className="font-mono-num pointer-events-none absolute right-4 bottom-7 z-10 rounded-[3px] bg-card/80 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--semantic-profit)] uppercase">
                  Goldilocks
                </span>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 6, right: 12, bottom: 6, left: 0 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis type="number" dataKey="growth_z" name="Growth Z" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis type="number" dataKey="inflation_heat" name="Inflation Heat" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                    <Tooltip content={<ChartTooltip />} />
                    <ReferenceLine x={0} stroke="var(--border-strong)" />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Scatter name="12M Trail" data={[...trail]} fill="#d4b26a" isAnimationActive={false} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {DALIO_QUADRANTS.map((q) => {
                const isAct = q.matchKeys.some((k) => currentQuadLow.includes(k))
                return (
                  <div
                    key={q.id}
                    className={cn(
                      "rounded-[5px] border p-2",
                      isAct
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
                        : "border-border bg-secondary/35"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <strong className="text-foreground">{isId ? q.titleId : q.titleEn}</strong>
                      <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                        {isId ? q.axesId : q.axesEn}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-[var(--semantic-profit)]">
                      ▲ {isId ? q.tailwindsId : q.tailwindsEn}
                    </div>
                    <div className="text-[10px] text-[var(--semantic-loss)]">
                      ▼ {isId ? q.headwindsId : q.headwindsEn}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        <LiveVerdictBanner
          input={{
            metricId: "MACRO_REGIME",
            lang: locale,
            value: activeScore,
            unit: "score",
            asOf: regime?.regime?.ts ?? null,
            freq: "D",
            delta: regimeDelta,
            deltaWindowLabel: `${calcParams.deltaLookbackDays}${isId ? "h" : "d"}`,
            state: activeState,
            extra: { quadrant: activeQuad, regimeLabel: activeState },
            simulationMeta: modified
              ? {
                  isCustom: true,
                  presetLabel: WATCH_PRESETS[calcParams.presetId].shortLabel,
                  baselineValue:
                    typeof regime?.regime?.value === "number"
                      ? formatSigned(regime.regime.value, 2)
                      : null
                }
              : null
          }}
        />

        <RegimeTimelineRibbon
          activeQuadrant={String(activeQuad)}
          activeRegimeScore={activeScore}
        />

        <LiquidityCycleGauge compact />

        <MacroDailyPulsePanel
          policy={dailyPolicyPulse}
          liquidity={dailyLiquidityPulse}
          isId={isId}
          openGlossary={openGlossary}
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {pillarBars.map((p) => {
            const meta = PILLAR_LABELS[p.block]
            return (
              <Card key={p.block} className="space-y-1.5 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {isId ? meta.id : meta.en}
                  </span>
                  <Badge variant={p.z > 0.2 ? "profit" : p.z < -0.2 ? "loss" : "phi"}>
                    z {formatSigned(p.z, 2)} · {p.weightPct}%
                  </Badge>
                </div>
                <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {isId ? p.conclusion.verdictId : p.conclusion.verdictEn}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {p.state}
                  </span>
                  <Button variant="ghost" size="xs" onClick={() => openPillarProvenance(p.block)}>
                    <GitBranch size={11} aria-hidden="true" />
                    {isId ? "Audit Data" : "Data Audit"}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>

        <CollapsibleDeepDive
          title={isId ? "Audit Identitas Makro & Formula Z-Score Pilar A–F" : "Macro Identity Checks & Pillar A–F Formulas"}
          badge={`${regime?.identity_checks?.length ?? 0} checks`}
          wikiHref={buildWikiUrl("/models/master-compass/", locale)}
          isId={isId}
        >
          <div className="space-y-3 text-xs">
            {(regime?.identity_checks ?? []).length > 0 && (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {(regime?.identity_checks ?? []).map((chk) => (
                  <div
                    key={chk.id}
                    className="flex items-start justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        {chk.status.toUpperCase() === "PASS" || chk.status.toUpperCase() === "OK" ? (
                          <CheckCircle size={13} className="text-[var(--semantic-profit)]" />
                        ) : (
                          <WarningCircle size={13} className="text-[var(--semantic-warn)]" />
                        )}
                        <span>{chk.label}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{chk.detail}</p>
                    </div>
                    <Badge variant="outline">{chk.status}</Badge>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              {pillarBars.map((p) => (
                <div
                  key={p.block}
                  className="font-mono-num flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/30 px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-semibold text-[var(--accent-phi)]">Pillar {p.block}</span>
                  <span className="text-[var(--ink-secondary)]">{p.formula || "—"}</span>
                </div>
              ))}
            </div>
          </div>
        </CollapsibleDeepDive>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {heroSpec && (
        <RichMetricChart
          key={heroSpec.primaryId}
          title={isId ? heroSpec.titleId : heroSpec.titleEn}
          subtitle={isId ? navItem.subtitleId : navItem.subtitleEn}
          seriesId={heroSpec.primaryId}
          unit={heroSpec.unit}
          points={heroPoints}
          defaultRange="1Y"
          overlayOptions={heroOverlays}
          foundationCards={heroFoundationCards}
          referenceZero={heroSpec.referenceZero}
          wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
          height={290}
        />
      )}

      {heroVerdictInput && (
        <LiveVerdictBanner
          input={heroVerdictInput}
          label={isId ? `Kesimpulan Live · ${navItem.labelId}` : `Live Verdict · ${navItem.labelEn}`}
        />
      )}

      {page === "liq_global" && <LiquidityCycleGauge />}

      {page === "liq_plumbing" && (
        <MacroDailyPulsePanel
          policy={dailyPolicyPulse}
          liquidity={dailyLiquidityPulse}
          isId={isId}
          openGlossary={openGlossary}
        />
      )}

      {(page === "macro_rates" || page === "macro_curve") && (
        <MacroPolicyRatesChapter
          isId={isId}
          asOfUtc={asOfUtc}
          nominalCurve={nominalCurve}
          realAndSpreads={realAndSpreads}
          fedwatchMeetings={fedwatchMeetings}
          fedwatchHistory={fedwatchHistory}
          bundles={bundles}
          deepBundles={deepBundles}
          focus={page === "macro_rates" ? "rates" : "curve"}
        />
      )}

      {(page === "macro_inflation" || page === "macro_growth") && (
        <MacroInflationGrowthChapter
          isId={isId}
          asOfUtc={asOfUtc}
          bundles={bundles}
          deepBundles={deepBundles}
          focus={page === "macro_inflation" ? "inflation" : "growth"}
        />
      )}

      {(page === "liq_global" || page === "liq_plumbing" || page === "liq_fiscal") && (
        <MacroLiquidityFiscalChapter
          isId={isId}
          asOfUtc={asOfUtc}
          liquiditySeries={liquidityData?.series ?? []}
          liquidityHistory={liquidityData?.history ?? []}
          bundles={bundles}
          deepBundles={deepBundles}
          somaRaw={macroQuery.data?.raw?.soma ?? []}
          fiscalRaw={macroQuery.data?.raw?.fiscal ?? []}
          focus={
            page === "liq_global"
              ? "global"
              : page === "liq_plumbing"
                ? "plumbing"
                : "fiscal"
          }
        />
      )}

      {(page === "risk_credit" || page === "risk_vol") && (
        <MacroCreditGeoChapter
          isId={isId}
          asOfUtc={asOfUtc}
          volCurve={volCurve}
          volRatio={volRatio}
          dollarHistory={regime?.dollar_smile?.history ?? []}
          dollarLatest={regime?.dollar_smile?.latest ?? null}
          bundles={bundles}
          deepBundles={deepBundles}
          focus={page === "risk_credit" ? "credit" : "vol"}
        />
      )}

        <CollapsibleDeepDive
        title={
          isId
            ? `Jelajahi Seri Terkait & Metodologi (${navItem.labelId})`
            : `Related Series & Methodology (${navItem.labelEn})`
        }
        wikiHref={buildWikiUrl(navItem.wikiSlug, locale)}
        isId={isId}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {heroSpec &&
              [heroSpec.primaryId, ...heroSpec.overlays.map((o) => o.id)].map((sid) => (
                <Button
                  key={sid}
                  variant="outline"
                  size="xs"
                  onClick={() => openCatalogSeries(sid)}
                  className="font-mono-num gap-1"
                >
                  <Database size={11} />
                  <span>{sid}</span>
                </Button>
              ))}
          </div>
          <span className="text-[11px] text-[var(--ink-muted)]">
            {isId
              ? "Klik seri mana pun untuk membuka di Katalog Data (268+ seri)."
              : "Click any series to open in the Data Catalog (268+ series)."}
          </span>
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
