import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  BookOpen,
  CalendarBlank,
  ShieldCheck,
  ShieldWarning,
  WarningCircle
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchI101Api } from "@/lib/api"
import { buildCroMeucciPcaReceipt } from "@/lib/auditReceipts"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { QuantCroPcaCharts } from "./QuantCroPcaCharts"
import { QuantCroPreTradeSim } from "./QuantCroPreTradeSim"

interface QuantCroPortfolioCockpitProps {
  readonly isId: boolean
}

function formatUsd(val: number | null | undefined, digits = 0): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  return val < 0 ? `-$${formatNumber(Math.abs(val), digits)}` : `$${formatNumber(val, digits)}`
}

export function QuantCroPortfolioCockpit({ isId }: QuantCroPortfolioCockpitProps) {
  const { openGlossary } = useTerminal()
  const [windowDays, setWindowDays] = useState<126 | 252>(252)
  const [equityDraft, setEquityDraft] = useState<string>("")
  const [appliedEquityUsd, setAppliedEquityUsd] = useState<number | null>(null)

  const croQuery = useQuery({
    queryKey: ["watch", "i101", "cro-portfolio-risk", appliedEquityUsd ?? "auto", windowDays],
    queryFn: () =>
      watchI101Api.croPortfolioRisk({
        accountEquityUsd: appliedEquityUsd,
        windowDays
      }),
    staleTime: 60_000,
    retry: false
  })

  const handleApplyEquity = () => {
    const trimmed = equityDraft.trim()
    if (!trimmed) {
      setAppliedEquityUsd(null)
      return
    }
    const parsed = Number(trimmed)
    if (Number.isFinite(parsed) && parsed > 0) {
      setAppliedEquityUsd(parsed)
    }
  }

  const data = croQuery.data

  return (
    <Card className="border-[var(--accent-phi)]/35">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm sm:text-base">
                {isId
                  ? "Panel Risiko Portofolio CRO & Meucci (2009) PCA N_eff"
                  : "CRO Portfolio Risk & Meucci (2009) PCA Panel"}
              </CardTitle>
              <Badge variant="phi">Meucci PCA</Badge>
              {data && (
                <Badge variant="outline">
                  {data.openTradeCount} {isId ? "Open CRM" : "Open CRM Trades"}
                </Badge>
              )}
              {data?.equitySource && (
                <Badge variant="secondary">
                  {isId ? "Ekuitas:" : "Equity:"} {formatUsd(data.accountEquityUsd, 0)} (
                  {data.equitySource.replace(/_/g, " ")})
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              {isId
                ? "Leverage sejati relatif ekuitas, jumlah taruhan independen N_eff (Shannon & HHI), Component VaR/CVaR 5D & 20D, Event-VaR 72 jam, serta simulator marginal pra-trade."
                : "True equity-relative leverage & book heat, Meucci correlation-PCA N_eff (Shannon & HHI), 5D/20D Euler Component VaR/CVaR, 72h Event-VaR, and pre-trade marginal simulator."}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-[4px] border border-border bg-secondary/40 p-0.5">
              {([126, 252] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWindowDays(w)}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[3px] px-2 py-1 text-[10px] font-semibold",
                    windowDays === w
                      ? "bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                      : "text-[var(--ink-secondary)] hover:text-foreground"
                  )}
                >
                  {w}D
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <input
                type="number"
                min="100"
                step="1000"
                placeholder={data ? String(Math.round(data.accountEquityUsd)) : "Equity $"}
                value={equityDraft}
                onChange={(e) => setEquityDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApplyEquity()
                }}
                className="font-mono-num h-7 w-28 rounded-[4px] border border-border bg-secondary/60 px-2 text-[11px] text-foreground outline-none focus:border-[var(--accent-phi)] focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/50"
              />
              <Button variant="outline" size="xs" onClick={handleApplyEquity}>
                {isId ? "Set $" : "Apply"}
              </Button>
            </div>

            {data && (
              <AuditMathButton
                receipt={buildCroMeucciPcaReceipt({
                  asOf: data.asOfUtc?.slice(0, 10) ?? undefined,
                  equitySource: data.equitySource,
                  sourceMode: data.sourceMode,
                  openTradeCount: data.openTradeCount,
                  portfolio: data
                })}
              />
            )}

            <button
              type="button"
              onClick={() => openGlossary("meucci_pca_neff")}
              className="font-mono-num inline-flex h-7 cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2 text-[10px] font-medium text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
            >
              <BookOpen size={12} />
              <span>{isId ? "Glosarium PCA" : "Meucci Glossary"}</span>
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        {croQuery.isPending ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
            <Skeleton className="h-56 w-full" />
          </div>
        ) : croQuery.isError || !data ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/30 p-3 text-xs text-[var(--semantic-loss)]">
            <span>
              {isId
                ? "Gagal memuat analitik risiko CRO dari buku CRM aktif."
                : "Failed to load CRO portfolio risk analytics from live CRM book."}
            </span>
            <Button variant="outline" size="xs" onClick={() => void croQuery.refetch()}>
              {isId ? "Coba Lagi" : "Retry"}
            </Button>
          </div>
        ) : (
          <>
            {data.pca.concentrationAlert && (
              <div className="flex items-start gap-2.5 rounded-[5px] border border-[var(--semantic-loss)]/55 bg-[var(--semantic-loss-soft)]/45 p-3 text-[var(--semantic-loss)]">
                <ShieldWarning size={17} weight="fill" className="mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <div className="font-mono-num text-[11px] font-semibold uppercase">
                    {isId
                      ? `Peringatan Konsentrasi Faktor Aktif (N_eff ${formatNumber(data.pca.nEffShannon, 2)} < ${formatNumber(data.pca.nEffThreshold, 2)} · PC1 ${formatNumber(data.pca.pc1RiskSharePct, 1)}%)`
                      : `Factor Concentration Alert Active (N_eff ${formatNumber(data.pca.nEffShannon, 2)} < ${formatNumber(data.pca.nEffThreshold, 2)} · PC1 ${formatNumber(data.pca.pc1RiskSharePct, 1)}%)`}
                  </div>
                  <div className="text-[11px] opacity-90">
                    {data.pca.concentrationReasons.join(" · ") ||
                      (isId
                        ? "Buku aktif didominasi oleh satu taruhan faktor makro; hindari menambah posisi berkorelasi tinggi."
                        : "Open book is effectively concentrated in a single macro bet; avoid adding positively correlated risk.")}
                  </div>
                </div>
              </div>
            )}

            {data.fallbackNotionalCount > 0 && (
              <div className="flex items-center gap-2 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/35 px-3 py-1.5 text-[11px] text-[var(--semantic-warn)]">
                <WarningCircle size={14} className="shrink-0" />
                <span>
                  {isId
                    ? `${data.fallbackNotionalCount} trade terbuka memakai estimasi notional 20× Risk$ karena ukuran posisi belum diisi.`
                    : `${data.fallbackNotionalCount} open trade(s) used 20× Risk$ fallback notional because explicit position size was blank.`}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Gross / Net Lev" : "Gross / Net Lev"}
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                  {formatNumber(data.grossLeverageRatio, 2)}× / {formatSigned(data.netLeverageRatio, 2)}×
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {formatUsd(data.grossNotionalUsd, 0)} gross
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Book Heat Total" : "Total Book Heat"}
                </div>
                <div
                  className="font-mono-num mt-0.5 text-sm font-semibold"
                  style={{
                    color:
                      data.positionCount === 0
                        ? "var(--ink-muted)"
                        : data.totalBookHeatPct >= 6
                          ? "var(--semantic-loss)"
                          : data.totalBookHeatPct >= 4
                            ? "var(--semantic-warn)"
                            : "var(--semantic-profit)"
                  }}
                >
                  {formatNumber(data.totalBookHeatPct, 2)}%
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {formatUsd(data.totalBookHeatUsd, 0)} {isId ? "berisiko" : "at stop"}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Meucci N_eff
                </div>
                <div
                  className="font-mono-num mt-0.5 text-sm font-semibold"
                  style={{
                    color:
                      data.positionCount === 0
                        ? "var(--ink-muted)"
                        : data.pca.concentrationAlert
                          ? "var(--semantic-loss)"
                          : "var(--semantic-profit)"
                  }}
                >
                  {formatNumber(data.pca.nEffShannon, 2)}{" "}
                  <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                    / {data.positionCount}
                  </span>
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  HHI {formatNumber(data.pca.nEffHhi, 2)} · Thr {formatNumber(data.pca.nEffThreshold, 2)}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  5D VaR / CVaR (95%)
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-warn)]">
                  {formatNumber(data.var5d.parametricVar95Pct, 2)}% /{" "}
                  {formatNumber(data.var5d.parametricEs95Pct, 2)}%
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {formatUsd(data.var5d.parametricVar95Usd, 0)} VaR · 99% VaR:{" "}
                  {formatNumber(data.var5d.parametricVar99Pct, 2)}%
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  20D VaR / CVaR (95%)
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-loss)]">
                  {formatNumber(data.var20d.parametricVar95Pct, 2)}% /{" "}
                  {formatNumber(data.var20d.parametricEs95Pct, 2)}%
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {formatUsd(data.var20d.parametricEs95Usd, 0)} ES · 99% ES:{" "}
                  {formatNumber(data.var20d.parametricEs99Pct, 2)}%
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  72h Event-VaR
                </div>
                <div
                  className="font-mono-num mt-0.5 text-sm font-semibold"
                  style={{
                    color:
                      data.positionCount === 0
                        ? "var(--ink-muted)"
                        : data.eventVar.totalEventVarPct >= 2
                          ? "var(--semantic-loss)"
                          : data.eventVar.eventCount > 0
                            ? "var(--semantic-warn)"
                            : "var(--semantic-profit)"
                  }}
                >
                  {formatNumber(data.eventVar.totalEventVarPct, 2)}%
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {formatUsd(data.eventVar.totalEventVarUsd, 0)} · {data.eventVar.eventCount} ev
                </div>
              </div>
            </div>

            <QuantCroPcaCharts pca={data.pca} isId={isId} />

            {data.positions.length === 0 ? (
              <div className="flex items-center gap-2 rounded-[5px] border border-border bg-secondary/25 p-3 text-xs text-[var(--ink-secondary)]">
                <ShieldCheck size={15} className="shrink-0 text-[var(--semantic-profit)]" />
                <span>
                  {isId
                    ? "Buku CRM terbuka saat ini kosong (0 posisi aktif). Gunakan Simulator Pra-Trade di bawah untuk menguji dampak VaR & N_eff sebelum membuka posisi."
                    : "Live CRM open book is currently flat (0 open positions). Use the Pre-Trade Simulator below to preview marginal VaR & N_eff before entering."}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="font-mono-num text-[10px] font-semibold text-foreground uppercase">
                  {isId
                    ? "Dekomposisi Euler Component VaR 5D & 20D per Posisi"
                    : "Per-Position Euler Component VaR Decomposition (5D & 20D)"}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="font-mono-num border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="py-1.5 pr-2">{isId ? "Simbol" : "Symbol"}</th>
                        <th className="px-2 py-1.5">{isId ? "Arah" : "Dir"}</th>
                        <th className="px-2 py-1.5 text-right">{isId ? "Bobot Eq" : "Eq Weight"}</th>
                        <th className="px-2 py-1.5 text-right">Notional ($)</th>
                        <th className="px-2 py-1.5 text-right">Risk ($ / %)</th>
                        <th className="px-2 py-1.5 text-right">Ann Vol</th>
                        <th className="px-2 py-1.5 text-right">5D Comp VaR95</th>
                        <th className="px-2 py-1.5 text-right">20D Comp VaR95</th>
                        <th className="py-1.5 pl-2 text-right">VaR Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70 font-mono-num">
                      {data.positions.map((pos) => (
                        <tr key={pos.symbol} className="hover:bg-secondary/30">
                          <td className="py-2 pr-2 font-semibold text-foreground">
                            {pos.symbol}{" "}
                            <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                              ({pos.tradeCount}T)
                            </span>
                          </td>
                          <td className="px-2 py-2">
                            <Badge variant={pos.direction === "LONG" ? "profit" : "loss"}>
                              {pos.direction}
                            </Badge>
                          </td>
                          <td className="px-2 py-2 text-right">
                            {formatSigned(pos.equityWeight * 100, 1)}%
                          </td>
                          <td className="px-2 py-2 text-right">
                            {formatUsd(pos.absNotionalUsd, 0)}
                          </td>
                          <td className="px-2 py-2 text-right">
                            {formatUsd(pos.riskUsd, 0)} ({formatNumber(pos.riskPct, 2)}%)
                          </td>
                          <td className="px-2 py-2 text-right">
                            {formatNumber(pos.standaloneVolAnnPct, 1)}%
                          </td>
                          <td
                            className="px-2 py-2 text-right"
                            style={{
                              color:
                                pos.componentVar95_5dPct < 0
                                  ? "var(--semantic-profit)"
                                  : pos.componentVar95_5dPct === 0
                                    ? "var(--ink-muted)"
                                    : "var(--semantic-warn)"
                            }}
                          >
                            {formatNumber(pos.componentVar95_5dPct, 2)}% (
                            {formatUsd(pos.componentVar95_5dUsd, 0)})
                          </td>
                          <td
                            className="px-2 py-2 text-right"
                            style={{
                              color:
                                pos.componentVar95_20dPct < 0
                                  ? "var(--semantic-profit)"
                                  : pos.componentVar95_20dPct === 0
                                    ? "var(--ink-muted)"
                                    : "var(--semantic-loss)"
                            }}
                          >
                            {formatNumber(pos.componentVar95_20dPct, 2)}% (
                            {formatUsd(pos.componentVar95_20dUsd, 0)})
                          </td>
                          <td
                            className="py-2 pl-2 text-right font-semibold"
                            style={{
                              color:
                                pos.componentVarPct < 0
                                  ? "var(--semantic-profit)"
                                  : pos.componentVarPct === 0
                                    ? "var(--ink-muted)"
                                    : "var(--accent-phi)"
                            }}
                          >
                            {formatNumber(pos.componentVarPct, 1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {data.eventVar.events.length > 0 && (
              <div className="space-y-2 rounded-[5px] border border-border bg-secondary/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-foreground uppercase">
                    <CalendarBlank size={13} className="text-[var(--semantic-warn)]" />
                    <span>
                      {isId
                        ? "Eksposur Event-VaR 72 Jam (Bobot Terbuka × σ_J)"
                        : "72h Portfolio Event-VaR (Open Weights × σ_J)"}
                    </span>
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    Worst-Case: {formatNumber(data.eventVar.worstCaseEventVarPct, 2)}% (
                    {formatUsd(data.eventVar.worstCaseEventVarUsd, 0)})
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {data.eventVar.events.slice(0, 6).map((ev) => (
                    <div
                      key={ev.id}
                      className="space-y-1 rounded-[4px] border border-border/80 bg-background/50 p-2.5"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-semibold text-foreground">{ev.title}</span>
                        <Badge variant="warn">T−{formatNumber(ev.hoursUntil, 0)}h</Badge>
                      </div>
                      <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                        Corr-Adj:{" "}
                        <strong className="text-[var(--semantic-warn)]">
                          {formatNumber(ev.corrAdjustedRiskPct, 2)}% (
                          {formatUsd(ev.corrAdjustedRiskUsd, 0)})
                        </strong>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {ev.assetShocks.slice(0, 4).map((sh) => (
                          <Badge key={`${ev.id}-${sh.symbol}`} variant="outline" className="text-[9px]">
                            {sh.symbol} σ_J {formatNumber(sh.sigmaJPct, 1)}% ({formatNumber(sh.equityShockPct, 2)}%)
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <QuantCroPreTradeSim
              isId={isId}
              accountEquityUsd={data.accountEquityUsd}
              windowDays={windowDays}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}
