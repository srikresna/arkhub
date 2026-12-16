import { useQuery } from "@tanstack/react-query"
import { Bank, Drop, WarningCircle } from "@phosphor-icons/react"
import type { WaveCIntelBundle } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

export interface DeskWaveCPanelProps {
  readonly isId?: boolean
  readonly dataOverride?: WaveCIntelBundle | null
  readonly isLoadingOverride?: boolean
}

function isFin(val: number | null | undefined): val is number {
  return typeof val === "number" && Number.isFinite(val)
}

function fmtSigned(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isFin(val)) return "—"
  return `${val > 0 ? "+" : ""}${val.toFixed(digits)}${suffix}`
}

function fmtPlain(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isFin(val)) return "—"
  return `${val.toFixed(digits)}${suffix}`
}

function fmtMofYen(val100m: number | null | undefined): string {
  if (!isFin(val100m)) return "—"
  const trillion = val100m / 10_000
  if (Math.abs(trillion) >= 1) {
    return `${trillion > 0 ? "+" : ""}¥${trillion.toFixed(2)}T`
  }
  const billion = val100m / 10
  return `${billion > 0 ? "+" : ""}¥${billion.toFixed(0)}B`
}

function oilRegimeVariant(regime: string): "warn" | "profit" | "secondary" {
  const up = regime.toUpperCase()
  if (up === "TIGHT_PHYSICAL") return "warn"
  if (up === "LOOSE_OVERSUPPLY") return "profit"
  return "secondary"
}

function bojRiskVariant(risk: string): "loss" | "warn" | "profit" | "secondary" {
  const up = risk.toUpperCase()
  if (up === "HIGH_ALERT") return "loss"
  if (up === "ELEVATED") return "warn"
  if (up === "LOW") return "profit"
  return "secondary"
}

function boeStanceVariant(stance: string): "warn" | "phi" | "profit" | "secondary" {
  const up = stance.toUpperCase()
  if (up === "HAWKISH_HOLD") return "warn"
  if (up === "SPLIT_EASING") return "phi"
  if (up === "DOVISH_CUT") return "profit"
  return "secondary"
}

export function OilPhysicalBalanceCard({
  isId: isIdProp,
  dataOverride,
  isLoadingOverride
}: DeskWaveCPanelProps) {
  const { locale } = useTerminal()
  const isId = isIdProp ?? locale === "id"

  const query = useQuery({
    queryKey: ["watch", "quant", "wave-c"],
    queryFn: ({ signal }) => watchApi.quantWaveC(signal),
    staleTime: 120_000,
    retry: false,
    enabled: dataOverride === undefined && !isLoadingOverride
  })

  const bundle = dataOverride !== undefined ? dataOverride : query.data ?? null
  const loading = isLoadingOverride ?? (dataOverride === undefined && query.isLoading)
  const oil = bundle?.oil_physical_balance ?? null

  const composite = isFin(oil?.composite_score) ? oil.composite_score : null
  const gaugePct = composite !== null ? Math.max(0, Math.min(100, ((composite + 2) / 4) * 100)) : 50
  const regime = oil?.regime || "BALANCED"

  return (
    <FunnelPanel
      className="min-w-0 max-w-full overflow-x-clip"
      title={
        isId
          ? "Keseimbangan Fisik Minyak Mentah · Cushing, Crack 3-2-1, OPEC & Shadow Fleet"
          : "Physical Oil Tightness Composite · Cushing, 3-2-1 Crack, OPEC & Shadow Fleet"
      }
      stage="LOCAL"
      asOfUtc={oil?.as_of ?? bundle?.as_of_utc ?? null}
      beginnerSummary={
        isId
          ? "Menggabungkan stok Cushing musiman, spread WTI–Brent, backwardation kontrak depan, margin kilang 3-2-1, kapasitas cadangan OPEC, dan armada bayangan OFAC ke skor komposit (-2 longgar hingga +2 ketat)."
          : "Synthesizes seasonal Cushing inventory z-score, WTI–Brent spread, prompt backwardation, 3-2-1 crack margin, refinery utilization, OPEC spare capacity, and OFAC shadow fleet into a [-2 loose, +2 tight] physical balance score."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {oil && <Badge variant={oilRegimeVariant(regime)}>{regime}</Badge>}
          <Badge variant="outline">DISPLAY_ONLY</Badge>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-[5px]" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Skeleton className="h-16 w-full rounded-[5px]" />
            <Skeleton className="h-16 w-full rounded-[5px]" />
            <Skeleton className="h-16 w-full rounded-[5px]" />
            <Skeleton className="h-16 w-full rounded-[5px]" />
          </div>
        </div>
      ) : !oil ? (
        <div className="hairline-subtle flex h-28 items-center justify-center rounded-[5px] px-4 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot komposit keseimbangan fisik minyak (quant:wave_c_intel)."
            : "Awaiting Physical Oil Tightness Composite snapshot (quant:wave_c_intel)."}
        </div>
      ) : (
        <div className="min-w-0 space-y-3.5">
          <div className="rounded-[5px] border border-border bg-secondary/35 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Drop size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Skor Ketatnya Pasokan Fisik" : "Physical Tightness Composite"}
                </span>
              </div>
              <div className="font-mono-num flex items-baseline gap-2">
                <span
                  className="text-lg font-semibold"
                  style={{
                    color:
                      composite === null
                        ? "var(--ink-muted)"
                        : composite >= 0.5
                          ? "var(--semantic-warn)"
                          : composite <= -0.5
                            ? "var(--semantic-profit)"
                            : "var(--ink-primary)"
                  }}
                >
                  {fmtSigned(composite, 2)}
                </span>
                <span className="text-[10px] text-[var(--ink-muted)]">[-2.0 / +2.0]</span>
              </div>
            </div>

            <div className="mt-2 space-y-1">
              <div className="relative h-2.5 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                <div
                  className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-[var(--border-strong)]"
                  aria-hidden="true"
                />
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${gaugePct}%`,
                    backgroundColor:
                      composite !== null && composite >= 0.5
                        ? "var(--semantic-warn)"
                        : composite !== null && composite <= -0.5
                          ? "var(--semantic-profit)"
                          : "var(--accent-phi)"
                  }}
                />
              </div>
              <div className="font-mono-num flex justify-between text-[9px] text-[var(--ink-muted)] uppercase">
                <span>LOOSE_OVERSUPPLY</span>
                <span>BALANCED</span>
                <span>TIGHT_PHYSICAL</span>
              </div>
            </div>

            {(isId ? oil.summary_id : oil.summary_en) && (
              <p className="mt-2 text-xs leading-snug text-[var(--ink-secondary)]">
                {isId ? oil.summary_id : oil.summary_en}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                Cushing Seasonal Z
              </div>
              <div
                className="font-mono-num mt-1 text-sm font-semibold"
                style={{
                  color:
                    isFin(oil.cushing_seasonal_z) && oil.cushing_seasonal_z <= -1
                      ? "var(--semantic-warn)"
                      : "var(--ink-primary)"
                }}
              >
                {fmtSigned(oil.cushing_seasonal_z, 2, "σ")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">
                {isId ? "Negatif = stok rendah" : "Negative = tight draw"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                WTI–Brent
              </div>
              <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                {isFin(oil.wti_brent_spread) ? `$${fmtSigned(oil.wti_brent_spread, 2)}` : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">$/bbl</div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Backwardation Depan" : "Prompt Backw."}
              </div>
              <div
                className="font-mono-num mt-1 text-sm font-semibold"
                style={{
                  color:
                    isFin(oil.prompt_backwardation) && oil.prompt_backwardation > 0
                      ? "var(--semantic-warn)"
                      : "var(--ink-primary)"
                }}
              >
                {isFin(oil.prompt_backwardation) ? `$${fmtSigned(oil.prompt_backwardation, 2)}` : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">CL1−CL2</div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                3-2-1 Crack
              </div>
              <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                {isFin(oil.crack_321_usd) ? `$${fmtPlain(oil.crack_321_usd, 2)}` : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">
                {isId ? "Margin kilang $/bbl" : "Refining margin $/bbl"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Utilisasi Kilang" : "Refinery Util %"}
              </div>
              <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                {fmtPlain(oil.refinery_util_pct, 1, "%")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">EIA Weekly</div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                OPEC Spare
              </div>
              <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                {fmtPlain(oil.opec_spare_mbd, 2, " mb/d")}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">STEO Buffer</div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                OFAC Shadow Fleet
              </div>
              <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                {isFin(oil.shadow_fleet_count) ? Math.round(oil.shadow_fleet_count).toLocaleString("en-US") : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">
                {isId ? "Kapal tersanksi" : "Sanctioned vessels"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                Shadow Fleet 4W Δ
              </div>
              <div
                className="font-mono-num mt-1 text-sm font-semibold"
                style={{
                  color:
                    isFin(oil.shadow_fleet_delta_4w) && oil.shadow_fleet_delta_4w > 0
                      ? "var(--semantic-warn)"
                      : "var(--ink-primary)"
                }}
              >
                {isFin(oil.shadow_fleet_delta_4w)
                  ? `${oil.shadow_fleet_delta_4w > 0 ? "+" : ""}${Math.round(oil.shadow_fleet_delta_4w)}`
                  : "—"}
              </div>
              <div className="font-mono-num mt-0.5 text-[9.5px] text-[var(--ink-muted)]">
                {isId ? "Perubahan 4 minggu" : "4-week net delta"}
              </div>
            </div>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}

export function BojBoeDeepWatchCard({
  isId: isIdProp,
  dataOverride,
  isLoadingOverride
}: DeskWaveCPanelProps) {
  const { locale } = useTerminal()
  const isId = isIdProp ?? locale === "id"

  const query = useQuery({
    queryKey: ["watch", "quant", "wave-c"],
    queryFn: ({ signal }) => watchApi.quantWaveC(signal),
    staleTime: 120_000,
    retry: false,
    enabled: dataOverride === undefined && !isLoadingOverride
  })

  const bundle = dataOverride !== undefined ? dataOverride : query.data ?? null
  const loading = isLoadingOverride ?? (dataOverride === undefined && query.isLoading)
  const watch = bundle?.boj_boe_watch ?? null
  const boj = watch?.boj ?? null
  const boe = watch?.boe ?? null

  const mofScore = isFin(boj?.intervention_score)
    ? Math.max(0, Math.min(100, Math.round(boj.intervention_score)))
    : null

  return (
    <FunnelPanel
      className="min-w-0 max-w-full overflow-x-clip"
      title={
        isId
          ? "Pemantauan Mendalam BoJ & BoE · Risiko Intervensi MoF & Inflasi Jasa UK"
          : "BoJ & BoE Deep Policy Watch · MoF Intervention Pressure & UK Services CPI"
      }
      stage="LOCAL"
      asOfUtc={watch?.as_of ?? bundle?.as_of_utc ?? null}
      beginnerSummary={
        isId
          ? "Memantau risiko intervensi FX Kementerian Keuangan Jepang (MoF) pada USDJPY berdampingan dengan tekanan inflasi jasa/upah Inggris dan sikap MPC Bank of England."
          : "Tracks Japan MoF USDJPY intervention pressure alongside Bank of Japan OIS pricing, paired with Bank of England MPC stance, UK Services CPI, wages, and SONIA 12m pricing."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="phi">BoJ · BoE</Badge>
          <Badge variant="outline">DISPLAY_ONLY</Badge>
        </div>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <Skeleton className="h-44 w-full rounded-[5px]" />
          <Skeleton className="h-44 w-full rounded-[5px]" />
        </div>
      ) : !boj && !boe ? (
        <div className="hairline-subtle flex h-28 items-center justify-center rounded-[5px] px-4 text-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot pemantauan mendalam BoJ & BoE (quant:wave_c_intel)."
            : "Awaiting BoJ & BoE Deep Watch snapshot (quant:wave_c_intel)."}
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 lg:grid-cols-2">
          <div className="min-w-0 space-y-3 rounded-[5px] border border-border bg-secondary/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <CurrencyFlagBadge currency="JPY" size="xs" />
                <span className="font-mono-num text-xs font-semibold text-foreground">
                  {isId ? "BoJ & Intervensi MoF" : "BoJ Watch & MoF Risk"}
                </span>
              </div>
              {boj ? (
                <Badge variant={bojRiskVariant(boj.intervention_risk)}>
                  <WarningCircle size={11} aria-hidden="true" />
                  <span>{boj.intervention_risk || "LOW"}</span>
                </Badge>
              ) : (
                <Badge variant="secondary">—</Badge>
              )}
            </div>

            {!boj ? (
              <div className="py-6 text-center text-xs text-[var(--ink-muted)]">
                {isId ? "Data BoJ belum tersedia." : "BoJ telemetry unavailable."}
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <div className="font-mono-num flex items-center justify-between text-[10px]">
                    <span className="text-[var(--ink-muted)] uppercase">
                      {isId ? "Skor Risiko Intervensi MoF" : "MoF Intervention Score"}
                    </span>
                    <span className="font-semibold text-foreground">
                      {mofScore !== null ? `${mofScore} / 100` : "—"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                    <div
                      className="h-full"
                      style={{
                        width: `${mofScore ?? 0}%`,
                        backgroundColor:
                          mofScore !== null && mofScore >= 70
                            ? "var(--semantic-loss)"
                            : mofScore !== null && mofScore >= 40
                              ? "var(--semantic-warn)"
                              : "var(--semantic-profit)"
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[4px] border border-border/80 bg-card/60 p-2">
                    <div className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                      USDJPY Spot / 20D
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                      {fmtPlain(boj.usdjpy_spot, 2)}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      20D {fmtSigned(boj.usdjpy_20d_chg_pct, 2, "%")}
                    </div>
                  </div>

                  <div className="rounded-[4px] border border-border/80 bg-card/60 p-2">
                    <div className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                      OIS 12m Priced
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
                      {fmtSigned(boj.ois_priced_12m_bp, 1, " bp")}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      MoF {fmtMofYen(boj.last_mof_intervention_100m_jpy)}
                    </div>
                  </div>

                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border/80 bg-card/60 px-2.5 py-1.5">
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Nada Komunikasi BoJ" : "BoJ CB Tone Score"}
                    </span>
                    <span
                      className="font-mono-num text-xs font-semibold"
                      style={{
                        color:
                          !isFin(boj.cb_tone_score)
                            ? "var(--ink-muted)"
                            : boj.cb_tone_score > 0.15
                              ? "var(--semantic-warn)"
                              : boj.cb_tone_score < -0.15
                                ? "var(--semantic-profit)"
                                : "var(--ink-primary)"
                      }}
                    >
                      {fmtSigned(boj.cb_tone_score, 2)}
                    </span>
                  </div>
                </div>

                {(isId ? boj.summary_id : boj.summary_en) && (
                  <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                    {isId ? boj.summary_id : boj.summary_en}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="min-w-0 space-y-3 rounded-[5px] border border-border bg-secondary/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <CurrencyFlagBadge currency="GBP" size="xs" />
                <span className="font-mono-num text-xs font-semibold text-foreground">
                  {isId ? "BoE & Inflasi Jasa UK" : "BoE Watch & MPC Stance"}
                </span>
              </div>
              {boe ? (
                <Badge variant={boeStanceVariant(boe.mpc_stance)}>
                  <Bank size={11} aria-hidden="true" />
                  <span>{boe.mpc_stance || "SPLIT_EASING"}</span>
                </Badge>
              ) : (
                <Badge variant="secondary">—</Badge>
              )}
            </div>

            {!boe ? (
              <div className="py-6 text-center text-xs text-[var(--ink-muted)]">
                {isId ? "Data BoE belum tersedia." : "BoE telemetry unavailable."}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[4px] border border-border/80 bg-card/60 p-2">
                    <div className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                      UK Services CPI YoY
                    </div>
                    <div
                      className="font-mono-num mt-0.5 text-sm font-semibold"
                      style={{
                        color:
                          isFin(boe.uk_services_cpi_yoy) && boe.uk_services_cpi_yoy >= 4.0
                            ? "var(--semantic-warn)"
                            : "var(--ink-primary)"
                      }}
                    >
                      {fmtPlain(boe.uk_services_cpi_yoy, 1, "%")}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">ONS Core Stickiness</div>
                  </div>

                  <div className="rounded-[4px] border border-border/80 bg-card/60 p-2">
                    <div className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                      UK Wages YoY
                    </div>
                    <div
                      className="font-mono-num mt-0.5 text-sm font-semibold"
                      style={{
                        color:
                          isFin(boe.uk_wage_yoy) && boe.uk_wage_yoy >= 4.5
                            ? "var(--semantic-warn)"
                            : "var(--ink-primary)"
                      }}
                    >
                      {fmtPlain(boe.uk_wage_yoy, 1, "%")}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">ONS Regular Pay</div>
                  </div>

                  <div className="rounded-[4px] border border-border/80 bg-card/60 p-2">
                    <div className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                      SONIA OIS 12m
                    </div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
                      {fmtSigned(boe.sonia_priced_12m_bp, 1, " bp")}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Ekspektasi jalur BoE" : "Implied 12m path"}
                    </div>
                  </div>

                  <div className="rounded-[4px] border border-border/80 bg-card/60 p-2">
                    <div className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                      {isId ? "Nada Komunikasi BoE" : "BoE CB Tone"}
                    </div>
                    <div
                      className="font-mono-num mt-0.5 text-sm font-semibold"
                      style={{
                        color:
                          !isFin(boe.cb_tone_score)
                            ? "var(--ink-muted)"
                            : boe.cb_tone_score > 0.15
                              ? "var(--semantic-warn)"
                              : boe.cb_tone_score < -0.15
                                ? "var(--semantic-profit)"
                                : "var(--ink-primary)"
                      }}
                    >
                      {fmtSigned(boe.cb_tone_score, 2)}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {boe.mpc_stance || "—"}
                    </div>
                  </div>
                </div>

                {(isId ? boe.summary_id : boe.summary_en) && (
                  <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                    {isId ? boe.summary_id : boe.summary_en}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
