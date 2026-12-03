import { useQuery } from "@tanstack/react-query"
import { CheckCircle, WarningCircle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatAgeShort, formatTimestamp } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { NumberTicker } from "@/components/magicui/number-ticker"

function formatHeartbeatAge(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "—"
  if (seconds < 60) return `${Math.round(seconds)}s`
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)}h`
  return `${(seconds / 86400).toFixed(1)}d`
}

export function AuditWorkspace() {
  const { locale, timezone } = useTerminal()
  const auditQuery = useQuery({
    queryKey: ["watch", "audit"],
    queryFn: watchApi.audit
  })

  const isId = locale === "id"
  const syncStates = auditQuery.data?.syncStates ?? []
  const okStreams = syncStates.filter((s) => s.status === "ok").length
  const totalRows = syncStates.reduce((acc, s) => acc + (s.rowsUpserted ?? 0), 0)

  const alertsPayload = (auditQuery.data?.alerts ?? null) as {
    readonly alerts?: readonly {
      readonly id?: number
      readonly ts_utc?: string
      readonly triggered_at?: string
      readonly kind?: string
      readonly alert_type?: string
      readonly cooldown_key?: string
      readonly message?: string
      readonly severity?: string
      readonly priority?: string
      readonly status?: string
    }[]
  } | null
  const recentAlerts = alertsPayload?.alerts ?? []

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

  const heartbeatVerdict = (systemStatus?.heartbeat_verdict ?? "").toLowerCase()
  const isHeartbeatStale = heartbeatVerdict === "stale"
  const isHeartbeatMissing = heartbeatVerdict === "missing"
  const isHeartbeatFresh = heartbeatVerdict === "fresh"
  const heartbeatAgeLabel = formatHeartbeatAge(systemStatus?.heartbeat_age_s)
  const heartbeatBadgeVariant = isHeartbeatFresh
    ? "profit"
    : isHeartbeatStale
      ? "loss"
      : isHeartbeatMissing
        ? "warn"
        : "secondary"
  const heartbeatLabel = isHeartbeatFresh
    ? "FRESH"
    : isHeartbeatStale
      ? "STALE"
      : isHeartbeatMissing
        ? "MISSING"
        : "—"

  const freshnessPayload = systemStatus?.data_freshness ?? null
  const freshnessDomains = freshnessPayload?.domains ?? []

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Stream Sinkronisasi Aktif" : "Active Sync Streams"}
          </div>
          <div className="mt-1 text-2xl font-semibold text-[var(--semantic-profit)]">
            <NumberTicker value={okStreams} decimalPlaces={0} /> / {syncStates.length}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)]">
            {isId ? "Aliran Data Makro & Pasar (EOD)" : "Macro & Market Data Feeds (EOD)"}
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Baris Tersinkron Terakhir" : "Last Batch Rows Upserted"}
          </div>
          <div className="mt-1 text-2xl font-semibold text-foreground">
            <NumberTicker value={totalRows} decimalPlaces={0} />
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)]">
            Macro · Flow · Intel · Asset Impact
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Kesegaran Domain Data" : "Data Domain Freshness"}
          </div>
          <div className="font-mono-num mt-1.5 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground">
            {freshnessPayload?.summary ? (
              <>
                <span className="whitespace-nowrap text-[var(--semantic-profit)]">
                  {freshnessPayload.summary.fresh_domains ?? 0} Fresh
                </span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="whitespace-nowrap text-[var(--semantic-warn)]">
                  {freshnessPayload.summary.stale_domains ?? 0} Stale
                </span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="whitespace-nowrap text-[var(--ink-secondary)]">
                  {freshnessPayload.summary.empty_domains ?? 0} Empty
                </span>
              </>
            ) : (
              "—"
            )}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
            {freshnessPayload?.summary?.core_macro_latest_ts
              ? `Core Macro: ${freshnessPayload.summary.core_macro_latest_ts} (${freshnessPayload.summary.core_macro_age_days ?? "?"}d)`
              : "Awaiting audit"}
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
              {isId ? "Status Pembaruan Data" : "Data Update Status"}
            </div>
            <Badge variant={heartbeatBadgeVariant}>{heartbeatLabel}</Badge>
          </div>
          <div
            className="font-mono-num mt-1 text-xl font-semibold"
            style={{
              color: isHeartbeatStale
                ? "var(--semantic-loss)"
                : isHeartbeatMissing
                  ? "var(--semantic-warn)"
                  : isHeartbeatFresh
                    ? "var(--semantic-profit)"
                    : undefined
            }}
          >
            {isHeartbeatStale
              ? isId
                ? `STALE · ${heartbeatAgeLabel}`
                : `STALE · ${heartbeatAgeLabel}`
              : isHeartbeatFresh
                ? `ONLINE · ${heartbeatAgeLabel}`
                : isHeartbeatMissing
                  ? "MISSING"
                  : "EOD MACRO-FIRST"}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
            {typeof systemStatus?.jobs_succeeded_today === "number"
              ? isId
                ? `Job sukses hari ini: ${systemStatus.jobs_succeeded_today}`
                : `Jobs succeeded today: ${systemStatus.jobs_succeeded_today}`
              : isId
                ? "Menunggu status pembaruan data"
                : "Awaiting data update status"}
          </div>
        </Card>
      </div>

      {(isHeartbeatStale || isHeartbeatMissing) && (
        <div
          role="alert"
          className={`flex flex-wrap items-start justify-between gap-3 rounded-[6px] border p-3.5 text-xs ${
            isHeartbeatStale
              ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]"
              : "border-[var(--semantic-warn)]/45 bg-[var(--semantic-warn-soft)]"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <WarningCircle
              size={18}
              className={`mt-0.5 shrink-0 ${
                isHeartbeatStale ? "text-[var(--semantic-loss)]" : "text-[var(--semantic-warn)]"
              }`}
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isHeartbeatStale ? "loss" : "warn"}>
                  {isHeartbeatStale
                    ? isId
                      ? "PEMBARUAN TERTUNDA"
                      : "UPDATE DELAYED"
                    : isId
                      ? "STATUS BELUM TERSEDIA"
                      : "STATUS UNAVAILABLE"}
                </Badge>
                {systemStatus?.built_at_utc && (
                  <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                    {isId ? "Status dicatat" : "Status built"}:{" "}
                    {formatTimestamp(systemStatus.built_at_utc, timezone)}
                  </span>
                )}
              </div>
              <p className="leading-snug text-foreground">
                {isHeartbeatStale
                  ? isId
                    ? `Pembaruan data terjadwal tertunda (${heartbeatAgeLabel} lalu). Domain di bawah berisiko belum menerima angka terbaru secara otomatis.`
                    : `Scheduled data updates are delayed (${heartbeatAgeLabel} ago). Domain tables below may not have received the latest figures automatically.`
                  : isId
                    ? "Status pembaruan terjadwal belum tersedia. Periksa kembali jadwal pembaruan data pasar."
                    : "Scheduled update status is not yet available. Check again after the next market data cycle."}
              </p>
            </div>
          </div>
          <div className="font-mono-num shrink-0 text-right text-[11px] text-[var(--ink-secondary)]">
            <div>
              {isId ? "Umur heartbeat" : "Heartbeat age"}: <strong className="text-foreground">{heartbeatAgeLabel}</strong>
            </div>
            {typeof systemStatus?.jobs_succeeded_today === "number" && (
              <div>
                {isId ? "Job sukses hari ini" : "Jobs today"}:{" "}
                <strong className="text-foreground">{systemStatus.jobs_succeeded_today}</strong>
              </div>
            )}
          </div>
        </div>
      )}

      {freshnessDomains.length > 0 && (
        <FunnelPanel
          title={
            isId
              ? `Audit Kesegaran & Kelengkapan Data Lintas Domain (${freshnessDomains.length} Domain · Ref ${freshnessPayload?.reference_date ?? "—"})`
              : `Cross-Domain Data Freshness & Completeness Audit (${freshnessDomains.length} Domains · Ref ${freshnessPayload?.reference_date ?? "—"})`
          }
          stage="AUDIT"
          glossaryKey="lineage_l4"
          beginnerSummary={
            isId
              ? "Memeriksa tanggal observasi terbaru di setiap domain data (Makro Harian/Mingguan/Bulanan/Kuartalan, Harga EOD, COT CFTC, CME Futures & Options, FedWatch, FINRA, ETF, Derivatif Kripto, SEC Form 4, SOMA/Fiskal, dan News Intel) terhadap batas jadwal rilis alaminya."
              : "Audits the exact latest observation date in every analytical data domain against its natural release schedule."
          }
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/70 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-[11px] text-[var(--ink-muted)] uppercase">
                {isId ? "Status Kolektor" : "Collector Status"}
              </span>
              <Badge variant={heartbeatBadgeVariant}>
                {isId ? `Heartbeat ${heartbeatLabel}` : `Heartbeat ${heartbeatLabel}`}
                {heartbeatAgeLabel !== "—" ? ` · ${heartbeatAgeLabel}` : ""}
              </Badge>
            </div>
            {freshnessPayload?.summary && (
              <div className="font-mono-num flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
                <span>{freshnessPayload.summary.fresh_domains ?? 0} Fresh</span>
                <span>·</span>
                <span>{freshnessPayload.summary.stale_domains ?? 0} Stale</span>
                <span>·</span>
                <span>{freshnessPayload.summary.empty_domains ?? 0} Empty</span>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[var(--ink-muted)]">
                  <th className="py-1.5 pr-3">{isId ? "Domain Data" : "Data Domain"}</th>
                  <th className="py-1.5 pr-3">{isId ? "Tanggal Terbaru" : "Latest Obs"}</th>
                  <th className="py-1.5 pr-3">{isId ? "Umur / SLA" : "Age / SLA"}</th>
                  <th className="py-1.5 pr-3">{isId ? "Jumlah Baris" : "Rows"}</th>
                  <th className="py-1.5 pr-3">{isId ? "Entitas / Seri" : "Entities"}</th>
                  <th className="py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {freshnessDomains.map((d) => (
                  <tr key={d.domain} className="border-b border-border/60">
                    <td className="py-2 pr-3">
                      <div className="font-medium text-foreground">{isId ? d.label_id : d.label_en}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">{d.detail}</div>
                    </td>
                    <td className="font-mono-num py-2 pr-3 whitespace-nowrap font-semibold text-foreground">
                      {d.latest_ts ?? "—"}
                    </td>
                    <td className="font-mono-num py-2 pr-3 whitespace-nowrap text-[var(--ink-secondary)]">
                      {d.age_days !== null ? `${d.age_days}d / ${d.expected_max_age_days}d` : `— / ${d.expected_max_age_days}d`}
                    </td>
                    <td className="font-mono-num py-2 pr-3 whitespace-nowrap text-[var(--ink-secondary)]">
                      {d.row_count.toLocaleString("en-US")}
                    </td>
                    <td className="font-mono-num py-2 pr-3 whitespace-nowrap text-[var(--ink-secondary)]">
                      {d.entity_count.toLocaleString("en-US")}
                    </td>
                    <td className="py-2">
                      <Badge
                        variant={
                          d.status === "FRESH" ? "profit" : d.status === "STALE" ? "warn" : "loss"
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
        </FunnelPanel>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Status Jalur Pembaruan Data" : "Data Feed Update Status"}
            stage="AUDIT"
            beginnerSummary={
              isId
                ? "Memantau kesegaran setiap kelompok data pasar dan makro agar tidak ada angka tertunda yang terlewat."
                : "Monitors freshness and update status across every macro and market data group."
            }
          >
            <div className="space-y-2 text-xs">
              {syncStates.map((st) => (
                <div
                  key={st.streamKey}
                  className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary p-3"
                >
                  <div className="flex items-start gap-2">
                    {st.status === "ok" ? (
                      <CheckCircle size={15} className="mt-0.5 shrink-0 text-[var(--semantic-profit)]" />
                    ) : (
                      <WarningCircle size={15} className="mt-0.5 shrink-0 text-[var(--semantic-loss)]" />
                    )}
                    <div>
                      <div className="font-mono-num font-semibold uppercase">{st.streamKey}</div>
                      <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {st.detail ?? "—"}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num text-right">
                    <Badge variant={st.status === "ok" ? "profit" : "loss"}>
                      {st.status} · {formatAgeShort(st.lastSyncUtc)}
                    </Badge>
                    <div className="mt-1 text-[10px] text-[var(--ink-muted)]">
                      {st.rowsUpserted} rows · {formatTimestamp(st.lastSyncUtc, timezone)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Log Alert & Anomali Sistem Terbaru" : "Recent System & Macro Alerts"}
            stage="AUDIT"
            rawContent={
              auditQuery.data?.systemStatus ? (
                <pre className="font-mono-num max-h-96 overflow-auto rounded-[4px] bg-secondary p-3 text-[11px] text-[var(--ink-secondary)]">
                  {JSON.stringify(auditQuery.data.systemStatus, null, 2)}
                </pre>
              ) : undefined
            }
          >
            {recentAlerts.length > 0 ? (
              <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
                {recentAlerts.slice(0, 25).map((al, i) => {
                  const rawSev = String(al.severity ?? al.priority ?? "").toUpperCase()
                  const isUrgent = rawSev === "HIGH" || rawSev === "URGENT" || rawSev === "CRITICAL"
                  const kindLabel = al.alert_type ?? al.kind ?? (rawSev || "ALERT")
                  const tsVal = al.triggered_at ?? al.ts_utc
                  const bodyText = al.message ?? al.cooldown_key ?? "—"
                  return (
                    <div key={al.id ?? i} className="rounded-[4px] border border-border bg-secondary p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={isUrgent ? "loss" : "warn"}>
                            {kindLabel}
                          </Badge>
                          {al.status && (
                            <Badge variant="outline">{al.status}</Badge>
                          )}
                        </div>
                        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          {tsVal ? formatTimestamp(tsVal, timezone) : "—"}
                        </span>
                      </div>
                      <p className="mt-1 leading-snug break-words text-foreground">{bodyText}</p>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-[4px] border border-border bg-secondary p-4 text-xs text-[var(--ink-muted)]">
                {isId ? "Tidak ada alert anomali terbaru." : "No recent anomaly alerts."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>
    </div>
  )
}
