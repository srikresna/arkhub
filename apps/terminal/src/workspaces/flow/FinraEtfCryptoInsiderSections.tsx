import { useMemo, useState } from "react"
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
  Legend,
  Cell
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import type { WatchDomainRawRow } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"

interface DomainSectionProps {
  readonly summary: Record<string, unknown> | null
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly activeEntity: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
}

export function FinraSection({ summary, rawRows, activeEntity, asOfUtc, isId }: DomainSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const finraSummary = summary as {
    readonly rows?: readonly {
      readonly symbol?: string
      readonly short_ratio?: number
      readonly short_volume?: number
      readonly total_volume?: number
      readonly z_20d?: number | null
    }[]
  } | null

  const topRanked = useMemo(() => {
    const src = finraSummary?.rows ?? []
    if (src.length > 0) {
      return src.slice(0, 15).map((r) => ({
        symbol: String(r.symbol ?? "—"),
        shortRatioPct: Number(((r.short_ratio ?? 0) * 100).toFixed(1)),
        totalVolM: Number(((r.total_volume ?? 0) / 1_000_000).toFixed(2))
      }))
    }
    const bySym = new Map<string, { sv: number; tv: number }>()
    for (const r of rawRows) {
      const slot = bySym.get(r.entityKey) ?? { sv: 0, tv: 0 }
      slot.sv += Number(r.payloadJson.short_volume ?? 0)
      slot.tv += Number(r.payloadJson.total_volume ?? 0)
      bySym.set(r.entityKey, slot)
    }
    return Array.from(bySym.entries())
      .sort((a, b) => b[1].tv - a[1].tv)
      .slice(0, 15)
      .map(([symbol, v]) => ({
        symbol,
        shortRatioPct: v.tv > 0 ? Number(((v.sv / v.tv) * 100).toFixed(1)) : 0,
        totalVolM: Number((v.tv / 1_000_000).toFixed(2))
      }))
  }, [finraSummary, rawRows])

  const targetSym = activeEntity || topRanked[0]?.symbol || rawRows[0]?.entityKey

  const dailyTimeline = useMemo(() => {
    const filtered = targetSym ? rawRows.filter((r) => r.entityKey === targetSym) : rawRows
    const byDate = new Map<string, { shortVol: number; totalVol: number }>()
    for (const r of filtered) {
      const sv = typeof r.payloadJson.short_volume === "number" ? r.payloadJson.short_volume : 0
      const tv = typeof r.payloadJson.total_volume === "number" ? r.payloadJson.total_volume : 0
      const slot = byDate.get(r.recordTs) ?? { shortVol: 0, totalVol: 0 }
      slot.shortVol += sv
      slot.totalVol += tv
      byDate.set(r.recordTs, slot)
    }
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([date, v]) => ({
        date,
        shortVolK: Math.round(v.shortVol / 1000),
        longVolK: Math.round(Math.max(0, v.totalVol - v.shortVol) / 1000),
        shortRatioPct: v.totalVol > 0 ? Number(((v.shortVol / v.totalVol) * 100).toFixed(1)) : 0
      }))
  }, [rawRows, targetSym])

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <FunnelPanel
          title={
            isId
              ? `Chart 1 · Volume Dark Pool & Rasio Short (${targetSym || "Top"})`
              : `Chart 1 · Off-Exchange Volume & Short Ratio % (${targetSym || "Top"})`
          }
          stage="LOCAL"
          glossaryKey="finra_short"
          asOfUtc={asOfUtc}
          beginnerSummary={
            isId
              ? "Garis emas menunjukkan persentase volume short di luar bursa (dark pool). Nilai normal ~35–45%; lonjakan di atas 55% berhari-hari menandakan distribusi/hedging institusi."
              : "Gold line tracks daily off-exchange short ratio %. Baseline sits near 35–45%; sustained readings above 55% flag heavy hedging or distribution."
          }
        >
          {dailyTimeline.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyTimeline} margin={{ left: 4, right: 8 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                  <YAxis yAxisId="vol" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                  <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="pct" y={50} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                  <Bar yAxisId="vol" dataKey="shortVolK" name="Short Vol (k)" stackId="a" fill={palette.rose} isAnimationActive={false} />
                  <Bar yAxisId="vol" dataKey="longVolK" name="Other Vol (k)" stackId="a" fill={palette.emeraldFill} isAnimationActive={false} />
                  <Line yAxisId="pct" type="monotone" dataKey="shortRatioPct" name="Short Ratio %" stroke={palette.gold} strokeWidth={2} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Pilih ticker FINRA di kanan atas untuk melihat tren harian." : "Select a FINRA ticker above for daily short trends."}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="lg:col-span-5">
        <FunnelPanel
          title={isId ? "Chart 2 · Top-15 Tekanan Short Institusi (% Volume)" : "Chart 2 · Top-15 Institutional Short Pressure (%)"}
          stage="RAW"
          glossaryKey="finra_short"
          beginnerSummary={
            isId
              ? "Perbandingan rasio short harian pada 15 saham/ETF bervolume paling besar. Batang merah berarti lebih dari 50% transaksi dark pool berada di sisi short."
              : "Short volume ratio across the 15 most actively traded tickers; red bars exceed 50%."
          }
        >
          {topRanked.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topRanked} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis type="category" dataKey="symbol" width={54} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <ReferenceLine x={50} stroke="var(--border-strong)" strokeDasharray="3 3" />
                  <Bar dataKey="shortRatioPct" name="Short Ratio %" radius={[0, 2, 2, 0]} isAnimationActive={false}>
                    {topRanked.map((entry) => (
                      <Cell key={entry.symbol} fill={entry.shortRatioPct >= 50 ? palette.rose : palette.emerald} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Menunggu ringkasan FINRA." : "Awaiting FINRA summary."}
            </div>
          )}
        </FunnelPanel>
      </div>
    </div>
  )
}

export function EtfFlowsSection({ summary, rawRows, asOfUtc, isId }: DomainSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [assetMetric, setAssetMetric] = useState<"btc" | "eth" | "gld" | "slv">("btc")

  const etfSummary = summary as {
    readonly daily?: readonly {
      readonly date: string
      readonly btc_etf_musd?: number | null
      readonly eth_etf_musd?: number | null
      readonly gld_tonnes?: number | null
      readonly slv_shares?: number | null
      readonly cum_btc_musd?: number
      readonly cum_eth_musd?: number
    }[]
    readonly issuers_30d?: readonly {
      readonly etf: string
      readonly issuer: string
      readonly flow_30d_musd: number
    }[]
    readonly sovereign_physical?: {
      readonly tic_holders?: readonly {
        readonly kind: string
        readonly label: string
        readonly period: string
        readonly value: number
        readonly unit: string
      }[]
      readonly pboc_gold?: {
        readonly latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly delta?: number | null
        readonly share_latest?: { readonly period: string; readonly value: number } | null
      }
      readonly lbma_vaults?: {
        readonly gold_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly gold_delta?: number | null
        readonly silver_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly silver_delta?: number | null
      }
      readonly lme_copper?: {
        readonly offwarrant_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly owsr_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly owsr_delta?: number | null
      }
    } | null
  } | null

  const dailySeries = useMemo(() => {
    if (etfSummary?.daily && etfSummary.daily.length > 0) {
      return etfSummary.daily.map((d) => ({
        date: d.date,
        flow:
          assetMetric === "btc"
            ? d.btc_etf_musd ?? 0
            : assetMetric === "eth"
              ? d.eth_etf_musd ?? 0
              : assetMetric === "gld"
                ? d.gld_tonnes ?? 0
                : d.slv_shares ?? 0,
        cum:
          assetMetric === "btc"
            ? d.cum_btc_musd ?? null
            : assetMetric === "eth"
              ? d.cum_eth_musd ?? null
              : null
      }))
    }
    const fdRows = rawRows
      .filter((r) => r.source === "flows_daily" || r.subKey === "flows_daily")
      .sort((a, b) => a.recordTs.localeCompare(b.recordTs))
      .slice(-90)
    let cum = 0
    return fdRows.map((r) => {
      const p = r.payloadJson
      const val =
        assetMetric === "btc"
          ? Number(p.btc_etf_musd ?? 0)
          : assetMetric === "eth"
            ? Number(p.eth_etf_musd ?? 0)
            : assetMetric === "gld"
              ? Number(p.gld_tonnes ?? 0)
              : Number(p.slv_shares ?? 0)
      cum = Number((cum + val).toFixed(2))
      return {
        date: r.recordTs,
        flow: Number(val.toFixed(2)),
        cum: assetMetric === "btc" || assetMetric === "eth" ? cum : null
      }
    })
  }, [etfSummary, rawRows, assetMetric])

  const issuerBars = useMemo(() => {
    if (etfSummary?.issuers_30d && etfSummary.issuers_30d.length > 0) {
      const targetEtf = assetMetric === "eth" ? "ETH" : "BTC"
      return etfSummary.issuers_30d
        .filter((r) => r.etf === targetEtf)
        .slice(0, 12)
        .map((r) => ({ issuer: r.issuer, flow: r.flow_30d_musd }))
    }
    const agg = new Map<string, number>()
    for (const r of rawRows) {
      if (r.source === "etf_flows_issuer" || r.subKey.startsWith("etf_flows_issuer")) {
        const iss = String(r.payloadJson.issuer ?? r.subKey)
        const v = Number(r.payloadJson.flow_musd ?? 0)
        agg.set(iss, Number(((agg.get(iss) ?? 0) + v).toFixed(2)))
      }
    }
    return Array.from(agg.entries())
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .slice(0, 12)
      .map(([issuer, flow]) => ({ issuer, flow }))
  }, [etfSummary, rawRows, assetMetric])

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <FunnelPanel
          title={isId ? `Chart 1 · Arus Harian & Kumulatif ETF (${assetMetric.toUpperCase()})` : `Chart 1 · Daily & Cumulative ETF Flows (${assetMetric.toUpperCase()})`}
          stage="LOCAL"
          glossaryKey="etf_flows"
          asOfUtc={asOfUtc}
          beginnerSummary={
            isId
              ? "Batang hijau = dana institusi masuk (inflow), batang merah = dana keluar (outflow). Garis emas adalah akumulasi kumulatif; tren naik mulus menandakan permintaan spot kokoh."
              : "Green bars show net inflows, red bars show outflows; the gold line tracks cumulative capital absorption."
          }
          headerRight={
            <div className="flex items-center gap-1">
              {(["btc", "eth", "gld", "slv"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAssetMetric(m)}
                  className="font-mono-num min-h-6 rounded-[4px] px-2.5 py-0.5 text-[10px] uppercase"
                  style={{
                    background: assetMetric === m ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: assetMetric === m ? "var(--accent-phi)" : "var(--ink-secondary)"
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          }
        >
          {dailySeries.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailySeries} margin={{ left: 4, right: 10 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis yAxisId="flow" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                  {(assetMetric === "btc" || assetMetric === "eth") && (
                    <YAxis yAxisId="cum" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                  )}
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine yAxisId="flow" y={0} stroke="var(--border-strong)" />
                  <Bar yAxisId="flow" dataKey="flow" name={assetMetric === "gld" ? "GLD Tonnes" : assetMetric === "slv" ? "SLV Shares" : "Daily Flow ($M)"} isAnimationActive={false}>
                    {dailySeries.map((entry) => (
                      <Cell key={entry.date} fill={entry.flow >= 0 ? palette.emerald : palette.rose} />
                    ))}
                  </Bar>
                  {(assetMetric === "btc" || assetMetric === "eth") && (
                    <Line yAxisId="cum" type="monotone" dataKey="cum" name="Cumulative ($M)" stroke={palette.gold} strokeWidth={2} dot={false} isAnimationActive={false} />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Menunggu data arus ETF harian." : "Awaiting daily ETF flows."}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="lg:col-span-5">
        <FunnelPanel
          title={isId ? "Chart 2 · Breakdown Per Penerbit ETF (30 Hari · $M)" : "Chart 2 · Per-Issuer ETF Breakdown (30d · $M)"}
          stage="RAW"
          glossaryKey="etf_issuers_legend"
          beginnerSummary={
            isId
              ? "Menunjukkan penerbit mana yang paling agresif menyerap (mis. BlackRock IBIT, Fidelity FBTC) dan mana yang mengalami penarikan dana (mis. GBTC)."
              : "Separates structural accumulators (e.g. IBIT, FBTC) from legacy outflow products (e.g. GBTC)."
          }
        >
          {issuerBars.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={issuerBars} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis type="number" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                  <YAxis type="category" dataKey="issuer" width={60} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                  <ReferenceLine x={0} stroke="var(--border-strong)" />
                  <Bar dataKey="flow" name="Net Flow ($M)" radius={[2, 2, 2, 2]} isAnimationActive={false}>
                    {issuerBars.map((entry) => (
                      <Cell key={entry.issuer} fill={entry.flow >= 0 ? palette.emerald : palette.rose} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Belum ada data per-issuer ETF tersinkronisasi." : "No per-issuer ETF flow rows synced yet."}
            </div>
          )}
        </FunnelPanel>
      </div>
    </div>
  )
}

export function SovereignPhysicalSection({ summary, asOfUtc, isId }: DomainSectionProps) {
  const etfSummary = summary as {
    readonly sovereign_physical?: {
      readonly pboc_gold?: {
        readonly latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly delta?: number | null
        readonly share_latest?: { readonly period: string; readonly value: number } | null
      }
      readonly lbma_vaults?: {
        readonly gold_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly gold_delta?: number | null
        readonly silver_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly silver_delta?: number | null
      }
      readonly lme_copper?: {
        readonly owsr_latest?: { readonly period: string; readonly value: number } | null
        readonly offwarrant_latest?: { readonly period: string; readonly value: number } | null
      }
      readonly tic_holders?: readonly {
        readonly kind: string
        readonly label: string
        readonly period: string
        readonly value: number
      }[]
    } | null
  } | null

  const sovPhys = etfSummary?.sovereign_physical ?? null

  if (!sovPhys) {
    return (
      <FunnelPanel
        title={
          isId
            ? "Arus Sovereign & Brankas Fisik (TIC Foreign UST · PBoC Gold · LBMA · LME Copper)"
            : "Sovereign & Physical Vault Flows (TIC UST · PBoC Gold · LBMA · LME)"
        }
        stage="LOCAL"
        glossaryKey="sovereign_physical_flows"
        asOfUtc={asOfUtc}
      >
        <div className="hairline-subtle flex h-40 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
          {isId ? "Menunggu snapshot arus sovereign & brankas fisik." : "Awaiting sovereign & physical vault snapshot."}
        </div>
      </FunnelPanel>
    )
  }

  return (
    <FunnelPanel
      title={
        isId
          ? "Arus Sovereign & Brankas Fisik (TIC Foreign UST · PBoC Gold · LBMA · LME Copper)"
          : "Sovereign & Physical Vault Flows (TIC UST · PBoC Gold · LBMA · LME)"
      }
      stage="LOCAL"
      glossaryKey="sovereign_physical_flows"
      asOfUtc={asOfUtc}
      beginnerSummary={
        isId
          ? "Memantau permintaan jangka menengah lintas negara: kepemilikan obligasi AS oleh negara asing (TIC), akumulasi cadangan emas resmi Tiongkok (PBoC), stok fisik brankas London (LBMA), dan stok off-warrant tembaga LME."
          : "Tracks structural sovereign demand (US Treasury TIC foreign holders, PBoC official gold reserves) alongside physical LBMA vaults and LME off-warrant copper."
      }
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {sovPhys.pboc_gold?.latest && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>PBoC Gold Reserves</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: "var(--accent-phi)" }}>
                {sovPhys.pboc_gold.latest.value.toLocaleString("en-US", { maximumFractionDigits: 1 })} {sovPhys.pboc_gold.latest.unit || "t"}
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {sovPhys.pboc_gold.latest.period}
                {sovPhys.pboc_gold.delta != null ? ` · ${sovPhys.pboc_gold.delta >= 0 ? "+" : ""}${sovPhys.pboc_gold.delta.toFixed(1)}t` : ""}
                {sovPhys.pboc_gold.share_latest ? ` · Share ${sovPhys.pboc_gold.share_latest.value.toFixed(1)}%` : ""}
              </div>
            </div>
          )}
          {sovPhys.lbma_vaults?.gold_latest && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>LBMA London Gold Vault</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {sovPhys.lbma_vaults.gold_latest.value.toLocaleString("en-US", { maximumFractionDigits: 1 })} {sovPhys.lbma_vaults.gold_latest.unit || "t"}
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {sovPhys.lbma_vaults.gold_latest.period}
                {sovPhys.lbma_vaults.gold_delta != null ? ` · ${sovPhys.lbma_vaults.gold_delta >= 0 ? "+" : ""}${sovPhys.lbma_vaults.gold_delta.toFixed(1)}t` : ""}
              </div>
            </div>
          )}
          {sovPhys.lbma_vaults?.silver_latest && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>LBMA London Silver Vault</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {sovPhys.lbma_vaults.silver_latest.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} {sovPhys.lbma_vaults.silver_latest.unit || "t"}
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {sovPhys.lbma_vaults.silver_latest.period}
                {sovPhys.lbma_vaults.silver_delta != null ? ` · ${sovPhys.lbma_vaults.silver_delta >= 0 ? "+" : ""}${sovPhys.lbma_vaults.silver_delta.toFixed(0)}t` : ""}
              </div>
            </div>
          )}
          {(sovPhys.lme_copper?.owsr_latest ?? sovPhys.lme_copper?.offwarrant_latest) && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>LME Off-Warrant Copper</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {(sovPhys.lme_copper?.owsr_latest ?? sovPhys.lme_copper?.offwarrant_latest)!.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} t
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {(sovPhys.lme_copper?.owsr_latest ?? sovPhys.lme_copper?.offwarrant_latest)!.period}
              </div>
            </div>
          )}
        </div>

        {sovPhys.tic_holders && sovPhys.tic_holders.length > 0 && (
          <div>
            <div className="font-mono-num mb-1.5 text-[10px] uppercase" style={{ color: "var(--ink-muted)" }}>
              US Treasury International Capital (TIC) Foreign Holders
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
              {sovPhys.tic_holders.map((t) => (
                <div key={t.kind} className="hairline-subtle p-2">
                  <div className="truncate text-[10px]" style={{ color: "var(--ink-muted)" }}>{t.label}</div>
                  <div className="font-mono-num mt-0.5 font-semibold">${t.value.toLocaleString("en-US", { maximumFractionDigits: 1 })}B</div>
                  <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>{t.period}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </FunnelPanel>
  )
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
  const targetInst =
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
          {targetInst} · {horizon === "hourly" ? (isId ? "Resolusi 48–96 Jam" : "48–96H Hourly") : (isId ? "Tren Historis 90 Hari" : "90D Daily History")}
        </span>
        <div className="flex items-center gap-1 rounded-[5px] border border-border bg-secondary/50 p-0.5">
          <button
            type="button"
            onClick={() => setHorizon("hourly")}
            className="font-mono-num cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition-colors"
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
            className="font-mono-num cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-medium transition-colors"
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
                ? "Funding Rate > +30%/thn menandakan leverage long terlalu panas (rawan flush); Funding negatif berarti short membayar long (rawan short-squeeze)."
                : "Annualized Funding > +30% warns of overheated long leverage; negative funding signals crowded shorts."
            }
          >
            {derivSeries.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={derivSeries} margin={{ left: 2, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis yAxisId="f" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} unit="%" />
                    <YAxis yAxisId="b" orientation="right" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} unit="%" />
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
            title={isId ? `Chart 2 · Open Interest ($M) & Likuidasi Paksa (${targetInst})` : `Chart 2 · Open Interest ($M) & Liquidations (${targetInst})`}
            stage="RAW"
            glossaryKey="crypto_deriv"
            beginnerSummary={
              isId
                ? "Open Interest mengukur total kontrak aktif dalam dolar. Jika disertai ledakan likuidasi (Long Flushed merah / Short Squeezed hijau), pasar sedang membersihkan leverage."
                : "Tracks total active USD Open Interest alongside forced long/short liquidation cascades."
            }
          >
            {liqSeries.some((x) => x.long_liq_k > 0 || x.short_liq_k > 0) ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={liqSeries} margin={{ left: 2, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} unit="k" />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="long_liq_k" name="Long Liquidated ($k)" fill={palette.rose} isAnimationActive={false} />
                    <Bar dataKey="short_liq_k" name="Short Liquidated ($k)" fill={palette.emerald} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : derivSeries.some((d) => d.oi_usd_m !== null) ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={derivSeries} margin={{ left: 2, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} domain={["auto", "auto"]} />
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
                  <AreaChart data={cvdSeries}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} />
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
                        <span style={{ color: pct >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}>
                          {pct >= 0 ? "+" : ""}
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

export function SecInsiderSection({ summary, rawRows, asOfUtc, isId }: DomainSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const ins = summary as {
    readonly breadth?: {
      readonly buyers_count?: number
      readonly sellers_count?: number
      readonly buy_sell_ratio?: number
      readonly total_bought_usd?: number
      readonly total_sold_usd?: number
    }
    readonly clusters?: readonly {
      readonly ticker?: string
      readonly officer_count?: number
      readonly officers?: readonly { readonly filer_name?: string; readonly officer_title?: string | null }[]
      readonly total_value_usd?: number
    }[]
    readonly daily_timeline?: readonly {
      readonly date: string
      readonly buy_cnt: number
      readonly sell_cnt: number
      readonly buy_musd: number
      readonly sell_musd: number
    }[]
  } | null

  const timeline = useMemo(() => {
    if (ins?.daily_timeline && ins.daily_timeline.length > 0) return [...ins.daily_timeline]
    const todayPlusOne = new Date(Date.now() + 86400_000).toISOString().slice(0, 10)
    const byDt = new Map<string, { buy_cnt: number; sell_cnt: number; buy_musd: number; sell_musd: number }>()
    for (const r of rawRows) {
      if (r.recordTs > todayPlusOne) continue
      const code = String(r.payloadJson.transaction_code ?? "")
      const usd = Number(r.payloadJson.total_value_usd ?? 0) / 1_000_000
      const slot = byDt.get(r.recordTs) ?? { buy_cnt: 0, sell_cnt: 0, buy_musd: 0, sell_musd: 0 }
      if (code === "P") {
        slot.buy_cnt += 1
        slot.buy_musd = Number((slot.buy_musd + usd).toFixed(2))
      } else if (code === "S") {
        slot.sell_cnt += 1
        slot.sell_musd = Number((slot.sell_musd + usd).toFixed(2))
      }
      byDt.set(r.recordTs, slot)
    }
    return Array.from(byDt.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-20)
      .map(([date, v]) => ({ date, ...v }))
  }, [ins, rawRows])

  const clusterBars = useMemo(
    () =>
      (ins?.clusters ?? []).slice(0, 12).map((c) => ({
        ticker: String(c.ticker ?? "—"),
        officers: c.officer_count ?? c.officers?.length ?? 0,
        boughtM: Number(((c.total_value_usd ?? 0) / 1_000_000).toFixed(2))
      })),
    [ins?.clusters]
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Form 4 Buyers (7d)</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--semantic-profit)" }}>
            {ins?.breadth?.buyers_count ?? "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Form 4 Sellers (7d)</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--semantic-loss)" }}>
            {ins?.breadth?.sellers_count ?? "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Buy / Sell Ratio</div>
          <div className="font-mono-num mt-1 text-lg font-semibold" style={{ color: "var(--accent-phi)" }}>
            {ins?.breadth?.buy_sell_ratio !== undefined ? ins.breadth.buy_sell_ratio.toFixed(2) : "—"}
          </div>
        </div>
        <div className="hairline-panel p-3">
          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Open-Market Bought</div>
          <div className="font-mono-num mt-1 text-lg font-semibold">
            ${formatNumber((ins?.breadth?.total_bought_usd ?? 0) / 1_000_000, 1)}M
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? "Chart 1 · Aktivitas Beli (P) vs Jual (S) Orang Dalam Harian (SEC Form 4)" : "Chart 1 · Daily SEC Form 4 Open-Market Buys vs Sells"}
            stage="LOCAL"
            glossaryKey="sec_insider"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Fokus utama adalah batang hijau (pembelian pasar terbuka dengan uang pribadi eksekutif). Catatan: saat ini aktif untuk SEC Form 4; Form 13F & 8-K belum termasuk cakupan."
                : "Focus on green open-market insider purchases with personal cash. Scope note: active for SEC Form 4; Form 13F & 8-K are not yet included."
            }
          >
            {timeline.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeline} margin={{ left: 2, right: 10 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={18} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="buy_cnt" name="Open-Market Buys (P)" fill={palette.emerald} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="sell_cnt" name="Open-Market Sells (S)" fill={palette.rose} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu histori transaksi Form 4." : "Awaiting Form 4 transaction timeline."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Chart 2 · Cluster Buying Eksekutif (Nilai Beli $M)" : "Chart 2 · Executive Cluster Buying ($M Bought)"}
            stage="LOCAL"
            glossaryKey="sec_insider"
            beginnerSummary={
              isId
                ? "Cluster Buying terjadi saat beberapa eksekutif/direktur di satu perusahaan yang sama kompak membeli sahamnya secara bersamaan."
                : "Cluster buying highlights tickers where multiple executives simultaneously bought shares on the open market."
            }
          >
            {clusterBars.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={clusterBars} layout="vertical" margin={{ left: 6, right: 16 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis type="category" dataKey="ticker" width={54} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Bar dataKey="boughtM" name="Bought ($M)" fill={palette.emerald} radius={[0, 2, 2, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-60 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Tidak ada cluster buying signifikan dalam 7 hari terakhir." : "No multi-officer buy clusters in the past 7 days."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>
    </div>
  )
}
