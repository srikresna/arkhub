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
  CheckCircle,
  Compass,
  CurrencyDollar,
  Database,
  Flame,
  ShieldWarning,
  WarningCircle
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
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
    titleId: "228 Seri Mentah",
    titleEn: "228 Raw Series",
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

function pointAtOffset(pts: readonly (readonly [string, number])[] | undefined, daysBack: number): number | null {
  if (!pts || pts.length === 0) return null
  const idx = Math.max(0, pts.length - 1 - daysBack)
  const v = pts[idx]?.[1]
  return typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(2)) : null
}

export function MacroWorkspace() {
  const { locale, openPillarProvenance, openSeriesProvenance } = useTerminal()
  const [chapter, setChapter] = useState<MacroChapterId>("verdict")
  const [blockFilter, setBlockFilter] = useState<string>("ALL")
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
    readonly identity_checks?: readonly {
      readonly id: string
      readonly label: string
      readonly status: string
      readonly value: number
      readonly detail: string
    }[]
  } | null

  const pillarBars = useMemo(() => {
    const weights: Record<string, number> = { A: 0.2, B: 0.2, C: 0.15, D: 0.15, E: 0.15, F: 0.15 }
    return ["A", "B", "C", "D", "E", "F"].map((blk) => {
      const row = regime?.pillars?.[blk]
      const z = typeof row?.value === "number" ? row.value : 0
      const state = row?.state ?? "N/A"
      return {
        block: blk,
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

  const { nominalCurve, realAndSpreads } = useMemo(() => {
    const curve = macroQuery.data?.curve as { readonly series?: readonly CurveSeriesItem[] } | null
    const list = curve?.series ?? []
    const byId = new Map<string, CurveSeriesItem>()
    for (const s of list) {
      if (s.series_id) byId.set(s.series_id, s)
    }
    const nominalSpec: readonly (readonly [string, string])[] = [
      ["FRED:DGS3MO", "3M"],
      ["FRED:DGS2", "2Y"],
      ["FRED:DGS5", "5Y"],
      ["FRED:DGS10", "10Y"],
      ["FRED:DGS30", "30Y"]
    ]
    const nom = nominalSpec
      .map(([sid, tenor]) => {
        const s = byId.get(sid)
        if (!s || typeof s.latest?.value !== "number") return null
        return {
          seriesId: sid,
          tenor,
          today: Number(s.latest.value.toFixed(2)),
          ago1m: pointAtOffset(s.points, 21),
          ago1y: pointAtOffset(s.points, 250)
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    const realSpec: readonly (readonly [string, string, string])[] = [
      ["FRED:DFII5", "5Y Real", "TIPS"],
      ["FRED:DFII10", "10Y Real", "TIPS"],
      ["FRED:T10YIE", "10Y Breakeven", "Inflation"],
      ["FRED:T5YIFR", "5Y5Y Fwd Infl", "Inflation"],
      ["FRED:T10Y2Y", "2s10s Spread", "Spread"],
      ["FRED:T10Y3M", "10Y−3M Spread", "Spread"]
    ]
    const real = realSpec
      .map(([sid, label, kind]) => {
        const s = byId.get(sid)
        if (!s || typeof s.latest?.value !== "number") return null
        return {
          seriesId: sid,
          label,
          kind,
          value: Number(s.latest.value.toFixed(2))
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    return { nominalCurve: nom, realAndSpreads: real }
  }, [macroQuery.data?.curve])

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
    const fwRaw = rawCal.filter((r) => r.subKey.startsWith("fedwatch_snapshots"))
    if (fwRaw.length === 0) return []
    const latestDt = fwRaw[0].recordTs
    const seen = new Set<string>()
    return fwRaw
      .filter((r) => r.recordTs === latestDt)
      .sort((a, b) => a.entityKey.localeCompare(b.entityKey))
      .filter((r) => {
        if (seen.has(r.entityKey)) return false
        seen.add(r.entityKey)
        return true
      })
      .slice(0, 8)
      .map((r) => {
        const p = r.payloadJson
        const e = Number(p.prob_ease ?? 0)
        const h = Number(p.prob_hold ?? 0)
        const k = Number(p.prob_hike ?? 0)
        return {
          meeting: r.entityKey.slice(0, 10),
          ease: Number((e > 1 ? e : e * 100).toFixed(1)),
          hold: Number((h > 1 ? h : h * 100).toFixed(1)),
          hike: Number((k > 1 ? k : k * 100).toFixed(1)),
          impliedRate: typeof p.implied_rate === "number" ? p.implied_rate : null
        }
      })
  }, [macroQuery.data?.fedwatch, macroQuery.data?.raw?.calendar])

  const { liquiditySeries, liquidityHistory } = useMemo(() => {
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
    } | null
    const ser = (liq?.series ?? []).filter((s) => typeof s.latest?.value === "number")
    if (liq?.history && liq.history.length > 0) {
      return { liquiditySeries: ser, liquidityHistory: [...liq.history] }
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
    return { liquiditySeries: ser, liquidityHistory: derived }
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
      "FRED:VXVCLS": { label: "VIX3M (90d)", idx: 3 }
    }
    const pts = (vt?.series ?? [])
      .filter((s) => typeof s.latest?.value === "number" && s.series_id)
      .map((s) => {
        const sid = String(s.series_id)
        const m = order[sid] ?? { label: sid, idx: 9 }
        return {
          seriesId: sid,
          tenor: m.label,
          value: Number((s.latest?.value ?? 0).toFixed(2)),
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

  const filteredSeries = useMemo(() => {
    const list = macroQuery.data?.seriesMeta ?? []
    const q = seriesSearch.trim().toLowerCase()
    return list.filter((s) => {
      if (blockFilter !== "ALL" && s.block !== blockFilter) return false
      if (!q) return true
      return s.seriesId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    })
  }, [macroQuery.data?.seriesMeta, blockFilter, seriesSearch])

  const activeIdx = CHAPTERS.findIndex((c) => c.id === chapter)
  const prevChapter = activeIdx > 0 ? CHAPTERS[activeIdx - 1] : null
  const nextChapter = activeIdx < CHAPTERS.length - 1 ? CHAPTERS[activeIdx + 1] : null
  const activeChapterMeta = CHAPTERS[activeIdx]

  const latest10Y = nominalCurve.find((c) => c.tenor === "10Y")?.today ?? null
  const latestReal10Y = realAndSpreads.find((c) => c.seriesId === "FRED:DFII10")?.value ?? null
  const latestNetLiq =
    liquidityHistory.length > 0 ? liquidityHistory[liquidityHistory.length - 1].net_liquidity_b : null
  const latestHyOas = macroQuery.data?.seriesBundles?.["FRED:BAMLH0A0HYM2"]?.latest?.value ?? null

  return (
    <div className="space-y-4">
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
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <Card className="p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Regime Score</div>
                  <div className="mt-1 text-xl font-semibold text-[var(--accent-phi)]">
                    {typeof regime?.regime?.value === "number" ? (
                      <NumberTicker value={regime.regime.value} decimalPlaces={3} signed />
                    ) : (
                      "—"
                    )}
                  </div>
                  <Badge variant="phi" className="mt-1">
                    {regime?.regime?.state ?? "—"}
                  </Badge>
                </Card>

                <Card className="p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Dalio Quadrant</div>
                  <div className="font-mono-num mt-1 truncate text-base font-semibold text-foreground">
                    {regime?.quadrant?.current ?? "—"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Growth × Infl Heat</div>
                </Card>

                <Card className="p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">US 10Y Nominal</div>
                  <div className="mt-1 text-xl font-semibold text-foreground">
                    {latest10Y !== null ? <NumberTicker value={latest10Y} decimalPlaces={2} suffix="%" /> : "—"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">FRED:DGS10</div>
                </Card>

                <Card className="p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">US 10Y Real (TIPS)</div>
                  <div className="mt-1 text-xl font-semibold text-foreground">
                    {latestReal10Y !== null ? (
                      <NumberTicker value={latestReal10Y} decimalPlaces={2} suffix="%" />
                    ) : (
                      "—"
                    )}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">FRED:DFII10</div>
                </Card>

                <Card className="p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Fed Net Liquidity</div>
                  <div className="mt-1 text-xl font-semibold text-foreground">
                    {latestNetLiq !== null ? (
                      <NumberTicker value={latestNetLiq} decimalPlaces={0} prefix="$" suffix="B" />
                    ) : (
                      "—"
                    )}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">WALCL − TGA − RRP</div>
                </Card>

                <Card className="p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">HY Credit OAS</div>
                  <div className="mt-1 text-xl font-semibold text-foreground">
                    {latestHyOas !== null ? <NumberTicker value={latestHyOas} decimalPlaces={2} suffix="%" /> : "—"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">FRED:BAMLH0A0HYM2</div>
                </Card>
              </div>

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
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {regime.identity_checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="flex items-start gap-2 rounded-[4px] border border-border bg-secondary p-2.5 text-[11px]"
                      >
                        {chk.status === "OK" ? (
                          <CheckCircle size={15} className="mt-0.5 shrink-0 text-[var(--semantic-profit)]" />
                        ) : (
                          <WarningCircle size={15} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground">{chk.label}</div>
                          <div className="font-mono-num truncate text-[10px] text-[var(--ink-muted)]" title={chk.detail}>
                            {chk.detail}
                          </div>
                        </div>
                      </div>
                    ))}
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
                          <Bar dataKey="z" name="Pillar Z-Score" radius={[2, 2, 2, 2]}>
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
                            />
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
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ left: 4, right: 14, top: 8, bottom: 8 }}>
                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                          <XAxis type="number" dataKey="x" name="Growth Z" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                          <YAxis type="number" dataKey="y" name="Infl Heat" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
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
                          <Scatter name="12M Trail" data={quadrantPoints} fill="#d4b26a" line={{ stroke: "var(--accent-phi)", strokeWidth: 1.5 }} />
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
                      provenanceBlock={p.block}
                    >
                      <div className="space-y-2 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono-num text-xl font-semibold" style={{ color: zColor }}>
                            {formatSigned(p.z, 2)}
                          </span>
                          <Badge variant={p.z >= 0 ? "profit" : "loss"}>
                            {isId ? p.conclusion.verdictId : p.conclusion.verdictEn}
                          </Badge>
                        </div>
                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? p.conclusion.impactId : p.conclusion.impactEn}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="font-mono-num truncate text-[10px] text-[var(--ink-muted)]">
                            {p.formula || p.state}
                          </span>
                          <Button
                            variant="ghost"
                            size="xs"
                            className="text-[var(--accent-phi)]"
                            onClick={() => openPillarProvenance(p.block)}
                          >
                            {isId ? "Audit L1→L4" : "Audit L1→L4"}
                            <ArrowRight size={11} />
                          </Button>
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
                  <Input
                    value={seriesSearch}
                    onChange={(e) => setSeriesSearch(e.target.value)}
                    placeholder={isId ? "Cari seri..." : "Search series..."}
                    className="h-6 w-40 text-xs"
                  />
                </div>
              }
            >
              <div className="max-h-[540px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[var(--ink-muted)]">
                      <th className="py-1.5 pr-3">Series ID</th>
                      <th className="py-1.5 pr-3">{isId ? "Nama & Penjelasan Pemula" : "Name & Plain Guide"}</th>
                      <th className="py-1.5 pr-3">Block</th>
                      <th className="py-1.5 pr-3">Freq</th>
                      <th className="py-1.5 pr-3">Unit</th>
                      <th className="py-1.5">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSeries.slice(0, 120).map((s) => {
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
                          <td className="font-mono-num py-2 pr-3 font-medium text-[var(--accent-phi)]">
                            {s.seriesId}
                          </td>
                          <td className="py-2 pr-3">
                            <div className="font-medium text-foreground">{s.name}</div>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              {isId ? edu.explainsId : edu.explainsEn}
                            </div>
                          </td>
                          <td className="py-2 pr-3">
                            <Badge variant="outline">{s.block || "—"}</Badge>
                          </td>
                          <td className="font-mono-num py-2 pr-3">{s.freq}</td>
                          <td className="font-mono-num py-2 pr-3 text-[var(--ink-muted)]">{s.unit}</td>
                          <td className="font-mono-num py-2 text-[var(--ink-secondary)]">{s.primarySource}</td>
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
