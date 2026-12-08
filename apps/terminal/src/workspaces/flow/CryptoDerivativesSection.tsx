import { useEffect, useMemo, useState } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"
import { formatShortChartDate } from "./flowLabels"
import type { DomainSectionProps } from "./types"

export type OkxInstrumentCategory = "all" | "crypto" | "equity_perp"

const EQUITY_PERP_BASES = new Set([
  "NVDA",
  "TSLA",
  "AAPL",
  "MSFT",
  "AMZN",
  "GOOGL",
  "GOOG",
  "META",
  "NFLX",
  "MSTR",
  "COIN",
  "AMD",
  "PLTR",
  "INTC",
  "ORCL",
  "HOOD",
  "SPY",
  "QQQ",
  "IWM",
  "DIA",
  "TLT",
  "GLD",
  "SLV",
  "XAU",
  "XAG",
  "CRCL",
  "ARM",
  "AVGO",
  "SMCI",
  "MU",
  "UBER",
  "BABA",
  "JD",
  "NIO",
  "SHOP",
  "SQ",
  "PYPL",
  "DIS",
  "JPM",
  "GS",
  "V",
  "MA",
  "BRK",
  "WMT",
  "COST",
  "MCD",
  "KO",
  "PEP",
  "XOM",
  "CVX",
  "LLY",
  "UNH",
  "JNJ",
  "BA",
  "CAT",
  "GE",
  "IBM",
  "CSCO",
  "ADBE",
  "CRM",
  "NOW",
  "SNOW",
  "PANW",
  "CRWD",
  "SPX500",
  "NAS100",
  "US30",
  "US500"
])

export function classifyOkxInstrument(instId: string): "crypto" | "equity_perp" {
  const up = instId.trim().toUpperCase()
  if (/(-STOCK-|-EQ-|-EQUITY-|_EQ\b|STOCK)/i.test(up)) return "equity_perp"
  const base = up.split(/[-_/]/)[0] ?? up
  if (EQUITY_PERP_BASES.has(base)) return "equity_perp"
  return "crypto"
}

export function CryptoDerivSection({ summary, rawRows, activeEntity, asOfUtc, isId }: DomainSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const cryptoSum = summary as {
    readonly series?: Record<
      string,
      readonly {
        readonly ts: string
        readonly funding_ann_pct: number | null
        readonly basis_pct: number | null
        readonly oi_usd_m: number | null
      }[]
    >
    readonly series_daily?: Record<
      string,
      readonly {
        readonly ts: string
        readonly funding_ann_pct: number | null
        readonly basis_pct: number | null
        readonly oi_usd_m: number | null
      }[]
    >
    readonly liquidations_hourly?: readonly {
      readonly ts: string
      readonly instrument: string
      readonly long_liq_k: number
      readonly short_liq_k: number
    }[]
    readonly liquidations_daily?: readonly {
      readonly ts: string
      readonly instrument: string
      readonly long_liq_k: number
      readonly short_liq_k: number
    }[]
    readonly cvd_hourly?: readonly {
      readonly ts: string
      readonly instrument: string
      readonly delta_m: number
      readonly cvd_m: number
    }[]
    readonly cvd_daily?: readonly {
      readonly ts: string
      readonly instrument: string
      readonly delta_m: number
      readonly cvd_m: number
    }[]
    readonly orderbook?: readonly {
      readonly instrument: string
      readonly bid_size_top5: number
      readonly ask_size_top5: number
      readonly imbalance_top5: number
      readonly ts_utc: string
    }[]
  } | null

  const [horizon, setHorizon] = useState<"hourly" | "daily">("hourly")
  const [okxCategory, setOkxCategory] = useState<OkxInstrumentCategory>("all")
  const [localInst, setLocalInst] = useState<string>(activeEntity || "")

  useEffect(() => {
    if (activeEntity) {
      setLocalInst(activeEntity)
    }
  }, [activeEntity])

  const allOkxInstruments = useMemo(() => {
    const set = new Set<string>()
    for (const k of Object.keys(cryptoSum?.series ?? {})) set.add(k)
    for (const k of Object.keys(cryptoSum?.series_daily ?? {})) set.add(k)
    for (const ob of cryptoSum?.orderbook ?? []) {
      if (ob.instrument) set.add(ob.instrument)
    }
    for (const r of rawRows) {
      if (r.entityKey) set.add(r.entityKey)
    }
    if (activeEntity) set.add(activeEntity)
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [cryptoSum, rawRows, activeEntity])

  const categoryCounts = useMemo(() => {
    let crypto = 0
    let equityPerp = 0
    for (const inst of allOkxInstruments) {
      if (classifyOkxInstrument(inst) === "equity_perp") equityPerp += 1
      else crypto += 1
    }
    return { all: allOkxInstruments.length, crypto, equityPerp }
  }, [allOkxInstruments])

  const filteredInstruments = useMemo(() => {
    if (okxCategory === "all") return allOkxInstruments
    return allOkxInstruments.filter((inst) => classifyOkxInstrument(inst) === okxCategory)
  }, [allOkxInstruments, okxCategory])

  const targetInst =
    (localInst && filteredInstruments.includes(localInst) ? localInst : "") ||
    filteredInstruments[0] ||
    activeEntity ||
    Object.keys(cryptoSum?.series ?? {})[0] ||
    Object.keys(cryptoSum?.series_daily ?? {})[0] ||
    rawRows[0]?.entityKey ||
    "BTC-USDT-SWAP"

  const derivSeries = useMemo(() => {
    if (horizon === "daily") {
      const fromDaily = cryptoSum?.series_daily?.[targetInst]
      if (fromDaily && fromDaily.length > 0) return [...fromDaily]
      const dailyBuckets = new Map<string, Record<string, { sum: number; cnt: number }>>()
      for (const r of rawRows) {
        if (r.entityKey !== targetInst || r.subKey === "OKX:cvd_daily" || r.subKey === "OKX:liq_daily") continue
        const dt = r.recordTs.slice(0, 10)
        const slot = dailyBuckets.get(dt) ?? {}
        const metric = String(r.payloadJson.metric ?? "")
        const val = Number(r.payloadJson.value)
        if (metric && Number.isFinite(val)) {
          const prev = slot[metric] ?? { sum: 0, cnt: 0 }
          slot[metric] = { sum: prev.sum + val, cnt: prev.cnt + 1 }
        }
        dailyBuckets.set(dt, slot)
      }
      return Array.from(dailyBuckets.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-90)
        .map(([ts, s]) => {
          const fr = s.funding_rate ? s.funding_rate.sum / s.funding_rate.cnt : undefined
          const mk = s.mark_price ? s.mark_price.sum / s.mark_price.cnt : undefined
          const ix = s.index_price ? s.index_price.sum / s.index_price.cnt : undefined
          const oi = s.open_interest_usd ? s.open_interest_usd.sum / s.open_interest_usd.cnt : undefined
          return {
            ts,
            funding_ann_pct: fr !== undefined ? Number((fr * 3 * 365 * 100).toFixed(2)) : null,
            basis_pct: mk && ix ? Number((((mk - ix) / ix) * 100).toFixed(4)) : null,
            oi_usd_m: oi !== undefined ? Number((oi / 1_000_000).toFixed(2)) : null
          }
        })
    }
    const fromSum = cryptoSum?.series?.[targetInst]
    if (fromSum && fromSum.length > 0) return [...fromSum]
    const buckets = new Map<string, Record<string, number>>()
    for (const r of rawRows) {
      if (r.entityKey !== targetInst || r.subKey === "OKX:cvd_daily" || r.subKey === "OKX:liq_daily") continue
      const hr = `${r.recordTs.slice(0, 13)}:00Z`
      const slot = buckets.get(hr) ?? {}
      const metric = String(r.payloadJson.metric ?? "")
      const val = Number(r.payloadJson.value)
      if (metric && Number.isFinite(val)) slot[metric] = val
      buckets.set(hr, slot)
    }
    return Array.from(buckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-72)
      .map(([ts, s]) => ({
        ts,
        funding_ann_pct:
          s.funding_rate !== undefined ? Number((s.funding_rate * 3 * 365 * 100).toFixed(2)) : null,
        basis_pct:
          s.mark_price && s.index_price
            ? Number((((s.mark_price - s.index_price) / s.index_price) * 100).toFixed(4))
            : null,
        oi_usd_m:
          s.open_interest_usd !== undefined ? Number((s.open_interest_usd / 1_000_000).toFixed(2)) : null
      }))
  }, [cryptoSum, rawRows, targetInst, horizon])

  const liqSeries = useMemo(() => {
    if (horizon === "daily") {
      const fromSum = (cryptoSum?.liquidations_daily ?? [])
        .filter((x) => !targetInst || x.instrument === targetInst)
        .slice(-90)
      if (fromSum.length > 0) return fromSum
      return rawRows
        .filter((r) => r.subKey === "OKX:liq_daily" && (!targetInst || r.entityKey === targetInst))
        .sort((a, b) => a.recordTs.localeCompare(b.recordTs))
        .slice(-90)
        .map((r) => ({
          ts: String(r.payloadJson.ts ?? r.recordTs.slice(0, 10)),
          instrument: r.entityKey,
          long_liq_k: Number(r.payloadJson.long_liq_k ?? 0),
          short_liq_k: Number(r.payloadJson.short_liq_k ?? 0)
        }))
    }
    return (cryptoSum?.liquidations_hourly ?? [])
      .filter((x) => !targetInst || x.instrument === targetInst)
      .slice(-48)
  }, [cryptoSum, rawRows, targetInst, horizon])

  const cvdSeries = useMemo(() => {
    if (horizon === "daily") {
      const fromSum = (cryptoSum?.cvd_daily ?? [])
        .filter((x) => !targetInst || x.instrument === targetInst)
        .slice(-90)
      if (fromSum.length > 0) return fromSum
      return rawRows
        .filter((r) => r.subKey === "OKX:cvd_daily" && (!targetInst || r.entityKey === targetInst))
        .sort((a, b) => a.recordTs.localeCompare(b.recordTs))
        .slice(-90)
        .map((r) => ({
          ts: String(r.payloadJson.ts ?? r.recordTs.slice(0, 10)),
          instrument: r.entityKey,
          delta_m: Number(r.payloadJson.delta_m ?? 0),
          cvd_m: Number(r.payloadJson.cvd_m ?? 0)
        }))
    }
    return (cryptoSum?.cvd_hourly ?? [])
      .filter((x) => !targetInst || x.instrument === targetInst)
      .slice(-48)
  }, [cryptoSum, rawRows, targetInst, horizon])

  const hasLiq = useMemo(
    () => liqSeries.some((x) => x.long_liq_k > 0 || x.short_liq_k > 0),
    [liqSeries]
  )

  const hasOi = useMemo(
    () => derivSeries.some((d) => d.oi_usd_m !== null),
    [derivSeries]
  )

  const mergedLiqOi = useMemo(() => {
    if (!hasLiq || !hasOi) return []
    const oiByTs = new Map<string, number>()
    for (const d of derivSeries) {
      if (d.oi_usd_m !== null) oiByTs.set(d.ts, d.oi_usd_m)
    }
    return liqSeries.map((x) => ({
      ...x,
      oi_usd_m: oiByTs.get(x.ts) ?? null
    }))
  }, [hasLiq, hasOi, derivSeries, liqSeries])

  const hasCombinedLiqOi = useMemo(
    () => mergedLiqOi.filter((x) => x.oi_usd_m !== null).length >= 2,
    [mergedLiqOi]
  )

  const chart2Title = hasCombinedLiqOi
    ? isId
      ? `Chart 2 · Open Interest ($M) & Likuidasi Paksa (${targetInst})`
      : `Chart 2 · Open Interest ($M) & Liquidations (${targetInst})`
    : hasLiq
      ? isId
        ? `Chart 2 · Likuidasi Paksa (${targetInst})`
        : `Chart 2 · Liquidations (${targetInst})`
      : hasOi
        ? isId
          ? `Chart 2 · Open Interest ($M · ${targetInst})`
          : `Chart 2 · Open Interest ($M · ${targetInst})`
        : isId
          ? `Chart 2 · Open Interest ($M) & Likuidasi Paksa (${targetInst})`
          : `Chart 2 · Open Interest ($M) & Liquidations (${targetInst})`

  const chart2Summary = hasCombinedLiqOi
    ? isId
      ? "Open Interest mengukur total kontrak aktif dalam dolar, disandingkan dengan lonjakan likuidasi paksa (Long Flushed merah / Short Squeezed hijau)."
      : "Tracks total active USD Open Interest alongside forced long/short liquidation cascades."
    : hasLiq
      ? isId
        ? "Batang merah menunjukkan likuidasi paksa posisi Long ($k); batang hijau menunjukkan short-squeeze paksa ($k)."
        : "Red bars show forced long liquidations ($k); green bars show forced short liquidations ($k)."
      : isId
        ? "Open Interest mengukur total kontrak perpetual aktif dalam jutaan dolar."
        : "Tracks total active perpetual Open Interest in USD millions."

  const fmtTick = (v: unknown) => formatShortChartDate(String(v ?? ""), horizon === "hourly")

  const { fundingDomain, basisDomain } = useMemo(() => {
    let maxF = 10
    let maxB = 0.05
    for (const d of derivSeries) {
      if (typeof d.funding_ann_pct === "number" && Number.isFinite(d.funding_ann_pct)) {
        maxF = Math.max(maxF, Math.abs(d.funding_ann_pct))
      }
      if (typeof d.basis_pct === "number" && Number.isFinite(d.basis_pct)) {
        maxB = Math.max(maxB, Math.abs(d.basis_pct))
      }
    }
    const fLim = Math.ceil(maxF * 1.15)
    const bLim = Number((maxB * 1.15).toFixed(3))
    return {
      fundingDomain: [-fLim, fLim] as [number, number],
      basisDomain: [-bLim, bLim] as [number, number]
    }
  }, [derivSeries])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-[5px] border border-border bg-secondary/50 p-0.5">
            {(
              [
                { id: "all", labelId: `Semua (${categoryCounts.all})`, labelEn: `All (${categoryCounts.all})` },
                { id: "crypto", labelId: `Crypto (${categoryCounts.crypto})`, labelEn: `Crypto (${categoryCounts.crypto})` },
                { id: "equity_perp", labelId: `Equity-Perp (${categoryCounts.equityPerp})`, labelEn: `Equity-Perp (${categoryCounts.equityPerp})` }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOkxCategory(opt.id)}
                className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] px-2 py-1 text-[10px] font-medium transition-colors sm:min-h-7"
                style={
                  okxCategory === opt.id
                    ? { background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }
                    : { color: "var(--ink-secondary)" }
                }
              >
                {isId ? opt.labelId : opt.labelEn}
              </button>
            ))}
          </div>
          {filteredInstruments.length > 0 && (
            <select
              value={targetInst}
              onChange={(e) => setLocalInst(e.target.value)}
              aria-label={isId ? "Pilih instrumen OKX" : "Select OKX instrument"}
              className="font-mono-num min-h-[36px] rounded-[4px] border border-border bg-secondary px-2 text-[11px] text-foreground sm:min-h-7"
            >
              {filteredInstruments.map((inst) => (
                <option key={inst} value={inst}>
                  {inst} ({classifyOkxInstrument(inst) === "equity_perp" ? "Equity-Perp" : "Crypto"})
                </option>
              ))}
            </select>
          )}
          <span className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {targetInst} · {horizon === "hourly" ? (isId ? "Resolusi 48–96 Jam" : "48–96H Hourly") : (isId ? "Tren Historis 90 Hari" : "90D Daily History")}
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-[5px] border border-border bg-secondary/50 p-0.5">
          <button
            type="button"
            onClick={() => setHorizon("hourly")}
            className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition-colors sm:min-h-7"
            style={
              horizon === "hourly"
                ? { background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }
                : { color: "var(--ink-secondary)" }
            }
          >
            {isId ? "48J Jam-an" : "48H Hourly"}
          </button>
          <button
            type="button"
            onClick={() => setHorizon("daily")}
            className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition-colors sm:min-h-7"
            style={
              horizon === "daily"
                ? { background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }
                : { color: "var(--ink-secondary)" }
            }
          >
            {isId ? "90H Harian" : "90D Daily"}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? `Chart 1 · Funding Rate Tahunan (%) & Perp Basis (${targetInst})` : `Chart 1 · Annualized Funding Rate & Basis (${targetInst})`}
            stage="LOCAL"
            glossaryKey="crypto_deriv"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Funding Rate tahunan > +30%/thn (≈ +0.027%/8h) menandakan leverage long terlalu padat (rawan likuidasi); Funding negatif berarti short membayar long (rawan short-squeeze). Sumbu nol Funding dan Basis disejajarkan."
                : "Annualized Funding > +30%/yr (≈ +0.027%/8h) signals crowded long leverage; negative funding signals crowded shorts. Zero baselines for Funding and Basis are aligned."
            }
          >
            {derivSeries.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={derivSeries} margin={{ top: 8, left: 4, right: 20, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} tickFormatter={fmtTick} />
                    <YAxis yAxisId="f" domain={fundingDomain} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} unit="%" />
                    <YAxis yAxisId="b" orientation="right" domain={basisDomain} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={58} unit="%" />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine yAxisId="f" y={0} stroke="var(--border-strong)" />
                    <Line yAxisId="f" type="monotone" dataKey="funding_ann_pct" name="Funding Ann %" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    <Line yAxisId="b" type="monotone" dataKey="basis_pct" name="Perp Basis %" stroke={palette.blue} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu seri funding/basis OKX." : "Awaiting OKX funding/basis series."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={chart2Title}
            stage="RAW"
            glossaryKey="crypto_deriv"
            beginnerSummary={chart2Summary}
          >
            {hasCombinedLiqOi ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={mergedLiqOi} margin={{ top: 8, left: 4, right: 18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} tickFormatter={fmtTick} />
                    <YAxis yAxisId="liq" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} unit="k" />
                    <YAxis yAxisId="oi" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={56} domain={[0, "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="liq" dataKey="long_liq_k" name="Long Liquidated ($k)" fill={palette.rose} isAnimationActive={false} />
                    <Bar yAxisId="liq" dataKey="short_liq_k" name="Short Liquidated ($k)" fill={palette.emerald} isAnimationActive={false} />
                    <Line yAxisId="oi" type="monotone" dataKey="oi_usd_m" name="Open Interest ($M)" stroke={palette.blue} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : hasLiq ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={liqSeries} margin={{ top: 8, left: 4, right: 18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} tickFormatter={fmtTick} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} unit="k" />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="long_liq_k" name="Long Liquidated ($k)" fill={palette.rose} isAnimationActive={false} />
                    <Bar dataKey="short_liq_k" name="Short Liquidated ($k)" fill={palette.emerald} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : hasOi ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={derivSeries} margin={{ top: 8, left: 4, right: 18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} tickFormatter={fmtTick} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={56} domain={[0, "auto"]} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Area type="monotone" dataKey="oi_usd_m" name="Open Interest ($M)" stroke={palette.emerald} fill={palette.emeraldFill} strokeWidth={2} connectNulls isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu data Open Interest & Likuidasi." : "Awaiting Open Interest & Liquidations."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      {(cvdSeries.length > 0 || (cryptoSum?.orderbook && cryptoSum.orderbook.length > 0)) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <FunnelPanel
              title={isId ? `Chart 3 · Cumulative Volume Delta / CVD ($M · ${targetInst})` : `Chart 3 · Cumulative Volume Delta / CVD ($M · ${targetInst})`}
              stage="LOCAL"
              glossaryKey="crypto_deriv"
              beginnerSummary={
                isId
                  ? "CVD menjumlahkan selisih market-buy vs market-sell secara kumulatif. CVD naik menandakan pembeli agresif mengambil penawaran."
                  : "CVD accumulates aggressive market-buy minus market-sell notional flow."
              }
            >
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cvdSeries} margin={{ top: 8, left: 4, right: 18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} tickFormatter={fmtTick} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Area type="monotone" dataKey="cvd_m" name="Cumulative CVD ($M)" stroke={palette.violet} fill={palette.violetFill} strokeWidth={2} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </FunnelPanel>
          </div>
          <div className="lg:col-span-4">
            <FunnelPanel title={isId ? "Imbalance Orderbook Top-5" : "Top-5 Orderbook Imbalance"} stage="RAW">
              <div className="space-y-2.5 text-xs">
                {(cryptoSum?.orderbook ?? []).map((ob) => {
                  const pct = Number(((ob.imbalance_top5 ?? 0) * 100).toFixed(1))
                  return (
                    <div key={ob.instrument} className="hairline-subtle space-y-1 p-2.5">
                      <div className="flex items-center justify-between font-mono-num">
                        <span className="font-semibold">{ob.instrument}</span>
                        <span
                          style={{
                            color:
                              pct > 0
                                ? "var(--semantic-profit)"
                                : pct < 0
                                  ? "var(--semantic-loss)"
                                  : "var(--ink-muted)"
                          }}
                        >
                          {pct > 0 ? "+" : ""}
                          {pct}%
                        </span>
                      </div>
                      <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                        Bid5 {formatNumber(ob.bid_size_top5, 2)} · Ask5 {formatNumber(ob.ask_size_top5, 2)}
                      </div>
                    </div>
                  )
                })}
              </div>
            </FunnelPanel>
          </div>
        </div>
      )}
    </div>
  )
}
