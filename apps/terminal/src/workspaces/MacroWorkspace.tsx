import { useMemo, useState } from "react"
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
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  CartesianGrid
} from "recharts"
import {
  ArrowLeft,
  ArrowRight,
  Bank,
  BookOpen,
  CheckCircle,
  Compass,
  CurrencyDollar,
  Database,
  Flame,
  GitBranch,
  ShieldWarning,
  WarningCircle
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { MorningDigestStrip } from "@/components/MorningDigestStrip"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { BlurFade } from "@/components/magicui/blur-fade"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import { buildMasterMacroConclusion, buildPillarConclusion } from "./macro/macroSynthesis"
import {
  MacroInflationGrowthChapter,
  MacroPolicyRatesChapter
} from "./macro/MacroRatesInflationChapters"
import {
  MacroCreditGeoChapter,
  MacroLiquidityFiscalChapter
} from "./macro/MacroLiquidityRiskChapters"
import { MacroDailyPulsePanel } from "./macro/MacroDailyPulsePanel"
import { getSeriesBeginnerGuide } from "@/components/funnel/seriesEducation"

type MacroChapterId = "verdict" | "rates" | "economy" | "liquidity" | "risk" | "registry"

const DALIO_QUADRANTS: readonly {
  readonly id: "stagflation" | "reflation" | "deflation" | "goldilocks"
  readonly matchKeys: readonly string[]
  readonly positionId: string
  readonly positionEn: string
  readonly titleId: string
  readonly titleEn: string
  readonly axes: string
  readonly macroId: string
  readonly macroEn: string
  readonly policyId: string
  readonly policyEn: string
  readonly tailwinds: string
  readonly headwinds: string
}[] = [
  {
    id: "stagflation",
    matchKeys: ["stagflation"],
    positionId: "Kiri-Atas",
    positionEn: "Top-Left",
    titleId: "Stagflation",
    titleEn: "Stagflation",
    axes: "Growth ↓ · Inflation ↑",
    macroId: "Pertumbuhan melambat dan tenaga kerja melemah, tetapi tekanan harga tetap panas di atas target.",
    macroEn: "Growth slows and labor softens while price pressures remain elevated above target.",
    policyId: "Bank sentral terjepit: sulit memangkas bunga karena inflasi masih tinggi.",
    policyEn: "Central bank is boxed in: unable to ease aggressively while inflation stays sticky.",
    tailwinds: "XAUUSD, Energi (CL1/BZ1), Cash / T-Bills, TIPS",
    headwinds: "Indeks Growth (NQ1/ES1), Obligasi jangka panjang, Kripto"
  },
  {
    id: "reflation",
    matchKeys: ["reflation"],
    positionId: "Kanan-Atas",
    positionEn: "Top-Right",
    titleId: "Reflation (Inflationary Boom)",
    titleEn: "Reflation (Inflationary Boom)",
    axes: "Growth ↑ · Inflation ↑",
    macroId: "Ekonomi berekspansi kuat disertai kenaikan permintaan komoditas, upah, dan ekspektasi inflasi.",
    macroEn: "Economic expansion accelerates alongside rising commodity demand, wages, and inflation expectations.",
    policyId: "Bank sentral cenderung hawkish atau menahan suku bunga tinggi; kurva yield sering menajam (steepening).",
    policyEn: "Central bank leans hawkish or holds rates restrictive; yield curve often steepens.",
    tailwinds: "Komoditas (CL1, BZ1, HG1), XAUUSD/XAGUSD, Saham Siklikal (YM1), Commodity FX",
    headwinds: "Obligasi nominal jangka panjang, Aset high-duration saat real yield melonjak"
  },
  {
    id: "deflation",
    matchKeys: ["deflation"],
    positionId: "Kiri-Bawah",
    positionEn: "Bottom-Left",
    titleId: "Deflationary Contraction",
    titleEn: "Deflationary Contraction",
    axes: "Growth ↓ · Inflation ↓",
    macroId: "Permintaan agregat menyusut, klaim pengangguran naik, dan tekanan inflasi turun tajam menuju/di bawah target.",
    macroEn: "Aggregate demand contracts, unemployment claims rise, and inflation drops sharply.",
    policyId: "Bank sentral beralih dovish, memangkas suku bunga, dan membuka ruang ekspansi likuiditas.",
    policyEn: "Central bank pivots dovish, cuts policy rates, and prepares liquidity support.",
    tailwinds: "Obligasi Pemerintah (Treasury), USD (DXY saat fase awal panic) / JPY, Emas saat real yield jatuh",
    headwinds: "Komoditas Energi & Tembaga (CL1, BZ1, HG1), Saham Siklikal, Kripto saat stres kredit"
  },
  {
    id: "goldilocks",
    matchKeys: ["goldilocks", "disinflationary"],
    positionId: "Kanan-Bawah",
    positionEn: "Bottom-Right",
    titleId: "Disinflationary Growth (Goldilocks)",
    titleEn: "Disinflationary Growth (Goldilocks)",
    axes: "Growth ↑ · Inflation ↓",
    macroId: "Ekonomi tumbuh solid dan pasar kerja sehat sementara inflasi mendingin mendekati target 2%.",
    macroEn: "Solid economic growth and healthy employment while inflation cools toward the 2% target.",
    policyId: "Bank sentral dapat melonggarkan kebijakan secara terukur tanpa memicu lonjakan inflasi.",
    policyEn: "Central bank can normalize or ease policy gradually without reigniting inflation.",
    tailwinds: "Indeks AS (NQ1, ES1, YM1), Kripto (BTCUSD, ETHUSD), Kredit Korporasi, Emas saat yield riil melandai",
    headwinds: "USD Safe-Haven (DXY), Volatilitas (VIX)"
  }
]

const CHAPTERS: readonly {
  readonly id: MacroChapterId
  readonly step: number
  readonly titleId: string
  readonly titleEn: string
  readonly questionId: string
  readonly questionEn: string
  readonly icon: typeof Compass
}[] = [
  {
    id: "verdict",
    step: 1,
    titleId: "Kompas Utama",
    titleEn: "Master Verdict",
    questionId: "Cuaca makro Risk-On atau Risk-Off?",
    questionEn: "Is the macro backdrop Risk-On or Risk-Off?",
    icon: Compass
  },
  {
    id: "rates",
    step: 2,
    titleId: "Kebijakan & Bunga",
    titleEn: "Policy & Rates",
    questionId: "Arah The Fed, Kurva Yield & R-Star",
    questionEn: "Fed path, Yield Curve, Real Yields & R-Star",
    icon: Bank
  },
  {
    id: "economy",
    step: 3,
    titleId: "Inflasi & Ekonomi",
    titleEn: "Inflation & Growth",
    questionId: "Inflasi vs 2%, Resesi & Tenaga Kerja",
    questionEn: "Inflation vs 2%, Recession & Labor Slack",
    icon: Flame
  },
  {
    id: "liquidity",
    step: 4,
    titleId: "Likuiditas & Fiskal",
    titleEn: "Liquidity & Fiscal",
    questionId: "Net Liq, SOMA, Dealer & Lelang Utang",
    questionEn: "Net Liquidity, SOMA, Dealers & Auctions",
    icon: CurrencyDollar
  },
  {
    id: "risk",
    step: 5,
    titleId: "Kredit & Geopolitik",
    titleEn: "Credit & Geo Risk",
    questionId: "HY OAS, Tunggakan, VIX, USD & GPR",
    questionEn: "Credit OAS, Delinquency, VIX, USD & GPR",
    icon: ShieldWarning
  },
  {
    id: "registry",
    step: 6,
    titleId: "Direktori Seri Mentah",
    titleEn: "Raw Series Registry",
    questionId: "Audit L1→L4 seluruh seri data",
    questionEn: "Full L1→L4 series provenance explorer",
    icon: Database
  }
]

const PILLAR_LABELS: Record<string, { readonly id: string; readonly en: string; readonly glossary: string }> = {
  A: { id: "Pilar A · Policy Gap (r−r*), 2Y & Curve (20%)", en: "Pillar A · Policy Gap (r−r*), 2Y & Curve (20%)", glossary: "pillar_a" },
  B: { id: "Pilar B · Real Yield RoC & ACM Term (20%)", en: "Pillar B · Real Yield RoC & ACM Term (20%)", glossary: "pillar_b" },
  C: { id: "Pilar C · Core PCE, MCT & Trim vs 2% (15%)", en: "Pillar C · Core PCE, MCT & Trim vs 2% (15%)", glossary: "pillar_c" },
  D: { id: "Pilar D · CFNAI (85), Sahm & Claims (15%)", en: "Pillar D · CFNAI (85), Sahm & Claims (15%)", glossary: "pillar_d" },
  E: { id: "Pilar E · Net Liquidity & Reserves (15%)", en: "Pillar E · Net Liquidity & Reserves (15%)", glossary: "pillar_e" },
  F: { id: "Pilar F · ANFCI (105), CMDI & VIX/3M (15%)", en: "Pillar F · ANFCI (105), CMDI & VIX/3M (15%)", glossary: "pillar_f" }
}

interface CurveSeriesItem {
  readonly series_id?: string
  readonly latest?: { readonly ts?: string; readonly value?: number } | null
  readonly points?: readonly (readonly [string, number])[]
}

interface IdentityCheckComponent {
  readonly series_id: string
  readonly label: string
  readonly value: number
  readonly unit: string
  readonly ts: string
  readonly signed?: boolean
}

interface IdentityCheckRow {
  readonly id: string
  readonly glossary_key?: string
  readonly label: string
  readonly status: string
  readonly value: number
  readonly as_of?: string | null
  readonly series_ids?: readonly string[]
  readonly components?: readonly IdentityCheckComponent[]
  readonly detail: string
}

const IDENTITY_GLOSSARY_FALLBACK: Readonly<Record<string, string>> = {
  fisher_identity: "fisher_identity",
  curve_slope: "curve_slope",
  sahm_rule: "sahm_rule",
  net_liquidity: "net_liquidity"
}

const IDENTITY_SERIES_FALLBACK: Readonly<Record<string, readonly string[]>> = {
  fisher_identity: ["FRED:DGS10", "FRED:DFII10", "FRED:T10YIE"],
  curve_slope: ["FRED:T10Y3M", "FRED:DGS10", "FRED:DGS2"],
  sahm_rule: ["FRED:SAHMREALTIME", "FRED:UNRATE"],
  net_liquidity: ["FRED:WALCL", "FISCAL:TGA_DAILY", "FRED:RRPONTSYD"]
}

const FREQ_MAX_AGE_DAYS: Readonly<Record<string, number>> = {
  D: 7,
  W: 18,
  M: 80,
  Q: 200,
  A: 420,
  E: 200
}

function calcAgeDays(ts: string | null | undefined): number | null {
  if (!ts) return null
  const parsed = Date.parse(ts.slice(0, 10))
  if (Number.isNaN(parsed)) return null
  return Math.max(0, Math.floor((Date.now() - parsed) / 86_400_000))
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
  for (const [ts, v] of ptsB) {
    mapB.set(ts.slice(0, 10), v)
  }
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
  const { locale, activeSymbol, setActiveSymbol, setWorkspace, openGlossary, openPillarProvenance, openSeriesProvenance } = useTerminal()
  const [chapter, setChapter] = useState<MacroChapterId>("verdict")
  const [blockFilter, setBlockFilter] = useState<string>("ALL")
  const [statusFilter, setStatusFilter] = useState<"ALL" | "FRESH" | "STALE" | "EMPTY">("ALL")
  const [seriesSearch, setSeriesSearch] = useState("")

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const isId = locale === "id"
  const regime = (macroQuery.data?.regime ?? null) as {
    readonly regime?: { readonly value?: number; readonly state?: string; readonly ts?: string }
    readonly pillars?: Record<
      string,
      {
        readonly value?: number | null
        readonly state?: string | null
        readonly ts?: string | null
        readonly lineage?: { readonly z_formula?: string } | null
      }
    >
    readonly history?: readonly {
      readonly ts: string
      readonly regime_score?: number
      readonly pillar_a?: number
      readonly pillar_b?: number
      readonly pillar_c?: number
      readonly pillar_d?: number
      readonly pillar_e?: number
      readonly pillar_f?: number
    }[]
    readonly quadrant?: {
      readonly current?: string
      readonly growth_z?: number | null
      readonly inflation_z?: number | null
      readonly inflation_heat?: number | null
      readonly trail_12m?: readonly {
        readonly ym: string
        readonly ts: string
        readonly growth_z: number
        readonly inflation_heat: number
        readonly quadrant: string
      }[]
    }
    readonly dollar_smile?: {
      readonly latest?: number | null
      readonly latest_ts?: string | null
      readonly history?: readonly { readonly ts: string; readonly value: number }[]
    }
    readonly identity_checks?: readonly IdentityCheckRow[]
    readonly freshness_summary?: {
      readonly total_domains?: number
      readonly fresh_domains?: number
      readonly stale_domains?: number
      readonly empty_domains?: number
      readonly core_macro_latest_ts?: string | null
      readonly core_macro_age_days?: number | null
      readonly is_stale?: boolean
    } | null
  } | null

  const pillarBars = useMemo(() => {
    const weights: Record<string, number> = { A: 0.2, B: 0.2, C: 0.15, D: 0.15, E: 0.15, F: 0.15 }
    return ["A", "B", "C", "D", "E", "F"].map((blk) => {
      const row = regime?.pillars?.[blk]
      const z = typeof row?.value === "number" ? row.value : 0
      const state = row?.state ?? "N/A"
      return {
        block: blk,
        weightPct: Math.round((weights[blk] ?? 0.15) * 100),
        z: Number(z.toFixed(3)),
        contrib: Number((z * (weights[blk] ?? 0.15)).toFixed(3)),
        state,
        formula: row?.lineage?.z_formula ?? "",
        conclusion: buildPillarConclusion(blk, z, state)
      }
    })
  }, [regime])

  const masterConclusion = useMemo(
    () => buildMasterMacroConclusion(regime?.regime?.value, regime?.regime?.state, pillarBars),
    [regime?.regime?.value, regime?.regime?.state, pillarBars]
  )

  const curveFactors = (macroQuery.data?.curve as {
    readonly factors?: {
      readonly butterfly_2s5s10s?: {
        readonly ts?: string
        readonly value_bp?: number
        readonly state?: string
        readonly y2?: number
        readonly y5?: number
        readonly y10?: number
      }
      readonly frontend_path?: {
        readonly ts?: string
        readonly spread_1y_3m_bp?: number
        readonly spread_6m_3m_bp?: number
        readonly state?: string
      }
      readonly bill_kink_3m_1m?: {
        readonly ts?: string
        readonly value_bp?: number
        readonly state?: string
      }
      readonly long_kink_20y?: {
        readonly ts?: string
        readonly value_bp?: number
        readonly state?: string
      }
    }
  } | null)?.factors ?? null

  const { nominalCurve, realAndSpreads } = useMemo(() => {
    const curve = macroQuery.data?.curve as { readonly series?: readonly CurveSeriesItem[] } | null
    const bundles = macroQuery.data?.seriesBundles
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
    const dgs3m = getSeries("FRED:DGS3MO")

    type NominalEntry = {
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

    const pushNominal = (
      out: NominalEntry[],
      sid: string,
      tenor: string,
      sourceLabel: string,
      pillarTag: string | null
    ) => {
      const s = getSeries(sid)
      if (!s || typeof s.latest?.value !== "number") return
      const lts = s.latest.ts ?? null
      out.push({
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

    const par3m = getSeries("TREASURY:PAR_3M")
    const par5y = getSeries("TREASURY:PAR_5Y")
    const nom: NominalEntry[] = []
    pushNominal(nom, "FRED:DFF", "O/N", "FRED EFFR", "Pilar A")
    pushNominal(nom, "TREASURY:PAR_1M", "1M", "US Treasury Par", "Bill")
    pushNominal(nom, "TREASURY:PAR_1_5Y", "1.5M", "US Treasury Par", null)
    if (par3m && typeof par3m.latest?.value === "number") {
      pushNominal(nom, "TREASURY:PAR_3M", "3M", "US Treasury Par", "Front-End")
    } else if (dgs3m && typeof dgs3m.latest?.value === "number") {
      pushNominal(nom, "FRED:DGS3MO", "3M", "FRED CMT", "Pilar A")
    } else if (dgs10 && t10y3m) {
      const matched3m = buildMatchedDiffPoints(dgs10.points, t10y3m.points)
      const last3m = matched3m.length > 0 ? matched3m[matched3m.length - 1] : null
      if (last3m) {
        nom.push({
          seriesId: "FRED:T10Y3M",
          tenor: "3M*",
          today: last3m[1],
          ago1m: pointNearDaysAgo(matched3m, last3m[0], 30, 12),
          ago1y: pointNearDaysAgo(matched3m, last3m[0], 365, 21),
          ts: last3m[0],
          sourceLabel: "Implied (DGS10 − T10Y3M)",
          pillarTag: "Pilar A",
          derived: true
        })
      }
    }
    pushNominal(nom, "TREASURY:PAR_6M", "6M", "US Treasury Par", "Front-End")
    pushNominal(nom, "TREASURY:PAR_1Y", "1Y", "US Treasury Par", "Front-End")
    pushNominal(nom, "FRED:DGS2", "2Y", "FRED CMT", "Pilar A")
    pushNominal(nom, "TREASURY:PAR_3Y", "3Y", "US Treasury Par", null)
    if (par5y && typeof par5y.latest?.value === "number") {
      pushNominal(nom, "TREASURY:PAR_5Y", "5Y", "US Treasury Par", "Belly")
    } else {
      pushNominal(nom, "FRED:DGS5", "5Y", "FRED CMT", "Belly")
    }
    pushNominal(nom, "TREASURY:PAR_7Y", "7Y", "US Treasury Par", null)
    pushNominal(nom, "FRED:DGS10", "10Y", "FRED CMT", "Benchmark")
    pushNominal(nom, "TREASURY:PAR_20Y", "20Y", "US Treasury Par", "20Y Kink")
    pushNominal(nom, "FRED:DGS30", "30Y", "FRED CMT", "Long End")

    type RealSpreadEntry = {
      readonly seriesId: string
      readonly label: string
      readonly kind: string
      readonly value: number
      readonly ts: string | null
      readonly sourceTag: string
      readonly derived: boolean
    }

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
    const real: RealSpreadEntry[] = []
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

    const t10y2y = getSeries("FRED:T10Y2Y")
    if (t10y2y && typeof t10y2y.latest?.value === "number") {
      real.push({
        seriesId: "FRED:T10Y2Y",
        label: "2s10s Spread",
        kind: "Spread",
        value: Number(t10y2y.latest.value.toFixed(2)),
        ts: t10y2y.latest.ts ?? null,
        sourceTag: "FRED:T10Y2Y",
        derived: false
      })
    } else if (dgs10 && dgs2) {
      const m2s10s = buildMatchedDiffPoints(dgs10.points, dgs2.points)
      const last2s10s = m2s10s.length > 0 ? m2s10s[m2s10s.length - 1] : null
      if (last2s10s) {
        real.push({
          seriesId: "FRED:DGS10",
          label: "2s10s (10Y−2Y)",
          kind: "Spread",
          value: last2s10s[1],
          ts: last2s10s[0],
          sourceTag: "DGS10−DGS2",
          derived: true
        })
      }
    }

    if (dgs30 && dgs2) {
      const m2s30s = buildMatchedDiffPoints(dgs30.points, dgs2.points)
      const last2s30s = m2s30s.length > 0 ? m2s30s[m2s30s.length - 1] : null
      if (last2s30s) {
        real.push({
          seriesId: "FRED:DGS30",
          label: "2s30s (30Y−2Y)",
          kind: "Spread",
          value: last2s30s[1],
          ts: last2s30s[0],
          sourceTag: "DGS30−DGS2",
          derived: true
        })
      }
    }

    if (dgs30 && dgs10) {
      const m10s30s = buildMatchedDiffPoints(dgs30.points, dgs10.points)
      const last10s30s = m10s30s.length > 0 ? m10s30s[m10s30s.length - 1] : null
      if (last10s30s) {
        real.push({
          seriesId: "FRED:DGS30",
          label: "10s30s (30Y−10Y)",
          kind: "Spread",
          value: last10s30s[1],
          ts: last10s30s[0],
          sourceTag: "DGS30−DGS10",
          derived: true
        })
      }
    }

    return { nominalCurve: nom, realAndSpreads: real }
  }, [macroQuery.data?.curve, macroQuery.data?.seriesBundles])

  const fedwatchMeetings = useMemo(() => {
    const fw = macroQuery.data?.fedwatch as {
      readonly meetings?: readonly {
        readonly meeting_date: string
        readonly prob_ease: number
        readonly prob_hold: number
        readonly prob_hike: number
        readonly implied_rate?: number | null
      }[]
    } | null
    if (fw?.meetings && fw.meetings.length > 0) {
      return fw.meetings.slice(0, 8).map((m) => ({
        meeting: m.meeting_date.slice(0, 10),
        ease: Number((m.prob_ease > 1 ? m.prob_ease : m.prob_ease * 100).toFixed(1)),
        hold: Number((m.prob_hold > 1 ? m.prob_hold : m.prob_hold * 100).toFixed(1)),
        hike: Number((m.prob_hike > 1 ? m.prob_hike : m.prob_hike * 100).toFixed(1)),
        impliedRate: m.implied_rate
      }))
    }
    const rawCal = macroQuery.data?.raw?.calendar ?? []
    const fwRaw = rawCal.filter((r) => {
      if (!r.subKey.startsWith("fedwatch_snapshots")) return false
      const src = String(r.payloadJson?.source ?? r.subKey.split(":")[1] ?? "")
      return src === "official" || src === "diy"
    })
    if (fwRaw.length === 0) return []
    const latestDt = fwRaw.reduce((best, r) => (r.recordTs > best ? r.recordTs : best), fwRaw[0].recordTs)
    const seen = new Set<string>()
    return fwRaw
      .filter((r) => r.recordTs === latestDt)
      .sort((a, b) => {
        const mdCmp = a.entityKey.localeCompare(b.entityKey)
        if (mdCmp !== 0) return mdCmp
        const aSrc = String(a.payloadJson?.source ?? a.subKey.split(":")[1] ?? "")
        const bSrc = String(b.payloadJson?.source ?? b.subKey.split(":")[1] ?? "")
        return (aSrc === "official" ? 0 : 1) - (bSrc === "official" ? 0 : 1)
      })
      .map((r) => {
        const p = r.payloadJson
        const e = Number(p.prob_ease ?? 0)
        const h = Number(p.prob_hold ?? 0)
        const k = Number(p.prob_hike ?? 0)
        const impliedRate = typeof p.implied_rate === "number" ? p.implied_rate : null
        return {
          meeting: r.entityKey.slice(0, 10),
          ease: Number((e > 1 ? e : e * 100).toFixed(1)),
          hold: Number((h > 1 ? h : h * 100).toFixed(1)),
          hike: Number((k > 1 ? k : k * 100).toFixed(1)),
          impliedRate
        }
      })
      .filter((m) => !(m.impliedRate === null && m.ease === 0 && m.hold === 0 && m.hike === 0))
      .filter((m) => {
        if (seen.has(m.meeting)) return false
        seen.add(m.meeting)
        return true
      })
      .slice(0, 8)
  }, [macroQuery.data?.fedwatch, macroQuery.data?.raw?.calendar])

  const { liquiditySeries, liquidityHistory, liquidityLatest } = useMemo(() => {
    const liq = macroQuery.data?.liquidity as {
      readonly series?: readonly {
        readonly series_id?: string
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
        readonly points?: readonly (readonly [string, number])[]
      }[]
      readonly history?: readonly {
        readonly ts: string
        readonly walcl_b: number
        readonly tga_b: number
        readonly rrp_b: number
        readonly net_liquidity_b: number
      }[]
      readonly latest?: {
        readonly ts: string
        readonly walcl_b: number
        readonly tga_b: number
        readonly rrp_b: number
        readonly net_liquidity_b: number
      } | null
    } | null
    const ser = (liq?.series ?? []).filter((s) => typeof s.latest?.value === "number")
    if (liq?.history && liq.history.length > 0) {
      return {
        liquiditySeries: ser,
        liquidityHistory: [...liq.history],
        liquidityLatest: liq.latest ?? liq.history[liq.history.length - 1]
      }
    }
    const walcl = ser.find((s) => s.series_id === "FRED:WALCL")?.points ?? []
    const tga = ser.find((s) => s.series_id === "FISCAL:TGA_DAILY")?.points ?? []
    const rrp = ser.find((s) => s.series_id === "FRED:RRPONTSYD")?.points ?? []
    const lastTga = tga.length > 0 ? tga[tga.length - 1][1] / 1000 : 0
    const lastRrp = rrp.length > 0 ? rrp[rrp.length - 1][1] : 0
    const derived = walcl.map(([ts, val]) => {
      const wB = Number((val / 1000).toFixed(1))
      return {
        ts,
        walcl_b: wB,
        tga_b: Number(lastTga.toFixed(1)),
        rrp_b: Number(lastRrp.toFixed(1)),
        net_liquidity_b: Number((wB - lastTga - lastRrp).toFixed(1))
      }
    })
    return {
      liquiditySeries: ser,
      liquidityHistory: derived,
      liquidityLatest: derived.length > 0 ? derived[derived.length - 1] : null
    }
  }, [macroQuery.data?.liquidity])

  const { volCurve, volRatio } = useMemo(() => {
    const vt = macroQuery.data?.volterm as {
      readonly ratio?: { readonly ratio?: number; readonly state?: string } | null
      readonly series?: readonly {
        readonly series_id?: string
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
      }[]
    } | null
    const order: Record<string, { readonly label: string; readonly idx: number }> = {
      "CBOE:VIX9D": { label: "VIX9D (9d)", idx: 1 },
      "FRED:VIXCLS": { label: "VIX (30d)", idx: 2 },
      "FRED:VXVCLS": { label: "VIX3M (90d)", idx: 3 },
      "CBOE:VIX6M": { label: "VIX6M (180d)", idx: 4 }
    }
    const pts = (vt?.series ?? [])
      .filter((s) => typeof s.latest?.value === "number" && s.series_id && order[String(s.series_id)] !== undefined)
      .map((s) => {
        const sid = String(s.series_id)
        const m = order[sid]
        return {
          seriesId: sid,
          tenor: m.label,
          value: Number((s.latest?.value ?? 0).toFixed(2)),
          ts: s.latest?.ts ?? null,
          idx: m.idx
        }
      })
      .sort((a, b) => a.idx - b.idx)

    const v9 = pts.find((p) => p.seriesId === "CBOE:VIX9D")?.value
    const vx = pts.find((p) => p.seriesId === "FRED:VIXCLS")?.value
    const computedRatio =
      vt?.ratio?.ratio ?? (v9 && vx && vx > 0 ? Number((v9 / vx).toFixed(3)) : null)
    const computedState =
      vt?.ratio?.state ??
      (computedRatio !== null
        ? computedRatio >= 1
          ? "BACKWARDATION"
          : computedRatio < 0.75
            ? "STEEP_CONTANGO"
            : "NORMAL"
        : null)
    return { volCurve: pts, volRatio: { ratio: computedRatio, state: computedState } }
  }, [macroQuery.data?.volterm])

  const quadrantPoints = useMemo(() => {
    const trail = regime?.quadrant?.trail_12m ?? []
    if (trail.length > 0) {
      return trail.map((t) => ({
        label: t.ym,
        x: Number(t.growth_z.toFixed(2)),
        y: Number(t.inflation_heat.toFixed(2)),
        quadrant: t.quadrant
      }))
    }
    const d = pillarBars.find((p) => p.block === "D")?.z ?? 0
    const c = pillarBars.find((p) => p.block === "C")?.z ?? 0
    return [{ label: "Current", x: Number(d.toFixed(2)), y: Number((-c).toFixed(2)), quadrant: "CURRENT" }]
  }, [regime?.quadrant, pillarBars])

  const enrichedSeries = useMemo(() => {
    const list = macroQuery.data?.seriesMeta ?? []
    return list.map((s) => {
      const m = (s.metaJson ?? {}) as Record<string, unknown>
      const latestTs = typeof m.latest_ts === "string" ? m.latest_ts : null
      const latestVal = typeof m.latest_value === "number" ? m.latest_value : null
      const obsCount = typeof m.obs_count === "number" ? m.obs_count : null
      const ageDays = calcAgeDays(latestTs)
      const maxAge = FREQ_MAX_AGE_DAYS[s.freq] ?? 90
      const freshStatus: "FRESH" | "STALE" | "EMPTY" =
        !latestTs || obsCount === 0 ? "EMPTY" : ageDays !== null && ageDays > maxAge ? "STALE" : "FRESH"
      return { ...s, latestTs, latestVal, obsCount, ageDays, freshStatus }
    })
  }, [macroQuery.data?.seriesMeta])

  const seriesStatusCounts = useMemo(() => {
    let fresh = 0
    let stale = 0
    let empty = 0
    for (const s of enrichedSeries) {
      if (s.freshStatus === "FRESH") fresh += 1
      else if (s.freshStatus === "STALE") stale += 1
      else empty += 1
    }
    return { all: enrichedSeries.length, fresh, stale, empty }
  }, [enrichedSeries])

  const filteredSeries = useMemo(() => {
    const q = seriesSearch.trim().toLowerCase()
    return enrichedSeries.filter((s) => {
      if (blockFilter !== "ALL" && s.block !== blockFilter) return false
      if (statusFilter === "FRESH" && s.freshStatus !== "FRESH") return false
      if (statusFilter === "STALE" && s.freshStatus !== "STALE") return false
      if (statusFilter === "EMPTY" && s.freshStatus !== "EMPTY") return false
      if (!q) return true
      return s.seriesId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    })
  }, [enrichedSeries, blockFilter, statusFilter, seriesSearch])

  const activeIdx = CHAPTERS.findIndex((c) => c.id === chapter)
  const prevChapter = activeIdx > 0 ? CHAPTERS[activeIdx - 1] : null
  const nextChapter = activeIdx < CHAPTERS.length - 1 ? CHAPTERS[activeIdx + 1] : null
  const activeChapterMeta = CHAPTERS[activeIdx]

  const latest10YEntry = nominalCurve.find((c) => c.tenor === "10Y") ?? null
  const latest10Y = latest10YEntry?.today ?? null
  const latest10YTs = latest10YEntry?.ts ?? null
  const latestReal10YEntry = realAndSpreads.find((c) => c.seriesId === "FRED:DFII10") ?? null
  const latestReal10Y = latestReal10YEntry?.value ?? null
  const latestReal10YTs = latestReal10YEntry?.ts ?? null
  const netLiqCheck = regime?.identity_checks?.find((c) => c.id === "net_liquidity") ?? null
  const latestNetLiq = liquidityLatest?.net_liquidity_b ?? netLiqCheck?.value ?? null
  const latestNetLiqTs = liquidityLatest?.ts ?? netLiqCheck?.as_of ?? null
  const latestHyOasEntry = macroQuery.data?.seriesBundles?.["FRED:BAMLH0A0HYM2"]?.latest ?? null
  const latestHyOas = latestHyOasEntry?.value ?? null
  const latestHyOasTs = latestHyOasEntry?.ts ?? null
  const freshness = regime?.freshness_summary ?? null

  return (
    <div className="space-y-4">
      <MorningDigestStrip
        digest={macroQuery.data?.morningDigest ?? null}
        isId={isId}
        activeSymbol={activeSymbol}
        onSelectAsset={(sym) => {
          setActiveSymbol(sym)
          setWorkspace("IMPACT")
        }}
        openGlossary={openGlossary}
        defaultOpen
      />

      <Card className="p-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "ALUR BERPIKIR MAKRO TOP-DOWN (6 LANGKAH)" : "TOP-DOWN MACRO THINKING FLOW (6 CHAPTERS)"}
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {isId
                ? "Baca berurutan dari Langkah 1 → 6 untuk memahami arah pasar besar secara utuh, atau lompat langsung ke bab yang dibutuhkan."
                : "Read sequentially from Step 1 → 6 for a complete top-down macro view, or jump directly to any chapter."}
            </p>
          </div>
          {macroQuery.isError && (
            <Button variant="destructive" size="xs" onClick={() => macroQuery.refetch()}>
              {isId ? "Gagal memuat · Coba Lagi" : "Load failed · Retry"}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3 xl:grid-cols-6">
          {CHAPTERS.map((ch) => {
            const Icon = ch.icon
            const active = chapter === ch.id
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChapter(ch.id)}
                className={cn(
                  "flex cursor-pointer flex-col items-start rounded-[4px] border p-2.5 text-left transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]"
                    : "border-border bg-secondary/70 hover:border-[var(--border-strong)]"
                )}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                    0{ch.step}
                  </span>
                  <Icon
                    size={14}
                    className={active ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"}
                  />
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {isId ? ch.titleId : ch.titleEn}
                </div>
                <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[var(--ink-muted)]">
                  {isId ? ch.questionId : ch.questionEn}
                </div>
              </button>
            )
          })}
        </div>
      </Card>

      {macroQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <BlurFade key={chapter}>
          {chapter === "verdict" && (
            <div className="space-y-4">
              {freshness?.is_stale && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)] px-3.5 py-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <WarningCircle size={16} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
                    <div className="leading-relaxed text-foreground">
                      <span className="font-semibold">
                        {isId ? "Peringatan Kesegaran Data: " : "Data Freshness Notice: "}
                      </span>
                      {isId
                        ? `Observasi makro harian terakhir di database ini bertanggal ${freshness.core_macro_latest_ts ?? "—"} (${freshness.core_macro_age_days ?? "?"} hari lalu) · ${freshness.stale_domains ?? 0} domain basi, ${freshness.empty_domains ?? 0} domain kosong.`
                        : `Latest daily macro observation in this database is ${freshness.core_macro_latest_ts ?? "—"} (${freshness.core_macro_age_days ?? "?"} days old) · ${freshness.stale_domains ?? 0} stale, ${freshness.empty_domains ?? 0} empty domains.`}
                    </div>
                  </div>
                  <Button variant="outline" size="xs" onClick={() => setWorkspace("AUDIT")}>
                    {isId ? "Lihat Audit Lengkap" : "Open Full Audit"}
                    <ArrowRight size={11} />
                  </Button>
                </div>
              )}

              <MacroDailyPulsePanel
                policy={
                  ((macroQuery.data?.deepBundles as Record<string, unknown> | null | undefined)
                    ?.daily_policy_pulse as Parameters<typeof MacroDailyPulsePanel>[0]["policy"]) ??
                  null
                }
                liquidity={
                  ((macroQuery.data?.deepBundles as Record<string, unknown> | null | undefined)
                    ?.daily_liquidity_pulse as Parameters<typeof MacroDailyPulsePanel>[0]["liquidity"]) ??
                  null
                }
                isId={isId}
                openGlossary={openGlossary}
              />

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Regime Score</span>
                    <button
                      type="button"
                      onClick={() => openGlossary("regime_score")}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                      aria-label="Glossary Regime Score"
                    >
                      <BookOpen size={13} />
                    </button>
                  </div>
                  <div className="mt-1 text-xl font-semibold text-[var(--accent-phi)]">
                    {typeof regime?.regime?.value === "number" ? (
                      <NumberTicker value={regime.regime.value} decimalPlaces={3} signed />
                    ) : (
                      "—"
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
                    <Badge variant="phi">{regime?.regime?.state ?? "—"}</Badge>
                    <button
                      type="button"
                      onClick={() => openPillarProvenance("A")}
                      className="font-mono-num inline-flex cursor-pointer items-center gap-0.5 text-[10px] whitespace-nowrap text-[var(--accent-phi)] hover:underline"
                    >
                      <GitBranch size={10} />
                      {freshness?.core_macro_latest_ts ?? regime?.regime?.ts?.slice(0, 10) ?? "L1→L4"}
                    </button>
                  </div>
                </Card>

                <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Dalio Quadrant</span>
                    <button
                      type="button"
                      onClick={() => openGlossary("dalio_quadrant")}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                      aria-label="Glossary Dalio Quadrant"
                    >
                      <BookOpen size={13} />
                    </button>
                  </div>
                  <div className="font-mono-num mt-1 truncate text-base font-semibold text-foreground">
                    {regime?.quadrant?.current ?? "—"}
                  </div>
                  <div className="font-mono-num mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => openPillarProvenance("D")}
                      className="cursor-pointer text-[var(--ink-muted)] hover:text-[var(--accent-phi)] hover:underline"
                    >
                      G:{formatSigned(regime?.quadrant?.growth_z, 2)}
                    </button>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <button
                      type="button"
                      onClick={() => openPillarProvenance("C")}
                      className="cursor-pointer text-[var(--ink-muted)] hover:text-[var(--accent-phi)] hover:underline"
                    >
                      H:{formatSigned(regime?.quadrant?.inflation_heat, 2)}
                    </button>
                  </div>
                </Card>

                <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">US 10Y Nominal</span>
                    <button
                      type="button"
                      onClick={() => openGlossary("us10y_nominal")}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                      aria-label="Glossary US 10Y Nominal"
                    >
                      <BookOpen size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance("FRED:DGS10")}
                    className="mt-1 block w-full cursor-pointer text-left"
                  >
                    <div className="text-xl font-semibold text-foreground">
                      {latest10Y !== null ? <NumberTicker value={latest10Y} decimalPlaces={2} suffix="%" /> : "—"}
                    </div>
                    <div className="font-mono-num mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                      <span className="truncate">FRED:DGS10</span>
                      <span className="whitespace-nowrap text-[var(--accent-phi)]">{latest10YTs ?? "—"}</span>
                    </div>
                  </button>
                </Card>

                <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">US 10Y Real (TIPS)</span>
                    <button
                      type="button"
                      onClick={() => openGlossary("us10y_real")}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                      aria-label="Glossary US 10Y Real TIPS"
                    >
                      <BookOpen size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance("FRED:DFII10")}
                    className="mt-1 block w-full cursor-pointer text-left"
                  >
                    <div className="text-xl font-semibold text-foreground">
                      {latestReal10Y !== null ? (
                        <NumberTicker value={latestReal10Y} decimalPlaces={2} suffix="%" />
                      ) : (
                        "—"
                      )}
                    </div>
                    <div className="font-mono-num mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                      <span className="truncate">FRED:DFII10</span>
                      <span className="whitespace-nowrap text-[var(--accent-phi)]">{latestReal10YTs ?? "—"}</span>
                    </div>
                  </button>
                </Card>

                <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Fed Net Liquidity</span>
                    <button
                      type="button"
                      onClick={() => openGlossary("net_liquidity")}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                      aria-label="Glossary Fed Net Liquidity"
                    >
                      <BookOpen size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPillarProvenance("E")}
                    className="mt-1 block w-full cursor-pointer text-left"
                  >
                    <div className="text-xl font-semibold text-foreground">
                      {latestNetLiq !== null ? (
                        <NumberTicker value={latestNetLiq} decimalPlaces={0} prefix="$" suffix="B" />
                      ) : (
                        "—"
                      )}
                    </div>
                    <div className="font-mono-num mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                      <span className="truncate">WALCL−TGA−RRP</span>
                      <span className="whitespace-nowrap text-[var(--accent-phi)]">{latestNetLiqTs ?? "—"}</span>
                    </div>
                  </button>
                </Card>

                <Card className="p-3 transition-colors hover:border-[var(--accent-phi)]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">HY Credit OAS</span>
                    <button
                      type="button"
                      onClick={() => openGlossary("hy_credit_oas")}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
                      aria-label="Glossary HY Credit OAS"
                    >
                      <BookOpen size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSeriesProvenance("FRED:BAMLH0A0HYM2")}
                    className="mt-1 block w-full cursor-pointer text-left"
                  >
                    <div className="text-xl font-semibold text-foreground">
                      {latestHyOas !== null ? <NumberTicker value={latestHyOas} decimalPlaces={2} suffix="%" /> : "—"}
                    </div>
                    <div className="font-mono-num mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                      <span className="truncate">ICE BofA HY</span>
                      <span className="whitespace-nowrap text-[var(--accent-phi)]">{latestHyOasTs ?? "—"}</span>
                    </div>
                  </button>
                </Card>
              </div>

              <FunnelPanel
                title={
                  isId
                    ? "Spektrum Lengkap Kurva Yield AS (O/N s.d. 30Y · Nominal, TIPS, Breakeven & Spread)"
                    : "Complete US Treasury Yield Spectrum (O/N to 30Y · Nominal, TIPS, Breakevens & Spreads)"
                }
                stage="LOCAL"
                glossaryKey="yield_curve"
                beginnerSummary={
                  isId
                    ? "Bukan hanya 10Y: seluruh tenor Treasury yang tersedia di database tampil terbuka dan dapat dibaca cepat. Pilar A memakai EFFR, 2Y & 10Y−3M; Pilar B memakai 10Y TIPS & ACM 10Y. Klik kotak mana saja untuk audit L1→L4."
                    : "Not just 10Y: every Treasury maturity stored in the database is exposed for fast scanning. Pillar A uses EFFR, 2Y & 10Y−3M; Pillar B uses 10Y TIPS & ACM 10Y. Click any tile for L1→L4 provenance."
                }
                headerRight={
                  <Button variant="ghost" size="xs" className="text-[var(--accent-phi)]" onClick={() => setChapter("rates")}>
                    {isId ? "Buka Bab Kurva & Bunga" : "Open Rates Chapter"}
                    <ArrowRight size={11} />
                  </Button>
                }
              >
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-7">
                    {nominalCurve.map((c) => {
                      const deltaBp = c.ago1m !== null ? Math.round((c.today - c.ago1m) * 100) : null
                      return (
                        <button
                          key={`${c.tenor}-${c.seriesId}`}
                          type="button"
                          onClick={() => openSeriesProvenance(c.seriesId)}
                          className="min-w-0 cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                              {c.tenor}
                            </span>
                            {c.pillarTag && (
                              <span className="font-mono-num truncate rounded-[2px] bg-background/70 px-1 text-[9px] text-[var(--ink-secondary)]">
                                {c.pillarTag}
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                            {c.today.toFixed(2)}%
                          </div>
                          <div className="font-mono-num flex items-center justify-between gap-1 text-[9px] text-[var(--ink-muted)]">
                            <span className="whitespace-nowrap">{c.ts ?? "—"}</span>
                            {deltaBp !== null && (
                              <span
                                className="whitespace-nowrap"
                                style={{
                                  color:
                                    deltaBp > 0
                                      ? "var(--semantic-loss)"
                                      : deltaBp < 0
                                        ? "var(--semantic-profit)"
                                        : "var(--ink-muted)"
                                }}
                              >
                                {deltaBp >= 0 ? `+${deltaBp}` : deltaBp}bp
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {realAndSpreads.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                      {realAndSpreads.map((r) => (
                        <button
                          key={`${r.label}-${r.seriesId}`}
                          type="button"
                          onClick={() => openSeriesProvenance(r.seriesId)}
                          className="flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-border/80 bg-secondary/60 px-2.5 py-1.5 text-left transition-colors hover:border-[var(--accent-phi)]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[10px] font-medium text-[var(--ink-secondary)]">
                              {r.label}
                            </div>
                            <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                              {r.sourceTag} · {r.ts ?? "—"}
                            </div>
                          </div>
                          <span
                            className="font-mono-num shrink-0 text-xs font-semibold"
                            style={{
                              color:
                                r.kind === "Spread"
                                  ? r.value >= 0
                                    ? "var(--semantic-profit)"
                                    : "var(--semantic-loss)"
                                  : "var(--ink-primary)"
                            }}
                          >
                            {r.kind === "Spread" && r.value > 0 ? `+${r.value.toFixed(2)}%` : `${r.value.toFixed(2)}%`}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {curveFactors && (
                    <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2 xl:grid-cols-4">
                      {curveFactors.butterfly_2s5s10s && (
                        <button
                          type="button"
                          onClick={() => openGlossary("curve_factors")}
                          className="min-w-0 cursor-pointer rounded-[4px] border border-[var(--accent-phi)]/30 bg-background/60 p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-[9px] font-semibold text-[var(--accent-phi)] uppercase">
                              Curvature · 2s5s10s Belly
                            </span>
                            <Badge variant="outline" className="text-[9px]">
                              {curveFactors.butterfly_2s5s10s.state ?? "—"}
                            </Badge>
                          </div>
                          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                            {typeof curveFactors.butterfly_2s5s10s.value_bp === "number"
                              ? `${curveFactors.butterfly_2s5s10s.value_bp >= 0 ? "+" : ""}${curveFactors.butterfly_2s5s10s.value_bp.toFixed(1)} bp`
                              : "—"}
                          </div>
                          <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                            2×5Y − (2Y+10Y) · {curveFactors.butterfly_2s5s10s.ts ?? "—"}
                          </div>
                        </button>
                      )}
                      {curveFactors.frontend_path && (
                        <button
                          type="button"
                          onClick={() => openGlossary("curve_factors")}
                          className="min-w-0 cursor-pointer rounded-[4px] border border-[var(--accent-phi)]/30 bg-background/60 p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-[9px] font-semibold text-[var(--accent-phi)] uppercase">
                              Front-End · 1Y−3M Path
                            </span>
                            <Badge variant="outline" className="text-[9px]">
                              {curveFactors.frontend_path.state ?? "—"}
                            </Badge>
                          </div>
                          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                            {typeof curveFactors.frontend_path.spread_1y_3m_bp === "number"
                              ? `${curveFactors.frontend_path.spread_1y_3m_bp >= 0 ? "+" : ""}${curveFactors.frontend_path.spread_1y_3m_bp.toFixed(1)} bp`
                              : "—"}
                          </div>
                          <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                            6M−3M{" "}
                            {typeof curveFactors.frontend_path.spread_6m_3m_bp === "number"
                              ? `${curveFactors.frontend_path.spread_6m_3m_bp >= 0 ? "+" : ""}${curveFactors.frontend_path.spread_6m_3m_bp.toFixed(0)}bp`
                              : "—"}{" "}
                            · {curveFactors.frontend_path.ts ?? "—"}
                          </div>
                        </button>
                      )}
                      {curveFactors.bill_kink_3m_1m && (
                        <button
                          type="button"
                          onClick={() => openGlossary("curve_factors")}
                          className="min-w-0 cursor-pointer rounded-[4px] border border-border bg-background/60 p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                              T-Bill Kink · 3M−1M
                            </span>
                            <Badge variant="outline" className="text-[9px]">
                              {curveFactors.bill_kink_3m_1m.state ?? "—"}
                            </Badge>
                          </div>
                          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                            {typeof curveFactors.bill_kink_3m_1m.value_bp === "number"
                              ? `${curveFactors.bill_kink_3m_1m.value_bp >= 0 ? "+" : ""}${curveFactors.bill_kink_3m_1m.value_bp.toFixed(1)} bp`
                              : "—"}
                          </div>
                          <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                            Bill/Debt-Ceiling Check · {curveFactors.bill_kink_3m_1m.ts ?? "—"}
                          </div>
                        </button>
                      )}
                      {curveFactors.long_kink_20y && (
                        <button
                          type="button"
                          onClick={() => openGlossary("curve_factors")}
                          className="min-w-0 cursor-pointer rounded-[4px] border border-border bg-background/60 p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                              Long-End · 20Y Kink
                            </span>
                            <Badge variant="outline" className="text-[9px]">
                              {curveFactors.long_kink_20y.state ?? "—"}
                            </Badge>
                          </div>
                          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                            {typeof curveFactors.long_kink_20y.value_bp === "number"
                              ? `${curveFactors.long_kink_20y.value_bp >= 0 ? "+" : ""}${curveFactors.long_kink_20y.value_bp.toFixed(1)} bp`
                              : "—"}
                          </div>
                          <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                            20Y − avg(10Y,30Y) · {curveFactors.long_kink_20y.ts ?? "—"}
                          </div>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </FunnelPanel>

              <FunnelPanel
                title={
                  isId
                    ? `Kesimpulan Utama 6 Pilar Makro — ${masterConclusion.badgeId}`
                    : `Master 6-Pillar Macro Verdict — ${masterConclusion.badgeEn}`
                }
                stage="MAIN"
                glossaryKey="regime_score"
                asOfUtc={macroQuery.data?.asOfUtc}
                beginnerSummary={isId ? masterConclusion.summaryId : masterConclusion.summaryEn}
                highlightBeam
              >
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary p-3 text-xs lg:col-span-4">
                    <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-profit)] uppercase">
                      ▲ {isId ? "Pilar Penopang (Tailwind)" : "Supporting Pillars (Tailwinds)"}
                    </div>
                    {masterConclusion.tailwinds.length > 0 ? (
                      <ul className="font-mono-num space-y-1 text-[11px]">
                        {masterConclusion.tailwinds.map((t) => (
                          <li key={t}>• {t}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="text-[var(--ink-muted)]">
                        {isId ? "Belum ada pilar pendorong kuat (> +0.35)." : "No strong positive pillar (> +0.35)."}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary p-3 text-xs lg:col-span-4">
                    <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-loss)] uppercase">
                      ▼ {isId ? "Pilar Penghambat (Headwind)" : "Dragging Pillars (Headwinds)"}
                    </div>
                    {masterConclusion.headwinds.length > 0 ? (
                      <ul className="font-mono-num space-y-1 text-[11px]">
                        {masterConclusion.headwinds.map((h) => (
                          <li key={h}>• {h}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="text-[var(--ink-muted)]">
                        {isId ? "Tidak ada pilar penekan berat (< −0.35)." : "No heavy dragging pillar (< −0.35)."}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary p-3 text-xs lg:col-span-4">
                    <div className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                      ◆ {isId ? "Implikasi Praktis Untuk Trader" : "Practical Positioning Implication"}
                    </div>
                    <p className="leading-relaxed text-[var(--ink-secondary)]">
                      {isId ? masterConclusion.allocationId : masterConclusion.allocationEn}
                    </p>
                  </div>
                </div>

                {regime?.identity_checks && regime.identity_checks.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
                    {regime.identity_checks.map((chk) => {
                      const gKey = chk.glossary_key ?? IDENTITY_GLOSSARY_FALLBACK[chk.id]
                      const fallbackSids = IDENTITY_SERIES_FALLBACK[chk.id] ?? []
                      const comps = chk.components ?? []
                      return (
                        <div
                          key={chk.id}
                          className="flex flex-col justify-between gap-2 rounded-[4px] border border-border bg-secondary p-3 text-[11px] transition-colors hover:border-[var(--border-strong)]"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-start gap-1.5">
                                {chk.status === "OK" ? (
                                  <CheckCircle size={15} className="mt-0.5 shrink-0 text-[var(--semantic-profit)]" />
                                ) : (
                                  <WarningCircle size={15} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
                                )}
                                <span className="leading-snug font-semibold text-foreground">{chk.label}</span>
                              </div>
                              {gKey && (
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  className="shrink-0 text-[var(--accent-phi)]"
                                  onClick={() => openGlossary(gKey)}
                                  aria-label={`Glossary ${chk.label}`}
                                >
                                  <BookOpen size={13} />
                                </Button>
                              )}
                            </div>

                            <div className="font-mono-num text-[10px] leading-relaxed break-words text-[var(--ink-secondary)]">
                              {chk.detail}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1 pt-1">
                            {comps.length > 0
                              ? comps.map((c) => {
                                  const numTxt =
                                    c.unit === "$B"
                                      ? `$${c.value}B`
                                      : c.unit === "pp"
                                        ? `${c.value > 0 ? `+${c.value}` : c.value} pp`
                                        : c.signed && c.value > 0
                                          ? `+${c.value}${c.unit}`
                                          : `${c.value}${c.unit}`
                                  return (
                                    <button
                                      key={`${chk.id}-${c.series_id}-${c.label}`}
                                      type="button"
                                      onClick={() => openSeriesProvenance(c.series_id)}
                                      className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
                                      title={`${c.series_id} · ${c.ts}`}
                                    >
                                      <span>{c.label}</span>
                                      <span className="font-semibold text-foreground">{numTxt}</span>
                                      <span className="text-[9px] text-[var(--ink-muted)]">{c.ts}</span>
                                    </button>
                                  )
                                })
                              : (chk.series_ids ?? fallbackSids).map((sid) => (
                                  <button
                                    key={`${chk.id}-${sid}`}
                                    type="button"
                                    onClick={() => openSeriesProvenance(sid)}
                                    className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
                                  >
                                    <GitBranch size={9} />
                                    {sid}
                                  </button>
                                ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </FunnelPanel>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <FunnelPanel
                    title={isId ? "Kontribusi 6 Pilar (Z-Score)" : "6-Pillar Breakdown (Z-Score)"}
                    stage="MAIN"
                    glossaryKey="regime_score"
                    beginnerSummary={
                      isId
                        ? "Hijau mendorong RISK-ON; merah menarik ke RISK-OFF."
                        : "Green pushes RISK-ON; red pulls RISK-OFF."
                    }
                  >
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={pillarBars} layout="vertical" margin={{ left: 4, right: 16 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis type="number" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                          <YAxis type="category" dataKey="block" tick={{ fill: "var(--ink-primary)", fontSize: 11 }} width={24} />
                          <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                          <ReferenceLine x={0} stroke="var(--border-strong)" />
                          <Bar dataKey="z" name="Pillar Z-Score" radius={[2, 2, 2, 2]} isAnimationActive={false}>
                            {pillarBars.map((entry) => (
                              <Cell
                                key={entry.block}
                                fill={entry.z >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </FunnelPanel>
                </div>

                <div className="lg:col-span-4">
                  <FunnelPanel
                    title={isId ? "Tren Historis Regime Score" : "Historical Regime Timeline"}
                    stage="MAIN"
                    glossaryKey="regime_score"
                    beginnerSummary={
                      isId
                        ? "Melihat apakah kompas makro sedang membaik atau memburuk selama 12 bulan terakhir."
                        : "Tracks multi-month regime trajectory across +0.5 / −0.5 bands."
                    }
                  >
                    {regime?.history && regime.history.length > 1 ? (
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={[...regime.history]} margin={{ left: 0, right: 12 }}>
                            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                            <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={28} />
                            <YAxis domain={[-2, 2]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                            <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                            <ReferenceLine y={0.5} stroke="var(--semantic-profit)" strokeDasharray="3 3" />
                            <ReferenceLine y={0} stroke="var(--border-strong)" />
                            <ReferenceLine y={-0.5} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                            <Area
                              type="monotone"
                              dataKey="regime_score"
                              name="Regime Score"
                              stroke="#d4b26a"
                              fill="rgba(212, 178, 106, 0.16)"
                              strokeWidth={2}
                              connectNulls
                             isAnimationActive={false}/>
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                        Awaiting regime history
                      </div>
                    )}
                  </FunnelPanel>
                </div>

                <div className="lg:col-span-4">
                  <FunnelPanel
                    title={`Dalio 2×2 (${regime?.quadrant?.current ?? "LIVE"})`}
                    stage="MAIN"
                    glossaryKey="dalio_quadrant"
                    beginnerSummary={
                      isId
                        ? "Kanan-Bawah = Goldilocks; Kanan-Atas = Reflation; Kiri-Atas = Stagflation; Kiri-Bawah = Deflation."
                        : "Bottom-Right = Goldilocks; Top-Right = Reflation; Top-Left = Stagflation; Bottom-Left = Deflation."
                    }
                  >
                    <div className="relative h-56 w-full">
                      <div className="pointer-events-none absolute top-2 left-11 z-10 text-[9px] font-semibold tracking-wider text-rose-400/75 uppercase">
                        STAGFLATION
                      </div>
                      <div className="pointer-events-none absolute top-2 right-5 z-10 text-[9px] font-semibold tracking-wider text-amber-400/75 uppercase">
                        REFLATION
                      </div>
                      <div className="pointer-events-none absolute bottom-7 left-11 z-10 text-[9px] font-semibold tracking-wider text-sky-400/75 uppercase">
                        DEFLATION
                      </div>
                      <div className="pointer-events-none absolute right-5 bottom-7 z-10 text-[9px] font-semibold tracking-wider text-emerald-400/75 uppercase">
                        GOLDILOCKS
                      </div>
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ left: 4, right: 14, top: 8, bottom: 8 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis
                            type="number"
                            dataKey="x"
                            name="Growth Z"
                            domain={[-2.5, 2.5]}
                            ticks={[-2, -1, 0, 1, 2]}
                            tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                            label={{ value: "Growth Z →", position: "insideBottomRight", offset: -2, fill: "var(--ink-muted)", fontSize: 9 }}
                          />
                          <YAxis
                            type="number"
                            dataKey="y"
                            name="Infl Heat"
                            domain={[-2.5, 2.5]}
                            ticks={[-2, -1, 0, 1, 2]}
                            tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                            width={34}
                            label={{ value: "Infl ↑", position: "insideTopLeft", offset: 4, fill: "var(--ink-muted)", fontSize: 9 }}
                          />
                          <ReferenceLine x={0} stroke="var(--border-strong)" />
                          <ReferenceLine y={0} stroke="var(--border-strong)" />
                          <Tooltip
                            cursor={RECHARTS_LINE_CURSOR}
                            content={({ active, payload }) => {
                              if (!active || !payload || payload.length === 0) return null
                              const d = payload[0]?.payload as (typeof quadrantPoints)[number] | undefined
                              if (!d) return null
                              return (
                                <ChartTooltip
                                  active
                                  label={`${d.label} · ${d.quadrant}`}
                                  payload={[
                                    { name: "Growth Z (D · CFNAI+Sahm+Claims)", value: d.x, color: "#34d399" },
                                    { name: "Inflation Heat (Signed Core PCE/MCT/Trim)", value: d.y, color: "#f87171" }
                                  ]}
                                />
                              )
                            }}
                          />
                          <Scatter
                            name="12M Trail"
                            data={quadrantPoints}
                            fill="#d4b26a"
                            line={{ stroke: "var(--accent-phi)", strokeWidth: 1.5 }}
                            isAnimationActive={false}
                            shape={(props: { cx?: number; cy?: number; index?: number }) => {
                              const cx = Number(props.cx ?? 0)
                              const cy = Number(props.cy ?? 0)
                              const isLatest = Number(props.index ?? -1) === quadrantPoints.length - 1
                              return (
                                <g>
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r={isLatest ? 6 : 3.5}
                                    fill="#d4b26a"
                                    fillOpacity={isLatest ? 1 : 0.5}
                                    stroke={isLatest ? "#fff7d6" : "none"}
                                    strokeWidth={isLatest ? 1.5 : 0}
                                  />
                                  {isLatest && (
                                    <text
                                      x={cx}
                                      y={cy - 9}
                                      textAnchor="middle"
                                      fill="#fff7d6"
                                      fontSize={9}
                                      fontWeight={700}
                                    >
                                      NOW
                                    </text>
                                  )}
                                </g>
                              )
                            }}
                          />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </FunnelPanel>
                </div>
              </div>

              <FunnelPanel
                title={isId ? "Detail 4 Status Dalio Quadrant (Pertumbuhan × Inflasi)" : "Dalio Quadrant 4-Regime Breakdown"}
                stage="MAIN"
                glossaryKey="dalio_quadrant"
                beginnerSummary={
                  isId
                    ? "Posisi aktif saat ini ditandai highlight emas. Susunan kotak mengikuti letak kuadran pada grafik Dalio 2×2 di atas."
                    : "The active regime is highlighted in gold. Card layout mirrors the 2×2 scatter coordinates above."
                }
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {DALIO_QUADRANTS.map((q) => {
                    const currentLower = (regime?.quadrant?.current ?? "").toLowerCase()
                    const isActive = q.matchKeys.some((k) => currentLower.includes(k))
                    return (
                      <div
                        key={q.id}
                        className={cn(
                          "space-y-2 rounded-[4px] border p-3 text-xs transition-colors",
                          isActive
                            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/40"
                            : "border-border bg-secondary"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {isId ? q.titleId : q.titleEn}
                            </span>
                            {isActive && (
                              <Badge variant="phi">
                                {isId ? "STATUS AKTIF" : "ACTIVE"}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline">{isId ? q.positionId : q.positionEn}</Badge>
                            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              {q.axes}
                            </span>
                          </div>
                        </div>
                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? q.macroId : q.macroEn}
                        </p>
                        <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                          <span className="font-semibold text-foreground">
                            {isId ? "Respons Bank Sentral: " : "Central Bank Bias: "}
                          </span>
                          {isId ? q.policyId : q.policyEn}
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 pt-1 text-[11px] sm:grid-cols-2">
                          <div className="rounded-[3px] border border-border/60 bg-background/40 px-2 py-1.5">
                            <div className="font-mono-num text-[9px] font-semibold text-[var(--semantic-profit)] uppercase">
                              ▲ Tailwind
                            </div>
                            <div className="mt-0.5 text-[var(--ink-secondary)]">{q.tailwinds}</div>
                          </div>
                          <div className="rounded-[3px] border border-border/60 bg-background/40 px-2 py-1.5">
                            <div className="font-mono-num text-[9px] font-semibold text-[var(--semantic-loss)] uppercase">
                              ▼ Headwind
                            </div>
                            <div className="mt-0.5 text-[var(--ink-secondary)]">{q.headwinds}</div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </FunnelPanel>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {pillarBars.map((p) => {
                  const meta = PILLAR_LABELS[p.block]
                  const zColor = p.z >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
                  return (
                    <FunnelPanel
                      key={p.block}
                      title={isId ? meta.id : meta.en}
                      stage="LOCAL"
                      glossaryKey={meta.glossary}
                    >
                      <div className="flex h-full flex-col justify-between space-y-2.5 text-xs">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono-num text-xl font-semibold" style={{ color: zColor }}>
                              {formatSigned(p.z, 2)}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={p.z >= 0 ? "profit" : "loss"}>{p.state}</Badge>
                              <Badge variant="outline">
                                {isId ? `Bobot ${p.weightPct}%` : `Wt ${p.weightPct}%`}
                              </Badge>
                            </div>
                          </div>
                          <p className="text-xs leading-snug font-medium break-words text-foreground">
                            {isId ? p.conclusion.verdictId : p.conclusion.verdictEn}
                          </p>
                          <p className="text-[11px] leading-relaxed break-words text-[var(--ink-secondary)]">
                            {isId ? p.conclusion.impactId : p.conclusion.impactEn}
                          </p>
                        </div>
                        <div className="space-y-2 pt-1">
                          <div className="font-mono-num rounded-[4px] border border-border/70 bg-secondary/70 px-2 py-1.5 text-[10px] leading-relaxed break-all text-[var(--ink-muted)]">
                            {p.formula || p.state}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-[var(--ink-secondary)] hover:text-foreground"
                              onClick={() => openGlossary(meta.glossary)}
                            >
                              <BookOpen size={11} />
                              {isId ? "Konsep & Rumus" : "Glossary"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-[var(--accent-phi)]"
                              onClick={() => openPillarProvenance(p.block)}
                            >
                              Audit L1→L4
                              <ArrowRight size={11} />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </FunnelPanel>
                  )
                })}
              </div>
            </div>
          )}

          {chapter === "rates" && (
            <MacroPolicyRatesChapter
              isId={isId}
              asOfUtc={macroQuery.data?.asOfUtc}
              nominalCurve={nominalCurve}
              realAndSpreads={realAndSpreads}
              fedwatchMeetings={fedwatchMeetings}
              bundles={macroQuery.data?.seriesBundles}
              deepBundles={macroQuery.data?.deepBundles}
            />
          )}

          {chapter === "economy" && (
            <MacroInflationGrowthChapter
              isId={isId}
              asOfUtc={macroQuery.data?.asOfUtc}
              bundles={macroQuery.data?.seriesBundles}
              deepBundles={macroQuery.data?.deepBundles}
            />
          )}

          {chapter === "liquidity" && (
            <MacroLiquidityFiscalChapter
              isId={isId}
              asOfUtc={macroQuery.data?.asOfUtc}
              liquiditySeries={liquiditySeries}
              liquidityHistory={liquidityHistory}
              bundles={macroQuery.data?.seriesBundles}
              deepBundles={macroQuery.data?.deepBundles}
              somaRaw={macroQuery.data?.raw?.soma ?? []}
              fiscalRaw={macroQuery.data?.raw?.fiscal ?? []}
            />
          )}

          {chapter === "risk" && (
            <MacroCreditGeoChapter
              isId={isId}
              asOfUtc={macroQuery.data?.asOfUtc}
              volCurve={volCurve}
              volRatio={volRatio}
              dollarHistory={regime?.dollar_smile?.history ?? []}
              dollarLatest={regime?.dollar_smile?.latest}
              bundles={macroQuery.data?.seriesBundles}
              deepBundles={macroQuery.data?.deepBundles}
            />
          )}

          {chapter === "registry" && (
            <FunnelPanel
              title={
                isId
                  ? `Direktori Seri Makro Lengkap (${filteredSeries.length} / ${macroQuery.data?.seriesMeta.length ?? 0} seri)`
                  : `Complete Macro Series Registry (${filteredSeries.length} / ${macroQuery.data?.seriesMeta.length ?? 0} series)`
              }
              stage="RAW"
              beginnerSummary={
                isId
                  ? "Klik seri mana saja untuk membuka laci L1–L4 (data asli, grafik histori vintage, rumus z-score, dan panduan baca pemula)."
                  : "Click any series to open its full L1–L4 provenance drawer with raw observations and vintage history."
              }
              headerRight={
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tabs value={blockFilter} onValueChange={setBlockFilter}>
                    <TabsList className="h-6">
                      {["ALL", "A", "B", "C", "D", "E", "F", "H"].map((blk) => (
                        <TabsTrigger key={blk} value={blk} className="font-mono-num h-5 px-2 text-[10px]">
                          {blk}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                  <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
                    <TabsList className="h-6">
                      <TabsTrigger value="ALL" className="font-mono-num h-5 px-2 text-[10px]">
                        {isId ? `Semua (${seriesStatusCounts.all})` : `All (${seriesStatusCounts.all})`}
                      </TabsTrigger>
                      <TabsTrigger value="FRESH" className="font-mono-num h-5 px-2 text-[10px]">
                        {isId ? `Segar (${seriesStatusCounts.fresh})` : `Fresh (${seriesStatusCounts.fresh})`}
                      </TabsTrigger>
                      <TabsTrigger value="STALE" className="font-mono-num h-5 px-2 text-[10px]">
                        {isId ? `Basi (${seriesStatusCounts.stale})` : `Stale (${seriesStatusCounts.stale})`}
                      </TabsTrigger>
                      <TabsTrigger value="EMPTY" className="font-mono-num h-5 px-2 text-[10px]">
                        {isId ? `Kosong (${seriesStatusCounts.empty})` : `Empty (${seriesStatusCounts.empty})`}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Input
                    value={seriesSearch}
                    onChange={(e) => setSeriesSearch(e.target.value)}
                    placeholder={isId ? "Cari seri..." : "Search series..."}
                    className="h-6 w-40 text-xs"
                  />
                </div>
              }
            >
              <div className="max-h-[600px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[var(--ink-muted)]">
                      <th className="py-1.5 pr-3">Series ID</th>
                      <th className="py-1.5 pr-3">{isId ? "Nama & Penjelasan" : "Name & Guide"}</th>
                      <th className="py-1.5 pr-3">{isId ? "Nilai Terakhir" : "Latest"}</th>
                      <th className="py-1.5 pr-3">{isId ? "Tanggal Data" : "Obs Date"}</th>
                      <th className="py-1.5 pr-3">Status</th>
                      <th className="py-1.5 pr-3">Block</th>
                      <th className="py-1.5 pr-3">Freq</th>
                      <th className="py-1.5">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSeries.map((s) => {
                      const edu = getSeriesBeginnerGuide(s.seriesId, {
                        name: s.name,
                        block: s.block,
                        unit: s.unit,
                        freq: s.freq
                      })
                      return (
                        <tr
                          key={s.seriesId}
                          onClick={() => openSeriesProvenance(s.seriesId)}
                          className="cursor-pointer border-b border-border/60 transition-colors hover:bg-secondary/60"
                        >
                          <td className="font-mono-num py-2 pr-3 font-medium whitespace-nowrap text-[var(--accent-phi)]">
                            {s.seriesId}
                          </td>
                          <td className="py-2 pr-3">
                            <div className="font-medium text-foreground">{s.name}</div>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              {isId ? edu.explainsId : edu.explainsEn}
                            </div>
                          </td>
                          <td className="font-mono-num py-2 pr-3 whitespace-nowrap text-foreground">
                            <div className="font-semibold">
                              {s.latestVal !== null
                                ? s.latestVal.toLocaleString("en-US", { maximumFractionDigits: 3 })
                                : "—"}
                            </div>
                            {s.unit && (
                              <div className="text-[10px] text-[var(--ink-muted)]">{s.unit}</div>
                            )}
                          </td>
                          <td className="font-mono-num py-2 pr-3 whitespace-nowrap text-[var(--ink-secondary)]">
                            <div>{s.latestTs ?? "—"}</div>
                            {s.ageDays !== null && (
                              <div className="text-[10px] text-[var(--ink-muted)]">
                                {s.ageDays}d · {s.obsCount ?? 0} obs
                              </div>
                            )}
                          </td>
                          <td className="py-2 pr-3">
                            <Badge
                              variant={
                                s.freshStatus === "FRESH"
                                  ? "profit"
                                  : s.freshStatus === "STALE"
                                    ? "warn"
                                    : "loss"
                              }
                            >
                              {s.freshStatus}
                            </Badge>
                          </td>
                          <td className="py-2 pr-3">
                            <Badge variant="outline">{s.block || "—"}</Badge>
                          </td>
                          <td className="font-mono-num py-2 pr-3">{s.freq}</td>
                          <td className="font-mono-num max-w-[180px] truncate py-2 text-[var(--ink-secondary)]" title={s.primarySource}>
                            {s.primarySource}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </FunnelPanel>
          )}
        </BlurFade>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div>
          {prevChapter ? (
            <Button variant="outline" size="sm" onClick={() => setChapter(prevChapter.id)}>
              <ArrowLeft size={13} />
              <span>
                0{prevChapter.step} · {isId ? prevChapter.titleId : prevChapter.titleEn}
              </span>
            </Button>
          ) : (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              0{activeChapterMeta.step} / 0{CHAPTERS.length}
            </span>
          )}
        </div>

        <span className="hidden text-xs text-[var(--ink-secondary)] sm:inline">
          {isId ? activeChapterMeta.questionId : activeChapterMeta.questionEn}
        </span>

        <div>
          {nextChapter ? (
            <Button variant="phi" size="sm" onClick={() => setChapter(nextChapter.id)}>
              <span>
                {isId ? "Lanjut: " : "Next: "}0{nextChapter.step} ·{" "}
                {isId ? nextChapter.titleId : nextChapter.titleEn}
              </span>
              <ArrowRight size={13} />
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setChapter("verdict")}>
              {isId ? "Kembali ke 01 · Kompas Utama" : "Back to 01 · Master Verdict"}
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
