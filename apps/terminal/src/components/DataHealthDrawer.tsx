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

interface DataHealthDrawerProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly sseConnected: boolean
  readonly lastSyncUtc: string | null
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

  const systemStatus = (auditQuery.data?.systemStatus ?? null) as {
    readonly built_at_utc?: string | null
    readonly heartbeat_age_s?: number | null
    readonly heartbeat_verdict?: string | null
    readonly jobs_succeeded_today?: number | null
    readonly data_freshness?: {
      readonly reference_date?: string
      readonly summary?: {
        readonly total_domains?: number
        readonly fresh_domains?: number
        readonly stale_domains?: number
        readonly empty_domains?: number
        readonly core_macro_latest_ts?: string | null
        readonly core_macro_age_days?: number | null
      }
      readonly domains?: readonly {
        readonly domain: string
        readonly label_id: string
        readonly label_en: string
        readonly latest_ts: string | null
        readonly age_days: number | null
        readonly expected_max_age_days: number
        readonly row_count: number
        readonly entity_count: number
        readonly status: "FRESH" | "STALE" | "EMPTY"
        readonly detail: string
      }[]
    }
  } | null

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
  const recentAlerts = alertsPayload?.alerts ?? []
  const hbVerdict = (systemStatus?.heartbeat_verdict ?? "").toLowerCase()
  const hbAge = formatHeartbeatAge(systemStatus?.heartbeat_age_s)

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
                  <div className="grid grid-cols-4 gap-3 border-b border-border bg-secondary/60 px-3 py-2">
                    <div className="h-3 w-16 animate-pulse rounded-[3px] bg-muted" />
                    <div className="h-3 w-16 animate-pulse rounded-[3px] bg-muted" />
                    <div className="h-3 w-16 animate-pulse rounded-[3px] bg-muted" />
                    <div className="h-3 w-12 animate-pulse rounded-[3px] bg-muted" />
                  </div>
                  <div className="divide-y divide-border/60">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div key={idx} className="grid grid-cols-4 items-center gap-3 px-3 py-2.5">
                        <div className="space-y-1">
                          <div className="h-3.5 w-28 animate-pulse rounded-[3px] bg-muted" />
                          <div className="h-2.5 w-20 animate-pulse rounded-[3px] bg-muted/70" />
                        </div>
                        <div className="h-3.5 w-20 animate-pulse rounded-[3px] bg-muted" />
                        <div className="h-3.5 w-16 animate-pulse rounded-[3px] bg-muted" />
                        <div className="h-5 w-14 animate-pulse rounded-[4px] bg-muted" />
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
                <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--semantic-profit)]">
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
                          <div className="text-[10px] text-[var(--ink-muted)]">{d.detail}</div>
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
