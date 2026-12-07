import { useMemo } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { BookOpen, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8CbScorecard } from "@/lib/api"
import { buildG8ImpliedRatePathReceipt } from "@/lib/auditReceipts"
import { useChartPalette } from "@/lib/chartPalette"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip } from "@/components/charts/ChartTooltip"
import { CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { GlossaryTerm } from "../../../components/MicroGlossaryTerm"
import { resolveFxPolicyDirectionColor } from "./fxG8Helpers"

const BANK_PRIMARY_SERIES: Readonly<Record<string, string>> = {
  FED: "FRED:DFF",
  ECB: "FRED:ECBDFR",
  BOE: "GLOBAL:POLICY_BOE",
  BOJ: "GLOBAL:POLICY_BOJ",
  RBA: "GLOBAL:POLICY_RBA",
  BOC: "BOC:TARGET_RATE",
  SNB: "SNB:SARON_ON",
  RBNZ: "RBNZ:OCR"
}

const BANK_NAMES: Readonly<Record<string, string>> = {
  FED: "Federal Reserve",
  ECB: "European Central Bank",
  BOE: "Bank of England",
  BOJ: "Bank of Japan",
  RBA: "Reserve Bank of Australia",
  BOC: "Bank of Canada",
  SNB: "Swiss National Bank",
  RBNZ: "Reserve Bank of New Zealand"
}

function fmtPct(v: number | null | undefined, digits = 2): string {
  return isNum(v) ? `${v.toFixed(digits)}%` : "—"
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

function stanceBadgeVariant(stance: string): "phi" | "outline" | "secondary" {
  const up = stance.toUpperCase()
  if (up.includes("HIKE") || up === "HAWKISH") return "phi"
  if (up.includes("CUT") || up === "DOVISH") return "outline"
  return "secondary"
}

function humanizeStance(stance: string, isId: boolean): string {
  const up = stance.toUpperCase()
  if (up === "HIKES_PRICED") return isId ? "Harga Naik (CCY+)" : "Hikes Priced (CCY+)"
  if (up === "CUTS_PRICED") return isId ? "Harga Turun (CCY−)" : "Cuts Priced (CCY−)"
  if (up === "HOLD_PRICED") return isId ? "Harga Tahan" : "Hold Priced"
  if (up === "HAWKISH") return "Hawkish (CCY+)"
  if (up === "DOVISH") return "Dovish (CCY−)"
  return isId ? "Netral" : "Neutral"
}

interface FxG8CentralBankScorecardProps {
  readonly isId: boolean
  readonly scorecard: FxG8CbScorecard | null | undefined
  readonly pbocPolicyRate?: number | null
}

export function FxG8CentralBankScorecard({
  isId,
  scorecard,
  pbocPolicyRate
}: FxG8CentralBankScorecardProps) {
  const { theme, uiMode, openSeriesProvenance, openGlossary } = useTerminal()
  const isQuant = uiMode === "quant"
  const palette = useChartPalette(theme)

  const banks = scorecard?.banks ?? []
  const diff = scorecard?.policy_diffusion

  const chartData = useMemo(
    () =>
      banks.map((b) => ({
        bank: b.bank_code,
        currency: b.currency,
        impliedBp: isNum(b.implied_rate_path_bp) ? Number(b.implied_rate_path_bp.toFixed(1)) : null
      })),
    [banks]
  )

  const takeaway = useMemo(() => {
    if (!scorecard || banks.length === 0) return null
    const sorted = [...banks]
      .filter((b) => isNum(b.implied_rate_path_bp))
      .sort((a, b) => (b.implied_rate_path_bp ?? 0) - (a.implied_rate_path_bp ?? 0))
    const mostHawk = sorted[0]
    const mostDove = sorted[sorted.length - 1]
    if (!mostHawk || !mostDove) return null
    return isId
      ? `Pasar saat ini menghargai jalur paling hawkish pada ${mostHawk.bank_code} (${fmtSigned(mostHawk.implied_rate_path_bp, 0, " bp")}) dan paling dovish pada ${mostDove.bank_code} (${fmtSigned(mostDove.implied_rate_path_bp, 0, " bp")}), dengan difusi bersih G8 ${fmtSigned(diff?.net_diffusion_pct, 0, "%")}.`
      : `Markets currently price the most hawkish path for ${mostHawk.bank_code} (${fmtSigned(mostHawk.implied_rate_path_bp, 0, " bp")}) and the most dovish path for ${mostDove.bank_code} (${fmtSigned(mostDove.implied_rate_path_bp, 0, " bp")}), with G8 net diffusion at ${fmtSigned(diff?.net_diffusion_pct, 0, "%")}.`
  }, [banks, diff?.net_diffusion_pct, isId, scorecard])

  if (!scorecard || banks.length === 0) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu snapshot G8 Central Bank Scorecard (I-102)."
          : "Awaiting G8 Central Bank Scorecard snapshot (I-102)."}
      </Card>
    )
  }

  const totalCb = Math.max(1, banks.length)
  const hikePct = Math.round(((diff?.hiking_count ?? 0) / totalCb) * 100)
  const holdPct = Math.round(((diff?.holding_count ?? 0) / totalCb) * 100)
  const cutPct = Math.round(((diff?.cutting_count ?? 0) / totalCb) * 100)
  const liq13w = scorecard.g8_liquidity_impulse_13w_pct

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono-num text-xs font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? "Skor Bank Sentral G8 + PBoC & Jalur Suku Bunga Tersirat"
                : "G8 + PBoC Central Bank Scorecard & Implied Rate Path"}
            </h2>
            <Badge variant="phi">
              {banks.length} CB · {scorecard.as_of}
            </Badge>
          </div>
          {takeaway && (
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">{takeaway}</p>
          )}
          <p className="text-[11px] text-[var(--ink-muted)]">
            {isId
              ? "Polaritas FX: Hawkish / kenaikan suku bunga mendukung mata uang (CCY+, biru), berbeda dari risk-off ekuitas; Dovish / pemangkasan melemahkan mata uang (CCY−, ungu)."
              : "FX Polarity: Hawkish / hikes priced support the currency (CCY+, blue), unlike equity risk-off; Dovish / cuts priced weigh on the currency (CCY−, violet)."}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {isQuant && <AuditMathButton receipt={buildG8ImpliedRatePathReceipt(scorecard)} />}
          <button
            type="button"
            onClick={() => openGlossary("nelson_siegel_fx_curve")}
            className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary/40 text-[var(--ink-muted)] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] sm:min-h-7 sm:min-w-7"
            aria-label="Glossary G8 Rate Curve"
          >
            <BookOpen size={13} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Difusi Kebijakan G8" : "G8 Policy Diffusion"}
          </div>
          <div className="font-mono-num mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            <span style={{ color: palette.blue }}>{hikePct}% Hike</span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="text-foreground">{holdPct}% Hold</span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span style={{ color: palette.violet }}>{cutPct}% Cut</span>
          </div>
          <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-secondary)]">
            Net {fmtSigned(diff?.net_diffusion_pct, 0, "%")}
          </div>
        </div>

        <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Impuls Likuiditas G8 Δ13W" : "G8 Liquidity Impulse Δ13W"}
          </div>
          <div
            className="font-mono-num mt-1 text-sm font-semibold"
            style={{
              color: !isNum(liq13w) || liq13w === 0
                ? "var(--ink-primary)"
                : liq13w > 0
                  ? palette.violet
                  : palette.blue
            }}
          >
            {fmtSigned(liq13w, 2, "%")}
          </div>
          <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-secondary)]">
            {scorecard.g8_liquidity_banks_included}{" "}
            {isId ? "neraca (ekspansi = dilusi FX)" : "CB sheets (expansion = FX dilution)"}
          </div>
        </div>

        <button
          type="button"
          onClick={() => openSeriesProvenance("GLOBAL:POLICY_PBOC")}
          className="cursor-pointer rounded-[5px] border border-border bg-secondary/35 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
        >
          <div className="flex items-center gap-1.5">
            <CurrencyFlagBadge currency="CNY" size="xs" />
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              PBoC Reference
            </span>
          </div>
          <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
            {fmtPct(pbocPolicyRate, 2)}
          </div>
          <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-secondary)]">
            {isId ? "Konteks Asia / Komoditas" : "Asia / Commodity Context"}
          </div>
        </button>

        <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Intervensi Verbal Aktif" : "Active Verbal Warnings"}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {banks.filter((b) => b.verbal_intervention_active).length > 0 ? (
              banks
                .filter((b) => b.verbal_intervention_active)
                .map((b) => (
                  <Badge key={b.bank_code} variant="warn" className="gap-1 text-[9px]">
                    <Warning size={10} />
                    {b.bank_code}
                  </Badge>
                ))
            ) : (
              <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                {isId ? "Tidak ada" : "None active"}
              </span>
            )}
          </div>
          <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
            {isId ? "Jendela 48 jam" : "Trailing 48h wire"}
          </div>
        </div>
      </div>

      <div className="rounded-[5px] border border-border bg-background/50 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {isId
              ? "Jalur Suku Bunga Tersirat Pasar (2Y − Policy Rate, bp)"
              : "Market-Implied Rate Path (2Y − Policy Rate, bp)"}
          </span>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            +bp = {isId ? "Hawkish / CCY+" : "Hikes Priced / CCY+"} · −bp ={" "}
            {isId ? "Dovish / CCY−" : "Cuts Priced / CCY−"}
          </span>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis dataKey="bank" tick={{ fill: "var(--ink-secondary)", fontSize: 11 }} />
              <YAxis unit="bp" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine y={0} stroke="var(--border-strong)" />
              <Bar dataKey="impliedBp" name="2Y − Policy (bp)" isAnimationActive={false} radius={[3, 3, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.bank}
                    fill={
                      isNum(entry.impliedBp)
                        ? entry.impliedBp >= 15
                          ? palette.blue
                          : entry.impliedBp <= -15
                            ? palette.violet
                            : palette.gold
                        : palette.slate
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[5px] border border-border">
        <table className={isQuant ? "w-full min-w-[820px] text-left text-xs" : "w-full min-w-[540px] text-left text-xs"}>
          <thead>
            <tr className="border-b border-border bg-secondary/70 font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="px-2.5 py-2">{isId ? "Bank Sentral" : "Central Bank"}</th>
              <th className="px-2 py-2 text-right">{isId ? "Policy Rate" : "Policy"}</th>
              <th className="px-2 py-2 text-right">{isId ? "Jalur 2Y (bp)" : "Implied (bp)"}</th>
              <th className="px-2 py-2 text-center">{isId ? "Arah Pasar" : "Pricing"}</th>
              {isQuant && <th className="px-2 py-2 text-right">2Y / 10Y</th>}
              {isQuant && <th className="px-2 py-2 text-right">2s10s</th>}
              {isQuant && <th className="px-2 py-2 text-right">Real Rate</th>}
              {isQuant && <th className="px-2 py-2 text-right">BS Δ13W</th>}
              <th className="px-2.5 py-2 text-right">{isId ? "Nada / Rapat" : "Tone / Next"}</th>
            </tr>
          </thead>
          <tbody className="font-mono-num divide-y divide-border/60">
            {banks.map((b) => {
              const sid = BANK_PRIMARY_SERIES[b.bank_code] ?? "FRED:DFF"
              const bsDelta = b.balance_sheet_delta_13w_pct
              return (
                <tr
                  key={b.bank_code}
                  tabIndex={0}
                  role="button"
                  aria-label={`${b.bank_code} ${BANK_NAMES[b.bank_code] ?? b.bank_code}`}
                  onClick={() => openSeriesProvenance(sid)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      openSeriesProvenance(sid)
                    }
                  }}
                  className="cursor-pointer transition-colors hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                >
                  <td className="px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <CurrencyFlagBadge currency={b.currency} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">{b.bank_code}</span>
                          <span className="text-[10px] text-[var(--accent-phi)]">{b.currency}</span>
                          {b.verbal_intervention_active && (
                            <Badge variant="warn" className="px-1 py-0 text-[8px]">
                              VI
                            </Badge>
                          )}
                        </div>
                        <div className="truncate font-sans text-[10px] text-[var(--ink-muted)]">
                          {BANK_NAMES[b.bank_code] ?? b.bank_code}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-foreground">
                    {fmtPct(b.policy_rate, 2)}
                  </td>
                  <td
                    className="px-2 py-2 text-right font-semibold"
                    style={{ color: resolveFxPolicyDirectionColor(b.implied_rate_path_bp, theme) }}
                  >
                    {fmtSigned(b.implied_rate_path_bp, 0, " bp")}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <Badge variant={stanceBadgeVariant(b.pricing_stance)} className="text-[9px]">
                      {humanizeStance(b.pricing_stance, isId)}
                    </Badge>
                  </td>
                  {isQuant && (
                    <td className="px-2 py-2 text-right text-[var(--ink-secondary)]">
                      {fmtPct(b.y2_yield, 2)} / {fmtPct(b.y10_yield, 2)}
                    </td>
                  )}
                  {isQuant && (
                    <td className="px-2 py-2 text-right text-[var(--ink-secondary)]">
                      {fmtSigned(b.slope_2s10s_bp, 0, "bp")}
                    </td>
                  )}
                  {isQuant && (
                    <td className="px-2 py-2 text-right text-foreground">
                      {fmtSigned(b.real_policy_rate, 2, "%")}
                    </td>
                  )}
                  {isQuant && (
                    <td
                      className="px-2 py-2 text-right"
                      style={{
                        color: !isNum(bsDelta) || bsDelta === 0
                          ? "var(--ink-muted)"
                          : bsDelta > 0
                            ? palette.violet
                            : palette.blue
                      }}
                    >
                      {fmtSigned(bsDelta, 1, "%")}
                    </td>
                  )}
                  <td className="px-2.5 py-2 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Badge variant={stanceBadgeVariant(b.tone_stance)} className="text-[9px]">
                        {humanizeStance(b.tone_stance, isId)}
                        {isQuant ? ` ${fmtSigned(b.tone_score, 1)}` : ""}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-[9px] text-[var(--ink-muted)]">
                      {b.next_meeting_date ?? "—"}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[5px] border border-border bg-secondary/25 px-3 py-2 text-[11px]">
        <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
          {isId ? "Acuan Overnight G8:" : "G8 Overnight Benchmarks:"}
        </span>
        <GlossaryTerm termKey="corra_canada" label="CORRA (BoC)" className="font-mono-num text-[11px]" />
        <GlossaryTerm termKey="saron_switzerland" label="SARON (SNB)" className="font-mono-num text-[11px]" />
        <GlossaryTerm termKey="aonia_rba" label="AONIA (RBA)" className="font-mono-num text-[11px]" />
      </div>
    </Card>
  )
}
