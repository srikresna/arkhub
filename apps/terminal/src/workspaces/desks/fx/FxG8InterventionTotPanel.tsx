import { useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { Bell, BookOpen, Check, Info, Lightning, ShieldCheck, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type CreateWatchAlertRulePayload,
  type FxG8InterventionTotRadar
} from "@/lib/api"
import { buildSnbSightDepositsReceipt } from "@/lib/auditReceipts"
import { useChartPalette } from "@/lib/chartPalette"
import { formatMofYenBillions, isFiniteNum as isNum } from "@/lib/i096Format"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip } from "@/components/charts/ChartTooltip"
import { CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { GlossaryTerm } from "../../../components/MicroGlossaryTerm"
import { evaluateCarryCrashGate } from "./fxG8Helpers"

const FX_ALERT_PRESETS: readonly {
  readonly key: string
  readonly labelId: string
  readonly labelEn: string
  readonly descId: string
  readonly descEn: string
  readonly payload: Omit<CreateWatchAlertRulePayload, "channel">
}[] = [
  {
    key: "fx_snb_sight_dep_surge",
    labelId: "SNB Sight Deposits Surge (Z ≥ 2.0σ)",
    labelEn: "SNB Sight Deposits Surge (Z ≥ 2.0σ)",
    descId: "Deteksi proksi intervensi CHF mingguan SNB",
    descEn: "Weekly SNB CHF FX intervention proxy alert",
    payload: {
      name: "SNB Sight Deposits Surge (Z ≥ 2.0σ)",
      ruleType: "INSTITUTIONAL_TRIGGER",
      symbol: "fx_snb_sight_dep_surge",
      direction: "change",
      threshold: null
    }
  },
  {
    key: "fx_mof_jpy_intervention",
    labelId: "MoF Jepang Intervensi Resmi JPY",
    labelEn: "MoF Japan Official JPY Intervention",
    descId: "Notifikasi aksi intervensi yen resmi MoF dalam 14 hari",
    descEn: "Official Japan MoF yen intervention within 14D",
    payload: {
      name: "MoF Japan Official JPY Intervention",
      ruleType: "INSTITUTIONAL_TRIGGER",
      symbol: "fx_mof_jpy_intervention",
      direction: "change",
      threshold: null
    }
  },
  {
    key: "fx_carry_crash_gate",
    labelId: "Gerbang Tekanan Carry FX",
    labelEn: "FX Carry-Crash Stress Gate",
    descId: "OFR FSI ≥ 2.0, VIX ≥ 28, MOVE ≥ 120, atau XCCY Shortage",
    descEn: "OFR FSI ≥ 2.0, VIX ≥ 28, MOVE ≥ 120, or XCCY Shortage",
    payload: {
      name: "FX Carry-Crash Stress Gate",
      ruleType: "INSTITUTIONAL_TRIGGER",
      symbol: "fx_carry_crash_gate",
      direction: "change",
      threshold: null
    }
  },
  {
    key: "fx_cb_verbal_intervention",
    labelId: "Intervensi Verbal Bank Sentral G8",
    labelEn: "G8 CB Verbal Intervention Alert",
    descId: "Peringatan cepat rilis/pidato verbal intervention G8",
    descEn: "Immediate flag on G8 central bank verbal intervention",
    payload: {
      name: "G8 CB Verbal Intervention Alert",
      ruleType: "INSTITUTIONAL_TRIGGER",
      symbol: "fx_cb_verbal_intervention",
      direction: "change",
      threshold: null
    }
  }
]

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

export function scaleSnbHistoryToBillions(
  history: readonly { readonly ts?: string | null; readonly value?: number | null }[] | null | undefined
): readonly { readonly ts: string; readonly value: number }[] {
  return (history ?? [])
    .filter((pt) => isNum(pt.value))
    .map((pt) => ({
      ts: String(pt.ts ?? "").slice(5, 10),
      value: Number(((pt.value as number) / 1000).toFixed(2))
    }))
}

export function computeSnbYAxisDomain(
  points: readonly { readonly value: number }[]
): [number, number] {
  if (points.length === 0) return [0, 100]
  const vals = points.map((p) => p.value)
  const minV = Math.min(...vals)
  const maxV = Math.max(...vals)
  const pad = Math.max(10, (maxV - minV) * 0.35, maxV * 0.02)
  return [Math.max(0, Math.floor(minV - pad)), Math.ceil(maxV + pad)]
}

interface FxG8InterventionTotPanelProps {
  readonly isId: boolean
  readonly radar: FxG8InterventionTotRadar | null | undefined
  readonly asOf: string
  readonly fsiTotal?: number | null
  readonly vix?: number | null
  readonly move?: number | null
  readonly xccyShortageActive?: boolean
}

export function FxG8InterventionTotPanel({
  isId,
  radar,
  asOf,
  fsiTotal,
  vix,
  move,
  xccyShortageActive
}: FxG8InterventionTotPanelProps) {
  const { theme, uiMode, openSeriesProvenance, openGlossary, setAlertDrawerOpen } = useTerminal()
  const isQuant = uiMode === "quant"
  const palette = useChartPalette(theme)
  const queryClient = useQueryClient()

  const rulesQuery = useQuery({
    queryKey: ["watch", "alerts", "rules"],
    queryFn: watchApi.alertRules,
    staleTime: 60_000,
    retry: false
  })

  const createMutation = useMutation({
    mutationFn: (payload: Omit<CreateWatchAlertRulePayload, "channel">) =>
      watchApi.createAlertRule({ ...payload, channel: "in_app" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    }
  })

  const gate = useMemo(
    () => evaluateCarryCrashGate({ fsiTotal, vix, move, xccyShortageActive }),
    [fsiTotal, move, vix, xccyShortageActive]
  )

  const snbChart = useMemo(
    () => scaleSnbHistoryToBillions(radar?.snb_sight_deposits?.history),
    [radar?.snb_sight_deposits?.history]
  )

  const snbYDomain = useMemo(() => computeSnbYAxisDomain(snbChart), [snbChart])

  if (!radar) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu data Monitor Intervensi SNB / MoF & Terms of Trade Komoditas."
          : "Awaiting SNB / MoF Intervention Monitor & Commodity Terms-of-Trade data."}
      </Card>
    )
  }

  const snb = radar.snb_sight_deposits
  const mof = radar.mof_intervention
  if (!snb || !mof) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu data Monitor Intervensi SNB / MoF & Terms of Trade Komoditas."
          : "Awaiting SNB / MoF Intervention Monitor & Commodity Terms-of-Trade data."}
      </Card>
    )
  }

  const mofActive = Boolean(mof.active ?? mof.recent_active)
  const rules = rulesQuery.data?.rules ?? []
  const snbHasZ = isNum(snb.z_4w)
  const snbBadgeVariant = snb.surge_active ? "loss" : snbHasZ ? "profit" : "secondary"
  const snbBadgeLabel = snb.surge_active
    ? isId
      ? "Lonjakan Aktif"
      : "Surge Active"
    : snbHasZ
      ? "Normal"
      : "DATA PENDING"

  const totCards = [
    {
      ccy: "AUD",
      title: "RBA I2 Bulk Commodity ToT",
      block: radar.rba_i2_bulk,
      subBlock: radar.rba_i2_total,
      subLabel: "I2 Total"
    },
    {
      ccy: "CAD",
      title: "BoC BCPI Total Commodity ToT",
      block: radar.boc_bcpi_total,
      subBlock: radar.boc_bcpi_energy,
      subLabel: "BCPI Energy"
    },
    {
      ccy: "NZD",
      title: "RBNZ Commodity Terms of Trade",
      block: radar.rbnz_commodity_tot,
      subBlock: null,
      subLabel: null
    }
  ]

  const gateBadgeVariant =
    gate.status === "VETO_ACTIVE"
      ? "loss"
      : gate.status === "PARTIAL"
        ? "warn"
        : gate.status === "CLEAR"
          ? "profit"
          : "secondary"

  const gateBadgeLabel =
    gate.status === "VETO_ACTIVE"
      ? isId
        ? "Veto Aktif"
        : "Veto Active"
      : gate.status === "DATA_PENDING"
        ? "DATA PENDING"
        : gate.status === "PARTIAL"
          ? isId
            ? `Parsial (${gate.observedCount}/3)`
            : `Partial (${gate.observedCount}/3)`
          : isId
            ? "Aman"
            : "Clear"

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-secondary/25 px-3 py-2 text-xs">
        <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
          {isId ? "Monitor Intervensi SNB / MoF & Terms of Trade" : "SNB / MoF Intervention Monitor & Terms of Trade"}
        </span>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId ? "Sinkronisasi" : "Bundle"} {asOf}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="space-y-3 p-4 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CurrencyFlagBadge currency="CHF" size="md" />
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="font-mono-num text-xs font-semibold text-foreground uppercase">
                    <GlossaryTerm termKey="snb_sight_deposits" label="SNB Weekly Sight Deposits" /> (CHF B)
                  </h3>
                  <Badge variant={snbBadgeVariant}>
                    {snbBadgeLabel} · Z {fmtSigned(snb.z_4w, 2, "σ")}
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {isId
                    ? "Lonjakan 4-pekan ≥ +2.0σ menandai potensi intervensi penjualan CHF oleh SNB."
                    : "4-week jumps ≥ +2.0σ provide early detection of SNB CHF-selling FX intervention."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {isQuant && <AuditMathButton receipt={buildSnbSightDepositsReceipt(radar, asOf)} />}
              <button
                type="button"
                onClick={() => openGlossary("snb_sight_deposits")}
                className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary/40 text-[var(--ink-muted)] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] sm:min-h-7 sm:min-w-7"
                aria-label="Glossary SNB Sight Deposits"
              >
                <BookOpen size={13} />
              </button>
            </div>
          </div>

          <div className="font-mono-num grid grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              onClick={() => openSeriesProvenance("SNB:SIGHT_DEPOSITS_TOTAL")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary/35 p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[9px] text-[var(--ink-muted)] uppercase">Latest Total</div>
              <div className="font-semibold text-foreground">
                {isNum(snb.latest_chf_m) ? `CHF ${(snb.latest_chf_m / 1000).toFixed(1)}B` : "—"}
              </div>
            </button>
            <div className="rounded-[4px] border border-border bg-secondary/35 p-2">
              <div className="text-[9px] text-[var(--ink-muted)] uppercase">Δ 4-Week</div>
              <div className="font-semibold text-foreground">
                {isNum(snb.delta_4w_chf_m) ? `${fmtSigned(snb.delta_4w_chf_m / 1000, 2, "B")}` : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary/35 p-2">
              <div className="text-[9px] text-[var(--ink-muted)] uppercase">{isId ? "Per Tanggal" : "As Of"}</div>
              <div className="font-semibold text-foreground">{snb.as_of ?? "—"}</div>
            </div>
          </div>

          {snbChart.length >= 2 && (
            <div className="h-40 w-full rounded-[4px] border border-border bg-background/50 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={[...snbChart]} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                  <YAxis
                    domain={snbYDomain}
                    tickFormatter={(v: number) => `${v}B`}
                    tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                    width={52}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="SNB Sight (CHF B)"
                    stroke={palette.gold}
                    fill={palette.gold}
                    fillOpacity={0.18}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card className="space-y-2.5 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CurrencyFlagBadge currency="JPY" size="md" />
                <span className="font-mono-num font-semibold text-foreground uppercase">
                  {isId ? "Intervensi FX Resmi MoF Jepang" : "MoF Japan FX Intervention"}
                </span>
              </div>
              <Badge variant={mofActive ? "loss" : "secondary"}>
                {mofActive ? (isId ? "Aktif 14H" : "Active 14D") : isId ? "Tenang" : "Quiet"}
              </Badge>
            </div>
            <div className="font-mono-num flex items-center justify-between rounded-[4px] border border-border bg-secondary/35 px-3 py-2">
              <span className="text-[10px] text-[var(--ink-muted)]">
                {isId ? "Nominal Terbaru" : "Latest Non-Zero"}
              </span>
              <button
                type="button"
                onClick={() => openSeriesProvenance("MOF_BOJ:FX_INTERVENTION_JPY_100M")}
                className="cursor-pointer font-semibold text-foreground hover:text-[var(--accent-phi)]"
              >
                {formatMofYenBillions(mof.latest_amount_jpy_100m)}
              </button>
            </div>
            <div className="font-mono-num flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
              <span>{isId ? "Sumber: Japan MoF" : "Source: Japan MoF"}</span>
              <span>
                {isId ? "Per" : "As of"} {mof.as_of ? mof.as_of.slice(0, 10) : "—"}
              </span>
            </div>
          </Card>

          <Card
            className={cn(
              "space-y-2.5 p-4 text-xs",
              gate.status === "VETO_ACTIVE"
                ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/20"
                : gate.status === "PARTIAL"
                  ? "border-[var(--semantic-warn)]/45 bg-[var(--semantic-warn-soft)]/15"
                  : "border-border"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono-num font-semibold uppercase">
                {gate.status === "VETO_ACTIVE" ? (
                  <ShieldWarning size={15} className="text-[var(--semantic-loss)]" />
                ) : gate.status === "PARTIAL" ? (
                  <ShieldWarning size={15} className="text-[var(--semantic-warn)]" />
                ) : gate.status === "CLEAR" ? (
                  <ShieldCheck size={15} className="text-[var(--semantic-profit)]" />
                ) : (
                  <Info size={15} className="text-[var(--ink-muted)]" />
                )}
                <span>
                  {isId ? "Gerbang FX Carry-Crash " : "FX Carry-Crash Veto "}
                  (<GlossaryTerm termKey="fx_carry_crash_gate" label={isId ? "Gerbang Carry" : "Carry Gate"} />)
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant={gateBadgeVariant}>{gateBadgeLabel}</Badge>
                <button
                  type="button"
                  onClick={() => openGlossary("fx_carry_crash_gate")}
                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                  aria-label="Glossary Carry Crash Gate"
                >
                  <BookOpen size={12} />
                </button>
              </div>
            </div>
            <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
              {gate.status === "VETO_ACTIVE"
                ? isId
                  ? `Peringatan aktif (${gate.reasons.join(" · ")}): tunda posisi beli baru pasangan carry AUD/NZD/CAD vs JPY/CHF.`
                  : `Warning active (${gate.reasons.join(" · ")}): pause fresh longs on high-beta carry pairs (AUD/NZD/CAD vs JPY/CHF).`
                : gate.status === "DATA_PENDING"
                  ? isId
                    ? "Feed pengukur stres (OFR FSI, VIX, MOVE) belum tersedia. Status gerbang carry-crash tidak dapat dinyatakan aman hingga data masuk."
                    : "Stress gauge feeds (OFR FSI, VIX, MOVE) are unavailable. Carry-crash gate remains pending until live inputs arrive."
                  : gate.status === "PARTIAL"
                    ? isId
                      ? `Hanya ${gate.observedCount}/3 indikator stres teramati tanpa pelanggaran. Lengkapi OFR FSI, VIX, dan MOVE untuk verifikasi penuh.`
                      : `Only ${gate.observedCount}/3 stress gauges observed with no breach. Full verification requires live OFR FSI, VIX, and MOVE.`
                    : isId
                      ? "Stres volatilitas & pendanaan global di bawah ambang carry-crash (OFR FSI < 2.0, VIX < 28, MOVE < 120)."
                      : "Global vol & funding gauges remain below carry-crash thresholds (OFR FSI < 2.0, VIX < 28, MOVE < 120)."}
            </p>
            <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
              <span>
                FSI {isNum(fsiTotal) ? fmtSigned(fsiTotal, 2) : "—"} · VIX {isNum(vix) ? vix.toFixed(1) : "—"} · MOVE{" "}
                {isNum(move) ? move.toFixed(1) : "—"}
              </span>
              <span>
                {isId ? "Per" : "As of"} {asOf}
              </span>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {totCards.map((c) => (
          <Card key={c.ccy} className="space-y-2 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CurrencyFlagBadge currency={c.ccy} size="sm" />
                <span className="font-mono-num text-[11px] font-semibold text-foreground">
                  {c.title}
                </span>
              </div>
              <button
                type="button"
                disabled={!c.block?.series_id}
                onClick={() => {
                  if (c.block?.series_id) openSeriesProvenance(c.block.series_id)
                }}
                className="font-mono-num cursor-pointer text-[10px] text-[var(--accent-phi)] hover:underline disabled:cursor-default disabled:no-underline"
              >
                {isNum(c.block?.latest) ? c.block.latest.toFixed(1) : "—"}
              </button>
            </div>
            <div className="font-mono-num grid grid-cols-2 gap-2">
              <div className="rounded-[4px] border border-border bg-secondary/35 px-2 py-1.5">
                <div className="text-[9px] text-[var(--ink-muted)]">Δ 3M</div>
                <div
                  className="font-semibold"
                  style={{
                    color:
                      isNum(c.block?.chg_3m_pct) && c.block.chg_3m_pct !== 0
                        ? c.block.chg_3m_pct > 0
                          ? "var(--semantic-profit)"
                          : "var(--semantic-loss)"
                        : "var(--ink-secondary)"
                  }}
                >
                  {fmtSigned(c.block?.chg_3m_pct, 1, "%")}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary/35 px-2 py-1.5">
                <div className="text-[9px] text-[var(--ink-muted)]">Δ 12M</div>
                <div
                  className="font-semibold"
                  style={{
                    color:
                      isNum(c.block?.chg_12m_pct) && c.block.chg_12m_pct !== 0
                        ? c.block.chg_12m_pct > 0
                          ? "var(--semantic-profit)"
                          : "var(--semantic-loss)"
                        : "var(--ink-secondary)"
                  }}
                >
                  {fmtSigned(c.block?.chg_12m_pct, 1, "%")}
                </div>
              </div>
            </div>
            {c.subBlock && c.subLabel && (
              <div className="font-mono-num flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                <span>{c.subLabel}</span>
                <span>
                  {isNum(c.subBlock.latest) ? c.subBlock.latest.toFixed(1) : "—"} (3M{" "}
                  {fmtSigned(c.subBlock.chg_3m_pct, 1, "%")})
                </span>
              </div>
            )}
            <div className="font-mono-num flex items-center justify-between border-t border-border/50 pt-1.5 text-[9px] text-[var(--ink-muted)]">
              <span>{c.block?.series_id ?? "ToT"}</span>
              <span>
                {isId ? "Per" : "As of"} {c.block?.as_of ? c.block.as_of.slice(0, 10) : "—"}
              </span>
            </div>
          </Card>
        ))}
      </div>

      <Card className="space-y-3 border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/10 p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-semibold text-[var(--accent-phi)] uppercase">
            <Lightning size={13} weight="fill" />
            <span>
              {isId
                ? "Preset Alert Institusi FX G8 (1-Klik)"
                : "1-Click G8 FX Institutional Alert Presets"}
            </span>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => setAlertDrawerOpen(true)}
            className="min-h-[36px] gap-1 sm:min-h-7"
          >
            <Bell size={12} />
            <span>{isId ? "Pusat Alert" : "Alert Center"}</span>
          </Button>
        </div>

        {createMutation.isError && (
          <div className="rounded-[5px] border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/20 px-3 py-2 text-[11px] text-[var(--semantic-loss)]">
            {isId
              ? `Gagal mengaktifkan preset alert: ${createMutation.error instanceof Error ? createMutation.error.message : "Terjadi kesalahan"}`
              : `Failed to enable alert preset: ${createMutation.error instanceof Error ? createMutation.error.message : "Request failed"}`}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {FX_ALERT_PRESETS.map((pr) => {
            const exists = rules.some(
              (r) =>
                r.ruleType === "INSTITUTIONAL_TRIGGER" &&
                (r.symbol ?? "").toLowerCase() === pr.key
            )
            return (
              <button
                key={pr.key}
                type="button"
                disabled={exists || createMutation.isPending}
                onClick={() => createMutation.mutate(pr.payload)}
                className={cn(
                  "flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-[5px] border px-3 py-2 text-left transition-colors disabled:cursor-default",
                  exists
                    ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/20 text-[var(--semantic-profit)]"
                    : "border-border bg-card text-foreground hover:border-[var(--accent-phi)]"
                )}
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold">{isId ? pr.labelId : pr.labelEn}</div>
                  <div className="truncate text-[10px] text-[var(--ink-muted)]">
                    {isId ? pr.descId : pr.descEn}
                  </div>
                </div>
                <span className="font-mono-num inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase">
                  {exists ? (
                    <>
                      <Check size={11} />
                      <span>{isId ? "Aktif" : "Active"}</span>
                    </>
                  ) : (
                    <span className="text-[var(--accent-phi)]">+ {isId ? "Aktifkan" : "Enable"}</span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
