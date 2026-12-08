import { useMemo } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useChartPalette } from "@/lib/chartPalette"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"

type Rec = Record<string, unknown>

export interface NormalizedGexGammaPoint { readonly spotPrice: number; readonly pctFromSpot: number; readonly netGexUsd1Pct: number }
export interface NormalizedGexExpiry { readonly contractId: string; readonly dte: number; readonly underlying: number | null; readonly solvedCount: number }

export interface NormalizedGexProduct {
  readonly symbol: string; readonly productCode: string; readonly underlyingCode: string
  readonly tradeDate: string | null; readonly status: string; readonly reason: string | null
  readonly dteWindowUsed: string | null; readonly isInverseQuoted: boolean; readonly multiplier: number | null
  readonly spotPrice: number | null; readonly nativeFuturesPrice: number | null
  readonly zeroGammaFlip: number | null; readonly flipDistancePct: number | null; readonly regime: string
  readonly callWall: number | null; readonly callWallOi: number | null
  readonly putWall: number | null; readonly putWallOi: number | null
  readonly totalCallOi: number; readonly totalPutOi: number; readonly putCallOiRatio: number | null
  readonly netGexUsd1Pct: number | null; readonly netVannaUsd1Vol: number | null; readonly netCharmUsd1Day: number | null
  readonly charmSignConvention: string; readonly contractsIncluded: number
  readonly expiriesIncluded: readonly NormalizedGexExpiry[]; readonly gammaProfile: readonly NormalizedGexGammaPoint[]
  readonly proxyDisclaimer: string | null
}

export interface NormalizedDeribitSurface {
  readonly symbol: string; readonly currency: string; readonly asOf: string | null; readonly underlyingPrice: number | null
  readonly dvolClose: number | null; readonly atmIv7d: number | null; readonly atmIv30d: number | null; readonly atmIv90d: number | null
  readonly ivTermSlope30_7: number | null; readonly rr25_30d: number | null; readonly bf25_30d: number | null
  readonly totalOiContracts: number | null; readonly totalOiUsd: number | null; readonly putCallOiRatio: number | null
  readonly maxPainNearExpiry: number | null; readonly vrp30d: number | null
}

export function asRec(v: unknown): Rec | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null
}

export function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

export function asStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export function formatAssetPrice(val: number | null | undefined, ref?: number | null): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const mag = Math.abs(ref ?? val)
  const digits = mag < 0.1 ? 5 : mag < 10 ? 4 : mag < 500 ? 2 : mag < 5000 ? 2 : 1
  return val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
}

export function formatCompactUsdSigned(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const sign = val > 0 ? "+" : val < 0 ? "-" : ""
  const abs = Math.abs(val)
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`
  return `${sign}$${abs.toFixed(0)}`
}

export function formatCompactUsdUnsigned(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const abs = Math.abs(val)
  if (abs >= 1e9) return `$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `$${(abs / 1e3).toFixed(0)}K`
  return `$${abs.toFixed(0)}`
}

export function normalizeGexProduct(symKey: string, raw: unknown): NormalizedGexProduct | null {
  const r = asRec(raw)
  if (!r) return null
  const rawProf = Array.isArray(r.gammaProfile) ? r.gammaProfile : []
  const gammaProfile: NormalizedGexGammaPoint[] = rawProf
    .map((pt) => {
      const p = asRec(pt)
      if (!p) return null
      const spotPrice = asNum(p.spotPrice ?? p.spot)
      const pctFromSpot = asNum(p.pctFromSpot)
      const netGexUsd1Pct = asNum(p.netGexUsd1Pct)
      if (spotPrice === null || netGexUsd1Pct === null) return null
      return {
        spotPrice,
        pctFromSpot: pctFromSpot ?? 0,
        netGexUsd1Pct
      }
    })
    .filter((x): x is NormalizedGexGammaPoint => x !== null)
    .sort((a, b) => a.spotPrice - b.spotPrice)

  const rawExp = Array.isArray(r.expiriesIncluded) ? r.expiriesIncluded : []
  const expiriesIncluded: NormalizedGexExpiry[] = rawExp
    .map((item) => {
      const e = asRec(item)
      if (!e) return null
      const contractId = asStr(e.contractId)
      const dte = asNum(e.dte)
      if (!contractId || dte === null) return null
      return {
        contractId,
        dte,
        underlying: asNum(e.underlying),
        solvedCount: asNum(e.solvedCount) ?? 0
      }
    })
    .filter((x): x is NormalizedGexExpiry => x !== null)

  return {
    symbol: asStr(r.symbol) ?? symKey,
    productCode: asStr(r.productCode) ?? symKey,
    underlyingCode: asStr(r.underlyingCode) ?? symKey,
    tradeDate: asStr(r.tradeDate),
    status: asStr(r.status) ?? "unavailable",
    reason: asStr(r.reason),
    dteWindowUsed: asStr(r.dteWindowUsed),
    isInverseQuoted: Boolean(r.isInverseQuoted),
    multiplier: asNum(r.multiplier),
    spotPrice: asNum(r.spotPrice),
    nativeFuturesPrice: asNum(r.nativeFuturesPrice),
    zeroGammaFlip: asNum(r.zeroGammaFlip),
    flipDistancePct: asNum(r.flipDistancePct),
    regime: asStr(r.regime) ?? "UNAVAILABLE",
    callWall: asNum(r.callWall),
    callWallOi: asNum(r.callWallOi),
    putWall: asNum(r.putWall),
    putWallOi: asNum(r.putWallOi),
    totalCallOi: asNum(r.totalCallOi) ?? 0,
    totalPutOi: asNum(r.totalPutOi) ?? 0,
    putCallOiRatio: asNum(r.putCallOiRatio),
    netGexUsd1Pct: asNum(r.netGexUsd1Pct),
    netVannaUsd1Vol: asNum(r.netVannaUsd1Vol),
    netCharmUsd1Day: asNum(r.netCharmUsd1Day),
    charmSignConvention: asStr(r.charmSignConvention) ?? "dDelta_dt_per_calendar_day",
    contractsIncluded: asNum(r.contractsIncluded) ?? 0,
    expiriesIncluded,
    gammaProfile,
    proxyDisclaimer: asStr(r.proxyDisclaimer)
  }
}

export function normalizeDeribitSurface(raw: unknown): readonly NormalizedDeribitSurface[] {
  const rec = asRec(raw)
  if (!rec) return []
  return Object.entries(rec)
    .map(([symKey, val]) => {
      const r = asRec(val)
      if (!r) return null
      return {
        symbol: asStr(r.symbol) ?? symKey,
        currency: asStr(r.currency) ?? symKey.replace("USD", ""),
        asOf: asStr(r.asOf),
        underlyingPrice: asNum(r.underlyingPrice),
        dvolClose: asNum(r.dvolClose),
        atmIv7d: asNum(r.atmIv7d),
        atmIv30d: asNum(r.atmIv30d),
        atmIv90d: asNum(r.atmIv90d),
        ivTermSlope30_7: asNum(r.ivTermSlope30_7),
        rr25_30d: asNum(r.rr25_30d),
        bf25_30d: asNum(r.bf25_30d),
        totalOiContracts: asNum(r.totalOiContracts),
        totalOiUsd: asNum(r.totalOiUsd),
        putCallOiRatio: asNum(r.putCallOiRatio),
        maxPainNearExpiry: asNum(r.maxPainNearExpiry),
        vrp30d: asNum(r.vrp30d)
      }
    })
    .filter((x): x is NormalizedDeribitSurface => x !== null)
}

export interface GexMarkerPlacement {
  readonly position: "insideTopLeft" | "insideTopRight" | "insideBottomLeft" | "insideBottomRight"
  readonly dy: number
}

export function computeGexMarkerPlacements(input: {
  readonly minSpot: number
  readonly maxSpot: number
  readonly spotPrice: number | null
  readonly zeroGammaFlip: number | null
  readonly callWall: number | null
  readonly putWall: number | null
}): {
  readonly spot: GexMarkerPlacement
  readonly flip: GexMarkerPlacement
  readonly cw: GexMarkerPlacement
  readonly pw: GexMarkerPlacement
} {
  const span = Math.max(1e-9, input.maxSpot - input.minSpot)
  const spotRight =
    input.spotPrice !== null &&
    input.zeroGammaFlip !== null &&
    input.spotPrice >= input.zeroGammaFlip
  const topClose =
    input.spotPrice !== null &&
    input.zeroGammaFlip !== null &&
    Math.abs(input.spotPrice - input.zeroGammaFlip) / span < 0.16
  const cwRight =
    input.callWall !== null &&
    input.putWall !== null &&
    input.callWall >= input.putWall
  const wallClose =
    input.callWall !== null &&
    input.putWall !== null &&
    Math.abs(input.callWall - input.putWall) / span < 0.18
  return {
    spot: { position: spotRight ? "insideTopRight" : "insideTopLeft", dy: 2 },
    flip: {
      position: spotRight ? "insideTopLeft" : "insideTopRight",
      dy: topClose ? 18 : 2
    },
    cw: { position: cwRight ? "insideBottomRight" : "insideBottomLeft", dy: -4 },
    pw: {
      position: cwRight ? "insideBottomLeft" : "insideBottomRight",
      dy: wallClose ? -22 : -4
    }
  }
}

interface QuantGexProfileChartProps {
  readonly product: NormalizedGexProduct
  readonly theme: "dark" | "light"
  readonly isId: boolean
}

export function QuantGexProfileChart({ product, theme, isId }: QuantGexProfileChartProps) {
  const palette = useChartPalette(theme)
  const profile = product.gammaProfile

  const chartStats = useMemo(() => {
    if (profile.length === 0) {
      return {
        minSpot: 0,
        maxSpot: 0,
        minGex: 0,
        maxGex: 0,
        zeroOffset: 0.5,
        mode: "mixed" as "pos" | "neg" | "mixed"
      }
    }
    const spots = profile.map((p) => p.spotPrice)
    const vals = profile.map((p) => p.netGexUsd1Pct)
    const minSpot = Math.min(...spots)
    const maxSpot = Math.max(...spots)
    const minGex = Math.min(...vals)
    const maxGex = Math.max(...vals)
    if (minGex >= 0) {
      return { minSpot, maxSpot, minGex, maxGex, zeroOffset: 1, mode: "pos" as const }
    }
    if (maxGex <= 0) {
      return { minSpot, maxSpot, minGex, maxGex, zeroOffset: 0, mode: "neg" as const }
    }
    const zeroOffset = Math.max(0, Math.min(1, maxGex / (maxGex - minGex)))
    return { minSpot, maxSpot, minGex, maxGex, zeroOffset, mode: "mixed" as const }
  }, [profile])

  const safeId = product.symbol.replace(/[^A-Za-z0-9]/g, "")
  const fillGradId = `gexFill-${safeId}-${theme}`
  const strokeGradId = `gexStroke-${safeId}-${theme}`

  if (profile.length < 2) {
    return (
      <div className="hairline-subtle flex h-56 items-center justify-center rounded-[4px] px-4 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? `Profil kurva Net GEX 21-titik belum tersedia untuk ${product.symbol}${product.reason ? ` (${product.reason})` : ""}.`
          : `21-point Net GEX profile unavailable for ${product.symbol}${product.reason ? ` (${product.reason})` : ""}.`}
      </div>
    )
  }

  const inRange = (px: number | null): px is number =>
    px !== null && px >= chartStats.minSpot && px <= chartStats.maxSpot

  const spotInRange = inRange(product.spotPrice)
  const flipInRange = inRange(product.zeroGammaFlip)
  const callWallInRange = inRange(product.callWall)
  const putWallInRange = inRange(product.putWall)
  const placements = computeGexMarkerPlacements({
    minSpot: chartStats.minSpot,
    maxSpot: chartStats.maxSpot,
    spotPrice: product.spotPrice,
    zeroGammaFlip: product.zeroGammaFlip,
    callWall: product.callWall,
    putWall: product.putWall
  })

  const areaFill =
    chartStats.mode === "pos"
      ? palette.emeraldFill
      : chartStats.mode === "neg"
        ? palette.roseFill
        : `url(#${fillGradId})`

  const areaStroke =
    chartStats.mode === "pos"
      ? palette.emerald
      : chartStats.mode === "neg"
        ? palette.rose
        : `url(#${strokeGradId})`

  const pctLookup = new Map<number, number>()
  for (const pt of profile) {
    pctLookup.set(pt.spotPrice, pt.pctFromSpot)
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono-num font-semibold text-foreground">
            {isId ? "Profil Kurva Net GEX (±10% Spot · 21 Titik)" : "Net GEX Profile Curve (±10% Spot · 21 Points)"}
          </span>
          {product.isInverseQuoted && (
            <Badge variant="phi">
              {isId
                ? `Sumbu Spot Terbalik 1/F (${product.underlyingCode})`
                : `Spot-Inverted 1/F Axis (${product.underlyingCode})`}
            </Badge>
          )}
        </div>
        <div className="font-mono-num flex flex-wrap items-center gap-3 text-[10px] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: palette.gold }} />
            Spot
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: palette.violet }} />
            Zero-Gamma Flip
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: palette.emerald }} />
            {isId ? "Pos GEX / Call Wall" : "Pos GEX / Call Wall"}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: palette.rose }} />
            {isId ? "Neg GEX / Put Wall" : "Neg GEX / Put Wall"}
          </span>
        </div>
      </div>

      <div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={[...profile]} margin={{ top: 20, right: 18, left: 6, bottom: 8 }}>
            <defs>
              <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.emerald} stopOpacity={0.32} />
                <stop offset={chartStats.zeroOffset} stopColor={palette.emerald} stopOpacity={0.08} />
                <stop offset={chartStats.zeroOffset} stopColor={palette.rose} stopOpacity={0.08} />
                <stop offset="100%" stopColor={palette.rose} stopOpacity={0.32} />
              </linearGradient>
              <linearGradient id={strokeGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.emerald} stopOpacity={1} />
                <stop offset={chartStats.zeroOffset} stopColor={palette.emerald} stopOpacity={1} />
                <stop offset={chartStats.zeroOffset} stopColor={palette.rose} stopOpacity={1} />
                <stop offset="100%" stopColor={palette.rose} stopOpacity={1} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
            <XAxis
              dataKey="spotPrice"
              type="number"
              domain={["dataMin", "dataMax"]}
              tickCount={5}
              minTickGap={24}
              tickFormatter={(v: number) => formatAssetPrice(v, product.spotPrice)}
              tick={{ fill: "var(--ink-secondary)", fontSize: 11 }}
            />
            <YAxis
              width={66}
              tickFormatter={(v: number) => formatCompactUsdSigned(v)}
              tick={{ fill: "var(--ink-secondary)", fontSize: 11 }}
            />
            <Tooltip
              cursor={RECHARTS_LINE_CURSOR}
              content={
                <ChartTooltip
                  labelFormatter={(lbl) => {
                    const numLbl = typeof lbl === "number" ? lbl : Number(lbl)
                    const pct = Number.isFinite(numLbl) ? pctLookup.get(numLbl) : undefined
                    const pxTxt = Number.isFinite(numLbl)
                      ? formatAssetPrice(numLbl, product.spotPrice)
                      : String(lbl)
                    return pct !== undefined
                      ? `${product.symbol} ${pxTxt} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%)`
                      : `${product.symbol} ${pxTxt}`
                  }}
                  valueFormatter={(val) => {
                    const n = typeof val === "number" ? val : Number(val)
                    return Number.isFinite(n) ? `${formatCompactUsdSigned(n)} / 1%` : String(val)
                  }}
                />
              }
            />
            <ReferenceLine y={0} stroke="var(--border-strong)" strokeWidth={1.2} />
            {spotInRange && product.spotPrice !== null && (
              <ReferenceLine
                x={product.spotPrice}
                stroke={palette.gold}
                strokeWidth={1.8}
                strokeDasharray="4 3"
                label={{
                  value: "Spot",
                  position: placements.spot.position,
                  dy: placements.spot.dy,
                  fill: palette.gold,
                  fontSize: 11,
                  fontWeight: 600
                }}
              />
            )}
            {flipInRange && product.zeroGammaFlip !== null && (
              <ReferenceLine
                x={product.zeroGammaFlip}
                stroke={palette.violet}
                strokeWidth={1.8}
                strokeDasharray="3 3"
                label={{
                  value: "Flip",
                  position: placements.flip.position,
                  dy: placements.flip.dy,
                  fill: palette.violet,
                  fontSize: 11,
                  fontWeight: 600
                }}
              />
            )}
            {callWallInRange && product.callWall !== null && (
              <ReferenceLine
                x={product.callWall}
                stroke={palette.emerald}
                strokeOpacity={0.75}
                strokeDasharray="2 3"
                label={{
                  value: "CW",
                  position: placements.cw.position,
                  dy: placements.cw.dy,
                  fill: palette.emerald,
                  fontSize: 11,
                  fontWeight: 700
                }}
              />
            )}
            {putWallInRange && product.putWall !== null && (
              <ReferenceLine
                x={product.putWall}
                stroke={palette.rose}
                strokeOpacity={0.75}
                strokeDasharray="2 3"
                label={{
                  value: "PW",
                  position: placements.pw.position,
                  dy: placements.pw.dy,
                  fill: palette.rose,
                  fontSize: 11,
                  fontWeight: 700
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey="netGexUsd1Pct"
              name={isId ? "Net GEX ($/1%)" : "Net GEX ($/1%)"}
              stroke={areaStroke}
              strokeWidth={2.2}
              fill={areaFill}
              baseValue={0}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {product.expiriesIncluded.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
          <span className="font-mono-num uppercase">
            {isId ? "Eksposur Jatuh Tempo" : "Expiries"} ({product.dteWindowUsed ?? "1..90d"} ·{" "}
            {product.contractsIncluded} {isId ? "kontrak" : "strikes"}):
          </span>
          {product.expiriesIncluded.slice(0, 6).map((ex) => (
            <span
              key={ex.contractId}
              className="font-mono-num rounded-[3px] border border-border bg-secondary/70 px-1.5 py-0.5 text-[var(--ink-secondary)]"
            >
              {ex.contractId} · {ex.dte}D ({ex.solvedCount})
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

interface DeribitSurfaceStripProps {
  readonly items: readonly NormalizedDeribitSurface[]
  readonly isId: boolean
  readonly onOpenAssetDeepDive?: (symbol: string) => void
}

export function DeribitSurfaceStrip({ items, isId, onOpenAssetDeepDive }: DeribitSurfaceStripProps) {
  if (items.length === 0) return null

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Permukaan Opsi Kripto Deribit (BTC & ETH)" : "Deribit Crypto Options Surface (BTC & ETH)"}
        </span>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          DVOL · ATM IV 7/30/90D · 25Δ RR / BF · VRP
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {items.map((item) => {
          const slopeColor =
            item.ivTermSlope30_7 === null
              ? "var(--ink-muted)"
              : item.ivTermSlope30_7 > 0
                ? "var(--semantic-profit)"
                : item.ivTermSlope30_7 < 0
                  ? "var(--semantic-loss)"
                  : "var(--ink-secondary)"
          const rrColor =
            item.rr25_30d === null
              ? "var(--ink-muted)"
              : item.rr25_30d > 0
                ? "var(--semantic-profit)"
                : item.rr25_30d < 0
                  ? "var(--semantic-loss)"
                  : "var(--ink-secondary)"
          return (
            <div
              key={item.symbol}
              className="rounded-[6px] border border-border bg-secondary/40 p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAssetDeepDive?.(item.symbol)}
                    className="font-mono-num cursor-pointer text-xs font-semibold text-[var(--accent-phi)] hover:underline"
                  >
                    {item.symbol}
                  </button>
                  <Badge variant="outline">Deribit {item.currency}</Badge>
                  {item.underlyingPrice !== null && (
                    <span className="font-mono-num text-[11px] font-semibold text-foreground">
                      ${formatAssetPrice(item.underlyingPrice, item.underlyingPrice)}
                    </span>
                  )}
                </div>
                {item.asOf && (
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{item.asOf}</span>
                )}
              </div>

              <div className="font-mono-num mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] sm:grid-cols-4">
                <div>
                  <div className="text-[9px] text-[var(--ink-muted)] uppercase">DVOL / VRP 30D</div>
                  <div className="font-semibold text-foreground">
                    {item.dvolClose !== null ? `${item.dvolClose.toFixed(1)}%` : "—"}
                    <span className="ml-1 text-[10px] text-[var(--ink-secondary)]">
                      {item.vrp30d !== null
                        ? `(${item.vrp30d > 0 ? "+" : ""}${item.vrp30d.toFixed(1)} pp)`
                        : ""}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--ink-muted)] uppercase">ATM IV 7/30/90</div>
                  <div className="font-semibold text-foreground">
                    {item.atmIv7d !== null ? item.atmIv7d.toFixed(0) : "—"} /{" "}
                    {item.atmIv30d !== null ? item.atmIv30d.toFixed(0) : "—"} /{" "}
                    {item.atmIv90d !== null ? item.atmIv90d.toFixed(0) : "—"}%
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--ink-muted)] uppercase">
                    Slope / <GlossaryTerm termKey="rr25_risk_reversal" label="RR25" />
                  </div>
                  <div className="font-semibold">
                    <span style={{ color: slopeColor }}>
                      {item.ivTermSlope30_7 !== null
                        ? `${item.ivTermSlope30_7 > 0 ? "+" : ""}${item.ivTermSlope30_7.toFixed(1)} pp`
                        : "—"}
                    </span>
                    <span className="mx-1 text-[var(--ink-muted)]">·</span>
                    <span style={{ color: rrColor }}>
                      {item.rr25_30d !== null
                        ? `${item.rr25_30d > 0 ? "+" : ""}${item.rr25_30d.toFixed(1)} pp`
                        : "—"}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--ink-muted)] uppercase">OI · P/C · MaxPain</div>
                  <div className="font-semibold text-foreground">
                    {formatCompactUsdUnsigned(item.totalOiUsd)} ·{" "}
                    {item.putCallOiRatio !== null ? item.putCallOiRatio.toFixed(2) : "—"}
                    {item.maxPainNearExpiry !== null
                      ? ` · ${formatAssetPrice(item.maxPainNearExpiry, item.underlyingPrice)}`
                      : ""}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
