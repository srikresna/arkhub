import { useMemo } from "react"
import { ArrowRight } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095CryptoInstBundle } from "@/lib/api"
import { buildDeribitSurfaceReceipt } from "@/lib/auditReceipts"
import { formatSignedZeroSafe, stripNegativeZero } from "@/lib/seriesPolarity"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { humanizeFlowToken } from "./flowLabels"

interface FlowI095CryptoInstCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly hideDeskLink?: boolean
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function fmt(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "-"
  return `${stripNegativeZero(v, digits).toFixed(digits)}${suffix}`
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  return formatSignedZeroSafe(v, digits, suffix)
}

function fmtCompactUsd(v: number | null | undefined): string {
  if (!isNum(v)) return "-"
  const abs = Math.abs(v)
  if (abs >= 1e9) return `$${(v / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `$${(v / 1e6).toFixed(1)}M`
  return `$${v.toFixed(0)}`
}

function fmtInt(v: number | null | undefined): string {
  if (!isNum(v)) return "-"
  return Math.round(v).toLocaleString("en-US")
}

function signedColor(
  v: number | null | undefined,
  invert = false
): string {
  if (!isNum(v) || v === 0) return "var(--ink-muted)"
  const positive = invert ? v < 0 : v > 0
  return positive ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function fmtSignedUsdM(v: number | null | undefined): string {
  if (!isNum(v)) return "-"
  const prefix = v > 0 ? "+" : v < 0 ? "-" : ""
  return `${prefix}$${Math.round(Math.abs(v)).toLocaleString("en-US")}M`
}

function fmtMvrvPercentile(v: number | null | undefined): string {
  if (!isNum(v)) return "-"
  return `P${Math.round(v)}`
}

export function detectHyperliquidDominatedOi(
  deepBundles: Record<string, unknown> | null | undefined
): boolean {
  const root =
    deepBundles?.i098_cross_asset && typeof deepBundles.i098_cross_asset === "object"
      ? (deepBundles.i098_cross_asset as Record<string, unknown>)
      : null
  const hlBlock =
    root?.hyperliquidFunding && typeof root.hyperliquidFunding === "object"
      ? (root.hyperliquidFunding as Record<string, unknown>)
      : null
  const rows = Array.isArray(hlBlock?.rows) ? hlBlock.rows : []
  if (rows.length === 0) return false
  let hasHlOi = false
  let hasBinanceOi = false
  let hasBybitOi = false
  for (const item of rows) {
    if (!item || typeof item !== "object") continue
    const rec = item as Record<string, unknown>
    const venue = String(rec.venue ?? "").trim().toUpperCase()
    const oi = typeof rec.oiUsd === "number" && Number.isFinite(rec.oiUsd) ? rec.oiUsd : 0
    if (oi <= 0) continue
    if (venue.includes("HL") || venue.includes("HYPERLIQUID")) hasHlOi = true
    if (venue.includes("BIN")) hasBinanceOi = true
    if (venue.includes("BYBIT")) hasBybitOi = true
  }
  return hasHlOi && (!hasBinanceOi || !hasBybitOi)
}

function deribitSeriesId(code: string, suffix: string): string | null {
  const c = code.trim().toUpperCase()
  if (c === "BTC" || c === "ETH") return `DERIBIT:${c}_${suffix}`
  return null
}

function stablecoinSeriesId(symbol: string): string | null {
  const s = symbol.trim().toUpperCase()
  if (s === "USDT" || s === "USDC" || s === "USDE" || s === "DAI") {
    return `STABLE:${s}_USD_B`
  }
  return null
}

function onchainSeriesId(asset: string, suffix: string): string | null {
  const a = asset.trim().toUpperCase()
  if (a === "BTC" || a === "ETH") return `ONCHAIN:${a}_${suffix}`
  return null
}

export function FlowI095CryptoInstCard({
  isId,
  deepBundles,
  asOfUtc,
  hideDeskLink = false
}: FlowI095CryptoInstCardProps) {
  const { openSeriesProvenance, setPage } = useTerminal()
  const data = (deepBundles?.i095_crypto_inst ?? null) as I095CryptoInstBundle | null
  const deribit = data?.deribit ?? []
  const stablecoins = data?.stablecoins ?? []
  const onchain = data?.onchain ?? []
  const hyperliquidDominated = useMemo(
    () => detectHyperliquidDominatedOi(deepBundles),
    [deepBundles]
  )

  const deribitReceipt = useMemo(
    () =>
      buildDeribitSurfaceReceipt({
        asOf: data?.as_of ?? asOfUtc ?? "-",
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
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {hyperliquidDominated && (
            <Badge
              variant="warn"
              title={
                isId
                  ? "Cakupan OI perp didominasi Hyperliquid karena OI Binance/Bybit belum tersedia."
                  : "Perp OI coverage is Hyperliquid-Dominated because Binance/Bybit OI is missing."
              }
            >
              Hyperliquid-Dominated
            </Badge>
          )}
          {deribit.length > 0 && <AuditMathButton receipt={deribitReceipt} />}
          {!hideDeskLink && (
            <button
              type="button"
              onClick={() => setPage("desk_crypto_inst")}
              className="font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/35 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)] sm:min-h-7"
            >
              <span>{isId ? "Buka Desk Kripto" : "Open Crypto Desk"}</span>
              <ArrowRight size={10} />
            </button>
          )}
        </div>
      }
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
                  const dvolSid = deribitSeriesId(row.currency, "DVOL")
                  const atmSid = deribitSeriesId(row.currency, "ATM_IV_30D")
                  const rrSid = deribitSeriesId(row.currency, "RR25_30D")
                  const vrpSid = deribitSeriesId(row.currency, "VRP30")
                  const isOk =
                    isNum(row.dvol_close) || isNum(row.atm_iv_30d) || isNum(row.rr25_30d)
                  const hasTermSlope = isNum(row.iv_term_slope_30_7)
                  const invertedTerm = hasTermSlope && row.iv_term_slope_30_7 < 0
                  const contangoTerm = hasTermSlope && row.iv_term_slope_30_7 > 0
                  const termBadgeVariant = !isOk
                    ? "secondary"
                    : !hasTermSlope
                      ? "outline"
                      : invertedTerm
                        ? "loss"
                        : contangoTerm
                          ? "profit"
                          : "outline"
                  const termBadgeLabel = !isOk
                    ? row.status
                      ? humanizeFlowToken(row.status)
                      : isId
                        ? "Menunggu Feed"
                        : "Awaiting Feed"
                    : !hasTermSlope
                      ? "-"
                      : invertedTerm
                        ? isId
                          ? "Term Terbalik"
                          : "Term Inverted"
                        : contangoTerm
                          ? "Contango"
                          : "Flat"
                  return (
                    <div
                      key={row.currency}
                      className="rounded-[4px] border border-border bg-secondary/60 p-3"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (dvolSid) openSeriesProvenance(dvolSid)
                          }}
                          disabled={!dvolSid}
                          className="font-mono-num cursor-pointer text-sm font-semibold text-[var(--accent-phi)] hover:underline disabled:cursor-default disabled:no-underline"
                        >
                          {row.currency} Options
                        </button>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={termBadgeVariant}>
                            {termBadgeLabel}
                          </Badge>
                          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                            {(row.ts ?? "-").slice(0, 10)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => dvolSid && openSeriesProvenance(dvolSid)}
                          disabled={!dvolSid}
                          className="min-w-0 cursor-pointer rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            DVOL
                          </div>
                          <div className="font-mono-num text-sm font-semibold text-foreground">
                            {fmt(row.dvol_close, 1)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => vrpSid && openSeriesProvenance(vrpSid)}
                          disabled={!vrpSid}
                          className="min-w-0 cursor-pointer rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            VRP 30D
                          </div>
                          <div
                            className="font-mono-num text-sm font-semibold"
                            style={{ color: signedColor(row.vrp_30d) }}
                          >
                            {fmtSigned(row.vrp_30d, 1, "pp")}
                          </div>
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                            DVOL - RV30
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => atmSid && openSeriesProvenance(atmSid)}
                          disabled={!atmSid}
                          className="min-w-0 cursor-pointer overflow-hidden rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            ATM IV (7D / 30D / 90D)
                          </div>
                          <div className="font-mono-num mt-0.5 flex flex-wrap items-baseline gap-x-1 text-[11px] font-semibold text-foreground">
                            <span>{fmt(row.atm_iv_7d, 1)}</span>
                            <span className="text-[var(--ink-muted)]">/</span>
                            <span>{fmt(row.atm_iv_30d, 1)}</span>
                            <span className="text-[var(--ink-muted)]">/</span>
                            <span>{fmt(row.atm_iv_90d, 1)}%</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => rrSid && openSeriesProvenance(rrSid)}
                          disabled={!rrSid}
                          className="min-w-0 cursor-pointer overflow-hidden rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            RR25 (7D / 30D / 90D)
                          </div>
                          <div
                            className="font-mono-num mt-0.5 flex flex-wrap items-baseline gap-x-1 text-[11px] font-semibold"
                            style={{ color: signedColor(row.rr25_30d) }}
                          >
                            <span>{fmtSigned(row.rr25_7d, 1)}</span>
                            <span className="text-[var(--ink-muted)]">/</span>
                            <span>{fmtSigned(row.rr25_30d, 1)}</span>
                            <span className="text-[var(--ink-muted)]">/</span>
                            <span>{fmtSigned(row.rr25_90d, 1)}</span>
                          </div>
                        </button>
                      </div>

                      <div className="font-mono-num mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-secondary)]">
                        <span>
                          Slope 30-7: {fmtSigned(row.iv_term_slope_30_7, 1, "pp")} · 90-30:{" "}
                          {fmtSigned(row.iv_term_slope_90_30, 1, "pp")}
                        </span>
                        <span>
                          OI {fmtCompactUsd(row.total_oi_usd)} · P/C {fmt(row.put_call_oi_ratio, 2)} · Max Pain{" "}
                          {isNum(row.max_pain_near_expiry) ? `$${fmtInt(row.max_pain_near_expiry)}` : "-"}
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
                      const stableSid = stablecoinSeriesId(s.symbol)
                      const isUsde = s.symbol.trim().toUpperCase() === "USDE"
                      return (
                        <tr
                          key={s.symbol}
                          tabIndex={stableSid ? 0 : undefined}
                          onClick={stableSid ? () => openSeriesProvenance(stableSid) : undefined}
                          onKeyDown={
                            stableSid
                              ? (e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault()
                                    openSeriesProvenance(stableSid)
                                  }
                                }
                              : undefined
                          }
                          className={
                            stableSid
                              ? "cursor-pointer hover:bg-secondary/50 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]"
                              : undefined
                          }
                        >
                          <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{s.symbol}</span>
                              {isUsde && (
                                <Badge variant="warn" className="text-[9px]">
                                  {isId ? "Yield Sintetis" : "Synthetic Yield"}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold">
                            {isNum(s.circulating_usd_b) ? `$${s.circulating_usd_b.toFixed(2)}B` : "-"}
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
                            style={{ color: signedColor(s.change_7d_usd_b) }}
                          >
                            {fmtSigned(s.change_7d_usd_b, 2, "B")}
                          </td>
                          <td
                            className="px-2 py-1.5 text-right"
                            style={{ color: signedColor(s.change_30d_usd_b) }}
                          >
                            {fmtSigned(s.change_30d_usd_b, 2, "B")} ({fmtSigned(s.change_30d_pct, 1, "%")})
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId
                  ? "Catatan USDe: USDe adalah dolar sintetis berbasis funding perp (sensitif terhadap pembalikan funding), sehingga dipisahkan dari Fiat Dry Powder (USDT + USDC)."
                  : "USDe Note: USDe is a synthetic delta-neutral yield dollar sensitive to negative funding, tracked separately from Fiat Dry Powder (USDT + USDC)."}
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
                  const mvrvSid = onchainSeriesId(o.asset, "MVRV_Z365")
                  const addrSid = onchainSeriesId(o.asset, "ACT_ADDR")
                  const netflowSid = onchainSeriesId(o.asset, "EX_NETFLOW_M")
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
                            if (mvrvSid) openSeriesProvenance(mvrvSid)
                          }}
                          disabled={!mvrvSid}
                          className="font-mono-num cursor-pointer text-sm font-semibold text-[var(--accent-phi)] hover:underline disabled:cursor-default disabled:no-underline"
                        >
                          {o.asset.toUpperCase()} On-Chain
                        </button>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={zTone}>
                            MVRV z {fmtSigned(z, 2)} ({fmtMvrvPercentile(o.mvrv_pct_365d)})
                          </Badge>
                          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                            {(o.ts ?? "-").slice(0, 10)}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => mvrvSid && openSeriesProvenance(mvrvSid)}
                          disabled={!mvrvSid}
                          className="cursor-pointer rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            MVRV Ratio
                          </div>
                          <div className="font-mono-num text-sm font-semibold text-foreground">
                            {fmt(o.mvrv, 3)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => addrSid && openSeriesProvenance(addrSid)}
                          disabled={!addrSid}
                          className="cursor-pointer rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            Active Addr (30D)
                          </div>
                          <div className="font-mono-num text-xs font-semibold text-foreground">
                            {fmtInt(o.active_addresses)}
                          </div>
                          <div
                            className="font-mono-num text-[9px]"
                            style={{ color: signedColor(o.adr_act_30d_growth_pct) }}
                          >
                            {fmtSigned(o.adr_act_30d_growth_pct, 1, "%")}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => netflowSid && openSeriesProvenance(netflowSid)}
                          disabled={!netflowSid}
                          className="cursor-pointer rounded-[3px] border border-border/70 bg-card/70 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
                        >
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                            Exch Netflow
                          </div>
                          <div
                            className="font-mono-num text-sm font-semibold"
                            style={{ color: signedColor(o.exchange_netflow_usd_m, true) }}
                          >
                            {fmtSignedUsdM(o.exchange_netflow_usd_m)}
                          </div>
                          <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                            ExSply {isNum(o.supply_ex_usd_b) ? `$${o.supply_ex_usd_b.toFixed(1)}B` : "-"}
                          </div>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId
                  ? "Netflow Bursa: + = Inflow ke Bursa (Tekanan Jual) · − = Outflow dari Bursa (Akumulasi)"
                  : "Exchange Netflow: + = Inflow / Sell Pressure · − = Outflow / Accumulation"}
              </div>
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
