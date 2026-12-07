import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from "recharts"
import { BookOpen } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { buildChinaCreditImpulseReceipt } from "@/lib/auditReceipts"
import { getDeltaToneColor } from "@/lib/seriesPolarity"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  fmtFixed,
  fmtSigned,
  humanizeCode,
  isNum,
  type CfetsCnyFixPayload,
  type ChinaCreditImpulsePayload,
  type ChinaPmiTsfPayload,
  type OecdCliDiffusionPayload
} from "./useMacroExpansionData"

const OECD_SHORT: Readonly<Record<string, string>> = {
  "OECD:CLI_USA": "US",
  "OECD:CLI_CHN": "CN",
  "OECD:CLI_GBR": "UK",
  "OECD:CLI_JPN": "JP",
  "OECD:CLI_G4E": "Euro-4",
  "OECD:CLI_G20": "G20"
}

function deltaToneColor(v: number | null | undefined): string {
  if (!isNum(v) || v === 0) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function resolveChinaPrintUnit(seriesId: string, label: string): string {
  const txt = `${seriesId} ${label}`
  if (/CPI|YOY|MOM|PCT|RATE|%/i.test(txt)) return "%"
  if (/TSF|LOAN|FINANCING|YUAN/i.test(txt)) return " RMB B"
  if (/PMI/i.test(txt)) return " idx"
  return ""
}

interface ChinaPulseTabProps {
  readonly isId: boolean
  readonly creditImpulse: ChinaCreditImpulsePayload | null | undefined
  readonly chinaPmiTsf: ChinaPmiTsfPayload | null | undefined
  readonly oecdCli: OecdCliDiffusionPayload | null | undefined
  readonly cfets: CfetsCnyFixPayload | null | undefined
}

export function MacroI101ChinaPulseTab({
  isId,
  creditImpulse,
  chinaPmiTsf,
  oecdCli,
  cfets
}: ChinaPulseTabProps) {
  const { theme, openSeriesProvenance, openGlossary } = useTerminal()
  const palette = useChartPalette(theme)

  const ciHist = useMemo(() => [...(creditImpulse?.history ?? [])], [creditImpulse?.history])
  const cliHist = useMemo(() => [...(oecdCli?.history ?? [])], [oecdCli?.history])
  const cfetsHist = useMemo(() => [...(cfets?.history ?? [])], [cfets?.history])
  const pmiList = chinaPmiTsf?.indicators ?? []
  const ciLatest = creditImpulse?.latest ?? null
  const creditReceipt = useMemo(
    () =>
      ciLatest
        ? buildChinaCreditImpulseReceipt({
            asOf: ciLatest.ts ?? creditImpulse?.asOf ?? "—",
            unit: creditImpulse?.unit,
            method: creditImpulse?.method,
            latest: ciLatest,
            history: creditImpulse?.history
          })
        : null,
    [ciLatest, creditImpulse?.asOf, creditImpulse?.unit, creditImpulse?.method, creditImpulse?.history]
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                {isId ? "China Credit Impulse · Biggs–Mayer–Pick (% PDB)" : "China Credit Impulse · Exact Biggs–Mayer–Pick (% GDP)"}
              </span>
              <button
                type="button"
                onClick={() => openGlossary("biggs_credit_impulse")}
                aria-label={isId ? "Buka glosarium Biggs Credit Impulse" : "Open Biggs Credit Impulse glossary"}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--accent-phi)] hover:bg-secondary"
              >
                <BookOpen size={12} aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {creditReceipt && <AuditMathButton receipt={creditReceipt} />}
              {ciLatest && (
                <AuditExportMenu
                  title="China Credit Impulse (Biggs-Mayer-Pick 2010)"
                  formula="CI_4Q,t = (C_t - C_{t-4})/Y_t - (C_{t-4} - C_{t-8})/Y_{t-4} (% GDP)"
                  csvFilename="arkwatch-china-credit-impulse.csv"
                  csvHeaders={["ts", "exact_impulse_pct_gdp", "ratio_proxy_pp"]}
                  csvRows={ciHist.map((h) => [h.ts, h.exactImpulsePctGdp ?? h.value, h.ratioProxyPp])}
                  seriesIds={[
                    "GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC",
                    "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP",
                    "DIY:CN_CREDIT_IMPULSE_GDP_PCT"
                  ]}
                />
              )}
              <Badge variant={creditImpulse?.method === "exact_biggs_mayer_pick" ? "phi" : "outline"}>
                {creditImpulse?.method === "exact_biggs_mayer_pick"
                  ? "Exact BIS XDC"
                  : humanizeCode(creditImpulse?.method ?? "Pending")}
              </Badge>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:CN_CREDIT_IMPULSE_GDP_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">4Q Impulse</div>
              <div
                className="font-mono-num mt-0.5 text-base font-semibold"
                style={{ color: deltaToneColor(ciLatest?.value) }}
              >
                {fmtSigned(ciLatest?.value, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{ciLatest?.ts ?? "—"}</div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:CN_CREDIT_IMPULSE_GDP_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">4Q Flow / GDP</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {fmtFixed(ciLatest?.creditFlow4qPctGdp, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">ΔC / Y</div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">Credit / GDP</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {fmtFixed(ciLatest?.creditToGdpPct, 1, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">BIS 770</div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">Ratio 2nd Diff</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--ink-secondary)]">
                {fmtSigned(ciLatest?.ratioProxyPp, 2, "pp")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">BIS XDC</div>
            </button>
          </div>

          {ciHist.length >= 2 ? (
            <div className="mt-3 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ciHist} margin={{ left: 0, right: 10, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={38} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="Credit Impulse (% GDP)"
                    stroke={palette.gold}
                    fill={palette.goldFill}
                    strokeWidth={1.8}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle mt-3 flex h-24 items-center justify-center text-[11px] text-[var(--ink-muted)]">
              {isId ? "Menunggu seri historis BIS Credit Impulse." : "Awaiting BIS China Credit Impulse history."}
            </div>
          )}
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "CFETS CNY Fix vs Spot & Basis CNH−CNY" : "CFETS CNY Fixing vs Spot Divergence & CNH−CNY Basis"}
            </span>
            {cfets?.tierNote && <Badge variant="outline">Tier-2 CFETS</Badge>}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => openSeriesProvenance("CFETS:USDCNY_FIX")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">CFETS Fix</div>
              <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                {fmtFixed(cfets?.latestFix, 4)}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                Spot {fmtFixed(cfets?.latestUsdcnySpot, 4)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:CNY_FIX_SPOT_DIV_PIPS")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">Spot − Fix (pips)</div>
              <div
                className="font-mono-num mt-0.5 text-base font-semibold"
                style={{
                  color:
                    isNum(cfets?.fixSpotDivPips) && Math.abs(cfets.fixSpotDivPips) >= 300
                      ? "var(--semantic-warn)"
                      : "var(--ink-primary)"
                }}
              >
                {fmtSigned(cfets?.fixSpotDivPips, 0, "p")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{cfets?.asOf ?? "—"}</div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:CNH_CNY_BASIS_PIPS")}
              className="col-span-2 cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)] sm:col-span-1"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">CNH − CNY Basis</div>
              <div className="font-mono-num mt-0.5 text-base font-semibold text-foreground">
                {fmtSigned(cfets?.cnhCnyBasisPips, 0, "p")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                CNH {fmtFixed(cfets?.latestUsdcnhSpot, 4)}
              </div>
            </button>
          </div>

          {cfetsHist.length >= 2 ? (
            <div className="mt-3 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cfetsHist} margin={{ left: 0, right: 10, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={42} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Line type="monotone" dataKey="fixSpotDivPips" name="Spot−Fix (pips)" stroke={palette.amber} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="cnhCnyBasisPips" name="CNH−CNY (pips)" stroke={palette.cyan} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle mt-3 flex h-24 items-center justify-center text-[11px] text-[var(--ink-muted)]">
              {isId ? "Menunggu histori kurs tengah CFETS & basis CNH." : "Awaiting CFETS CNY fix & CNH basis history."}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "PMI NBS/Caixin, TSF Tiongkok & Tokyo Core CPI (Aktual vs Konsensus)" : "China NBS/Caixin PMI, TSF & Tokyo Core CPI (Actual vs Consensus)"}
            </span>
            {chinaPmiTsf?.asOf && (
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{chinaPmiTsf.asOf}</span>
            )}
          </div>
          {pmiList.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {pmiList.map((ind) => {
                const unitSuffix = resolveChinaPrintUnit(ind.seriesId, ind.label)
                const dec = ind.actual !== null && ind.actual !== undefined && Math.abs(ind.actual) >= 100 ? 0 : 2
                return (
                <button
                  key={ind.seriesId}
                  type="button"
                  onClick={() => openSeriesProvenance(ind.seriesId)}
                  className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2.5 text-left hover:border-[var(--accent-phi)]"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[11px] font-medium text-foreground">{ind.label}</span>
                    <Badge
                      variant={
                        ind.country === "JP"
                          ? "phi"
                          : isNum(ind.surpriseZ)
                            ? ind.surpriseZ >= 0.5
                              ? "profit"
                              : ind.surpriseZ <= -0.5
                                ? "loss"
                                : "outline"
                            : "outline"
                      }
                    >
                      {ind.country}
                      {isNum(ind.surpriseZ) ? (
                        <span className="normal-case">{` ${fmtSigned(ind.surpriseZ, 1, "σ")}`}</span>
                      ) : (
                        ""
                      )}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2 font-mono-num">
                    <span className="text-base font-semibold text-foreground">
                      {fmtFixed(ind.actual, dec, unitSuffix)}
                    </span>
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      Cons {fmtFixed(ind.consensus, dec === 0 ? 0 : 1, unitSuffix)} · Prev {fmtFixed(ind.previous, dec === 0 ? 0 : 1, unitSuffix)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 font-mono-num text-[9px] text-[var(--ink-muted)]">
                    <span className="truncate">{ind.seriesId} · {ind.releaseDate ?? "—"}</span>
                    <span
                      style={{
                        color: isNum(ind.surprise) && ind.surprise !== 0
                          ? getDeltaToneColor(ind.seriesId, ind.surprise)
                          : "var(--ink-secondary)"
                      }}
                    >
                      {isNum(ind.surprise) ? `Surp ${fmtSigned(ind.surprise, dec === 0 ? 0 : 2, unitSuffix)}` : "—"}
                    </span>
                  </div>
                </button>
                )
              })}
            </div>
          ) : (
            <div className="hairline-subtle flex h-28 items-center justify-center text-[11px] text-[var(--ink-muted)]">
              {isId ? "Menunggu rilis PMI/TSF Tiongkok & Tokyo Core CPI." : "Awaiting China PMI/TSF & Tokyo Core CPI releases."}
            </div>
          )}
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Difusi OECD CLI (% Naik 3B)" : "OECD CLI Diffusion (% Rising 3M)"}
            </span>
            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:OECD_CLI_DIFFUSION_PCT")}
              className="cursor-pointer"
            >
              <Badge
                variant={
                  isNum(oecdCli?.latestDiffusionPct)
                    ? oecdCli.latestDiffusionPct >= 60
                      ? "profit"
                      : oecdCli.latestDiffusionPct <= 40
                        ? "loss"
                        : "outline"
                    : "outline"
                }
              >
                {fmtFixed(oecdCli?.latestDiffusionPct, 0, "%")} ({oecdCli?.risingCount ?? 0}/{oecdCli?.totalCount ?? 0})
              </Badge>
            </button>
          </div>

          {oecdCli?.economies && Object.keys(oecdCli.economies).length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(oecdCli.economies).map(([sid, ec]) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => openSeriesProvenance(sid)}
                  className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-secondary px-2 py-1 text-[10px] hover:border-[var(--accent-phi)]"
                >
                  <span className="font-semibold text-foreground">{OECD_SHORT[sid] ?? sid}</span>{" "}
                  <span className="text-[var(--ink-secondary)]">{ec.value.toFixed(1)}</span>{" "}
                  <span style={{ color: deltaToneColor(ec.chg3m) }}>
                    {fmtSigned(ec.chg3m, 2)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {cliHist.length >= 2 ? (
            <div className="mt-3 h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cliHist} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <ReferenceLine y={50} stroke="var(--border-strong)" strokeDasharray="3 3" />
                  <Area type="monotone" dataKey="diffusionPct" name="CLI Rising 3M (%)" stroke={palette.emerald} fill={palette.emeraldFill} strokeWidth={1.8} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle mt-3 flex h-24 items-center justify-center text-[11px] text-[var(--ink-muted)]">
              {isId ? "Menunggu histori difusi OECD CLI." : "Awaiting OECD CLI diffusion history."}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
