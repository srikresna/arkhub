import { useMemo, useState } from "react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { GlobeHemisphereWest } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  QuantSovereignGbond,
  QuantSovereignSpreadEntry,
  QuantSovereignYieldEntry
} from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type GbondChartMode = "spreads" | "yields"

const G10_META: readonly {
  readonly code: string
  readonly nameEn: string
  readonly nameId: string
  readonly series10y: string
}[] = [
  { code: "DE", nameEn: "Germany", nameId: "Jerman", series10y: "EODHD:GBOND_DE10Y" },
  { code: "IT", nameEn: "Italy", nameId: "Italia", series10y: "EODHD:GBOND_IT10Y" },
  { code: "FR", nameEn: "France", nameId: "Prancis", series10y: "EODHD:GBOND_FR10Y" },
  { code: "UK", nameEn: "United Kingdom", nameId: "Inggris", series10y: "EODHD:GBOND_UK10Y" },
  { code: "JP", nameEn: "Japan", nameId: "Jepang", series10y: "EODHD:GBOND_JP10Y" },
  { code: "AU", nameEn: "Australia", nameId: "Australia", series10y: "EODHD:GBOND_AU10Y" },
  { code: "CA", nameEn: "Canada", nameId: "Kanada", series10y: "EODHD:GBOND_CA10Y" },
  { code: "CH", nameEn: "Switzerland", nameId: "Swiss", series10y: "EODHD:GBOND_CH10Y" },
  { code: "CN", nameEn: "China", nameId: "Tiongkok", series10y: "EODHD:GBOND_CN10Y" },
  { code: "ID", nameEn: "Indonesia", nameId: "Indonesia", series10y: "EODHD:GBOND_ID10Y" }
]

type ExtendedYieldEntry = QuantSovereignYieldEntry & {
  readonly y30?: number | null
  readonly ts30y?: string | null
  readonly chg20d30yBp?: number | null
}

type ExtendedSpreads = QuantSovereignGbond["spreads"] & {
  readonly usCn10y?: QuantSovereignSpreadEntry | null
  readonly usId10y?: QuantSovereignSpreadEntry | null
}

export interface Sovereign30yMeta {
  readonly y30: number
  readonly chg20d30yBp: number | null
}

export function extractSovereign30yMeta(
  row: ExtendedYieldEntry | null | undefined
): Sovereign30yMeta | null {
  if (!row || !isFiniteNum(row.y30)) return null
  return {
    y30: row.y30,
    chg20d30yBp: isFiniteNum(row.chg20d30yBp) ? row.chg20d30yBp : null
  }
}

export function buildCross10yChips(
  spreads: QuantSovereignGbond["spreads"] | null | undefined
): readonly {
  readonly label: string
  readonly entry: QuantSovereignSpreadEntry | null | undefined
}[] {
  const ext = spreads as ExtendedSpreads | null | undefined
  return [
    { label: "US−DE 10Y", entry: ext?.usDe10y },
    { label: "US−JP 10Y", entry: ext?.usJp10y },
    { label: "US−UK 10Y", entry: ext?.usUk10y },
    { label: "US−CH 10Y", entry: ext?.usCh10y },
    { label: "US−CN 10Y", entry: ext?.usCn10y },
    { label: "US−ID 10Y", entry: ext?.usId10y }
  ]
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function btpVariant(state: string | null | undefined): "loss" | "warn" | "profit" | "secondary" {
  if (state === "STRESS") return "loss"
  if (state === "ELEVATED") return "warn"
  if (state === "CALM") return "profit"
  return "secondary"
}

function spreadStateVariant(state: string | null | undefined): "loss" | "warn" | "profit" | "phi" | "secondary" {
  if (state === "STRESS" || state === "WIDE") return "loss"
  if (state === "ELEVATED" || state === "USD_CARRY_WIDE") return "warn"
  if (state === "CALM" || state === "TIGHT" || state === "FOREIGN_CARRY_SUPPORT") return "profit"
  return "secondary"
}

function formatSpreadState(state: string | null | undefined, isId: boolean): string {
  if (!state) return "—"
  if (state === "STRESS") return isId ? "Stres" : "Stress"
  if (state === "ELEVATED") return isId ? "Meningkat" : "Elevated"
  if (state === "CALM") return isId ? "Tenang" : "Calm"
  if (state === "USD_CARRY_WIDE") return isId ? "Carry USD Lebar" : "USD Carry Wide"
  if (state === "FOREIGN_CARRY_SUPPORT") return isId ? "Dukungan Non-USD" : "FX Carry Support"
  if (state === "WIDE") return isId ? "Lebar" : "Wide"
  if (state === "TIGHT") return isId ? "Sempit" : "Tight"
  if (state === "NEUTRAL") return isId ? "Netral" : "Neutral"
  return state
}

function SpreadMetricTile({
  label,
  sublabel,
  entry,
  signed,
  isId
}: {
  readonly label: string
  readonly sublabel: string
  readonly entry: QuantSovereignSpreadEntry | null | undefined
  readonly signed?: boolean
  readonly isId: boolean
}) {
  return (
    <div className="flex flex-col justify-between gap-1.5 rounded-[6px] border border-border bg-secondary/30 p-2.5">
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <div className="font-mono-num text-[10px] font-semibold tracking-wide text-foreground uppercase">
            {label}
          </div>
          <div className="truncate text-[10px] text-[var(--ink-muted)]">{sublabel}</div>
        </div>
        {entry?.state && (
          <Badge variant={spreadStateVariant(entry.state)} className="shrink-0 text-[9px]">
            {formatSpreadState(entry.state, isId)}
          </Badge>
        )}
      </div>

      <div
        className={cn(
          "font-mono-num text-base font-semibold",
          entry && isFiniteNum(entry.valueBp) ? "text-foreground" : "text-[var(--ink-muted)]"
        )}
      >
        {entry && isFiniteNum(entry.valueBp)
          ? `${signed ? formatSigned(entry.valueBp, 1) : formatNumber(entry.valueBp, 1)} bp`
          : "—"}
      </div>

      <div className="font-mono-num flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--ink-secondary)]">
        <span>
          20D:{" "}
          <strong className="text-foreground">
            {entry && isFiniteNum(entry.chg20dBp) ? `${formatSigned(entry.chg20dBp, 1)}bp` : "—"}
          </strong>
        </span>
        <span>
          Z-60D:{" "}
          <strong className="text-foreground">
            {entry && isFiniteNum(entry.z60d) ? `${formatSigned(entry.z60d, 2)}σ` : "—"}
          </strong>
        </span>
      </div>
    </div>
  )
}

export function QuantSovereignGbondPanel({
  sovereignGbond
}: {
  readonly sovereignGbond: QuantSovereignGbond | null | undefined
}) {
  const { locale, theme, openSeriesProvenance } = useTerminal()
  const isId = locale === "id"
  const palette = useChartPalette(theme)
  const [chartMode, setChartMode] = useState<GbondChartMode>("spreads")

  const history = useMemo(() => [...(sovereignGbond?.history ?? [])], [sovereignGbond?.history])

  if (!sovereignGbond) return null

  const spreads = sovereignGbond.spreads
  const btpBund = spreads?.btpBund10y ?? null
  const oatBund = spreads?.oatBund10y ?? null
  const usAu2y = spreads?.usAu2yCarry ?? null
  const usCa2y = spreads?.usCa2yCarry ?? null
  const yieldsMap = sovereignGbond.yields ?? {}

  const cross10yChips = buildCross10yChips(spreads)

  return (
    <Card className="xl:col-span-12">
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
            <GlobeHemisphereWest size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? "Diagnostik Obligasi Sovereign G10 (BTP–Bund, OAT–Bund & Carry 2Y)"
                : "G10 Sovereign GBOND Diagnostics (BTP–Bund, OAT–Bund & 2Y Carry)"}
            </span>
          </CardTitle>
          <CardDescription>
            {isId
              ? "Monitor risiko fragmentasi fiskal Zona Euro (BTP–Bund & OAT–Bund 10Y), diferensial carry 2Y AS terhadap Australia & Kanada, serta matriks yield 2Y/10Y G10."
              : "Monitors Eurozone fiscal fragmentation spreads (BTP–Bund & OAT–Bund 10Y), US–AU & US–CA 2Y FX carry differentials, and G10 2Y/10Y sovereign yields."}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {btpBund && (
            <Badge variant={btpVariant(btpBund.state)}>
              BTP–Bund {formatNumber(btpBund.valueBp, 1)}bp · {formatSpreadState(btpBund.state, isId)}
            </Badge>
          )}
          {sovereignGbond.asOf && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Per" : "As of"} {sovereignGbond.asOf}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {(sovereignGbond.summaryId || sovereignGbond.summaryEn) && (
          <p className="rounded-[5px] border border-border bg-secondary/25 px-3 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {isId ? sovereignGbond.summaryId : sovereignGbond.summaryEn}
          </p>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <SpreadMetricTile
            label="BTP − Bund 10Y"
            sublabel={isId ? "Italia vs Jerman (Fragmentasi Euro)" : "Italy vs Germany (Euro Stress)"}
            entry={btpBund}
            isId={isId}
          />
          <SpreadMetricTile
            label="OAT − Bund 10Y"
            sublabel={isId ? "Prancis vs Jerman (Inti Euro)" : "France vs Germany (Core Euro)"}
            entry={oatBund}
            isId={isId}
          />
          <SpreadMetricTile
            label="US − AU 2Y Carry"
            sublabel={isId ? "Diferensial Carry AUDUSD" : "AUDUSD 2Y Carry Differential"}
            entry={usAu2y}
            signed
            isId={isId}
          />
          <SpreadMetricTile
            label="US − CA 2Y Carry"
            sublabel={isId ? "Diferensial Carry USDCAD" : "USDCAD 2Y Carry Differential"}
            entry={usCa2y}
            signed
            isId={isId}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="space-y-2.5 xl:col-span-5">
            <div className="flex items-center justify-between">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Matriks Yield Sovereign G10 (2Y / 10Y)" : "G10 Sovereign Yields Grid (2Y / 10Y)"}
              </div>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {sovereignGbond.seriesCount} {isId ? "seri" : "series"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
              {G10_META.map((item) => {
                const row = yieldsMap[item.code] as ExtendedYieldEntry | undefined
                const meta30y = extractSovereign30yMeta(row)
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => openSeriesProvenance(item.series10y)}
                    className="flex cursor-pointer flex-col gap-1 rounded-[5px] border border-border bg-secondary/25 p-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-[11px] font-bold text-foreground">
                        {item.code}
                      </span>
                      <span className="truncate text-[10px] text-[var(--ink-muted)]">
                        {isId ? item.nameId : item.nameEn}
                      </span>
                    </div>
                    <div className="font-mono-num flex items-baseline justify-between gap-1">
                      <span className="text-sm font-semibold text-foreground">
                        {row && isFiniteNum(row.y10) ? `${row.y10.toFixed(2)}%` : "—"}
                      </span>
                      <span
                        className="text-[10px]"
                        style={{
                          color:
                            row && isFiniteNum(row.chg20d10yBp)
                              ? row.chg20d10yBp > 0
                                ? "var(--semantic-loss)"
                                : row.chg20d10yBp < 0
                                  ? "var(--semantic-profit)"
                                  : "var(--ink-muted)"
                              : "var(--ink-muted)"
                        }}
                      >
                        {row && isFiniteNum(row.chg20d10yBp)
                          ? `${formatSigned(row.chg20d10yBp, 1)}bp`
                          : "10Y"}
                      </span>
                    </div>
                    <div className="font-mono-num flex items-center justify-between gap-1 text-[10px] text-[var(--ink-secondary)]">
                      <span>
                        2Y: {row && isFiniteNum(row.y2) ? `${row.y2.toFixed(2)}%` : "—"}
                      </span>
                      {row && isFiniteNum(row.slope2s10sBp) && (
                        <span className="text-[var(--ink-muted)]">
                          2s10s {formatSigned(row.slope2s10sBp, 0)}bp
                        </span>
                      )}
                    </div>
                    {meta30y && (
                      <div className="font-mono-num flex items-center justify-between gap-1 text-[10px] text-[var(--ink-secondary)]">
                        <span>30Y: {meta30y.y30.toFixed(2)}%</span>
                        {isFiniteNum(meta30y.chg20d30yBp) && (
                          <span className="text-[var(--ink-muted)]">
                            {formatSigned(meta30y.chg20d30yBp, 1)}bp
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {cross10yChips.map((chip) => (
                <div
                  key={chip.label}
                  className="font-mono-num flex items-center gap-1.5 rounded-[4px] border border-border bg-card px-2 py-1 text-[10px]"
                >
                  <span className="text-[var(--ink-muted)]">{chip.label}</span>
                  <span className="font-semibold text-foreground">
                    {chip.entry && isFiniteNum(chip.entry.valueBp)
                      ? `${formatSigned(chip.entry.valueBp, 0)}bp`
                      : "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-[6px] border border-border bg-card p-3 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-foreground">
                {chartMode === "spreads"
                  ? isId
                    ? "Lintasan 60 Hari: BTP–Bund 10Y & Carry 2Y (bp)"
                    : "60D Trajectory: BTP–Bund 10Y & 2Y Carry Spreads (bp)"
                  : isId
                    ? "Lintasan 60 Hari: Yield Sovereign 10Y G10 (%)"
                    : "60D Trajectory: G10 10Y Sovereign Yields (%)"}
              </div>
              <div className="flex items-center gap-1 rounded-[5px] border border-border bg-secondary/40 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setChartMode("spreads")}
                  className={cn(
                    "cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors",
                    chartMode === "spreads"
                      ? "bg-[var(--accent-phi)] text-[var(--accent-phi-ink)]"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? "Spread & Carry (bp)" : "Spreads & Carry (bp)"}
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode("yields")}
                  className={cn(
                    "cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors",
                    chartMode === "yields"
                      ? "bg-[var(--accent-phi)] text-[var(--accent-phi-ink)]"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {isId ? "Yield 10Y (%)" : "10Y Yields (%)"}
                </button>
              </div>
            </div>

            {history.length > 1 ? (
              <div className="h-60 w-full">
                {chartMode === "spreads" ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history} margin={{ top: 8, right: 12, left: -6, bottom: 2 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                        minTickGap={22}
                        tickFormatter={(v) => String(v).slice(5)}
                      />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        tickFormatter={(v) => `${v}bp`}
                        width={52}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${formatNumber(v, 1)} bp` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                      <ReferenceLine
                        y={150}
                        stroke={palette.amber}
                        strokeDasharray="2 4"
                        label={{
                          value: isId ? "150bp Batas Stres" : "150bp Stress Line",
                          position: "insideTopRight",
                          fill: palette.amber,
                          fontSize: 9
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="btpBund10yBp"
                        name="BTP–Bund 10Y (bp)"
                        stroke={palette.rose}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="usAu2yBp"
                        name="US–AU 2Y Carry (bp)"
                        stroke={palette.blue}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="usCa2yBp"
                        name="US–CA 2Y Carry (bp)"
                        stroke={palette.emerald}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history} margin={{ top: 8, right: 12, left: -6, bottom: 2 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                        minTickGap={22}
                        tickFormatter={(v) => String(v).slice(5)}
                      />
                      <YAxis
                        tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        tickFormatter={(v) => `${v}%`}
                        width={42}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? `${formatNumber(v, 2)}%` : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="de10y"
                        name="DE 10Y (%)"
                        stroke={palette.blue}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="it10y"
                        name="IT 10Y (%)"
                        stroke={palette.rose}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="uk10y"
                        name="UK 10Y (%)"
                        stroke={palette.violet}
                        strokeWidth={1.6}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="jp10y"
                        name="JP 10Y (%)"
                        stroke={palette.gold}
                        strokeWidth={1.6}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="au10y"
                        name="AU 10Y (%)"
                        stroke={palette.emerald}
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            ) : (
              <div className="flex h-60 items-center justify-center text-xs text-[var(--ink-muted)]">
                {isId ? "Histori 60 hari GBOND belum tersedia." : "60D GBOND history unavailable."}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
