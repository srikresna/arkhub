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
import { Bell, BookOpen, Check, Lightning, ShieldCheck, ShieldWarning } from "@phosphor-icons/react"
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
    labelId: "Gerbang FX Carry-Crash (RQ-09b)",
    labelEn: "FX Carry-Crash Stress Gate (RQ-09b)",
    descId: "OFR FSI ≥ 2.0, VIX ≥ 28, MOVE ≥ 120, atau XCCY Shortage",
    descEn: "OFR FSI ≥ 2.0, VIX ≥ 28, MOVE ≥ 120, or XCCY Shortage",
    payload: {
      name: "FX Carry-Crash Stress Gate (RQ-09b)",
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

  const stressReasons = useMemo(() => {
    const out: string[] = []
    if (isNum(fsiTotal) && fsiTotal >= 2.0) out.push(`OFR FSI ${fmtSigned(fsiTotal, 2)}`)
    if (isNum(vix) && vix >= 28) out.push(`VIX ${vix.toFixed(1)}`)
    if (isNum(move) && move >= 120) out.push(`MOVE ${move.toFixed(1)}`)
    if (xccyShortageActive) out.push("XCCY USD Shortage")
    return out
  }, [fsiTotal, move, vix, xccyShortageActive])

  if (!radar) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu data Radar Intervensi SNB/MoF & Terms of Trade Komoditas."
          : "Awaiting SNB/MoF Intervention & Commodity Terms-of-Trade radar."}
      </Card>
    )
  }

  const snb = radar.snb_sight_deposits
  const mof = radar.mof_intervention
  if (!snb || !mof) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu data Radar Intervensi SNB/MoF & Terms of Trade Komoditas."
          : "Awaiting SNB/MoF Intervention & Commodity Terms-of-Trade radar."}
      </Card>
    )
  }
  const mofActive = Boolean(mof.active ?? mof.recent_active)
  const snbChart = (snb.history ?? []).map((pt) => ({
    ts: String(pt.ts ?? "").slice(5, 10),
    value: pt.value
  }))
  const rules = rulesQuery.data?.rules ?? []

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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="space-y-3 p-4 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CurrencyFlagBadge currency="CHF" size="md" />
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="font-mono-num text-xs font-semibold text-foreground uppercase">
                    {isId ? "SNB Weekly Sight Deposits" : "SNB Weekly Sight Deposits"}
                  </h3>
                  <Badge variant={snb.surge_active ? "loss" : "profit"}>
                    {snb.surge_active ? (isId ? "LONJAKAN AKTIF" : "SURGE ACTIVE") : "NORMAL"} · Z{" "}
                    {fmtSigned(snb.z_4w, 2, "σ")}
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
              <div className="text-[9px] text-[var(--ink-muted)] uppercase">As Of</div>
              <div className="font-semibold text-foreground">{snb.as_of ?? "—"}</div>
            </div>
          </div>

          {snbChart.length >= 2 && (
            <div className="h-40 w-full rounded-[4px] border border-border bg-background/50 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={snbChart} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                  <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="SNB Sight (CHF M)"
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
                {mofActive ? (isId ? "AKTIF 14H" : "ACTIVE 14D") : isId ? "TENANG" : "QUIET"}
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
                {mof.as_of ? ` (${mof.as_of.slice(0, 10)})` : ""}
              </button>
            </div>
          </Card>

          <Card
            className={cn(
              "space-y-2.5 p-4 text-xs",
              stressReasons.length > 0
                ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/20"
                : "border-border"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono-num font-semibold uppercase">
                {stressReasons.length > 0 ? (
                  <ShieldWarning size={15} className="text-[var(--semantic-loss)]" />
                ) : (
                  <ShieldCheck size={15} className="text-[var(--semantic-profit)]" />
                )}
                <span>{isId ? "Gerbang FX Carry-Crash (RQ-09b)" : "FX Carry-Crash Veto (RQ-09b)"}</span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant={stressReasons.length > 0 ? "loss" : "profit"}>
                  {stressReasons.length > 0
                    ? isId
                      ? "VETO AKTIF"
                      : "VETO ACTIVE"
                    : isId
                      ? "AMAN"
                      : "CLEAR"}
                </Badge>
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
              {stressReasons.length > 0
                ? isId
                  ? `Peringatan aktif (${stressReasons.join(" · ")}): tunda posisi beli baru pasangan carry AUD/NZD/CAD vs JPY/CHF.`
                  : `Warning active (${stressReasons.join(" · ")}): pause fresh longs on high-beta carry pairs (AUD/NZD/CAD vs JPY/CHF).`
                : isId
                  ? "Stres volatilitas & pendanaan global di bawah ambang carry-crash (OFR FSI < 2.0, VIX < 28, MOVE < 120)."
                  : "Global vol & funding gauges remain below carry-crash thresholds (OFR FSI < 2.0, VIX < 28, MOVE < 120)."}
            </p>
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
                    color: isNum(c.block?.chg_3m_pct)
                      ? c.block.chg_3m_pct >= 0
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
                    color: isNum(c.block?.chg_12m_pct)
                      ? c.block.chg_12m_pct >= 0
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
