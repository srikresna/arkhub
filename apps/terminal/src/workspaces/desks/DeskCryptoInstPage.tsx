import { useMemo } from "react"
import type { LiveVerdict } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import type { I095CryptoInstBundle } from "@/lib/api"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { Button } from "@/components/ui/button"
import { FlowI095CryptoInstCard } from "@/workspaces/flow/FlowI095CryptoInstCard"
import { FlowI096CryptoCharts } from "@/workspaces/flow/FlowI096CryptoCharts"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskContextBar, type DeskAlertTriggerPreset, type DeskGlossaryChip } from "./DeskActionBar"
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

const CRYPTO_GLOSSARY: readonly DeskGlossaryChip[] = [
  { termKey: "deribit_dvol_skew", label: "DVOL" },
  { termKey: "deribit_dvol_skew", label: "VRP30" },
  { termKey: "rr25_risk_reversal", label: "RR25" },
  { termKey: "stablecoin_onchain_mvrv", label: "USDe" },
  { termKey: "stablecoin_onchain_mvrv", label: "MVRV" },
  { termKey: "puell_hash_ribbons", label: "Puell" }
]

const CRYPTO_ALERTS: readonly DeskAlertTriggerPreset[] = [
  { key: "deribit_vol_shock", labelId: "Alert Vol Deribit", labelEn: "Deribit Vol Alert" },
  { key: "stablecoin_depeg", labelId: "Alert Depeg Stable", labelEn: "Stablecoin Depeg Alert" }
]

interface DeskCryptoInstPageProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

export function formatNetflowMillions(v: number | null | undefined): string {
  if (!isNum(v)) return "Coin Metrics"
  const roundedAbs = Math.round(Math.abs(v))
  if (roundedAbs === 0) return "Netflow $0M"
  return `Netflow ${v > 0 ? "+" : "-"}$${roundedAbs}M`
}

const CRYPTO_QUICK_SYMBOLS = ["BTCUSD", "ETHUSD"] as const

export function DeskCryptoInstPage({ isId, deepBundles, asOfUtc }: DeskCryptoInstPageProps) {
  const { openSeriesProvenance, openAssetDeepDive } = useTerminal()
  const data = (deepBundles?.i095_crypto_inst ?? null) as I095CryptoInstBundle | null

  const snapshot = useMemo(() => {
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
    return { btcOpt, ethOpt, usde, fiatB, usdeSharePct, worstPeg, btcOnchain }
  }, [data])

  const kpis = useMemo(() => {
    const { btcOpt, ethOpt, usde, fiatB, usdeSharePct, worstPeg, btcOnchain } = snapshot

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
        label: "Fiat Dry Powder",
        value: isNum(fiatB) ? `$${fiatB.toFixed(1)}B` : "—",
        sub: "USDT + USDC (ex-USDe)",
        sid: "STABLE:FIAT_USD_B",
        tone: "neutral"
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
        sub: isId ? "Waspada ≥15bp · Kritis ≥50bp" : "Warn ≥15bp · Stress ≥50bp",
        sid: worstPeg ? `STABLE:${worstPeg.sym.toUpperCase()}_PEG_DEV_BP` : "STABLE:USDT_PEG_DEV_BP",
        tone: !worstPeg
          ? "neutral"
          : Math.abs(worstPeg.bp) >= 50
            ? "loss"
            : Math.abs(worstPeg.bp) >= 15
              ? "warn"
              : "neutral"
      },
      {
        label: "BTC MVRV Z · Netflow",
        value: fmtSigned(btcOnchain?.mvrv_z_365d, 2, "σ"),
        sub: formatNetflowMillions(btcOnchain?.exchange_netflow_usd_m),
        sid: "ONCHAIN:BTC_MVRV_Z365",
        tone:
          isNum(btcOnchain?.mvrv_z_365d) && btcOnchain.mvrv_z_365d >= 1.5
            ? "loss"
            : isNum(btcOnchain?.mvrv_z_365d) && btcOnchain.mvrv_z_365d <= -1.0
              ? "profit"
              : "neutral"
      }
    ] as const
  }, [snapshot, isId])

  const deskVerdict = useMemo<LiveVerdict>(() => {
    const { btcOpt, usdeSharePct, worstPeg, btcOnchain } = snapshot
    const dvol = btcOpt?.dvol_close ?? null
    const slope = btcOpt?.iv_term_slope_30_7 ?? null
    const mvrv = btcOnchain?.mvrv_z_365d ?? null
    const hasStress =
      (isNum(dvol) && dvol >= 80) ||
      (isNum(slope) && slope < -5) ||
      (worstPeg !== null && Math.abs(worstPeg.bp) >= 50)
    const hasWatch =
      !hasStress &&
      ((worstPeg !== null && Math.abs(worstPeg.bp) >= 15) ||
        (isNum(usdeSharePct) && usdeSharePct >= 8) ||
        (isNum(mvrv) && mvrv >= 1.5))
    const hasAny = isNum(dvol) || worstPeg !== null || isNum(mvrv)

    const severity = hasStress ? "stress" : hasWatch ? "watch" : "calm"
    const headline = !hasAny
      ? isId
        ? "Data struktur opsi Deribit, stablecoin, dan on-chain menunggu pembaruan berikutnya."
        : "Deribit options surface, stablecoin peg, and on-chain telemetry is awaiting the next refresh."
      : hasStress
        ? isId
          ? `Tekanan struktur kripto aktif: BTC DVOL ${isNum(dvol) ? dvol.toFixed(1) : "—"}, Slope 30−7 ${fmtSigned(slope, 1, "pp")}, deviasi peg maks ${worstPeg ? `${worstPeg.sym} ${fmtSigned(worstPeg.bp, 1, "bp")}` : "—"}.`
          : `Crypto structure stress active: BTC DVOL at ${isNum(dvol) ? dvol.toFixed(1) : "—"}, 30−7 slope ${fmtSigned(slope, 1, "pp")}, max peg deviation ${worstPeg ? `${worstPeg.sym} ${fmtSigned(worstPeg.bp, 1, "bp")}` : "—"}.`
        : hasWatch
          ? isId
            ? `Pantau risiko mikrostruktur kripto: deviasi peg ${worstPeg ? `${worstPeg.sym} ${fmtSigned(worstPeg.bp, 1, "bp")}` : "—"}, porsi USDe ${isNum(usdeSharePct) ? `${usdeSharePct.toFixed(1)}%` : "—"}, BTC MVRV Z ${fmtSigned(mvrv, 2, "σ")}.`
            : `Monitor crypto microstructure risk: max peg dev ${worstPeg ? `${worstPeg.sym} ${fmtSigned(worstPeg.bp, 1, "bp")}` : "—"}, USDe share ${isNum(usdeSharePct) ? `${usdeSharePct.toFixed(1)}%` : "—"}, BTC MVRV Z ${fmtSigned(mvrv, 2, "σ")}.`
          : isId
            ? `Struktur derivatif & stablecoin kripto terukur: BTC DVOL ${isNum(dvol) ? dvol.toFixed(1) : "—"} dan peg stablecoin berada dalam rentang normal.`
            : `Crypto derivatives and stablecoin structure is orderly: BTC DVOL at ${isNum(dvol) ? dvol.toFixed(1) : "—"} and stablecoin pegs remain within normal tolerance.`

    return {
      headline,
      severity,
      staleWarning: null,
      simulationNote: null,
      minObsNote: null,
      tier: "A",
      watchNextId: "Pantau inversi kurva IV (Slope 30−7 < −5pp), pelemahan RR25, atau pelebaran deviasi peg di atas 15 bp.",
      watchNextEn: "Watch for IV term inversion (30−7 slope < −5pp), deepening negative RR25, or stablecoin peg drift above 15 bp."
    }
  }, [snapshot, isId])

  return (
    <div className="space-y-4">
      <LiveVerdictBanner
        verdict={deskVerdict}
        label={isId ? "Ringkasan Desk Kripto Institusional" : "Crypto Institutional Desk Summary"}
      />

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

      <DeskContextBar
        isId={isId}
        glossaryTerms={CRYPTO_GLOSSARY}
        alertPresets={CRYPTO_ALERTS}
        alertCtaId="Pusat Alert"
        alertCtaEn="Alert Center"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3 py-2 text-xs">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Analisis Cepat Aset Kripto:" : "Quick Crypto Deep Dive:"}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {CRYPTO_QUICK_SYMBOLS.map((sym) => (
            <Button
              key={sym}
              variant="outline"
              size="xs"
              onClick={() => openAssetDeepDive(sym)}
              className="font-mono-num border-[var(--accent-phi)]/45 text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/35"
            >
              {isId ? `Analisis ${sym} →` : `Analyze ${sym} →`}
            </Button>
          ))}
        </div>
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
