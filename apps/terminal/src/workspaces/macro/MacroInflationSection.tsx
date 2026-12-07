import { useMemo } from "react"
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
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  computeYoYSeries,
  mergeMonthlyTimelines,
  type BundleMap
} from "./macroHelpers"

const ENERGY_CARDS = [
  { sid: "FRED:DCOILWTICO", label: "WTI Crude ($/bbl)", unit: "" },
  { sid: "FRED:DCOILBRENTEU", label: "Brent Crude ($/bbl)", unit: "" },
  { sid: "FRED:DHHNGSP", label: "Henry Hub NatGas ($/MMBtu)", unit: "" },
  { sid: "FRED:GASREGW", label: "US Retail Gasoline ($/gal)", unit: "" },
  { sid: "FRED:MICH", label: "UMich Infl Exp (%)", unit: "%" },
  { sid: "FRED:CORESTICKM159SFRBATL", label: "Atlanta Sticky Core CPI (YoY %)", unit: "%" }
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
}

export function MacroInflationSuiteRow({
  isId,
  asOfUtc,
  bundles
}: MacroInflationSuiteRowProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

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

  return (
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
          beginnerSummary={
            isId
              ? "GSCPI di atas +1 menandakan kemacetan logistik global (memicu inflasi barang); di bawah 0 berarti rantai pasok lancar. Klik kartu di bawah untuk audit seri aslinya."
              : "NY Fed GSCPI tracks global supply-chain bottlenecks alongside energy prices and consumer inflation expectations."
          }
        >
          {gscpiTimeline.length > 1 && (
            <div className="mb-3 h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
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
          )}
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {ENERGY_CARDS.map((c) => {
              const l = bundleLatest(bundles, c.sid)
              return (
                <button
                  key={c.sid}
                  type="button"
                  onClick={() => openSeriesProvenance(c.sid)}
                  className="cursor-pointer rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-left text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:bg-card"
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
