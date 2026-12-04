import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { X, GitBranch, ArrowRight, ArrowSquareOut, Info, BookOpen } from "@phosphor-icons/react"
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { explainRole, explainWindow, getSeriesBeginnerGuide } from "./seriesEducation"

const SERIES_GLOSSARY_MAP: Readonly<Record<string, string>> = {
  "FRED:DGS10": "us10y_nominal",
  "FRED:DFII10": "us10y_real",
  "FRED:DFII5": "us10y_real",
  "FRED:T10YIE": "fisher_identity",
  "FRED:T5YIE": "yield_curve",
  "FRED:T5YIFR": "yield_curve",
  "FRED:DGS2": "curve_slope",
  "FRED:DGS30": "yield_curve",
  "FRED:T10Y3M": "curve_slope",
  "TREASURY:PAR_1_5Y": "yield_curve",
  "TREASURY:PAR_7Y": "yield_curve",
  "TREASURY:PAR_20Y": "yield_curve",
  "FRED:SAHMREALTIME": "sahm_rule",
  "FRED:UNRATE": "sahm_rule",
  "FRED:WALCL": "net_liquidity",
  "FISCAL:TGA_DAILY": "net_liquidity",
  "FRED:RRPONTSYD": "net_liquidity",
  "FRED:WRESBAL": "pillar_e",
  "FRED:BAMLH0A0HYM2": "hy_credit_oas",
  "FRED:BAMLC0A0CM": "hy_credit_oas",
  "EODHD:CMDI": "cmdi_distress",
  "EODHD:CMDI_IG": "cmdi_distress",
  "EODHD:CMDI_HY": "cmdi_distress",
  "NYFED:ACMTP01": "acm_term_premium",
  "NYFED:ACMTP02": "acm_term_premium",
  "NYFED:ACMTP05": "acm_term_premium",
  "NYFED:ACMTP10": "acm_term_premium",
  "FRED:THREEFYTP10": "acm_term_premium",
  "NYFED:HLW_RSTAR": "r_star",
  "NYFED:LW_RSTAR": "r_star",
  "FRED:ANFCI": "pillar_f",
  "FRED:CFNAIMA3": "pillar_d",
  "FRED:PCEPILFE": "pillar_c",
  "NYFED:MCT": "pillar_c",
  "FRED:DALLAS_TRIM_12M": "pillar_c"
}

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
  readonly release_ts?: string | null
  readonly vintage?: string | null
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
    readonly status?: string
    readonly rows?: number
    readonly duration_ms?: number
    readonly target?: string
    readonly fetcher?: string
    readonly error?: string | null
  }
}

interface GapItem {
  readonly code: string
  readonly severity?: string
  readonly message_id?: string
  readonly message_en?: string
  readonly detail?: string
}

function LayerBeginnerBox({
  badge,
  title,
  text
}: {
  readonly badge: string
  readonly title: string
  readonly text: string
}) {
  return (
    <div
      className="flex items-start gap-2 rounded-[4px] px-2.5 py-2 text-[11px] leading-relaxed"
      style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
    >
      <Info size={13} className="mt-0.5 shrink-0" style={{ color: "var(--accent-phi)" }} />
      <div>
        <span className="font-mono-num mr-1.5 font-semibold" style={{ color: "var(--accent-phi)" }}>
          [{badge}]
        </span>
        <strong style={{ color: "var(--ink-primary)" }}>{title}: </strong>
        <span style={{ color: "var(--ink-secondary)" }}>{text}</span>
      </div>
    </div>
  )
}

export function ProvenanceDrawer() {
  const { provenance, closeProvenance, openSeriesProvenance, openGlossary, locale, timezone } = useTerminal()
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

  const seriesGuide =
    provenance.kind === "series"
      ? getSeriesBeginnerGuide(provenance.seriesId, seriesQuery.data?.meta)
      : null

  const linkedGlossaryKey =
    provenance.kind === "pillar"
      ? `pillar_${provenance.block.toLowerCase()}`
      : SERIES_GLOSSARY_MAP[provenance.seriesId] ?? null

  const latestSeriesPoint =
    provenance.kind === "series" && seriesQuery.data && seriesQuery.data.points.length > 0
      ? seriesQuery.data.points[seriesQuery.data.points.length - 1]
      : null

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
          className="flex items-center justify-between gap-2 pb-3"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <GitBranch size={18} className="shrink-0" style={{ color: "var(--accent-phi)" }} />
            <div className="min-w-0">
              <div className="font-mono-num text-[10px] uppercase tracking-wider" style={{ color: "var(--accent-phi)" }}>
                {isId ? "AUDIT TRANSPARANSI DATA" : "DATA PROVENANCE AUDIT"}
              </div>
              <h3 className="truncate text-base font-semibold">
                {provenance.kind === "pillar"
                  ? isId
                    ? `Audit Sumber Data Pilar ${provenance.block}`
                    : `Pillar ${provenance.block} Data Lineage`
                  : provenance.seriesId}
              </h3>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={buildWikiUrl("/glossary/lineage_l1/", locale)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium hover:opacity-85"
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--accent-phi)"
              }}
            >
              <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
              <ArrowSquareOut size={11} aria-hidden="true" />
            </a>
            {linkedGlossaryKey && (
              <button
                type="button"
                onClick={() => openGlossary(linkedGlossaryKey)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium hover:opacity-85"
                style={{
                  background: "var(--accent-phi-soft)",
                  border: "1px solid var(--border-strong)",
                  color: "var(--accent-phi)"
                }}
              >
                <BookOpen size={12} />
                <span>{isId ? "Konsep & Rumus" : "Glossary"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeProvenance}
              className="cursor-pointer rounded-[4px] p-1 hover:opacity-75"
              style={{ border: "1px solid var(--border-subtle)", color: "var(--ink-secondary)" }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {provenance.kind === "pillar" && (
          <div className="mt-4 space-y-4">
            {pillarQuery.isLoading && (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Memuat audit sumber data..." : "Loading data provenance..."}
              </div>
            )}

            {l1Node && (
              <div className="space-y-2">
                <LayerBeginnerBox
                  badge={isId ? "Tahap 1" : "Stage 1"}
                  title={isId ? "Skor & Status Pilar" : "Pillar Score & State"}
                  text={
                    isId
                      ? "Hasil akhir pilar yang masuk ke Skor Rezim. Z-score positif (+) berarti ramah aset risiko (RISK-ON); negatif (−) berarti tekanan atau kewaspadaan (RISK-OFF)."
                      : "Final pillar score feeding the Regime Score. Positive (+) favors risk assets (RISK-ON); negative (−) flags tightening or stress (RISK-OFF)."
                  }
                />
                <div className="hairline-subtle space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-semibold">
                      {isId ? "Sinyal Pilar" : "Pillar Signal"}: {l1Node.state ?? "—"} · z ={" "}
                      {formatSigned(l1Node.value, 3)}
                    </span>
                    <span className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      {isId ? "per" : "as of"} {l1Node.ts ?? "—"}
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
              </div>
            )}

            {l1Lineage?.parts_detail && l1Lineage.parts_detail.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? "Tahap 2 · Komponen Seri Data & Arah Tanda" : "Stage 2 · Component Series & Polarity"}
                </h4>
                <LayerBeginnerBox
                  badge={isId ? "Tahap 2" : "Stage 2"}
                  title={isId ? "Cara Membaca Komponen" : "How to Read Components"}
                  text={
                    isId
                      ? "Peran 'Masuk rumus Z-score' menentukan skor angka; 'Penentu label' memberi status kondisi. Tanda −1 artinya bila angka ekonomi naik, skor pasar justru turun (misalnya bunga riil atau klaim pengangguran naik = beban pasar)."
                      : "'Feeds Z-score math' drives the numeric score; 'Drives state label' sets the condition badge. Sign −1 means rising values weigh on risk assets (such as higher real yields or jobless claims)."
                  }
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                        <th className="py-1.5 pr-2">{isId ? "Seri & Artinya" : "Series & Meaning"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Peran" : "Role"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Tanda" : "Sign"}</th>
                        <th className="py-1.5 pr-2">Raw z</th>
                        <th className="py-1.5 pr-2">{isId ? "Jendela" : "Window"}</th>
                        <th className="py-1.5">{isId ? "Tanggal" : "Latest"}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {l1Lineage.parts_detail.map((part) => {
                        const g = getSeriesBeginnerGuide(part.series_id)
                        return (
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
                              <div className="mt-0.5 font-sans text-[10px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                                {isId ? g.explainsId : g.explainsEn}
                              </div>
                            </td>
                            <td className="py-2 pr-2 font-sans text-[11px]">{explainRole(part.role, isId)}</td>
                            <td
                              className="py-2 pr-2 font-semibold"
                              style={{ color: part.sign > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}
                            >
                              {part.sign > 0 ? "+1" : "−1"}
                            </td>
                            <td className="py-2 pr-2">{formatSigned(part.z, 3)}</td>
                            <td className="py-2 pr-2 whitespace-nowrap">{explainWindow(part.window, isId)}</td>
                            <td className="py-2 whitespace-nowrap">{part.ts ?? "—"}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {l3Nodes.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? `Tahap 3 · Observasi Resmi Terverifikasi (${l3Nodes.length})` : `Stage 3 · Verified Official Observations (${l3Nodes.length})`}
                </h4>
                <LayerBeginnerBox
                  badge={isId ? "Tahap 3" : "Stage 3"}
                  title={isId ? "Angka Resmi & Tanggal Rilis" : "Official Readings & Release Vintage"}
                  text={
                    isId
                      ? "Angka asli persis seperti yang dipublikasikan lembaga resmi (FRED, US Treasury, BLS) sebelum diubah menjadi Z-score. Label vintage memastikan tidak ada revisi masa depan yang bocor ke perhitungan."
                      : "Unmodified readings exactly as published by official agencies before Z-score standardization, tagged with release vintage to prevent look-ahead bias."
                  }
                />
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {l3Nodes.slice(0, 10).map((n, idx) => {
                    const sid = String(n.id ?? "").replace(/^obs:/, "").split("@")[0]
                    const g = getSeriesBeginnerGuide(sid)
                    return (
                      <div key={`${n.id ?? idx}`} className="hairline-subtle space-y-1 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-mono-num truncate font-semibold">{n.label_en ?? n.id}</div>
                          <div className="font-mono-num shrink-0 font-semibold" style={{ color: "var(--accent-phi)" }}>
                            {formatNumber(n.value, 3)} {n.unit ?? ""}
                          </div>
                        </div>
                        <div className="text-[10px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                          {isId ? g.readId : g.readEn}
                        </div>
                        <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                          {n.ts ?? "—"} · {n.source ?? "—"} · vintage: {n.vintage ?? "realtime"}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {l4Nodes.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? `Tahap 4 · Riwayat Pembaruan Sumber (${l4Nodes.length})` : `Stage 4 · Source Update Verification (${l4Nodes.length})`}
                </h4>
                <LayerBeginnerBox
                  badge={isId ? "Tahap 4" : "Stage 4"}
                  title={isId ? "Verifikasi Kesegaran Sumber" : "Source Freshness Proof"}
                  text={
                    isId
                      ? "Catatan waktu penarikan data resmi terakhir beserta status verifikasinya, memastikan angka yang tampil selalu mutakhir dan dapat diaudit."
                      : "Timestamped verification of the latest official data updates, confirming that displayed readings remain current and auditable."
                  }
                />
                <div className="space-y-1.5 text-[11px]">
                  {l4Nodes.slice(0, 6).map((n, idx) => {
                    const st = n.attrs?.status ?? n.state ?? "OK"
                    const rows = n.attrs?.rows
                    const target = n.attrs?.target ?? n.label_en ?? n.id
                    return (
                      <div key={`${n.id ?? idx}`} className="hairline-subtle flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 font-mono-num">
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{target}</div>
                          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                            {n.source ?? (isId ? "Sumber Resmi" : "Official Source")}
                            {rows !== undefined ? ` · ${rows} ${isId ? "observasi" : "observations"}` : ""}
                          </div>
                        </div>
                        <div className="text-right">
                          <span
                            className="rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              background: "var(--bg-surface)",
                              color: st === "OK" ? "var(--semantic-profit)" : "var(--semantic-loss)"
                            }}
                          >
                            {st}
                          </span>
                          <div className="mt-0.5 text-[10px]" style={{ color: "var(--ink-muted)" }}>
                            {formatTimestamp(n.fetched_at ?? n.ts, timezone)}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {pillarQuery.data?.blockSeries && pillarQuery.data.blockSeries.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? "Semua Seri Data Dalam Blok Ini" : "All Data Series in This Block"}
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
                  {isId ? "Catatan Audit & Kesenjangan Data (L4)" : "L4 Audit Notes & Data Gaps"}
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
                    {isId ? (g.message_id ?? g.message_en ?? g.detail) : (g.message_en ?? g.message_id ?? g.detail)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {provenance.kind === "series" && (
          <div className="mt-4 space-y-4">
            {seriesGuide && (
              <div className="space-y-2">
                <LayerBeginnerBox
                  badge={isId ? "ARTI DATA" : "MEANING"}
                  title={isId ? "Apa yang dijelaskan seri ini" : "What this series explains"}
                  text={isId ? seriesGuide.explainsId : seriesGuide.explainsEn}
                />
                <LayerBeginnerBox
                  badge={isId ? "CARA BACA" : "HOW TO READ"}
                  title={isId ? "Panduan Pemula" : "Beginner Guide"}
                  text={isId ? seriesGuide.readId : seriesGuide.readEn}
                />
              </div>
            )}

            {seriesQuery.isLoading && (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Memuat histori observasi seri..." : "Loading series history..."}
              </div>
            )}
            {seriesQuery.data?.meta && (
              <div className="hairline-subtle grid grid-cols-2 gap-2.5 p-3 text-xs sm:grid-cols-5">
                <div className="col-span-2 sm:col-span-2">
                  <div style={{ color: "var(--ink-muted)" }}>{isId ? "Nama Seri Resmi" : "Official Series Name"}</div>
                  <div className="font-medium break-words">{seriesQuery.data.meta.name}</div>
                </div>
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>{isId ? "Nilai & Tanggal Terakhir" : "Latest Value & Date"}</div>
                  <div className="font-mono-num font-semibold" style={{ color: "var(--accent-phi)" }}>
                    {latestSeriesPoint ? formatNumber(latestSeriesPoint.value, 4) : "—"}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {latestSeriesPoint ? latestSeriesPoint.ts : isId ? "Belum ada data" : "No observations"}
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>{isId ? "Sumber / Frek / Unit" : "Source / Freq / Unit"}</div>
                  <div className="font-mono-num break-words">
                    {seriesQuery.data.meta.primarySource}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {seriesQuery.data.meta.freq} · {seriesQuery.data.meta.unit || "—"}
                  </div>
                </div>
                <div>
                  <div style={{ color: "var(--ink-muted)" }}>Vintage</div>
                  <select
                    value={vintage}
                    onChange={(e) => setVintage(e.target.value)}
                    className="font-mono-num mt-0.5 w-full rounded-[4px] px-1.5 py-0.5 text-xs"
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--ink-primary)"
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
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Line
                        type="monotone"
                        dataKey="value"
                        name={seriesQuery.data.meta?.name ?? provenance.seriesId}
                        stroke="var(--accent-phi)"
                        strokeWidth={2}
                        dot={false}
                       isAnimationActive={false}/>
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                        <th className="py-1.5 pr-2">{isId ? "Tanggal" : "Date"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Nilai" : "Value"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Sumber" : "Source"}</th>
                        <th className="py-1.5">{isId ? "Ditarik" : "Fetched"}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {[...seriesQuery.data.points].reverse().slice(0, 40).map((pt) => (
                        <tr key={`${pt.ts}-${pt.vintageTs}`} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <td className="py-1.5 pr-2">{pt.ts}</td>
                          <td className="py-1.5 pr-2 font-semibold">{formatNumber(pt.value, 4)}</td>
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
