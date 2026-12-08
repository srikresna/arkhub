import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { LiveVerdict } from "@phark/shared"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  computeYoYSeries,
  mergeMonthlyTimelines,
  type BundleMap
} from "./macroHelpers"

const ENERGY_CARDS = [
  { sid: "FRED:DCOILWTICO", label: "WTI Spot (EIA/FRED · $/bbl)", unit: "", sourceTag: "EIA Monthly/Spot" },
  { sid: "FRED:DCOILBRENTEU", label: "Brent Spot (EIA/FRED · $/bbl)", unit: "", sourceTag: "EIA Monthly/Spot" },
  { sid: "PRICE:CL1", label: "WTI Futures EOD (CL1 · $/bbl)", unit: "", sourceTag: "EOD Futures" },
  { sid: "PRICE:BZ1", label: "Brent Futures EOD (BZ1 · $/bbl)", unit: "", sourceTag: "EOD Futures" },
  { sid: "FRED:DHHNGSP", label: "Henry Hub NatGas ($/MMBtu)", unit: "", sourceTag: "EIA Spot" },
  { sid: "FRED:GASREGW", label: "US Retail Gasoline ($/gal)", unit: "", sourceTag: "EIA Weekly" },
  { sid: "FRED:MICH", label: "UMich Infl Exp (%)", unit: "%", sourceTag: "Survey" },
  { sid: "FRED:CORESTICKM159SFRBATL", label: "Atlanta Sticky Core CPI (YoY %)", unit: "%", sourceTag: "Atlanta Fed" }
] as const

const PIPELINE_CARDS = [
  { sid: "FRED:MEDCPIM158SFRBCLE", label: "Cleveland Median CPI (1M Ann.)", unit: "%" },
  { sid: "FRED:STICKCPIM158SFRBATL", label: "Atlanta Sticky CPI (1M Ann.)", unit: "%" },
  { sid: "FRED:FLEXCPIM158SFRBATL", label: "Atlanta Flexible CPI (1M Ann.)", unit: "%" },
  { sid: "FRED:PPIFIS", label: "PPI Final Demand (Idx)", unit: "" },
  { sid: "FRED:WPSFD49507", label: "PPI Core Goods/Svc (Idx)", unit: "" },
  { sid: "FRED:PPCDFSA066MSFRBPHI", label: "Philly Prices Paid (Idx)", unit: "" },
  { sid: "FRED:PMAIZMTUSDM", label: "Global Corn ($/mt)", unit: "" },
  { sid: "FRED:PWHEAMTUSDM", label: "Global Wheat ($/mt)", unit: "" }
] as const

interface MacroInflationSuiteRowProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly bundles: BundleMap | undefined
  readonly deepBundles?: Record<string, unknown> | null
}

import { resolveEnergySeriesLatest } from "@/lib/i110TerminalHelpers"

export { resolveEnergySeriesLatest }

const ENERGY_FUTURES_IDS = ["PRICE:CL1", "PRICE:BZ1"] as const

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

export function buildInflationMultiGaugeVerdict(
  bundles: BundleMap | undefined,
  deepBundles: Record<string, unknown> | null | undefined,
  isId: boolean
): LiveVerdict | null {
  const corePceYoyPts = computeYoYSeries(bundlePoints(bundles, "FRED:PCEPILFE"))
  const corePceLatest = corePceYoyPts.length > 0 ? corePceYoyPts[corePceYoyPts.length - 1] : null
  const corePceVal = corePceLatest && isFiniteNum(corePceLatest[1]) ? corePceLatest[1] : null
  const stickyCore = bundleLatest(bundles, "FRED:CORESTICKM159SFRBATL")?.value ?? null
  const sticky1m = bundleLatest(bundles, "FRED:STICKCPIM158SFRBATL")?.value ?? null
  const t10yie = bundleLatest(bundles, "FRED:T10YIE")?.value ?? null
  const nowcastObj = (
    deepBundles?.i095_vol_plumbing as {
      readonly cleveland_nowcast?: {
        readonly core_pce_mom?: number | null
        readonly cpi_mom?: number | null
      } | null
    } | null
  )?.cleveland_nowcast
  const cleveCorePceMom = isFiniteNum(nowcastObj?.core_pce_mom)
    ? nowcastObj.core_pce_mom
    : (bundleLatest(bundles, "CLEVE:NOW_CORE_PCE_MOM")?.value ?? null)
  const cleveCpiMom = isFiniteNum(nowcastObj?.cpi_mom)
    ? nowcastObj.cpi_mom
    : (bundleLatest(bundles, "CLEVE:NOWCAST")?.value ?? null)
  const cleveMedian = bundleLatest(bundles, "FRED:MEDCPIM158SFRBCLE")?.value ?? null

  if (
    corePceVal === null &&
    stickyCore === null &&
    cleveCorePceMom === null &&
    cleveCpiMom === null &&
    t10yie === null
  ) {
    return null
  }

  const hot =
    (corePceVal !== null && corePceVal >= 3.0) ||
    (stickyCore !== null && stickyCore >= 3.5) ||
    (cleveCorePceMom !== null && cleveCorePceMom >= 0.3 && (corePceVal === null || corePceVal >= 2.5)) ||
    (t10yie !== null && t10yie >= 3.0)
  const elevated =
    !hot &&
    ((corePceVal !== null && corePceVal >= 2.5) ||
      (stickyCore !== null && stickyCore >= 3.0) ||
      (sticky1m !== null && sticky1m >= 3.0) ||
      (cleveCorePceMom !== null && cleveCorePceMom >= 0.25) ||
      (cleveCpiMom !== null && cleveCpiMom >= 0.3) ||
      (cleveMedian !== null && cleveMedian >= 3.0) ||
      (t10yie !== null && t10yie > 2.5))

  const parts: string[] = []
  if (corePceVal !== null) parts.push(`Core PCE ${corePceVal.toFixed(2)}% YoY`)
  if (stickyCore !== null) parts.push(`Sticky CPI ${stickyCore.toFixed(2)}%`)
  if (cleveCorePceMom !== null) parts.push(`Cleveland Nowcast Core PCE ${cleveCorePceMom.toFixed(2)}% MoM`)
  else if (cleveCpiMom !== null) parts.push(`Cleveland Nowcast CPI ${cleveCpiMom.toFixed(2)}% MoM`)
  if (t10yie !== null) parts.push(`10Y Breakeven ${t10yie.toFixed(2)}%`)

  const summaryJoin = parts.join(" · ")
  const severity = hot ? "stress" : elevated ? "watch" : "calm"
  const headline = hot
    ? isId
      ? `Tekanan inflasi inti masih panas (${summaryJoin}): jauh di atas target 2% The Fed dan membatasi ruang pelonggaran suku bunga.`
      : `Core inflation pressures remain hot (${summaryJoin}): well above the 2% Fed mandate, constraining rate-cut room.`
    : elevated
      ? isId
        ? `Inflasi inti masih persisten di atas target 2% (${summaryJoin}): meski breakeven pasar tampak tenang, inflasi jasa membandel menahan The Fed tetap hati-hati.`
        : `Underlying inflation remains sticky above 2% (${summaryJoin}): even if market breakevens look anchored, persistent core/nowcast prints keep the Fed cautious.`
      : isId
        ? `Inflasi lintas indikator terkendali mendekati target 2% (${summaryJoin}), membuka ruang kebijakan yang lebih kondusif bagi obligasi dan aset risiko.`
        : `Multi-gauge inflation is anchored near the 2% target (${summaryJoin}), keeping policy room supportive for duration and risk assets.`

  return {
    headline,
    watchNextId:
      "Pantau konvergensi Core PCE YoY <= 2.30%, Sticky CPI < 3.00%, dan Cleveland Nowcast Core PCE <= 0.20% MoM sebelum mengasumsikan disinflasi tuntas.",
    watchNextEn:
      "Watch for Core PCE YoY <= 2.30%, Sticky CPI < 3.00%, and Cleveland Nowcast Core PCE <= 0.20% MoM before pricing sustained disinflation.",
    severity,
    staleWarning: null,
    simulationNote: null,
    minObsNote: null,
    tier: "A"
  }
}

export function MacroInflationSuiteRow({
  isId,
  asOfUtc,
  bundles,
  deepBundles
}: MacroInflationSuiteRowProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const needsEnergyBatch =
    !bundleLatest(bundles, "PRICE:CL1") || !bundleLatest(bundles, "PRICE:BZ1")
  const energyFuturesQuery = useQuery({
    queryKey: ["watch", "series-batch", "macro-inflation-energy", ENERGY_FUTURES_IDS],
    queryFn: () => watchApi.seriesBatch(ENERGY_FUTURES_IDS, "1M"),
    enabled: needsEnergyBatch,
    staleTime: 10 * 60_000,
    retry: false
  })

  const inflationVerdict = useMemo(
    () => buildInflationMultiGaugeVerdict(bundles, deepBundles, isId),
    [bundles, deepBundles, isId]
  )

  const inflationTimeline = useMemo(() => {
    const cpiYoy = computeYoYSeries(bundlePoints(bundles, "FRED:CPIAUCSL"))
    const coreCpiYoy = computeYoYSeries(bundlePoints(bundles, "FRED:CPILFESL"))
    const corePceYoy = computeYoYSeries(bundlePoints(bundles, "FRED:PCEPILFE"))
    const trim12 = bundlePoints(bundles, "FRED:DALLAS_TRIM_12M")
    const mct = bundlePoints(bundles, "NYFED:MCT")
    return mergeMonthlyTimelines(
      [
        { key: "cpi_yoy", points: cpiYoy },
        { key: "core_cpi", points: coreCpiYoy },
        { key: "core_pce", points: corePceYoy },
        { key: "dallas_trim", points: trim12 },
        { key: "nyfed_mct", points: mct }
      ],
      48
    )
  }, [bundles])

  const gscpiTimeline = useMemo(() => {
    return bundlePoints(bundles, "NYFED:GSCPI")
      .slice(-48)
      .map(([ts, v]) => ({ ts: ts.slice(0, 7), gscpi: Number(v.toFixed(2)) }))
  }, [bundles])

  const gscpiLatest = bundleLatest(bundles, "NYFED:GSCPI")

  const cuAuSync = useMemo(() => {
    const deepCuAu = (
      deepBundles?.copper_gold_ratio as {
        readonly latest?: { readonly ts?: string; readonly ratio?: number; readonly chg_20d_pct?: number } | null
      } | null
    )?.latest
    if (deepCuAu && isFiniteNum(deepCuAu.ratio)) {
      return {
        ratio: deepCuAu.ratio,
        chg20dPct: isFiniteNum(deepCuAu.chg_20d_pct) ? deepCuAu.chg_20d_pct : null,
        ts: deepCuAu.ts ?? null
      }
    }
    const hg = bundleLatest(bundles, "PRICE:HG1")
    const au = bundleLatest(bundles, "PRICE:XAUUSD")
    if (hg && au && au.value > 0) {
      return {
        ratio: (hg.value * 1000) / au.value,
        chg20dPct: null,
        ts: hg.ts || au.ts || null
      }
    }
    return null
  }, [bundles, deepBundles])

  return (
    <div className="space-y-4">
      {inflationVerdict && (
        <LiveVerdictBanner
          verdict={inflationVerdict}
          label={
            isId
              ? "Kesimpulan Inflasi Multi-Indikator (Core PCE · Sticky CPI · Nowcast · Breakeven)"
              : "Multi-Gauge Inflation Verdict (Core PCE · Sticky CPI · Nowcast · Breakeven)"
          }
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-7">
        <FunnelPanel
          title={isId ? "Inflasi AS Multi-Indikator vs Target 2% The Fed (YoY %)" : "US Inflation Suite vs 2% Fed Target (YoY %)"}
          stage="LOCAL"
          glossaryKey="pillar_c"
          asOfUtc={asOfUtc}
          beginnerSummary={
            isId
              ? "The Fed menargetkan inflasi di garis putus-putus 2.0%. Bandingkan CPI utama, Core PCE (favorit The Fed), Dallas Trimmed, dan NY Fed MCT untuk membedakan lonjakan sementara vs inflasi membandel."
              : "Compares Headline CPI, Core CPI, Core PCE (Fed's preferred gauge), Dallas Trimmed, and NY Fed MCT against the 2.0% target."
          }
        >
          {inflationTimeline.length > 1 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={inflationTimeline} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                  <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={2} stroke="var(--semantic-profit)" strokeDasharray="4 3" />
                  <Line type="monotone" dataKey="cpi_yoy" name="CPI YoY (%)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="core_cpi" name="Core CPI (%)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="core_pce" name="Core PCE (%)" stroke={palette.blue} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="dallas_trim" name="Dallas Trim 12M" stroke={palette.violet} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="nyfed_mct" name="NY Fed MCT" stroke={palette.emerald} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Memuat histori seri inflasi..." : "Loading inflation series history..."}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="min-w-0 lg:col-span-5">
        <FunnelPanel
          title={isId ? "Tekanan Rantai Pasok (GSCPI) & Energi/Ekspektasi" : "Supply Chain Pressure (GSCPI) & Energy/Expectations"}
          stage="LOCAL"
          headerRight={
            <div className="flex flex-wrap items-center gap-1.5">
              {gscpiLatest && (
                <Badge
                  variant={gscpiLatest.value >= 1.0 ? "loss" : gscpiLatest.value >= 0.4 ? "warn" : "profit"}
                  className="normal-case"
                >
                  GSCPI {gscpiLatest.value > 0 ? "+" : ""}{gscpiLatest.value.toFixed(2)}σ
                </Badge>
              )}
              {cuAuSync && (
                <Badge variant="outline" className="font-mono-num text-[10px]">
                  Copper/Gold {cuAuSync.ratio.toFixed(3)}
                  {cuAuSync.chg20dPct !== null
                    ? ` (${cuAuSync.chg20dPct >= 0 ? "+" : ""}${cuAuSync.chg20dPct.toFixed(1)}%/20d)`
                    : ""}
                </Badge>
              )}
            </div>
          }
          beginnerSummary={
            isId
              ? "GSCPI di atas +1 menandakan kemacetan logistik global (memicu inflasi barang); di bawah 0 berarti rantai pasok lancar. Spot EIA/FRED (bulanan/mingguan) dipisahkan jelas dari kontrak EOD Futures CL1/BZ1."
              : "NY Fed GSCPI tracks global supply-chain bottlenecks alongside Copper/Gold cyclical tone and energy prices. EIA/FRED spot benchmarks are explicitly separated from live EOD CL1/BZ1 futures."
          }
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/40 px-2.5 py-1.5 text-[10px]">
            <button
              type="button"
              onClick={() => openSeriesProvenance("NYFED:GSCPI")}
              className="font-mono-num cursor-pointer text-left text-foreground hover:text-[var(--accent-phi)]"
            >
              <span className="text-[var(--ink-muted)] uppercase">NY Fed GSCPI: </span>
              <strong>
                {gscpiLatest ? `${gscpiLatest.value > 0 ? "+" : ""}${gscpiLatest.value.toFixed(2)}σ` : "—"}
              </strong>
              {gscpiLatest?.ts ? <span className="ml-1 text-[var(--ink-muted)]">({gscpiLatest.ts})</span> : null}
            </button>
            {cuAuSync && (
              <span className="font-mono-num text-[var(--ink-secondary)]">
                Copper/Gold (HG1×1000/XAUUSD): <strong className="text-foreground">{cuAuSync.ratio.toFixed(3)}</strong>
                {cuAuSync.ts ? ` · ${cuAuSync.ts}` : ""}
              </span>
            )}
          </div>
          {gscpiTimeline.length > 1 ? (
            <div className="mb-3 h-36 w-full">
              <ResponsiveContainer key={`gscpi-${theme}`} width="100%" height="100%">
                <AreaChart data={gscpiTimeline} margin={{ left: 0, right: 10 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                  <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Area type="monotone" dataKey="gscpi" name="NY Fed GSCPI (σ)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle mb-3 flex h-24 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Menunggu histori NY Fed GSCPI." : "Awaiting NY Fed GSCPI history."}
            </div>
          )}
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {ENERGY_CARDS.map((c) => {
              const l = resolveEnergySeriesLatest(bundles, energyFuturesQuery.data?.series, c.sid)
              return (
                <button
                  key={c.sid}
                  type="button"
                  onClick={() => openSeriesProvenance(c.sid)}
                  className="cursor-pointer rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-left text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:bg-card"
                >
                  <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                  <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                    {l ? `${l.value.toFixed(2)}${c.unit}` : "—"}
                  </div>
                  <div className="font-mono-num flex items-center justify-between gap-1 text-[9px] text-[var(--ink-muted)]">
                    <span className="truncate">{l?.ts ?? "—"}</span>
                    <span className="shrink-0 opacity-80">{c.sourceTag}</span>
                  </div>
                </button>
              )
            })}
          </div>
          <div className="mt-2 font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId
              ? "Catatan energi: WTI/Brent EIA (FRED) adalah harga spot resmi tertunda, sedangkan CL1/BZ1 adalah kontrak futures EOD pasar."
              : "Energy note: EIA/FRED WTI & Brent are lagged physical spot benchmarks, while CL1/BZ1 reflect live EOD front-month futures."}
          </div>
        </FunnelPanel>
      </div>
    </div>
    </div>
  )
}

interface MacroInflationPipelinePanelProps {
  readonly isId: boolean
  readonly bundles: BundleMap | undefined
}

export function MacroInflationPipelinePanel({
  isId,
  bundles
}: MacroInflationPipelinePanelProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const stickyFlexTimeline = useMemo(() => {
    return mergeMonthlyTimelines(
      [
        { key: "sticky", points: bundlePoints(bundles, "FRED:STICKCPIM158SFRBATL") },
        { key: "flex", points: bundlePoints(bundles, "FRED:FLEXCPIM158SFRBATL") },
        { key: "median", points: bundlePoints(bundles, "FRED:MEDCPIM158SFRBCLE") }
      ],
      48
    )
  }, [bundles])

  return (
    <FunnelPanel
      title={isId ? "Pipeline Inflasi & Dekomposisi Sticky vs Flexible CPI" : "Inflation Pipeline & Sticky vs Flexible CPI"}
      stage="LOCAL"
      glossaryKey="inflation_pipeline"
      beginnerSummary={
        isId
          ? "Sticky CPI & Cleveland Median CPI menangkap inflasi jasa membandel (persisten), sedangkan Flexible CPI, PPI, dan harga gandum/jagung memantau tekanan hulu."
          : "Separates persistent Sticky/Median inflation from volatile Flexible CPI, producer prices (PPI), and global agricultural pipeline costs."
      }
    >
      {stickyFlexTimeline.length > 1 && (
        <div className="mb-3 h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stickyFlexTimeline} margin={{ left: 0, right: 12 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
              <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={2} stroke="var(--semantic-profit)" strokeDasharray="4 3" />
              <Line type="monotone" dataKey="sticky" name="Sticky CPI (1M Ann. %)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
              <Line type="monotone" dataKey="median" name="Median CPI (1M Ann. %)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
              <Line type="monotone" dataKey="flex" name="Flexible CPI (1M Ann. %)" stroke={palette.blue} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {PIPELINE_CARDS.map((c) => {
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
  )
}
