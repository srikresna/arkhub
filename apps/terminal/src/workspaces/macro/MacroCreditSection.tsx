import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend
} from "recharts"
import type { WatchDataDisclosures } from "@/lib/api"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  bundleLatest,
  bundlePoints,
  mergeDateTimelines,
  mergeMonthlyTimelines,
  type BundleMap
} from "./macroHelpers"
import { MacroDisclosurePill } from "./MacroDisclosurePill"

interface MacroCorporateCreditRowProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly bundles: BundleMap | undefined
  readonly disclosures?: WatchDataDisclosures | null
}

export function MacroCorporateCreditRow({
  isId,
  asOfUtc,
  bundles,
  disclosures
}: MacroCorporateCreditRowProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const creditTimeline = useMemo(() => {
    return mergeDateTimelines(
      [
        { key: "hy_oas", points: bundlePoints(bundles, "FRED:BAMLH0A0HYM2") },
        { key: "ig_oas", points: bundlePoints(bundles, "FRED:BAMLC0A0CM") }
      ],
      90
    )
  }, [bundles])

  const cmdiMarket = bundleLatest(bundles, "EODHD:CMDI")
  const cmdiIg = bundleLatest(bundles, "EODHD:CMDI_IG")
  const cmdiHy = bundleLatest(bundles, "EODHD:CMDI_HY")

  const hhdcTimeline = useMemo(() => {
    return mergeMonthlyTimelines(
      [
        { key: "cc", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_CC") },
        { key: "auto", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_AUTO") },
        { key: "mortgage", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_MORTGAGE") },
        { key: "student", points: bundlePoints(bundles, "NYFED:HHDC_DQ90_FLOW_STUDENT") }
      ],
      32
    )
  }, [bundles])

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <FunnelPanel
          title={isId ? "Stres Kredit Korporasi (HY OAS, IG OAS & NY Fed CMDI)" : "Corporate Credit Stress (HY OAS, IG OAS & NY Fed CMDI)"}
          stage="LOCAL"
          glossaryKey="cmdi_distress"
          asOfUtc={asOfUtc}
          headerRight={
            <MacroDisclosurePill
              kind="pillar_f"
              isId={isId}
              apiNote={disclosures?.d032HyOas3yWindow}
            />
          }
          beginnerSummary={
            isId
              ? "HY OAS adalah premi risiko obligasi korporasi non-IG harian, sementara NY Fed CMDI (sejak 2005) mengukur dislokasi pasar obligasi primer dan sekunder lintas siklus (bobot 35% Pilar F). Klik kartu di bawah untuk audit sumber data."
              : "Pairs daily HY/IG OAS with the 20-year NY Fed Corporate Market Distress Index (CMDI, 35% weight in Pillar F). Click any card for data provenance."
          }
        >
          {creditTimeline.length > 1 ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={creditTimeline} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                  <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="hy_oas" name="HY OAS (%)" stroke={palette.rose} fill={palette.roseFill} strokeWidth={2} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="ig_oas" name="IG OAS (%)" stroke={palette.blue} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-48 items-center justify-center text-xs text-[var(--ink-muted)]">
              No credit spread timeline
            </div>
          )}
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
            {[
              { sid: "EODHD:CMDI", label: "NY Fed CMDI (Mkt)", item: cmdiMarket },
              { sid: "EODHD:CMDI_IG", label: "CMDI Inv. Grade", item: cmdiIg },
              { sid: "EODHD:CMDI_HY", label: "CMDI High Yield", item: cmdiHy }
            ].map((c) => (
              <button
                key={c.sid}
                type="button"
                onClick={() => openSeriesProvenance(c.sid)}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="truncate text-[10px] text-[var(--ink-muted)]">{c.label}</div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold">
                  {c.item ? c.item.value.toFixed(2) : "—"}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{c.item?.ts ?? "—"}</div>
              </button>
            ))}
          </div>
        </FunnelPanel>
      </div>

      <div className="lg:col-span-6">
        <FunnelPanel
          title={isId ? "Tunggakan Utang Rumah Tangga 90+ Hari (NY Fed HHDC · %)" : "US Household 90+ Day Delinquency Flows (NY Fed HHDC · %)"}
          stage="LOCAL"
          beginnerSummary={
            isId
              ? "Menunjukkan persentase warga AS yang mulai telat bayar Kartu Kredit, Cicilan Mobil, KPR, dan Pinjaman Pendidikan > 90 hari sebagai indikator langsung kesehatan konsumen."
              : "Tracks consumer balance-sheet strain across Credit Cards, Auto Loans, Mortgages, and Student Debt."
          }
        >
          {hhdcTimeline.length > 1 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hhdcTimeline} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                  <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="cc" name="Credit Card (%)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="auto" name="Auto Loan (%)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="mortgage" name="Mortgage (%)" stroke={palette.emerald} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="student" name="Student (%)" stroke={palette.violet} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Menunggu seri NY Fed HHDC." : "Awaiting NY Fed HHDC series."}
            </div>
          )}
        </FunnelPanel>
      </div>
    </div>
  )
}

interface MacroFedCreditPanelProps {
  readonly isId: boolean
  readonly deepBundles?: Record<string, unknown> | null
}

export function MacroFedCreditPanel({ isId, deepBundles }: MacroFedCreditPanelProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const bankCredit = (deepBundles?.bank_credit ?? null) as {
    readonly sloos_latest?: { readonly ts: string; readonly value: number } | null
    readonly sloos_history?: readonly { readonly ts: string; readonly value: number }[]
    readonly bank_credit_yoy_pct?: number | null
    readonly bank_loans_yoy_pct?: number | null
    readonly bank_credit_ts?: string | null
    readonly ebp_latest?: { readonly ts: string; readonly value: number } | null
    readonly gz_spread_latest?: { readonly ts: string; readonly value: number } | null
    readonly ebp_history?: readonly { readonly ts: string; readonly ebp: number }[]
    readonly fcig_3y_latest?: { readonly ts: string; readonly value: number } | null
    readonly fcig_1y_latest?: { readonly ts: string; readonly value: number } | null
    readonly fcig_history?: readonly { readonly ts: string; readonly fcig_3y: number }[]
    readonly bis_credit_gap?: { readonly ts: string; readonly value: number } | null
    readonly bis_credit_gap_history?: readonly { readonly ts: string; readonly value: number }[]
  } | null
  const bisGapHistory = useMemo(
    () => [...(bankCredit?.bis_credit_gap_history ?? [])],
    [bankCredit?.bis_credit_gap_history]
  )

  return (
    <FunnelPanel
      title={isId ? "Fed Excess Bond Premium (EBP), FCI-G, Kredit Bank (SLOOS & H.8) & BIS Gap" : "Fed EBP, FCI-G GDP Impulse, Bank Credit (SLOOS & H.8) & BIS Credit Gap"}
      stage="LOCAL"
      glossaryKey="fed_ebp"
      headerRight={
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <GlossaryTerm termKey="fed_fcig" label="FCI-G" />
          <GlossaryTerm termKey="bank_credit_sloos" label="SLOOS / H.8" />
        </div>
      }
      beginnerSummary={
        isId
          ? "EBP (Gilchrist–Zakrajšek, sejak 1973) mengukur premi risiko kredit korporasi murni; FCI-G mengukur rem/dorongan pasar keuangan ke PDB (pp); SLOOS & H.8 memantau pengetatan kredit bank; BIS Credit Gap memantau leverage makroprudensial Basel III."
          : "Combines Federal Reserve EBP credit risk premium (since 1973), FCI-G GDP impulse, SLOOS lending standards + H.8 bank credit growth, and Basel III BIS Credit-to-GDP Gap."
      }
    >
      {bankCredit?.ebp_history && bankCredit.ebp_history.length > 2 && (
        <div className="mb-3 h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={[...bankCredit.ebp_history]} margin={{ left: 0, right: 10 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
              <YAxis unit="pp" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
              <ReferenceLine y={0} stroke="var(--border-strong)" />
              <ReferenceLine y={0.5} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
              <Area type="monotone" dataKey="ebp" name="Fed EBP (pp)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={1.8} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-3">
        <button type="button" onClick={() => openSeriesProvenance("FEDBOARD:EBP")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
          <div className="text-[10px] text-[var(--ink-muted)]">Fed EBP (pp)</div>
          <div className="font-mono-num font-semibold">
            {bankCredit?.ebp_latest ? `${bankCredit.ebp_latest.value >= 0 ? "+" : ""}${bankCredit.ebp_latest.value.toFixed(2)}` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.ebp_latest?.ts ?? "—"}</div>
        </button>
        <button type="button" onClick={() => openSeriesProvenance("FEDBOARD:FCIG_3YR")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
          <div className="text-[10px] text-[var(--ink-muted)]">Fed FCI-G (3Y pp)</div>
          <div className="font-mono-num font-semibold">
            {bankCredit?.fcig_3y_latest ? `${bankCredit.fcig_3y_latest.value >= 0 ? "+" : ""}${bankCredit.fcig_3y_latest.value.toFixed(2)}` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.fcig_3y_latest?.ts ?? "—"}</div>
        </button>
        <button type="button" onClick={() => openSeriesProvenance("FRED:DRTSCILM")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
          <div className="text-[10px] text-[var(--ink-muted)]">SLOOS Tightening</div>
          <div className="font-mono-num font-semibold">
            {bankCredit?.sloos_latest ? `${bankCredit.sloos_latest.value.toFixed(1)}%` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.sloos_latest?.ts ?? "—"}</div>
        </button>
        <button type="button" onClick={() => openSeriesProvenance("FRED:TOTBKCR")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
          <div className="text-[10px] text-[var(--ink-muted)]">H.8 Bank Credit YoY</div>
          <div className="font-mono-num font-semibold">
            {bankCredit?.bank_credit_yoy_pct !== null && bankCredit?.bank_credit_yoy_pct !== undefined ? `${bankCredit.bank_credit_yoy_pct >= 0 ? "+" : ""}${bankCredit.bank_credit_yoy_pct.toFixed(2)}%` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.bank_credit_ts ?? "—"}</div>
        </button>
        <button type="button" onClick={() => openSeriesProvenance("FRED:TOTLL")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
          <div className="text-[10px] text-[var(--ink-muted)]">H.8 Loans YoY</div>
          <div className="font-mono-num font-semibold">
            {bankCredit?.bank_loans_yoy_pct !== null && bankCredit?.bank_loans_yoy_pct !== undefined ? `${bankCredit.bank_loans_yoy_pct >= 0 ? "+" : ""}${bankCredit.bank_loans_yoy_pct.toFixed(2)}%` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.bank_credit_ts ?? "—"}</div>
        </button>
        <button type="button" onClick={() => openSeriesProvenance("GLOBAL:BIS_CREDIT_GAP_US")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
          <div className="text-[10px] text-[var(--ink-muted)]">BIS Credit Gap</div>
          <div className="font-mono-num font-semibold">
            {bankCredit?.bis_credit_gap ? `${bankCredit.bis_credit_gap.value >= 0 ? "+" : ""}${bankCredit.bis_credit_gap.value.toFixed(1)}pp` : "—"}
          </div>
          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{bankCredit?.bis_credit_gap?.ts ?? "—"}</div>
        </button>
      </div>
      {bisGapHistory.length > 1 && (
        <div className="mt-3 rounded-[4px] border border-border bg-secondary/35 p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
            <span className="font-mono-num font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Histori BIS Credit-to-GDP Gap AS (24 Kuartal · pp)" : "US BIS Credit-to-GDP Gap History (24Q · pp)"}
            </span>
            <span className="font-mono-num text-[var(--ink-muted)]">
              {bisGapHistory[0]?.ts ?? "—"} → {bisGapHistory[bisGapHistory.length - 1]?.ts ?? "—"}
            </span>
          </div>
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={bisGapHistory} margin={{ left: 0, right: 10 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} minTickGap={22} />
                <YAxis unit="pp" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} width={38} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                <ReferenceLine y={0} stroke="var(--border-strong)" />
                <ReferenceLine y={2} stroke={palette.amber} strokeDasharray="3 3" />
                <Area type="monotone" dataKey="value" name="BIS Credit Gap (pp)" stroke={palette.blue} fill={palette.blueFill} strokeWidth={1.8} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
