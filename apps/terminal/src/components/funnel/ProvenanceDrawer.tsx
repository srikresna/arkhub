import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { X, GitBranch, ArrowRight } from "@phosphor-icons/react"
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"

interface PillarPart {
  readonly series_id: string
  readonly role: string
  readonly sign: number
  readonly weight: number | null
  readonly z: number | null
  readonly window: number | null
  readonly n_obs: number | null
  readonly ts: string | null
}

interface LineageNode {
  readonly id?: string
  readonly kind?: string
  readonly level?: number
  readonly label_en?: string
  readonly label_id?: string
  readonly value?: number | null
  readonly unit?: string | null
  readonly state?: string | null
  readonly ts?: string | null
  readonly source?: string | null
  readonly fetched_at?: string | null
  readonly attrs?: {
    readonly inputs_json?: {
      readonly label?: string
      readonly lineage?: {
        readonly z_formula?: string
        readonly parts_detail?: readonly PillarPart[]
      }
    }
    readonly freq?: string
    readonly block?: string
  }
}

interface GapItem {
  readonly code: string
  readonly severity?: string
  readonly message_id?: string
  readonly message_en?: string
  readonly detail?: string
}

export function ProvenanceDrawer() {
  const { provenance, closeProvenance, openSeriesProvenance, locale, timezone } = useTerminal()
  const [vintage, setVintage] = useState("realtime")

  const pillarQuery = useQuery({
    queryKey: ["watch", "lineage", "pillar", provenance?.kind === "pillar" ? provenance.block : ""],
    queryFn: () => watchApi.pillarLineage(provenance?.kind === "pillar" ? provenance.block : "A"),
    enabled: provenance?.kind === "pillar"
  })

  const seriesQuery = useQuery({
    queryKey: [
      "watch",
      "series",
      provenance?.kind === "series" ? provenance.seriesId : "",
      vintage
    ],
    queryFn: () =>
      watchApi.seriesHistory(
        provenance?.kind === "series" ? provenance.seriesId : "",
        360,
        vintage
      ),
    enabled: provenance?.kind === "series"
  })

  if (!provenance) return null

  const isId = locale === "id"
  const lineageEnvelope = pillarQuery.data?.lineage as
    | {
        readonly nodes?: readonly LineageNode[]
        readonly gaps?: readonly GapItem[]
      }
    | null
    | undefined

  const l1Node = lineageEnvelope?.nodes?.find((n) => n.level === 1 || n.kind === "signal")
  const l1Lineage = l1Node?.attrs?.inputs_json?.lineage
  const l3Nodes = (lineageEnvelope?.nodes ?? []).filter((n) => n.level === 3 || n.kind === "observation")
  const l4Nodes = (lineageEnvelope?.nodes ?? []).filter((n) => n.level === 4 || n.kind === "fetch")

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ background: "rgba(0, 0, 0, 0.55)" }}
      onClick={closeProvenance}
    >
      <aside
        className="floating-layer flex h-full w-full max-w-2xl flex-col overflow-y-auto p-5"
        style={{ borderRadius: 0, borderLeft: "1px solid var(--border-strong)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between pb-3"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <GitBranch size={18} style={{ color: "var(--accent-phi)" }} />
            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-wider" style={{ color: "var(--accent-phi)" }}>
                PROVENANCE AUDIT · L1 → L2 → L3 → L4
              </div>
              <h3 className="text-base font-semibold">
                {provenance.kind === "pillar"
                  ? `Pillar ${provenance.block} Lineage`
                  : provenance.seriesId}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={closeProvenance}
            className="rounded-[4px] p-1 hover:opacity-75"
            style={{ border: "1px solid var(--border-subtle)", color: "var(--ink-secondary)" }}
          >
            <X size={16} />
          </button>
        </div>

        {provenance.kind === "pillar" && (
          <div className="mt-4 space-y-4">
            {pillarQuery.isLoading && (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Loading L1→L4 lineage...
              </div>
            )}

            {l1Node && (
              <div className="hairline-subtle space-y-2 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold">
                    L1 Signal: {l1Node.state ?? "—"} · z ={" "}
                    {formatSigned(l1Node.value, 3)}
                  </span>
                  <span className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                    as of {l1Node.ts ?? "—"}
                  </span>
                </div>
                {l1Lineage?.z_formula && (
                  <div
                    className="font-mono-num rounded-[4px] px-2.5 py-1.5 text-xs"
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--accent-phi)"
                    }}
                  >
                    {l1Lineage.z_formula}
                  </div>
                )}
              </div>
            )}

            {l1Lineage?.parts_detail && l1Lineage.parts_detail.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  L2 / L3 Components (klik seri untuk lihat chart & data mentah)
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                        <th className="py-1.5 pr-2">Series</th>
                        <th className="py-1.5 pr-2">Role</th>
                        <th className="py-1.5 pr-2">Sign</th>
                        <th className="py-1.5 pr-2">Raw z</th>
                        <th className="py-1.5 pr-2">Window</th>
                        <th className="py-1.5 pr-2">Obs</th>
                        <th className="py-1.5">Latest ts</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {l1Lineage.parts_detail.map((part) => (
                        <tr
                          key={part.series_id}
                          style={{ borderBottom: "1px solid var(--border-subtle)" }}
                        >
                          <td className="py-2 pr-2">
                            <button
                              type="button"
                              onClick={() => openSeriesProvenance(part.series_id)}
                              className="inline-flex items-center gap-1 underline hover:opacity-80"
                              style={{ color: "var(--accent-phi)" }}
                            >
                              {part.series_id}
                              <ArrowRight size={11} />
                            </button>
                          </td>
                          <td className="py-2 pr-2">{part.role}</td>
                          <td className="py-2 pr-2">{part.sign > 0 ? "+1" : "−1"}</td>
                          <td className="py-2 pr-2">{formatSigned(part.z, 3)}</td>
                          <td className="py-2 pr-2">{part.window ?? "—"}</td>
                          <td className="py-2 pr-2">{part.n_obs ?? "—"}</td>
                          <td className="py-2">{part.ts ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {l3Nodes.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  L3 Latest Verified Observations ({l3Nodes.length})
                </h4>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {l3Nodes.slice(0, 8).map((n, idx) => (
                    <div key={`${n.id ?? idx}`} className="hairline-subtle flex items-center justify-between p-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono-num truncate font-semibold">{n.label_en ?? n.id}</div>
                        <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                          {n.ts ?? "—"} · {n.source ?? "—"}
                        </div>
                      </div>
                      <div className="font-mono-num ml-2 shrink-0 font-semibold" style={{ color: "var(--accent-phi)" }}>
                        {formatNumber(n.value, 3)} {n.unit ?? ""}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {l4Nodes.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  L4 Provider Fetch Log ({l4Nodes.length})
                </h4>
                <div className="space-y-1 text-[11px]">
                  {l4Nodes.slice(0, 5).map((n, idx) => (
                    <div key={`${n.id ?? idx}`} className="hairline-subtle flex items-center justify-between px-2.5 py-1.5 font-mono-num">
                      <span className="truncate">{n.label_en ?? n.id}</span>
                      <span style={{ color: "var(--ink-muted)" }}>{formatTimestamp(n.fetched_at ?? n.ts, timezone)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pillarQuery.data?.blockSeries && pillarQuery.data.blockSeries.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? "Semua Seri Blok Ini (Registry L2)" : "All Series in This Block (L2 Registry)"}
                </h4>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {pillarQuery.data.blockSeries.map((s) => (
                    <button
                      key={s.seriesId}
                      type="button"
                      onClick={() => openSeriesProvenance(s.seriesId)}
                      className="hairline-subtle flex items-center justify-between p-2 text-left text-xs transition-opacity hover:opacity-85"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-num truncate font-semibold" style={{ color: "var(--accent-phi)" }}>
                          {s.seriesId}
                        </div>
                        <div className="truncate text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                          {s.name}
                        </div>
                      </div>
                      <span className="font-mono-num ml-2 text-[10px]" style={{ color: "var(--ink-muted)" }}>
                        {s.freq} · {s.primarySource}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {lineageEnvelope?.gaps && lineageEnvelope.gaps.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  L4 Audit Notes & Gaps
                </h4>
                {lineageEnvelope.gaps.map((g, idx) => (
                  <div
                    key={`${g.code}-${idx}`}
                    className="hairline-subtle p-2.5 text-xs"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    <span className="font-mono-num mr-2 font-semibold" style={{ color: "var(--semantic-warn)" }}>
                      [{g.code}]
                    </span>
                    {isId ? (g.message_id ?? g.message_en) : (g.message_en ?? g.message_id)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {provenance.kind === "series" && (
          <div className="mt-4 space-y-4">
            {seriesQuery.isLoading && (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Loading series history...
              </div>
            )}
            {seriesQuery.data?.meta && (
              <div className="hairline-subtle grid grid-cols-2 gap-2 p-3 text-xs sm:grid-cols-4">
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>Name</div>
                  <div className="font-medium">{seriesQuery.data.meta.name}</div>
                </div>
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>Source / Freq</div>
                  <div className="font-mono-num">
                    {seriesQuery.data.meta.primarySource} · {seriesQuery.data.meta.freq}
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>Unit</div>
                  <div className="font-mono-num">{seriesQuery.data.meta.unit}</div>
                </div>
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>Vintage</div>
                  <select
                    value={vintage}
                    onChange={(e) => setVintage(e.target.value)}
                    className="font-mono-num mt-0.5 w-full rounded-[4px] px-1.5 py-0.5 text-xs"
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)"
                    }}
                  >
                    {(seriesQuery.data.availableVintages.length > 0
                      ? seriesQuery.data.availableVintages
                      : ["realtime"]
                    ).map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {seriesQuery.data && seriesQuery.data.points.length > 0 && (
              <>
                <div className="hairline-subtle h-56 p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={[...seriesQuery.data.points]}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} />
                      <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={56} domain={["auto", "auto"]} />
                      <Tooltip
                        contentStyle={{
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-strong)",
                          fontSize: 11
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="var(--accent-phi)"
                        strokeWidth={1.75}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                        <th className="py-1.5 pr-2">Date (ts)</th>
                        <th className="py-1.5 pr-2">Value</th>
                        <th className="py-1.5 pr-2">Vintage</th>
                        <th className="py-1.5 pr-2">Source</th>
                        <th className="py-1.5">Fetched ({timezone})</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {[...seriesQuery.data.points].reverse().slice(0, 60).map((pt) => (
                        <tr
                          key={`${pt.ts}-${pt.vintageTs}`}
                          style={{ borderBottom: "1px solid var(--border-subtle)" }}
                        >
                          <td className="py-1.5 pr-2">{pt.ts}</td>
                          <td className="py-1.5 pr-2 font-medium">{formatNumber(pt.value, 4)}</td>
                          <td className="py-1.5 pr-2">{pt.vintageTs}</td>
                          <td className="py-1.5 pr-2">{pt.source}</td>
                          <td className="py-1.5">{formatTimestamp(pt.fetchedAt, timezone)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  )
}
