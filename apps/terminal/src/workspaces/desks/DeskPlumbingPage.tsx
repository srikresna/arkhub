import { useMemo } from "react"
import type { LiveVerdict } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import type {
  I095VolPlumbingBundle,
  I096CotMatrix30Bundle,
  I096PlumbingEnergyChartsBundle
} from "@/lib/api"
import {
  buildPythonVerifyScript,
  type CalculationReceiptData
} from "@/lib/auditReceipts"
import {
  formatUsdBillions,
  isFiniteNum as isNum,
  resolveLatestOfrRepoSpread
} from "@/lib/i096Format"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { MacroI095PlumbingVolCard } from "@/workspaces/macro/MacroI095PlumbingVolCard"
import { MacroI096PlumbingCharts } from "@/workspaces/macro/MacroI096PlumbingCharts"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskContextBar, type DeskAlertTriggerPreset, type DeskGlossaryChip } from "./DeskActionBar"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"

const PLUMBING_QUICK_SYMBOLS = ["XAUUSD", "ES1", "DXY", "USDJPY"] as const

const PLUMBING_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "OFR:REPO_DVP_RATE", labelId: "OFR DVP Repo", labelEn: "OFR DVP Repo", unit: "%", decimals: 2 },
  { id: "OFR:FSI_TOTAL", labelId: "OFR FSI Total", labelEn: "OFR FSI Total", unit: "idx", decimals: 2, referenceZero: true },
  { id: "OFR:MMF_REPO_FICC", labelId: "MMF FICC Repo", labelEn: "MMF FICC Repo", unit: "$", decimals: 1 },
  { id: "PD:UST_COUPONS_M", labelId: "PD UST Coupons", labelEn: "PD UST Coupons", unit: "$M", decimals: 0 },
  { id: "PD:FAILS_DELIVER_M", labelId: "PD Delivery Fails", labelEn: "PD Delivery Fails", unit: "$M", decimals: 0 },
  { id: "CBOE:VVIX", labelId: "CBOE VVIX", labelEn: "CBOE VVIX", unit: "pts", decimals: 1 },
  { id: "CBOE:COR1M", labelId: "CBOE COR1M", labelEn: "CBOE COR1M", unit: "pts", decimals: 1 },
  { id: "FRED:DBAA", labelId: "Moody's Baa", labelEn: "Moody's Baa", unit: "%", decimals: 2 }
]

const PLUMBING_GLOSSARY: readonly DeskGlossaryChip[] = [
  { termKey: "treasury_basis_trade_squeeze", label: "Basis-Trade Squeeze" },
  { termKey: "ofr_stfm_fsi", label: "OFR FSI" },
  { termKey: "ofr_dvp_repo", label: "DVP−SOFR" },
  { termKey: "vvix_cor_vol", label: "VVIX" },
  { termKey: "vvix_cor_vol", label: "COR1M" }
]

const PLUMBING_ALERTS: readonly DeskAlertTriggerPreset[] = [
  { key: "basis_trade_squeeze", labelId: "Alert Basis-Trade", labelEn: "Basis-Trade Alert" },
  { key: "repo_sofr_stress", labelId: "Alert Stres Repo", labelEn: "Repo Stress Alert" }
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
): { readonly value: string; readonly tone: "loss" | "warn" | "profit" | "neutral" } {
  if (squeeze) return { value: "SQUEEZE", tone: "loss" }
  if (!isNum(minUstZ)) return { value: "—", tone: "neutral" }
  if (minUstZ <= -1.5) {
    return { value: "CROWDED (REPO CALM)", tone: "warn" }
  }
  return { value: "NORMAL", tone: "profit" }
}

export function DeskPlumbingPage({ isId, deepBundles, asOfUtc }: DeskPlumbingPageProps) {
  const { openSeriesProvenance, openAssetDeepDive, setPage } = useTerminal()

  const volPlumb = (deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
  const plumbCharts = (deepBundles?.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null
  const cot30 = (deepBundles?.i096_cot_matrix_30 ?? null) as I096CotMatrix30Bundle | null

  const snapshot = useMemo(() => {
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
    return { dvpSofrRes, gcfTriRes, dvpSofr, gcfTri, fsiTotal, pd, squeeze, minUstZ, basisState }
  }, [plumbCharts, volPlumb, cot30])

  const kpis = useMemo(() => {
    const { dvpSofrRes, gcfTriRes, dvpSofr, gcfTri, fsiTotal, pd, minUstZ, basisState } = snapshot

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
        tone: !isNum(dvpSofr) ? "neutral" : dvpSofr >= 15 ? "loss" : dvpSofr >= 8 ? "warn" : "profit"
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
        tone: !isNum(gcfTri) ? "neutral" : gcfTri >= 20 ? "loss" : gcfTri >= 10 ? "warn" : "neutral"
      },
      {
        label: "OFR FSI Total",
        value: isNum(fsiTotal) ? `${fsiTotal > 0 ? "+" : ""}${fsiTotal.toFixed(2)}` : "—",
        sub: `Funding ${isNum(volPlumb?.ofr_fsi?.funding) ? volPlumb.ofr_fsi.funding.toFixed(2) : "—"}`,
        sid: "OFR:FSI_TOTAL",
        tone: !isNum(fsiTotal) ? "neutral" : fsiTotal >= 1.5 ? "loss" : fsiTotal > 0 ? "warn" : "profit"
      },
      {
        label: "PD UST Coupons",
        value: isNum(pd?.ust_coupons_m) ? formatUsdBillions(pd.ust_coupons_m / 1000, 1) : "—",
        sub: `Total ${isNum(pd?.ust_total_m) ? formatUsdBillions(pd.ust_total_m / 1000, 1) : "—"}`,
        sid: "PD:UST_COUPONS_M",
        tone: isNum(pd?.ust_coupons_m) && pd.ust_coupons_m > 250_000 ? "warn" : "neutral"
      },
      {
        label: isId ? "PD Fails Serah UST" : "PD Delivery Fails",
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
  }, [snapshot, volPlumb, isId])

  const auditReceipt = useMemo<CalculationReceiptData>(() => {
    const asOf = snapshot.dvpSofrRes.ts ?? asOfUtc?.slice(0, 10) ?? "—"
    const formula =
      "DVP_SOFR_bp = (OFR_DVP - SOFR) * 100; GCF_TRI_bp = (OFR_GCF - OFR_TRI) * 100; Squeeze = (min(ZN,ZB,UB z_3y) <= -1.5 AND DVP_SOFR_bp >= 15)"
    const exportSeriesIds = [
      "OFR:REPO_DVP_RATE",
      "OFR:REPO_GCF_RATE",
      "OFR:FSI_TOTAL",
      "PD:UST_COUPONS_M",
      "PD:FAILS_DELIVER_M",
      "COT:ZN_Z3Y"
    ]
    return {
      id: "desk-plumbing-repo-audit",
      title: isId ? "Audit Likuiditas & Pasar Repo Treasury" : "Treasury Liquidity & Repo Plumbing Audit",
      subtitle: isId
        ? "Spread repo OFR STFM, indeks stres OFR FSI, kapasitas Primary Dealer & posisi Basis-Trade"
        : "OFR STFM repo spreads, OFR FSI stress index, Primary Dealer capacity & Basis-Trade positioning",
      headlineValue: `DVP−SOFR ${fmtBp(snapshot.dvpSofr)} · ${snapshot.basisState.value}`,
      asOf,
      formula,
      params: [
        { label: "DVP−SOFR Warn / Stress", value: "≥ 8 bp / ≥ 15 bp" },
        { label: "OFR FSI Stress", value: "≥ +1.50" },
        { label: "UST COT Crowding", value: "z_3y ≤ -1.50σ" }
      ],
      steps: kpis.map((k) => ({
        label: k.label,
        seriesId: k.sid,
        rawValue: k.value,
        transformed: k.sub,
        contribution: k.tone.toUpperCase(),
        asOf
      })),
      exportSeriesIds,
      pythonSnippet: buildPythonVerifyScript({
        title: "Treasury Liquidity & Repo Plumbing Snapshot",
        formula,
        seriesIds: exportSeriesIds
      })
    }
  }, [snapshot, kpis, asOfUtc, isId])

  const deskVerdict = useMemo<LiveVerdict>(() => {
    const { dvpSofr, fsiTotal, squeeze, minUstZ } = snapshot
    const hasStress =
      squeeze ||
      (isNum(dvpSofr) && dvpSofr >= 15) ||
      (isNum(fsiTotal) && fsiTotal >= 1.5)
    const hasWatch =
      !hasStress &&
      ((isNum(dvpSofr) && dvpSofr >= 8) ||
        (isNum(fsiTotal) && fsiTotal > 0) ||
        (isNum(minUstZ) && minUstZ <= -1.5))
    const hasAny = isNum(dvpSofr) || isNum(fsiTotal) || isNum(minUstZ)

    const severity = hasStress ? "stress" : hasWatch ? "watch" : "calm"
    const headline = !hasAny
      ? isId
        ? "Data likuiditas & pasar repo sedang menunggu sinkronisasi terbaru dari OFR STFM dan CFTC."
        : "Treasury liquidity and repo telemetry is awaiting the latest OFR STFM and CFTC update."
      : hasStress
        ? isId
          ? `Tekanan pendanaan repo terdeteksi: DVP−SOFR ${fmtBp(dvpSofr)}, OFR FSI ${isNum(fsiTotal) ? fsiTotal.toFixed(2) : "—"}, status Basis-Trade ${snapshot.basisState.value}.`
          : `Repo funding pressure active: DVP−SOFR at ${fmtBp(dvpSofr)}, OFR FSI at ${isNum(fsiTotal) ? fsiTotal.toFixed(2) : "—"}, Basis-Trade status ${snapshot.basisState.value}.`
        : hasWatch
          ? isId
            ? `Pantau likuiditas & pasar repo: DVP−SOFR ${fmtBp(dvpSofr)}, OFR FSI ${isNum(fsiTotal) ? fsiTotal.toFixed(2) : "—"}, posisi UST COT ${isNum(minUstZ) ? `${minUstZ.toFixed(2)}σ` : "—"}.`
            : `Monitor Treasury repo plumbing: DVP−SOFR at ${fmtBp(dvpSofr)}, OFR FSI at ${isNum(fsiTotal) ? fsiTotal.toFixed(2) : "—"}, UST COT crowding at ${isNum(minUstZ) ? `${minUstZ.toFixed(2)}σ` : "—"}.`
          : isId
            ? `Likuiditas & pasar repo stabil: DVP−SOFR ${fmtBp(dvpSofr)} dan OFR FSI ${isNum(fsiTotal) ? fsiTotal.toFixed(2) : "—"} berada di bawah ambang tekanan.`
            : `Treasury repo plumbing is orderly: DVP−SOFR at ${fmtBp(dvpSofr)} and OFR FSI at ${isNum(fsiTotal) ? fsiTotal.toFixed(2) : "—"} remain below stress thresholds.`

    return {
      headline,
      severity,
      staleWarning: null,
      simulationNote: null,
      minObsNote: null,
      tier: "A",
      watchNextId: "Pantau lonjakan DVP−SOFR di atas 15 bp saat akhir kuartal atau pelebaran fails serah Primary Dealer.",
      watchNextEn: "Watch for DVP−SOFR spiking above 15 bp around quarter-end or rising Primary Dealer delivery fails."
    }
  }, [snapshot, isId])

  return (
    <div className="space-y-4">
      <LiveVerdictBanner
        verdict={deskVerdict}
        label={isId ? "Ringkasan Likuiditas & Pasar Repo" : "Treasury Plumbing & Repo Summary"}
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
        glossaryTerms={PLUMBING_GLOSSARY}
        alertPresets={PLUMBING_ALERTS}
        alertCtaId="Pusat Alert"
        alertCtaEn="Alert Center"
        auditReceipt={auditReceipt}
        exportConfig={{
          title: auditReceipt.title,
          formula: auditReceipt.formula,
          csvFilename: "desk-plumbing-snapshot.csv",
          csvHeaders: ["metric", "value", "context", "series_id"],
          csvRows: kpis.map((k) => [k.label, k.value, k.sub, k.sid]),
          seriesIds: auditReceipt.exportSeriesIds
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3 py-2 text-xs">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Analisis Cepat Aset Sensitif Repo:" : "Quick Asset Deep Dive:"}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {PLUMBING_QUICK_SYMBOLS.map((sym) => (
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
        deskKey="plumbing"
        titleId="Grafik Historis Interaktif · Likuiditas & Pasar Repo, Primary Dealer & Vol"
        titleEn="Interactive Historical Hub · Treasury Plumbing, Primary Dealer & Vol"
        seriesOptions={PLUMBING_CHART_SERIES}
        wikiSlug="/desks/treasury-plumbing/"
      />

      <Card className="flex flex-wrap items-center justify-between gap-2.5 border-border bg-secondary/30 px-3.5 py-2.5 text-xs">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="outline" className="shrink-0 text-[9px]">
            {isId ? "EKUITAS & KARGO" : "EQUITY & FREIGHT"}
          </Badge>
          <span className="text-[var(--ink-secondary)]">
            {isId
              ? "Struktur opsi ekuitas (CBOE Put/Call, DIX, Buyback Blackout) & indikator ekonomi riil/kargo tersedia kanonis di Ekuitas & Dark Pool."
              : "Equity options structure (CBOE Put/Call, DIX, Buyback Blackout) & real-economy freight gauges live canonically on Equity & Dark Pool."}
          </span>
        </div>
        <Button
          variant="outline"
          size="xs"
          onClick={() => setPage("flow_equity")}
          className="font-mono-num shrink-0 border-[var(--accent-phi)]/55 text-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/35"
        >
          {isId ? "Buka Ekuitas & Dark Pool →" : "Open Equity & Dark Pool →"}
        </Button>
      </Card>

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
