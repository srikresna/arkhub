import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend,
  Area
} from "recharts"
import { BookOpen, Clock } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { WatchDomainRawRow } from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber, formatSigned } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import {
  ChartTooltip,
  RECHARTS_BAR_CURSOR,
  RECHARTS_LINE_CURSOR
} from "@/components/charts/ChartTooltip"

export const COT_CONTRACT_LABELS: Record<string, string> = {
  "067651": "WTI Crude Oil (CL)",
  "076651": "Platinum (PL)",
  "084691": "Silver (SI)",
  "085691": "Copper COMEX Legacy (HG)",
  "085692": "Copper (HG)",
  "088691": "Gold (GC)",
  "096742": "British Pound (6B)",
  "097741": "Japanese Yen (6J)",
  "098662": "US Dollar Index (DX)",
  "099741": "Euro FX (6E)",
  "133741": "Bitcoin CME (BTC)",
  "13874+": "S&P 500 E-mini (ES)",
  "146021": "Ether CME (ETH)",
  "209742": "Nasdaq-100 E-mini (NQ)",
  "232741": "Australian Dollar (6A)"
}

export function formatContractLabel(code: string): string {
  const name = COT_CONTRACT_LABELS[code]
  return name ? `${name} · ${code}` : code
}

const COT_CATEGORY_META: Record<
  string,
  {
    readonly label: string
    readonly glossary?: string
    readonly bucket: "SPEC" | "COMM" | "OTHER"
    readonly meaningId: string
    readonly meaningEn: string
  }
> = {
  am: {
    label: "Asset Manager (TFF)",
    glossary: "cot_asset_manager",
    bucket: "SPEC",
    meaningId: "Dana pensiun & institusi jangka panjang (tren struktural lambat).",
    meaningEn: "Pension & long-only institutional managers (slow structural trend)."
  },
  lev: {
    label: "Leveraged Funds (TFF)",
    glossary: "cot_leveraged_funds",
    bucket: "SPEC",
    meaningId: "Hedge fund & CTA aktif (cepat ikut momentum, rawan squeeze saat ekstrem).",
    meaningEn: "Hedge funds & CTAs (fast momentum, squeeze-prone at extremes)."
  },
  dealer: {
    label: "Dealer / Intermediary (TFF)",
    glossary: "cot_swap_dealer",
    bucket: "COMM",
    meaningId: "Bank penyedia likuiditas & lawan transaksi klien institusi.",
    meaningEn: "Liquidity-providing banks hedging client flows."
  },
  mm: {
    label: "Managed Money (Disagg)",
    glossary: "cot_managed_money",
    bucket: "SPEC",
    meaningId: "Spekulan komoditas & CTA tren (penggerak momentum & sumber crowding).",
    meaningEn: "Commodity funds & CTAs (trend drivers and crowding gauge)."
  },
  prod: {
    label: "Producer / Merchant (Disagg)",
    glossary: "cot_producer_commercial",
    bucket: "COMM",
    meaningId: "Tambang/kilang fisik (hedger komersial, contrarian di harga ekstrem).",
    meaningEn: "Physical miners/refiners hedging production (contrarian at extremes)."
  },
  swap: {
    label: "Swap Dealer (Disagg)",
    glossary: "cot_swap_dealer",
    bucket: "COMM",
    meaningId: "Bank dealer OTC/ETF (faktor X bila bergeser tajam saat MM diam).",
    meaningEn: "OTC/ETF swap dealers (X-factor when shifting while funds sit flat)."
  },
  noncomm: {
    label: "Non-Commercial / Speculators (Legacy)",
    glossary: "cot_managed_money",
    bucket: "SPEC",
    meaningId: "Dana spekulatif & CTA besar dalam format laporan CFTC Legacy.",
    meaningEn: "Large speculative funds and CTAs in CFTC Legacy report format."
  },
  comm: {
    label: "Commercial Hedgers (Legacy)",
    glossary: "cot_producer_commercial",
    bucket: "COMM",
    meaningId: "Hedger komersial / produsen dalam format laporan CFTC Legacy.",
    meaningEn: "Commercial hedgers and producers in CFTC Legacy report format."
  },
  other: {
    label: "Other Reportables",
    bucket: "OTHER",
    meaningId: "Pelaku besar non-institusi (family office, proprietary besar).",
    meaningEn: "Large non-fund reportable traders (family offices, prop firms)."
  },
  nonrep: {
    label: "Non-Reportables (Retail)",
    bucket: "OTHER",
    meaningId: "Trader kecil di bawah ambang lapor CFTC (sering jadi indikator contrarian).",
    meaningEn: "Small traders below CFTC thresholds (often contrarian at peaks)."
  }
}

interface CotFunnelSectionProps {
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly summary: Record<string, unknown> | null
  readonly activeEntity: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
  readonly openGlossary: (key: string) => void
}

function rollingZ(values: readonly (number | null)[], windowSize = 52): (number | null)[] {
  return values.map((v, i) => {
    if (v === null) return null
    const start = Math.max(0, i - windowSize + 1)
    const slice = values.slice(start, i + 1).filter((x): x is number => x !== null)
    if (slice.length < 8) return null
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length
    const std = Math.sqrt(variance)
    if (std <= 1e-9) return 0
    return Number(((v - mean) / std).toFixed(2))
  })
}

export function CotFunnelSection({
  rawRows,
  summary,
  activeEntity,
  asOfUtc,
  isId,
  openGlossary
}: CotFunnelSectionProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const [cotScope, setCotScope] = useState<"combined" | "futures">("combined")

  const targetEntity = activeEntity || rawRows[0]?.entityKey || ""

  const { latestAnatomy, historySeries, zScoreSeries, isFinancial, isLegacy, latestDate } = useMemo(() => {
    const entityRows = rawRows.filter((r) => r.entityKey === targetEntity)
    if (entityRows.length === 0) {
      return {
        latestAnatomy: [],
        historySeries: [],
        zScoreSeries: [],
        isFinancial: false,
        isLegacy: false,
        latestDate: ""
      }
    }
    const preferCombined = cotScope === "combined"
    const filtered = entityRows.filter((r) => {
      const rt = String(r.payloadJson.report_type ?? "")
      const isComb = rt.endsWith("_c")
      return preferCombined ? isComb : !isComb
    })
    const usable = filtered.length > 0 ? filtered : entityRows
    const sampleRt = String(usable[0]?.payloadJson.report_type ?? "")
    const financial = sampleRt.startsWith("tff")
    const legacy = sampleRt.startsWith("legacy")

    const byDate = new Map<string, WatchDomainRawRow[]>()
    for (const row of usable) {
      const list = byDate.get(row.recordTs) ?? []
      list.push(row)
      byDate.set(row.recordTs, list)
    }
    const sortedDates = Array.from(byDate.keys()).sort()
    const newestDate = sortedDates[sortedDates.length - 1] ?? ""

    const latestRows = byDate.get(newestDate) ?? []
    const anatomy = latestRows.map((r) => {
      const p = r.payloadJson
      const code = String(p.category ?? r.subKey).toLowerCase()
      const meta = COT_CATEGORY_META[code]
      const longV = typeof p.long === "number" ? p.long : 0
      const shortV = typeof p.short === "number" ? p.short : 0
      const spreadV = typeof p.spread === "number" ? p.spread : 0
      const oi = typeof p.open_interest_all === "number" ? p.open_interest_all : 0
      const dLong = typeof p.change_long === "number" ? p.change_long : null
      const dShort = typeof p.change_short === "number" ? p.change_short : null
      const net = longV - shortV
      return {
        code,
        category: meta?.label ?? code,
        glossary: meta?.glossary,
        bucket: meta?.bucket ?? "OTHER",
        meaning: isId ? meta?.meaningId ?? "" : meta?.meaningEn ?? "",
        long: longV,
        short: shortV,
        spread: spreadV,
        net,
        netPctOi: oi > 0 ? Number(((net / oi) * 100).toFixed(2)) : 0,
        changeNet: dLong !== null && dShort !== null ? dLong - dShort : null,
        oi,
        top4Long: typeof p.conc_top4_long === "number" ? p.conc_top4_long : null,
        top4Short: typeof p.conc_top4_short === "number" ? p.conc_top4_short : null,
        reportDate: r.recordTs
      }
    })

    const hist = sortedDates.slice(-104).map((dt) => {
      const rowsAt = byDate.get(dt) ?? []
      let oi = 0
      let specNet = 0
      let commNet = 0
      let amNet: number | null = null
      let levNet: number | null = null
      let mmNet: number | null = null
      let prodNet: number | null = null
      let swapNet: number | null = null
      for (const r of rowsAt) {
        const p = r.payloadJson
        const code = String(p.category ?? r.subKey).toLowerCase()
        const longV = typeof p.long === "number" ? p.long : 0
        const shortV = typeof p.short === "number" ? p.short : 0
        const net = longV - shortV
        if (typeof p.open_interest_all === "number" && p.open_interest_all > oi) {
          oi = p.open_interest_all
        }
        const meta = COT_CATEGORY_META[code]
        if (meta?.bucket === "SPEC") specNet += net
        if (meta?.bucket === "COMM") commNet += net
        if (code === "am") amNet = net
        if (code === "lev") levNet = net
        if (code === "mm") mmNet = net
        if (code === "prod") prodNet = net
        if (code === "swap") swapNet = net
      }
      const pct = (v: number | null) =>
        v !== null && oi > 0 ? Number(((v / oi) * 100).toFixed(2)) : null
      return {
        date: dt,
        oi,
        specNet,
        commNet,
        specPctOi: pct(specNet),
        commPctOi: pct(commNet),
        amPctOi: pct(amNet),
        levPctOi: pct(levNet),
        mmPctOi: pct(mmNet),
        prodPctOi: pct(prodNet),
        swapPctOi: pct(swapNet)
      }
    })

    const primarySpecSeries = hist.map((h) => (financial ? h.levPctOi : h.mmPctOi) ?? h.specPctOi)
    const secondarySeries = hist.map((h) => (financial ? h.amPctOi : legacy ? h.commPctOi : h.prodPctOi))
    const zSpec = rollingZ(primarySpecSeries, 52)
    const zSecond = rollingZ(secondarySeries, 52)
    const zRows = hist.map((h, i) => ({
      date: h.date,
      specZ: zSpec[i],
      secondZ: zSecond[i]
    }))

    return {
      latestAnatomy: anatomy,
      historySeries: hist,
      zScoreSeries: zRows,
      isFinancial: financial,
      isLegacy: legacy,
      latestDate: newestDate
    }
  }, [rawRows, targetEntity, cotScope, isId])

  const cotSummary = summary as {
    readonly contracts?: readonly { readonly contract_code?: string; readonly z?: number; readonly state?: string }[]
    readonly research_signals?: readonly { readonly signal_id?: string; readonly value?: number | null; readonly state?: string | null; readonly ts?: string | null }[]
  } | null

  const activeContractZ = cotSummary?.contracts?.find((c) => c.contract_code === targetEntity)
  const latestHist = historySeries[historySeries.length - 1]
  const latestZ = zScoreSeries[zScoreSeries.length - 1]

  const localConclusion = useMemo(() => {
    if (!latestHist) return null
    const specVal = latestHist.specPctOi ?? 0
    const commVal = latestHist.commPctOi ?? 0
    const zVal = activeContractZ?.z ?? latestZ?.specZ ?? 0
    const crowdedText =
      zVal >= 1.5
        ? isId
          ? "Spekulan sangat sesak di sisi LONG (crowded long), rawan pullback atau ambil untung bila ada pemicu."
          : "Speculators are crowded LONG, vulnerable to shakeout pullbacks."
        : zVal <= -1.5
          ? isId
            ? "Spekulan sangat sesak di sisi SHORT (crowded short), potensi short-squeeze tajam jika harga mulai memantul."
            : "Speculators are crowded SHORT, high short-squeeze asymmetry on bounces."
          : isId
            ? "Posisi spekulan berada di zona netral (belum ekstrem), tren masih punya ruang bernapas."
            : "Speculator positioning is balanced (not crowded), leaving room for trend continuation."

    const divText =
      isFinancial && latestHist.amPctOi !== null && latestHist.levPctOi !== null
        ? latestHist.amPctOi * latestHist.levPctOi < 0
          ? isId
            ? `Divergensi TFF terdeteksi: Asset Manager (${formatSigned(latestHist.amPctOi, 1)}% OI) berlawanan arah dengan Leveraged Funds (${formatSigned(latestHist.levPctOi, 1)}% OI). Perhatikan sinyal ini.`
            : `TFF Divergence: Asset Managers (${formatSigned(latestHist.amPctOi, 1)}% OI) disagree with Leveraged Funds (${formatSigned(latestHist.levPctOi, 1)}% OI).`
          : isId
            ? `Asset Manager (${formatSigned(latestHist.amPctOi, 1)}% OI) dan Leveraged Funds (${formatSigned(latestHist.levPctOi, 1)}% OI) searah.`
            : `Asset Managers (${formatSigned(latestHist.amPctOi, 1)}% OI) and Leveraged Funds (${formatSigned(latestHist.levPctOi, 1)}% OI) are aligned.`
        : isId
          ? `Speculator Net ${formatSigned(specVal, 1)}% OI berhadapan dengan Commercial/Hedger Net ${formatSigned(commVal, 1)}% OI.`
          : `Speculator Net ${formatSigned(specVal, 1)}% OI vs Commercial/Hedger Net ${formatSigned(commVal, 1)}% OI.`

    return { crowdedText, divText, zVal }
  }, [latestHist, latestZ, activeContractZ, isFinancial, isId])

  return (
    <div className="space-y-4">
      <div
        className="hairline-panel flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
        style={{ background: "var(--bg-surface)" }}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-sm font-semibold" style={{ color: "var(--accent-phi)" }}>
              {targetEntity ? formatContractLabel(targetEntity) : "COT CFTC"}
            </span>
            <span
              className="font-mono-num inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 text-[10px]"
              style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
            >
              <Clock size={11} />
              As-of Tuesday: {latestDate || "—"}
            </span>
            {activeContractZ && (
              <span
                className="font-mono-num rounded-[3px] px-2 py-0.5 text-[10px] font-semibold"
                style={{ background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }}
              >
                COT Z: {formatSigned(activeContractZ.z, 2)} · {activeContractZ.state}
              </span>
            )}
          </div>
          {localConclusion && (
            <p className="leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              <strong style={{ color: "var(--ink-primary)" }}>
                {isId ? "Kesimpulan Lokal COT: " : "COT Local Conclusion: "}
              </strong>
              {localConclusion.crowdedText} {localConclusion.divText}
            </p>
          )}
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {isId
              ? "Jadwal resmi CFTC: posisi hari Selasa dirilis setiap Jumat 15:30 ET (Sabtu 03:30 WIB), dan bergeser ke Senin 15:30 ET (Selasa 03:30 WIB) bila ada libur federal AS seperti Thanksgiving."
              : "Official CFTC schedule: Tuesday positions release Fridays 15:30 ET (delayed to Monday 15:30 ET on US federal holidays like Thanksgiving)."}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {(["combined", "futures"] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setCotScope(sc)}
              className="font-mono-num rounded-[4px] px-2.5 py-1 text-[11px] uppercase"
              style={{
                background: cotScope === sc ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                color: cotScope === sc ? "var(--accent-phi)" : "var(--ink-secondary)",
                border: "1px solid var(--border-subtle)"
              }}
            >
              {sc === "combined" ? "F+O Combined" : "Futures Only"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={
              isId
                ? isFinancial
                  ? "Chart 1 · Tren Historis Net % OI: Asset Manager vs Leveraged Funds vs Dealer"
                  : isLegacy
                    ? "Chart 1 · Tren Historis Net % OI: Non-Commercial vs Commercial (Legacy)"
                    : "Chart 1 · Tren Historis Net % OI: Managed Money vs Producer vs Swap Dealer"
                : isFinancial
                  ? "Chart 1 · Historical Net % OI: Asset Manager vs Leveraged Funds vs Dealer"
                  : isLegacy
                    ? "Chart 1 · Historical Net % OI: Non-Commercial vs Commercial (Legacy)"
                    : "Chart 1 · Historical Net % OI: Managed Money vs Producer vs Swap Dealer"
            }
            stage="LOCAL"
            glossaryKey={isFinancial ? "cot_asset_manager" : "cot_managed_money"}
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Net % Open Interest menormalkan jumlah kontrak terhadap ukuran pasar agar lintas tahun bisa dibandingkan adil. Perhatikan kapan Asset Manager/Commercial berbeda arah dengan Hedge Fund/Managed Money!"
                : "Net % of Open Interest normalizes positions by market size across years. Watch divergences between structural players and tactical leveraged funds."
            }
          >
            {historySeries.length > 1 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historySeries} margin={{ left: 4, right: 12, top: 6, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={28} />
                    <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} unit="%" />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "var(--ink-secondary)" }} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    {isFinancial && (
                      <Line type="monotone" dataKey="amPctOi" name="Asset Manager (%OI)" stroke={palette.emerald} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {isFinancial && (
                      <Line type="monotone" dataKey="levPctOi" name="Leveraged Funds (%OI)" stroke={palette.gold} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {isFinancial && (
                      <Line type="monotone" dataKey="commPctOi" name="Dealer / Comm (%OI)" stroke={palette.blue} strokeWidth={1.5} strokeDasharray="4 2" dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {!isFinancial && isLegacy && (
                      <Line type="monotone" dataKey="specPctOi" name="Non-Commercial (%OI)" stroke={palette.emerald} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {!isFinancial && isLegacy && (
                      <Line type="monotone" dataKey="commPctOi" name="Commercial (%OI)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {!isFinancial && !isLegacy && (
                      <Line type="monotone" dataKey="mmPctOi" name="Managed Money (%OI)" stroke={palette.emerald} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {!isFinancial && !isLegacy && (
                      <Line type="monotone" dataKey="prodPctOi" name="Producer / Comm (%OI)" stroke={palette.rose} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                    )}
                    {!isFinancial && !isLegacy && (
                      <Line type="monotone" dataKey="swapPctOi" name="Swap Dealer (%OI)" stroke={palette.violet} strokeWidth={1.5} strokeDasharray="4 2" dot={false} connectNulls isAnimationActive={false} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Pilih satu kontrak di kanan atas untuk melihat tren historis COT." : "Select a contract to display historical COT curves."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Chart 2 · Osilator Crowding 52-Minggu (Z-Score ±2σ)" : "Chart 2 · 52-Week Crowding Z-Score Oscillator (±2σ)"}
            stage="LOCAL"
            glossaryKey="cot_leveraged_funds"
            beginnerSummary={
              isId
                ? "Z-Score di atas +2.0 (garis merah atas) berarti posisi long sudah kelewat penuh/panas; di bawah −2.0 (garis hijau bawah) berarti short terlalu padat dan rawan short-squeeze."
                : "Z-Scores above +2.0 flag crowded longs; below −2.0 flag crowded shorts vulnerable to violent squeezes."
            }
          >
            {zScoreSeries.some((z) => z.specZ !== null) ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={zScoreSeries} margin={{ left: 0, right: 10, top: 6, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} />
                    <YAxis domain={[-3, 3]} tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={2} stroke="var(--semantic-loss)" strokeDasharray="3 3" />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <ReferenceLine y={-2} stroke="var(--semantic-profit)" strokeDasharray="3 3" />
                    <Area
                      type="monotone"
                      dataKey="specZ"
                      name={isFinancial ? "Lev Funds Z" : "Managed Money Z"}
                      stroke={palette.gold}
                      fill={palette.goldFill}
                      strokeWidth={2}
                      connectNulls
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="secondZ"
                      name={isFinancial ? "Asset Manager Z" : "Producer Z"}
                      stroke={palette.blue}
                      strokeWidth={1.6}
                      dot={false}
                      connectNulls
                     isAnimationActive={false}/>
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Butuh minimal 8 minggu histori untuk menghitung Z-Score 52W." : "Needs at least 8 weeks of history for 52W Z-score."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? `Chart 3 · Anatomi Mentah Kontrak (Long · Short · Spread · ${latestDate})` : `Chart 3 · Raw Contract Anatomy (Long · Short · Spread · ${latestDate})`}
            stage="RAW"
            glossaryKey="cot_producer_commercial"
            beginnerSummary={
              isId
                ? "Bukan cuma angka Net! Di sini terlihat jelas porsi beli (Long), jual (Short), dan Spread setiap kelompok pelaku asli CFTC supaya faktor X tidak tersembunyi."
                : "Full Long, Short, and Spread contract counts for every CFTC participant group before netting."
            }
          >
            {latestAnatomy.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={latestAnatomy} layout="vertical" margin={{ left: 12, right: 16 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis type="category" dataKey="category" width={155} tick={{ fill: "var(--ink-primary)", fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="long" name="Long" fill={palette.emerald} radius={[0, 2, 2, 0]} isAnimationActive={false} />
                    <Bar dataKey="short" name="Short" fill={palette.rose} radius={[0, 2, 2, 0]} isAnimationActive={false} />
                    <Bar dataKey="spread" name="Spread" fill={palette.violet} radius={[0, 2, 2, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Menunggu data anatomi COT." : "Awaiting COT anatomy data."}
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Arti Setiap Pelaku CFTC & Sinyal Riset COT" : "CFTC Participant Guide & COT Research Signals"}
            stage="LOCAL"
            glossaryKey="cot_swap_dealer"
          >
            <div className="space-y-2 text-xs">
              {latestAnatomy.map((row) => (
                <div key={row.code} className="hairline-subtle flex items-start justify-between gap-2 p-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <span>{row.category}</span>
                      {row.glossary && (
                        <button
                          type="button"
                          onClick={() => openGlossary(row.glossary!)}
                          style={{ color: "var(--accent-phi)" }}
                          title="Buka Glosarium"
                        >
                          <BookOpen size={13} />
                        </button>
                      )}
                    </div>
                    {row.meaning && (
                      <div className="mt-0.5 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                        {row.meaning}
                      </div>
                    )}
                    <div className="mt-1 font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                      L {formatNumber(row.long, 0)} · S {formatNumber(row.short, 0)} · Spr {formatNumber(row.spread, 0)}
                      {row.changeNet !== null ? ` · ΔNet ${row.changeNet >= 0 ? "+" : ""}${formatNumber(row.changeNet, 0)}` : ""}
                      {row.top4Long !== null ? ` · Top4 L/S ${row.top4Long}%/${row.top4Short ?? "—"}%` : ""}
                    </div>
                  </div>
                  <div className="font-mono-num shrink-0 text-right">
                    <div
                      className="font-semibold"
                      style={{ color: row.net >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}
                    >
                      {row.net >= 0 ? "+" : ""}
                      {formatNumber(row.net, 0)}
                    </div>
                    <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                      {formatSigned(row.netPctOi, 1)}% OI
                    </div>
                  </div>
                </div>
              ))}

              {cotSummary?.research_signals && cotSummary.research_signals.length > 0 && (
                <div className="pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                  <div className="mb-1.5 font-mono-num text-[10px] font-semibold uppercase" style={{ color: "var(--accent-phi)" }}>
                    {isId ? `Sinyal Riset COT Aktif (${cotSummary.research_signals.length})` : `Active COT Research Signals (${cotSummary.research_signals.length})`}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cotSummary.research_signals.map((sig) => (
                      <span
                        key={sig.signal_id}
                        className="font-mono-num rounded-[3px] px-2 py-0.5 text-[10px]"
                        style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
                      >
                        {sig.signal_id}: <strong>{sig.state ?? formatSigned(sig.value, 2)}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </FunnelPanel>
        </div>
      </div>
    </div>
  )
}
