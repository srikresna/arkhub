import { useMemo, useState } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { ArrowSquareOut, Flame, Scales } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  QuantBsadfAssetEntry,
  QuantFxHedgeRebalancing,
  QuantInstitutionalStressBundle,
  QuantSovereignGbond
} from "@/lib/api"
import { buildDiagnostics2025Receipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ASSET_SHORT_NAMES, humanizeQuantBadge } from "./quantUiHelpers"
import { QuantInstitutionalStressStrip } from "./QuantInstitutionalStressStrip"
import { QuantSovereignGbondPanel } from "./QuantSovereignGbondPanel"

const BSADF_SYMBOLS = ["XAUUSD", "ES1", "NQ1", "BTCUSD"] as const

export function QuantDiagnostics2025Section({
  bsadf,
  bsadfSource,
  fxHedgeRebalancing,
  sovereignGbond,
  institutionalStress
}: {
  readonly bsadf: Readonly<Record<string, QuantBsadfAssetEntry>> | null | undefined
  readonly bsadfSource?: "psy_2015" | "proxy"
  readonly fxHedgeRebalancing: QuantFxHedgeRebalancing | null | undefined
  readonly sovereignGbond?: QuantSovereignGbond | null
  readonly institutionalStress?: QuantInstitutionalStressBundle | null
}) {
  const { locale, theme, setPage } = useTerminal()
  const isId = locale === "id"
  const [selectedBsadfSymbol, setSelectedBsadfSymbol] = useState<string>("XAUUSD")

  const bsadfCards = useMemo(() => {
    if (!bsadf) return []
    return BSADF_SYMBOLS.map((sym) => bsadf[sym]).filter(
      (entry): entry is QuantBsadfAssetEntry => Boolean(entry)
    )
  }, [bsadf])

  const activeBsadf = useMemo(() => {
    if (!bsadf) return null
    return bsadf[selectedBsadfSymbol] ?? bsadfCards[0] ?? null
  }, [bsadf, selectedBsadfSymbol, bsadfCards])

  const bsadfChartData = useMemo(() => {
    if (!activeBsadf) return []
    return activeBsadf.history.map((pt) => ({
      ts: pt.ts,
      stat: pt.stat,
      cv95: pt.cv95
    }))
  }, [activeBsadf])

  const fxChartData = useMemo(() => {
    if (!fxHedgeRebalancing) return []
    return fxHedgeRebalancing.history.map((pt) => ({
      ts: pt.ts,
      dxy: pt.dxy,
      spread2yBp: pt.spread2yBp
    }))
  }, [fxHedgeRebalancing])

  const isPsySource = bsadfSource === undefined ? bsadfCards.length > 0 : bsadfSource === "psy_2015"

  if (bsadfCards.length === 0 && !fxHedgeRebalancing && !sovereignGbond && !institutionalStress) {
    return null
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <QuantInstitutionalStressStrip
        stress={institutionalStress}
        isId={isId}
        onNavigatePage={setPage}
      />
      {bsadfCards.length > 0 && (
        <Card className="xl:col-span-7">
          <CardHeader>
            <div className="space-y-0.5">
              <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
                <Flame size={16} className="text-[var(--accent-phi)]" />
                <span>
                  {isId ? "Monitor Eksplosivitas Harga " : "Phillips–Shi–Yu (2015) "}
                  <GlossaryTerm termKey="bsadf_bubble_monitor" label="BSADF + GSADF" />
                  {isId ? " (Phillips–Shi–Yu 2015)" : " Explosiveness Monitor"}
                </span>
              </CardTitle>
              <CardDescription>
                {isId
                  ? "Uji gelembung spekulatif mingguan (pointwise BSADF & family-wise GSADF) terhadap nilai kritis Monte Carlo 95%. Klik aset untuk melihat lintasan 5 tahun."
                  : "Recursive right-tailed bubble test (pointwise BSADF & family-wise GSADF) against 95% finite-sample critical values. Click any asset card to inspect its 5Y trajectory."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {isPsySource ? (
                <Badge variant="phi">PSY (2015) BSADF + GSADF</Badge>
              ) : (
                <Badge variant="warn">PROXY</Badge>
              )}
              <AuditMathButton
                receipt={buildDiagnostics2025Receipt({
                  asOf: activeBsadf?.asOf ?? fxHedgeRebalancing?.asOf ?? "—",
                  bsadf,
                  fxHedge: fxHedgeRebalancing
                })}
              />
              <AuditExportMenu
                title="PSY-2015 BSADF/GSADF & XCCY Audit"
                formula="BSADF(t) = sup ADF(r1, r2); XCCY_Basis = F_actual - F_CIP (bps)"
                csvFilename="arkwatch-diagnostics-2025.csv"
                csvHeaders={["symbol", "as_of", "bsadf_stat", "cv95", "explosive", "gsadf_stat", "gsadf_cv95"]}
                csvRows={bsadfCards.map((c) => [
                  c.symbol,
                  c.asOf ?? "",
                  c.bsadfStat ?? "",
                  c.criticalValue95 ?? "",
                  c.explosive ? "1" : "0",
                  c.gsadfStat ?? "",
                  c.gsadfCv95 ?? ""
                ])}
                ledgerKind="xccy"
              />
              <a
                href={buildWikiUrl("/quant/diagnostics-2025/", locale)}
                target="_blank"
                rel="noreferrer"
                className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
              >
                <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
                <ArrowSquareOut size={10} aria-hidden="true" />
              </a>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {bsadfCards.map((entry) => {
                const isSelected = activeBsadf?.symbol === entry.symbol
                const gsadfStat = entry.gsadfStat ?? entry.peakStat ?? null
                const gsadfCv95 = entry.gsadfCv95 ?? null
                const gsadfHit =
                  entry.gsadfExplosive ??
                  (gsadfStat !== null && gsadfCv95 !== null ? gsadfStat > gsadfCv95 : false)
                return (
                  <button
                    key={entry.symbol}
                    type="button"
                    onClick={() => setSelectedBsadfSymbol(entry.symbol)}
                    className={cn(
                      "flex cursor-pointer flex-col gap-1 rounded-[6px] border p-2.5 text-left transition-colors",
                      isSelected
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35"
                        : entry.explosive
                          ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/15 hover:border-[var(--semantic-loss)]"
                          : "border-border bg-secondary/25 hover:border-[var(--border-strong)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-xs font-bold text-foreground">
                        {entry.symbol}
                      </span>
                      <Badge
                        variant={
                          entry.bsadfStat === null
                            ? "secondary"
                            : entry.explosive
                              ? "loss"
                              : "profit"
                        }
                        className="text-[9px]"
                      >
                        {entry.bsadfStat === null
                          ? "—"
                          : entry.explosive
                            ? isId
                              ? "Eksplosif"
                              : "Explosive"
                            : "Normal"}
                      </Badge>
                    </div>
                    <div className="font-mono-num text-lg font-semibold text-foreground">
                      {entry.bsadfStat !== null ? formatNumber(entry.bsadfStat, 2) : "—"}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      BSADF CV95:{" "}
                      <strong className="text-foreground">
                        {entry.criticalValue95 !== null
                          ? formatNumber(entry.criticalValue95, 2)
                          : "—"}
                      </strong>
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                      GSADF:{" "}
                      <strong
                        style={{
                          color: gsadfHit ? "var(--semantic-loss)" : "var(--ink-primary)"
                        }}
                      >
                        {gsadfStat !== null ? formatNumber(gsadfStat, 2) : "—"}
                      </strong>
                      {gsadfCv95 !== null && (
                        <span className="text-[var(--ink-muted)]">
                          /{formatNumber(gsadfCv95, 2)}
                        </span>
                      )}
                    </div>
                    <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
                      {isId ? "Puncak" : "Peak"}:{" "}
                      {entry.peakStat !== null ? formatNumber(entry.peakStat, 2) : "—"}
                      {entry.peakDate ? ` (${entry.peakDate.slice(0, 7)})` : ""}
                    </div>
                  </button>
                )
              })}
            </div>

            {activeBsadf && (
              <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    {activeBsadf.symbol} ({ASSET_SHORT_NAMES[activeBsadf.symbol] ?? activeBsadf.symbol}) ·{" "}
                    {isId ? "BSADF vs Nilai Kritis 95% (5 Tahun)" : "BSADF vs 95% Critical Value (5Y)"}
                  </div>
                  {activeBsadf.asOf && (
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Per" : "As of"} {activeBsadf.asOf}
                    </span>
                  )}
                </div>

                {bsadfChartData.length > 1 ? (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={bsadfChartData}
                        margin={{ top: 8, right: 10, left: -12, bottom: 2 }}
                      >
                        <defs>
                          <linearGradient id="bsadfAreaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--accent-phi)" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="var(--accent-phi)" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="ts"
                          tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                          minTickGap={30}
                          tickFormatter={(v) => String(v).slice(0, 7)}
                        />
                        <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} />
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(v) =>
                                typeof v === "number" ? formatNumber(v, 3) : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                        {typeof activeBsadf.gsadfCv95 === "number" && (
                          <ReferenceLine
                            y={activeBsadf.gsadfCv95}
                            stroke={theme === "dark" ? "#fbbf24" : "#b45309"}
                            strokeWidth={1.3}
                            strokeDasharray="2 3"
                            label={{
                              value: "GSADF 95% CV",
                              position: "insideTopRight",
                              fill: theme === "dark" ? "#fbbf24" : "#b45309",
                              fontSize: 9
                            }}
                          />
                        )}
                        <Area
                          type="monotone"
                          dataKey="stat"
                          name={isId ? "Statistik BSADF" : "BSADF Statistic"}
                          stroke="var(--accent-phi)"
                          strokeWidth={2}
                          fill="url(#bsadfAreaFill)"
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="cv95"
                          name={isId ? "Nilai Kritis 95%" : "95% Critical Value"}
                          stroke="var(--semantic-loss)"
                          strokeWidth={1.8}
                          strokeDasharray="5 4"
                          dot={false}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-56 items-center justify-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Histori BSADF belum tersedia." : "BSADF history unavailable."}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {fxHedgeRebalancing && (
        <Card className={cn(bsadfCards.length > 0 ? "xl:col-span-5" : "xl:col-span-12")}>
          <CardHeader>
            <div className="space-y-0.5">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Scales size={16} className="text-[var(--accent-phi)]" />
                <span>
                  {isId
                    ? "Rebalancing Lindung Nilai FX (BIS Bulletin 105)"
                    : "BIS Bulletin 105 FX Hedge-Ratio Rebalancing"}
                </span>
              </CardTitle>
              <CardDescription>
                {isId
                  ? "Mendeteksi pelemahan DXY akibat kenaikan rasio lindung nilai investor global meski selisih yield 2Y AS bertahan."
                  : "Detects DXY sell-offs driven by foreign institutional FX hedge-ratio increases despite intact US 2Y yield differentials."}
              </CardDescription>
            </div>
            <Badge
              variant={
                fxHedgeRebalancing.state === "HEDGE_REBALANCING"
                  ? "loss"
                  : fxHedgeRebalancing.state === "RATE_DRIVEN"
                    ? "profit"
                    : "secondary"
              }
            >
              {humanizeQuantBadge(fxHedgeRebalancing.state, isId)}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-3.5">
            <p className="rounded-[5px] border border-border bg-secondary/25 px-3 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {isId ? fxHedgeRebalancing.summaryId : fxHedgeRebalancing.summaryEn}
            </p>

            <div className="font-mono-num grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-[5px] border border-border bg-secondary/30 p-2.5">
                <div className="text-[10px] text-[var(--ink-muted)] uppercase">DXY 20D / 60D</div>
                <div className="mt-0.5 font-semibold text-foreground">
                  <span
                    style={{
                      color:
                        fxHedgeRebalancing.dxyRet20dPct === null
                          ? "var(--ink-muted)"
                          : fxHedgeRebalancing.dxyRet20dPct > 0
                            ? "var(--semantic-profit)"
                            : fxHedgeRebalancing.dxyRet20dPct < 0
                              ? "var(--semantic-loss)"
                              : "var(--ink-secondary)"
                    }}
                  >
                    {fxHedgeRebalancing.dxyRet20dPct !== null
                      ? `${formatSigned(fxHedgeRebalancing.dxyRet20dPct, 2)}%`
                      : "—"}
                  </span>
                  <span className="mx-1 text-[var(--ink-muted)]">/</span>
                  <span>
                    {fxHedgeRebalancing.dxyRet60dPct !== null
                      ? `${formatSigned(fxHedgeRebalancing.dxyRet60dPct, 2)}%`
                      : "—"}
                  </span>
                </div>
              </div>

              <div className="rounded-[5px] border border-border bg-secondary/30 p-2.5">
                <div className="text-[10px] text-[var(--ink-muted)] uppercase">
                  US−(DE/JP/UK) 2Y
                </div>
                <div className="mt-0.5 font-semibold text-foreground">
                  {fxHedgeRebalancing.spread2yBp !== null
                    ? `${formatNumber(fxHedgeRebalancing.spread2yBp, 0)} bp`
                    : "—"}
                  <span className="ml-1 text-[10px] text-[var(--ink-secondary)]">
                    (20D{" "}
                    {fxHedgeRebalancing.spread2yChg20dBp !== null
                      ? `${formatSigned(fxHedgeRebalancing.spread2yChg20dBp, 0)}bp`
                      : "—"}
                    )
                  </span>
                </div>
              </div>

              <div className="rounded-[5px] border border-border bg-secondary/30 p-2.5">
                <div className="text-[10px] text-[var(--ink-muted)] uppercase">CBOE VIX</div>
                <div className="mt-0.5 font-semibold text-foreground">
                  {fxHedgeRebalancing.vixLevel !== null
                    ? formatNumber(fxHedgeRebalancing.vixLevel, 2)
                    : "—"}
                  {fxHedgeRebalancing.vixChg20d !== null && (
                    <span className="ml-1 text-[10px] text-[var(--ink-secondary)]">
                      ({formatSigned(fxHedgeRebalancing.vixChg20d, 1)})
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-[5px] border border-border bg-secondary/30 p-2.5">
                <div className="text-[10px] text-[var(--ink-muted)] uppercase">EUR/USD XCCY</div>
                <div className="mt-0.5 font-semibold text-foreground">
                  {fxHedgeRebalancing.xccyEurUsdBp !== null
                    ? `${formatSigned(fxHedgeRebalancing.xccyEurUsdBp, 1)} bp`
                    : "—"}
                </div>
              </div>
            </div>

            {(typeof fxHedgeRebalancing.usAu2yCarryBp === "number" ||
              typeof fxHedgeRebalancing.usCa2yCarryBp === "number" ||
              typeof fxHedgeRebalancing.btpBund10yBp === "number") && (
              <div className="font-mono-num flex flex-wrap gap-1.5 text-[10px]">
                {typeof fxHedgeRebalancing.usAu2yCarryBp === "number" && (
                  <span className="rounded-[4px] border border-border bg-secondary/25 px-2 py-0.5 text-[var(--ink-secondary)]">
                    US–AU 2Y:{" "}
                    <strong className="text-foreground">
                      {formatSigned(fxHedgeRebalancing.usAu2yCarryBp, 1)}bp
                    </strong>
                  </span>
                )}
                {typeof fxHedgeRebalancing.usCa2yCarryBp === "number" && (
                  <span className="rounded-[4px] border border-border bg-secondary/25 px-2 py-0.5 text-[var(--ink-secondary)]">
                    US–CA 2Y:{" "}
                    <strong className="text-foreground">
                      {formatSigned(fxHedgeRebalancing.usCa2yCarryBp, 1)}bp
                    </strong>
                  </span>
                )}
                {typeof fxHedgeRebalancing.btpBund10yBp === "number" && (
                  <span className="rounded-[4px] border border-border bg-secondary/25 px-2 py-0.5 text-[var(--ink-secondary)]">
                    BTP–Bund:{" "}
                    <strong className="text-foreground">
                      {formatNumber(fxHedgeRebalancing.btpBund10yBp, 1)}bp
                    </strong>
                  </span>
                )}
              </div>
            )}

            <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-foreground">
                  {isId ? "DXY vs Selisih Yield 2Y (60 Hari)" : "DXY vs ICE-Weighted 2Y Spread (60D)"}
                </span>
                <div className="font-mono-num flex items-center gap-2 text-[10px]">
                  <span style={{ color: theme === "dark" ? "#60a5fa" : "#1d4ed8" }}>● DXY</span>
                  <span className="text-[var(--accent-phi)]">● 2Y (bp)</span>
                </div>
              </div>

              {fxChartData.length > 1 ? (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={fxChartData}
                      margin={{ top: 6, right: 4, left: -12, bottom: 2 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="ts"
                        tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                        minTickGap={22}
                        tickFormatter={(v) => String(v).slice(5)}
                      />
                      <YAxis
                        yAxisId="dxy"
                        domain={["auto", "auto"]}
                        tick={{ fill: theme === "dark" ? "#60a5fa" : "#1d4ed8", fontSize: 9 }}
                        width={42}
                      />
                      <YAxis
                        yAxisId="spread"
                        orientation="right"
                        domain={["auto", "auto"]}
                        tick={{ fill: "var(--accent-phi)", fontSize: 9 }}
                        tickFormatter={(v) => `${v}bp`}
                        width={46}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v, name) =>
                              typeof v === "number"
                                ? name.includes("2Y")
                                  ? `${formatNumber(v, 1)} bp`
                                  : formatNumber(v, 2)
                                : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <Line
                        yAxisId="dxy"
                        type="monotone"
                        dataKey="dxy"
                        name="DXY"
                        stroke={theme === "dark" ? "#60a5fa" : "#1d4ed8"}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        yAxisId="spread"
                        type="monotone"
                        dataKey="spread2yBp"
                        name={isId ? "Selisih Yield 2Y (bp)" : "2Y Spread (bp)"}
                        stroke="var(--accent-phi)"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center text-xs text-[var(--ink-muted)]">
                  {isId ? "Histori 60 hari belum tersedia." : "60D history unavailable."}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <QuantSovereignGbondPanel sovereignGbond={sovereignGbond} />
    </div>
  )
}
