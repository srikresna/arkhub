import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, CheckCircle, Pulse, WarningCircle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatAgeShort, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

function formatHeartbeatAge(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "—"
  if (seconds < 60) return `${Math.round(seconds)}s`
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)}h`
  return `${(seconds / 86400).toFixed(1)}d`
}

function localizeHealthDetail(detail: string | null | undefined, isId: boolean): string {
  if (!detail) return ""
  if (isId) return detail
  return detail
    .replace(/\bkontrak aktif\b/gi, "active contracts")
    .replace(/\bseri aktif\b/gi, "active series")
    .replace(/\baset aktif\b/gi, "active assets")
    .replace(/\bbaris aktif\b/gi, "active rows")
    .replace(/\bbaris\b/gi, "rows")
    .replace(/\bcatatan\b/gi, "records")
    .replace(/\bhari\b/gi, "days")
    .replace(/\bpekan\b/gi, "weeks")
    .replace(/\bterbaru\b/gi, "latest")
}

interface DataHealthDrawerProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
}

interface FetchHealthEntry {
  readonly runs?: number | null; readonly ok?: number | null; readonly degraded?: number | null
  readonly error?: number | null; readonly empty?: number | null; readonly delayed?: number | null
  readonly p50_ms?: number | null; readonly p95_ms?: number | null; readonly success_rate?: number | null
}

interface SystemStatusPayload {
  readonly built_at_utc?: string | null; readonly heartbeat_age_s?: number | null
  readonly heartbeat_verdict?: string | null; readonly jobs_succeeded_today?: number | null
  readonly db_size_mb?: number | null; readonly wal_mb?: number | null
  readonly fetch_health?: {
    readonly cutoff?: string | null; readonly runs_total?: number | null
    readonly error_total?: number | null; readonly ok_rate?: number | null
    readonly delayed_total?: number | null
    readonly fetchers?: Readonly<Record<string, FetchHealthEntry>> | null
  } | null
  readonly data_freshness?: {
    readonly reference_date?: string
    readonly summary?: {
      readonly total_domains?: number; readonly fresh_domains?: number; readonly stale_domains?: number
      readonly empty_domains?: number; readonly core_macro_latest_ts?: string | null; readonly core_macro_age_days?: number | null
    }
    readonly domains?: readonly {
      readonly domain: string; readonly label_id: string; readonly label_en: string
      readonly latest_ts: string | null; readonly age_days: number | null; readonly expected_max_age_days: number
      readonly row_count: number; readonly entity_count: number; readonly status: "FRESH" | "STALE" | "EMPTY"; readonly detail: string
    }[]
  }
  readonly provider_quotas?: {
    readonly as_of?: string | null
    readonly eodhd?: {
      readonly requests_used?: number | null; readonly daily_limit?: number | null; readonly pct_used?: number | null
      readonly remaining?: number | null; readonly tier?: string | null; readonly ts_utc?: string | null; readonly state?: string | null
    } | null
    readonly exchange_hours?: readonly {
      readonly exchange: string; readonly is_open?: boolean | null; readonly next_open_utc?: string | null
      readonly next_close_utc?: string | null; readonly holiday_name?: string | null; readonly as_of?: string | null
    }[]
    readonly slv_shadow_calibration?: {
      readonly days_collected?: number | null; readonly target_days?: number | null; readonly target_date?: string | null
      readonly ready?: boolean | null; readonly status?: string | null; readonly slv_divergence_pct?: number | null
    } | null
  } | null
}

export function DataHealthDrawer({
  open,
  onOpenChange,
  sseConnected,
  lastSyncUtc
}: DataHealthDrawerProps) {
  const { locale, timezone } = useTerminal()
  const isId = locale === "id"

  const auditQuery = useQuery({
    queryKey: ["watch", "audit"],
    queryFn: watchApi.audit,
    enabled: open
  })

  const syncStates = auditQuery.data?.syncStates ?? []
  const okStreams = syncStates.filter((s) => s.status === "ok").length
  const systemStatus = (auditQuery.data?.systemStatus ?? null) as SystemStatusPayload | null

  const alertsPayload = (auditQuery.data?.alerts ?? null) as {
    readonly alerts?: readonly {
      readonly id?: number
      readonly ts_utc?: string
      readonly triggered_at?: string
      readonly kind?: string
      readonly alert_type?: string
      readonly message?: string
      readonly severity?: string
    }[]
  } | null

  const freshnessDomains = systemStatus?.data_freshness?.domains ?? []
  const freshnessSummary = systemStatus?.data_freshness?.summary
  const providerQuotas = systemStatus?.provider_quotas ?? null
  const eodhdQuota = providerQuotas?.eodhd ?? null
  const exchangeHours = providerQuotas?.exchange_hours ?? []
  const slvShadow = providerQuotas?.slv_shadow_calibration ?? null
  const eodhdPct =
    typeof eodhdQuota?.pct_used === "number" && Number.isFinite(eodhdQuota.pct_used)
      ? Math.min(100, Math.max(0, eodhdQuota.pct_used))
      : typeof eodhdQuota?.requests_used === "number" &&
          typeof eodhdQuota?.daily_limit === "number" &&
          eodhdQuota.daily_limit > 0
        ? Math.min(100, Math.max(0, (eodhdQuota.requests_used / eodhdQuota.daily_limit) * 100))
        : null
  const slvDays = typeof slvShadow?.days_collected === "number" ? slvShadow.days_collected : 0
  const slvTargetDays = typeof slvShadow?.target_days === "number" && slvShadow.target_days > 0 ? slvShadow.target_days : 14
  const slvPct = Math.min(100, Math.round((slvDays / slvTargetDays) * 100))
  const slvTargetDate = slvShadow?.target_date ?? "2026-12-18"
  const slvDaysRemaining = Math.max(0, slvTargetDays - slvDays)
  const recentAlerts = alertsPayload?.alerts ?? []
  const hbVerdict = (systemStatus?.heartbeat_verdict ?? "").toLowerCase()
  const hbAge = formatHeartbeatAge(systemStatus?.heartbeat_age_s)
  const fetchHealth = systemStatus?.fetch_health ?? null
  const fetcherEntries = Object.entries(fetchHealth?.fetchers ?? {})
  const dbSizeMb = typeof systemStatus?.db_size_mb === "number" && Number.isFinite(systemStatus.db_size_mb) ? systemStatus.db_size_mb : null
  const walMb = typeof systemStatus?.wal_mb === "number" && Number.isFinite(systemStatus.wal_mb) ? systemStatus.wal_mb : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full max-w-2xl overflow-y-auto p-0">
        <SheetHeader className="border-b border-border px-5 py-4">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div>
              <div className="font-mono-num text-[10px] tracking-wider text-[var(--accent-phi)] uppercase">
                {isId ? "STATUS & KESEGARAN DATA" : "DATA STATUS & FRESHNESS"}
              </div>
              <SheetTitle className="mt-0.5 text-base font-semibold">
                {isId ? "Kesegaran & Ketersediaan Data Pasar" : "Market Data Freshness & Coverage"}
              </SheetTitle>
            </div>
            <Badge variant={sseConnected ? "profit" : "warn"}>
              {sseConnected
                ? `LIVE · ${formatAgeShort(lastSyncUtc)}`
                : isId
                  ? "BERKALA"
                  : "SCHEDULED"}
            </Badge>
          </div>
        </SheetHeader>

        <div className="space-y-4 p-5 text-xs">
          {auditQuery.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/50 p-4"
            >
              <div className="flex items-start gap-2.5">
                <WarningCircle size={16} className="mt-0.5 shrink-0 text-[var(--semantic-loss)]" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-foreground">
                    {isId ? "Gagal memuat status kesegaran data" : "Failed to load data freshness status"}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {isId
                      ? "Permintaan audit ke layanan data gagal. Coba muat ulang."
                      : "The audit request to the data service failed. Please retry."}
                  </div>
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => void auditQuery.refetch()}>
                {isId ? "Coba Lagi" : "Retry"}
              </Button>
            </div>
          ) : auditQuery.isLoading ? (
            <div className="space-y-4" aria-busy="true">
              <span className="sr-only">
                {isId ? "Memuat status kesegaran data..." : "Loading data health status..."}
              </span>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-[6px] border border-border bg-secondary/50 p-3"
                  >
                    <div className="h-3 w-20 animate-pulse rounded-[3px] bg-muted" />
                    <div className="h-6 w-16 animate-pulse rounded-[3px] bg-muted" />
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="h-3.5 w-40 animate-pulse rounded-[3px] bg-muted" />
                <div className="overflow-hidden rounded-[6px] border border-border">
                  <div className="grid grid-cols-2 gap-3 border-b border-border bg-secondary/60 px-3 py-2 sm:grid-cols-4">
                    <div className="h-3 w-16 animate-pulse rounded-[3px] bg-muted" />
                    <div className="h-3 w-16 animate-pulse rounded-[3px] bg-muted" />
                    <div className="hidden h-3 w-16 animate-pulse rounded-[3px] bg-muted sm:block" />
                    <div className="hidden h-3 w-12 animate-pulse rounded-[3px] bg-muted sm:block" />
                  </div>
                  <div className="divide-y divide-border/60">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div key={idx} className="grid grid-cols-2 items-center gap-3 px-3 py-2.5 sm:grid-cols-4">
                        <div className="space-y-1">
                          <div className="h-3.5 w-28 animate-pulse rounded-[3px] bg-muted" />
                          <div className="h-2.5 w-20 animate-pulse rounded-[3px] bg-muted/70" />
                        </div>
                        <div className="h-3.5 w-20 animate-pulse rounded-[3px] bg-muted" />
                        <div className="hidden h-3.5 w-16 animate-pulse rounded-[3px] bg-muted sm:block" />
                        <div className="hidden h-5 w-14 animate-pulse rounded-[4px] bg-muted sm:block" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-[6px] border border-border bg-secondary/50 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Sumber Aktif" : "Active Feeds"}
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color:
                      syncStates.length === 0
                        ? "var(--ink-muted)"
                        : okStreams === syncStates.length
                          ? "var(--semantic-profit)"
                          : okStreams > 0
                            ? "var(--semantic-warn)"
                            : "var(--semantic-loss)"
                  }}
                >
                  {okStreams}/{syncStates.length || "—"}
                </div>
              </div>
              <div className="rounded-[6px] border border-border bg-secondary/50 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Pembaruan Terakhir" : "Last Check"}
                </div>
                <div
                  className="font-mono-num mt-1 text-lg font-semibold"
                  style={{
                    color:
                      hbVerdict === "fresh"
                        ? "var(--semantic-profit)"
                        : hbVerdict === "stale"
                          ? "var(--semantic-loss)"
                          : "var(--semantic-warn)"
                  }}
                >
                  {hbVerdict ? `${hbVerdict.toUpperCase()} · ${hbAge}` : "—"}
                </div>
              </div>
              <div className="rounded-[6px] border border-border bg-secondary/50 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Fresh / Stale
                </div>
                <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">
                  <span className="text-[var(--semantic-profit)]">
                    {freshnessSummary?.fresh_domains ?? "—"}
                  </span>
                  <span className="mx-1 text-[var(--ink-muted)]">/</span>
                  <span className="text-[var(--semantic-warn)]">
                    {freshnessSummary?.stale_domains ?? "—"}
                  </span>
                </div>
              </div>
              <div className="rounded-[6px] border border-border bg-secondary/50 p-3">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Core Macro
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {freshnessSummary?.core_macro_latest_ts ?? "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {typeof freshnessSummary?.core_macro_age_days === "number"
                    ? `${freshnessSummary.core_macro_age_days}d`
                    : "—"}
                </div>
              </div>
            </div>
          )}

          {!auditQuery.isLoading && !auditQuery.isError && (dbSizeMb !== null || walMb !== null || fetchHealth) && (
            <div className="space-y-2 rounded-[6px] border border-border bg-secondary/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Kesehatan Fetcher & Penyimpanan DB" : "Fetcher Health & DB Storage"}
                </div>
                <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-secondary)]">
                  {dbSizeMb !== null && <span>DB {dbSizeMb.toFixed(1)} MB</span>}
                  {walMb !== null && <span>WAL {walMb.toFixed(1)} MB</span>}
                  {typeof fetchHealth?.ok_rate === "number" && (
                    <Badge variant={fetchHealth.ok_rate >= 95 ? "profit" : fetchHealth.ok_rate >= 80 ? "warn" : "loss"}>
                      OK {fetchHealth.ok_rate.toFixed(1)}%
                    </Badge>
                  )}
                </div>
              </div>
              {fetcherEntries.length > 0 && (
                <div className="overflow-x-auto rounded-[5px] border border-border bg-card/70">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-border bg-secondary/60 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-2.5 py-1.5">Fetcher</th>
                        <th className="px-2.5 py-1.5 text-right">OK%</th>
                        <th className="px-2.5 py-1.5 text-right">Runs</th>
                        <th className="px-2.5 py-1.5 text-right">Err / Deg</th>
                        <th className="px-2.5 py-1.5 text-right">P50 / P95 ms</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fetcherEntries.slice(0, 14).map(([name, st]) => {
                        const rate = typeof st.success_rate === "number" ? st.success_rate : null
                        const errs = st.error ?? 0
                        const degs = st.degraded ?? 0
                        return (
                          <tr key={name} className="border-b border-border/50 last:border-0">
                            <td className="font-mono-num px-2.5 py-1.5 font-medium text-foreground">{name}</td>
                            <td
                              className="font-mono-num px-2.5 py-1.5 text-right font-semibold"
                              style={{
                                color:
                                  rate === null
                                    ? "var(--ink-muted)"
                                    : rate >= 95
                                      ? "var(--semantic-profit)"
                                      : rate >= 80
                                        ? "var(--semantic-warn)"
                                        : "var(--semantic-loss)"
                              }}
                            >
                              {rate !== null ? `${rate.toFixed(1)}%` : "—"}
                            </td>
                            <td className="font-mono-num px-2.5 py-1.5 text-right text-[var(--ink-secondary)]">
                              {st.runs ?? 0}
                            </td>
                            <td className="font-mono-num px-2.5 py-1.5 text-right text-[var(--ink-secondary)]">
                              <span className={errs > 0 ? "text-[var(--semantic-loss)]" : ""}>{errs}</span>
                              {" / "}
                              <span className={degs > 0 ? "text-[var(--semantic-warn)]" : ""}>{degs}</span>
                            </td>
                            <td className="font-mono-num px-2.5 py-1.5 text-right text-[var(--ink-muted)]">
                              {typeof st.p50_ms === "number" ? Math.round(st.p50_ms) : "—"} /{" "}
                              {typeof st.p95_ms === "number" ? Math.round(st.p95_ms) : "—"}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {!auditQuery.isLoading && !auditQuery.isError && (
            <div className="space-y-2.5 rounded-[6px] border border-border bg-secondary/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Kuota Penyedia, Jam Bursa & Kalibrasi SLV" : "Provider Quotas, Exchange Hours & SLV Calibration"}
                </div>
                {providerQuotas?.as_of && (
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {formatTimestamp(providerQuotas.as_of, timezone)}
                  </span>
                )}
              </div>

              {!providerQuotas ? (
                <div className="text-[11px] text-[var(--ink-muted)]">
                  {isId
                    ? "Menunggu telemetri kuota penyedia & jam bursa terbaru."
                    : "Awaiting provider quota and exchange-hours telemetry."}
                </div>
              ) : (
                <div className="space-y-3">
                  {eodhdQuota && (
                    <div className="space-y-1.5 rounded-[4px] border border-border bg-card/70 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] font-semibold text-foreground">
                          EODHD Daily Credits{eodhdQuota.tier ? ` (${eodhdQuota.tier})` : ""}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                            {typeof eodhdQuota.requests_used === "number"
                              ? eodhdQuota.requests_used.toLocaleString("en-US")
                              : "—"}{" "}
                            /{" "}
                            {typeof eodhdQuota.daily_limit === "number"
                              ? eodhdQuota.daily_limit.toLocaleString("en-US")
                              : "—"}
                            {eodhdPct !== null ? ` (${eodhdPct.toFixed(1)}%)` : ""}
                          </span>
                          {eodhdQuota.state && (
                            <Badge
                              variant={
                                eodhdQuota.state === "CRITICAL" || (eodhdPct !== null && eodhdPct >= 85)
                                  ? "loss"
                                  : eodhdQuota.state === "WARN" || (eodhdPct !== null && eodhdPct >= 65)
                                    ? "warn"
                                    : "profit"
                              }
                            >
                              {eodhdQuota.state}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${eodhdPct ?? 0}%`,
                            background:
                              eodhdPct !== null && eodhdPct >= 85
                                ? "var(--semantic-loss)"
                                : eodhdPct !== null && eodhdPct >= 65
                                  ? "var(--semantic-warn)"
                                  : "var(--semantic-profit)"
                          }}
                        />
                      </div>
                      <div className="font-mono-num flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                        <span>
                          {isId ? "Sisa" : "Remaining"}:{" "}
                          {typeof eodhdQuota.remaining === "number"
                            ? eodhdQuota.remaining.toLocaleString("en-US")
                            : "—"}
                        </span>
                        <span>{eodhdQuota.ts_utc ? formatTimestamp(eodhdQuota.ts_utc, timezone) : "—"}</span>
                      </div>
                    </div>
                  )}

                  {exchangeHours.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Status Jam Bursa" : "Exchange Trading Hours"}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {exchangeHours.map((ex) => (
                          <div
                            key={ex.exchange}
                            className="flex items-center gap-1.5 rounded-[4px] border border-border bg-card/70 px-2 py-1"
                          >
                            <span className="font-mono-num text-[10px] font-semibold text-foreground">
                              {ex.exchange}
                            </span>
                            <Badge variant={ex.is_open ? "profit" : "outline"}>
                              {ex.is_open ? (isId ? "BUKA" : "OPEN") : isId ? "TUTUP" : "CLOSED"}
                            </Badge>
                            {ex.holiday_name && (
                              <span className="text-[10px] text-[var(--semantic-warn)]">{ex.holiday_name}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {slvShadow && (
                    <div className="space-y-1.5 rounded-[4px] border border-border bg-card/70 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] font-semibold text-foreground">
                          {isId ? "Kalibrasi Bayangan SLV 14-Hari" : "SLV 14-Day Shadow Calibration"}
                        </span>
                        <Badge variant={slvShadow.ready ? "profit" : "warn"}>
                          {slvShadow.status ?? (slvShadow.ready ? "READY" : "COLLECTING")}
                        </Badge>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-[var(--accent-phi)]"
                          style={{ width: `${slvPct}%` }}
                        />
                      </div>
                      <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                        <span>
                          {slvDays}/{slvTargetDays}d ({slvDaysRemaining}d {isId ? "tersisa ke" : "to"} {slvTargetDate})
                        </span>
                        {typeof slvShadow.slv_divergence_pct === "number" && Number.isFinite(slvShadow.slv_divergence_pct) && (
                          <span>
                            {isId ? "Divergensi SLV" : "SLV Divergence"}: {slvShadow.slv_divergence_pct.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {freshnessDomains.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? `Kesegaran Domain (${freshnessDomains.length} Domain)`
                  : `Domain Freshness (${freshnessDomains.length} Domains)`}
              </div>
              <div className="overflow-x-auto rounded-[6px] border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/60 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-3 py-2">{isId ? "Domain" : "Domain"}</th>
                      <th className="px-3 py-2">{isId ? "Observasi" : "Latest"}</th>
                      <th className="px-3 py-2">{isId ? "Batas Jeda" : "Max Age"}</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {freshnessDomains.map((d) => (
                      <tr key={d.domain} className="border-b border-border/60 last:border-0">
                        <td className="px-3 py-2">
                          <div className="font-medium text-foreground">
                            {isId ? d.label_id : d.label_en}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">
                            {localizeHealthDetail(d.detail, isId)}
                          </div>
                        </td>
                        <td className="font-mono-num px-3 py-2 whitespace-nowrap font-semibold">
                          {d.latest_ts ?? "—"}
                        </td>
                        <td className="font-mono-num px-3 py-2 whitespace-nowrap text-[var(--ink-secondary)]">
                          {d.age_days !== null
                            ? `${d.age_days}d / ${d.expected_max_age_days}d`
                            : `— / ${d.expected_max_age_days}d`}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              d.status === "FRESH"
                                ? "profit"
                                : d.status === "STALE"
                                  ? "warn"
                                  : "loss"
                            }
                          >
                            {d.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {syncStates.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Riwayat Pembaruan Data" : "Data Update Feeds"}
              </div>
              <div className="space-y-1.5">
                {syncStates.map((st) => (
                  <div
                    key={st.streamKey}
                    className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/40 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {st.status === "ok" ? (
                        <CheckCircle size={14} className="shrink-0 text-[var(--semantic-profit)]" />
                      ) : (
                        <WarningCircle size={14} className="shrink-0 text-[var(--semantic-loss)]" />
                      )}
                      <span className="font-mono-num truncate font-semibold text-foreground">
                        {st.streamKey}
                      </span>
                    </div>
                    <div className="font-mono-num shrink-0 text-right text-[10px] text-[var(--ink-muted)]">
                      {st.rowsUpserted.toLocaleString("en-US")} {isId ? "catatan" : "records"} ·{" "}
                      {formatTimestamp(st.lastSyncUtc, timezone)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {recentAlerts.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <Pulse size={12} />
                <span>{isId ? "Log Alert Terbaru" : "Recent Alert Log"}</span>
              </div>
              <div className="space-y-1.5">
                {recentAlerts.slice(0, 8).map((a, idx) => (
                  <div
                    key={`${a.id ?? idx}`}
                    className="rounded-[4px] border border-border bg-secondary/40 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                        {a.kind ?? a.alert_type ?? "ALERT"}
                      </span>
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {formatTimestamp(a.ts_utc ?? a.triggered_at, timezone)}
                      </span>
                    </div>
                    {a.message && (
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{a.message}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-[11px] text-[var(--ink-muted)]">
              {isId ? "Dokumentasi jadwal rilis & tata kelola data:" : "Release schedule & data governance docs:"}
            </span>
            <Button variant="outline" size="xs" asChild>
              <a href={buildWikiUrl("/governance/data-catalog/", locale)} target="_blank" rel="noreferrer">
                research.srikresna.tech
                <ArrowSquareOut size={11} aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
