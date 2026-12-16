import { useMemo, useState } from "react"
import type { LiveVerdict } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import type { I095MetalsEnergyBundle, I096PlumbingEnergyChartsBundle } from "@/lib/api"
import {
  formatEiaInventoryValue,
  formatEiaWowChange,
  isFiniteNum as isNum,
  resolveEiaSeasonalStats
} from "@/lib/i096Format"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { Button } from "@/components/ui/button"
import { FlowI095MetalsEnergyCard } from "@/workspaces/flow/FlowI095MetalsEnergyCard"
import { FlowI096EnergyChart } from "@/workspaces/flow/FlowI096EnergyChart"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskContextBar, type DeskAlertTriggerPreset, type DeskGlossaryChip } from "./DeskActionBar"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"
import { DeskI098CommoditiesPanel } from "./DeskI098CrossAssetPanels"
import { OilPhysicalBalanceCard } from "./DeskOilBojBoePanel"
import { humanizeDeskToken, joinDeskSub, sanitizeCommoditiesBundles } from "./deskFormat"
import { asRec, num } from "./deskI098Helpers"

const COMMODITIES_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "COMEX:GC_REG_PCT", labelId: "COMEX Gold Reg%", labelEn: "COMEX Gold Reg%", unit: "%", decimals: 1 },
  { id: "COMEX:SI_REG_PCT", labelId: "COMEX Silver Reg%", labelEn: "COMEX Silver Reg%", unit: "%", decimals: 1 },
  { id: "COMEX:HG_REG_PCT", labelId: "COMEX Copper Reg%", labelEn: "COMEX Copper Reg%", unit: "%", decimals: 1 },
  { id: "CME:BM20_GC", labelId: "Gold Basis-Mom 20D", labelEn: "Gold Basis-Mom 20D", unit: "pp", decimals: 2, referenceZero: true },
  { id: "CME:BM20_HG", labelId: "Copper Basis-Mom 20D", labelEn: "Copper Basis-Mom 20D", unit: "pp", decimals: 2, referenceZero: true },
  { id: "CME:RNSK_OG", labelId: "Gold RNSK (OG)", labelEn: "Gold RNSK (OG)", unit: "", decimals: 3, referenceZero: true },
  { id: "EIA:CRUDE_COMMERCIAL", labelId: "EIA US Crude ex-SPR", labelEn: "EIA US Crude ex-SPR", unit: "M bbl", decimals: 2 },
  { id: "EIA:CRUDE_CUSHING", labelId: "EIA Cushing OK", labelEn: "EIA Cushing OK", unit: "M bbl", decimals: 2 },
  { id: "EIA:NATGAS_STORAGE", labelId: "EIA NatGas Storage", labelEn: "EIA NatGas Storage", unit: "BCF", decimals: 0 },
  { id: "EIA:CRUDE_PROD_KBD", labelId: "EIA US Crude Output", labelEn: "EIA US Crude Output", unit: "kb/d", decimals: 0 },
  { id: "EIA:REFINERY_UTIL_PCT", labelId: "EIA Refinery Util%", labelEn: "EIA Refinery Util%", unit: "%", decimals: 1 },
  { id: "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP", labelId: "BIS China Credit %GDP", labelEn: "BIS China Credit %GDP", unit: "%", decimals: 1 },
  { id: "OECD:CLI_CHN", labelId: "OECD CLI China", labelEn: "OECD CLI China", unit: "idx", decimals: 2 },
  { id: "OECD:CLI_G20", labelId: "OECD CLI G20", labelEn: "OECD CLI G20", unit: "idx", decimals: 2 },
  { id: "DIY:GSR", labelId: "Gold–Silver Ratio", labelEn: "Gold–Silver Ratio", unit: "x", decimals: 2 },
  { id: "DIY:GC_IMPLIED_LEASE_PCT", labelId: "DIY Gold Lease Rate", labelEn: "DIY Gold Lease Rate", unit: "%", decimals: 2, referenceZero: true },
  { id: "COMMOD_ALT:COMEX_GOLD_MTD", labelId: "COMEX Gold MTD Deliv", labelEn: "COMEX Gold MTD Deliv", unit: "lots", decimals: 0 }
]

const COMMODITIES_GLOSSARY: readonly DeskGlossaryChip[] = [
  { termKey: "comex_registered_eligible", label: "COMEX" },
  { termKey: "cme_rnsk_basis_momentum", label: "RNSK" },
  { termKey: "eia_weekly_inventory", label: "EIA" },
  { termKey: "china_credit_impulse", label: "CLI" }
]

const COMMODITIES_ALERTS: readonly DeskAlertTriggerPreset[] = [
  { key: "comex_reg_drain", labelId: "Alert Stok COMEX", labelEn: "COMEX Drain Alert" },
  { key: "eia_cushing_shock", labelId: "Alert Stok EIA", labelEn: "EIA Cushing Alert" }
]

interface DeskCommoditiesPageProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

const COMMODITIES_QUICK_SYMBOLS = ["XAUUSD", "XAGUSD", "HG1", "CL1", "BZ1"] as const

export function formatEiaInventoryPolarity(
  wowChange: number | null | undefined,
  isId: boolean
): { readonly tag: string; readonly tone: "profit" | "loss" | "neutral" } {
  if (!isNum(wowChange) || wowChange === 0) {
    return { tag: isId ? "Stok Datar" : "Flat Stock", tone: "neutral" }
  }
  if (wowChange < 0) {
    return { tag: isId ? "Draw (Bullish)" : "Draw (Bullish)", tone: "profit" }
  }
  return { tag: isId ? "Build (Bearish)" : "Build (Bearish)", tone: "loss" }
}

export function resolveGoldBasisMomTone(
  basisMom20d: number | null | undefined
): "profit" | "loss" | "neutral" {
  if (!isNum(basisMom20d)) return "neutral"
  if (basisMom20d > 0.25) return "profit"
  if (basisMom20d < -0.25) return "loss"
  return "neutral"
}

export function DeskCommoditiesPage({ isId, deepBundles, asOfUtc }: DeskCommoditiesPageProps) {
  const { openSeriesProvenance, openAssetDeepDive } = useTerminal()
  const [subTab, setSubTab] = useState<"all" | "metals" | "energy">("all")
  const sanitizedBundles = useMemo(() => sanitizeCommoditiesBundles(deepBundles), [deepBundles])
  const data = (deepBundles?.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
  const plumbCharts = (deepBundles?.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null

  const snapshot = useMemo(() => {
    const comex = data?.comex_stocks ?? []
    const gc = comex.find((c) => c.metal.toUpperCase() === "GOLD")
    const si = comex.find((c) => c.metal.toUpperCase() === "SILVER")
    const hg = comex.find((c) => c.metal.toUpperCase() === "COPPER")
    const bmGc = data?.basis_momentum?.find((b) => b.symbol.toUpperCase() === "GC")
    const rnskOg = data?.options_rnsk?.find((r) => r.symbol.toUpperCase() === "OG")
    const eiaRows = data?.eia_weekly?.rows ?? []
    const crude = eiaRows.find((r) => r.series_id === "WCESTUS1")
    const cushing = eiaRows.find((r) => r.series_id === "W_EPC0_SAX_YCUOK_MBBL")
    const natgas = eiaRows.find((r) => r.series_id === "NW2_EPG0_SWO_R48_BCF")
    const i098Root = asRec(deepBundles?.i098_cross_asset)
    const gsrObj = asRec(asRec(asRec(i098Root?.diySignals)?.metalsImpliedLeaseAndGsr)?.gsr)
    const gsrZ = num(gsrObj?.z_252d)
    const gsrVal = num(gsrObj?.gsr)
    return { gc, si, hg, bmGc, rnskOg, crude, cushing, natgas, gsrZ, gsrVal }
  }, [data, deepBundles])

  const kpis = useMemo(() => {
    const { gc, si, hg, bmGc, rnskOg, crude, cushing, natgas } = snapshot
    const crudeSeason = resolveEiaSeasonalStats(crude, "WCESTUS1", plumbCharts)
    const cushingSeason = resolveEiaSeasonalStats(cushing, "W_EPC0_SAX_YCUOK_MBBL", plumbCharts)
    const natgasSeason = resolveEiaSeasonalStats(natgas, "NW2_EPG0_SWO_R48_BCF", plumbCharts)
    const fmtSeasonTag = (s: { readonly pctile5y: number | null; readonly zSeasonal5y: number | null }) => {
      const parts: string[] = []
      if (isNum(s.pctile5y)) parts.push(`5Y P${Math.round(s.pctile5y)}`)
      if (isNum(s.zSeasonal5y)) parts.push(`Z ${fmtSigned(s.zSeasonal5y, 1, "σ")}`)
      return parts.length > 0 ? ` · ${parts.join(" ")}` : ""
    }

    const crudePol = formatEiaInventoryPolarity(crude?.wow_change, isId)
    const cushingPol = formatEiaInventoryPolarity(cushing?.wow_change, isId)
    const natgasPol = formatEiaInventoryPolarity(natgas?.wow_change, isId)

    return [
      {
        label: isId ? "Stok Registered COMEX" : "COMEX Vault Inventory",
        value: `${isNum(gc?.registered_pct) ? `${gc.registered_pct.toFixed(1)}%` : "—"} · ${isNum(si?.registered_pct) ? `${si.registered_pct.toFixed(1)}%` : "—"}`,
        sub: `HG ${isNum(hg?.registered_pct) ? `${hg.registered_pct.toFixed(1)}%` : "—"} · ${isId ? "Rendah = Pasokan Ketat" : "Low = Tight Supply"}`,
        sid: "COMEX:GC_REG_PCT",
        tone:
          (isNum(gc?.registered_pct) && gc.registered_pct <= 20) ||
          (isNum(si?.registered_pct) && si.registered_pct <= 20) ||
          (isNum(hg?.registered_pct) && hg.registered_pct <= 20)
            ? "warn"
            : "neutral"
      },
      {
        label: "Gold Basis-Mom 20/60",
        value: fmtSigned(bmGc?.basis_mom_20d, 2, "pp"),
        sub: joinDeskSub(`60D ${fmtSigned(bmGc?.basis_mom_60d, 2, "pp")}`, humanizeDeskToken(bmGc?.regime, "Strip")),
        sid: "CME:BM20_GC",
        tone: resolveGoldBasisMomTone(bmGc?.basis_mom_20d)
      },
      {
        label: "CME Gold RNSK (OG)",
        value: fmtSigned(rnskOg?.rnsk, 3),
        sub: joinDeskSub(`25d Skew ${fmtSigned(rnskOg?.skew_25d, 2, "pp")}`, humanizeDeskToken(rnskOg?.curve_regime, "CME")),
        sid: "CME:RNSK_OG",
        tone: isNum(rnskOg?.rnsk) && rnskOg.rnsk > 0 ? "profit" : isNum(rnskOg?.rnsk) && rnskOg.rnsk < -0.5 ? "loss" : "neutral"
      },
      {
        label: isId ? "Stok Minyak EIA (ex-SPR)" : "EIA Crude Inventory (ex-SPR)",
        value: formatEiaInventoryValue(crude?.value, crude?.unit),
        sub: `${formatEiaWowChange(crude?.wow_change, crude?.unit)} · ${crudePol.tag}${fmtSeasonTag(crudeSeason)}`,
        sid: "EIA:CRUDE_COMMERCIAL",
        tone: crudePol.tone
      },
      {
        label: isId ? "Stok Cushing OK (EIA)" : "EIA Cushing Inventory",
        value: formatEiaInventoryValue(cushing?.value, cushing?.unit),
        sub: `${formatEiaWowChange(cushing?.wow_change, cushing?.unit)} · ${cushingPol.tag}${fmtSeasonTag(cushingSeason)}`,
        sid: "EIA:CRUDE_CUSHING",
        tone: isNum(cushing?.value) && cushing.value < 22_000 ? "warn" : cushingPol.tone
      },
      {
        label: isId ? "Stok Gas Alam EIA (L48)" : "EIA NatGas Storage (L48)",
        value: formatEiaInventoryValue(natgas?.value, natgas?.unit),
        sub: `${formatEiaWowChange(natgas?.wow_change, natgas?.unit)} · ${natgasPol.tag}${fmtSeasonTag(natgasSeason)}`,
        sid: "EIA:NATGAS_STORAGE",
        tone: natgasPol.tone
      }
    ] as const
  }, [snapshot, plumbCharts, isId])

  const deskVerdict = useMemo<LiveVerdict>(() => {
    const { gc, si, hg, bmGc, cushing, gsrZ, gsrVal } = snapshot
    const tightComex =
      (isNum(gc?.registered_pct) && gc.registered_pct <= 20) ||
      (isNum(si?.registered_pct) && si.registered_pct <= 20) ||
      (isNum(hg?.registered_pct) && hg.registered_pct <= 20)
    const tightCushing = isNum(cushing?.value) && cushing.value < 22_000
    const gsrContrarian = isNum(gsrZ) && gsrZ >= 1.5
    const hasAny = isNum(bmGc?.basis_mom_20d) || isNum(gc?.registered_pct) || isNum(cushing?.value)

    const severity = tightComex || tightCushing ? "watch" : gsrContrarian ? "opportunity" : "calm"
    const gsrNoteId = gsrContrarian
      ? ` Sinyal kontrarian GSR aktif (${isNum(gsrVal) ? `${gsrVal.toFixed(1)}x` : "—"}, Z ${fmtSigned(gsrZ, 2, "σ")}): perak relatif murah terhadap emas.`
      : ""
    const gsrNoteEn = gsrContrarian
      ? ` Contrarian GSR signal active (${isNum(gsrVal) ? `${gsrVal.toFixed(1)}x` : "—"}, Z ${fmtSigned(gsrZ, 2, "σ")}): silver is relatively cheap versus gold.`
      : ""

    const headline = !hasAny
      ? isId
        ? "Data stok fisik COMEX, CME Basis-Momentum, dan inventaris EIA menunggu pembaruan berikutnya."
        : "COMEX vault stocks, CME Basis-Momentum, and EIA inventory telemetry is awaiting the next refresh."
      : tightComex || tightCushing
        ? isId
          ? `Ketatnya pasokan fisik terdeteksi pada gudang COMEX atau Cushing (Gold BM20 ${fmtSigned(bmGc?.basis_mom_20d, 2, "pp")}).${gsrNoteId}`
          : `Physical tightness flagged across COMEX vaults or Cushing crude stocks (Gold BM20 ${fmtSigned(bmGc?.basis_mom_20d, 2, "pp")}).${gsrNoteEn}`
        : isId
          ? `Kondisi inventaris fisik & kurva komoditas seimbang: Gold BM20 ${fmtSigned(bmGc?.basis_mom_20d, 2, "pp")}.${gsrNoteId}`
          : `Physical inventory and commodity curves remain balanced: Gold BM20 at ${fmtSigned(bmGc?.basis_mom_20d, 2, "pp")}.${gsrNoteEn}`

    return {
      headline,
      severity,
      staleWarning: null,
      simulationNote: null,
      minObsNote: null,
      tier: "A",
      watchNextId: "Pantau rasio Registered COMEX di bawah 15%, penarikan stok Cushing di bawah 22M bbl, dan perubahan RNSK opsi emas.",
      watchNextEn: "Watch for COMEX Registered share dropping below 15%, Cushing storage slipping under 22M bbl, and gold options RNSK shifts."
    }
  }, [snapshot, isId])

  return (
    <div className="space-y-4">
      <LiveVerdictBanner
        verdict={deskVerdict}
        label={isId ? "Ringkasan Desk Komoditas Fisik" : "Physical Commodities Desk Summary"}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: "all", labelId: "Semua Komoditas", labelEn: "All Commodities" },
            { key: "metals", labelId: "Metals (XAU · XAG · HG · PL)", labelEn: "Metals (XAU · XAG · HG · PL)" },
            { key: "energy", labelId: "Energy (CL · BZ · EIA)", labelEn: "Energy (CL · BZ · EIA)" }
          ] as const
        ).map((tab) => (
          <Button
            key={tab.key}
            size="xs"
            variant={subTab === tab.key ? "default" : "outline"}
            onClick={() => setSubTab(tab.key)}
            className="text-[11px]"
          >
            {isId ? tab.labelId : tab.labelEn}
          </Button>
        ))}
      </div>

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
        glossaryTerms={COMMODITIES_GLOSSARY}
        alertPresets={COMMODITIES_ALERTS}
        alertCtaId="Pusat Alert"
        alertCtaEn="Alert Center"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3 py-2 text-xs">
        <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
          {isId
            ? "Polaritas Fisik: COMEX Delivery Naik = Permintaan Kuat · Stok Registered Rendah = Pasokan Ketat · EIA Draw = Bullish · EIA Build = Bearish"
            : "Physical Polarity: Rising COMEX Delivery = Demand · Low Registered Vault = Tight Supply · EIA Inventory Draw = Bullish · Build = Bearish"}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {COMMODITIES_QUICK_SYMBOLS.map((sym) => (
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
        deskKey="commodities"
        titleId="Grafik Historis Interaktif · Stok COMEX, CME Basis-Mom/RNSK & Inventaris EIA"
        titleEn="Interactive Historical Hub · COMEX Vaults, CME Basis-Mom/RNSK & EIA Inventories"
        seriesOptions={COMMODITIES_CHART_SERIES}
        wikiSlug="/desks/physical-commodities/"
      />

      <DeskI098CommoditiesPanel isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      {subTab !== "metals" && (
        <OilPhysicalBalanceCard isId={isId} />
      )}

      {subTab !== "metals" && (
        <FlowI096EnergyChart isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
      )}

      <FlowI095MetalsEnergyCard isId={isId} deepBundles={sanitizedBundles} asOfUtc={asOfUtc} hideDeskLink />

      <FlowI096CotExpandedCard
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
        cotGroupFilter={subTab === "energy" ? "energy" : "metals"}
        allowedGroups={["metals", "energy"]}
      />
    </div>
  )
}
