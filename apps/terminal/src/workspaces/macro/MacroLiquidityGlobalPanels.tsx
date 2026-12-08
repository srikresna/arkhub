import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts"
import type { WatchDataDisclosures, WatchDomainRawRow } from "@/lib/api"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_BAR_CURSOR, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { parseSomaSummary } from "./macroHelpers"
import { MacroDisclosurePill } from "./MacroDisclosurePill"

export interface LiquiditySeriesInput {
  readonly series_id?: string
  readonly latest?: { readonly ts?: string; readonly value?: number } | null
}

export interface LiquidityHistoryInput {
  readonly ts: string
  readonly walcl_b: number
  readonly tga_b: number
  readonly rrp_b: number
  readonly net_liquidity_b: number
}

interface MacroNetLiquidityPanelProps {
  readonly isId: boolean
  readonly asOfUtc: string | null | undefined
  readonly liquiditySeries: readonly LiquiditySeriesInput[]
  readonly liquidityHistory: readonly LiquidityHistoryInput[]
  readonly disclosures?: WatchDataDisclosures | null
}

export function MacroNetLiquidityPanel({
  isId,
  asOfUtc,
  liquiditySeries,
  liquidityHistory,
  disclosures
}: MacroNetLiquidityPanelProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const latestNetLiq = liquidityHistory.length > 0 ? liquidityHistory[liquidityHistory.length - 1] : null

  return (
    <FunnelPanel
      title={isId ? "Likuiditas Bersih The Fed (WALCL − TGA − RRP · Miliar USD)" : "Fed Net Liquidity (WALCL − TGA − RRP · $B)"}
      stage="LOCAL"
      glossaryKey="pillar_e"
      asOfUtc={asOfUtc}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {latestNetLiq && (
            <Badge variant="phi">
              ${(latestNetLiq.net_liquidity_b / 1000).toFixed(2)}T
            </Badge>
          )}
          <MacroDisclosurePill
            kind="pillar_e"
            isId={isId}
            apiNote={disclosures?.pillarEQtBaseline}
          />
        </div>
      }
      beginnerSummary={
        isId
          ? "Uang bersih yang beredar di pasar modal = Neraca The Fed dikurangi kas Departemen Keuangan (TGA) dan dana parkir bank (RRP). Kenaikan likuiditas bersih cenderung mendukung saham, emas, dan kripto."
          : "Effective market liquidity equals Fed Assets minus Treasury General Account minus Reverse Repo take-up."
      }
    >
      {liquidityHistory.length > 1 && (
        <div className="mb-3 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={[...liquidityHistory]} margin={{ left: 4, right: 10 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={24} />
              <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} domain={["auto", "auto"]} />
              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="net_liquidity_b" name="Net Liquidity ($B)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={2} isAnimationActive={false} />
              <Line type="monotone" dataKey="walcl_b" name="Fed WALCL ($B)" stroke={palette.blue} strokeWidth={1.6} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {liquiditySeries.map((s) => {
          const rawVal = s.latest?.value
          const sid = s.series_id ?? ""
          const isMillions = sid === "FRED:WALCL" || sid === "FISCAL:TGA_DAILY"
          const displayVal =
            rawVal !== undefined
              ? isMillions
                ? `$${(rawVal / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}B`
                : `$${rawVal.toLocaleString("en-US", { maximumFractionDigits: 2 })}B`
              : "—"
          const rawSub =
            rawVal !== undefined
              ? isMillions
                ? `${rawVal.toLocaleString("en-US", { maximumFractionDigits: 0 })} $M`
                : `${rawVal.toLocaleString("en-US", { maximumFractionDigits: 2 })} $B`
              : ""
          return (
            <button
              key={sid}
              type="button"
              onClick={() => sid && openSeriesProvenance(sid)}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--accent-phi)]">
                {sid.replace(/^[^:]+:/, "")}
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {displayVal}
              </div>
              <div className="font-mono-num flex items-center justify-between gap-1 text-[10px] text-[var(--ink-muted)]">
                <span>{s.latest?.ts ?? "—"}</span>
                {rawSub && <span className="truncate">{rawSub}</span>}
              </div>
            </button>
          )
        })}
      </div>
    </FunnelPanel>
  )
}

interface MacroSomaHoldingsPanelProps {
  readonly isId: boolean
  readonly somaRaw: readonly WatchDomainRawRow[]
  readonly deepBundles: Record<string, unknown> | null | undefined
}

export function MacroSomaHoldingsPanel({
  isId,
  somaRaw,
  deepBundles
}: MacroSomaHoldingsPanelProps) {
  const { theme } = useTerminal()
  const palette = useChartPalette(theme)
  const somaParsed = useMemo(() => parseSomaSummary(somaRaw), [somaRaw])

  const somaAgencyOps = (deepBundles?.soma_agency_ops ?? null) as {
    readonly agency_summary?: {
      readonly as_of_date: string
      readonly mbs_b: number
      readonly cmbs_b: number
      readonly agency_debts_b: number
      readonly total_b: number
      readonly delta_wk_b?: number | null
    } | null
    readonly agency_issuers?: readonly {
      readonly issuer: string
      readonly n_cusips: number
      readonly face_b: number
    }[]
    readonly fed_operations?: readonly {
      readonly date: string
      readonly family: string
      readonly direction: string
      readonly amount_b: number
    }[]
  } | null

  return (
    <FunnelPanel
      title={isId ? "Portofolio SOMA The Fed & Tren Jatuh Tempo (WAM)" : "Fed SOMA Holdings & Weighted Average Maturity (WAM)"}
      stage="LOCAL"
      glossaryKey="soma_agency_ops"
      headerRight={
        <GlossaryTerm
          termKey="soma_wam"
          label="WAM"
          className="text-[11px]"
        />
      }
      beginnerSummary={
        isId
          ? "Menunjukkan isi obligasi milik The Fed (Bills, Notes/Bonds, TIPS, MBS) dan berapa banyak yang akan jatuh tempo dalam 30–90 hari ke depan (kecepatan QT)."
          : "Breaks down Fed SOMA security holdings, upcoming 30d/90d roll-off supply, and portfolio maturity profile."
      }
    >
      <div className="space-y-3">
        {somaParsed.totals && (
          <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Total Par</div>
              <div className="font-mono-num font-semibold">${somaParsed.totals.totalParB.toLocaleString("en-US")}B</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{somaParsed.latestDate ?? "—"}</div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Roll-off 30D</div>
              <div className="font-mono-num font-semibold text-[var(--semantic-warn)]">${somaParsed.totals.roll30B.toLocaleString("en-US")}B</div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Roll-off 90D</div>
              <div className="font-mono-num font-semibold text-[var(--semantic-loss)]">${somaParsed.totals.roll90B.toLocaleString("en-US")}B</div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">
                <GlossaryTerm termKey="soma_wam" label="WAM" className="text-[10px]" /> / CUSIPs
              </div>
              <div className="font-mono-num font-semibold">
                {somaParsed.totals.avgMaturityYears !== null ? `${somaParsed.totals.avgMaturityYears}y` : "—"}
              </div>
              {somaParsed.totals.nCusips !== null && (
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{somaParsed.totals.nCusips} CUSIP</div>
              )}
            </div>
          </div>
        )}

        {somaParsed.breakdown.length > 0 ? (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={somaParsed.breakdown} margin={{ left: 0, right: 12 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="type" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={48} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_BAR_CURSOR} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="parB" name="Total Par ($B)" fill={palette.gold} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
            {isId ? "Menunggu sinkronisasi SOMA." : "Awaiting SOMA summary."}
          </div>
        )}

        {somaParsed.wamHistory.length > 1 && (
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={somaParsed.wamHistory} margin={{ left: 0, right: 12 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={20} />
                <YAxis domain={["auto", "auto"]} unit="y" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                <Line type="monotone" dataKey="wamYears" name="SOMA WAM (Years)" stroke={palette.blue} strokeWidth={1.8} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {somaAgencyOps?.agency_summary && (
          <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Agency MBS</div>
              <div className="font-mono-num font-semibold">${somaAgencyOps.agency_summary.mbs_b.toLocaleString("en-US")}B</div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{somaAgencyOps.agency_summary.as_of_date}</div>
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Total Agency</div>
              <div className="font-mono-num font-semibold">${somaAgencyOps.agency_summary.total_b.toLocaleString("en-US")}B</div>
              {somaAgencyOps.agency_summary.delta_wk_b !== null && somaAgencyOps.agency_summary.delta_wk_b !== undefined && (
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                  Δ1w {somaAgencyOps.agency_summary.delta_wk_b > 0 ? `+${somaAgencyOps.agency_summary.delta_wk_b}` : somaAgencyOps.agency_summary.delta_wk_b}B
                </div>
              )}
            </div>
            <div className="rounded-[4px] border border-border bg-secondary p-2">
              <div className="text-[10px] text-[var(--ink-muted)]">Fed Desk Ops</div>
              <div className="font-mono-num font-semibold">
                {somaAgencyOps.fed_operations?.[0]
                  ? `${somaAgencyOps.fed_operations[0].family.toUpperCase()} $${somaAgencyOps.fed_operations[0].amount_b.toFixed(2)}B`
                  : "—"}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {somaAgencyOps.fed_operations?.[0]?.date ?? "—"}
              </div>
            </div>
          </div>
        )}

        {somaAgencyOps?.agency_issuers && somaAgencyOps.agency_issuers.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Komposisi Penerbit Agency SOMA (FNMA / FHLMC / MBS / CMBS)" : "SOMA Agency Issuers Breakdown (FNMA / FHLMC / MBS / CMBS)"}
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
              {somaAgencyOps.agency_issuers.map((iss) => (
                <div key={iss.issuer} className="rounded-[4px] border border-border bg-secondary p-2">
                  <div className="font-mono-num truncate text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                    {iss.issuer}
                  </div>
                  <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                    ${iss.face_b.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}B
                  </div>
                  <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                    {iss.n_cusips.toLocaleString("en-US")} CUSIPs
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </FunnelPanel>
  )
}

interface MacroG3GlobalLiquidityPanelProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly disclosures?: WatchDataDisclosures | null
}

export function MacroG3GlobalLiquidityPanel({
  isId,
  deepBundles,
  disclosures
}: MacroG3GlobalLiquidityPanelProps) {
  const { openSeriesProvenance, theme } = useTerminal()
  const palette = useChartPalette(theme)

  const g4Liq = (deepBundles?.g4_liquidity ?? null) as {
    readonly latest?: {
      readonly ts: string
      readonly fed_usd_t: number
      readonly ecb_usd_t?: number | null
      readonly boj_usd_t?: number | null
      readonly g3_total_usd_t: number
      readonly delta_13w_b: number
      readonly delta_13w_pct: number
      readonly state: string
    } | null
    readonly history?: readonly {
      readonly ts: string
      readonly g3_total_usd_t: number
      readonly fed_usd_t: number
      readonly ecb_usd_t?: number | null
      readonly boj_usd_t?: number | null
    }[]
  } | null

  return (
    <FunnelPanel
      title={isId ? "Likuiditas Bank Sentral Global dalam USD (Fed + ECB + BoJ)" : "Global Central Bank Liquidity in USD (Fed + ECB + BoJ)"}
      stage="LOCAL"
      glossaryKey="g4_global_liquidity"
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <MacroDisclosurePill
            kind="pillar_e"
            isId={isId}
            apiNote={disclosures?.pillarEQtBaseline}
          />
          {g4Liq?.latest && (
            <Badge variant={g4Liq.latest.delta_13w_b > 150 ? "profit" : g4Liq.latest.delta_13w_b < -150 ? "loss" : "outline"}>
              ${g4Liq.latest.g3_total_usd_t.toFixed(2)}T · Δ13w {g4Liq.latest.delta_13w_b > 0 ? `+${g4Liq.latest.delta_13w_b}` : g4Liq.latest.delta_13w_b}B
            </Badge>
          )}
        </div>
      }
      beginnerSummary={
        isId
          ? "Menggabungkan neraca The Fed, ECB, dan Bank of Japan yang dikonversi ke USD menggunakan kurs harian H.10 untuk mengukur aliran likuiditas dolar global lintas negara."
          : "Aggregates Fed, ECB, and Bank of Japan balance sheets normalized into USD via daily H.10 FX rates."
      }
    >
      {g4Liq?.history && g4Liq.history.length > 1 ? (
        <div className="space-y-2.5">
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={[...g4Liq.history]} margin={{ left: 0, right: 10 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                <YAxis domain={["auto", "auto"]} unit="T" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={44} />
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                <Area type="monotone" dataKey="g3_total_usd_t" name="G3 Total ($T)" stroke={palette.gold} fill={palette.goldFill} strokeWidth={2} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {g4Liq.latest && (
            <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
              <button type="button" onClick={() => openSeriesProvenance("FRED:WALCL")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">Fed (USD)</div>
                <div className="font-mono-num font-semibold">${g4Liq.latest.fed_usd_t.toFixed(2)}T</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("FRED:ECBASSETSW")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">ECB (USD)</div>
                <div className="font-mono-num font-semibold">{g4Liq.latest.ecb_usd_t != null ? `$${g4Liq.latest.ecb_usd_t.toFixed(2)}T` : "—"}</div>
              </button>
              <button type="button" onClick={() => openSeriesProvenance("FRED:JPNASSETS")} className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]">
                <div className="text-[10px] text-[var(--ink-muted)]">BoJ (USD)</div>
                <div className="font-mono-num font-semibold">{g4Liq.latest.boj_usd_t != null ? `$${g4Liq.latest.boj_usd_t.toFixed(2)}T` : "—"}</div>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="hairline-subtle flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu sinkronisasi neraca ECB & BoJ." : "Awaiting ECB & BoJ balance sheet series."}
        </div>
      )}
    </FunnelPanel>
  )
}
