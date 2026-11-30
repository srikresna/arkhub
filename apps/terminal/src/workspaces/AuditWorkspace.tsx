import { useQuery } from "@tanstack/react-query"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatAgeShort, formatSigned, formatTimestamp } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"

export function AuditWorkspace() {
  const { locale, timezone } = useTerminal()
  const auditQuery = useQuery({
    queryKey: ["watch", "audit"],
    queryFn: watchApi.audit
  })
  const signalsQuery = useQuery({
    queryKey: ["watch", "signals", "all"],
    queryFn: () => watchApi.signals(undefined, undefined, 200)
  })

  const isId = locale === "id"
  const acc = auditQuery.data?.accountability

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Signals", val: acc?.total ?? 0 },
          { label: "Winrate", val: acc?.winratePct !== null && acc?.winratePct !== undefined ? `${acc.winratePct}%` : "—" },
          { label: "Profit Factor (R)", val: acc?.profitFactorR ?? "—" },
          { label: "Expectancy (R)", val: formatSigned(acc?.expectancyR, 2) },
          { label: "Cumulative R", val: formatSigned(acc?.totalR, 2) },
          { label: "Active / Pending", val: `${acc?.active ?? 0} / ${acc?.pending ?? 0}` }
        ].map((kpi) => (
          <div key={kpi.label} className="hairline-panel p-3">
            <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              {kpi.label}
            </div>
            <div className="font-mono-num mt-1 text-xl font-semibold">{kpi.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? "Kurva Akuntabilitas R-Multiple Kumulatif (Playbook Realtime)" : "Cumulative R-Multiple Equity Curve"}
            stage="AUDIT"
            beginnerSummary={
              isId
                ? "Setiap skenario Playbook realtime dicatat otomatis dan dievaluasi secara ketat (SL dihitung duluan pada candle ambigu; posisi masih aktif tidak pernah dihitung menang/impas)."
                : "Every realtime Playbook signal is tracked transparently (SL-before-TP on ambiguous bars; active positions are never counted as breakeven)."
            }
          >
            {acc && acc.equityCurve.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[...acc.equityCurve]}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={42} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-strong)",
                        fontSize: 11
                      }}
                    />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Area
                      type="monotone"
                      dataKey="cumR"
                      stroke="var(--semantic-profit)"
                      fill="var(--semantic-profit-soft)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Belum ada trade resolved untuk kurva R." : "No resolved trades for equity curve yet."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Kesehatan Sinkronisasi CQRS (`ark-watch → PostgreSQL`)" : "CQRS Data Pipeline Health"}
            stage="AUDIT"
          >
            <div className="space-y-2 text-xs">
              {(auditQuery.data?.syncStates ?? []).map((st) => (
                <div key={st.streamKey} className="hairline-subtle flex items-center justify-between p-2.5">
                  <div>
                    <div className="font-mono-num font-semibold uppercase">{st.streamKey}</div>
                    <div className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      {st.detail ?? "—"}
                    </div>
                  </div>
                  <div className="font-mono-num text-right">
                    <div
                      className="font-semibold uppercase"
                      style={{
                        color: st.status === "ok" ? "var(--semantic-profit)" : "var(--semantic-loss)"
                      }}
                    >
                      {st.status} · {formatAgeShort(st.lastSyncUtc)}
                    </div>
                    <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                      {st.rowsUpserted} rows · {formatTimestamp(st.lastSyncUtc, timezone)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </FunnelPanel>
        </div>
      </div>

      <FunnelPanel title={isId ? "Log Transparan Seluruh Sinyal Realtime" : "Complete Realtime Signal Audit Log"} stage="RAW">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                <th className="py-1.5 pr-3">Time ({timezone})</th>
                <th className="py-1.5 pr-3">Symbol</th>
                <th className="py-1.5 pr-3">Dir / Horizon</th>
                <th className="py-1.5 pr-3">Scenario</th>
                <th className="py-1.5 pr-3">Status</th>
                <th className="py-1.5">R-Multiple</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {(signalsQuery.data?.signals ?? []).slice(0, 60).map((s) => (
                <tr key={s.signalId} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{formatTimestamp(s.asOfUtc, timezone)}</td>
                  <td className="py-1.5 pr-3 font-semibold">{s.symbol}</td>
                  <td className="py-1.5 pr-3">
                    {s.direction} · {s.horizon}
                  </td>
                  <td className="py-1.5 pr-3 font-sans">{s.scenarioName}</td>
                  <td className="py-1.5 pr-3">{s.status}</td>
                  <td className="py-1.5 font-semibold">{formatSigned(s.rMultiple, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </FunnelPanel>
    </div>
  )
}
