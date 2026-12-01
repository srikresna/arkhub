import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from "recharts"
import { formatPrice } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { asNumber, asRecord, asString, trendTone, unwrapLevelsRoot, type JsonMap } from "./deskHelpers"

interface AmtProfileViewProps {
  readonly symbol: string
  readonly levelsData: JsonMap | null
  readonly asOfUtc: string | null | undefined
  readonly livePrice: number | null
  readonly currentOffset: number
  readonly isId: boolean
}

const SESSION_SPECS: readonly (readonly [string, string])[] = [
  ["asia", "Asia"],
  ["singapore", "Singapore"],
  ["frankfurt", "Frankfurt"],
  ["pre_london", "Pre-London"],
  ["london_desk", "London"],
  ["q2_london_quarter", "Q2 London"],
  ["overlap", "LDN/NY"],
  ["ny_regular", "NY Regular"]
]

export function AmtProfileView({
  symbol,
  levelsData,
  asOfUtc,
  livePrice,
  currentOffset,
  isId
}: AmtProfileViewProps) {
  const [ipdaGroup, setIpdaGroup] = useState<"intraday" | "swing">("intraday")

  const shift = (n: number | null): number | null =>
    n !== null ? Number((n + currentOffset).toFixed(4)) : null

  const { flat, auction } = useMemo(() => unwrapLevelsRoot(levelsData), [levelsData])

  const sessionRows = useMemo(() => {
    const profiles = asRecord(auction.session_profiles) ?? {}
    const out: {
      readonly key: string
      readonly label: string
      readonly val: number
      readonly poc: number
      readonly vah: number
      readonly range: number
      readonly vwap: number | null
      readonly volume: number | null
    }[] = []

    const priorVal = shift(asNumber(flat.VAL ?? flat.val))
    const priorPoc = shift(asNumber(flat.POC ?? flat.poc))
    const priorVah = shift(asNumber(flat.VAH ?? flat.vah))
    if (priorVal !== null && priorPoc !== null && priorVah !== null) {
      out.push({
        key: "prior_day",
        label: isId ? "Kemarin (T-1)" : "Prior Day",
        val: priorVal,
        poc: priorPoc,
        vah: priorVah,
        range: Number((priorVah - priorVal).toFixed(4)),
        vwap: shift(asNumber(flat.VWAP ?? flat.vwap)),
        volume: null
      })
    }

    const onCva = asRecord(auction.overnight_cva)
    const onVal = shift(asNumber(onCva?.c_val))
    const onPoc = shift(asNumber(onCva?.c_poc))
    const onVah = shift(asNumber(onCva?.c_vah))
    if (onVal !== null && onPoc !== null && onVah !== null) {
      out.push({
        key: "overnight",
        label: "Overnight CVA",
        val: onVal,
        poc: onPoc,
        vah: onVah,
        range: Number((onVah - onVal).toFixed(4)),
        vwap: null,
        volume: asNumber(onCva?.total_volume)
      })
    }

    for (const [k, label] of SESSION_SPECS) {
      const p = asRecord(profiles[k])
      if (!p) continue
      const vLow = shift(asNumber(p.val))
      const vPoc = shift(asNumber(p.poc))
      const vHigh = shift(asNumber(p.vah))
      if (vLow === null || vPoc === null || vHigh === null) continue
      out.push({
        key: k,
        label,
        val: vLow,
        poc: vPoc,
        vah: vHigh,
        range: Number((vHigh - vLow).toFixed(4)),
        vwap: shift(asNumber(p.vwap)),
        volume: asNumber(p.total_volume)
      })
    }
    return out
  }, [auction, flat, currentOffset, isId])

  const nakedPocs = useMemo(() => {
    const hier = asRecord(auction.hierarchical_naked_pocs) ?? {}
    const tiers: readonly (readonly [string, string])[] = [
      ["sub_quarter_90m_npocs", "Tier 1 · 90m Sub-Quarter"],
      ["session_naked_pocs", "Tier 2 · Session nPOC"],
      ["weekly_virgin_pocs", "Tier 3 · Weekly Virgin"],
      ["monthly_virgin_pocs", "Tier 4 · Monthly Virgin"],
      ["yearly_virgin_pocs", "Tier 5 · Yearly Virgin"]
    ]
    return tiers.map(([k, label]) => {
      const item = asRecord(hier[k])
      const aboveObj = asRecord(item?.nearest_naked_poc_above)
      const belowObj = asRecord(item?.nearest_naked_poc_below)
      const abovePrice = shift(asNumber(aboveObj?.poc ?? item?.nearest_naked_poc_above))
      const belowPrice = shift(asNumber(belowObj?.poc ?? item?.nearest_naked_poc_below))
      return {
        key: k,
        label,
        total: asNumber(item?.total_naked_pocs) ?? 0,
        abovePrice,
        aboveDate: asString(aboveObj?.session_id ?? aboveObj?.period ?? aboveObj?.date),
        belowPrice,
        belowDate: asString(belowObj?.session_id ?? belowObj?.period ?? belowObj?.date)
      }
    })
  }, [auction, currentOffset])

  const ipdaRows = useMemo(() => {
    const raw = asRecord(auction.ipda_data_ranges) ?? {}
    const keys =
      ipdaGroup === "intraday"
        ? ["4H", "8H", "12H", "1D", "2D", "3D"]
        : ["5D", "10D", "15D", "20D", "40D", "60D"]
    return keys
      .map((k) => {
        const row = asRecord(raw[k])
        const high = shift(asNumber(row?.high))
        const low = shift(asNumber(row?.low))
        if (high === null || low === null) return null
        return {
          horizon: k,
          high,
          low,
          mid: shift(asNumber(row?.midpoint)),
          poc: shift(asNumber(row?.composite_poc)),
          vah: shift(asNumber(row?.composite_vah)),
          val: shift(asNumber(row?.composite_val)),
          range: asNumber(row?.range)
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [auction, ipdaGroup, currentOffset])

  const onCva = asRecord(auction.overnight_cva)
  const measured = asRecord(onCva?.dalton_measured_move)
  const migration = asRecord(auction.session_value_migration)
  const vpocAlign = asRecord(auction.vpoc_tpoc_alignment)
  const singlePrints = Array.isArray(flat.TPO_SINGLE_PRINTS)
    ? flat.TPO_SINGLE_PRINTS
    : Array.isArray(auction.tpo_single_prints)
      ? auction.tpo_single_prints
      : []

  const priceDomain = useMemo<[number, number] | ["auto", "auto"]>(() => {
    if (sessionRows.length === 0) return ["auto", "auto"]
    const lows = sessionRows.map((r) => r.val)
    const highs = sessionRows.map((r) => r.vah)
    if (livePrice !== null) {
      lows.push(livePrice)
      highs.push(livePrice)
    }
    const min = Math.min(...lows)
    const max = Math.max(...highs)
    const pad = Math.max((max - min) * 0.12, 0.001)
    return [Number((min - pad).toFixed(4)), Number((max + pad).toFixed(4))]
  }, [sessionRows, livePrice])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FunnelPanel
            title={
              isId
                ? `Perbandingan Value Area Antar Sesi · ${symbol}`
                : `Cross-Session Value Area Ladder · ${symbol}`
            }
            stage="LOCAL"
            glossaryKey="amt_levels"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Setiap batang menunjukkan area harga 'wajar' (70% volume antara VAL hingga VAH) di tiap sesi. Garis emas adalah POC (harga paling ramai). Jika Value Area naik bertahap dari Asia → London → NY, pembeli menguasai lelang."
                : "Each bar maps fair value (70% volume between VAL and VAH) per session; the gold line tracks POC. Rising Value Areas across Asia → London → NY confirm buyer migration."
            }
          >
            {sessionRows.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={sessionRows} margin={{ left: 6, right: 16, top: 8, bottom: 4 }}>
                    <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                    <YAxis
                      domain={priceDomain}
                      tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                      width={58}
                    />
                    <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                    {livePrice !== null && (
                      <ReferenceLine
                        y={livePrice}
                        stroke="var(--semantic-profit)"
                        strokeDasharray="4 3"
                        label={{
                          value: `LIVE ${formatPrice(livePrice)}`,
                          fill: "var(--semantic-profit)",
                          fontSize: 10,
                          position: "insideTopRight"
                        }}
                      />
                    )}
                    <Bar dataKey="val" stackId="va" fill="transparent" name="VAL Base" legendType="none" />
                    <Bar
                      dataKey="range"
                      stackId="va"
                      fill="rgba(212, 178, 106, 0.28)"
                      stroke="var(--accent-phi)"
                      name={isId ? "Rentang VA (VAH−VAL)" : "VA Width (VAH−VAL)"}
                      radius={[2, 2, 2, 2]}
                    />
                    <Line
                      type="monotone"
                      dataKey="poc"
                      name="POC"
                      stroke="var(--accent-phi)"
                      strokeWidth={2.2}
                      dot={{ r: 3.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="vah"
                      name="VAH"
                      stroke="#60a5fa"
                      strokeWidth={1.3}
                      strokeDasharray="3 3"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="hairline-subtle flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Belum ada profil sesi intraday untuk simbol ini pada sesi berjalan."
                  : "No intraday session profiles computed yet for this symbol."}
              </div>
            )}

            {sessionRows.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[var(--ink-muted)]">
                      <th className="py-1.5 pr-2">{isId ? "Sesi" : "Session"}</th>
                      <th className="py-1.5 pr-2">VAL</th>
                      <th className="py-1.5 pr-2">POC</th>
                      <th className="py-1.5 pr-2">VAH</th>
                      <th className="py-1.5">VWAP</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num">
                    {sessionRows.map((r) => (
                      <tr key={r.key} className="border-b border-border/60">
                        <td className="py-1.5 pr-2 font-medium text-foreground">{r.label}</td>
                        <td className="py-1.5 pr-2 text-[var(--ink-secondary)]">{formatPrice(r.val)}</td>
                        <td className="py-1.5 pr-2 font-semibold text-[var(--accent-phi)]">
                          {formatPrice(r.poc)}
                        </td>
                        <td className="py-1.5 pr-2 text-[var(--ink-secondary)]">{formatPrice(r.vah)}</td>
                        <td className="py-1.5 text-[var(--ink-muted)]">{formatPrice(r.vwap)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </FunnelPanel>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <FunnelPanel
            title={isId ? "Anatomi Lelang & Bentuk Profil (TPO)" : "Auction Anatomy & Profile Shape"}
            stage="LOCAL"
            glossaryKey="amt_levels"
            beginnerSummary={
              isId
                ? "Bentuk profil (P = short covering naik, b = long liquidation turun, D = seimbang, B = distribusi ganda) membantu mengetahui siapa yang dominan hari ini."
                : "Profile shape (P, b, D, B), VPOC-TPOC alignment, and auction extremes expose institutional inventory behavior."
            }
          >
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Profile Shape
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
                  {asString(auction.profile_shape) ?? "—"}
                </div>
                <div className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {asString(auction.profile_meaning) ?? (isId ? "Menunggu bar penuh" : "Awaiting bars")}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  VPOC vs TPOC
                </div>
                <div className="mt-1">
                  <Badge variant={trendTone(asString(vpocAlign?.relationship))}>
                    {asString(vpocAlign?.relationship) ?? "BALANCED"}
                  </Badge>
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                  {asString(vpocAlign?.interpretation) ?? "—"}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Ekstrem Atas / Bawah" : "High / Low Extremes"}
                </div>
                <div className="font-mono-num mt-1 space-y-0.5 text-[11px]">
                  <div>H: {asString(auction.high_auction_structure) ?? "—"}</div>
                  <div>L: {asString(auction.low_auction_structure) ?? "—"}</div>
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Migrasi Sesi (LDN vs Asia)" : "Value Migration"}
                </div>
                <div className="mt-1">
                  <Badge variant={trendTone(asString(migration?.bias))}>
                    {asString(migration?.bias) ?? "NEUTRAL"}
                  </Badge>
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                  {asString(migration?.relationship) ?? "—"}
                </div>
              </div>
            </div>

            {measured && (
              <div className="mt-3 rounded-[4px] border border-border bg-secondary/60 p-2.5 text-xs">
                <div className="font-mono-num mb-1.5 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                  Dalton Overnight CVA Measured Move
                </div>
                <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-[var(--ink-muted)]">Upside Target: </span>
                    <span className="font-semibold text-[var(--semantic-profit)]">
                      {formatPrice(shift(asNumber(measured.upside_breakout_target)))}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--ink-muted)]">Downside Target: </span>
                    <span className="font-semibold text-[var(--semantic-loss)]">
                      {formatPrice(shift(asNumber(measured.downside_breakout_target)))}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {singlePrints.length > 0 && (
              <div className="mt-3">
                <div className="font-mono-num mb-1 text-[10px] text-[var(--ink-muted)] uppercase">
                  TPO Single Prints ({singlePrints.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {singlePrints.slice(0, 10).map((sp, i) => {
                    const num = asNumber(sp)
                    return (
                      <Badge key={i} variant="outline">
                        {num !== null ? formatPrice(shift(num)) : String(sp)}
                      </Badge>
                    )
                  })}
                </div>
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FunnelPanel
            title={isId ? "Peta Magnet Virgin / Naked POC (5 Tier)" : "Hierarchical Naked / Virgin POC Magnets"}
            stage="LOCAL"
            glossaryKey="amt_levels"
            beginnerSummary={
              isId
                ? "Naked POC adalah harga ramai masa lalu yang belum pernah disentuh ulang. Pasar sering tertarik ke level ini sebagai target likuiditas (di atas = magnet naik, di bawah = magnet turun)."
                : "Untested historical Points of Control act as liquidity magnets above and below spot across 90m to yearly horizons."
            }
          >
            <div className="space-y-2 text-xs">
              {nakedPocs.map((tier) => (
                <div
                  key={tier.key}
                  className="rounded-[4px] border border-border bg-secondary p-2.5"
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-medium text-foreground">{tier.label}</span>
                    <Badge variant="outline">{tier.total} nPOC</Badge>
                  </div>
                  <div className="font-mono-num grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-[3px] bg-card px-2 py-1">
                      <div className="text-[10px] text-[var(--semantic-profit)]">↗ {isId ? "Di Atas" : "Above"}</div>
                      <div className="font-semibold">
                        {tier.abovePrice !== null ? formatPrice(tier.abovePrice) : "—"}
                      </div>
                      {tier.aboveDate && (
                        <div className="text-[9px] text-[var(--ink-muted)]">{tier.aboveDate}</div>
                      )}
                    </div>
                    <div className="rounded-[3px] bg-card px-2 py-1">
                      <div className="text-[10px] text-[var(--semantic-loss)]">↘ {isId ? "Di Bawah" : "Below"}</div>
                      <div className="font-semibold">
                        {tier.belowPrice !== null ? formatPrice(tier.belowPrice) : "—"}
                      </div>
                      {tier.belowDate && (
                        <div className="text-[9px] text-[var(--ink-muted)]">{tier.belowDate}</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-7">
          <FunnelPanel
            title={isId ? "Matriks Rentang IPDA & Composite Value Area" : "IPDA Multi-Horizon & Composite Value Area"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Menunjukkan titik tengah (50% equilibrium), batas atas/bawah, serta Composite POC dari jendela 4 jam hingga 60 hari untuk mengetahui apakah harga sedang mahal (premium) atau murah (discount)."
                : "Maps High, Low, 50% Midpoint, and Composite POC/VAH/VAL across 4H–60D lookbacks to gauge premium vs discount."
            }
            headerRight={
              <Tabs
                value={ipdaGroup}
                onValueChange={(v) => setIpdaGroup(v === "swing" ? "swing" : "intraday")}
              >
                <TabsList className="h-6">
                  <TabsTrigger value="intraday" className="h-5 px-2 text-[10px]">
                    4H – 3D
                  </TabsTrigger>
                  <TabsTrigger value="swing" className="h-5 px-2 text-[10px]">
                    5D – 60D
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            }
          >
            {ipdaRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[var(--ink-muted)]">
                      <th className="py-1.5 pr-2">Horizon</th>
                      <th className="py-1.5 pr-2">Low</th>
                      <th className="py-1.5 pr-2">VAL</th>
                      <th className="py-1.5 pr-2">cPOC</th>
                      <th className="py-1.5 pr-2">VAH</th>
                      <th className="py-1.5 pr-2">High</th>
                      <th className="py-1.5">{isId ? "Posisi Harga" : "Spot Pos"}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num">
                    {ipdaRows.map((r) => {
                      const pct =
                        livePrice !== null && r.high > r.low
                          ? Math.max(0, Math.min(100, ((livePrice - r.low) / (r.high - r.low)) * 100))
                          : null
                      return (
                        <tr key={r.horizon} className="border-b border-border/60">
                          <td className="py-2 pr-2 font-semibold text-[var(--accent-phi)]">{r.horizon}</td>
                          <td className="py-2 pr-2 text-[var(--ink-secondary)]">{formatPrice(r.low)}</td>
                          <td className="py-2 pr-2 text-[var(--ink-muted)]">{formatPrice(r.val)}</td>
                          <td className="py-2 pr-2 font-semibold text-foreground">{formatPrice(r.poc)}</td>
                          <td className="py-2 pr-2 text-[var(--ink-muted)]">{formatPrice(r.vah)}</td>
                          <td className="py-2 pr-2 text-[var(--ink-secondary)]">{formatPrice(r.high)}</td>
                          <td className="py-2">
                            {pct !== null ? (
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary">
                                  <div
                                    className="h-full rounded-full bg-[var(--accent-phi)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] text-[var(--ink-secondary)]">
                                  {pct.toFixed(0)}%
                                </span>
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Data IPDA belum tersedia untuk simbol ini." : "No IPDA range data available."}
              </div>
            )}
          </FunnelPanel>
        </div>
      </div>
    </div>
  )
}
