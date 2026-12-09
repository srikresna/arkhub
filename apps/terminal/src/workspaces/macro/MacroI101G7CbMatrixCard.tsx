import { Fragment, useMemo, useState } from "react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from "recharts"
import { CaretDown, CaretRight, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { buildG7CbMatrixReceipt } from "@/lib/auditReceipts"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  fmtFixed,
  fmtSigned,
  isNum,
  useMacroExpansionData,
  type G7CbBankRow
} from "./useMacroExpansionData"

const BANK_ORDER = ["FED", "ECB", "BOE", "BOJ", "RBA", "BOC", "SNB", "RBNZ"] as const

const BANK_LABELS: Readonly<Record<string, { readonly en: string; readonly id: string; readonly anchorSid: string }>> = {
  FED: { en: "Federal Reserve", id: "Federal Reserve", anchorSid: "FRED:DFF" },
  ECB: { en: "European Central Bank", id: "Bank Sentral Eropa", anchorSid: "FRED:ECBDFR" },
  BOE: { en: "Bank of England", id: "Bank of England", anchorSid: "GLOBAL:POLICY_BOE" },
  BOJ: { en: "Bank of Japan", id: "Bank of Japan", anchorSid: "GLOBAL:POLICY_BOJ" },
  RBA: { en: "Reserve Bank of Australia", id: "Reserve Bank of Australia", anchorSid: "RBA:FIRMMCRTD" },
  BOC: { en: "Bank of Canada", id: "Bank of Canada", anchorSid: "BOC:TARGET_RATE" },
  SNB: { en: "Swiss National Bank", id: "Swiss National Bank", anchorSid: "SNB:SARON_ON" },
  RBNZ: { en: "Reserve Bank of New Zealand", id: "Reserve Bank of New Zealand", anchorSid: "GLOBAL:POLICY_RBNZ" }
}

export const METHOD_SHORT: Readonly<Record<string, string>> = {
  fedwatch_zq_futures: "FedWatch ZQ",
  estrwatch_esr_joint_svd: "€STR ESR SVD",
  boe_sonia_ois_continuous_log_df: "SONIA Log-DF",
  boj_jsda_trr_jgb_df: "JSDA TRR",
  rba_f17_ags_zero_coupon_proxy: "RBA F1/F17",
  boc_valet_goc2y_terminal_proxy: "Valet CORRA/2Y",
  tmx_cra_corra_ois_futures: "TMX CRA OIS Futures",
  boc_valet_tbill_curve_bootstrap: "BoC Valet T-Bill Curve",
  snb_saron_forward_h2_h5_ch2y: "SARON H2–H5",
  rbnz_bkbm_swap_continuous_df: "BKBM/Swap DF"
}

function bpColor(v: number | null | undefined): string {
  if (!isNum(v) || Math.abs(v) < 1) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-loss)" : "var(--semantic-profit)"
}

function divColor(v: number | null | undefined): string {
  if (!isNum(v) || Math.abs(v) < 5) return "var(--ink-muted)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function fmtProbRow(
  ease: number | null | undefined,
  hold: number | null | undefined,
  hike: number | null | undefined
): { readonly ease: string; readonly hold: string; readonly hike: string } {
  const e = isNum(ease) ? ease : null
  const h = isNum(hold) ? hold : null
  const k = isNum(hike) ? hike : null
  const rowSum = (e ?? 0) + (h ?? 0) + (k ?? 0)
  const mult = rowSum > 0 && rowSum <= 1.5 ? 100 : 1
  const fmt = (v: number | null) => (v === null ? "—" : `${(v * mult).toFixed(0)}%`)
  return { ease: fmt(e), hold: fmt(h), hike: fmt(k) }
}

interface MacroI101G7CbMatrixCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function MacroI101G7CbMatrixCard({
  isId,
  deepBundles,
  asOfUtc
}: MacroI101G7CbMatrixCardProps) {
  const { theme, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)
  const { free, asOfUtc: expAsOf, isLoading } = useMacroExpansionData(deepBundles)
  const [expandedBank, setExpandedBank] = useState<string | null>("FED")

  const matrix = free?.g7CbMatrix ?? null

  const rows = useMemo<readonly G7CbBankRow[]>(() => {
    const raw = matrix?.banks ?? []
    if (raw.length === 0) return []
    const rank = new Map<string, number>(BANK_ORDER.map((b, i) => [b, i]))
    return [...raw].sort((a, b) => (rank.get(a.bank) ?? 99) - (rank.get(b.bank) ?? 99))
  }, [matrix?.banks])

  const fedRow = useMemo(() => rows.find((r) => r.bank === "FED") ?? null, [rows])
  const bojRow = useMemo(() => rows.find((r) => r.bank === "BOJ") ?? null, [rows])
  const resolvedAsOf = matrix?.asOf ?? expAsOf ?? asOfUtc ?? "—"
  const matrixReceipt = useMemo(
    () =>
      rows.length > 0
        ? buildG7CbMatrixReceipt({
            asOf: resolvedAsOf,
            banks: rows
          })
        : null,
    [rows, resolvedAsOf]
  )

  return (
    <FunnelPanel
      className="min-w-0 max-w-full"
      title={
        isId
          ? "Matriks Harga Suku Bunga G8 CB Matrix (8 CB) & Suku Bunga Terminal"
          : "G8 CB Matrix (8 CB) · Central Bank Rate Pricing & Terminal Rate"
      }
      stage="MAIN"
      glossaryKey="g7_cb_pricing_matrix"
      asOfUtc={matrix?.asOf ?? expAsOf ?? asOfUtc}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {matrixReceipt && <AuditMathButton receipt={matrixReceipt} />}
          {rows.length > 0 && (
            <AuditExportMenu
              title="G8 Central Bank Rate Pricing Matrix"
              formula="PolicyDivVsFed_bp = Priced12M_CB - Priced12M_Fed"
              csvFilename="arkwatch-g8-cb-matrix.csv"
              csvHeaders={[
                "bank",
                "currency",
                "current_rate_pct",
                "next_meeting_date",
                "next_meeting_bp",
                "priced_12m_bp",
                "terminal_rate_pct",
                "terminal_date",
                "div_vs_fed_bp"
              ]}
              csvRows={rows.map((r) => [
                r.bank,
                r.currency,
                r.currentRate,
                r.nextMeetingDate,
                r.nextMeetingImpliedBp,
                r.pricedBp12m,
                r.terminalRate,
                r.terminalDate,
                r.policyDivergenceVsFedBp
              ])}
              seriesIds={rows.map((r) => `CBWATCH:${r.bank}_PRICED_12M_BP`)}
            />
          )}
          {isNum(fedRow?.marketMinusDotPlotBp) && (
            <Badge variant={Math.abs(fedRow.marketMinusDotPlotBp) >= 25 ? "warn" : "phi"}>
              {isId ? "Pasar−Dot" : "Mkt−Dot"} {fmtSigned(fedRow.marketMinusDotPlotBp, 0, "bp")}
              {fedRow.dotPlotTargetYear ? ` (${fedRow.dotPlotTargetYear})` : ""}
            </Badge>
          )}
          {bojRow?.gcRepoSpecialnessFlag && (
            <Badge variant="warn">
              <Warning size={11} aria-hidden="true" />
              BOJ GC-Repo {fmtSigned(bojRow.gcRepoBasisBp, 1, "bp")}
            </Badge>
          )}
          {isNum(matrix?.populatedCount) && (
            <Badge variant="outline">
              {matrix.populatedCount}/{matrix.bankCount ?? 8} CB
            </Badge>
          )}
        </div>
      }
      beginnerSummary={
        isId
          ? "Membandingkan suku bunga acuan saat ini, proyeksi rapat berikutnya, total kenaikan/pemangkasan terharga 12 bulan, suku bunga terminal, dan divergensi kebijakan terhadap The Fed pada 8 bank sentral utama (G8). Klik baris mana pun untuk membuka jalur per rapat & catatan metodologi."
          : "Compares current policy rates, next-meeting implied moves, 12-month priced hikes/cuts, terminal rates, and policy divergence vs the Fed across 8 major central banks (G8). Click any row to expand the meeting-by-meeting path and methodology notes."
      }
    >
      {isLoading ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Memuat matriks harga bank sentral G8 CB Matrix (8 CB)..." : "Loading G8 CB Matrix (8 CB) central bank pricing..."}
        </div>
      ) : rows.length === 0 ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot matriks harga bank sentral G8 CB Matrix (8 CB)."
            : "Awaiting G8 CB Matrix (8 CB) central bank pricing snapshot."}
        </div>
      ) : (
        <div className="min-w-0 max-w-full space-y-3 text-xs">
          <div className="max-w-full overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-2">{isId ? "Bank Sentral" : "Central Bank"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Rate Saat Ini" : "Current"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Rapat Berikutnya" : "Next Meeting"}</th>
                  <th className="px-2 py-2 text-right">
                    <div>{isId ? "Terharga 12B" : "12M Priced"}</div>
                    <div className="text-[8px] font-normal normal-case text-[var(--ink-muted)]">
                      {isId ? "hijau=pangkas · merah=naik" : "green=cut · red=hike"}
                    </div>
                  </th>
                  <th className="px-2 py-2 text-right">{isId ? "Terminal" : "Terminal"}</th>
                  <th className="px-2.5 py-2 text-right">
                    <div>{isId ? "Div vs Fed" : "Div vs Fed"}</div>
                    <div className="text-[8px] font-normal normal-case text-[var(--ink-muted)]">
                      {isId ? "hijau=lebih hawkish dr Fed" : "green=hawkish vs Fed"}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {rows.map((row) => {
                  const isOpen = expandedBank === row.bank
                  const meta = BANK_LABELS[row.bank]
                  const methodLabel = row.method ? (METHOD_SHORT[row.method] ?? row.method) : "—"
                  const meetings = row.meetings ?? []
                  const chartData = meetings
                    .filter((m) => isNum(m.impliedRate))
                    .map((m) => ({
                      date: m.meetingDate.slice(2, 10),
                      impliedRate: Number((m.impliedRate ?? 0).toFixed(3))
                    }))

                  return (
                    <Fragment key={row.bank}>
                      <tr
                        tabIndex={0}
                        onClick={() => setExpandedBank(isOpen ? null : row.bank)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            setExpandedBank(isOpen ? null : row.bank)
                          }
                        }}
                        className="cursor-pointer transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                        style={isOpen ? { background: "var(--accent-phi-soft)" } : undefined}
                      >
                        <td className="px-2.5 py-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={`${isId ? "Buka rincian" : "Toggle details"} ${row.bank}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                setExpandedBank(isOpen ? null : row.bank)
                              }}
                              className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[3px] text-[var(--ink-muted)] hover:text-foreground"
                            >
                              {isOpen ? <CaretDown size={12} /> : <CaretRight size={12} />}
                            </button>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-foreground">{row.bank}</span>
                                <span className="text-[10px] text-[var(--accent-phi)]">{row.currency}</span>
                                <span className="rounded-[2px] border border-border bg-background/70 px-1 py-0.2 text-[9px] text-[var(--ink-muted)]">
                                  {methodLabel}
                                </span>
                                {row.bank === "FED" && isNum(row.marketMinusDotPlotBp) && (
                                  <Badge variant={Math.abs(row.marketMinusDotPlotBp) >= 25 ? "warn" : "outline"}>
                                    Mkt−Dot {fmtSigned(row.marketMinusDotPlotBp, 0, "bp")}
                                  </Badge>
                                )}
                                {row.bank === "BOJ" && row.gcRepoSpecialnessFlag && (
                                  <Badge variant="warn">
                                    GC-Repo {fmtSigned(row.gcRepoBasisBp, 1, "bp")}
                                  </Badge>
                                )}
                                {row.bank === "BOC" && isNum(row.corraTargetBasisBp) && Math.abs(row.corraTargetBasisBp) >= 3 && (
                                  <Badge variant="outline">
                                    CORRA {fmtSigned(row.corraTargetBasisBp, 1, "bp")}
                                  </Badge>
                                )}
                              </div>
                              <div className="font-sans text-[10px] text-[var(--ink-muted)]">
                                {meta ? (isId ? meta.id : meta.en) : row.bank}
                                {row.asOf ? ` · ${row.asOf}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right font-semibold text-foreground">
                          {fmtFixed(row.currentRate, 2, "%")}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <div style={{ color: bpColor(row.nextMeetingImpliedBp) }} className="font-semibold">
                            {fmtSigned(row.nextMeetingImpliedBp, 1, " bp")}
                          </div>
                          <div className="text-[9px] text-[var(--ink-muted)]">
                            {row.nextMeetingDate ?? "—"}
                          </div>
                        </td>
                        <td
                          className="px-2 py-2 text-right font-semibold"
                          style={{ color: bpColor(row.pricedBp12m) }}
                        >
                          {fmtSigned(row.pricedBp12m, 1, " bp")}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <div className="font-semibold text-foreground">
                            {fmtFixed(row.terminalRate, 2, "%")}
                          </div>
                          <div className="text-[9px] text-[var(--ink-muted)]">
                            {row.terminalDate ?? "—"}
                          </div>
                        </td>
                        <td
                          className="px-2.5 py-2 text-right font-semibold"
                          style={{ color: divColor(row.policyDivergenceVsFedBp) }}
                        >
                          {row.bank === "FED"
                            ? "Base (0)"
                            : fmtSigned(row.policyDivergenceVsFedBp, 1, " bp")}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-secondary/35">
                          <td colSpan={6} className="p-3">
                            <div className="min-w-0 max-w-full space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                                    {row.bank} · {isId ? "Jalur Suku Bunga Per Rapat" : "Meeting-by-Meeting Implied Path"}
                                  </span>
                                  {row.diagnostics && isNum(row.diagnostics.rmsBp) && (
                                    <Badge variant="outline">
                                      RMS {row.diagnostics.rmsBp.toFixed(1)}bp
                                      {isNum(row.diagnostics.knotCount) ? ` · ${row.diagnostics.knotCount} knots` : ""}
                                    </Badge>
                                  )}
                                  {row.bank === "FED" && row.dotPlotByYear && Object.keys(row.dotPlotByYear).length > 0 && (
                                    <span className="rounded-[3px] border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                                      Dot Plot:{" "}
                                      {Object.entries(row.dotPlotByYear)
                                        .sort(([a], [b]) => a.localeCompare(b))
                                        .map(([yr, v]) => `${yr}: ${v.toFixed(2)}%`)
                                        .join(" · ")}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {meta && (
                                    <button
                                      type="button"
                                      onClick={() => openSeriesProvenance(meta.anchorSid)}
                                      className="cursor-pointer rounded-[3px] border border-border bg-background/70 px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
                                    >
                                      {meta.anchorSid}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openSeriesProvenance(`CBWATCH:${row.bank}_PRICED_12M_BP`)}
                                    className="cursor-pointer rounded-[3px] border border-border bg-background/70 px-2 py-0.5 text-[10px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
                                  >
                                    CBWATCH:{row.bank}_PRICED_12M_BP
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openSeriesProvenance(`CBWATCH:${row.bank}_TERMINAL_RATE`)}
                                    className="cursor-pointer rounded-[3px] border border-border bg-background/70 px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
                                  >
                                    CBWATCH:{row.bank}_TERMINAL_RATE
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                                <div className={chartData.length >= 2 ? "min-w-0 lg:col-span-7" : "min-w-0 lg:col-span-12"}>
                                  {meetings.length > 0 ? (
                                    <div className="max-h-56 max-w-full overflow-x-auto overflow-y-auto rounded-[4px] border border-border bg-background/60">
                                      <table className="w-full min-w-[440px] text-left text-[11px]">
                                        <thead className="sticky top-0 bg-secondary">
                                          <tr className="border-b border-border text-[9px] text-[var(--ink-muted)] uppercase">
                                            <th className="px-2 py-1.5">{isId ? "Rapat" : "Meeting"}</th>
                                            <th className="px-2 py-1.5 text-right">{isId ? "Rate Implisit" : "Implied"}</th>
                                            <th className="px-2 py-1.5 text-right">{isId ? "Langkah" : "Step"}</th>
                                            <th className="px-2 py-1.5 text-right">{isId ? "Kumulatif" : "Cumul."}</th>
                                            <th className="px-2 py-1.5 text-right text-[var(--semantic-profit)]">Ease</th>
                                            <th className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">Hold</th>
                                            <th className="px-2 py-1.5 text-right text-[var(--semantic-loss)]">Hike</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                          {meetings.slice(0, 12).map((m) => {
                                            const probs = fmtProbRow(m.probEase, m.probHold, m.probHike)
                                            return (
                                            <tr key={`${row.bank}-${m.meetingDate}`}>
                                              <td className="px-2 py-1 text-foreground">{m.meetingDate}</td>
                                              <td className="px-2 py-1 text-right font-semibold text-foreground">
                                                {fmtFixed(m.impliedRate, 2, "%")}
                                              </td>
                                              <td
                                                className="px-2 py-1 text-right"
                                                style={{ color: bpColor(m.stepBp) }}
                                              >
                                                {fmtSigned(m.stepBp, 1, "bp")}
                                              </td>
                                              <td
                                                className="px-2 py-1 text-right text-[var(--ink-secondary)]"
                                              >
                                                {fmtSigned(m.cumulativeBp, 1, "bp")}
                                              </td>
                                              <td className="px-2 py-1 text-right text-[var(--semantic-profit)]">
                                                {probs.ease}
                                              </td>
                                              <td className="px-2 py-1 text-right text-[var(--ink-secondary)]">
                                                {probs.hold}
                                              </td>
                                              <td className="px-2 py-1 text-right text-[var(--semantic-loss)]">
                                                {probs.hike}
                                              </td>
                                            </tr>
                                            )
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    <div className="hairline-subtle flex h-24 items-center justify-center text-[11px] text-[var(--ink-muted)]">
                                      {isId
                                        ? "Belum ada titik kurva rapat mendatang untuk bank sentral ini."
                                        : "No upcoming meeting pricing nodes available for this central bank."}
                                    </div>
                                  )}
                                </div>

                                {chartData.length >= 2 && (
                                  <div className="min-w-0 rounded-[4px] border border-border bg-background/60 p-2.5 lg:col-span-5">
                                    <div className="mb-1 text-[10px] text-[var(--ink-muted)] uppercase">
                                      {row.bank} {isId ? "Kurva Rate Implisit (%)" : "Implied Rate Path (%)"}
                                    </div>
                                    <div className="h-44 w-full">
                                      <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={chartData} margin={{ left: 0, right: 10, top: 6, bottom: 0 }}>
                                          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                                          <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={18} />
                                          <YAxis domain={["auto", "auto"]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} />
                                          <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                                          {isNum(row.currentRate) && (
                                            <ReferenceLine y={row.currentRate} stroke="var(--border-strong)" strokeDasharray="3 3" />
                                          )}
                                          <Line
                                            type="stepAfter"
                                            dataKey="impliedRate"
                                            name={`${row.bank} Implied (%)`}
                                            stroke={palette.gold}
                                            strokeWidth={2}
                                            dot={{ r: 3 }}
                                            isAnimationActive={false}
                                          />
                                        </LineChart>
                                      </ResponsiveContainer>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {row.methodologyCaveat && (
                                <div className="rounded-[4px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn-soft)]/30 px-2.5 py-2 font-sans text-[11px] leading-snug text-[var(--ink-secondary)]">
                                  <span className="font-mono-num mr-1.5 text-[10px] font-semibold text-[var(--semantic-warn)] uppercase">
                                    {isId ? "Catatan Metodologi:" : "Methodology Caveat:"}
                                  </span>
                                  {row.methodologyCaveat}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
            <span>
              {isId
                ? "Klik baris bank sentral untuk membuka jalur probabilitas per rapat, grafik rate implisit, dan batasan metodologi kurva."
                : "Click any central bank row to inspect meeting-by-meeting probabilities, implied path chart, and curve caveats."}
            </span>
            <span className="font-mono-num">
              {isId
                ? "Polaritas warna: Terharga 12B (hijau = pelonggaran) · Div vs Fed = 12B CB − 12B Fed (hijau = relatif lebih hawkish, mendukung mata uang lokal)"
                : "Color polarity: 12M Priced (green = easing) · Div vs Fed = 12M CB − 12M Fed (green = relatively hawkish vs Fed, supportive for local FX)"}
            </span>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
