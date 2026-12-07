import { ArrowSquareOut, BookOpen, CurrencyDollar, Lightning, ShieldWarning } from "@phosphor-icons/react"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { buildDailyPulseReceipt } from "@/lib/auditReceipts"
import { formatSigned } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"

export interface DailyPolicyPulseData {
  readonly as_of?: string | null
  readonly fedwatch_pulse?: {
    readonly as_of?: string | null
    readonly meeting_date?: string | null
    readonly source?: string | null
    readonly implied_rate_pct?: number | null
    readonly prob_ease?: number | null
    readonly prob_hold?: number | null
    readonly prob_hike?: number | null
    readonly d1_bp?: number | null
    readonly d5_bp?: number | null
  } | null
  readonly pure_2y_expectations?: {
    readonly ts?: string | null
    readonly value_pct?: number | null
    readonly dgs2_pct?: number | null
    readonly acmtp02_pct?: number | null
    readonly d1_bp?: number | null
    readonly d5_bp?: number | null
  } | null
  readonly frontend_path?: {
    readonly ts?: string | null
    readonly spread_bp?: number | null
    readonly par_1y_pct?: number | null
    readonly par_3m_pct?: number | null
    readonly d1_bp?: number | null
    readonly d5_bp?: number | null
    readonly state?: string | null
  } | null
  readonly jk_shock?: {
    readonly regime?: string | null
    readonly window_days?: number | null
    readonly as_of?: string | null
    readonly z_dgs2_1d?: number | null
    readonly z_t10yie_1d?: number | null
    readonly z_dfii10_1d?: number | null
    readonly z_es1_1d?: number | null
    readonly dgs2_chg_1d_bp?: number | null
    readonly dgs2_chg_5d_bp?: number | null
    readonly es1_ret_1d_pct?: number | null
    readonly es1_ret_5d_pct?: number | null
  } | null
}

export interface DailyLiquidityPulseData {
  readonly as_of?: string | null
  readonly status?: "ABUNDANT" | "WATCH" | "TIGHTENING" | "ACUTE_SCARCITY" | string | null
  readonly stress_points?: number | null
  readonly thermometer?: {
    readonly sofr_iorb_bp?: number | null
    readonly sofr_iorb_d1_bp?: number | null
    readonly sofr_iorb_d5_bp?: number | null
    readonly sofr_p99_p1_bp?: number | null
    readonly tgcr_bgcr_bp?: number | null
    readonly srf_total_b?: number | null
    readonly ust_fails_b?: number | null
    readonly ust_fails_z?: number | null
    readonly move_level?: number | null
    readonly move_d5?: number | null
    readonly xccy_eurusd_bp?: number | null
    readonly ofr_dvp_rate_pct?: number | null
    readonly ofr_dvp_iorb_bp?: number | null
    readonly ofr_dvp_vol_b?: number | null
  } | null
  readonly cash_drain?: {
    readonly flag?: boolean
    readonly onrrp_low?: boolean
    readonly funding_tight?: boolean
    readonly tga_b?: number | null
    readonly tga_d5_b?: number | null
    readonly onrrp_b?: number | null
    readonly net_issuance_5d_b?: number | null
    readonly upcoming_5bd_total_b?: number | null
    readonly upcoming_settlements?: readonly {
      readonly issue_date?: string | null
      readonly security_term?: string | null
      readonly security_type?: string | null
      readonly amount_b?: number | null
    }[]
  } | null
}

function jkVariant(regime: string | null | undefined): "profit" | "loss" | "warn" | "secondary" | "phi" {
  if (regime === "DOVISH_EASING" || regime === "GROWTH_UP") return "profit"
  if (regime === "MONETARY_HAWKISH" || regime === "INFLATION_SUPPLY") return "loss"
  if (regime === "RISK_OFF_FLIGHT") return "warn"
  return "secondary"
}

function plumbingVariant(status: string | null | undefined): "profit" | "loss" | "warn" | "secondary" {
  const s = (status ?? "").trim().toUpperCase()
  if (s === "ACUTE_SCARCITY") return "loss"
  if (s === "TIGHTENING") return "warn"
  if (s === "ABUNDANT") return "profit"
  return "secondary"
}

export function MacroDailyPulsePanel({
  policy,
  liquidity,
  isId,
  openGlossary
}: {
  readonly policy: DailyPolicyPulseData | null
  readonly liquidity: DailyLiquidityPulseData | null
  readonly isId: boolean
  readonly openGlossary: (key: string) => void
}) {
  if (!policy && !liquidity) return null

  const fw = policy?.fedwatch_pulse
  const p2 = policy?.pure_2y_expectations
  const fe = policy?.frontend_path
  const jk = policy?.jk_shock
  const th = liquidity?.thermometer
  const cd = liquidity?.cash_drain
  const pulseReceipt = buildDailyPulseReceipt({
    asOf: policy?.as_of ?? liquidity?.as_of ?? "—",
    status: liquidity?.status ?? "—",
    jkRegime: jk?.regime ?? "—",
    dgs2Chg1dBp: jk?.dgs2_chg_1d_bp ?? null,
    dgs2Chg5dBp: jk?.dgs2_chg_5d_bp ?? null,
    dgs2Pct: p2?.dgs2_pct ?? null,
    acmtp02Pct: p2?.acmtp02_pct ?? null,
    pure2yPct: p2?.value_pct ?? null,
    par1yPct: fe?.par_1y_pct ?? null,
    par3mPct: fe?.par_3m_pct ?? null,
    frontEndSpreadBp: fe?.spread_bp ?? null,
    iorbPct:
      typeof th?.ofr_dvp_rate_pct === "number" && typeof th?.ofr_dvp_iorb_bp === "number"
        ? Number((th.ofr_dvp_rate_pct - th.ofr_dvp_iorb_bp / 100).toFixed(3))
        : null,
    dvpPct: th?.ofr_dvp_rate_pct ?? null,
    dvpIorbBp: th?.ofr_dvp_iorb_bp ?? null,
    sofrIorbBp: th?.sofr_iorb_bp ?? null,
    tgaDrainB: cd?.tga_d5_b ?? null,
    upcomingSettlementsCount: cd?.upcoming_settlements?.length ?? 0,
    upcomingSettlementsTotalB: cd?.upcoming_5bd_total_b ?? null
  })

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Lightning size={15} className="text-[var(--accent-phi)]" />
            <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
              {isId ? "Lapis 1B · Daily Monetary Policy Pulse" : "Layer 1B · Daily Monetary Policy Pulse"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {jk?.regime && <Badge variant={jkVariant(jk.regime)}>{jk.regime}</Badge>}
            <AuditMathButton receipt={pulseReceipt} />
            <a
              href={buildWikiUrl("/models/daily-pulse-shapley/", isId ? "id" : "en")}
              target="_blank"
              rel="noreferrer"
              className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
            >
              <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
              <ArrowSquareOut size={10} aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => openGlossary("daily_policy_pulse")}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
              aria-label="Glossary Daily Policy Pulse"
            >
              <BookOpen size={13} />
            </button>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">FedWatch Next</div>
            <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
              {typeof fw?.implied_rate_pct === "number" ? `${fw.implied_rate_pct.toFixed(2)}%` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              Δ1d {typeof fw?.d1_bp === "number" ? `${formatSigned(fw.d1_bp, 1)}bp` : "—"} · Δ5d{" "}
              {typeof fw?.d5_bp === "number" ? `${formatSigned(fw.d5_bp, 1)}bp` : "—"}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(fw?.as_of ?? policy?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">Pure 2Y (DGS2−ACM)</div>
            <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
              {typeof p2?.value_pct === "number" ? `${p2.value_pct.toFixed(2)}%` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              Δ1d {typeof p2?.d1_bp === "number" ? `${formatSigned(p2.d1_bp, 1)}bp` : "—"} · Δ5d{" "}
              {typeof p2?.d5_bp === "number" ? `${formatSigned(p2.d5_bp, 1)}bp` : "—"}
            </div>
            <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
              {(typeof p2?.dgs2_pct === "number" || typeof p2?.acmtp02_pct === "number")
                ? `DGS2 ${typeof p2?.dgs2_pct === "number" ? `${p2.dgs2_pct.toFixed(2)}%` : "—"} − ACM ${typeof p2?.acmtp02_pct === "number" ? `${p2.acmtp02_pct.toFixed(2)}%` : "—"} · `
                : ""}
              {(p2?.ts ?? policy?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">Front-End (1Y−3M)</div>
            <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
              {typeof fe?.spread_bp === "number" ? `${formatSigned(fe.spread_bp, 1)}bp` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              {fe?.state ?? "—"}
              {typeof fe?.par_1y_pct === "number" ? ` · 1Y ${fe.par_1y_pct.toFixed(2)}%` : ""}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(fe?.ts ?? policy?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">JK Shock (60D)</span>
              <button
                type="button"
                onClick={() => openGlossary("jk_daily_shock")}
                className="inline-flex size-5 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:text-[var(--accent-phi)]"
                aria-label="Glossary JK Shock"
              >
                <BookOpen size={11} />
              </button>
            </div>
            <div className="font-mono-num mt-0.5 text-xs font-semibold text-foreground">
              2Y {typeof jk?.z_dgs2_1d === "number" ? `${formatSigned(jk.z_dgs2_1d, 2)}σ` : "—"} · ES{" "}
              {typeof jk?.z_es1_1d === "number" ? `${formatSigned(jk.z_es1_1d, 2)}σ` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              BE {typeof jk?.z_t10yie_1d === "number" ? `${formatSigned(jk.z_t10yie_1d, 2)}σ` : "—"} · RY{" "}
              {typeof jk?.z_dfii10_1d === "number" ? `${formatSigned(jk.z_dfii10_1d, 2)}σ` : "—"}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(jk?.as_of ?? policy?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CurrencyDollar size={15} className="text-[var(--accent-phi)]" />
            <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
              {isId
                ? "Lapis 1B · Daily Liquidity Plumbing & Cash-Drain"
                : "Layer 1B · Daily Liquidity Plumbing & Cash-Drain"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {liquidity?.status && (
              <Badge variant={plumbingVariant(liquidity.status)}>{liquidity.status}</Badge>
            )}
            {cd?.flag && (
              <Badge variant="loss" className="gap-1">
                <ShieldWarning size={11} />
                CASH-DRAIN
              </Badge>
            )}
            <button
              type="button"
              onClick={() => openGlossary("daily_liquidity_pulse")}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-muted/60 hover:text-[var(--accent-phi)]"
              aria-label="Glossary Daily Liquidity Pulse"
            >
              <BookOpen size={13} />
            </button>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">SOFR − IORB</div>
            <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
              {typeof th?.sofr_iorb_bp === "number" ? `${formatSigned(th.sofr_iorb_bp, 1)}bp` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              Δ1d {typeof th?.sofr_iorb_d1_bp === "number" ? `${formatSigned(th.sofr_iorb_d1_bp, 1)}` : "—"} · Δ5d{" "}
              {typeof th?.sofr_iorb_d5_bp === "number" ? `${formatSigned(th.sofr_iorb_d5_bp, 1)}` : "—"} · P99−P1{" "}
              {typeof th?.sofr_p99_p1_bp === "number" ? `${th.sofr_p99_p1_bp.toFixed(1)}bp` : "—"}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(liquidity?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">OFR DVP Repo</span>
              <button
                type="button"
                onClick={() => openGlossary("ofr_dvp_repo")}
                className="inline-flex size-5 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:text-[var(--accent-phi)]"
                aria-label="Glossary OFR DVP Repo"
              >
                <BookOpen size={11} />
              </button>
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
              {typeof th?.ofr_dvp_rate_pct === "number" ? `${th.ofr_dvp_rate_pct.toFixed(2)}%` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              {typeof th?.ofr_dvp_iorb_bp === "number" ? `vs IORB ${formatSigned(th.ofr_dvp_iorb_bp, 1)}bp` : "—"}{" "}
              {typeof th?.ofr_dvp_vol_b === "number" ? `· $${(th.ofr_dvp_vol_b / 1000).toFixed(2)}T` : ""}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(liquidity?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>

          <div className="rounded-[4px] border border-border bg-secondary/50 p-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">SRF · Fails · MOVE</div>
            <div className="font-mono-num mt-0.5 text-xs font-semibold text-foreground">
              SRF {typeof th?.srf_total_b === "number" ? `$${th.srf_total_b.toFixed(1)}B` : "—"} · MOVE{" "}
              {typeof th?.move_level === "number" ? th.move_level.toFixed(0) : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              Fails {typeof th?.ust_fails_b === "number" ? `$${th.ust_fails_b.toFixed(1)}B` : "—"} · xccy{" "}
              {typeof th?.xccy_eurusd_bp === "number" ? `${formatSigned(th.xccy_eurusd_bp, 1)}bp` : "—"}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(liquidity?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>

          <div
            className={cn(
              "rounded-[4px] border p-2",
              cd?.flag
                ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/35"
                : "border-border bg-secondary/50"
            )}
          >
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Settlement 5HK / RRP" : "5BD Settle / ON RRP"}
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
              {typeof cd?.upcoming_5bd_total_b === "number" ? `$${cd.upcoming_5bd_total_b.toFixed(0)}B` : "—"}
            </div>
            <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
              RRP {typeof cd?.onrrp_b === "number" ? `$${cd.onrrp_b.toFixed(0)}B` : "—"} · TGA{" "}
              {typeof cd?.tga_b === "number" ? `$${cd.tga_b.toFixed(0)}B` : "—"}
              {cd?.upcoming_settlements && cd.upcoming_settlements.length > 0
                ? ` · ${cd.upcoming_settlements.length} settles`
                : ""}
            </div>
            <div className="font-mono-num mt-0.5 text-[9px] text-[var(--ink-muted)]">
              {(liquidity?.as_of ?? "—").slice(0, 10)}
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
