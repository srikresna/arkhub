import { useMemo, useState } from "react"
import { ArrowRight } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { buildDollarSmileReceipt } from "@/lib/auditReceiptsI106"
import { useChartPalette } from "@/lib/chartPalette"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"

interface DollarSmileBenchmark {
  readonly series_id?: string | null
  readonly value?: number | null
  readonly delta_20d?: number | null
  readonly delta_20d_pct?: number | null
  readonly as_of?: string | null
}

interface DollarSmileComponentLeg {
  readonly id?: string | null
  readonly series_id?: string | null
  readonly label?: string | null
  readonly label_en?: string | null
  readonly label_id?: string | null
  readonly name?: string | null
  readonly value?: number | null
  readonly unit?: string | null
  readonly z_252d?: number | null
  readonly z_score?: number | null
  readonly z?: number | null
  readonly as_of?: string | null
}

interface DollarSmileTrailPoint {
  readonly ts: string
  readonly x?: number | null
  readonly y?: number | null
  readonly regime?: string | null
  readonly broad_usd?: number | null
}

interface DollarSmilePlaybookItem {
  readonly asset_group_en?: string | null
  readonly asset_group_id?: string | null
  readonly bias?: string | null
  readonly note_en?: string | null
  readonly note_id?: string | null
}

interface DollarSmilePayload {
  readonly as_of?: string | null
  readonly calibration_status?: string | null
  readonly regime?: string | null
  readonly regime_label_en?: string | null
  readonly regime_label_id?: string | null
  readonly x_us_exceptionalism_z?: number | null
  readonly y_global_stress_z?: number | null
  readonly smile_position?: number | null
  readonly smile_usd_bias?: string | null
  readonly broad_usd?: DollarSmileBenchmark | null
  readonly dxy?: DollarSmileBenchmark | null
  readonly components?: {
    readonly exceptionalism?: readonly DollarSmileComponentLeg[] | null
    readonly stress?: readonly DollarSmileComponentLeg[] | null
  } | null
  readonly trail?: readonly DollarSmileTrailPoint[] | null
  readonly cross_asset_playbook?: readonly DollarSmilePlaybookItem[] | null
}

export interface MacroI106DollarSmileCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly compact?: boolean
}

const SVG_W = 640
const SVG_H = 230
const PAD_L = 42
const PAD_R = 22
const PAD_T = 30
const PAD_B = 34
const PLOT_W = SVG_W - PAD_L - PAD_R
const PLOT_H = SVG_H - PAD_T - PAD_B
const DOMAIN_MIN = -2.5
const DOMAIN_MAX = 2.5
const TROUGH_CENTER = -0.075

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function scrubProse(raw: string | null | undefined): string {
  if (!raw) return ""
  return raw.split("\u2014").join(", ").replace(/\s+/g, " ").trim()
}

function posToSvgX(pos: number): number {
  return PAD_L + ((clamp(pos, DOMAIN_MIN, DOMAIN_MAX) - DOMAIN_MIN) / (DOMAIN_MAX - DOMAIN_MIN)) * PLOT_W
}

function posToSmileY(pos: number): number {
  const norm = Math.min(1, Math.pow((clamp(pos, DOMAIN_MIN, DOMAIN_MAX) - TROUGH_CENTER) / 2.42, 2))
  const bottomY = PAD_T + PLOT_H - 18
  return bottomY - norm * (bottomY - (PAD_T + 26))
}

function deriveTrailPos(pt: { readonly x?: number | null; readonly y?: number | null; readonly regime?: string | null }): number {
  const r = (pt.regime ?? "").toUpperCase()
  const x = isNum(pt.x) ? pt.x : 0
  const y = isNum(pt.y) ? pt.y : 0
  if (r === "LEFT_WING_SAFE_HAVEN" || y >= 0.75) return -Math.min(2.5, 0.75 + Math.max(0, y))
  if (r === "RIGHT_WING_US_EXCEPTIONALISM" || x > 0.35) return Math.min(2.5, Math.max(0.36, x))
  return clamp(x, -0.5, 0.35)
}

function buildSmileCurvePath(): string {
  const cmds: string[] = []
  for (let i = 0; i <= 64; i += 1) {
    const p = DOMAIN_MIN + ((DOMAIN_MAX - DOMAIN_MIN) * i) / 64
    cmds.push(`${i === 0 ? "M" : "L"}${posToSvgX(p).toFixed(1)},${posToSmileY(p).toFixed(1)}`)
  }
  return cmds.join(" ")
}

function humanizeRegime(
  regime: string | null | undefined,
  labelEn: string | null | undefined,
  labelId: string | null | undefined,
  isId: boolean
): string {
  const backendLabel = scrubProse(isId ? labelId : labelEn)
  if (backendLabel) return backendLabel
  const up = (regime ?? "").toUpperCase()
  if (up === "LEFT_WING_SAFE_HAVEN") return isId ? "Sayap Kiri · Safe Haven & Tekanan USD" : "Left Wing · Safe Haven & USD Squeeze"
  if (up === "RIGHT_WING_US_EXCEPTIONALISM") return isId ? "Sayap Kanan · Keunggulan Pertumbuhan AS" : "Right Wing · US Growth Exceptionalism"
  if (up === "TROUGH_GLOBAL_RECOVERY") return isId ? "Tengah · Pemulihan Global Merata" : "Trough · Synchronized Global Recovery"
  return isId ? "Menunggu Klasifikasi" : "Awaiting Regime"
}

function regimeVariant(regime: string | null | undefined): "loss" | "profit" | "phi" | "secondary" {
  const up = (regime ?? "").toUpperCase()
  if (up === "LEFT_WING_SAFE_HAVEN") return "loss"
  if (up === "TROUGH_GLOBAL_RECOVERY") return "profit"
  if (up === "RIGHT_WING_US_EXCEPTIONALISM") return "phi"
  return "secondary"
}

function humanizeUsdBias(
  bias: string | null | undefined,
  isId: boolean
): { readonly label: string; readonly variant: "loss" | "profit" | "phi" | "secondary" } {
  const up = (bias ?? "").toUpperCase()
  if (up === "USD_BULLISH_STRESS") return { label: isId ? "USD Menguat (Safe Haven)" : "USD Bullish (Stress)", variant: "loss" }
  if (up === "USD_BEARISH_RECOVERY") return { label: isId ? "USD Melemah (Pemulihan)" : "USD Soft (Recovery)", variant: "profit" }
  if (up === "USD_BULLISH_GROWTH") return { label: isId ? "USD Menguat (Keunggulan AS)" : "USD Bullish (US Growth)", variant: "phi" }
  return { label: isId ? "Bias USD Netral" : "USD Neutral", variant: "secondary" }
}

function humanizePlaybookBias(
  bias: string | null | undefined,
  isId: boolean
): { readonly label: string; readonly variant: "profit" | "loss" | "warn" | "secondary" } {
  const up = (bias ?? "").toUpperCase()
  if (up === "SUPPORTIVE" || up === "BULLISH" || up === "TAILWIND" || up === "POSITIVE") {
    return { label: isId ? "Mendukung" : "Supportive", variant: "profit" }
  }
  if (up === "HEADWIND" || up === "BEARISH" || up === "NEGATIVE") {
    return { label: isId ? "Menekan" : "Headwind", variant: "loss" }
  }
  if (up === "MIXED") {
    return { label: isId ? "Campuran" : "Mixed", variant: "warn" }
  }
  return { label: isId ? "Netral" : "Neutral", variant: "secondary" }
}

function resolveLegZ(leg: DollarSmileComponentLeg): number | null {
  if (isNum(leg.z_252d)) return leg.z_252d
  if (isNum(leg.z_score)) return leg.z_score
  if (isNum(leg.z)) return leg.z
  return null
}

function fmtSignedZ(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  const rounded = Math.abs(v) < 0.005 ? 0 : v
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)}`
}

function fmtLegValue(value: number | null | undefined, unit: string | null | undefined): string {
  if (!isNum(value)) return "—"
  const u = (unit ?? "").trim()
  const digits = u === "bp" || u === "bps" || Math.abs(value) >= 100 ? 1 : 2
  return u ? `${value.toFixed(digits)} ${u}` : value.toFixed(digits)
}

function legZColor(z: number | null | undefined, kind: "stress" | "exceptionalism"): string {
  if (!isNum(z) || Math.abs(z) < 0.2) return "var(--ink-secondary)"
  if (kind === "stress") {
    return z >= 0.75 ? "var(--semantic-loss)" : z <= -0.5 ? "var(--semantic-profit)" : "var(--semantic-warn)"
  }
  return z >= 0.35 ? "var(--accent-phi)" : z <= -0.35 ? "var(--semantic-profit)" : "var(--ink-secondary)"
}

export function MacroI106DollarSmileCard({
  isId,
  deepBundles,
  asOfUtc,
  compact = false
}: MacroI106DollarSmileCardProps) {
  const { theme, locale, openSeriesProvenance, setPage } = useTerminal()
  const palette = useChartPalette(theme)
  const [selectedTrailIdx, setSelectedTrailIdx] = useState<number | null>(null)

  const rawSmile = (deepBundles?.dollar_smile ?? null) as Record<string, unknown> | null
  const smile = rawSmile as DollarSmilePayload | null
  const resolvedAsOf = smile?.as_of ?? asOfUtc ?? null

  const stressLegs = useMemo(
    () => (Array.isArray(smile?.components?.stress) ? smile.components.stress : []),
    [smile?.components?.stress]
  )
  const excLegs = useMemo(
    () => (Array.isArray(smile?.components?.exceptionalism) ? smile.components.exceptionalism : []),
    [smile?.components?.exceptionalism]
  )
  const trailPoints = useMemo(() => {
    const raw = Array.isArray(smile?.trail) ? smile.trail : []
    return raw.map((pt) => {
      const pos = deriveTrailPos(pt)
      return {
        ts: pt.ts,
        x: isNum(pt.x) ? pt.x : null,
        y: isNum(pt.y) ? pt.y : null,
        regime: pt.regime ?? null,
        broadUsd: isNum(pt.broad_usd) ? pt.broad_usd : null,
        pos,
        svgX: posToSvgX(pos),
        svgY: posToSmileY(pos)
      }
    })
  }, [smile?.trail])
  const playbook = useMemo(
    () => (Array.isArray(smile?.cross_asset_playbook) ? smile.cross_asset_playbook : []),
    [smile?.cross_asset_playbook]
  )

  const livePos = useMemo(() => {
    if (!smile) return 0
    if (isNum(smile.smile_position)) return clamp(smile.smile_position, DOMAIN_MIN, DOMAIN_MAX)
    return deriveTrailPos({ x: smile.x_us_exceptionalism_z, y: smile.y_global_stress_z, regime: smile.regime })
  }, [smile])

  const liveSvgX = posToSvgX(livePos)
  const liveSvgY = posToSmileY(livePos)
  const curvePath = useMemo(() => buildSmileCurvePath(), [])
  const receipt = useMemo(
    () => (rawSmile ? buildDollarSmileReceipt(rawSmile, resolvedAsOf ?? "—") : null),
    [rawSmile, resolvedAsOf]
  )

  const csvRows = useMemo(() => {
    const rows: (string | number | null | undefined)[][] = []
    for (const leg of stressLegs) {
      rows.push(["stress_component", leg.as_of ?? resolvedAsOf, leg.series_id ?? leg.id ?? "", scrubProse(leg.label_en ?? leg.label ?? leg.name ?? ""), leg.value ?? null, resolveLegZ(leg), smile?.regime ?? ""])
    }
    for (const leg of excLegs) {
      rows.push(["exceptionalism_component", leg.as_of ?? resolvedAsOf, leg.series_id ?? leg.id ?? "", scrubProse(leg.label_en ?? leg.label ?? leg.name ?? ""), leg.value ?? null, resolveLegZ(leg), smile?.regime ?? ""])
    }
    for (const pt of trailPoints) {
      rows.push(["trail", pt.ts, "FRED:DTWEXBGS", `X=${fmtSignedZ(pt.x)} Y=${fmtSignedZ(pt.y)}`, pt.broadUsd, Number(pt.pos.toFixed(3)), pt.regime ?? ""])
    }
    return rows
  }, [excLegs, resolvedAsOf, smile?.regime, stressLegs, trailPoints])

  const exportSeriesIds = useMemo(() => {
    const ids = new Set<string>(["FRED:DTWEXBGS", "PRICE:DXY", "OFR:FSI_TOTAL", "FRED:VIXCLS", "FRED:BAMLH0A0HYM2"])
    for (const leg of [...stressLegs, ...excLegs]) {
      if (leg.series_id) ids.add(leg.series_id)
    }
    return Array.from(ids)
  }, [excLegs, stressLegs])

  const regimeLabel = humanizeRegime(smile?.regime, smile?.regime_label_en, smile?.regime_label_id, isId)
  const usdBias = humanizeUsdBias(smile?.smile_usd_bias, isId)
  const activeColor =
    smile?.regime === "LEFT_WING_SAFE_HAVEN"
      ? palette.rose
      : smile?.regime === "TROUGH_GLOBAL_RECOVERY"
        ? palette.emerald
        : palette.blue

  const leftWingEndX = posToSvgX(-0.5)
  const rightWingStartX = posToSvgX(0.35)
  const calloutX = clamp(liveSvgX, PAD_L + 74, PAD_L + PLOT_W - 74)
  const calloutY = liveSvgY < PAD_T + 52 ? liveSvgY + 18 : liveSvgY - 40
  const selectedTrail = selectedTrailIdx !== null ? (trailPoints[selectedTrailIdx] ?? null) : null
  const trailPolyline = trailPoints.map((pt) => `${pt.svgX.toFixed(1)},${pt.svgY.toFixed(1)}`).join(" ")

  const svgAriaLabel = isId
    ? `Grafik Kurva Dollar Smile. Rezim aktif: ${regimeLabel}. Posisi X Keunggulan AS ${fmtSignedZ(smile?.x_us_exceptionalism_z)} sigma, Y Tekanan Global ${fmtSignedZ(smile?.y_global_stress_z)} sigma.`
    : `Dollar Smile curve chart. Active regime: ${regimeLabel}. X US Exceptionalism ${fmtSignedZ(smile?.x_us_exceptionalism_z)} sigma, Y Global Stress ${fmtSignedZ(smile?.y_global_stress_z)} sigma.`

  const renderFactorList = (heading: string, legs: readonly DollarSmileComponentLeg[], kind: "stress" | "exceptionalism") => (
    <div className="min-w-0 rounded-[6px] border border-border bg-secondary/25 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
          {heading}
        </span>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {legs.length} {isId ? "faktor" : "factors"}
        </span>
      </div>
      {legs.length === 0 ? (
        <div className="rounded-[4px] border border-border/60 bg-card/60 p-3 text-center text-[11px] text-[var(--ink-muted)]">
          {isId ? "Menunggu data komponen." : "Awaiting component series."}
        </div>
      ) : (
        <div className="space-y-1.5">
          {legs.map((leg, idx) => {
            const zVal = resolveLegZ(leg)
            const label = scrubProse((isId ? leg.label_id : leg.label_en) ?? leg.label ?? leg.name ?? leg.series_id ?? leg.id ?? `Factor ${idx + 1}`)
            const sid = leg.series_id ?? null
            const zBarPct = zVal !== null ? clamp((Math.abs(zVal) / 3) * 50, 0, 50) : 0
            const zColor = legZColor(zVal, kind)
            const body = (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-medium text-foreground">{label}</span>
                  <span className="font-mono-num shrink-0 text-[11px] font-semibold" style={{ color: zColor }}>
                    {fmtSignedZ(zVal)}
                    {zVal !== null ? <span className="normal-case">σ</span> : ""}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                  <span className="font-mono-num">{fmtLegValue(leg.value, leg.unit)}</span>
                  <span className="font-mono-num truncate">
                    {leg.as_of ? leg.as_of.slice(0, 10) : "—"}
                    {sid ? ` · ${sid}` : ""}
                  </span>
                </div>
                <div className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[var(--border-strong)]" />
                  {zVal !== null && zVal !== 0 && (
                    <div
                      className="absolute top-0 bottom-0 rounded-full"
                      style={{ background: zColor, left: zVal >= 0 ? "50%" : `${50 - zBarPct}%`, width: `${zBarPct}%` }}
                    />
                  )}
                </div>
              </>
            )
            return sid ? (
              <button
                key={`${sid}-${idx}`}
                type="button"
                onClick={() => openSeriesProvenance(sid)}
                className="block w-full cursor-pointer rounded-[4px] border border-border/70 bg-card p-2 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
              >
                {body}
              </button>
            ) : (
              <div key={`${label}-${idx}`} className="rounded-[4px] border border-border/70 bg-card p-2 text-left">
                {body}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  return (
    <FunnelPanel
      className="min-w-0 max-w-full"
      title={isId ? "Teori Dollar Smile · Faktor Risiko Global & Keunggulan AS" : "Dollar Smile Theory · Global Risk Factor & US Exceptionalism"}
      stage="MAIN"
      glossaryKey="dollar_smile_theory"
      wikiHref={buildWikiUrl("/models/macro-frameworks-i106/", locale)}
      asOfUtc={resolvedAsOf}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">DISPLAY ONLY</Badge>
          {receipt && <AuditMathButton receipt={receipt} />}
          {smile && (
            <AuditExportMenu
              title="Dollar Smile Theory"
              formula="X = mean(Z_1008d(US_2Y, ESI), Z_1460d(Policy), Z_60m(CLI)); Y = mean(Z_1008d(OFR_FSI, VIX, MOVE, HY_OAS, -XCCY_3M)) with abs stress floors (FSI>=0, VIX>=20, MOVE>=110)"
              csvFilename="arkwatch-dollar-smile.csv"
              csvHeaders={["section", "as_of", "series_id", "detail", "value", "z_or_position", "regime"]}
              csvRows={csvRows}
              seriesIds={exportSeriesIds}
            />
          )}
          {compact && (
            <button
              type="button"
              onClick={() => setPage("macro_rates")}
              className="font-mono-num inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-secondary px-2 py-0.5 text-[10px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>{isId ? "Faktor Lengkap" : "Full Factors"}</span>
              <ArrowRight size={11} />
            </button>
          )}
        </div>
      }
      beginnerSummary={
        isId
          ? "Kerangka Dollar Smile memetakan penguatan USD dari dua sisi berbeda: tekanan pendanaan global di sayap kiri atau keunggulan pertumbuhan dan imbal hasil AS di sayap kanan. Saat ekonomi global pulih merata tanpa tekanan likuiditas, USD cenderung melemah di bagian tengah kurva."
          : "The Dollar Smile maps USD strength across two distinct regimes: global funding stress on the left wing or US growth and rate outperformance on the right wing. When global growth recovers broadly without liquidity stress, the USD tends to soften in the trough."
      }
    >
      {!smile ? (
        <div className="hairline-subtle flex h-40 items-center justify-center p-4 text-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu snapshot model Dollar Smile terbaru." : "Awaiting latest Dollar Smile snapshot."}
        </div>
      ) : (
        <div className="min-w-0 max-w-full space-y-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
              <Badge variant={regimeVariant(smile.regime)} className="max-w-full whitespace-normal text-left leading-snug">
                {regimeLabel}
              </Badge>
              <Badge variant={usdBias.variant} className="max-w-full whitespace-normal text-left leading-snug">
                {usdBias.label}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
              <GlossaryTerm termKey="dollar_smile_theory" label={isId ? "Teori Dollar Smile" : "Dollar Smile Theory"} className="text-[11px]" />
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                Stephen Jen (2001/2005) · Avdjiev, Du, Koch &amp; Shin (2016/2019, BIS WP 592/695)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "X · Keunggulan AS Z" : "X · US Exceptionalism Z"}
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold" style={{ color: legZColor(smile.x_us_exceptionalism_z, "exceptionalism") }}>
                {fmtSignedZ(smile.x_us_exceptionalism_z)}{isNum(smile.x_us_exceptionalism_z) ? "σ" : ""}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId ? "Sayap kanan > +0.35" : "Right wing > +0.35"}
              </div>
            </div>

            <div className="rounded-[5px] border border-border bg-secondary/40 p-2.5">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Y · Tekanan Global Z" : "Y · Global Stress Z"}
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold" style={{ color: legZColor(smile.y_global_stress_z, "stress") }}>
                {fmtSignedZ(smile.y_global_stress_z)}{isNum(smile.y_global_stress_z) ? "σ" : ""}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId ? "Sayap kiri >= +0.75" : "Left wing >= +0.75"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openSeriesProvenance(smile.broad_usd?.series_id ?? "FRED:DTWEXBGS")}
              className="cursor-pointer rounded-[5px] border border-border bg-secondary/40 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Broad USD</div>
              <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                {isNum(smile.broad_usd?.value) ? smile.broad_usd.value.toFixed(2) : "—"}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isNum(smile.broad_usd?.delta_20d)
                  ? `20D ${smile.broad_usd.delta_20d > 0 ? "+" : ""}${smile.broad_usd.delta_20d.toFixed(2)}`
                  : isNum(smile.broad_usd?.delta_20d_pct)
                    ? `20D ${smile.broad_usd.delta_20d_pct > 0 ? "+" : ""}${smile.broad_usd.delta_20d_pct.toFixed(2)}%`
                    : (smile.broad_usd?.as_of?.slice(0, 10) ?? "DTWEXBGS")}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance(smile.dxy?.series_id ?? "PRICE:DXY")}
              className="cursor-pointer rounded-[5px] border border-border bg-secondary/40 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">DXY Index</div>
              <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                {isNum(smile.dxy?.value) ? smile.dxy.value.toFixed(2) : "—"}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isNum(smile.dxy?.delta_20d_pct)
                  ? `20D ${smile.dxy.delta_20d_pct > 0 ? "+" : ""}${smile.dxy.delta_20d_pct.toFixed(2)}%`
                  : isNum(smile.dxy?.delta_20d)
                    ? `20D ${smile.dxy.delta_20d > 0 ? "+" : ""}${smile.dxy.delta_20d.toFixed(2)}`
                    : (smile.dxy?.as_of?.slice(0, 10) ?? "PRICE:DXY")}
              </div>
            </button>
          </div>

          <div className="rounded-[6px] border border-border bg-card p-2 sm:p-3">
            <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} role="img" aria-label={svgAriaLabel} className="h-auto w-full select-none">
              <rect x={PAD_L} y={PAD_T} width={leftWingEndX - PAD_L} height={PLOT_H} fill={palette.roseFill} rx={3} />
              <rect x={leftWingEndX} y={PAD_T} width={rightWingStartX - leftWingEndX} height={PLOT_H} fill={palette.emeraldFill} />
              <rect x={rightWingStartX} y={PAD_T} width={PAD_L + PLOT_W - rightWingStartX} height={PLOT_H} fill={palette.blueFill} rx={3} />

              <line x1={leftWingEndX} y1={PAD_T} x2={leftWingEndX} y2={PAD_T + PLOT_H} stroke="var(--border-strong)" strokeDasharray="4 4" strokeOpacity={0.6} />
              <line x1={rightWingStartX} y1={PAD_T} x2={rightWingStartX} y2={PAD_T + PLOT_H} stroke="var(--border-strong)" strokeDasharray="4 4" strokeOpacity={0.6} />
              <line x1={PAD_L} y1={PAD_T + PLOT_H} x2={PAD_L + PLOT_W} y2={PAD_T + PLOT_H} stroke="var(--border-strong)" strokeOpacity={0.75} />

              <text x={(PAD_L + leftWingEndX) / 2} y={PAD_T - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--semantic-loss)">
                {isId ? "Sayap Kiri · Risk-Off (USD ↑)" : "Left Wing · Risk-Off (USD ↑)"}
              </text>
              <text x={(leftWingEndX + rightWingStartX) / 2} y={PAD_T - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--semantic-profit)">
                {isId ? "Tengah · Pulih (USD ↓)" : "Trough · Recovery (USD ↓)"}
              </text>
              <text x={(rightWingStartX + PAD_L + PLOT_W) / 2} y={PAD_T - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill={palette.blue}>
                {isId ? "Sayap Kanan · Unggul AS (USD ↑)" : "Right Wing · US Growth (USD ↑)"}
              </text>

              <text x={14} y={PAD_T + PLOT_H / 2} textAnchor="middle" fontSize={9} fill="var(--ink-muted)" transform={`rotate(-90 14 ${PAD_T + PLOT_H / 2})`}>
                {isId ? "Kekuatan USD" : "USD Strength"}
              </text>
              <text x={leftWingEndX} y={PAD_T + PLOT_H + 14} textAnchor="middle" fontSize={9} fill="var(--ink-muted)">-0.5</text>
              <text x={rightWingStartX} y={PAD_T + PLOT_H + 14} textAnchor="middle" fontSize={9} fill="var(--ink-muted)">+0.35</text>
              <text x={PAD_L} y={PAD_T + PLOT_H + 26} textAnchor="start" fontSize={9} fill="var(--ink-secondary)">
                {isId ? "Tekanan Pendanaan Global" : "Global Stress & Funding Squeeze"}
              </text>
              <text x={PAD_L + PLOT_W} y={PAD_T + PLOT_H + 26} textAnchor="end" fontSize={9} fill="var(--ink-secondary)">
                {isId ? "Keunggulan Pertumbuhan & Suku Bunga AS" : "US Growth & Rate Exceptionalism"}
              </text>

              <path d={curvePath} fill="none" stroke={palette.gold} strokeWidth={2.6} strokeLinecap="round" />

              {trailPoints.length >= 2 && (
                <polyline points={trailPolyline} fill="none" stroke="var(--ink-secondary)" strokeWidth={1.3} strokeDasharray="3 3" strokeOpacity={0.5} />
              )}

              {trailPoints.map((pt, idx) => {
                const ageOpacity = 0.28 + (0.58 * (idx + 1)) / Math.max(1, trailPoints.length)
                const isSelected = selectedTrailIdx === idx
                return (
                  <circle
                    key={`${pt.ts}-${idx}`}
                    cx={pt.svgX}
                    cy={pt.svgY}
                    r={isSelected ? 5.5 : 3.4}
                    fill={isSelected ? "var(--accent-phi)" : "var(--ink-secondary)"}
                    fillOpacity={isSelected ? 1 : ageOpacity}
                    stroke="var(--bg-surface)"
                    strokeWidth={1.2}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.ts}: X ${fmtSignedZ(pt.x)}, Y ${fmtSignedZ(pt.y)}`}
                    className="cursor-pointer outline-none"
                    onMouseEnter={() => setSelectedTrailIdx(idx)}
                    onFocus={() => setSelectedTrailIdx(idx)}
                    onClick={() => setSelectedTrailIdx((prev) => (prev === idx ? null : idx))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setSelectedTrailIdx((prev) => (prev === idx ? null : idx))
                      }
                    }}
                  />
                )
              })}

              <circle cx={liveSvgX} cy={liveSvgY} r={10} fill={activeColor} fillOpacity={0.22} />
              <circle cx={liveSvgX} cy={liveSvgY} r={5.5} fill={activeColor} stroke="var(--bg-surface)" strokeWidth={2} />

              <g transform={`translate(${calloutX.toFixed(1)}, ${calloutY.toFixed(1)})`}>
                <rect x={-72} y={0} width={144} height={24} rx={4} fill="var(--bg-surface)" stroke={activeColor} strokeWidth={1.2} />
                <text x={0} y={15} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="var(--ink-primary)">
                  {`LIVE · X ${fmtSignedZ(smile.x_us_exceptionalism_z)} · Y ${fmtSignedZ(smile.y_global_stress_z)}`}
                </text>
              </g>
            </svg>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[10px] text-[var(--ink-secondary)]">
              <span className="font-mono-num">
                {selectedTrail
                  ? `${isId ? "Jejak Historis" : "Trail Point"} ${selectedTrail.ts}: ${humanizeRegime(selectedTrail.regime, null, null, isId)} · X ${fmtSignedZ(selectedTrail.x)}σ · Y ${fmtSignedZ(selectedTrail.y)}σ${selectedTrail.broadUsd !== null ? ` · Broad USD ${selectedTrail.broadUsd.toFixed(2)}` : ""}`
                  : isId
                    ? `Jejak ${trailPoints.length} bulan terakhir ditampilkan sepanjang kurva. Arahkan kursor atau fokus ke titik untuk melihat koordinat historis.`
                    : `${trailPoints.length}-month historical trail plotted along the curve. Hover or focus any dot to inspect historical coordinates.`}
              </span>
              {selectedTrail && (
                <button type="button" onClick={() => setSelectedTrailIdx(null)} className="font-mono-num cursor-pointer text-[10px] text-[var(--accent-phi)] hover:underline">
                  Reset
                </button>
              )}
            </div>
          </div>

          {!compact && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {renderFactorList(isId ? "Tekanan Global & Pendanaan USD (Sumbu Y)" : "Global Stress & USD Funding (Y-Axis)", stressLegs, "stress")}
              {renderFactorList(isId ? "Keunggulan Pertumbuhan & Suku Bunga AS (Sumbu X)" : "US Growth & Rate Exceptionalism (X-Axis)", excLegs, "exceptionalism")}
            </div>
          )}

          {playbook.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Implikasi Lintas Aset" : "Cross-Asset Implications"}
              </div>
              <div className={cn("grid grid-cols-1 gap-2 sm:grid-cols-2", compact ? "lg:grid-cols-3" : "lg:grid-cols-5")}>
                {playbook.map((item, idx) => {
                  const groupLabel = scrubProse((isId ? item.asset_group_id : item.asset_group_en) ?? item.asset_group_en ?? item.asset_group_id ?? `Asset ${idx + 1}`)
                  const note = scrubProse((isId ? item.note_id : item.note_en) ?? item.note_en ?? item.note_id)
                  const badgeInfo = humanizePlaybookBias(item.bias, isId)
                  return (
                    <div key={`${groupLabel}-${idx}`} className="rounded-[5px] border border-border bg-secondary/30 p-2.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-[11px] font-semibold text-foreground">{groupLabel}</span>
                        <Badge variant={badgeInfo.variant} className="text-[9px]">{badgeInfo.label}</Badge>
                      </div>
                      {note && <p className="mt-1.5 text-[11px] leading-snug text-[var(--ink-secondary)]">{note}</p>}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
