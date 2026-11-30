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
  CartesianGrid
} from "recharts"
import { ArrowRight } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"

const PILLAR_LABELS: Record<string, { id: string; en: string; glossary: string }> = {
  A: { id: "Pilar A · Policy & Curve (20%)", en: "Pillar A · Policy & Curve (20%)", glossary: "pillar_a" },
  B: { id: "Pilar B · Real Yield (20%)", en: "Pillar B · Real Yield (20%)", glossary: "pillar_b" },
  C: { id: "Pilar C · Inflasi vs 2% (15%)", en: "Pillar C · Inflation vs 2% (15%)", glossary: "pillar_c" },
  D: { id: "Pilar D · Growth & Labor (15%)", en: "Pillar D · Growth & Labor (15%)", glossary: "pillar_d" },
  E: { id: "Pilar E · Liquidity (15%)", en: "Pillar E · Liquidity (15%)", glossary: "pillar_e" },
  F: { id: "Pilar F · Credit Stress (15%)", en: "Pillar F · Credit Stress (15%)", glossary: "pillar_f" }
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
    readonly regime?: { readonly value?: number; readonly state?: string }
    readonly pillars?: Record<
      string,
      {
        readonly value?: number | null
        readonly state?: string | null
        readonly ts?: string | null
        readonly lineage?: { readonly z_formula?: string } | null
      }
    >
  } | null

  const pillarBars = useMemo(() => {
    const weights: Record<string, number> = { A: 0.2, B: 0.2, C: 0.15, D: 0.15, E: 0.15, F: 0.15 }
    return ["A", "B", "C", "D", "E", "F"].map((blk) => {
      const row = regime?.pillars?.[blk]
      const z = typeof row?.value === "number" ? row.value : 0
      return {
        block: blk,
        z: Number(z.toFixed(3)),
        contrib: Number((z * (weights[blk] ?? 0.15)).toFixed(3)),
        state: row?.state ?? "N/A",
        formula: row?.lineage?.z_formula ?? ""
      }
    })
  }, [regime])

  const curvePoints = useMemo(() => {
    const curve = macroQuery.data?.curve as {
      readonly series?: readonly {
        readonly series_id?: string
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
      }[]
    } | null
    if (!curve?.series || !Array.isArray(curve.series)) return []
    const labelMap: Record<string, { readonly label: string; readonly order: number }> = {
      "FRED:DGS2": { label: "2Y", order: 1 },
      "FRED:DGS10": { label: "10Y", order: 2 },
      "FRED:DGS30": { label: "30Y", order: 3 },
      "FRED:DFII5": { label: "5Y Real", order: 4 },
      "FRED:DFII10": { label: "10Y Real", order: 5 },
      "FRED:T10YIE": { label: "10Y BE", order: 6 },
      "FRED:T10Y3M": { label: "10Y-3M", order: 7 }
    }
    return curve.series
      .filter((s) => typeof s.latest?.value === "number" && s.series_id)
      .map((s) => {
        const sid = String(s.series_id)
        const meta = labelMap[sid] ?? { label: sid.replace(/^[^:]+:/, ""), order: 99 }
        return {
          seriesId: sid,
          tenor: meta.label,
          value: Number((s.latest?.value ?? 0).toFixed(2)),
          ts: s.latest?.ts ?? "",
          order: meta.order
        }
      })
      .sort((a, b) => a.order - b.order)
  }, [macroQuery.data?.curve])

  const liquiditySeries = useMemo(() => {
    const liq = macroQuery.data?.liquidity as {
      readonly series?: readonly {
        readonly series_id?: string
        readonly unit?: string | null
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
      }[]
    } | null
    return (liq?.series ?? []).filter((s) => typeof s.latest?.value === "number")
  }, [macroQuery.data?.liquidity])

  const volSeries = useMemo(() => {
    const vt = macroQuery.data?.volterm as {
      readonly series?: readonly {
        readonly series_id?: string
        readonly latest?: { readonly ts?: string; readonly value?: number } | null
      }[]
    } | null
    return (vt?.series ?? []).filter((s) => typeof s.latest?.value === "number")
  }, [macroQuery.data?.volterm])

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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={
              isId
                ? `Kombinasi Utama · Regime Score (${formatSigned(regime?.regime?.value, 3)} · ${regime?.regime?.state ?? "—"})`
                : `Main Composite · Regime Score (${formatSigned(regime?.regime?.value, 3)} · ${regime?.regime?.state ?? "—"})`
            }
            stage="MAIN"
            glossaryKey="regime_score"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Grafik batang di bawah memperlihatkan pilar mana yang sedang mendorong pasar ke RISK-ON (hijau) dan mana yang menarik ke RISK-OFF (merah). Klik pilar mana saja untuk mengaudit rumus & data mentahnya (L1→L4)."
                : "Bars show which pillars push toward RISK-ON (green) vs RISK-OFF (red). Click any pillar card to inspect full L1→L4 provenance."
            }
          >
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pillarBars} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" domain={[-2.5, 2.5]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis type="category" dataKey="block" tick={{ fill: "var(--ink-primary)", fontSize: 11 }} width={28} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-strong)",
                      fontSize: 11
                    }}
                  />
                  <ReferenceLine x={0} stroke="var(--border-strong)" />
                  <Bar dataKey="z" radius={[2, 2, 2, 2]}>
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

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Kurva Yield Treasury AS" : "US Treasury Yield Curve"}
            stage="LOCAL"
            glossaryKey="pillar_a"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Kurva menanjak (tenor panjang > tenor pendek) menandakan kondisi normal. Jika tenor pendek lebih tinggi (inverted), pasar sedang mengantisipasi perlambatan."
                : "Upward-sloping curve is healthy; inversion (short yields above long yields) flags tight monetary brakes."
            }
            rawContent={
              <pre
                className="font-mono-num max-h-60 overflow-auto rounded-[4px] p-3 text-[11px]"
                style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
              >
                {JSON.stringify(macroQuery.data?.curve ?? {}, null, 2)}
              </pre>
            }
          >
            {curvePoints.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={curvePoints}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="tenor" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={40} domain={["auto", "auto"]} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-strong)",
                        fontSize: 11
                      }}
                    />
                    <Line type="monotone" dataKey="value" stroke="var(--accent-phi)" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu sinkronisasi kurva yield." : "Awaiting yield curve sync."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      {(liquiditySeries.length > 0 || volSeries.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <FunnelPanel
            title={isId ? "Likuiditas Bersih Fed (WALCL · TGA · RRP)" : "Fed Net Liquidity (WALCL · TGA · RRP)"}
            stage="LOCAL"
            glossaryKey="pillar_e"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Uang beredar riil di sistem = Neraca The Fed (WALCL) dikurangi kas Pemerintah AS (TGA) dan dana parkir (RRP)."
                : "Effective market liquidity = Fed Balance Sheet (WALCL) minus Treasury General Account (TGA) minus Reverse Repo (RRP)."
            }
          >
            <div className="grid grid-cols-3 gap-2">
              {liquiditySeries.map((s) => (
                <button
                  key={s.series_id}
                  type="button"
                  onClick={() => s.series_id && openSeriesProvenance(s.series_id)}
                  className="hairline-subtle p-2.5 text-left transition-opacity hover:opacity-85"
                >
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--accent-phi)" }}>
                    {s.series_id?.replace(/^[^:]+:/, "")}
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold">
                    {s.latest?.value !== undefined ? s.latest.value.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "—"}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {s.latest?.ts ?? "—"}
                  </div>
                </button>
              ))}
            </div>
          </FunnelPanel>

          <FunnelPanel
            title={isId ? "Struktur Term Volatilitas (VIX9D · VIX · VIX3M)" : "Volatility Term Structure (VIX9D · VIX · VIX3M)"}
            stage="LOCAL"
            glossaryKey="pillar_f"
            asOfUtc={macroQuery.data?.asOfUtc}
            beginnerSummary={
              isId
                ? "Normalnya volatilitas jangka pendek lebih rendah dari jangka panjang (contango). Jika VIX9D melonjak di atas VIX/VIX3M (backwardation), pasar sedang panik jangka pendek."
                : "Normally short-dated vol trades below 3-month vol (contango). Backwardation flags acute short-term hedging stress."
            }
          >
            <div className="grid grid-cols-3 gap-2">
              {volSeries.map((s) => (
                <button
                  key={s.series_id}
                  type="button"
                  onClick={() => s.series_id && openSeriesProvenance(s.series_id)}
                  className="hairline-subtle p-2.5 text-left transition-opacity hover:opacity-85"
                >
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--accent-phi)" }}>
                    {s.series_id?.replace(/^[^:]+:/, "")}
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold">
                    {s.latest?.value !== undefined ? s.latest.value.toFixed(2) : "—"}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {s.latest?.ts ?? "—"}
                  </div>
                </button>
              ))}
            </div>
          </FunnelPanel>
        </div>
      )}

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
              <div className="mt-2 font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Kontribusi ke Regime:" : "Regime contribution:"} {formatSigned(p.contrib, 3)}
              </div>
              {p.formula && (
                <div
                  className="mt-2 truncate font-mono-num text-[10px]"
                  style={{ color: "var(--ink-secondary)" }}
                  title={p.formula}
                >
                  {p.formula}
                </div>
              )}
              <button
                type="button"
                onClick={() => openPillarProvenance(p.block)}
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium hover:opacity-80"
                style={{ color: "var(--accent-phi)" }}
              >
                {isId ? "Telusuri Data Asli & Rumus (L1→L4)" : "Inspect Raw Series & Formula (L1→L4)"}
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
            ? "Klik seri mana saja di bawah ini untuk membuka grafik historis lengkap, pilihan vintage (cetakan awal vs revisi), dan tanggal fetch resminya."
            : "Click any series below to open its full historical chart, vintage selector (first-print vs revised), and fetch provenance."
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
              style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
            />
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSeries.slice(0, 90).map((s) => (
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
