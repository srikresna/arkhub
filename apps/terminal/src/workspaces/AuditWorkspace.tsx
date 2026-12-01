import { useQuery } from "@tanstack/react-query"
import { CheckCircle, WarningCircle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatAgeShort, formatTimestamp } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { NumberTicker } from "@/components/magicui/number-ticker"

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
      readonly ts_utc?: string
      readonly kind?: string
      readonly message?: string
      readonly severity?: string
    }[]
  } | null
  const recentAlerts = alertsPayload?.alerts ?? []

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-3.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Stream Sinkronisasi Aktif" : "Active Sync Streams"}
          </div>
          <div className="mt-1 text-2xl font-semibold text-[var(--semantic-profit)]">
            <NumberTicker value={okStreams} decimalPlaces={0} /> / {syncStates.length}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)]">
            ark-watch → PostgreSQL (EOD CQRS)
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
            {isId ? "Mode Sistem" : "System Architecture"}
          </div>
          <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--accent-phi)]">
            EOD MACRO-FIRST
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)]">
            {isId
              ? "Playbook & intraday 1m/5m telah di-purge bersih."
              : "Playbook & intraday 1m/5m retired cleanly."}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Kesehatan Pipeline CQRS (ark-watch → PostgreSQL)" : "CQRS Pipeline Health"}
            stage="AUDIT"
            beginnerSummary={
              isId
                ? "Memantau kesegaran setiap jalur data dari server pengumpul ark-watch ke database terminal agar tidak ada angka basi yang terlewat."
                : "Monitors freshness and upsert status of every data stream from ark-watch into PostgreSQL."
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
                {recentAlerts.slice(0, 25).map((al, i) => (
                  <div key={i} className="rounded-[4px] border border-border bg-secondary p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={al.severity === "HIGH" ? "loss" : "warn"}>
                        {al.kind ?? al.severity ?? "ALERT"}
                      </Badge>
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {al.ts_utc ? formatTimestamp(al.ts_utc, timezone) : "—"}
                      </span>
                    </div>
                    <p className="mt-1 leading-snug text-foreground">{al.message ?? "—"}</p>
                  </div>
                ))}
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
