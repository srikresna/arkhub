import { useMemo, useState } from "react"
import { BookOpen } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  FxG8InstitutionalBundle,
  I095GlobalFxFlowsBundle,
  I095VolPlumbingBundle
} from "@/lib/api"
import { formatMofYenBillions, isFiniteNum as isNum } from "@/lib/i096Format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { CurrencyFlagBadge, CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { MacroI095GlobalFxCard } from "@/workspaces/macro/MacroI095GlobalFxCard"
import { MacroI096GlobalCurvesCharts } from "@/workspaces/macro/MacroI096GlobalCurvesCharts"
import { MacroI101G7CbMatrixCard } from "@/workspaces/macro/MacroI101G7CbMatrixCard"
import { MacroFairValueCard } from "@/workspaces/macro/MacroFairValueCard"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"
import { DeskI098GlobalFxPanel } from "./DeskI098CrossAssetPanels"
import { humanizeDeskToken, sanitizeGlobalFxBundles } from "./deskFormat"
import { FxG8CbNewsToneWire } from "./fx/FxG8CbNewsToneWire"
import { FxG8CentralBankScorecard } from "./fx/FxG8CentralBankScorecard"
import { FxG8CrossAssetSpilloverPanel } from "./fx/FxG8CrossAssetSpilloverPanel"
import { FxG8HeatmapMatrix } from "./fx/FxG8HeatmapMatrix"
import { FxG8InterventionTotPanel } from "./fx/FxG8InterventionTotPanel"

type FxDeskTabId = "scorecard" | "heatmap" | "xccy" | "intervention" | "wire"

const FX_DESK_TABS: readonly {
  readonly id: FxDeskTabId
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "scorecard", labelId: "Skor CB & Jalur Rate", labelEn: "CB Scorecard & Rate Path" },
  { id: "heatmap", labelId: "Heatmap 8×8 (28 Pair)", labelEn: "8×8 Heatmap (28 Pairs)" },
  { id: "xccy", labelId: "7-Pair XCCY, Kurva & Spillover", labelEn: "7-Pair XCCY, Curves & Spillover" },
  { id: "intervention", labelId: "Intervensi, ToT & Alert", labelEn: "Intervention, ToT & Alerts" },
  { id: "wire", labelId: "COT / CVOL & Kawat CB", labelEn: "COT / CVOL & CB Wire" }
]

const GLOBAL_FX_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "XCCY:EURUSD_3M", labelId: "EURUSD 3M XCCY", labelEn: "EURUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDJPY_3M", labelId: "USDJPY 3M XCCY", labelEn: "USDJPY 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:GBPUSD_3M", labelId: "GBPUSD 3M XCCY", labelEn: "GBPUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDCAD_3M", labelId: "USDCAD 3M XCCY", labelEn: "USDCAD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDCHF_3M", labelId: "USDCHF 3M XCCY", labelEn: "USDCHF 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:NZDUSD_3M", labelId: "NZDUSD 3M XCCY", labelEn: "NZDUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "SNB:SIGHT_DEPOSITS_TOTAL", labelId: "SNB Sight Deposits", labelEn: "SNB Sight Deposits", unit: "CHF M", decimals: 0 },
  { id: "RBA:ICP_BULK_USD", labelId: "RBA I2 Bulk ToT", labelEn: "RBA I2 Bulk ToT", unit: "idx", decimals: 1 },
  { id: "BOC:BCPI_TOTAL", labelId: "BoC BCPI Total ToT", labelEn: "BoC BCPI Total ToT", unit: "idx", decimals: 1 },
  { id: "RBNZ:COMMODITY_TOT_IDX", labelId: "RBNZ Commodity ToT", labelEn: "RBNZ Commodity ToT", unit: "idx", decimals: 1 },
  { id: "MOF_BOJ:TANKAN_LARGE_MFG_DI", labelId: "BoJ Tankan Large Mfg DI", labelEn: "BoJ Tankan Large Mfg DI", unit: "DI", decimals: 0, referenceZero: true },
  { id: "ECB:EXCESS_LIQ", labelId: "ECB Excess Liq", labelEn: "ECB Excess Liq", unit: "EUR B", decimals: 0 },
  { id: "MOF_BOJ:JP_OUTWARD_BONDS", labelId: "MoF JP Outward Bonds", labelEn: "MoF JP Outward Bonds", unit: "100M JPY", decimals: 0, referenceZero: true },
  { id: "TIC:UST_NET_OFFICIAL", labelId: "TIC Net Official", labelEn: "TIC Net Official", unit: "$M", decimals: 0, referenceZero: true },
  { id: "GLOBAL:BIS_GLI_USD", labelId: "BIS GLI USD", labelEn: "BIS GLI USD", unit: "$T", decimals: 2 },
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

export function DeskGlobalFxPage({ isId, deepBundles, asOfUtc }: DeskGlobalFxPageProps) {
  const { locale, openSeriesProvenance } = useTerminal()
  const [activeTab, setActiveTab] = useState<FxDeskTabId>("scorecard")
  const sanitizedBundles = useMemo(() => sanitizeGlobalFxBundles(deepBundles), [deepBundles])
  const data = (deepBundles?.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
  const fxG8 = (deepBundles?.fx_g8_institutional ?? null) as FxG8InstitutionalBundle | null
  const volPlumb = (deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null

  const stressInputs = useMemo(() => {
    const fsiTotal = volPlumb?.ofr_fsi?.total ?? null
    const crossVol = (deepBundles?.cross_asset_vol ?? null) as {
      readonly items?: readonly { readonly series_id?: string; readonly value?: number | null }[]
    } | null
    const crossItems = crossVol?.items ?? []
    const vixRow = crossItems.find((r) => (r.series_id ?? "").toUpperCase() === "FRED:VIXCLS")
    const moveRow = crossItems.find((r) => (r.series_id ?? "").toUpperCase() === "YAHOO:MOVE")
    const xccyPairs = data?.fx_xccy_term_structure?.pairs ?? []
    const xccy7Entries = Object.values(fxG8?.xccy_7pairs ?? {})
    const xccyShortageActive =
      xccyPairs.some((p) => String(p.state ?? "").toUpperCase().includes("SHORTAGE")) ||
      xccy7Entries.some(
        (p) =>
          String(p?.status ?? "").toLowerCase() === "ok" &&
          String(p?.state ?? "").toUpperCase() === "USD_SHORTAGE"
      )
    return {
      fsiTotal,
      vix: isNum(vixRow?.value) ? vixRow.value : null,
      move: isNum(moveRow?.value) ? moveRow.value : null,
      xccyShortageActive
    }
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

    return [
      {
        label: "EURUSD 3M XCCY",
        flagPair: "EURUSD",
        flagCcy: null as string | null,
        value: fmtSignedBp(eur?.front_3m_bp),
        sub: eur?.rate_quality === "ois_exact" ? "OIS Exact" : humanizeDeskToken(eur?.state, "IMM CIP"),
        sid: "XCCY:EURUSD_3M",
        tone: isNum(eur?.front_3m_bp) && eur.front_3m_bp <= -25 ? "loss" : isNum(eur?.front_3m_bp) && eur.front_3m_bp <= -15 ? "warn" : "profit"
      },
      {
        label: "USDJPY 3M XCCY",
        flagPair: "USDJPY",
        flagCcy: null as string | null,
        value: fmtSignedBp(jpy?.front_3m_bp),
        sub: jpy?.rate_quality === "secured_repo_curve" ? "JSDA GC Repo" : humanizeDeskToken(jpy?.state, "IMM CIP"),
        sid: "XCCY:USDJPY_3M",
        tone: isNum(jpy?.front_3m_bp) && jpy.front_3m_bp <= -45 ? "loss" : isNum(jpy?.front_3m_bp) && jpy.front_3m_bp <= -30 ? "warn" : "profit"
      },
      {
        label: "GBPUSD 3M XCCY",
        flagPair: "GBPUSD",
        flagCcy: null as string | null,
        value: fmtSignedBp(gbp?.front_3m_bp),
        sub: gbp?.rate_quality === "ois_exact" ? "BoE SONIA OIS" : humanizeDeskToken(gbp?.state, "IMM CIP"),
        sid: "XCCY:GBPUSD_3M",
        tone: isNum(gbp?.front_3m_bp) && gbp.front_3m_bp <= -25 ? "loss" : "profit"
      },
      {
        label: "SNB Sight 4W Z",
        flagPair: null as string | null,
        flagCcy: "CHF",
        value: isNum(snb?.z_4w) ? `${snb.z_4w > 0 ? "+" : ""}${snb.z_4w.toFixed(2)}σ` : "—",
        sub: snb?.surge_active ? "SURGE ALERT" : snb?.as_of ?? "SNB Weekly",
        sid: "SNB:SIGHT_DEPOSITS_TOTAL",
        tone: snb?.surge_active ? "loss" : "neutral"
      },
      {
        label: "MoF JP Outward",
        flagPair: null as string | null,
        flagCcy: "JPY",
        value: formatMofYenBillions(mof?.outward_bonds_100m_jpy),
        sub: mof?.ts?.slice(0, 10) ?? "Japan MoF Weekly",
        sid: "MOF_BOJ:JP_OUTWARD_BONDS",
        tone: isNum(mof?.outward_bonds_100m_jpy) ? (mof.outward_bonds_100m_jpy < 0 ? "profit" : "warn") : "neutral"
      },
      {
        label: diff ? "G8 CB Diffusion" : "ECB Excess Liq",
        flagPair: null as string | null,
        flagCcy: diff ? "USD" : "EUR",
        value: diff
          ? `${diff.net_diffusion_pct > 0 ? "+" : ""}${diff.net_diffusion_pct.toFixed(0)}%`
          : isNum(ecb?.excess_liq_eur_b)
            ? `€${(ecb.excess_liq_eur_b / 1000).toFixed(2)}T`
            : "—",
        sub: diff
          ? `${diff.hiking_count}H · ${diff.holding_count}N · ${diff.cutting_count}C`
          : isNum(ecb?.btp_bund_bp)
            ? `BTP−Bund +${ecb.btp_bund_bp.toFixed(0)}bp`
            : "ECB Data Portal",
        sid: diff ? "FRED:DFF" : "ECB:EXCESS_LIQ",
        tone: diff && diff.net_diffusion_pct >= 25 ? "warn" : "neutral"
      }
    ] as const
  }, [data, fxG8])

  const wikiHref = buildWikiUrl("/desks/g8-fx-central-banks/", locale)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-card/90 px-4 py-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono-num text-sm font-semibold tracking-wide text-foreground uppercase">
              {isId
                ? "Meja Institusi FX G8, Bank Sentral & Arus Sovereign"
                : "G8 FX Institutional, Central Banks & Sovereign Flows Desk"}
            </h1>
            <Badge variant="phi">G8 · 8 CB · 28 Pairs</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Jalur suku bunga 8 bank sentral, heatmap 8×8, spillover lintas aset anti-Epps, 7-pair XCCY CIP, radar intervensi SNB/MoF & kawat nada resmi."
              : "8 central bank implied rate paths, 8×8 heatmap, anti-Epps cross-asset spillover, 7-pair XCCY CIP, SNB/MoF intervention radar & official tone wire."}
          </p>
        </div>
        <a
          href={wikiHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono-num inline-flex min-h-[36px] items-center gap-1.5 rounded-[4px] border border-border bg-secondary/40 px-2.5 text-[11px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)] sm:min-h-8"
        >
          <BookOpen size={13} />
          <span>{isId ? "Wiki G8 FX" : "G8 FX Wiki"}</span>
        </a>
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
              <div className="flex items-center gap-1.5">
                {k.flagPair && <CurrencyPairFlag symbol={k.flagPair} size="xs" />}
                {!k.flagPair && k.flagCcy && <CurrencyFlagBadge currency={k.flagCcy} size="xs" />}
                <span className="font-mono-num truncate text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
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

      <div className="overflow-x-auto pb-1">
        <div
          role="tablist"
          aria-label={isId ? "Tab Meja FX G8" : "G8 FX Desk Tabs"}
          className="inline-flex min-w-full gap-1.5 rounded-[6px] border border-border bg-secondary/40 p-1 sm:min-w-0"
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
                  "font-mono-num min-h-[36px] shrink-0 cursor-pointer rounded-[4px] px-3 text-[11px] font-semibold transition-colors",
                  active
                    ? "bg-[var(--accent-phi)] text-[#0B0F17] shadow-xs"
                    : "bg-transparent text-[var(--ink-primary)]/80 hover:bg-card hover:text-[var(--ink-primary)]"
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
          <FxG8CentralBankScorecard
            isId={isId}
            scorecard={fxG8?.cb_scorecard}
            pbocPolicyRate={data?.bis?.policy_pboc ?? null}
          />
          <MacroI101G7CbMatrixCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
        </div>
      )}

      {activeTab === "heatmap" && (
        <FxG8HeatmapMatrix isId={isId} heatmap={fxG8?.heatmap_matrix} />
      )}

      {activeTab === "xccy" && (
        <div className="space-y-4">
          <FxG8CrossAssetSpilloverPanel
            isId={isId}
            spillover={fxG8?.cross_asset_spillover}
            fsiTotal={stressInputs.fsiTotal}
            vix={stressInputs.vix}
            move={stressInputs.move}
          />
          <DeskRichChartSelector
            deskKey="global_fx"
            titleId="Grafik Historis Interaktif · 7-Pair XCCY, SNB/ToT, Arus MoF/TIC, BIS GLI & COFER"
            titleEn="Interactive Historical Hub · 7-Pair XCCY, SNB/ToT, MoF/TIC Flows, BIS GLI & COFER"
            seriesOptions={GLOBAL_FX_CHART_SERIES}
            wikiSlug="/desks/g8-fx-central-banks/"
          />
          <MacroI096GlobalCurvesCharts isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
          <MacroI095GlobalFxCard
            isId={isId}
            deepBundles={sanitizedBundles}
            asOfUtc={asOfUtc}
            focus="rates"
            hideDeskLink
          />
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
          <DeskI098GlobalFxPanel isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
        </div>
      )}

      {activeTab === "wire" && (
        <div className="space-y-4">
          <FxG8CbNewsToneWire isId={isId} wire={fxG8?.cb_tone_wire} />
          <FlowI096CotExpandedCard
            isId={isId}
            deepBundles={deepBundles}
            asOfUtc={asOfUtc}
            cotGroupFilter="fx"
          />
        </div>
      )}
    </div>
  )
}
