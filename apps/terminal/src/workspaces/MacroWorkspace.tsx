import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  CartesianGrid,
  Legend
} from "recharts"
import { ArrowRight, CheckCircle, WarningCircle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import { buildMasterMacroConclusion, buildPillarConclusion } from "./macro/macroSynthesis"

const PILLAR_LABELS: Record<string, { readonly id: string; readonly en: string; readonly glossary: string }> = {
  A: { id: "Pilar A · Policy & Curve (20%)", en: "Pillar A · Policy & Curve (20%)", glossary: "pillar_a" },
  B: { id: "Pilar B · Real Yield (20%)", en: "Pillar B · Real Yield (20%)", glossary: "pillar_b" },
  C: { id: "Pilar C · Inflasi vs 2% (15%)", en: "Pillar C · Inflation vs 2% (15%)", glossary: "pillar_c" },
  D: { id: "Pilar D · Growth & Labor (15%)", en: "Pillar D · Growth & Labor (15%)", glossary: "pillar_d" },
  E: { id: "Pilar E · Liquidity (15%)", en: "Pillar E · Liquidity (15%)", glossary: "pillar_e" },
  F: { id: "Pilar F · Credit Stress (15%)", en: "Pillar F · Credit Stress (15%)", glossary: "pillar_f" }
}

interface CurveSeriesItem {
  readonly series_id?: string
  readonly latest?: { readonly ts?: string; readonly value?: number } | null
  readonly points?: readonly (readonly [string, number])[]
}

function pointAtOffset(pts: readonly (readonly [string, number])[] | undefined, daysBack: number): number | null {
  if (!pts || pts.length === 0) return null
  const idx = Math.max(0, pts.length - 1 - daysBack)
  const v = pts[idx]?.[1]
  return typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(2)) : null
}

export function MacroWorkspace() {
  const { locale, openPillarProvenance, openSeriesProvenance } = useTerminal()
  const [blockFilter, setBlockFilter] = useState<string>("ALL")
  const [seriesSearch, setSeriesSearch] = useState("")

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const isId = locale === "id"
  const regime = (macroQuery.data?.regime ?? null) as {
    readonly regime?: { readonly value?: number; readonly state?: string; readonly ts?: string }
    readonly pillars?: Record<
      string,
      {
        readonly value?: number | null
        readonly state?: string | null
        readonly ts?: string | null
        readonly lineage?: { readonly z_formula?: string } | null
      }
    >
    readonly history?: readonly {
      readonly ts: string
      readonly regime_score?: number
      readonly pillar_a?: number
      readonly pillar_b?: number
      readonly pillar_c?: number
      readonly pillar_d?: number
      readonly pillar_e?: number
      readonly pillar_f?: number
    }[]
    readonly quadrant?: {
      readonly current?: string
      readonly growth_z?: number | null
      readonly inflation_z?: number | null
      readonly inflation_heat?: number | null
      readonly trail_12m?: readonly {
        readonly ym: string
        readonly ts: string
        readonly growth_z: number
        readonly inflation_heat: number
        readonly quadrant: string
      }[]
    }
    readonly dollar_smile?: {
      readonly latest?: number | null
      readonly latest_ts?: string | null
      readonly history?: readonly { readonly ts: string; readonly value: number }[]
    }
    readonly identity_checks?: readonly {
      readonly id: string
      readonly label: string
      readonly status: string
      readonly value: number
      readonly detail: string
    }[]
  } | null

  const pillarBars = useMemo(() => {
    const weights: Record<string, number> = { A: 0.2, B: 0.2, C: 0.15, D: 0.15, E: 0.15, F: 0.15 }
    return ["A", "B", "C", "D", "E", "F"].map((blk) => {
      const row = regime?.pillars?.[blk]
      const z = typeof row?.value === "number" ? row.value : 0
      const state = row?.state ?? "N/A"
      return {
        block: blk,
        z: Number(z.toFixed(3)),
        contrib: Number((z * (weights[blk] ?? 0.15)).toFixed(3)),
        state,
        formula: row?.lineage?.z_formula ?? "",
        conclusion: buildPillarConclusion(blk, z, state)
      }
    })
  }, [regime])

  const masterConclusion = useMemo(
    () => buildMasterMacroConclusion(regime?.regime?.value, regime?.regime?.state, pillarBars),
    [regime?.regime?.value, regime?.regime?.state, pillarBars]
  )

  const { nominalCurve, realAndSpreads } = useMemo(() => {
    const curve = macroQuery.data?.curve as { readonly series?: readonly CurveSeriesItem[] } | null
    const list = curve?.series ?? []
    const byId = new Map<string, CurveSeriesItem>()
    for (const s of list) {
      if (s.series_id) byId.set(s.series_id, s)
    }
    const nominalSpec: readonly (readonly [string, string])[] = [
      ["FRED:DGS3MO", "3M"],
      ["FRED:DGS2", "2Y"],
      ["FRED:DGS5", "5Y"],
      ["FRED:DGS10", "10Y"],
      ["FRED:DGS30", "30Y"]
    ]
    const nom = nominalSpec
      .map(([sid, tenor]) => {
        const s = byId.get(sid)
        if (!s || typeof s.latest?.value !== "number") return null
        return {
          seriesId: sid,
          tenor,
          today: Number(s.latest.value.toFixed(2)),
          ago1m: pointAtOffset(s.points, 21),
          ago1y: pointAtOffset(s.points, 250),
          ts: s.latest.ts ?? ""
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    const realSpec: readonly (readonly [string, string, string])[] = [
      ["FRED:DFII5", "5Y Real", "TIPS"],
      ["FRED:DFII10", "10Y Real", "TIPS"],
      ["FRED:T10YIE", "10Y Breakeven", "Inflation"],
      ["FRED:T5YIFR", "5Y5Y Fwd Infl", "Inflation"],
      ["FRED:T10Y2Y", "2s10s Spread", "Spread"],
      ["FRED:T10Y3M", "10Y−3M Spread", "Spread"]
    ]
    const real = realSpec
      .map(([sid, label, kind]) => {
        const s = byId.get(sid)
        if (!s || typeof s.latest?.value !== "number") return null
        return {
          seriesId: sid,
          label,
          kind,
          value: Number(s.latest.value.toFixed(2)),
          ts: s.latest.ts ?? ""
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    return { nominalCurve: nom, realAndSpreads: real }
  }, [macroQuery.data?.curve])

  const fedwatchMeetings = useMemo(() => {
    const fw = macroQuery.data?.fedwatch as {
      readonly meetings?: readonly {
        readonly meeting_date: string
        readonly prob_ease: number
        readonly prob_hold: number
        readonly prob_hike: number
        readonly implied_rate?: number | null
      }[]
    } | null
    if (fw?.meetings && fw.meetings.length > 0) {
      return fw.meetings.slice(0, 8).map((m) => ({
        meeting: m.meeting_date.slice(0, 10),
        ease: Number((m.prob_ease > 1 ? m.prob_ease : m.prob_ease * 100).toFixed(1)),
        hold: Number((m.prob_hold > 1 ? m.prob_hold : m.prob_hold * 100).toFixed(1)),
        hike: Number((m.prob_hike > 1 ? m.prob_hike : m.prob_hike * 100).toFixed(1)),
        impliedRate: m.implied_rate
      }))
    }
    const rawCal = macroQuery.data?.raw?.calendar ?? []
    const fwRaw = rawCal.filter((r) => r.subKey.startsWith("fedwatch_snapshots"))
    if (fwRaw.length === 0) return []
    const latestDt = fwRaw[0].recordTs
    const seen = new Set<string>()
    return fwRaw
      .filter((r) => r.recordTs === latestDt)
      .sort((a, b) => a.entityKey.localeCompare(b.entityKey))
      .filter((r) => {
        if (seen.has(r.entityKey)) return false
        seen.add(r.entityKey)
        return true
      })
      .slice(0, 8)
      .map((r) => {
        const p = r.payloadJson
        const e = Number(p.prob_ease ?? 0)
        const h = Number(p.prob_hold ?? 0)
        const k = Number(p.prob_hike ?? 0)
        return {
          meeting: r.entityKey.slice(0, 10),
          ease: Number((e > 1 ? e : e * 100).toFixed(1)),
          hold: Number((h > 1 ? h : h * 100).toFixed(1)),
          hike: Number((k > 1 ? k : k * 100).toFixed(1)),
          impliedRate: typeof p.implied_rate === "number" ? p.implied_rate : null
        }
      })
  }, [macroQuery.data?.fedwatch, macroQuery.data?.raw?.calendar])

  const { liquiditySeries, liquidityHistory } = useMemo(() => {
    const liq = macroQuery.data?.liquidity as {
      readonly series?: readonly {
        readonly series_id?: string
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
        readonly points?: readonly (readonly [string, number])[]
      }[]
      readonly history?: readonly {
        readonly ts: string
        readonly walcl_b: number
        readonly tga_b: number
        readonly rrp_b: number
        readonly net_liquidity_b: number
      }[]
    } | null
    const ser = (liq?.series ?? []).filter((s) => typeof s.latest?.value === "number")
    if (liq?.history && liq.history.length > 0) {
      return { liquiditySeries: ser, liquidityHistory: [...liq.history] }
    }
    const walcl = ser.find((s) => s.series_id === "FRED:WALCL")?.points ?? []
    const tga = ser.find((s) => s.series_id === "FISCAL:TGA_DAILY")?.points ?? []
    const rrp = ser.find((s) => s.series_id === "FRED:RRPONTSYD")?.points ?? []
    const lastTga = tga.length > 0 ? tga[tga.length - 1][1] / 1000 : 0
    const lastRrp = rrp.length > 0 ? rrp[rrp.length - 1][1] : 0
    const derived = walcl.map(([ts, val]) => {
      const wB = Number((val / 1000).toFixed(1))
      return {
        ts,
        walcl_b: wB,
        tga_b: Number(lastTga.toFixed(1)),
        rrp_b: Number(lastRrp.toFixed(1)),
        net_liquidity_b: Number((wB - lastTga - lastRrp).toFixed(1))
      }
    })
    return { liquiditySeries: ser, liquidityHistory: derived }
  }, [macroQuery.data?.liquidity])

  const { volCurve, volRatio } = useMemo(() => {
    const vt = macroQuery.data?.volterm as {
      readonly ratio?: { readonly ratio?: number; readonly state?: string } | null
      readonly series?: readonly {
        readonly series_id?: string
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
      }[]
    } | null
    const order: Record<string, { readonly label: string; readonly idx: number }> = {
      "CBOE:VIX9D": { label: "VIX9D (9d)", idx: 1 },
      "FRED:VIXCLS": { label: "VIX (30d)", idx: 2 },
      "FRED:VXVCLS": { label: "VIX3M (90d)", idx: 3 }
    }
    const pts = (vt?.series ?? [])
      .filter((s) => typeof s.latest?.value === "number" && s.series_id)
      .map((s) => {
        const sid = String(s.series_id)
        const m = order[sid] ?? { label: sid, idx: 9 }
        return {
          seriesId: sid,
          tenor: m.label,
          value: Number((s.latest?.value ?? 0).toFixed(2)),
          ts: s.latest?.ts ?? "",
          idx: m.idx
        }
      })
      .sort((a, b) => a.idx - b.idx)

    const v9 = pts.find((p) => p.seriesId === "CBOE:VIX9D")?.value
    const vx = pts.find((p) => p.seriesId === "FRED:VIXCLS")?.value
    const computedRatio =
      vt?.ratio?.ratio ?? (v9 && vx && vx > 0 ? Number((v9 / vx).toFixed(3)) : null)
    const computedState =
      vt?.ratio?.state ??
      (computedRatio !== null
        ? computedRatio >= 1
          ? "BACKWARDATION"
          : computedRatio < 0.75
            ? "STEEP_CONTANGO"
            : "NORMAL"
        : null)
    return { volCurve: pts, volRatio: { ratio: computedRatio, state: computedState } }
  }, [macroQuery.data?.volterm])

  const quadrantPoints = useMemo(() => {
    const trail = regime?.quadrant?.trail_12m ?? []
    if (trail.length > 0) {
      return trail.map((t) => ({
        label: t.ym,
        x: Number(t.growth_z.toFixed(2)),
        y: Number(t.inflation_heat.toFixed(2)),
        quadrant: t.quadrant
      }))
    }
    const d = pillarBars.find((p) => p.block === "D")?.z ?? 0
    const c = pillarBars.find((p) => p.block === "C")?.z ?? 0
    return [{ label: "Current", x: Number(d.toFixed(2)), y: Number((-c).toFixed(2)), quadrant: "CURRENT" }]
  }, [regime?.quadrant, pillarBars])

  const filteredSeries = useMemo(() => {
    const list = macroQuery.data?.seriesMeta ?? []
    const q = seriesSearch.trim().toLowerCase()
    return list.filter((s) => {
      if (blockFilter !== "ALL" && s.block !== blockFilter) return false
      if (!q) return true
      return s.seriesId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    })
  }, [macroQuery.data?.seriesMeta, blockFilter, seriesSearch])

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? `Kombinasi Utama · Kesimpulan Gabungan 6 Pilar Makro — ${masterConclusion.badgeId}`
            : `Master Synthesis · Combined 6-Pillar Macro Verdict — ${masterConclusion.badgeEn}`
        }
        stage="MAIN"
        glossaryKey="regime_score"
        asOfUtc={macroQuery.data?.asOfUtc}
        beginnerSummary={isId ? masterConclusion.summaryId : masterConclusion.summaryEn}
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="hairline-subtle space-y-1.5 p-3 text-xs lg:col-span-4">
            <div className="font-mono-num text-[10px] font-semibold uppercase" style={{ color: "var(--semantic-profit)" }}>
              ▲ {isId ? "Pilar Penopang (Tailwind)" : "Supporting Pillars (Tailwinds)"}
            </div>
            {masterConclusion.tailwinds.length > 0 ? (
              <ul className="space-y-1 font-mono-num text-[11px]">
                {masterConclusion.tailwinds.map((t) => (
                  <li key={t} style={{ color: "var(--ink-primary)" }}>• {t}</li>
                ))}
              </ul>
            ) : (
              <div style={{ color: "var(--ink-muted)" }}>{isId ? "Belum ada pilar pendorong kuat (> +0.35)." : "No strong positive pillar (> +0.35)."}</div>
            )}
          </div>

          <div className="hairline-subtle space-y-1.5 p-3 text-xs lg:col-span-4">
            <div className="font-mono-num text-[10px] font-semibold uppercase" style={{ color: "var(--semantic-loss)" }}>
              ▼ {isId ? "Pilar Penghambat (Headwind)" : "Dragging Pillars (Headwinds)"}
            </div>
            {masterConclusion.headwinds.length > 0 ? (
              <ul className="space-y-1 font-mono-num text-[11px]">
                {masterConclusion.headwinds.map((h) => (
                  <li key={h} style={{ color: "var(--ink-primary)" }}>• {h}</li>
                ))}
              </ul>
            ) : (
              <div style={{ color: "var(--ink-muted)" }}>{isId ? "Tidak ada pilar penekan berat (< −0.35)." : "No heavy dragging pillar (< −0.35)."}</div>
            )}
          </div>

          <div className="hairline-subtle space-y-1.5 p-3 text-xs lg:col-span-4">
            <div className="font-mono-num text-[10px] font-semibold uppercase" style={{ color: "var(--accent-phi)" }}>
              ◆ {isId ? "Implikasi Praktis Untuk Trader" : "Practical Positioning Implication"}
            </div>
            <p className="leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {isId ? masterConclusion.allocationId : masterConclusion.allocationEn}
            </p>
          </div>
        </div>

        {regime?.identity_checks && regime.identity_checks.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {regime.identity_checks.map((chk) => (
              <div key={chk.id} className="hairline-subtle flex items-start gap-2 p-2.5 text-[11px]">
                {chk.status === "OK" ? (
                  <CheckCircle size={15} className="mt-0.5 shrink-0" style={{ color: "var(--semantic-profit)" }} />
                ) : (
                  <WarningCircle size={15} className="mt-0.5 shrink-0" style={{ color: "var(--semantic-warn)" }} />
                )}
                <div className="min-w-0">
                  <div className="font-semibold">{chk.label}</div>
                  <div className="font-mono-num truncate text-[10px]" style={{ color: "var(--ink-muted)" }} title={chk.detail}>
                    {chk.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </FunnelPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={
              isId
                ? `Kontribusi 6 Pilar · Regime Score (${formatSigned(regime?.regime?.value, 3)} · ${regime?.regime?.state ?? "—"})`
                : `6-Pillar Breakdown · Regime Score (${formatSigned(regime?.regime?.value, 3)} · ${regime?.regime?.state ?? "—"})`
            }
            stage="MAIN"
            glossaryKey="regime_score"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Batang hijau mendorong kondisi RISK-ON, batang merah menarik ke RISK-OFF. Arahkan kursor untuk membaca angka z-score dan kontribusi masing-masing pilar."
                : "Green bars push toward RISK-ON; red bars pull toward RISK-OFF. Hover any bar to inspect exact z-score and contribution."
            }
          >
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pillarBars} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis type="number" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis type="category" dataKey="block" tick={{ fill: "var(--ink-primary)", fontSize: 11 }} width={28} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <ReferenceLine x={0} stroke="var(--border-strong)" />
                  <Bar dataKey="z" name="Pillar Z-Score" fill="#d4b26a" radius={[2, 2, 2, 2]}>
                    {pillarBars.map((entry) => (
                      <Cell
                        key={entry.block}
                        fill={entry.z >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Tren Historis Regime Score (−2 s.d. +2)" : "Historical Regime Score Timeline (−2 to +2)"}
            stage="MAIN"
            glossaryKey="regime_score"
            beginnerSummary={
              isId
                ? "Melihat apakah kompas makro sedang membaik atau memburuk selama berbulan-bulan terakhir — garis putus-putus di +0.5 (RISK-ON) dan −0.5 (RISK-OFF)."
                : "Tracks multi-month regime trajectory across the +0.5 RISK-ON and −0.5 RISK-OFF bands."
            }
          >
            {regime?.history && regime.history.length > 1 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[...regime.history]} margin={{ left: 0, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={28} />
                    <YAxis domain={[-2, 2]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <ReferenceLine y={0.5} stroke="var(--semantic-profit)" strokeDasharray="3 3" />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <ReferenceLine y={-0.5} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                    <Area
                      type="monotone"
                      dataKey="regime_score"
                      name="Regime Score"
                      stroke="#d4b26a"
                      fill="rgba(212, 178, 106, 0.16)"
                      strokeWidth={2}
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Histori regime akan terisi setelah sinkronisasi macro terbaru." : "Regime timeline populates on next macro publish."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Kurva Yield Nominal Treasury AS (Hari Ini vs 1 Bulan vs 1 Tahun)" : "US Treasury Nominal Yield Curve (Today vs 1M vs 1Y)"}
            stage="LOCAL"
            glossaryKey="yield_curve"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Membandingkan kurva bunga obligasi AS murni (3M–30Y) hari ini dengan 1 bulan & 1 tahun lalu. Garis menanjak = normal; tenor pendek lebih tinggi = terbalik (rem ekonomi ketat)."
                : "Compares pure nominal US Treasury yields (3M–30Y) today against 1 month and 1 year ago."
            }
          >
            {macroQuery.isLoading ? (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Memuat data kurva yield..." : "Loading yield curve..."}
              </div>
            ) : macroQuery.isError ? (
              <div className="hairline-subtle flex h-60 flex-col items-center justify-center gap-2 text-xs" style={{ color: "var(--semantic-loss)" }}>
                <span>{isId ? "Gagal memuat kurva yield dari API." : "Failed to load yield curve from API."}</span>
                <button
                  type="button"
                  onClick={() => macroQuery.refetch()}
                  className="rounded-[4px] px-2.5 py-1"
                  style={{ background: "var(--bg-subtle)", color: "var(--ink-primary)" }}
                >
                  {isId ? "Muat ulang" : "Retry"}
                </button>
              </div>
            ) : nominalCurve.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={nominalCurve} margin={{ left: 2, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} domain={["auto", "auto"]} unit="%" />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="today" name={isId ? "Hari Ini (%)" : "Today (%)"} stroke="#d4b26a" strokeWidth={2.4} />
                    <Line type="monotone" dataKey="ago1m" name={isId ? "1 Bulan Lalu (%)" : "1M Ago (%)"} stroke="#60a5fa" strokeWidth={1.6} strokeDasharray="5 3" />
                    <Line type="monotone" dataKey="ago1y" name={isId ? "1 Tahun Lalu (%)" : "1Y Ago (%)"} stroke="#9898a2" strokeWidth={1.4} strokeDasharray="2 3" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Snapshot `curve` belum tersedia di PostgreSQL (jalankan publish-ark --scope macro)." : "Snapshot `curve` is missing in PostgreSQL."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Real Yield (TIPS), Ekspektasi Inflasi (Breakeven) & Spread Kurva" : "Real Yields (TIPS), Breakeven Inflation & Curve Spreads"}
            stage="LOCAL"
            glossaryKey="pillar_b"
            beginnerSummary={
              isId
                ? "Dipisahkan dari kurva nominal agar satuannya jujur: Real Yield tinggi membebani Emas/BTC, Breakeven menunjukkan inflasi yang diperkirakan pasar obligasi, dan Spread < 0 berarti kurva terbalik."
                : "Separated from nominal yields for unit integrity: Real Yields drive Gold/BTC, Breakevens price inflation, and Spreads < 0 signal inversion."
            }
          >
            {realAndSpreads.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={realAndSpreads} margin={{ left: 2, right: 12 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} unit="%" />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Bar dataKey="value" name="Rate / Spread (%)" fill="#60a5fa" radius={[3, 3, 0, 0]}>
                      {realAndSpreads.map((entry) => (
                        <Cell
                          key={entry.seriesId}
                          fill={
                            entry.kind === "Spread"
                              ? entry.value >= 0
                                ? "#34d399"
                                : "#f87171"
                              : entry.kind === "TIPS"
                                ? "#a78bfa"
                                : "#d4b26a"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Belum ada seri TIPS/Breakeven pada snapshot kurva." : "No TIPS/Breakeven series in curve snapshot."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? `Dalio Quadrant 2×2 (${regime?.quadrant?.current ?? "LIVE"}) · Pertumbuhan × Panas Inflasi` : `Dalio 2×2 Quadrant (${regime?.quadrant?.current ?? "LIVE"}) · Growth × Inflation Heat`}
            stage="MAIN"
            glossaryKey="dalio_quadrant"
            beginnerSummary={
              isId
                ? "Kanan-Bawah = GOLDILOCKS (terbaik untuk saham/kripto/emas). Kanan-Atas = REFLATION (komoditas & energi kuat). Kiri-Atas = STAGFLATION (waspada!). Kiri-Bawah = DEFLATION (obligasi aman)."
                : "Bottom-Right = GOLDILOCKS; Top-Right = REFLATION; Top-Left = STAGFLATION; Bottom-Left = DEFLATION."
            }
          >
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ left: 6, right: 16, top: 8, bottom: 8 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis type="number" dataKey="x" name="Growth Z (Pillar D)" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis type="number" dataKey="y" name="Inflation Heat (−Pillar C)" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                  <ReferenceLine x={0} stroke="var(--border-strong)" />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Tooltip
                    cursor={RECHARTS_LINE_CURSOR}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null
                      const d = payload[0]?.payload as (typeof quadrantPoints)[number] | undefined
                      if (!d) return null
                      return (
                        <ChartTooltip
                          active
                          label={`${d.label} · ${d.quadrant}`}
                          payload={[
                            { name: "Growth Z (D)", value: d.x, color: "#34d399" },
                            { name: "Inflation Heat (−C)", value: d.y, color: "#f87171" }
                          ]}
                        />
                      )
                    }}
                  />
                  <Scatter name="12M Trajectory" data={quadrantPoints} fill="#d4b26a" line={{ stroke: "var(--accent-phi)", strokeWidth: 1.5 }} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "CME FedWatch · Probabilitas Suku Bunga Rapat FOMC (%)" : "CME FedWatch · FOMC Rate Probabilities (%)"}
            stage="LOCAL"
            glossaryKey="fedwatch"
            beginnerSummary={
              isId
                ? "Hijau = peluang The Fed memangkas suku bunga (Ease), Abu/Biru = tahan (Hold), Merah = naik (Hike) berdasarkan harga kontrak futures resmi."
                : "Green = Ease (cut) probability, Blue = Hold, Red = Hike implied by Fed Funds Futures."
            }
          >
            {fedwatchMeetings.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fedwatchMeetings} margin={{ left: 0, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="meeting" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="ease" name="Ease / Cut (%)" stackId="fw" fill="#34d399" />
                    <Bar dataKey="hold" name="Hold (%)" stackId="fw" fill="#60a5fa" />
                    <Bar dataKey="hike" name="Hike (%)" stackId="fw" fill="#f87171" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu snapshot FedWatch terbaru." : "Awaiting FedWatch snapshot."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? "Likuiditas Bersih The Fed (WALCL − TGA − RRP · Miliar USD)" : "Fed Net Liquidity (WALCL − TGA − RRP · $B)"}
            stage="LOCAL"
            glossaryKey="pillar_e"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Garis emas adalah uang bersih yang benar-benar mengalir ke pasar (Neraca Fed dikurangi kas Departemen Keuangan TGA dan dana parkir RRP). Klik angka di bawah untuk histori tiap komponen."
                : "Gold line tracks effective market liquidity (Fed Balance Sheet minus Treasury TGA minus Reverse Repo)."
            }
          >
            {liquidityHistory.length > 1 && (
              <div className="mb-3 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={liquidityHistory} margin={{ left: 4, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="net_liquidity_b" name="Net Liquidity ($B)" stroke="#d4b26a" fill="rgba(212, 178, 106, 0.16)" strokeWidth={2} />
                    <Line type="monotone" dataKey="walcl_b" name="Fed WALCL ($B)" stroke="#60a5fa" strokeWidth={1.4} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              {liquiditySeries.map((s) => (
                <button
                  key={s.series_id}
                  type="button"
                  onClick={() => s.series_id && openSeriesProvenance(s.series_id)}
                  className="hairline-subtle p-2 text-left transition-opacity hover:opacity-85"
                >
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--accent-phi)" }}>
                    {s.series_id?.replace(/^[^:]+:/, "")}
                  </div>
                  <div className="font-mono-num mt-0.5 text-sm font-semibold">
                    {s.latest?.value !== undefined ? s.latest.value.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {s.latest?.ts ?? "—"}
                  </div>
                </button>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={
              isId
                ? `Struktur Term Volatilitas (VIX9D · VIX · VIX3M)${volRatio.ratio !== null ? ` · Rasio ${volRatio.ratio}` : ""}`
                : `Volatility Term Structure (VIX9D · VIX · VIX3M)${volRatio.ratio !== null ? ` · Ratio ${volRatio.ratio}` : ""}`
            }
            stage="LOCAL"
            glossaryKey="pillar_f"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Kurva menanjak (VIX9D < VIX < VIX3M = Contango) berarti pasar tenang. Jika VIX9D melompat di atas VIX (Backwardation, rasio ≥ 1.0), terjadi kepanikan jangka pendek."
                : "Upward slope (Contango) signals calm hedging; inversion (VIX9D ≥ VIX, Backwardation) flags acute panic."
            }
            headerRight={
              volRatio.state ? (
                <span
                  className="font-mono-num rounded-[3px] px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    background: "var(--bg-subtle)",
                    color: volRatio.state === "BACKWARDATION" ? "var(--semantic-loss)" : "var(--semantic-profit)"
                  }}
                >
                  {volRatio.state}
                </span>
              ) : undefined
            }
          >
            {volCurve.length > 0 ? (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={volCurve} margin={{ left: 2, right: 14 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Line type="monotone" dataKey="value" name="Implied Vol" stroke="#f87171" strokeWidth={2.4} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-52 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu seri VIX term structure." : "Awaiting VIX term structure."}
              </div>
            )}
            <div className="mt-2 grid grid-cols-3 gap-2">
              {volCurve.map((v) => (
                <button
                  key={v.seriesId}
                  type="button"
                  onClick={() => openSeriesProvenance(v.seriesId)}
                  className="hairline-subtle p-2 text-left text-xs hover:opacity-85"
                >
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--accent-phi)" }}>{v.tenor}</div>
                  <div className="font-mono-num font-semibold">{v.value.toFixed(2)}</div>
                </button>
              ))}
            </div>
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pillarBars.map((p) => {
          const meta = PILLAR_LABELS[p.block]
          const zColor = p.z >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
          return (
            <FunnelPanel
              key={p.block}
              title={isId ? meta.id : meta.en}
              stage="LOCAL"
              glossaryKey={meta.glossary}
              provenanceBlock={p.block}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-mono-num text-2xl font-semibold" style={{ color: zColor }}>
                  {formatSigned(p.z, 3)}
                </span>
                <span
                  className="font-mono-num rounded-[2px] px-2 py-0.5 text-[11px] font-semibold"
                  style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
                >
                  {p.state}
                </span>
              </div>
              <div className="mt-1.5 font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Kontribusi ke Regime:" : "Regime contribution:"} {formatSigned(p.contrib, 3)}
              </div>
              <div className="hairline-subtle mt-2.5 space-y-1 p-2.5 text-xs leading-relaxed">
                <div style={{ color: "var(--ink-primary)" }}>
                  <strong>{isId ? "Kesimpulan: " : "Takeaway: "}</strong>
                  {isId ? p.conclusion.verdictId : p.conclusion.verdictEn}
                </div>
                <div className="text-[11px]" style={{ color: "var(--accent-phi)" }}>
                  {isId ? "Dampak aset: " : "Asset impact: "}
                  {isId ? p.conclusion.impactId : p.conclusion.impactEn}
                </div>
              </div>
              {p.formula && (
                <div
                  className="mt-2 truncate font-mono-num text-[10px]"
                  style={{ color: "var(--ink-muted)" }}
                  title={p.formula}
                >
                  {p.formula}
                </div>
              )}
              <button
                type="button"
                onClick={() => openPillarProvenance(p.block)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium hover:opacity-80"
                style={{ color: "var(--accent-phi)" }}
              >
                {isId ? "Telusuri Data Asli & Penjelasan L1→L4" : "Inspect Raw Series & L1→L4 Guide"}
                <ArrowRight size={12} />
              </button>
            </FunnelPanel>
          )
        })}
      </div>

      <FunnelPanel
        title={
          isId
            ? `Lapisan 1 Corong · Seluruh Seri Makro Asli (${filteredSeries.length} seri)`
            : `Funnel Stage 1 · Complete Raw Macro Series Directory (${filteredSeries.length} series)`
        }
        stage="RAW"
        beginnerSummary={
          isId
            ? "Klik seri mana saja di bawah ini untuk membuka grafik historis lengkap, penjelasan artinya dari nol, pilihan vintage (cetakan awal vs revisi), dan tanggal fetch resminya."
            : "Click any series below to open its full historical chart, plain-English meaning, vintage selector, and fetch provenance."
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            {["ALL", "A", "B", "C", "D", "E", "F"].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBlockFilter(b)}
                className="font-mono-num rounded-[4px] px-2 py-0.5 text-[11px]"
                style={{
                  background: blockFilter === b ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                  color: blockFilter === b ? "var(--accent-phi)" : "var(--ink-secondary)"
                }}
              >
                {b}
              </button>
            ))}
            <input
              value={seriesSearch}
              onChange={(e) => setSeriesSearch(e.target.value)}
              placeholder={isId ? "Filter seri..." : "Filter series..."}
              className="rounded-[4px] px-2 py-0.5 text-xs outline-none"
              style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", color: "var(--ink-primary)" }}
            />
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSeries.slice(0, 120).map((s) => (
            <button
              key={s.seriesId}
              type="button"
              onClick={() => openSeriesProvenance(s.seriesId)}
              className="hairline-subtle flex items-center justify-between p-2.5 text-left text-xs transition-opacity hover:opacity-85"
            >
              <div className="min-w-0">
                <div className="font-mono-num truncate font-semibold" style={{ color: "var(--accent-phi)" }}>
                  {s.seriesId}
                </div>
                <div className="truncate text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  {s.name}
                </div>
              </div>
              <span className="font-mono-num ml-2 shrink-0 text-[10px]" style={{ color: "var(--ink-muted)" }}>
                [{s.block}] {s.freq}
              </span>
            </button>
          ))}
        </div>
      </FunnelPanel>
    </div>
  )
}
