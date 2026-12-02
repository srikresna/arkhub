import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { WarningCircle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { cn } from "@/lib/utils"
import type { ResearchCalibrationPayload } from "./researchTypes"

interface ResearchBacktestChapterProps {
  readonly calibration: ResearchCalibrationPayload
}

function fmtSignedNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—"
  return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}`
}

function fmtPct(v: number | null | undefined, digits = 1, signed = false): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—"
  const prefix = signed && v >= 0 ? "+" : ""
  return `${prefix}${v.toFixed(digits)}%`
}

function fmtPval(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—"
  return v.toFixed(4)
}

function edgeClassVariant(cls: string): "profit" | "warn" | "loss" | "secondary" | "phi" {
  if (cls === "CONFIRMED_EDGE") return "profit"
  if (cls === "CONDITIONAL_EDGE") return "warn"
  if (cls === "DROPPED_NEGATIVE" || cls === "REDUCED") return "loss"
  return "secondary"
}

function assetStatusVariant(st?: string): "profit" | "phi" | "warn" | "loss" | "secondary" {
  if (st === "CONFIRMED_EDGE") return "profit"
  if (st === "IMPROVED") return "phi"
  if (st === "TRADEOFF" || st === "WATCHLIST" || st === "MARGINAL") return "warn"
  if (st === "NOISE") return "loss"
  return "secondary"
}

export function ResearchBacktestChapter({ calibration }: ResearchBacktestChapterProps) {
  const { locale, openSeriesProvenance } = useTerminal()
  const isId = locale === "id"

  const [cohort, setCohort] = useState<"long_history" | "fase1_fase2_overlap">("long_history")
  const [horizon, setHorizon] = useState<5 | 20 | 60>(20)
  const [execLag, setExecLag] = useState<"d0" | "d1">("d0")
  const [edgeGroup, setEdgeGroup] = useState<string>("ALL")

  const cohortMeta = calibration.cohorts?.[cohort]
  const impactAssets = calibration.impact_assets ?? []

  const beforeAfterChartData = useMemo(
    () =>
      impactAssets.map((a) => ({
        symbol: a.symbol,
        before: horizon === 5 ? (a.before_5d_sharpe ?? 0) : (a.before_20d_sharpe ?? 0),
        after: horizon === 5 ? (a.after_5d_sharpe ?? 0) : (a.after_20d_sharpe ?? 0)
      })),
    [impactAssets, horizon]
  )

  const ebpChartData = useMemo(
    () =>
      (calibration.ebp_case_study?.regimes ?? []).map((r) => ({
        regime: r.regime,
        us500Mean: r.us500_1m_mean,
        us500Std: r.us500_1m_std,
        xauusdMean: r.xauusd_1m_mean
      })),
    [calibration.ebp_case_study]
  )

  const filteredDalio = useMemo(() => {
    const all = calibration.dalio_quadrants ?? []
    if (horizon === 60) {
      const only60 = all.filter((r) => r.horizon === 60)
      return only60.length > 0 ? only60 : all
    }
    if (horizon === 20) {
      const only20 = all.filter((r) => r.horizon === 20)
      return only20.length > 0 ? only20 : all
    }
    return all
  }, [calibration.dalio_quadrants, horizon])

  const edgeRows = useMemo(() => {
    const all = calibration.edge_vs_noise ?? []
    if (edgeGroup === "ALL") return all
    return all.filter((r) => r.group === edgeGroup)
  }, [calibration.edge_vs_noise, edgeGroup])

  const pitCov = calibration.protocol?.pit_coverage
  const span = calibration.protocol?.db_span

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? "Protokol Anti Look-Ahead Bias & Landasan Uji Statistik PIT"
            : "Anti-Look-Ahead Protocol & PIT Statistical Testing Framework"
        }
        stage="MAIN"
        asOfUtc={calibration.built_at_utc}
        beginnerSummary={
          isId
            ? "Seluruh klaim performa di ΦARK WATCH diuji pada database produksi dalam mode read-only dengan strict point-in-time (as-of join) agar angka revisi masa depan tidak pernah bocor ke keputusan masa lalu."
            : "Every performance claim in ΦARK WATCH is verified on the read-only production database using strict point-in-time as-of joins so future revisions never leak into historical decisions."
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            {span && (
              <Badge variant="phi">
                {span.start_date} → {span.end_date} ({span.long_business_days.toLocaleString()}d)
              </Badge>
            )}
            {pitCov && (
              <Badge variant="profit">
                ALFRED {pitCov.first_print_count.toLocaleString()} · LAG {pitCov.lag_modeled_count.toLocaleString()}
              </Badge>
            )}
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(calibration.protocol?.methods ?? []).map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between space-y-2 rounded-[6px] border border-border bg-secondary/40 p-3.5"
            >
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-foreground">
                  {isId ? m.title_id : m.title_en}
                </h4>
                <div className="font-mono-num rounded-[3px] border border-border bg-card px-2 py-1 text-[10px] text-[var(--accent-phi)]">
                  {m.formula}
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? m.detail_id : m.detail_en}
                </p>
              </div>
              <div className="font-mono-num border-t border-border/70 pt-1.5 text-[10px] text-[var(--ink-muted)]">
                {m.reference}
              </div>
            </div>
          ))}
        </div>
      </FunnelPanel>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Kohort:" : "Cohort:"}
          </span>
          <Button
            size="xs"
            variant={cohort === "long_history" ? "default" : "secondary"}
            onClick={() => setCohort("long_history")}
          >
            {isId ? "Long History (1973–2026)" : "Long History (1973–2026)"}
          </Button>
          <Button
            size="xs"
            variant={cohort === "fase1_fase2_overlap" ? "default" : "secondary"}
            onClick={() => setCohort("fase1_fase2_overlap")}
          >
            {isId ? "Fase 1+2 Overlap (Sept–Des 2026)" : "Phase 1+2 Overlap (Sep–Dec 2026)"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Horizon:</span>
            {([5, 20, 60] as const).map((h) => (
              <Button
                key={h}
                size="xs"
                variant={horizon === h ? "default" : "secondary"}
                onClick={() => setHorizon(h)}
              >
                {h}d
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              {isId ? "Eksekusi:" : "Execution:"}
            </span>
            <Button
              size="xs"
              variant={execLag === "d0" ? "default" : "secondary"}
              onClick={() => setExecLag("d0")}
            >
              D=0 (Close)
            </Button>
            <Button
              size="xs"
              variant={execLag === "d1" ? "default" : "secondary"}
              onClick={() => setExecLag("d1")}
            >
              D+1 (Next Close)
            </Button>
          </div>
        </div>
      </div>

      {cohortMeta && !cohortMeta.mature && (
        <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--semantic-warn)]/50 bg-[var(--semantic-warn-soft)] px-4 py-3 text-xs leading-relaxed text-foreground">
          <WarningCircle size={17} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
          <div>
            {isId ? cohortMeta.warning_id : cohortMeta.warning_en}
          </div>
        </div>
      )}

      <FunnelPanel
        title={
          isId
            ? `Komparator 14 Aset IMPACT — Sebelum vs Sesudah Kalibrasi (${calibration.calibration_issue ?? "I-075"} · Horizon ${horizon === 5 ? "5d" : "20d"})`
            : `14-Asset IMPACT Comparator — Before vs After Calibration (${calibration.calibration_issue ?? "I-075"} · ${horizon === 5 ? "5d" : "20d"} Horizon)`
        }
        stage="MAIN"
        beginnerSummary={
          isId
            ? "Grafik dan tabel ini membandingkan performa PIT sebelum vs sesudah kalibrasi I-075, dilengkapi uji Newey-West HAC, Circular Block Bootstrap, Non-Overlapping Subsample, BH-FDR, serta perbandingan D=0 vs D+1. Trade-off jujur pada YM1 ditampilkan terbuka."
            : "Compares PIT performance before vs after I-075 calibration with Newey-West HAC, Circular Block Bootstrap, Non-Overlapping Subsample, BH-FDR, and D=0 vs D+1 execution checks. The honest YM1 trade-off is displayed openly."
        }
      >
        <div className="space-y-4">
          {cohort === "long_history" && (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={beforeAfterChartData} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.45} />
                  <XAxis dataKey="symbol" tick={{ fontSize: 10, fill: "var(--ink-secondary)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--ink-muted)" }} />
                  <ReferenceLine y={0} stroke="var(--ink-muted)" />
                  <Tooltip
                    cursor={RECHARTS_BAR_CURSOR}
                    content={
                      <ChartTooltip
                        valueFormatter={(v) => (typeof v === "number" ? fmtSignedNum(v, 3) : String(v))}
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="before"
                    name={isId ? `Sharpe Sebelum (${horizon === 5 ? "5d" : "20d"})` : `Sharpe Before (${horizon === 5 ? "5d" : "20d"})`}
                    fill="var(--ink-muted)"
                    radius={[2, 2, 0, 0]}
                   isAnimationActive={false}/>
                  <Bar
                    dataKey="after"
                    name={isId ? `Sharpe Sesudah I-075 (${horizon === 5 ? "5d" : "20d"})` : `Sharpe After I-075 (${horizon === 5 ? "5d" : "20d"})`}
                    fill="var(--accent-phi)"
                    radius={[2, 2, 0, 0]}
                   isAnimationActive={false}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  <th className="py-2 pr-3">{isId ? "Aset" : "Asset"}</th>
                  <th className="py-2 pr-3">Status</th>
                  {cohort === "long_history" ? (
                    <>
                      <th className="py-2 pr-3 text-right">n</th>
                      <th className="py-2 pr-3 text-right">Win%</th>
                      <th className="py-2 pr-3 text-right">
                        {execLag === "d0" ? "Long Sh (D=0)" : "Long Sh (D+1)"}
                      </th>
                      <th className="py-2 pr-3 text-right">
                        {horizon === 5 ? "I-075 5d Sh" : "I-075 20d Sh"}
                      </th>
                      <th className="py-2 pr-3 text-right">20d IC</th>
                      <th className="py-2 pr-3 text-right">MaxDD</th>
                      <th className="py-2 pr-3 text-right">hac_p / fdr_p</th>
                    </>
                  ) : (
                    <>
                      <th className="py-2 pr-3 text-right">Overlap n (20d)</th>
                      <th className="py-2 pr-3 text-right">Overlap Win%</th>
                      <th className="py-2 pr-3 text-right">Overlap Sharpe</th>
                      <th className="py-2 pr-3 text-right">Overlap fdr_p</th>
                    </>
                  )}
                  <th className="py-2">{isId ? "Catatan Empiris" : "Empirical Note"}</th>
                </tr>
              </thead>
              <tbody>
                {impactAssets.map((row) => {
                  const shBefore = horizon === 5 ? row.before_5d_sharpe : row.before_20d_sharpe
                  const shAfter = horizon === 5 ? row.after_5d_sharpe : row.after_20d_sharpe
                  const improved =
                    shBefore !== null && shAfter !== null && shAfter > shBefore
                  const regressed =
                    shBefore !== null && shAfter !== null && shAfter < shBefore
                  return (
                    <tr key={row.symbol} className="border-b border-border/50 align-top last:border-0">
                      <td className="font-mono-num py-2 pr-3">
                        <div className="font-semibold text-foreground">{row.symbol}</div>
                        <div className="text-[10px] text-[var(--ink-muted)]">{row.group}</div>
                      </td>
                      <td className="py-2 pr-3">
                        <Badge variant={assetStatusVariant(row.status)}>
                          {row.status ?? "AUDIT"}
                        </Badge>
                      </td>
                      {cohort === "long_history" ? (
                        <>
                          <td className="font-mono-num py-2 pr-3 text-right">
                            {row.long_n_signals.toLocaleString()}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right">
                            {fmtPct(row.long_win_rate)}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right">
                            {fmtSignedNum(
                              execLag === "d0" ? row.long_sharpe_d0 : row.long_sharpe_d1,
                              2
                            )}
                          </td>
                          <td
                            className={cn(
                              "font-mono-num py-2 pr-3 text-right font-semibold whitespace-nowrap",
                              improved
                                ? "text-[var(--semantic-profit)]"
                                : regressed
                                  ? "text-[var(--semantic-warn)]"
                                  : "text-foreground"
                            )}
                          >
                            {fmtSignedNum(shBefore, 3)} → {fmtSignedNum(shAfter, 3)}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right whitespace-nowrap">
                            {fmtSignedNum(row.before_20d_ic, 3)} → {fmtSignedNum(row.after_20d_ic, 3)}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right whitespace-nowrap">
                            {fmtPct(row.before_20d_max_dd, 0)} → {fmtPct(row.after_20d_max_dd, 0)}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right whitespace-nowrap">
                            {fmtPval(row.after_20d_hac_p)} / {fmtPval(row.long_fdr_p)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="font-mono-num py-2 pr-3 text-right">
                            {row.overlap_20d_signals !== null ? `${row.overlap_20d_signals}/41` : "—"}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right">
                            {fmtPct(row.overlap_20d_win_rate)}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right font-semibold">
                            {fmtSignedNum(row.overlap_20d_sharpe, 2)}
                          </td>
                          <td className="font-mono-num py-2 pr-3 text-right">
                            {fmtPval(row.overlap_20d_fdr_p)}
                          </td>
                        </>
                      )}
                      <td className="py-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
                        {isId ? row.note_id : row.note_en}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </FunnelPanel>

      <div className="grid gap-4 xl:grid-cols-2">
        <FunnelPanel
          title={
            isId
              ? "Hasil 4 Kuadran Dalio v2 (Long History 1973–2026)"
              : "Dalio Quadrant v2 Empirical Results (Long History 1973–2026)"
          }
          stage="LOCAL"
          glossaryKey="dalio_quadrant"
          beginnerSummary={
            isId
              ? "GOLDILOCKS memaksimalkan indeks/kripto sambil melemahkan DXY; REFLATION menguatkan DXY; STAGFLATION mematikan return ekuitas (ES1 60d Sharpe +0,03); DEFLATION adalah kuadran terbaik historis bagi XAUUSD 60d (FDR 0,0453)."
              : "GOLDILOCKS maximizes equities/crypto while weakening DXY; REFLATION lifts DXY; STAGFLATION stalls equities (ES1 60d Sharpe +0.03); DEFLATION is historically the strongest quadrant for 60d XAUUSD (FDR 0.0453)."
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  <th className="py-1.5 pr-2">{isId ? "Kuadran" : "Quadrant"}</th>
                  <th className="py-1.5 pr-2">{isId ? "Aset" : "Asset"}</th>
                  <th className="py-1.5 pr-2 text-right">H</th>
                  <th className="py-1.5 pr-2 text-right">Win%</th>
                  <th className="py-1.5 pr-2 text-right">Mean</th>
                  <th className="py-1.5 pr-2 text-right">
                    {execLag === "d0" ? "Sh D=0" : "Sh D+1"}
                  </th>
                  <th className="py-1.5 text-right">fdr_p</th>
                </tr>
              </thead>
              <tbody>
                {filteredDalio.map((row, idx) => {
                  const sh = execLag === "d0" ? row.sharpe_d0 : row.sharpe_d1
                  return (
                    <tr key={`${row.quadrant}-${row.asset}-${row.horizon}-${idx}`} className="border-b border-border/50 last:border-0">
                      <td className="py-1.5 pr-2">
                        <Badge
                          variant={
                            row.quadrant === "GOLDILOCKS"
                              ? "profit"
                              : row.quadrant === "STAGFLATION"
                                ? "loss"
                                : row.quadrant === "REFLATION"
                                  ? "warn"
                                  : "phi"
                          }
                        >
                          {row.quadrant}
                        </Badge>
                      </td>
                      <td className="font-mono-num py-1.5 pr-2 font-semibold">{row.asset}</td>
                      <td className="font-mono-num py-1.5 pr-2 text-right">{row.horizon}d</td>
                      <td className="font-mono-num py-1.5 pr-2 text-right">{fmtPct(row.win_rate)}</td>
                      <td className="font-mono-num py-1.5 pr-2 text-right">
                        {fmtPct(row.mean_ret, 2, true)}
                      </td>
                      <td
                        className={cn(
                          "font-mono-num py-1.5 pr-2 text-right font-semibold",
                          (sh ?? 0) >= 0.5
                            ? "text-[var(--semantic-profit)]"
                            : (sh ?? 0) < 0
                              ? "text-[var(--semantic-loss)]"
                              : "text-foreground"
                        )}
                      >
                        {fmtSignedNum(sh, 2)}
                      </td>
                      <td className="font-mono-num py-1.5 text-right">{fmtPval(row.fdr_p)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </FunnelPanel>

        <FunnelPanel
          title={
            isId
              ? "Hasil Kompas Utama v2 & Pilar A–F (Horizon 20d)"
              : "Master Compass v2 & Pillars A–F Results (20d Horizon)"
          }
          stage="LOCAL"
          glossaryKey="regime_score"
        >
          <div className="space-y-3">
            {calibration.kompas_utama?.xauusd_warning_id && (
              <div className="rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] px-3 py-2 text-[11px] leading-relaxed text-foreground">
                {isId
                  ? calibration.kompas_utama.xauusd_warning_id
                  : calibration.kompas_utama.xauusd_warning_en}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                    <th className="py-1.5 pr-2">{isId ? "Komponen" : "Component"}</th>
                    <th className="py-1.5 pr-2">{isId ? "Aset" : "Asset"}</th>
                    <th className="py-1.5 pr-2 text-right">Sharpe</th>
                    <th className="py-1.5 pr-2 text-right">hac_p</th>
                    <th className="py-1.5">{isId ? "Evaluasi" : "Evaluation"}</th>
                  </tr>
                </thead>
                <tbody>
                  {(calibration.kompas_utama?.rows ?? []).map((row, idx) => (
                    <tr key={`${row.component}-${row.asset}-${idx}`} className="border-b border-border/50 last:border-0">
                      <td className="py-1.5 pr-2 font-medium text-foreground">{row.component}</td>
                      <td className="font-mono-num py-1.5 pr-2">{row.asset}</td>
                      <td
                        className={cn(
                          "font-mono-num py-1.5 pr-2 text-right font-semibold",
                          (row.sharpe_d0 ?? 0) >= 0.4
                            ? "text-[var(--semantic-profit)]"
                            : (row.sharpe_d0 ?? 0) < 0
                              ? "text-[var(--semantic-loss)]"
                              : "text-foreground"
                        )}
                      >
                        {fmtSignedNum(row.sharpe_d0, 2)}
                      </td>
                      <td className="font-mono-num py-1.5 pr-2 text-right">{fmtPval(row.hac_p)}</td>
                      <td className="py-1.5 text-[11px] text-[var(--ink-secondary)]">
                        {isId ? row.note_id : row.note_en}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </FunnelPanel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {calibration.ebp_case_study && (
          <FunnelPanel
            title={
              isId
                ? `Studi Kasus FEDBOARD:EBP (${calibration.ebp_case_study.span} · n=${calibration.ebp_case_study.total_months} Bulan)`
                : `Case Study: FEDBOARD:EBP (${calibration.ebp_case_study.span} · n=${calibration.ebp_case_study.total_months} Months)`
            }
            stage="LOCAL"
            provenanceSeriesId="FEDBOARD:EBP"
            beginnerSummary={
              isId
                ? calibration.ebp_case_study.takeaway_id
                : calibration.ebp_case_study.takeaway_en
            }
            headerRight={
              <Badge variant="phi">lag +{calibration.ebp_case_study.publication_lag_days}d</Badge>
            }
          >
            <div className="space-y-3">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ebpChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.45} />
                    <XAxis dataKey="regime" tick={{ fontSize: 10, fill: "var(--ink-secondary)" }} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--ink-muted)" }} unit="%" />
                    <Tooltip
                      cursor={RECHARTS_BAR_CURSOR}
                      content={
                        <ChartTooltip
                          valueFormatter={(v) => (typeof v === "number" ? `${v.toFixed(2)}%` : String(v))}
                        />
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="us500Mean" name="US500 1M Mean (%)" fill="var(--semantic-profit)" radius={[2, 2, 0, 0]}  isAnimationActive={false}/>
                    <Bar dataKey="us500Std" name="US500 1M Risk Std (%)" fill="var(--semantic-loss)" radius={[2, 2, 0, 0]}  isAnimationActive={false}/>
                    <Bar dataKey="xauusdMean" name="XAUUSD 1M Mean (%)" fill="var(--accent-phi)" radius={[2, 2, 0, 0]}  isAnimationActive={false}/>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                      <th className="py-1.5 pr-2">{isId ? "Rezim EBP" : "EBP Regime"}</th>
                      <th className="py-1.5 pr-2 text-right">n</th>
                      <th className="py-1.5 pr-2 text-right">US500 1M</th>
                      <th className="py-1.5 pr-2 text-right">US500 Std</th>
                      <th className="py-1.5 pr-2 text-right">US500 3M Med</th>
                      <th className="py-1.5 text-right">XAUUSD 1M</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calibration.ebp_case_study.regimes.map((r) => (
                      <tr key={r.regime} className="border-b border-border/50 last:border-0">
                        <td className="py-1.5 pr-2">
                          <div className="font-mono-num font-semibold text-foreground">{r.regime}</div>
                          <div className="text-[10px] text-[var(--ink-muted)]">
                            {isId ? r.label_id : r.label_en}
                          </div>
                        </td>
                        <td className="font-mono-num py-1.5 pr-2 text-right">{r.n_months}</td>
                        <td className="font-mono-num py-1.5 pr-2 text-right">{fmtPct(r.us500_1m_mean, 2, true)}</td>
                        <td className="font-mono-num py-1.5 pr-2 text-right font-semibold text-[var(--semantic-loss)]">
                          {fmtPct(r.us500_1m_std, 2)}
                        </td>
                        <td className="font-mono-num py-1.5 pr-2 text-right">{fmtPct(r.us500_3m_median, 2, true)}</td>
                        <td className="font-mono-num py-1.5 text-right font-semibold text-[var(--accent-phi)]">
                          {fmtPct(r.xauusd_1m_mean, 2, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </FunnelPanel>
        )}

        {calibration.fcig_case_study && (
          <FunnelPanel
            title={
              isId
                ? calibration.fcig_case_study.title_id
                : calibration.fcig_case_study.title_en
            }
            stage="LOCAL"
            provenanceSeriesId={calibration.fcig_case_study.series_id}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Level Mentah (< 0)" : "Raw Level (< 0)"}
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-loss)]">
                    IC {fmtSignedNum(calibration.fcig_case_study.raw_level_ic_btc, 3)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--ink-secondary)]">
                    {isId ? "Terbalik (dasar siklus 2022–23)" : "Inverted (2022–23 trough)"}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    BTCUSD Δ3m Impulse
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-profit)]">
                    IC {fmtSignedNum(calibration.fcig_case_study.impulse_3m_ic_btc, 3)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--ink-secondary)]">
                    {isId ? "Kausalitas benar" : "Sound causality"}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] p-3">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    ETHUSD Δ3m Impulse
                  </div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-profit)]">
                    IC {fmtSignedNum(calibration.fcig_case_study.impulse_3m_ic_eth, 3)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--ink-secondary)]">
                    ±{calibration.fcig_case_study.threshold_pp.toFixed(2)} pp / 3m
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? calibration.fcig_case_study.explanation_id
                  : calibration.fcig_case_study.explanation_en}
              </p>

              <div className="flex items-center justify-between rounded-[4px] border border-border bg-secondary/40 px-3 py-2 text-[11px]">
                <span className="font-mono-num text-[var(--ink-muted)]">
                  Ajello et al. (2023, Federal Reserve Board FEDS Notes)
                </span>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => openSeriesProvenance(calibration.fcig_case_study!.series_id)}
                >
                  {calibration.fcig_case_study.series_id}
                </Button>
              </div>
            </div>
          </FunnelPanel>
        )}
      </div>

      <FunnelPanel
        title={
          isId
            ? "Peta Klasifikasi Driver (Edge vs Noise · Spearman IC, BH-FDR & Ablasi ΔSharpe)"
            : "Driver Classification Map (Edge vs Noise · Spearman IC, BH-FDR & Ablation ΔSharpe)"
        }
        stage="AUDIT"
        beginnerSummary={
          isId
            ? "Menampilkan secara jujur driver mana yang terbukti menghasilkan edge (CONFIRMED_EDGE), kondisional (CONDITIONAL_EDGE), maupun noise/kontraproduktif yang telah dipangkas atau dicabut di I-075."
            : "Displays candidly which drivers deliver confirmed edge (CONFIRMED_EDGE), conditional edge (CONDITIONAL_EDGE), or noise/drag that was reduced or dropped in I-075."
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1">
            {["ALL", "GOLD_METALS", "INDICES", "CRYPTO", "FX", "ENERGY"].map((grp) => (
              <Button
                key={grp}
                size="xs"
                variant={edgeGroup === grp ? "default" : "secondary"}
                onClick={() => setEdgeGroup(grp)}
              >
                {grp}
              </Button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  <th className="py-2 pr-3">{isId ? "Kelas" : "Class"}</th>
                  <th className="py-2 pr-3">Driver / Indikator</th>
                  <th className="py-2 pr-3 text-right">n</th>
                  <th className="py-2 pr-3 text-right">IC (20d)</th>
                  <th className="py-2 pr-3 text-right">fdr_p</th>
                  <th className="py-2 pr-3 text-right">ΔSharpe</th>
                  <th className="py-2 pr-3">{isId ? "Klasifikasi" : "Class"}</th>
                  <th className="py-2">{isId ? "Makna Praktis" : "Practical Meaning"}</th>
                </tr>
              </thead>
              <tbody>
                {edgeRows.map((row, idx) => (
                  <tr key={`${row.group}-${row.name}-${idx}`} className="border-b border-border/50 align-top last:border-0">
                    <td className="font-mono-num py-2 pr-3 text-[10px] text-[var(--ink-muted)]">
                      {row.group}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-mono-num font-semibold text-foreground">{row.name}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">{row.kind}</div>
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right">{row.n.toLocaleString()}</td>
                    <td className="font-mono-num py-2 pr-3 text-right">{fmtSignedNum(row.ic, 4)}</td>
                    <td className="font-mono-num py-2 pr-3 text-right">{fmtPval(row.fdr_p)}</td>
                    <td
                      className={cn(
                        "font-mono-num py-2 pr-3 text-right font-semibold",
                        (row.delta_sharpe ?? 0) > 0.02
                          ? "text-[var(--semantic-profit)]"
                          : (row.delta_sharpe ?? 0) < -0.02
                            ? "text-[var(--semantic-loss)]"
                            : "text-[var(--ink-secondary)]"
                      )}
                    >
                      {fmtSignedNum(row.delta_sharpe, 3)}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant={edgeClassVariant(row.classification)}>
                        {row.classification}
                      </Badge>
                    </td>
                    <td className="py-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
                      {isId ? row.note_id : row.note_en}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </FunnelPanel>
    </div>
  )
}
