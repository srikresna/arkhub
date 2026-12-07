import { useMemo } from "react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts"
import { BookOpen } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  mergeDateTimelines,
  mergeMonthlyTimelines,
  type BundleMap
} from "./macroHelpers"
import { MacroI101GlobalImpulseCard } from "./MacroI101GlobalImpulseCard"

const ACTIVITY_CARDS = [
  { sid: "FRED:CFNAIMA3", label: "Chicago Fed CFNAI (85)", unit: "" },
  { sid: "FRED:GDPNOW", label: "Atlanta GDPNow (%)", unit: "%" },
  { sid: "FRED:INDPRO", label: "Industrial Prod Idx", unit: "" },
  { sid: "FRED:HOUST", label: "Housing Starts (K)", unit: "K" },
  { sid: "FRED:MORTGAGE30US", label: "30Y Mortgage (%)", unit: "%" },
  { sid: "NYFED:ESMS_HEADLINE", label: "Empire State Mfg", unit: "" },
  { sid: "FRED:GACDFSA066MSFRBPHI", label: "Philly Fed Mfg", unit: "" },
  { sid: "FRED:UMCSENT", label: "UMich Sentiment", unit: "" },
  { sid: "FRED:DEXCHUS", label: "USD/CNY China FX", unit: "" }
] as const

const WAGE_GROWTH_CARDS = [
  { sid: "FRED:FRBATLWGT3MMAWMHWGO", label: "Atlanta Wage Tracker", unit: "%" },
  { sid: "FRED:CES0500000003", label: "Avg Hourly Earnings ($)", unit: "" },
  { sid: "FRED:JTSJOL", label: "JOLTS Openings (K)", unit: "" },
  { sid: "FRED:DGORDER", label: "Durable Goods ($M)", unit: "" },
  { sid: "FRED:ADXTNO", label: "Core Durable Ex-Trans ($M)", unit: "" },
  { sid: "FRED:BOPGSTB", label: "US Trade Balance ($M)", unit: "" }
] as const

interface MacroGrowthRecessionBlocksProps {
  readonly isId: boolean
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function MacroGrowthRecessionBlocks({
  isId,
  bundles,
  deepBundles
}: MacroGrowthRecessionBlocksProps) {
  const { openSeriesProvenance, openGlossary, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const recSnap = (deepBundles?.recession ?? null) as {
    readonly model_pct?: number | null
    readonly anxious_pct?: number | null
    readonly sahm?: number | null
  } | null
  const recProbEntry = bundleLatest(bundles, "CLEVE:RECPROB")
  const anxiousEntry = bundleLatest(bundles, "PHILLY:ANXIOUS")
  const sahmEntry = bundleLatest(bundles, "FRED:SAHMREALTIME")
  const hasRecSnap = recSnap !== null
  const modelPct = hasRecSnap
    ? typeof recSnap.model_pct === "number" && Number.isFinite(recSnap.model_pct)
      ? recSnap.model_pct
      : null
    : (recProbEntry?.value ?? null)
  const anxiousPct = hasRecSnap
    ? typeof recSnap.anxious_pct === "number" && Number.isFinite(recSnap.anxious_pct)
      ? recSnap.anxious_pct
      : null
    : (anxiousEntry?.value ?? null)
  const sahmVal = hasRecSnap
    ? typeof recSnap.sahm === "number" && Number.isFinite(recSnap.sahm)
      ? recSnap.sahm
      : null
    : (sahmEntry?.value ?? null)
  const modelStale = hasRecSnap && modelPct === null && Boolean(recProbEntry)
  const anxiousStale = hasRecSnap && anxiousPct === null && Boolean(anxiousEntry)
  const sahmStale = hasRecSnap && sahmVal === null && Boolean(sahmEntry)

  const ebpRecProb =
    (
      deepBundles?.bank_credit as {
        readonly ebp_recprob_pct?: { readonly ts: string; readonly value: number } | null
      } | null
    )?.ebp_recprob_pct ?? bundleLatest(bundles, "FEDBOARD:EBP_RECPROB")

  const claimsTimeline = useMemo(() => {
    const icsa = bundlePoints(bundles, "FRED:ICSA").map(
      ([ts, v]) => [ts, Number((v / 1000).toFixed(1))] as const
    )
    const ccsa = bundlePoints(bundles, "FRED:CCSA").map(
      ([ts, v]) => [ts, Number((v / 1000).toFixed(1))] as const
    )
    return mergeDateTimelines(
      [
        { key: "icsa_k", points: icsa },
        { key: "ccsa_k", points: ccsa }
      ],
      80
    )
  }, [bundles])

  const laborTimeline = useMemo(() => {
    return mergeMonthlyTimelines(
      [
        { key: "unrate", points: bundlePoints(bundles, "FRED:UNRATE") },
        { key: "u6", points: bundlePoints(bundles, "FRED:U6RATE") }
      ],
      48
    )
  }, [bundles])

  return (
    <>
      <FunnelPanel
        title={isId ? "Triangulasi Resesi AS (4 Indikator Independen: Kurva · Survei · Tenaga Kerja · Kredit EBP)" : "US Recession Triangulation (Curve · Survey · Labor · Credit EBP)"}
        stage="MAIN"
        glossaryKey="pillar_d"
        beginnerSummary={
          isId
            ? "Satu indikator bisa salah, tetapi jika beberapa indikator independen ini (Model Kurva Yield, Survei Ekonom Philly Fed, Aturan Sahm ≥ 0.50, dan Fed Excess Bond Premium) menyala merah bersamaan, risiko resesi tinggi."
            : "Triangulates four independent recession gauges: yield-curve model, professional forecasters' survey, the Sahm labor rule, and the Federal Reserve EBP credit recession model."
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => openSeriesProvenance("CLEVE:RECPROB")}
            className="cursor-pointer rounded-[6px] border border-border bg-secondary p-3.5 text-left hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">1 · Yield-Curve Model</span>
              <Badge variant={modelStale ? "warn" : modelPct === null ? "outline" : modelPct >= 30 ? "loss" : "profit"}>
                {modelStale ? (isId ? "USANG" : "STALE") : modelPct === null ? "—" : modelPct >= 30 ? "ELEVATED" : "CALM"}
              </Badge>
            </div>
            <div className="font-mono-num mt-2 text-2xl font-semibold">
              {modelPct !== null ? `${modelPct.toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              Cleveland Fed 12M Recession Prob (Alert ≥ 30%)
            </div>
            <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
              CLEVE:RECPROB · {recProbEntry?.ts ?? "—"}
            </div>
          </button>

          <button
            type="button"
            onClick={() => openSeriesProvenance("PHILLY:ANXIOUS")}
            className="cursor-pointer rounded-[6px] border border-border bg-secondary p-3.5 text-left hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">2 · Forecaster Survey</span>
              <Badge variant={anxiousStale ? "warn" : anxiousPct === null ? "outline" : anxiousPct >= 30 ? "loss" : "profit"}>
                {anxiousStale ? (isId ? "USANG" : "STALE") : anxiousPct === null ? "—" : anxiousPct >= 30 ? "ELEVATED" : "CALM"}
              </Badge>
            </div>
            <div className="font-mono-num mt-2 text-2xl font-semibold">
              {anxiousPct !== null ? `${anxiousPct.toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              Philly Fed Anxious Index Next-Q GDP Contraction
            </div>
            <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
              PHILLY:ANXIOUS · {anxiousEntry?.ts ? `${isId ? "Target kuartal" : "Target quarter"} ${anxiousEntry.ts}` : "—"}
            </div>
          </button>

          <div className="rounded-[6px] border border-border bg-secondary p-3.5 text-left transition-colors hover:border-[var(--accent-phi)]">
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">3 · Sahm Labor Rule</span>
              <div className="flex items-center gap-1">
                <Badge variant={sahmStale ? "warn" : sahmVal === null ? "outline" : sahmVal >= 0.5 ? "loss" : "profit"}>
                  {sahmStale ? (isId ? "USANG" : "STALE") : sahmVal === null ? "—" : sahmVal >= 0.5 ? "TRIGGERED" : "SAFE"}
                </Badge>
                <button
                  type="button"
                  onClick={() => openGlossary("sahm_rule")}
                  className="cursor-pointer rounded-[3px] p-0.5 text-[var(--ink-muted)] hover:text-[var(--accent-phi)]"
                  aria-label="Glossary Sahm Rule"
                >
                  <BookOpen size={13} />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:SAHMREALTIME")}
              className="mt-2 block w-full cursor-pointer text-left"
            >
              <div className="font-mono-num text-2xl font-semibold">
                {sahmVal !== null ? `${sahmVal.toFixed(2)} pp` : "—"}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                Canonical Recession Onset Trigger ≥ 0.50 pp
              </div>
              <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
                FRED:SAHMREALTIME · {sahmEntry?.ts ?? "—"}
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openSeriesProvenance("FEDBOARD:EBP_RECPROB")}
            className="cursor-pointer rounded-[6px] border border-border bg-secondary p-3.5 text-left hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">4 · Fed EBP Credit</span>
              <Badge variant={!ebpRecProb ? "outline" : ebpRecProb.value >= 30 ? "loss" : "profit"}>
                {!ebpRecProb ? "—" : ebpRecProb.value >= 30 ? "ELEVATED" : "CALM"}
              </Badge>
            </div>
            <div className="font-mono-num mt-2 text-2xl font-semibold">
              {ebpRecProb ? `${ebpRecProb.value.toFixed(1)}%` : "—"}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              Gilchrist–Zakrajšek EBP 12M Recession Prob
            </div>
            <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-muted)]">
              FEDBOARD:EBP_RECPROB · {ebpRecProb?.ts ?? "—"}
            </div>
          </button>
        </div>
      </FunnelPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Klaim Pengangguran Mingguan AS (ICSA & CCSA · Ribu)" : "US Weekly Jobless Claims (ICSA & CCSA · Thousands)"}
            stage="LOCAL"
            glossaryKey="pillar_d"
            beginnerSummary={
              isId
                ? "ICSA adalah PHK baru mingguan (paling cepat mendeteksi pelemahan ekonomi). Jika garis ini melonjak tajam, pertumbuhan ekonomi sedang melambat."
                : "Initial (ICSA) and Continued (CCSA) claims are the highest-frequency labor market early warning gauges."
            }
          >
            {claimsTimeline.length > 1 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={claimsTimeline} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis yAxisId="left" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line yAxisId="left" type="monotone" dataKey="icsa_k" name="Initial Claims (K)" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line yAxisId="right" type="monotone" dataKey="ccsa_k" name="Continued Claims (K)" stroke={palette.blue} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                No claims history available
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Pengangguran (U3 vs U6) & Denyut Aktivitas/Perumahan" : "Unemployment Slack (U3 vs U6) & Activity/Housing Pulse"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "U3 adalah tingkat pengangguran resmi; U6 mencakup pekerja paruh waktu terpaksa. Panel bawah memantau GDPNow, sektor manufaktur, dan perumahan (sangat sensitif bunga)."
                : "Tracks U3 vs U6 labor slack alongside real-time GDPNow, industrial output, housing, and Empire State Manufacturing."
            }
          >
            {laborTimeline.length > 1 && (
              <div className="mb-3 h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={laborTimeline} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="unrate" name="U3 Unemp (%)" stroke={palette.emerald} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                    <Line type="monotone" dataKey="u6" name="U6 Broad (%)" stroke={palette.rose} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ACTIVITY_CARDS.map((c) => {
                const l = bundleLatest(bundles, c.sid)
                return (
                  <button
                    key={c.sid}
                    type="button"
                    onClick={() => openSeriesProvenance(c.sid)}
                    className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold">
                      {l ? `${l.value.toFixed(2)}${c.unit}` : "—"}
                    </div>
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{l?.ts ?? "—"}</div>
                  </button>
                )
              })}
            </div>
          </FunnelPanel>
        </div>
      </div>
    </>
  )
}

interface MacroGrowthSurprisePanelProps {
  readonly isId: boolean
  readonly bundles: BundleMap | undefined
  readonly deepBundles: Record<string, unknown> | null | undefined
}

function humanizeEsiState(raw: string | null | undefined): string {
  if (!raw) return "Neutral"
  return raw
    .trim()
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export function MacroGrowthSurprisePanel({
  isId,
  bundles,
  deepBundles
}: MacroGrowthSurprisePanelProps) {
  const { openSeriesProvenance, openGlossary, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const esiBundle = (deepBundles?.economic_surprise ?? null) as {
    readonly latest?: { readonly ts: string; readonly value: number; readonly state: string } | null
    readonly history?: readonly { readonly ts: string; readonly value: number }[]
    readonly sigma_snapshot?: { readonly as_of: string; readonly n_indicators: number; readonly high_conf_count: number } | null
    readonly recent_surprises?: readonly {
      readonly ts: string
      readonly name: string
      readonly actual?: number | null
      readonly consensus?: number | null
      readonly surprise_z: number
    }[]
  } | null

  const cuAuBundle = (deepBundles?.copper_gold_ratio ?? null) as {
    readonly latest?: { readonly ts: string; readonly ratio: number; readonly chg_20d_pct: number; readonly state: string } | null
    readonly history?: readonly { readonly ts: string; readonly ratio: number; readonly dgs10?: number | null }[]
  } | null

  return (
    <div className="space-y-4">
      <FunnelPanel
      title={isId ? "Economic Surprise Index (ESI) & Barometer Copper/Gold + Upah" : "Economic Surprise Index (ESI), Copper/Gold Ratio & Wage Pulse"}
      stage="LOCAL"
      glossaryKey="economic_surprise"
      headerRight={
        esiBundle?.latest ? (
          <Badge variant={esiBundle.latest.value >= 0.25 ? "profit" : esiBundle.latest.value <= -0.25 ? "loss" : "outline"}>
            ESI {esiBundle.latest.value > 0 ? `+${esiBundle.latest.value.toFixed(2)}` : esiBundle.latest.value.toFixed(2)}
            <span className="normal-case">σ</span> · {humanizeEsiState(esiBundle.latest.state)}
          </Badge>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? "ESI mengukur kejutan data makro AS terhadap konsensus ekonom (τ=90 hari); Rasio Copper/Gold (HG1/XAUUSD) memantau selera pertumbuhan siklikal global; Atlanta Wage Tracker memantau tekanan upah riil."
          : "ESI tracks standardized US macro surprises vs consensus; Copper/Gold gauges cyclical growth vs safe-haven demand; Atlanta Wage Tracker monitors persistent wage pressure."
      }
    >
      <div className="space-y-3">
        {cuAuBundle?.history && cuAuBundle.history.length > 2 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono-num text-[var(--ink-muted)] uppercase">
                Copper / Gold Ratio (HG1×1000 / XAUUSD) · {cuAuBundle.latest?.ratio.toFixed(3)} ({cuAuBundle.latest && cuAuBundle.latest.chg_20d_pct >= 0 ? `+${cuAuBundle.latest.chg_20d_pct}` : cuAuBundle.latest?.chg_20d_pct}%/20d)
              </span>
              <button
                type="button"
                onClick={() => openGlossary("copper_gold_ratio")}
                aria-label={isId ? "Buka glosarium Rasio Copper/Gold" : "Open Copper/Gold Ratio glossary"}
                className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] text-[var(--accent-phi)] hover:bg-secondary/60"
              >
                <BookOpen size={12} aria-hidden="true" />
              </button>
            </div>
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[...cuAuBundle.history]} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                  <YAxis yAxisId="left" domain={["auto", "auto"]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                  <YAxis yAxisId="right" orientation="right" domain={["auto", "auto"]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Line yAxisId="left" type="monotone" dataKey="ratio" name="Cu/Au Ratio" stroke={palette.gold} strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line yAxisId="right" type="monotone" dataKey="dgs10" name="US 10Y Yield (%)" stroke={palette.blue} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {WAGE_GROWTH_CARDS.map((c) => {
            const l = bundleLatest(bundles, c.sid)
            return (
              <button
                key={c.sid}
                type="button"
                onClick={() => openSeriesProvenance(c.sid)}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold">
                  {l ? `${l.value.toLocaleString("en-US", { maximumFractionDigits: 2 })}${c.unit}` : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{l?.ts ?? "—"}</div>
              </button>
            )
          })}
        </div>
      </div>
    </FunnelPanel>

      <MacroI101GlobalImpulseCard isId={isId} deepBundles={deepBundles} />
    </div>
  )
}
