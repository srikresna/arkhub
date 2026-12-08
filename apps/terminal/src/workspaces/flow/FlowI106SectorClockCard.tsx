import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { buildSectorClockReceipt } from "@/lib/auditReceiptsI106"
import { useChartPalette, type ChartPalette } from "@/lib/chartPalette"
import { buildWikiUrl } from "@/lib/navigation"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { formatShortChartDate, humanizeFlowToken } from "./flowLabels"

interface SectorClockRow {
  readonly symbol: string; readonly name_en?: string | null; readonly name_id?: string | null
  readonly bucket?: string | null; readonly favored_quadrants?: readonly string[] | null; readonly is_favored_now?: boolean | null
  readonly close?: number | null; readonly ret_1d_pct?: number | null; readonly ret_5d_pct?: number | null
  readonly ret_20d_pct?: number | null; readonly ret_60d_pct?: number | null; readonly rs_20d_vs_spy_pct?: number | null
  readonly rs_ratio?: number | null; readonly rs_momentum?: number | null; readonly rrg_quadrant?: string | null
  readonly as_of?: string | null
}

interface CyclicalDefensiveBlock {
  readonly ratio?: number | null; readonly delta_20d_pct?: number | null; readonly delta_60d_pct?: number | null
  readonly z_252d?: number | null; readonly stance?: string | null
  readonly history?: readonly { readonly ts: string; readonly ratio: number }[] | null
}

interface QuadrantMatrixTopSector {
  readonly symbol?: string | null; readonly ticker?: string | null
  readonly median_rs_20d_pct?: number | null; readonly median_rel_20d_pct?: number | null
  readonly median_20d_rel_pct?: number | null; readonly median_ret_20d_pct?: number | null
  readonly hit_rate_pct?: number | null; readonly outperform_rate_pct?: number | null; readonly win_rate_pct?: number | null
}

interface QuadrantMatrixRow {
  readonly quadrant: string; readonly n_obs?: number | null; readonly n?: number | null
  readonly top_sectors?: readonly QuadrantMatrixTopSector[] | null
}

interface SectorRotationClockBundle {
  readonly as_of?: string | null; readonly calibration_status?: string | null; readonly empirical_note?: string | null
  readonly dalio_quadrant?: string | null; readonly gli_phase?: string | null; readonly clock_alignment_pct?: number | null
  readonly favored_sectors?: readonly string[] | null; readonly cyclical_defensive?: CyclicalDefensiveBlock | null
  readonly sectors?: readonly SectorClockRow[] | null; readonly quadrant_matrix?: readonly QuadrantMatrixRow[] | null
}

interface FlowI106SectorClockCardProps {
  readonly isId: boolean; readonly deepBundles: Record<string, unknown> | null | undefined; readonly asOfUtc?: string | null
}

type BucketFilter = "ALL" | "CYCLICAL" | "DEFENSIVE" | "NEUTRAL"
const QUADRANT_ORDER = ["GOLDILOCKS", "REFLATION", "STAGFLATION", "DEFLATION"] as const
const CSV_HEADERS = [
  "symbol", "name", "bucket", "close", "ret_1d_pct", "ret_5d_pct", "ret_20d_pct",
  "ret_60d_pct", "rs_20d_vs_spy_pct", "rs_ratio", "rs_momentum", "rrg_quadrant", "is_favored_now", "as_of"
] as const

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "-"
  const clean = Math.abs(v) < 0.0005 ? 0 : v
  return `${clean > 0 ? "+" : ""}${clean.toFixed(digits)}${suffix}`
}

const fmtPlain = (v: number | null | undefined, digits = 1, suffix = ""): string =>
  isNum(v) ? `${v.toFixed(digits)}${suffix}` : "-"

const valueTone = (v: number | null | undefined): string =>
  !isNum(v) || Math.abs(v) < 0.0005 ? "var(--ink-secondary)" : v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"

function rrgBadgeVariant(q: string | null | undefined): "profit" | "warn" | "phi" | "loss" | "outline" {
  const s = (q ?? "").toUpperCase()
  return s === "LEADING" ? "profit" : s === "WEAKENING" ? "warn" : s === "IMPROVING" ? "phi" : s === "LAGGING" ? "loss" : "outline"
}
function rrgColor(q: string | null | undefined, palette: ChartPalette): string {
  const s = (q ?? "").toUpperCase()
  return s === "LEADING" ? palette.emerald : s === "WEAKENING" ? palette.amber : s === "IMPROVING" ? palette.blue : s === "LAGGING" ? palette.rose : palette.slate
}
function rrgLabel(q: string | null | undefined, isId: boolean): string {
  const s = (q ?? "").toUpperCase()
  return s === "LEADING" ? (isId ? "Memimpin" : "Leading") : s === "WEAKENING" ? (isId ? "Melemah" : "Weakening") : s === "IMPROVING" ? (isId ? "Membaik" : "Improving") : s === "LAGGING" ? (isId ? "Tertinggal" : "Lagging") : "-"
}
function quadrantLabel(q: string | null | undefined, isId: boolean): string {
  const s = (q ?? "").toUpperCase()
  return s === "GOLDILOCKS" ? "Goldilocks" : s === "REFLATION" ? (isId ? "Reflasi" : "Reflation") : s === "STAGFLATION" ? (isId ? "Stagflasi" : "Stagflation") : s === "DEFLATION" ? (isId ? "Deflasi" : "Deflation") : q ? humanizeFlowToken(q) : "-"
}
function stanceBadgeVariant(stance: string | null | undefined): "profit" | "warn" | "secondary" {
  const s = (stance ?? "").toUpperCase()
  return s.includes("CYCLICAL") ? "profit" : s.includes("DEFENSIVE") ? "warn" : "secondary"
}
function stanceLabel(stance: string | null | undefined, isId: boolean): string {
  const s = (stance ?? "").toUpperCase()
  return s.includes("CYCLICAL") ? (isId ? "Siklikal Unggul" : "Cyclical Lead") : s.includes("DEFENSIVE") ? (isId ? "Defensif Unggul" : "Defensive Lead") : s.includes("NEUTRAL") ? (isId ? "Netral" : "Neutral") : stance ? humanizeFlowToken(stance) : "-"
}
function bucketLabel(bucket: string | null | undefined, isId: boolean): string {
  const s = (bucket ?? "").toUpperCase()
  return s === "CYCLICAL" ? (isId ? "Siklikal" : "Cyclical") : s === "DEFENSIVE" ? (isId ? "Defensif" : "Defensive") : s === "NEUTRAL" ? (isId ? "Netral" : "Neutral") : bucket ? humanizeFlowToken(bucket) : "-"
}

export interface RrgLabelPlacement { readonly dx: number; readonly dy: number; readonly anchor: "start" | "middle" | "end" }

const RRG_CANDIDATES: readonly RrgLabelPlacement[] = [
  { dx: 0, dy: -11, anchor: "middle" }, { dx: 0, dy: 17, anchor: "middle" },
  { dx: 11, dy: 3, anchor: "start" }, { dx: -11, dy: 3, anchor: "end" },
  { dx: 10, dy: -10, anchor: "start" }, { dx: -10, dy: -10, anchor: "end" },
  { dx: 10, dy: 16, anchor: "start" }, { dx: -10, dy: 16, anchor: "end" },
  { dx: 0, dy: -22, anchor: "middle" }, { dx: 0, dy: 28, anchor: "middle" },
  { dx: 16, dy: -18, anchor: "start" }, { dx: -16, dy: -18, anchor: "end" }
]

export function computeRrgLabelOffsets(
  points: readonly { readonly symbol: string; readonly rs_ratio?: number | null; readonly rs_momentum?: number | null; readonly is_favored_now?: boolean | null }[],
  domain: readonly [number, number]
): ReadonlyMap<string, RrgLabelPlacement> {
  const plotW = 360, plotH = 210, span = Math.max(1e-6, domain[1] - domain[0])
  const coords = points
    .filter((p) => isNum(p.rs_ratio) && isNum(p.rs_momentum))
    .map((p) => ({
      symbol: p.symbol,
      favored: Boolean(p.is_favored_now),
      x: (((p.rs_ratio as number) - domain[0]) / span) * plotW,
      y: ((domain[1] - (p.rs_momentum as number)) / span) * plotH
    }))
    .sort((a, b) => Number(b.favored) - Number(a.favored) || a.symbol.localeCompare(b.symbol))
  const placed: { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }[] = []
  const result = new Map<string, RrgLabelPlacement>()
  for (const pt of coords) {
    const w = pt.symbol.length * 6.5 + 6, h = 12
    let best = RRG_CANDIDATES[0], bestCost = Number.POSITIVE_INFINITY
    for (let i = 0; i < RRG_CANDIDATES.length; i += 1) {
      const c = RRG_CANDIDATES[i], lx = pt.x + c.dx, ly = pt.y + c.dy
      const x1 = c.anchor === "start" ? lx : c.anchor === "end" ? lx - w : lx - w / 2
      const x2 = x1 + w, y1 = ly - h + 2, y2 = ly + 2
      let cost = i * 0.5 + (x1 < 4 || x2 > plotW - 4 || y1 < 6 || y2 > plotH - 4 ? 250 : 0)
      for (const b of placed) {
        const ox = Math.max(0, Math.min(x2, b.x2) - Math.max(x1, b.x1))
        const oy = Math.max(0, Math.min(y2, b.y2) - Math.max(y1, b.y1))
        if (ox > 0 && oy > 0) cost += ox * oy * 10 + 100
      }
      for (const o of coords) {
        if (o.symbol === pt.symbol) continue
        const dx = Math.max(x1 - o.x, 0, o.x - x2), dy = Math.max(y1 - o.y, 0, o.y - y2)
        if (dx * dx + dy * dy < 64) cost += 80
      }
      if (cost < bestCost) { bestCost = cost; best = c; if (cost < 1) break }
    }
    const lx = pt.x + best.dx, ly = pt.y + best.dy
    const x1 = best.anchor === "start" ? lx : best.anchor === "end" ? lx - w : lx - w / 2
    placed.push({ x1, y1: ly - h + 2, x2: x1 + w, y2: ly + 2 })
    result.set(pt.symbol, best)
  }
  return result
}

const pickTopSectorMedian = (item: QuadrantMatrixTopSector): number | null =>
  [item.median_rs_20d_pct, item.median_rel_20d_pct, item.median_20d_rel_pct, item.median_ret_20d_pct].find(isNum) ?? null

const pickTopSectorHitRate = (item: QuadrantMatrixTopSector): number | null =>
  [item.hit_rate_pct, item.outperform_rate_pct, item.win_rate_pct].find(isNum) ?? null

function RrgScatterTooltip({
  active,
  payload,
  isId,
  activeQuadrant
}: {
  readonly active?: boolean
  readonly payload?: readonly { readonly payload?: SectorClockRow }[]
  readonly isId: boolean
  readonly activeQuadrant: string | null
}) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload
  if (!row) return null
  const sectorName = isId ? (row.name_id ?? row.name_en ?? row.symbol) : (row.name_en ?? row.symbol)
  return (
    <div
      className="font-mono-num min-w-[190px] space-y-1.5 rounded-[4px] px-2.5 py-2 text-[11px] shadow-lg"
      style={{ background: "var(--bg-surface)", border: "1px solid var(--border-strong)", color: "var(--ink-primary)" }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-1">
        <span className="font-semibold text-foreground">{row.symbol} · {sectorName}</span>
        <Badge variant={rrgBadgeVariant(row.rrg_quadrant)} className="text-[9px]">{rrgLabel(row.rrg_quadrant, isId)}</Badge>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[var(--ink-secondary)]">RS-Ratio / RS-Mom</span>
        <span className="font-semibold">{fmtPlain(row.rs_ratio, 2)} / {fmtPlain(row.rs_momentum, 2)}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[var(--ink-secondary)]">20D RS vs SPY</span>
        <span className="font-semibold" style={{ color: valueTone(row.rs_20d_vs_spy_pct) }}>{fmtSigned(row.rs_20d_vs_spy_pct, 2, "%")}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[var(--ink-secondary)]">{isId ? "Favorit Dalio" : "Dalio Favorability"}</span>
        <span className="font-semibold" style={{ color: row.is_favored_now ? "var(--accent-phi)" : "var(--ink-muted)" }}>
          {row.is_favored_now ? `${isId ? "Unggulan" : "Favored"} (${quadrantLabel(activeQuadrant, isId)})` : isId ? "Non-Unggulan" : "Non-Favored"}
        </span>
      </div>
    </div>
  )
}

export function FlowI106SectorClockCard({ isId, deepBundles, asOfUtc }: FlowI106SectorClockCardProps) {
  const { locale, theme, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>("ALL")

  const clock = (deepBundles?.sector_rotation_clock ?? null) as SectorRotationClockBundle | null
  const sectors = useMemo(() => (Array.isArray(clock?.sectors) ? clock.sectors : []), [clock?.sectors])
  const favoredSet = useMemo(() => new Set((clock?.favored_sectors ?? []).map((s) => s.toUpperCase())), [clock?.favored_sectors])

  const sortedSectors = useMemo(() => {
    const filtered = bucketFilter === "ALL" ? sectors : sectors.filter((s) => (s.bucket ?? "").toUpperCase() === bucketFilter)
    return [...filtered].sort((a, b) => (isNum(b.rs_20d_vs_spy_pct) ? b.rs_20d_vs_spy_pct : -999) - (isNum(a.rs_20d_vs_spy_pct) ? a.rs_20d_vs_spy_pct : -999))
  }, [sectors, bucketFilter])

  const rrgPoints = useMemo(() => sectors.filter((s) => isNum(s.rs_ratio) && isNum(s.rs_momentum)), [sectors])
  const rrgDomain = useMemo<[number, number]>(() => {
    let maxDev = 4
    for (const pt of rrgPoints) {
      if (isNum(pt.rs_ratio)) maxDev = Math.max(maxDev, Math.abs(pt.rs_ratio - 100) + 1)
      if (isNum(pt.rs_momentum)) maxDev = Math.max(maxDev, Math.abs(pt.rs_momentum - 100) + 1)
    }
    const pad = Math.min(12, Math.ceil(maxDev))
    return [100 - pad, 100 + pad]
  }, [rrgPoints])

  const cycDef = clock?.cyclical_defensive ?? null
  const ratioHistory = useMemo(
    () => (Array.isArray(cycDef?.history) ? cycDef.history.filter((p) => typeof p.ts === "string" && isNum(p.ratio)) : []),
    [cycDef?.history]
  )

  const matrixRows = useMemo(() => {
    const byQuad = new Map<string, QuadrantMatrixRow>()
    for (const row of Array.isArray(clock?.quadrant_matrix) ? clock.quadrant_matrix : []) {
      if (row?.quadrant) byQuad.set(row.quadrant.toUpperCase(), row)
    }
    return QUADRANT_ORDER.map((q) => byQuad.get(q) ?? { quadrant: q, n_obs: 0, top_sectors: [] })
  }, [clock?.quadrant_matrix])

  const activeQuad = clock?.dalio_quadrant ? clock.dalio_quadrant.toUpperCase() : null
  const gridStroke = theme === "light" ? "#e4e4e7" : "#27272a"
  const refStroke = theme === "light" ? "#71717a" : "#a1a1aa"
  const stanceUpper = (cycDef?.stance ?? "").toUpperCase()
  const cycStroke = stanceUpper.includes("CYCLICAL") ? palette.emerald : stanceUpper.includes("DEFENSIVE") ? palette.amber : palette.blue
  const cycFill = stanceUpper.includes("CYCLICAL") ? palette.emeraldFill : stanceUpper.includes("DEFENSIVE") ? palette.amberFill : palette.blueFill

  const csvRows = useMemo(
    () =>
      sectors.map((s) => [
        s.symbol, s.name_en ?? "", s.bucket ?? "", s.close ?? "", s.ret_1d_pct ?? "", s.ret_5d_pct ?? "",
        s.ret_20d_pct ?? "", s.ret_60d_pct ?? "", s.rs_20d_vs_spy_pct ?? "", s.rs_ratio ?? "",
        s.rs_momentum ?? "", s.rrg_quadrant ?? "", s.is_favored_now ? "YES" : "NO", s.as_of ?? ""
      ]),
    [sectors]
  )

  const rrgLabelOffsets = useMemo(
    () => computeRrgLabelOffsets(rrgPoints, rrgDomain),
    [rrgPoints, rrgDomain]
  )

  const renderRrgDot = (props: unknown) => {
    const p = props as { cx?: number; cy?: number; payload?: SectorClockRow }
    if (!isNum(p.cx) || !isNum(p.cy) || !p.payload) return <g />
    const row = p.payload, favored = Boolean(row.is_favored_now)
    const offset = rrgLabelOffsets.get(row.symbol) ?? RRG_CANDIDATES[0]
    const lx = p.cx + offset.dx, ly = p.cy + offset.dy
    return (
      <g style={{ cursor: "pointer" }} onClick={() => openSeriesProvenance(`PRICE:${row.symbol}`)}>
        {Math.hypot(offset.dx, offset.dy) > 18 && <line x1={p.cx} y1={p.cy} x2={lx} y2={ly - 3} stroke="var(--border-strong)" strokeWidth={0.8} strokeOpacity={0.75} />}
        {favored && <circle cx={p.cx} cy={p.cy} r={8} fill="none" stroke={palette.gold} strokeWidth={1.75} />}
        <circle cx={p.cx} cy={p.cy} r={5} fill={rrgColor(row.rrg_quadrant, palette)} stroke="var(--bg-surface)" strokeWidth={1.5} />
        <text x={lx} y={ly} textAnchor={offset.anchor} fontSize={10} fontWeight={favored ? 700 : 600} fill="var(--ink-primary)">{row.symbol}</text>
      </g>
    )
  }

  return (
    <FunnelPanel
      title={isId ? "Rotasi Sektor & Investment Clock (11 Sektor GICS)" : "Sector Rotation & Investment Clock (11 GICS Sectors)"}
      stage="LOCAL"
      glossaryKey="sector_rotation_clock"
      wikiHref={buildWikiUrl("/models/macro-frameworks-i106/", locale)}
      asOfUtc={clock?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Peta RRG membandingkan kekuatan relatif (RS-Ratio) dan momentum 20 hari (RS-Momentum) dari 11 ETF sektor GICS terhadap SPY untuk melihat arah rotasi modal pada kuadran makro saat ini. Kerangka ini bersifat Display Only dan menggabungkan pemetaan Investment Clock dengan kekuatan relatif langsung karena studi Stangl dkk. (2009) menunjukkan rotasi siklus murni hanya memberi tambahan return moderat."
          : "The RRG map plots relative strength (RS-Ratio) against 20-day momentum (RS-Momentum) for all 11 GICS sector ETFs versus SPY to track capital rotation in the current macro quadrant. This view is Display Only and pairs Investment Clock regime mapping with live relative strength because Stangl et al. (2009) documented modest net excess returns from pure cycle timing."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="warn">DISPLAY ONLY</Badge>
          {clock && (
            <AuditMathButton
              receipt={buildSectorClockReceipt(clock as unknown as Record<string, unknown>, clock.as_of ?? asOfUtc ?? "")}
            />
          )}
          {sectors.length > 0 && (
            <AuditExportMenu
              title="Sector Rotation & Investment Clock (11 GICS ETFs)"
              formula="JdK Double-WMA: RS-Ratio = clamp(100*WMA10(RS)/WMA20(WMA10(RS)), 90, 110); RS-Momentum = clamp(WMA5(WMA5(100*R_t/R_{t-10})), 90, 110)"
              csvFilename="arkwatch-sector-rotation-clock.csv"
              csvHeaders={CSV_HEADERS}
              csvRows={csvRows}
              seriesIds={["PRICE:SPY", "PRICE:XLK", "PRICE:XLF", "PRICE:XLE", "PRICE:XLP", "PRICE:XLU"]}
            />
          )}
        </div>
      }
    >
      {!clock || sectors.length === 0 ? (
        <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu sinkronisasi data rotasi 11 sektor GICS dan Investment Clock dari server."
            : "Awaiting 11 GICS sector rotation and Investment Clock payload from server pipeline."}
        </div>
      ) : (
        <div className="min-w-0 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn-soft)]/25 px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
            <div className="min-w-0 flex-1 leading-relaxed">
              <strong className="font-mono-num text-[10px] text-[var(--semantic-warn)] uppercase">DISPLAY ONLY:</strong>{" "}
              {isId
                ? "Konteks alokasi sektor (tidak mengubah skor pilar inti). Studi empiris Stangl, Jacobsen & Visaltanachoti (2009) menemukan rotasi sektor berbasis siklus murni hanya menambah sekitar 1,1% hingga 2,3% per tahun bahkan dengan perkiraan sempurna, sehingga konfirmasi RS-Ratio dan rasio Siklikal/Defensif tetap diperlukan."
                : clock.empirical_note ||
                  "Display-only sector allocation context (zero weight in core pillars). Stangl, Jacobsen & Visaltanachoti (2009) found pure business-cycle sector timing adds 1.1% to 2.3%/yr net even under perfect foresight, so combine quadrant priors with live RS-Ratio and Cyclical/Defensive confirmation."}
            </div>
            <GlossaryTerm termKey="sector_rotation_clock" label={isId ? "Metodologi Jam Siklus" : "Clock Methodology"} className="shrink-0 text-[11px]" />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-secondary/55 p-3">
              <div className="text-[10px] text-[var(--ink-muted)]">
                <GlossaryTerm termKey="dalio_quadrant" label={isId ? "Kuadran Dalio & Fase GLI" : "Dalio Quadrant & GLI Phase"} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="phi">{quadrantLabel(clock.dalio_quadrant, isId)}</Badge>
                {clock.gli_phase && <Badge variant="outline">GLI: {humanizeFlowToken(clock.gli_phase)}</Badge>}
              </div>
              <div className="mt-1 text-[10px] text-[var(--ink-muted)]">{isId ? "Rezim makro aktif saat ini" : "Active macro regime context"}</div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/55 p-3">
              <div className="text-[10px] text-[var(--ink-muted)]">
                <GlossaryTerm termKey="sector_rotation_clock" label={isId ? "Keselarasan Jam Siklus" : "Clock Alignment"} />
              </div>
              <div
                className="font-mono-num mt-1 text-lg font-semibold"
                style={{
                  color: !isNum(clock.clock_alignment_pct) ? "var(--ink-muted)" : clock.clock_alignment_pct >= 60 ? "var(--semantic-profit)" : clock.clock_alignment_pct <= 35 ? "var(--semantic-loss)" : "var(--ink-primary)"
                }}
              >
                {fmtPlain(clock.clock_alignment_pct, 0, "%")}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isId ? "Porsi sektor unggulan yang mengungguli SPY" : "Favored sectors leading or outperforming SPY"}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/55 p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] text-[var(--ink-muted)]">{isId ? "Rasio Siklikal / Defensif" : "Cyclical / Defensive Ratio"}</span>
                <Badge variant={stanceBadgeVariant(cycDef?.stance)} className="text-[9px]">{stanceLabel(cycDef?.stance, isId)}</Badge>
              </div>
              <div className="font-mono-num mt-1 text-lg font-semibold text-foreground">{isNum(cycDef?.ratio) ? `${cycDef.ratio.toFixed(3)}x` : "-"}</div>
              <div className="font-mono-num mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--ink-muted)]">
                <span>20D: <strong style={{ color: valueTone(cycDef?.delta_20d_pct) }}>{fmtSigned(cycDef?.delta_20d_pct, 2, "%")}</strong></span>
                <span>Z252: <strong style={{ color: valueTone(cycDef?.z_252d) }}>{fmtSigned(cycDef?.z_252d, 2)}<span className="normal-case">σ</span></strong></span>
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/55 p-3">
              <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                <span>{isId ? "Sektor Unggulan Kuadran" : "Favored Quadrant Sectors"}</span>
                <GlossaryTerm termKey="sector_rotation_clock" label="GICS" />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {(clock.favored_sectors ?? []).length > 0 ? (
                  (clock.favored_sectors ?? []).map((sym) => {
                    const hit = sectors.find((s) => s.symbol.toUpperCase() === sym.toUpperCase())
                    return (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => openSeriesProvenance(`PRICE:${sym}`)}
                        className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/50 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                      >
                        <span>{sym}</span>
                        {hit && isNum(hit.rs_20d_vs_spy_pct) && (
                          <span style={{ color: valueTone(hit.rs_20d_vs_spy_pct) }}>{fmtSigned(hit.rs_20d_vs_spy_pct, 1, "%")}</span>
                        )}
                      </button>
                    )
                  })
                ) : (
                  <span className="text-[11px] text-[var(--ink-muted)]">-</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-12">
            <div className="min-w-0 rounded-[4px] border border-border bg-secondary/35 p-3 xl:col-span-7">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
                    {isId ? "Peta Kuadran RRG (RS-Ratio vs RS-Momentum · SPY = 100)" : "RRG 4-Quadrant Map (RS-Ratio vs RS-Momentum · SPY = 100)"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {isId ? "Lingkaran emas menandakan sektor unggulan kuadran Dalio aktif. Klik titik untuk audit seri harga." : "Gold ring marks favored sectors for the active Dalio quadrant. Click any dot to inspect price provenance."}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[9px]">
                  <Badge variant="profit">{isId ? "Memimpin" : "Leading"}</Badge>
                  <Badge variant="warn">{isId ? "Melemah" : "Weakening"}</Badge>
                  <Badge variant="phi">{isId ? "Membaik" : "Improving"}</Badge>
                  <Badge variant="loss">{isId ? "Tertinggal" : "Lagging"}</Badge>
                </div>
              </div>

              {rrgPoints.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Koordinat RRG belum tersedia." : "RRG coordinates not yet available."}
                </div>
              ) : (
                <div className="relative h-64 w-full min-w-0">
                  <div aria-hidden="true" className="pointer-events-none absolute top-2 left-12 z-10 font-mono-num text-[9px] font-semibold tracking-wider uppercase" style={{ color: palette.blue }}>IMPROVING</div>
                  <div aria-hidden="true" className="pointer-events-none absolute top-2 right-4 z-10 font-mono-num text-[9px] font-semibold tracking-wider uppercase" style={{ color: palette.emerald }}>LEADING</div>
                  <div aria-hidden="true" className="pointer-events-none absolute bottom-8 left-12 z-10 font-mono-num text-[9px] font-semibold tracking-wider uppercase" style={{ color: palette.rose }}>LAGGING</div>
                  <div aria-hidden="true" className="pointer-events-none absolute right-4 bottom-8 z-10 font-mono-num text-[9px] font-semibold tracking-wider uppercase" style={{ color: palette.amber }}>WEAKENING</div>
                  <ResponsiveContainer width="100%" height={256} minWidth={0}>
                    <ScatterChart margin={{ top: 18, right: 16, bottom: 18, left: 0 }}>
                      <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" />
                      <ReferenceArea x1={100} x2={rrgDomain[1]} y1={100} y2={rrgDomain[1]} fill={palette.emeraldFill} fillOpacity={0.35} />
                      <ReferenceArea x1={100} x2={rrgDomain[1]} y1={rrgDomain[0]} y2={100} fill={palette.amberFill} fillOpacity={0.35} />
                      <ReferenceArea x1={rrgDomain[0]} x2={100} y1={100} y2={rrgDomain[1]} fill={palette.blueFill} fillOpacity={0.35} />
                      <ReferenceArea x1={rrgDomain[0]} x2={100} y1={rrgDomain[0]} y2={100} fill={palette.roseFill} fillOpacity={0.35} />
                      <XAxis type="number" dataKey="rs_ratio" domain={rrgDomain} tick={{ fill: palette.slate, fontSize: 10 }} tickFormatter={(v) => Number(v).toFixed(0)} name="RS-Ratio" />
                      <YAxis type="number" dataKey="rs_momentum" domain={rrgDomain} tick={{ fill: palette.slate, fontSize: 10 }} tickFormatter={(v) => Number(v).toFixed(0)} width={36} name="RS-Momentum" />
                      <ReferenceLine x={100} stroke={refStroke} strokeDasharray="4 4" />
                      <ReferenceLine y={100} stroke={refStroke} strokeDasharray="4 4" />
                      <Tooltip cursor={{ strokeDasharray: "3 3", stroke: refStroke }} content={<RrgScatterTooltip isId={isId} activeQuadrant={activeQuad} />} />
                      <Scatter name="GICS Sectors" data={rrgPoints} shape={renderRrgDot} isAnimationActive={false} />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="min-w-0 rounded-[4px] border border-border bg-secondary/35 p-3 xl:col-span-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
                    {isId ? "Tren Rasio Siklikal / Defensif" : "Cyclical / Defensive Ratio Trend"}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    60D: <strong style={{ color: valueTone(cycDef?.delta_60d_pct) }}>{fmtSigned(cycDef?.delta_60d_pct, 2, "%")}</strong> · 20D:{" "}
                    <strong style={{ color: valueTone(cycDef?.delta_20d_pct) }}>{fmtSigned(cycDef?.delta_20d_pct, 2, "%")}</strong>
                  </div>
                </div>
                <Badge variant={stanceBadgeVariant(cycDef?.stance)}>{stanceLabel(cycDef?.stance, isId)}</Badge>
              </div>

              {ratioHistory.length < 2 ? (
                <div className="flex h-64 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Riwayat rasio Siklikal/Defensif belum tersedia." : "Cyclical/Defensive ratio history not yet available."}
                </div>
              ) : (
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height={256} minWidth={0}>
                    <AreaChart data={[...ratioHistory]} margin={{ top: 10, right: 10, left: -12, bottom: 4 }}>
                      <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: palette.slate, fontSize: 10 }} tickFormatter={(v) => formatShortChartDate(String(v))} minTickGap={26} />
                      <YAxis domain={["auto", "auto"]} tick={{ fill: palette.slate, fontSize: 10 }} tickFormatter={(v) => Number(v).toFixed(2)} width={46} />
                      <ReferenceLine y={1} stroke={refStroke} strokeDasharray="4 4" />
                      <Tooltip
                        cursor={RECHARTS_LINE_CURSOR}
                        content={<ChartTooltip labelFormatter={(l) => formatShortChartDate(String(l))} valueFormatter={(v) => `${Number(v).toFixed(3)}x`} />}
                      />
                      <Area type="monotone" dataKey="ratio" name={isId ? "Rasio Siklikal/Defensif" : "Cyclical/Defensive"} stroke={cycStroke} fill={cycFill} strokeWidth={2} dot={false} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                {isId ? `Papan Kinerja & Kekuatan Relatif 11 Sektor GICS (${sortedSectors.length})` : `11 GICS Sector Performance & Relative Strength (${sortedSectors.length})`}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {(["ALL", "CYCLICAL", "DEFENSIVE", "NEUTRAL"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBucketFilter(b)}
                    className="font-mono-num min-h-[30px] cursor-pointer rounded-[4px] border px-2 py-0.5 text-[10px] uppercase transition-colors sm:min-h-6"
                    style={{
                      background: bucketFilter === b ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                      color: bucketFilter === b ? "var(--accent-phi)" : "var(--ink-secondary)",
                      borderColor: bucketFilter === b ? "var(--accent-phi)" : "var(--border-subtle)"
                    }}
                  >
                    {b === "ALL" ? (isId ? "Semua" : "All") : bucketLabel(b, isId)}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-[4px] border border-border">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="px-2.5 py-1.5">{isId ? "Sektor" : "Sector"}</th>
                    <th className="px-2 py-1.5">{isId ? "Kelompok" : "Bucket"}</th>
                    <th className="px-2 py-1.5 text-right">5D</th>
                    <th className="px-2 py-1.5 text-right">20D</th>
                    <th className="px-2 py-1.5 text-right">60D</th>
                    <th className="px-2 py-1.5 text-right">20D RS vs SPY</th>
                    <th className="px-2 py-1.5 text-right">RS-Ratio</th>
                    <th className="px-2 py-1.5 text-right">RS-Mom</th>
                    <th className="px-2 py-1.5">RRG</th>
                    <th className="px-2 py-1.5">{isId ? "Dalio Aktif" : "Active Dalio"}</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-border/60">
                  {sortedSectors.map((row) => {
                    const isFav = Boolean(row.is_favored_now) || favoredSet.has(row.symbol.toUpperCase())
                    return (
                      <tr
                        key={row.symbol}
                        tabIndex={0}
                        onClick={() => openSeriesProvenance(`PRICE:${row.symbol}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            openSeriesProvenance(`PRICE:${row.symbol}`)
                          }
                        }}
                        className="cursor-pointer transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]"
                      >
                        <td className="px-2.5 py-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[var(--accent-phi)]">{row.symbol}</span>
                            <span className="truncate font-sans text-[11px] text-foreground">
                              {isId ? (row.name_id ?? row.name_en ?? row.symbol) : (row.name_en ?? row.symbol)}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-1.5 text-[10px] text-[var(--ink-secondary)]">{bucketLabel(row.bucket, isId)}</td>
                        <td className="px-2 py-1.5 text-right" style={{ color: valueTone(row.ret_5d_pct) }}>{fmtSigned(row.ret_5d_pct, 2, "%")}</td>
                        <td className="px-2 py-1.5 text-right" style={{ color: valueTone(row.ret_20d_pct) }}>{fmtSigned(row.ret_20d_pct, 2, "%")}</td>
                        <td className="px-2 py-1.5 text-right" style={{ color: valueTone(row.ret_60d_pct) }}>{fmtSigned(row.ret_60d_pct, 2, "%")}</td>
                        <td className="px-2 py-1.5 text-right font-semibold" style={{ color: valueTone(row.rs_20d_vs_spy_pct) }}>{fmtSigned(row.rs_20d_vs_spy_pct, 2, "%")}</td>
                        <td className="px-2 py-1.5 text-right text-foreground">{fmtPlain(row.rs_ratio, 2)}</td>
                        <td className="px-2 py-1.5 text-right text-foreground">{fmtPlain(row.rs_momentum, 2)}</td>
                        <td className="px-2 py-1.5"><Badge variant={rrgBadgeVariant(row.rrg_quadrant)}>{rrgLabel(row.rrg_quadrant, isId)}</Badge></td>
                        <td className="px-2 py-1.5">
                          {isFav ? <Badge variant="phi">{isId ? "Unggulan" : "Favored"}</Badge> : <span className="text-[10px] text-[var(--ink-muted)]">-</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                {isId ? "Matriks Historis Kuadran Dalio (Median 20D RS vs SPY & Hit Rate)" : "Empirical Historical Dalio Quadrant Matrix (Median 20D RS vs SPY & Hit Rate)"}
              </span>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId ? "Sampel empiris eksplisit (n observasi)" : "Explicit empirical sample count (n)"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {matrixRows.map((row) => {
                const isActive = activeQuad === row.quadrant.toUpperCase()
                const nObs = isNum(row.n_obs) ? row.n_obs : isNum(row.n) ? row.n : 0
                const topList = Array.isArray(row.top_sectors) ? row.top_sectors.slice(0, 4) : []
                return (
                  <div
                    key={row.quadrant}
                    className="rounded-[4px] border p-2.5"
                    style={{
                      borderColor: isActive ? "var(--accent-phi)" : "var(--border-subtle)",
                      background: isActive ? "var(--accent-phi-soft)" : "var(--bg-subtle)"
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">{quadrantLabel(row.quadrant, isId)}</span>
                        {isActive && <Badge variant="phi" className="text-[9px]">{isId ? "Aktif" : "Active"}</Badge>}
                      </div>
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">n={nObs}</span>
                    </div>
                    {topList.length === 0 ? (
                      <div className="text-[10px] text-[var(--ink-muted)]">{isId ? "Belum ada sampel historis cukup." : "Insufficient historical samples."}</div>
                    ) : (
                      <div className="space-y-1 font-mono-num text-[11px]">
                        {topList.map((item, idx) => {
                          const sym = item.symbol ?? item.ticker ?? `S${idx + 1}`
                          const med = pickTopSectorMedian(item)
                          const hit = pickTopSectorHitRate(item)
                          return (
                            <div key={`${row.quadrant}-${sym}`} className="flex items-center justify-between gap-2 rounded-[3px] bg-card/65 px-2 py-1">
                              <span className="font-semibold text-foreground">{sym}</span>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold" style={{ color: valueTone(med) }}>{fmtSigned(med, 2, "%")}</span>
                                <span className="text-[10px] text-[var(--ink-muted)]">{isNum(hit) ? `${hit.toFixed(0)}%` : "-"}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
