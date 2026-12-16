import { useMemo, useState } from "react"
import { ArrowRight } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8InstitutionalBundle, I095GlobalFxFlowsBundle, I095VolPlumbingBundle } from "@/lib/api"
import { formatMofYenBillions, isFiniteNum as isNum } from "@/lib/i096Format"
import { cn } from "@/lib/utils"
import { CurrencyFlagBadge, CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MacroI095GlobalFxCard } from "@/workspaces/macro/MacroI095GlobalFxCard"
import { MacroI096GlobalCurvesCharts } from "@/workspaces/macro/MacroI096GlobalCurvesCharts"
import { MacroI101G7CbMatrixCard } from "@/workspaces/macro/MacroI101G7CbMatrixCard"
import { MacroI106DollarSmileCard } from "@/workspaces/macro/MacroI106DollarSmileCard"
import { MacroGlobal39CbMatrixCard } from "@/workspaces/macro/MacroGlobal39CbMatrixCard"
import { MacroFairValueCard } from "@/workspaces/macro/MacroFairValueCard"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { GlossaryTerm } from "../../components/MicroGlossaryTerm"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"
import { DeskI098GlobalFxPanel } from "./DeskI098CrossAssetPanels"
import { BojBoeDeepWatchCard } from "./DeskOilBojBoePanel"
import { humanizeDeskToken, sanitizeGlobalFxBundles } from "./deskFormat"
import { FxG8CbNewsToneWire } from "./fx/FxG8CbNewsToneWire"
import { FxG8CentralBankScorecard } from "./fx/FxG8CentralBankScorecard"
import { FxG8CrossAssetSpilloverPanel } from "./fx/FxG8CrossAssetSpilloverPanel"
import { FxG8HeatmapMatrix } from "./fx/FxG8HeatmapMatrix"
import { FxG8InterventionTotPanel } from "./fx/FxG8InterventionTotPanel"

type FxDeskTabId = "scorecard" | "heatmap" | "xccy" | "intervention" | "wire"

const FX_DESK_TABS: readonly { readonly id: FxDeskTabId; readonly labelId: string; readonly labelEn: string }[] = [
  { id: "scorecard", labelId: "Skor CB & Jalur Rate", labelEn: "CB Scorecard & Rate Path" },
  { id: "heatmap", labelId: "Heatmap 8×8 (28 Pair)", labelEn: "8×8 Heatmap (28 Pairs)" },
  { id: "xccy", labelId: "7-Pair XCCY, Kurva & Spillover", labelEn: "7-Pair XCCY, Curves & Spillover" },
  { id: "intervention", labelId: "Monitor Intervensi SNB / MoF & ToT", labelEn: "SNB / MoF Intervention & ToT" },
  { id: "wire", labelId: "COT / CVOL & Arus Berita & Pidato CB", labelEn: "COT / CVOL & CB Comms" }
]

const FX_QUICK_SYMBOLS = ["DXY", "EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCHF"] as const

const FX_DESK_GLOSSARY_TERMS: readonly { readonly termKey: string; readonly label: string }[] = [
  { termKey: "corra_canada", label: "CORRA" },
  { termKey: "saron_switzerland", label: "SARON" },
  { termKey: "aonia_rba", label: "AONIA" },
  { termKey: "fx_xccy_cip_basis", label: "XCCY" },
  { termKey: "fx_xccy_cip_basis", label: "CIP" },
  { termKey: "cvol_surface", label: "CVOL" },
  { termKey: "boj_tankan_di", label: "Tankan" },
  { termKey: "imf_cofer_irfcl", label: "COFER" },
  { termKey: "tic_capital_flows", label: "TIC" },
  { termKey: "fx_carry_crash_gate", label: "Carry Gate" },
  { termKey: "dollar_smile_theory", label: "Dollar Smile" },
  { termKey: "imf_fiscal_impulse_capb", label: "CAPB Impulse" },
  { termKey: "twin_deficits_g8", label: "Twin Deficits" }
]

export const GLOBAL_FX_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "XCCY:EURUSD_3M", labelId: "EURUSD 3M XCCY", labelEn: "EURUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDJPY_3M", labelId: "USDJPY 3M XCCY", labelEn: "USDJPY 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:GBPUSD_3M", labelId: "GBPUSD 3M XCCY", labelEn: "GBPUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDCAD_3M", labelId: "USDCAD 3M XCCY", labelEn: "USDCAD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDCHF_3M", labelId: "USDCHF 3M XCCY", labelEn: "USDCHF 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:AUDUSD_3M", labelId: "AUDUSD 3M XCCY", labelEn: "AUDUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "SNB:SIGHT_DEPOSITS_TOTAL", labelId: "SNB Sight Deposits", labelEn: "SNB Sight Deposits", unit: "CHF M", decimals: 0 },
  { id: "RBA:ICP_BULK_USD", labelId: "RBA I2 Bulk ToT", labelEn: "RBA I2 Bulk ToT", unit: "idx", decimals: 1 },
  { id: "BOC:BCPI_TOTAL", labelId: "BoC BCPI Total ToT", labelEn: "BoC BCPI Total ToT", unit: "idx", decimals: 1 },
  { id: "RBNZ:COMMODITY_TOT_IDX", labelId: "RBNZ Commodity ToT", labelEn: "RBNZ Commodity ToT", unit: "idx", decimals: 1 },
  { id: "MOF_BOJ:TANKAN_LARGE_MFG_DI", labelId: "BoJ Tankan Large Mfg DI", labelEn: "BoJ Tankan Large Mfg DI", unit: "DI", decimals: 0, referenceZero: true },
  { id: "ECB:EXCESS_LIQ", labelId: "ECB Excess Liq", labelEn: "ECB Excess Liq", unit: "EUR M", decimals: 0 },
  { id: "MOF_BOJ:JP_OUTWARD_BONDS", labelId: "MoF JP Outward Bonds", labelEn: "MoF JP Outward Bonds", unit: "100M JPY", decimals: 0, referenceZero: true },
  { id: "TIC:UST_NET_OFFICIAL", labelId: "TIC Net Official", labelEn: "TIC Net Official", unit: "$M", decimals: 0, referenceZero: true },
  { id: "GLOBAL:BIS_GLI_USD", labelId: "BIS GLI USD", labelEn: "BIS GLI USD", unit: "$M", decimals: 2 },
  { id: "IMF:COFER_USD_SHARE", labelId: "IMF COFER USD%", labelEn: "IMF COFER USD%", unit: "%", decimals: 2 },
  { id: "FRED:SWPT", labelId: "Fed CB Swaps (SWPT)", labelEn: "Fed CB Swaps (SWPT)", unit: "$M", decimals: 0 },
  { id: "ONS:UK_CPI_SERVICES_YOY", labelId: "UK ONS Services CPI", labelEn: "UK ONS Services CPI", unit: "%", decimals: 1 },
  { id: "MOF_BOJ:FX_INTERVENTION_JPY_100M", labelId: "MoF FX Intervention", labelEn: "MoF FX Intervention", unit: "100M JPY", decimals: 0, referenceZero: true }
]

interface DeskGlobalFxPageProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

function fmtSignedBp(v: number | null | undefined): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(1)} bp` : "—"
}

export function formatBtpBundSpread(bp: number | null | undefined): string {
  return isNum(bp) ? `BTP−Bund ${bp > 0 ? "+" : ""}${bp.toFixed(0)}bp` : "ECB Data Portal"
}

interface CompactFiscalCountry {
  readonly iso3?: string | null
  readonly code?: string | null
  readonly currency?: string | null
  readonly name_en?: string | null
  readonly name_id?: string | null
  readonly fiscal_balance_pct?: number | null
  readonly fiscal_impulse_pp?: number | null
  readonly twin_balance_pct?: number | null
  readonly stance?: string | null
}

interface CompactFiscalPayload {
  readonly as_of?: string | null
  readonly actual_year?: number | string | null
  readonly summary?: {
    readonly us_minus_g7_balance_pp?: number | null
    readonly us_minus_g7_impulse_pp?: number | null
  } | null
  readonly countries?: readonly CompactFiscalCountry[] | null
}

function fmtSignedPp(v: number | null | undefined, suffix = "pp"): string {
  if (!isNum(v)) return "—"
  const r = Math.abs(v) < 0.05 ? 0 : v
  return `${r > 0 ? "+" : ""}${r.toFixed(1)}${suffix}`
}

function localizeFiscalStance(stance: string | null | undefined, isId: boolean): { readonly label: string; readonly variant: "warn" | "profit" | "secondary" } {
  const up = (stance ?? "").toUpperCase()
  if (up === "EXPANSIONARY") return { label: isId ? "Ekspansi" : "Expansion", variant: "warn" }
  if (up === "CONSOLIDATION") return { label: isId ? "Konsolidasi" : "Consolidation", variant: "profit" }
  return { label: isId ? "Netral" : "Neutral", variant: "secondary" }
}

export function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
}

export function computeFiscalStanceMix(
  countries: readonly { readonly stance?: string | null }[]
): { readonly expansionary: number; readonly neutral: number; readonly consolidation: number; readonly total: number } {
  let expansionary = 0
  let consolidation = 0
  let neutral = 0
  for (const c of countries) {
    const up = (c.stance ?? "").toUpperCase()
    if (up === "EXPANSIONARY") expansionary += 1
    else if (up === "CONSOLIDATION") consolidation += 1
    else neutral += 1
  }
  return { expansionary, neutral, consolidation, total: countries.length }
}

function sanitizeKalshiTitlesInBundles(deepBundles: Record<string, unknown> | null | undefined): Record<string, unknown> | null | undefined {
  if (!deepBundles || typeof deepBundles !== "object") return deepBundles
  const i098 = deepBundles.i098_cross_asset as Record<string, unknown> | null | undefined
  const pm = i098?.predictionMarkets as Record<string, unknown> | null | undefined
  const themes = pm?.themes as Record<string, unknown> | null | undefined
  if (!i098 || !pm || !themes || typeof themes !== "object") return deepBundles
  const cleanThemes: Record<string, unknown> = {}
  for (const [themeKey, block] of Object.entries(themes)) {
    if (!block || typeof block !== "object") {
      cleanThemes[themeKey] = block
      continue
    }
    const rec = block as Record<string, unknown>
    const contracts = Array.isArray(rec.contracts)
      ? rec.contracts.map((item) => {
          if (!item || typeof item !== "object") return item
          const c = item as Record<string, unknown>
          return typeof c.title === "string" ? { ...c, title: stripInlineMarkdown(c.title) } : c
        })
      : rec.contracts
    cleanThemes[themeKey] = { ...rec, contracts }
  }
  return { ...deepBundles, i098_cross_asset: { ...i098, predictionMarkets: { ...pm, themes: cleanThemes } } }
}

export function DeskGlobalFxPage({ isId, deepBundles, asOfUtc }: DeskGlobalFxPageProps) {
  const { openSeriesProvenance, openAssetDeepDive, setPage } = useTerminal()
  const [activeTab, setActiveTab] = useState<FxDeskTabId>("scorecard")
  const sanitizedBundles = useMemo(() => sanitizeGlobalFxBundles(deepBundles), [deepBundles])
  const kalshiCleanBundles = useMemo(() => sanitizeKalshiTitlesInBundles(deepBundles), [deepBundles])
  const data = (deepBundles?.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
  const fxG8 = (deepBundles?.fx_g8_institutional ?? null) as FxG8InstitutionalBundle | null
  const volPlumb = (deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
  const fiscal = (deepBundles?.g8_fiscal_divergence ?? null) as CompactFiscalPayload | null
  const fiscalCountries = useMemo(() => (Array.isArray(fiscal?.countries) ? fiscal.countries.slice(0, 8) : []), [fiscal?.countries])
  const fiscalMix = useMemo(() => computeFiscalStanceMix(fiscalCountries), [fiscalCountries])

  const stressInputs = useMemo(() => {
    const fsiTotal = volPlumb?.ofr_fsi?.total ?? null
    const crossItems = ((deepBundles?.cross_asset_vol ?? null) as { readonly items?: readonly { readonly series_id?: string; readonly value?: number | null }[] } | null)?.items ?? []
    const vixRow = crossItems.find((r) => (r.series_id ?? "").toUpperCase() === "FRED:VIXCLS")
    const moveRow = crossItems.find((r) => (r.series_id ?? "").toUpperCase() === "YAHOO:MOVE")
    const xccyPairs = data?.fx_xccy_term_structure?.pairs ?? []
    const xccy7Entries = Object.values(fxG8?.xccy_7pairs ?? {})
    const xccyShortageActive =
      xccyPairs.some((p) => { const s = String(p.state ?? "").toUpperCase(); return s === "USD_SHORTAGE" || s === "SHORTAGE" }) ||
      xccy7Entries.some((p) => { const s = String(p?.state ?? "").toUpperCase(); return String(p?.status ?? "").toLowerCase() === "ok" && (s === "USD_SHORTAGE" || s === "SHORTAGE") })
    return { fsiTotal, vix: isNum(vixRow?.value) ? vixRow.value : null, move: isNum(moveRow?.value) ? moveRow.value : null, xccyShortageActive }
  }, [data?.fx_xccy_term_structure?.pairs, deepBundles?.cross_asset_vol, fxG8?.xccy_7pairs, volPlumb])

  const kpis = useMemo(() => {
    const pairs = data?.fx_xccy_term_structure?.pairs ?? []
    const eur = pairs.find((p) => p.pair === "EURUSD")
    const jpy = pairs.find((p) => p.pair === "USDJPY")
    const gbp = pairs.find((p) => p.pair === "GBPUSD")
    const ecb = data?.ecb ?? null
    const mof = data?.mof_weekly_flows ?? null
    const snb = fxG8?.intervention_tot_radar?.snb_sight_deposits ?? null
    const diff = fxG8?.policy_diffusion ?? null
    const mofVal = mof?.outward_bonds_100m_jpy
    const mofFlowTag = isNum(mofVal) ? (mofVal < 0 ? (isId ? "Repatriasi (JPY+)" : "Repatriation (JPY+)") : mofVal > 0 ? "Outflow (JPY−)" : null) : null
    const mofDate = mof?.ts?.slice(0, 10) ?? "Japan MoF Weekly"

    return [
      {
        label: "EURUSD 3M XCCY",
        flagPair: "EURUSD",
        flagCcy: null as string | null,
        value: fmtSignedBp(eur?.front_3m_bp),
        sub: eur?.rate_quality === "ois_exact" ? "OIS Exact" : humanizeDeskToken(eur?.state, "IMM CIP"),
        sid: "XCCY:EURUSD_3M",
        tone: !isNum(eur?.front_3m_bp) ? "neutral" : eur.front_3m_bp <= -25 ? "loss" : eur.front_3m_bp <= -15 ? "warn" : "profit"
      },
      {
        label: "USDJPY 3M XCCY",
        flagPair: "USDJPY",
        flagCcy: null as string | null,
        value: fmtSignedBp(jpy?.front_3m_bp),
        sub: jpy?.rate_quality === "secured_repo_curve" ? "JSDA GC Repo" : humanizeDeskToken(jpy?.state, "IMM CIP"),
        sid: "XCCY:USDJPY_3M",
        tone: !isNum(jpy?.front_3m_bp) ? "neutral" : jpy.front_3m_bp <= -45 ? "loss" : jpy.front_3m_bp <= -30 ? "warn" : "profit"
      },
      {
        label: "GBPUSD 3M XCCY",
        flagPair: "GBPUSD",
        flagCcy: null as string | null,
        value: fmtSignedBp(gbp?.front_3m_bp),
        sub: gbp?.rate_quality === "ois_exact" ? "BoE SONIA OIS" : humanizeDeskToken(gbp?.state, "IMM CIP"),
        sid: "XCCY:GBPUSD_3M",
        tone: !isNum(gbp?.front_3m_bp) ? "neutral" : gbp.front_3m_bp <= -25 ? "loss" : "profit"
      },
      {
        label: "SNB Sight 4W Z",
        flagPair: null as string | null,
        flagCcy: "CHF",
        value: isNum(snb?.z_4w) ? `${snb.z_4w > 0 ? "+" : ""}${snb.z_4w.toFixed(2)}σ` : "—",
        sub: snb?.surge_active ? (isId ? "Lonjakan Aktif" : "Surge Active") : snb?.as_of ?? "SNB Weekly",
        sid: "SNB:SIGHT_DEPOSITS_TOTAL",
        tone: snb?.surge_active ? "loss" : "neutral"
      },
      {
        label: "MoF JP Outward",
        flagPair: null as string | null,
        flagCcy: "JPY",
        value: formatMofYenBillions(mofVal),
        sub: mofFlowTag ? `${mofFlowTag} · ${mofDate}` : mofDate,
        sid: "MOF_BOJ:JP_OUTWARD_BONDS",
        tone: !isNum(mofVal) || mofVal === 0 ? "neutral" : mofVal < 0 ? "profit" : "warn"
      },
      {
        label: diff ? "G8 CB Diffusion" : "ECB Excess Liq",
        flagPair: null as string | null,
        flagCcy: diff ? null : "EUR",
        value: diff ? `${diff.net_diffusion_pct > 0 ? "+" : ""}${diff.net_diffusion_pct.toFixed(0)}%` : isNum(ecb?.excess_liq_eur_b) ? `€${(ecb.excess_liq_eur_b / 1000).toFixed(2)}T` : "—",
        sub: diff ? `${diff.hiking_count}H · ${diff.holding_count}N · ${diff.cutting_count}C` : formatBtpBundSpread(ecb?.btp_bund_bp),
        sid: diff ? "FXG8:POLICY_DIFFUSION_PCT" : "ECB:EXCESS_LIQ",
        tone: diff && diff.net_diffusion_pct >= 25 ? "warn" : "neutral"
      }
    ] as const
  }, [data, fxG8, isId])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => {
          const color =
            k.tone === "loss" ? "var(--semantic-loss)" : k.tone === "warn" ? "var(--semantic-warn)" : k.tone === "profit" ? "var(--semantic-profit)" : "var(--ink-primary)"
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => openSeriesProvenance(k.sid)}
              className={cn(
                "cursor-pointer rounded-[6px] border bg-[var(--bg-surface)] p-3 text-left text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)]",
                k.sid === "SNB:SIGHT_DEPOSITS_TOTAL" && k.tone === "loss" ? "border-[var(--semantic-loss)]/60" : "border-border"
              )}
            >
              <div className="flex items-center gap-1.5">
                {k.flagPair && <CurrencyPairFlag symbol={k.flagPair} size="xs" />}
                {!k.flagPair && k.flagCcy && <CurrencyFlagBadge currency={k.flagCcy} size="xs" />}
                <span className="font-mono-num truncate text-[10px] font-semibold text-[var(--ink-secondary)] uppercase">
                  {k.label}
                </span>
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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card px-3 py-2 text-xs">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
          {isId ? "Analisis Cepat Pasangan FX:" : "Quick FX Deep Dive:"}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {FX_QUICK_SYMBOLS.map((sym) => (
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

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[6px] border border-border bg-card px-3 py-2 text-xs">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Istilah Kunci FX G8:" : "G8 FX Key Terms:"}
        </span>
        {FX_DESK_GLOSSARY_TERMS.map((item) => (
          <GlossaryTerm key={`${item.termKey}-${item.label}`} termKey={item.termKey} label={item.label} className="font-mono-num text-[11px]" />
        ))}
      </div>

      <div className="min-w-0 max-w-full">
        <div
          role="tablist"
          aria-label={isId ? "Tab Meja FX G8" : "G8 FX Desk Tabs"}
          className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-[6px] border border-border bg-secondary/40 p-1"
        >
          {FX_DESK_TABS.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "font-mono-num min-h-[34px] shrink-0 cursor-pointer rounded-[4px] border px-2 py-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)] shadow-xs"
                    : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-card hover:text-foreground"
                )}
              >
                {isId ? tab.labelId : tab.labelEn}
              </button>
            )
          })}
        </div>
      </div>

      {activeTab === "scorecard" && (
        <div className="space-y-4">
          <FxG8CentralBankScorecard isId={isId} scorecard={fxG8?.cb_scorecard} pbocPolicyRate={data?.bis?.policy_pboc ?? null} />
          <BojBoeDeepWatchCard isId={isId} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-7">
              <MacroI106DollarSmileCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} compact />
            </div>
            <div className="min-w-0 xl:col-span-5">
              <FunnelPanel
                className="min-w-0 max-w-full"
                title={isId ? "Divergensi Fiskal G8 · IMF CAPB & Twin Deficits" : "G8 Fiscal Divergence · IMF CAPB & Twin Deficits"}
                stage="LOCAL"
                glossaryKey="imf_fiscal_impulse_capb"
                asOfUtc={fiscal?.as_of ?? asOfUtc}
                headerRight={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">DISPLAY ONLY</Badge>
                    <button
                      type="button"
                      onClick={() => setPage("liq_fiscal")}
                      className="font-mono-num inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/60 bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] transition-opacity hover:opacity-85"
                    >
                      <span>{isId ? "Fiskal G8 Lengkap" : "Full G8 Fiscal"}</span>
                      <ArrowRight size={11} />
                    </button>
                  </div>
                }
                beginnerSummary={
                  isId
                    ? "Membandingkan defisit anggaran, impuls fiskal (-ΔCAPB), dan saldo kembar antar ekonomi G8. Divergensi stimulus fiskal antar negara memengaruhi arah suku bunga riil dan nilai tukar."
                    : "Compares headline budget balances, fiscal impulse (-ΔCAPB), and twin balances across G8 economies. Cross-country fiscal stimulus divergence drives real rate spreads and medium-term FX trends."
                }
              >
                {!fiscal || fiscalCountries.length === 0 ? (
                  <div className="hairline-subtle flex h-44 flex-col items-center justify-center gap-2 p-4 text-center text-xs text-[var(--ink-muted)]">
                    <span>{isId ? "Menunggu snapshot IMF WEO G8 Fiscal Divergence." : "Awaiting IMF WEO G8 Fiscal Divergence snapshot."}</span>
                    <button
                      type="button"
                      onClick={() => setPage("liq_fiscal")}
                      className="font-mono-num inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
                    >
                      <span>{isId ? "Buka Halaman Fiskal & Lelang" : "Open Fiscal & Auctions Page"}</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-[5px] border border-border bg-secondary/40 p-2">
                        <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">{isId ? "Defisit US vs G7" : "US vs G7 Bal"}</div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">{fmtSignedPp(fiscal.summary?.us_minus_g7_balance_pp)}</div>
                      </div>
                      <div className="rounded-[5px] border border-border bg-secondary/40 p-2">
                        <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">{isId ? "Impuls US vs G7" : "US vs G7 Imp"}</div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">{fmtSignedPp(fiscal.summary?.us_minus_g7_impulse_pp)}</div>
                      </div>
                      <div className="rounded-[5px] border border-border bg-secondary/40 p-2">
                        <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">{isId ? "Sikap Fiskal" : "Stance Mix"}</div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                          {`${fiscalMix.expansionary}E · ${fiscalMix.neutral}N · ${fiscalMix.consolidation}C`}
                        </div>
                      </div>
                    </div>

                    <div className="max-w-full overflow-x-auto rounded-[5px] border border-border">
                      <table className="w-full min-w-[320px] text-left font-mono-num text-[11px]">
                        <thead className="bg-secondary/60 text-[9px] text-[var(--ink-muted)] uppercase">
                          <tr className="border-b border-border">
                            <th className="px-2 py-1.5">{isId ? "Ekonomi" : "Economy"}</th>
                            <th className="px-2 py-1.5 text-right">{isId ? "Defisit" : "Balance"}</th>
                            <th className="px-2 py-1.5 text-right">{isId ? "Impuls" : "Impulse"}</th>
                            <th className="px-2 py-1.5 text-right"><GlossaryTerm termKey="twin_deficits_g8" label="Twin" className="text-[9px]" /></th>
                            <th className="px-2 py-1.5 text-right">{isId ? "Sikap" : "Stance"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {fiscalCountries.map((c, idx) => {
                            const iso3 = (c.iso3 ?? c.code ?? `G${idx}`).toUpperCase()
                            const stanceBadge = localizeFiscalStance(c.stance, isId)
                            return (
                              <tr
                                key={iso3}
                                tabIndex={0}
                                onClick={() => openSeriesProvenance(`IMF_FISCAL:${iso3}_BALANCE_GDP`)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault()
                                    openSeriesProvenance(`IMF_FISCAL:${iso3}_BALANCE_GDP`)
                                  }
                                }}
                                className="cursor-pointer transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                              >
                                <td className="px-2 py-1.5">
                                  <div className="flex items-center gap-1.5">
                                    {c.currency && <CurrencyFlagBadge currency={c.currency} size="xs" />}
                                    <span className="font-semibold text-foreground">{iso3}</span>
                                  </div>
                                </td>
                                <td className="px-2 py-1.5 text-right text-foreground">{isNum(c.fiscal_balance_pct) ? `${c.fiscal_balance_pct.toFixed(1)}%` : "—"}</td>
                                <td
                                  className="px-2 py-1.5 text-right font-semibold"
                                  style={{
                                    color: !isNum(c.fiscal_impulse_pp) || Math.abs(c.fiscal_impulse_pp) < 0.05 ? "var(--ink-secondary)" : c.fiscal_impulse_pp > 0 ? "var(--semantic-warn)" : "var(--semantic-profit)"
                                  }}
                                >
                                  {fmtSignedPp(c.fiscal_impulse_pp)}
                                </td>
                                <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                                  {isNum(c.twin_balance_pct) ? `${c.twin_balance_pct > 0 ? "+" : ""}${c.twin_balance_pct.toFixed(1)}%` : "—"}
                                </td>
                                <td className="px-2 py-1.5 text-right">
                                  <Badge variant={stanceBadge.variant} className="text-[9px]">{stanceBadge.label}</Badge>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                      <span className="font-mono-num">IMF WEO {fiscal.actual_year ?? ""}</span>
                      <button
                        type="button"
                        onClick={() => setPage("liq_fiscal")}
                        className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[10px] font-medium text-[var(--accent-phi)] hover:underline"
                      >
                        <span>{isId ? "Lihat grafik 10Y & matriks penuh" : "View 10Y chart & full matrix"}</span>
                        <ArrowRight size={10} />
                      </button>
                    </div>
                  </div>
                )}
              </FunnelPanel>
            </div>
          </div>
          <MacroI101G7CbMatrixCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          <MacroGlobal39CbMatrixCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
        </div>
      )}

      {activeTab === "heatmap" && <FxG8HeatmapMatrix isId={isId} heatmap={fxG8?.heatmap_matrix} />}

      {activeTab === "xccy" && (
        <div className="space-y-4">
          <FxG8CrossAssetSpilloverPanel
            isId={isId}
            spillover={fxG8?.cross_asset_spillover}
            fsiTotal={stressInputs.fsiTotal}
            vix={stressInputs.vix}
            move={stressInputs.move}
            xccyShortageActive={stressInputs.xccyShortageActive}
          />
          <DeskRichChartSelector
            deskKey="global_fx"
            titleId="Grafik Historis Interaktif · 7-Pair XCCY, SNB/ToT, Arus MoF/TIC, BIS GLI & COFER"
            titleEn="Interactive Historical Hub · 7-Pair XCCY, SNB/ToT, MoF/TIC Flows, BIS GLI & COFER"
            seriesOptions={GLOBAL_FX_CHART_SERIES}
            wikiSlug="/desks/g8-fx-central-banks/"
          />
          <MacroI096GlobalCurvesCharts isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          <MacroI095GlobalFxCard isId={isId} deepBundles={sanitizedBundles} asOfUtc={asOfUtc} focus="rates" hideDeskLink />
          <MacroFairValueCard isId={isId} defaultAnchor="EURUSD" />
        </div>
      )}

      {activeTab === "intervention" && (
        <div className="space-y-4">
          <FxG8InterventionTotPanel
            isId={isId}
            radar={fxG8?.intervention_tot_radar}
            asOf={fxG8?.as_of ?? asOfUtc ?? "—"}
            fsiTotal={stressInputs.fsiTotal}
            vix={stressInputs.vix}
            move={stressInputs.move}
            xccyShortageActive={stressInputs.xccyShortageActive}
          />
          <DeskI098GlobalFxPanel isId={isId} deepBundles={kalshiCleanBundles} asOfUtc={asOfUtc} />
        </div>
      )}

      {activeTab === "wire" && (
        <div className="space-y-4">
          <FxG8CbNewsToneWire isId={isId} wire={fxG8?.cb_tone_wire} />
          <FlowI096CotExpandedCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} cotGroupFilter="fx" />
        </div>
      )}
    </div>
  )
}
