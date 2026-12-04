import { useMemo } from "react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095MetalsEnergyBundle } from "@/lib/api"
import {
  eiaWowPolarityTone,
  formatEiaInventoryValue,
  formatEiaWowChange,
  isFiniteNum as isNum
} from "@/lib/i096Format"
import { buildMetalsBasisMomReceipt, buildRnskReceipt } from "@/lib/auditReceipts"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

interface FlowI095MetalsEnergyCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function fmt(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v.toFixed(digits)}${suffix}`
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function priceDigitsForMetal(sym: string): number {
  return sym.trim().toUpperCase() === "HG" ? 4 : 2
}

function toneColor(tone: "profit" | "loss" | "warn" | "neutral"): string {
  if (tone === "profit") return "var(--semantic-profit)"
  if (tone === "loss") return "var(--semantic-loss)"
  if (tone === "warn") return "var(--semantic-warn)"
  return "var(--ink-muted)"
}

function fmtQty(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  const abs = Math.abs(v)
  if (abs >= 1e6) return `${(v / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${(v / 1e3).toFixed(1)}K`
  return v.toFixed(1)
}

function regimeVariant(regime: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (regime ?? "").toUpperCase()
  if (s.includes("BACKWARD") || s.includes("CALL") || s.includes("BULL") || s.includes("TIGHT")) {
    return "profit"
  }
  if (s.includes("PUT") || s.includes("BEAR") || s.includes("CRASH")) return "loss"
  if (s.includes("CONTANGO") || s.includes("FLAT")) return "warn"
  return "outline"
}

function symbolToSeries(sym: string): string | null {
  const s = sym.trim().toUpperCase()
  if (s === "OG" || s === "GC" || s === "GOLD") return "PRICE:XAUUSD"
  if (s === "SO" || s === "SI" || s === "SILVER") return "PRICE:XAGUSD"
  if (s === "HXE" || s === "HG" || s === "COPPER") return "LME:CA_STOCKS"
  if (s === "ES") return "PRICE:ES1"
  if (s === "NQ") return "PRICE:NQ1"
  if (s === "BTC") return "PRICE:BTCUSD"
  return null
}

export function FlowI095MetalsEnergyCard({
  isId,
  deepBundles,
  asOfUtc
}: FlowI095MetalsEnergyCardProps) {
  const { openSeriesProvenance } = useTerminal()
  const data = (deepBundles?.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
  const rnskRows = data?.options_rnsk ?? []
  const basisRows = data?.basis_momentum ?? []
  const comexRows = data?.comex_stocks ?? []
  const eia = data?.eia_weekly ?? null
  const eiaRows = eia?.rows ?? []

  const rnskReceipt = useMemo(
    () => buildRnskReceipt({ asOf: data?.as_of ?? asOfUtc ?? "—", rows: rnskRows }),
    [data?.as_of, asOfUtc, rnskRows]
  )

  const basisReceipt = useMemo(
    () => buildMetalsBasisMomReceipt({ asOf: data?.as_of ?? asOfUtc ?? "—", rows: basisRows }),
    [data?.as_of, asOfUtc, basisRows]
  )

  const eiaAwaitingKey =
    eia?.status === "awaiting_api_key" || eia?.status === "skipped"
  const hasContent =
    rnskRows.length > 0 || basisRows.length > 0 || comexRows.length > 0 || Boolean(eia)

  return (
    <FunnelPanel
      title={
        isId
          ? "Logam & Energi Institusi: CME RNSK, Basis-Momentum, Gudang COMEX & EIA"
          : "Institutional Metals & Energy: CME RNSK, Basis-Momentum, COMEX Stocks & EIA"
      }
      stage="LOCAL"
      glossaryKey="cme_rnsk_basis_momentum"
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Mengukur kemencengan risiko opsi CME (RNSK & skew 25-delta), momentum kurva carry logam (HG/SI/GC/PL), rasio stok fisik COMEX Registered vs Eligible, serta inventaris energi mingguan EIA AS."
          : "Measures CME option-implied risk-neutral skewness (RNSK & 25d skew), metals futures basis-momentum (HG/SI/GC/PL), COMEX Registered vs Eligible warehouse inventory ratios, and official US EIA weekly energy stocks."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {rnskRows.length > 0 && (
            <AuditMathButton receipt={rnskReceipt} label="Audit / RNSK" />
          )}
          {basisRows.length > 0 && (
            <AuditMathButton receipt={basisReceipt} label="Audit / Basis-Mom" />
          )}
        </div>
      }
    >
      {!hasContent ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu sinkronisasi analitik CME RNSK, Basis-Momentum, COMEX & EIA."
            : "Awaiting CME RNSK, Basis-Momentum, COMEX & EIA snapshot synchronization."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {rnskRows.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "CME Options Risk-Neutral Skewness (RNSK) & 25d Skew"
                  : "CME Options Risk-Neutral Skewness (RNSK) & 25d Skew"}
              </div>
              <div className="overflow-x-auto rounded-[4px] border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-2.5 py-1.5">{isId ? "Kontrak" : "Contract"}</th>
                      <th className="px-2 py-1.5 text-right">RNSK</th>
                      <th className="px-2 py-1.5 text-right">25d Skew</th>
                      <th className="px-2 py-1.5 text-right">ATM IV</th>
                      <th className="px-2 py-1.5">{isId ? "Rezim" : "Regime"}</th>
                      <th className="px-2 py-1.5 text-right">{isId ? "Tgl" : "Date"}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60">
                    {rnskRows.map((row) => {
                      const sid = symbolToSeries(row.symbol)
                      return (
                        <tr
                          key={row.symbol}
                          onClick={sid ? () => openSeriesProvenance(sid) : undefined}
                          className={sid ? "cursor-pointer hover:bg-secondary/50" : undefined}
                        >
                          <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">
                            {row.symbol}
                          </td>
                          <td
                            className="px-2 py-1.5 text-right font-semibold"
                            style={{
                              color: isNum(row.rnsk) && row.rnsk !== 0
                                ? row.rnsk > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(row.rnsk, 3)}
                          </td>
                          <td className="px-2 py-1.5 text-right">{fmtSigned(row.skew_25d, 2, "pp")}</td>
                          <td className="px-2 py-1.5 text-right">{fmt(row.iv_atm, 1, "%")}</td>
                          <td className="px-2 py-1.5">
                            <Badge variant={regimeVariant(row.curve_regime ?? row.status)}>
                              {row.curve_regime ?? row.status ?? "—"}
                            </Badge>
                          </td>
                          <td className="px-2 py-1.5 text-right text-[10px] text-[var(--ink-muted)]">
                            {(row.ts ?? "—").slice(0, 10)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {basisRows.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "Futures Basis & Basis-Momentum Logam (HG / SI / GC / PL · 20D & 60D)"
                  : "Metals Futures Basis & Basis-Momentum (HG / SI / GC / PL · 20D & 60D)"}
              </div>
              <div className="overflow-x-auto rounded-[4px] border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-2.5 py-1.5">{isId ? "Logam" : "Metal"}</th>
                      <th className="px-2 py-1.5 text-right">F1 / F2</th>
                      <th className="px-2 py-1.5 text-right">Ann Basis</th>
                      <th className="px-2 py-1.5 text-right">BM 20D</th>
                      <th className="px-2 py-1.5 text-right">BM 60D</th>
                      <th className="px-2 py-1.5">{isId ? "Kurva" : "Curve"}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60">
                    {basisRows.map((row) => {
                      const sid = symbolToSeries(row.symbol)
                      const digits = priceDigitsForMetal(row.symbol)
                      return (
                        <tr
                          key={row.symbol}
                          onClick={sid ? () => openSeriesProvenance(sid) : undefined}
                          className={sid ? "cursor-pointer hover:bg-secondary/50" : undefined}
                        >
                          <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">
                            {row.symbol}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            {fmt(row.front_price, digits)} / {fmt(row.next_price, digits)}
                          </td>
                          <td
                            className="px-2 py-1.5 text-right font-semibold"
                            style={{
                              color: isNum(row.ann_basis_pct) && row.ann_basis_pct !== 0
                                ? row.ann_basis_pct > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--ink-primary)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(row.ann_basis_pct, 2, "%")}
                          </td>
                          <td className="px-2 py-1.5 text-right">{fmtSigned(row.basis_mom_20d, 2, "pp")}</td>
                          <td className="px-2 py-1.5 text-right">{fmtSigned(row.basis_mom_60d, 2, "pp")}</td>
                          <td className="px-2 py-1.5">
                            <Badge variant={regimeVariant(row.regime ?? row.status)}>
                              {row.regime ?? row.status ?? "—"}
                            </Badge>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {comexRows.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "Stok Gudang COMEX (Registered vs Eligible · Fisik Tersedia untuk Penyerahan)"
                  : "COMEX Warehouse Stocks (Registered vs Eligible · Deliverable Physical Supply)"}
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {comexRows.map((row) => {
                  const sid = symbolToSeries(row.metal)
                  const regPct = isNum(row.registered_pct)
                    ? Math.max(0, Math.min(100, row.registered_pct))
                    : 0
                  const tightReg = isNum(row.registered_pct) && row.registered_pct < 30
                  return (
                    <button
                      key={row.metal}
                      type="button"
                      onClick={() => {
                        if (sid) openSeriesProvenance(sid)
                      }}
                      disabled={!sid}
                      className="cursor-pointer rounded-[4px] border border-border bg-secondary/70 p-3 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default disabled:hover:border-border"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-sm font-semibold text-[var(--accent-phi)]">
                          COMEX {row.metal}
                        </span>
                        <Badge variant={tightReg ? "warn" : "secondary"}>
                          Reg {fmt(row.registered_pct, 1, "%")}
                        </Badge>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-card">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${regPct}%`,
                            background: tightReg ? "var(--semantic-warn)" : "var(--accent-phi)"
                          }}
                        />
                      </div>
                      <div className="font-mono-num mt-2 grid grid-cols-2 gap-1 text-[11px]">
                        <div>
                          <div className="text-[9px] text-[var(--ink-muted)] uppercase">Registered</div>
                          <div className="font-semibold text-foreground">{fmtQty(row.registered)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[9px] text-[var(--ink-muted)] uppercase">Eligible</div>
                          <div className="font-semibold text-foreground">{fmtQty(row.eligible)}</div>
                        </div>
                      </div>
                      <div className="font-mono-num mt-1.5 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                        <span>
                          Total {fmtQty(row.total)} {row.unit ?? ""}
                        </span>
                        <span
                          style={{
                            color: isNum(row.daily_change) && row.daily_change !== 0
                              ? row.daily_change < 0
                                ? "var(--semantic-warn)"
                                : "var(--semantic-profit)"
                              : "var(--ink-muted)"
                          }}
                        >
                          Δ1D {isNum(row.daily_change) ? `${row.daily_change > 0 ? "+" : ""}${fmtQty(row.daily_change)}` : "—"}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {eia && (
            <div className="space-y-1.5 border-t border-border/70 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId
                    ? "EIA Inventaris Energi Mingguan AS (Minyak Mentah, Cushing, SPR & Gas Alam)"
                    : "US EIA Weekly Energy Inventories (Crude ex-SPR, Cushing, SPR & Natural Gas)"}
                </span>
                {eiaAwaitingKey ? (
                  <Badge variant="secondary">
                    {isId ? "Info · Menunggu EIA_API_KEY" : "Info · Awaiting EIA_API_KEY"}
                  </Badge>
                ) : (
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {(eia.as_of ?? "—").slice(0, 10)}
                  </span>
                )}
              </div>

              {eiaAwaitingKey || eiaRows.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/50 px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
                  <span>
                    {isId
                      ? "Feed resmi EIA API v2 aktif otomatis segera setelah variabel EIA_API_KEY dikonfigurasi di server."
                      : "Official EIA Open Data API v2 feed activates automatically once EIA_API_KEY is configured on the server."}
                  </span>
                  {eia.reason && (
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {eia.reason}
                    </span>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {isId
                      ? "1 MBBL = 1.000 bbl (dikonversi ke Million Barrels · BCF untuk NatGas) · Build (+) = Bearish · Draw (−) = Bullish"
                      : "1 MBBL = 1,000 bbl (converted to Million Barrels · BCF for NatGas) · Build (+) = Bearish · Draw (−) = Bullish"}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {eiaRows.map((r) => (
                      <div
                        key={r.series_id}
                        className="rounded-[4px] border border-border bg-secondary p-2"
                      >
                        <div className="truncate font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                          {r.name ?? r.series_id}
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                          {formatEiaInventoryValue(r.value, r.unit)}
                        </div>
                        <div
                          className="font-mono-num text-[9px]"
                          style={{ color: toneColor(eiaWowPolarityTone(r.wow_change)) }}
                        >
                          WoW {formatEiaWowChange(r.wow_change, r.unit)} · {(r.ts ?? "—").slice(0, 10)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
