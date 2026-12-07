import { useMemo } from "react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  I095VolPlumbingBundle,
  I096CotMatrix30Bundle,
  I096PlumbingEnergyChartsBundle
} from "@/lib/api"
import {
  formatUsdBillions,
  isFiniteNum as isNum,
  resolveLatestOfrRepoSpread
} from "@/lib/i096Format"
import { MacroI095PlumbingVolCard } from "@/workspaces/macro/MacroI095PlumbingVolCard"
import { MacroI096PlumbingCharts } from "@/workspaces/macro/MacroI096PlumbingCharts"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"
import { DeskI098PlumbingPanel } from "./DeskI098CrossAssetPanels"

const PLUMBING_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "OFR:REPO_DVP_RATE", labelId: "OFR DVP Repo", labelEn: "OFR DVP Repo", unit: "%", decimals: 2 },
  { id: "OFR:FSI_TOTAL", labelId: "OFR FSI Total", labelEn: "OFR FSI Total", unit: "idx", decimals: 2, referenceZero: true },
  { id: "OFR:MMF_REPO_FICC", labelId: "MMF FICC Repo", labelEn: "MMF FICC Repo", unit: "$", decimals: 1 },
  { id: "PD:UST_COUPONS_M", labelId: "PD UST Coupons", labelEn: "PD UST Coupons", unit: "$M", decimals: 0 },
  { id: "PD:FAILS_DELIVER_M", labelId: "PD Fails Deliver", labelEn: "PD Fails Deliver", unit: "$M", decimals: 0 },
  { id: "CBOE:VVIX", labelId: "CBOE VVIX", labelEn: "CBOE VVIX", unit: "pts", decimals: 1 },
  { id: "CBOE:COR1M", labelId: "CBOE COR1M", labelEn: "CBOE COR1M", unit: "pts", decimals: 1 },
  { id: "FRED:DBAA", labelId: "Moody's Baa", labelEn: "Moody's Baa", unit: "%", decimals: 2 },
  { id: "CBOE:VXD", labelId: "CBOE VXD (Dow Vol)", labelEn: "CBOE VXD (Dow Vol)", unit: "pts", decimals: 1 },
  { id: "CBOE:DSPX", labelId: "CBOE DSPX Dispersion", labelEn: "CBOE DSPX Dispersion", unit: "pts", decimals: 1 },
  { id: "CBOE:PC_EQUITY", labelId: "CBOE Equity P/C", labelEn: "CBOE Equity P/C", unit: "x", decimals: 2 },
  { id: "CBOE:PC_INDEX", labelId: "CBOE Index P/C", labelEn: "CBOE Index P/C", unit: "x", decimals: 2 },
  { id: "CBOE:PC_VIX", labelId: "CBOE VIX P/C", labelEn: "CBOE VIX P/C", unit: "x", decimals: 2 },
  { id: "DIY:DIX_SP500_PCT", labelId: "DIY S&P 500 DIX", labelEn: "DIY S&P 500 DIX", unit: "%", decimals: 1 },
  { id: "DIY:BUYBACK_BLACKOUT_SPY_PCT", labelId: "SPY Buyback Blackout", labelEn: "SPY Buyback Blackout", unit: "%", decimals: 1 }
]

interface DeskPlumbingPageProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function fmtBp(v: number | null): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(1)} bp` : "—"
}

export function resolveBasisTradeKpiState(
  squeeze: boolean,
  minUstZ: number | null
): { readonly value: string; readonly tone: "loss" | "warn" | "profit" } {
  if (squeeze) return { value: "SQUEEZE", tone: "loss" }
  if (isNum(minUstZ) && minUstZ <= -1.5) {
    return { value: "CROWDED (REPO CALM)", tone: "warn" }
  }
  return { value: "NORMAL", tone: "profit" }
}

export function DeskPlumbingPage({ isId, deepBundles, asOfUtc }: DeskPlumbingPageProps) {
  const { openSeriesProvenance } = useTerminal()

  const volPlumb = (deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
  const plumbCharts = (deepBundles?.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null
  const cot30 = (deepBundles?.i096_cot_matrix_30 ?? null) as I096CotMatrix30Bundle | null

  const kpis = useMemo(() => {
    const repoHist = plumbCharts?.ofr_repo_history ?? []
    const dvpSofrRes = resolveLatestOfrRepoSpread(repoHist, "dvp_rate", "sofr_rate")
    const gcfTriRes = resolveLatestOfrRepoSpread(repoHist, "gcf_rate", "tri_rate")
    const dvpSofr = dvpSofrRes.spreadBp
    const gcfTri = gcfTriRes.spreadBp
    const fsiTotal = volPlumb?.ofr_fsi?.total ?? null
    const pd = volPlumb?.primary_dealer ?? null
    const squeeze = Boolean(cot30?.basis_trade_squeeze)
    const ratesRows = cot30?.groups?.rates ?? []
    const minUstZ = ratesRows
      .filter((r) => ["ZN", "ZB", "UB"].includes(r.instrument.toUpperCase()) && isNum(r.z_3y))
      .reduce<number | null>((acc, r) => (acc === null || (r.z_3y as number) < acc ? (r.z_3y as number) : acc), null)
    const basisState = resolveBasisTradeKpiState(squeeze, minUstZ)

    return [
      {
        label: "DVP − SOFR",
        value: fmtBp(dvpSofr),
        sub: dvpSofrRes.ts
          ? dvpSofrRes.isStaggered
            ? `${dvpSofrRes.ts} (${isId ? "selaras" : "aligned"})`
            : dvpSofrRes.ts
          : "OFR STFM",
        sid: "OFR:REPO_DVP_RATE",
        tone: isNum(dvpSofr) && dvpSofr >= 15 ? "loss" : isNum(dvpSofr) && dvpSofr >= 8 ? "warn" : "profit"
      },
      {
        label: "GCF − Tri-Party",
        value: fmtBp(gcfTri),
        sub:
          gcfTriRes.isStaggered && gcfTriRes.ts
            ? `${gcfTriRes.ts} (${isId ? "selaras" : "aligned"})`
            : isId
              ? "Premi Antar-Dealer"
              : "Interdealer Spread",
        sid: "OFR:REPO_GCF_RATE",
        tone: isNum(gcfTri) && gcfTri >= 20 ? "loss" : isNum(gcfTri) && gcfTri >= 10 ? "warn" : "neutral"
      },
      {
        label: "OFR FSI Total",
        value: isNum(fsiTotal) ? `${fsiTotal > 0 ? "+" : ""}${fsiTotal.toFixed(2)}` : "—",
        sub: `Funding ${isNum(volPlumb?.ofr_fsi?.funding) ? volPlumb.ofr_fsi.funding.toFixed(2) : "—"}`,
        sid: "OFR:FSI_TOTAL",
        tone: isNum(fsiTotal) && fsiTotal >= 1.5 ? "loss" : isNum(fsiTotal) && fsiTotal > 0 ? "warn" : "profit"
      },
      {
        label: "PD UST Coupons",
        value: isNum(pd?.ust_coupons_m) ? formatUsdBillions(pd.ust_coupons_m / 1000, 1) : "—",
        sub: `Total ${isNum(pd?.ust_total_m) ? formatUsdBillions(pd.ust_total_m / 1000, 1) : "—"}`,
        sid: "PD:UST_COUPONS_M",
        tone: isNum(pd?.ust_coupons_m) && pd.ust_coupons_m > 250_000 ? "warn" : "neutral"
      },
      {
        label: isId ? "PD Gagal Kirim" : "PD Fails Deliver",
        value: isNum(pd?.fails_deliver_m) ? formatUsdBillions(pd.fails_deliver_m / 1000, 1) : "—",
        sub: `Recv ${isNum(pd?.fails_receive_m) ? formatUsdBillions(pd.fails_receive_m / 1000, 1) : "—"}`,
        sid: "PD:FAILS_DELIVER_M",
        tone: isNum(pd?.fails_deliver_m) && pd.fails_deliver_m > 150_000 ? "loss" : "neutral"
      },
      {
        label: "UST Basis-Trade",
        value: basisState.value,
        sub: isNum(minUstZ) ? `Min ZN/ZB/UB ${minUstZ.toFixed(2)}σ` : "CFTC TFF Rates",
        sid: "COT:ZN_Z3Y",
        tone: basisState.tone
      }
    ] as const
  }, [plumbCharts, volPlumb, cot30, isId])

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
        deskKey="plumbing"
        titleId="Grafik Historis Interaktif · Treasury Plumbing, Primary Dealer & Vol"
        titleEn="Interactive Historical Hub · Treasury Plumbing, Primary Dealer & Vol"
        seriesOptions={PLUMBING_CHART_SERIES}
        wikiSlug="/desks/treasury-plumbing/"
      />

      <DeskI098PlumbingPanel isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      <MacroI096PlumbingCharts isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      <div className="grid grid-cols-1 gap-4">
        <MacroI095PlumbingVolCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus="fiscal"
          hideDeskLink
        />
        <MacroI095PlumbingVolCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus="vol"
          hideDeskLink
        />
        <MacroI095PlumbingVolCard
          isId={isId}
          deepBundles={deepBundles}
          asOfUtc={asOfUtc}
          focus="credit"
          hideDeskLink
        />
      </div>

      <FlowI096CotExpandedCard
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
        cotGroupFilter="rates"
      />
    </div>
  )
}
