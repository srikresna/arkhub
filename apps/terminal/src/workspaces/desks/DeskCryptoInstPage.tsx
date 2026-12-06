import { useMemo } from "react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095CryptoInstBundle } from "@/lib/api"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { FlowI095CryptoInstCard } from "@/workspaces/flow/FlowI095CryptoInstCard"
import { FlowI096CryptoCharts } from "@/workspaces/flow/FlowI096CryptoCharts"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"
import { DeskI098CryptoPanel } from "./DeskI098CrossAssetPanels"

const CRYPTO_INST_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "DERIBIT:BTC_DVOL", labelId: "BTC DVOL", labelEn: "BTC DVOL", unit: "pts", decimals: 1 },
  { id: "DERIBIT:BTC_VRP30", labelId: "BTC 30D VRP", labelEn: "BTC 30D VRP", unit: "pp", decimals: 2, referenceZero: true },
  { id: "DERIBIT:BTC_RR25_30D", labelId: "BTC RR25 30D", labelEn: "BTC RR25 30D", unit: "pp", decimals: 2, referenceZero: true },
  { id: "DERIBIT:BTC_SLOPE_30_7", labelId: "BTC Slope 30−7", labelEn: "BTC Slope 30−7", unit: "pp", decimals: 2, referenceZero: true },
  { id: "STABLE:FIAT_USD_B", labelId: "Fiat Dry Powder", labelEn: "Fiat Dry Powder", unit: "$B", decimals: 2 },
  { id: "STABLE:USDE_SHARE_PCT", labelId: "USDe Share %", labelEn: "USDe Share %", unit: "%", decimals: 2 },
  { id: "STABLE:USDT_PEG_DEV_BP", labelId: "USDT Peg Dev", labelEn: "USDT Peg Dev", unit: "bp", decimals: 1, referenceZero: true },
  { id: "ONCHAIN:BTC_MVRV_Z365", labelId: "BTC MVRV Z-365D", labelEn: "BTC MVRV Z-365D", unit: "σ", decimals: 2, referenceZero: true },
  { id: "ONCHAIN:BTC_EX_NETFLOW_M", labelId: "BTC Exch Netflow", labelEn: "BTC Exch Netflow", unit: "$M", decimals: 1, referenceZero: true },
  { id: "ONCHAIN:BTC_ACT_ADDR", labelId: "BTC Active Addr", labelEn: "BTC Active Addr", unit: "", decimals: 0 },
  { id: "ONCHAIN:BTC_PUELL", labelId: "BTC Puell Multiple", labelEn: "BTC Puell Multiple", unit: "x", decimals: 2 },
  { id: "ONCHAIN:BTC_EX_SUPPLY_PCT", labelId: "BTC Exch Supply %", labelEn: "BTC Exch Supply %", unit: "%", decimals: 2 },
  { id: "HL:BTC_COMP_FUND8H_BP", labelId: "HL BTC Funding 8h", labelEn: "HL BTC Funding 8h", unit: "bp", decimals: 2, referenceZero: true },
  { id: "CRYPTO_FUND:TVL_ETHEREUM_USD", labelId: "ETH DeFiLlama TVL", labelEn: "ETH DeFiLlama TVL", unit: "$", decimals: 0 },
  { id: "CRYPTO_FUND:CRYPTO_FNG", labelId: "Crypto Fear & Greed", labelEn: "Crypto Fear & Greed", unit: "idx", decimals: 0 },
  { id: "DIY:CME_BTC_BASIS_VS_SOFR_PCT", labelId: "CME BTC Basis − SOFR", labelEn: "CME BTC Basis − SOFR", unit: "%", decimals: 2, referenceZero: true }
]

interface DeskCryptoInstPageProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

export function DeskCryptoInstPage({ isId, deepBundles, asOfUtc }: DeskCryptoInstPageProps) {
  const { openSeriesProvenance } = useTerminal()
  const data = (deepBundles?.i095_crypto_inst ?? null) as I095CryptoInstBundle | null

  const kpis = useMemo(() => {
    const btcOpt = data?.deribit?.find((d) => d.currency.toUpperCase() === "BTC")
    const ethOpt = data?.deribit?.find((d) => d.currency.toUpperCase() === "ETH")
    const stables = data?.stablecoins ?? []
    const usdt = stables.find((s) => s.symbol.toUpperCase() === "USDT")
    const usdc = stables.find((s) => s.symbol.toUpperCase() === "USDC")
    const usde = stables.find((s) => s.symbol.toUpperCase() === "USDE")
    const fiatB =
      isNum(usdt?.circulating_usd_b) || isNum(usdc?.circulating_usd_b)
        ? (usdt?.circulating_usd_b ?? 0) + (usdc?.circulating_usd_b ?? 0)
        : null
    const totalB = stables.reduce((acc, s) => acc + (isNum(s.circulating_usd_b) ? s.circulating_usd_b : 0), 0)
    const usdeSharePct =
      totalB > 0 && isNum(usde?.circulating_usd_b) ? (usde.circulating_usd_b / totalB) * 100 : null
    const worstPeg = stables.reduce<{ sym: string; bp: number } | null>((acc, s) => {
      if (!isNum(s.peg_dev_bp)) return acc
      if (!acc || Math.abs(s.peg_dev_bp) > Math.abs(acc.bp)) return { sym: s.symbol, bp: s.peg_dev_bp }
      return acc
    }, null)
    const btcOnchain = data?.onchain?.find((o) => o.asset.toUpperCase() === "BTC")

    return [
      {
        label: "BTC / ETH DVOL",
        value: `${isNum(btcOpt?.dvol_close) ? btcOpt.dvol_close.toFixed(1) : "—"} / ${isNum(ethOpt?.dvol_close) ? ethOpt.dvol_close.toFixed(1) : "—"}`,
        sub: `BTC VRP30 ${fmtSigned(btcOpt?.vrp_30d, 1, "pp")}`,
        sid: "DERIBIT:BTC_DVOL",
        tone: isNum(btcOpt?.dvol_close) && btcOpt.dvol_close >= 80 ? "loss" : "neutral"
      },
      {
        label: "BTC RR25 30D · Slope",
        value: fmtSigned(btcOpt?.rr25_30d, 2, "pp"),
        sub: `Slope 30−7 ${fmtSigned(btcOpt?.iv_term_slope_30_7, 1, "pp")}`,
        sid: "DERIBIT:BTC_RR25_30D",
        tone:
          isNum(btcOpt?.iv_term_slope_30_7) && btcOpt.iv_term_slope_30_7 < -5
            ? "loss"
            : isNum(btcOpt?.rr25_30d) && btcOpt.rr25_30d > 0
              ? "profit"
              : "neutral"
      },
      {
        label: isId ? "Fiat Dry Powder" : "Fiat Dry Powder",
        value: isNum(fiatB) ? `$${fiatB.toFixed(1)}B` : "—",
        sub: "USDT + USDC (ex-USDe)",
        sid: "STABLE:FIAT_USD_B",
        tone: isNum(fiatB) ? "profit" : "neutral"
      },
      {
        label: isId ? "USDe Sintetis %" : "USDe Synthetic Share",
        value: isNum(usdeSharePct) ? `${usdeSharePct.toFixed(1)}%` : "—",
        sub: isNum(usde?.circulating_usd_b) ? `$${usde.circulating_usd_b.toFixed(2)}B · Funding Risk` : "Synthetic Yield",
        sid: "STABLE:USDE_SHARE_PCT",
        tone: isNum(usdeSharePct) && usdeSharePct >= 8 ? "warn" : "neutral"
      },
      {
        label: isId ? "Deviasi Peg Terbesar" : "Max Stable Peg Dev",
        value: worstPeg ? `${worstPeg.sym} ${fmtSigned(worstPeg.bp, 1, "bp")}` : "—",
        sub: isId ? "Batas peringatan ±50bp" : "Warn gate ±50bp",
        sid: worstPeg ? `STABLE:${worstPeg.sym.toUpperCase()}_PEG_DEV_BP` : "STABLE:USDT_PEG_DEV_BP",
        tone: worstPeg ? (Math.abs(worstPeg.bp) >= 50 ? "loss" : "profit") : "neutral"
      },
      {
        label: "BTC MVRV Z · Netflow",
        value: fmtSigned(btcOnchain?.mvrv_z_365d, 2, "σ"),
        sub: isNum(btcOnchain?.exchange_netflow_usd_m)
          ? `Netflow ${btcOnchain.exchange_netflow_usd_m > 0 ? "+" : "-"}$${Math.round(Math.abs(btcOnchain.exchange_netflow_usd_m))}M`
          : "Coin Metrics",
        sid: "ONCHAIN:BTC_MVRV_Z365",
        tone:
          isNum(btcOnchain?.mvrv_z_365d) && btcOnchain.mvrv_z_365d >= 1.5
            ? "loss"
            : isNum(btcOnchain?.mvrv_z_365d) && btcOnchain.mvrv_z_365d <= -1.0
              ? "profit"
              : "neutral"
      }
    ] as const
  }, [data, isId])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => {
          const color =
            k.tone === "loss"
              ? "var(--semantic-loss)"
              : k.tone === "warn"
                ? "var(--semantic-warn)"
                : k.tone === "profit"
                  ? "var(--semantic-profit)"
                  : "var(--ink-primary)"
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => openSeriesProvenance(k.sid)}
              className="cursor-pointer rounded-[6px] border border-border bg-card p-3 text-left transition-colors hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num truncate text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {k.label}
              </div>
              <div className="font-mono-num mt-1 text-base font-semibold" style={{ color }}>
                {k.value}
              </div>
              <div className="font-mono-num mt-0.5 text-[10px] leading-snug break-words text-[var(--ink-secondary)]">
                {k.sub}
              </div>
            </button>
          )
        })}
      </div>

      <DeskRichChartSelector
        deskKey="crypto_inst"
        titleId="Grafik Historis Interaktif · Deribit DVOL/VRP/Skew, Fiat vs USDe & On-Chain MVRV"
        titleEn="Interactive Historical Hub · Deribit DVOL/VRP/Skew, Fiat vs USDe & On-Chain MVRV"
        seriesOptions={CRYPTO_INST_CHART_SERIES}
        wikiSlug="/desks/crypto-institutional/"
      />

      <DeskI098CryptoPanel isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      <FlowI096CryptoCharts isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      <FlowI095CryptoInstCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} hideDeskLink />

      <FlowI096CotExpandedCard
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
        cotGroupFilter="crypto"
      />
    </div>
  )
}
