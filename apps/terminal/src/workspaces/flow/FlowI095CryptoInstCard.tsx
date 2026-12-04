import { useMemo } from "react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095CryptoInstBundle } from "@/lib/api"
import { buildDeribitSurfaceReceipt } from "@/lib/auditReceipts"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

interface FlowI095CryptoInstCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function fmt(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v.toFixed(digits)}${suffix}`
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function fmtCompactUsd(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  const abs = Math.abs(v)
  if (abs >= 1e9) return `$${(v / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `$${(v / 1e6).toFixed(1)}M`
  return `$${v.toFixed(0)}`
}

function fmtInt(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  return Math.round(v).toLocaleString("en-US")
}

function assetPriceSeriesId(code: string): string | null {
  const c = code.trim().toUpperCase()
  if (c === "BTC") return "PRICE:BTCUSD"
  if (c === "ETH") return "PRICE:ETHUSD"
  return null
}

export function FlowI095CryptoInstCard({
  isId,
  deepBundles,
  asOfUtc
}: FlowI095CryptoInstCardProps) {
  const { openSeriesProvenance } = useTerminal()
  const data = (deepBundles?.i095_crypto_inst ?? null) as I095CryptoInstBundle | null
  const deribit = data?.deribit ?? []
  const stablecoins = data?.stablecoins ?? []
  const onchain = data?.onchain ?? []

  const deribitReceipt = useMemo(
    () =>
      buildDeribitSurfaceReceipt({
        asOf: data?.as_of ?? asOfUtc ?? "—",
        rows: deribit
      }),
    [data?.as_of, asOfUtc, deribit]
  )

  const hasContent = deribit.length > 0 || stablecoins.length > 0 || onchain.length > 0

  return (
    <FunnelPanel
      title={
        isId
          ? "Institusi Kripto: Deribit Options Surface, Arus Stablecoin & Coin Metrics On-Chain"
          : "Crypto Institutional: Deribit Options Surface, Per-Stablecoin Flows & On-Chain"
      }
      stage="LOCAL"
      glossaryKey="deribit_dvol_skew"
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Menggabungkan kurva volatilitas & skew 25-delta opsi Deribit (DVOL, term slope, Max Pain, VRP 30D), arus pasokan & deviasi peg per-stablecoin (USDT/USDC/USDe/DAI), serta valuasi on-chain MVRV 365D z-score & netflow bursa."
          : "Combines Deribit BTC/ETH options surfaces (DVOL, 25d skew, term structure, OI/Max Pain, 30D VRP), per-stablecoin 7D/30D supply flows and peg bps (USDT/USDC/USDe/DAI), and Coin Metrics MVRV 365D z-score plus exchange netflows."
      }
      headerRight={deribit.length > 0 ? <AuditMathButton receipt={deribitReceipt} /> : undefined}
    >
      {!hasContent ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu sinkronisasi snapshot Deribit, DeFiLlama stablecoins & Coin Metrics."
            : "Awaiting Deribit, DeFiLlama stablecoins & Coin Metrics snapshot synchronization."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {deribit.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "Deribit Options Surface (DVOL, 25d Skew 7D/30D/90D, Term Slope, Max Pain & VRP)"
                  : "Deribit Options Surface (DVOL, 25d Skew 7D/30D/90D, Term Slope, Max Pain & VRP)"}
              </div>
              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {deribit.map((row) => {
                  const sid = assetPriceSeriesId(row.currency)
                  const isOk =
                    isNum(row.dvol_close) || isNum(row.atm_iv_30d) || isNum(row.rr25_30d)
                  const invertedTerm =
                    isNum(row.iv_term_slope_30_7) && row.iv_term_slope_30_7 < 0
                  return (
                    <div
                      key={row.currency}
                      className="rounded-[4px] border border-border bg-secondary/60 p-3"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (sid) openSeriesProvenance(sid)
                          }}
                          disabled={!sid}
                          className="font-mono-num cursor-pointer text-sm font-semibold text-[var(--accent-phi)] hover:underline disabled:cursor-default disabled:no-underline"
                        >
                          {row.currency} Options
                        </button>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={
                              !isOk ? "secondary" : invertedTerm ? "loss" : "profit"
                            }
                          >
                            {!isOk
                              ? row.status ?? (isId ? "Menunggu Feed" : "Awaiting Feed")
                              : invertedTerm
                                ? isId
                                  ? "Term Terbalik"
                                  : "Term Inverted"
                                : "Contango"}
                          </Badge>
                          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                            {(row.ts ?? "—").slice(0, 10)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            DVOL
                          </div>
                          <div className="font-mono-num text-sm font-semibold text-foreground">
                            {fmt(row.dvol_close, 1)}
                          </div>
                        </div>
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            ATM 7/30/90
                          </div>
                          <div className="font-mono-num text-xs font-semibold text-foreground">
                            {fmt(row.atm_iv_7d, 0)}/{fmt(row.atm_iv_30d, 0)}/{fmt(row.atm_iv_90d, 0)}%
                          </div>
                        </div>
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            RR25 7/30/90
                          </div>
                          <div
                            className="font-mono-num text-xs font-semibold"
                            style={{
                              color: isNum(row.rr25_30d)
                                ? row.rr25_30d >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(row.rr25_7d, 1)} / {fmtSigned(row.rr25_30d, 1)} / {fmtSigned(row.rr25_90d, 1)}
                          </div>
                        </div>
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            VRP 30D
                          </div>
                          <div
                            className="font-mono-num text-sm font-semibold"
                            style={{
                              color: isNum(row.vrp_30d)
                                ? row.vrp_30d >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(row.vrp_30d, 1, "pp")}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono-num mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-secondary)]">
                        <span>
                          Slope 30−7: {fmtSigned(row.iv_term_slope_30_7, 1, "pp")} · 90−30:{" "}
                          {fmtSigned(row.iv_term_slope_90_30, 1, "pp")}
                        </span>
                        <span>
                          OI {fmtCompactUsd(row.total_oi_usd)} · P/C {fmt(row.put_call_oi_ratio, 2)} · Max Pain{" "}
                          {isNum(row.max_pain_near_expiry) ? `$${fmtInt(row.max_pain_near_expiry)}` : "—"}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {stablecoins.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "DeFiLlama Likuiditas Per-Stablecoin (Arus 7D/30D & Deviasi Peg bp)"
                  : "DeFiLlama Per-Stablecoin Liquidity (7D/30D Supply Flows & Peg Deviation bp)"}
              </div>
              <div className="overflow-x-auto rounded-[4px] border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-2.5 py-1.5">Token</th>
                      <th className="px-2 py-1.5 text-right">{isId ? "Pasokan" : "Supply"}</th>
                      <th className="px-2 py-1.5 text-right">Peg</th>
                      <th className="px-2 py-1.5 text-right">Dev (bp)</th>
                      <th className="px-2 py-1.5 text-right">Δ7D ($B)</th>
                      <th className="px-2 py-1.5 text-right">Δ30D ($B / %)</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60">
                    {stablecoins.map((s) => {
                      const depeg = isNum(s.peg_dev_bp) && Math.abs(s.peg_dev_bp) >= 25
                      return (
                        <tr key={s.symbol}>
                          <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">
                            {s.symbol}
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold">
                            {isNum(s.circulating_usd_b) ? `$${s.circulating_usd_b.toFixed(2)}B` : "—"}
                          </td>
                          <td className="px-2 py-1.5 text-right">{fmt(s.peg_price, 4)}</td>
                          <td
                            className="px-2 py-1.5 text-right"
                            style={{ color: depeg ? "var(--semantic-loss)" : "var(--ink-secondary)" }}
                          >
                            {fmtSigned(s.peg_dev_bp, 1, "bp")}
                          </td>
                          <td
                            className="px-2 py-1.5 text-right"
                            style={{
                              color: isNum(s.change_7d_usd_b)
                                ? s.change_7d_usd_b >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(s.change_7d_usd_b, 2, "B")}
                          </td>
                          <td
                            className="px-2 py-1.5 text-right"
                            style={{
                              color: isNum(s.change_30d_usd_b)
                                ? s.change_30d_usd_b >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(s.change_30d_usd_b, 2, "B")} ({fmtSigned(s.change_30d_pct, 1, "%")})
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {onchain.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId
                  ? "Coin Metrics On-Chain (MVRV 365D Z-Score/Persentil, Alamat Aktif & Netflow Bursa)"
                  : "Coin Metrics On-Chain (MVRV Rolling 365D Z-Score/Pct, Active Addresses & Exchange Netflow)"}
              </div>
              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {onchain.map((o) => {
                  const sid = assetPriceSeriesId(o.asset)
                  const z = o.mvrv_z_365d
                  const zTone = !isNum(z)
                    ? "outline"
                    : z >= 1.5
                      ? "loss"
                      : z <= -1.0
                        ? "profit"
                        : "secondary"
                  return (
                    <div
                      key={o.asset}
                      className="rounded-[4px] border border-border bg-secondary/60 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (sid) openSeriesProvenance(sid)
                          }}
                          disabled={!sid}
                          className="font-mono-num cursor-pointer text-sm font-semibold text-[var(--accent-phi)] hover:underline disabled:cursor-default disabled:no-underline"
                        >
                          {o.asset.toUpperCase()} On-Chain
                        </button>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={zTone}>
                            MVRV z {fmtSigned(z, 2)} ({fmt(o.mvrv_pct_365d, 0, "%")})
                          </Badge>
                          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                            {(o.ts ?? "—").slice(0, 10)}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            MVRV Ratio
                          </div>
                          <div className="font-mono-num text-sm font-semibold text-foreground">
                            {fmt(o.mvrv, 3)}
                          </div>
                        </div>
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            Active Addr (30D)
                          </div>
                          <div className="font-mono-num text-xs font-semibold text-foreground">
                            {fmtInt(o.active_addresses)}
                          </div>
                          <div
                            className="font-mono-num text-[9px]"
                            style={{
                              color: isNum(o.adr_act_30d_growth_pct)
                                ? o.adr_act_30d_growth_pct >= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(o.adr_act_30d_growth_pct, 1, "%")}
                          </div>
                        </div>
                        <div className="rounded-[3px] border border-border/70 bg-card/70 p-2">
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            Exch Netflow
                          </div>
                          <div
                            className="font-mono-num text-sm font-semibold"
                            style={{
                              color: isNum(o.exchange_netflow_usd_m)
                                ? o.exchange_netflow_usd_m <= 0
                                  ? "var(--semantic-profit)"
                                  : "var(--semantic-loss)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {isNum(o.exchange_netflow_usd_m)
                              ? `${o.exchange_netflow_usd_m >= 0 ? "+" : "-"}$${Math.abs(o.exchange_netflow_usd_m).toFixed(0)}M`
                              : "—"}
                          </div>
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                            ExSply {isNum(o.supply_ex_usd_b) ? `$${o.supply_ex_usd_b.toFixed(1)}B` : "—"}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
