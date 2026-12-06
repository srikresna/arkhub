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
import {
  computeCotData,
  COT_CONTRACT_LABELS,
  formatContractLabel
} from "./cotHelpers"
import { humanizeFlowToken } from "./flowLabels"

export { COT_CONTRACT_LABELS, formatContractLabel }

interface CotFunnelSectionProps {
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly summary: Record<string, unknown> | null
  readonly activeEntity: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
  readonly openGlossary: (key: string) => void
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

  const { latestAnatomy, historySeries, zScoreSeries, isFinancial, isLegacy, latestDate } = useMemo(
    () => computeCotData(rawRows, targetEntity, cotScope, isId),
    [rawRows, targetEntity, cotScope, isId]
  )

  const cotSummary = summary as {
    readonly contracts?: readonly { readonly contract_code?: string; readonly z?: number; readonly state?: string }[]
    readonly research_signals?: readonly {
      readonly signal_id?: string
      readonly value?: number | null
      readonly state?: string | null
      readonly ts?: string | null
    }[]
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
                COT Z: {formatSigned(activeContractZ.z, 2)} · {humanizeFlowToken(activeContractZ.state)}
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
              className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] uppercase sm:min-h-7"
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
                  <LineChart data={[...historySeries]} margin={{ left: 4, right: 12, top: 6, bottom: 4 }}>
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
                  <ComposedChart data={[...zScoreSeries]} margin={{ left: 0, right: 10, top: 6, bottom: 4 }}>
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
                      name={isFinancial ? "Lev Funds Z" : isLegacy ? "Non-Commercial Z" : "Managed Money Z"}
                      stroke={palette.gold}
                      fill={palette.goldFill}
                      strokeWidth={2}
                      connectNulls
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="secondZ"
                      name={isFinancial ? "Asset Manager Z" : isLegacy ? "Commercial Z" : "Producer Z"}
                      stroke={palette.blue}
                      strokeWidth={1.6}
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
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
            title={
              isId
                ? `Chart 3 · Anatomi Mentah Kontrak (Long · Short · Spread · ${latestDate})`
                : `Chart 3 · Raw Contract Anatomy (Long · Short · Spread · ${latestDate})`
            }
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
                  <BarChart data={[...latestAnatomy]} layout="vertical" margin={{ left: 12, right: 16 }}>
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
                          className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] sm:min-h-6 sm:min-w-6"
                          style={{ color: "var(--accent-phi)" }}
                          title={isId ? "Buka Glosarium" : "Open Glossary"}
                          aria-label={isId ? "Buka Glosarium" : "Open Glossary"}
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
                        {humanizeFlowToken(sig.signal_id)}: <strong>{sig.state ? humanizeFlowToken(sig.state) : formatSigned(sig.value, 2)}</strong>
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
