import { useMemo } from "react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095GlobalFxFlowsBundle } from "@/lib/api"
import { formatMofYenBillions, isFiniteNum as isNum } from "@/lib/i096Format"
import { MacroI095GlobalFxCard } from "@/workspaces/macro/MacroI095GlobalFxCard"
import { MacroI096GlobalCurvesCharts } from "@/workspaces/macro/MacroI096GlobalCurvesCharts"
import { MacroFairValueCard } from "@/workspaces/macro/MacroFairValueCard"
import { FlowI096CotExpandedCard } from "@/workspaces/flow/FlowI096CotExpandedCard"
import { DeskRichChartSelector, type DeskSeriesOption } from "./DeskRichChartSelector"
import { DeskI098GlobalFxPanel } from "./DeskI098CrossAssetPanels"
import { humanizeDeskToken, sanitizeGlobalFxBundles } from "./deskFormat"

const GLOBAL_FX_CHART_SERIES: readonly DeskSeriesOption[] = [
  { id: "XCCY:EURUSD_3M", labelId: "EURUSD 3M XCCY", labelEn: "EURUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:USDJPY_3M", labelId: "USDJPY 3M XCCY", labelEn: "USDJPY 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "XCCY:GBPUSD_3M", labelId: "GBPUSD 3M XCCY", labelEn: "GBPUSD 3M XCCY", unit: "bp", decimals: 1, referenceZero: true },
  { id: "ECB:EXCESS_LIQ", labelId: "ECB Excess Liq", labelEn: "ECB Excess Liq", unit: "EUR B", decimals: 0 },
  { id: "MOF_BOJ:JP_OUTWARD_BONDS", labelId: "MoF JP Outward Bonds", labelEn: "MoF JP Outward Bonds", unit: "100M JPY", decimals: 0, referenceZero: true },
  { id: "TIC:UST_NET_OFFICIAL", labelId: "TIC Net Official", labelEn: "TIC Net Official", unit: "$M", decimals: 0, referenceZero: true },
  { id: "GLOBAL:BIS_GLI_USD", labelId: "BIS GLI USD", labelEn: "BIS GLI USD", unit: "$T", decimals: 2 },
  { id: "IMF:COFER_USD_SHARE", labelId: "IMF COFER USD%", labelEn: "IMF COFER USD%", unit: "%", decimals: 2 },
  { id: "FRED:SWPT", labelId: "Fed CB Swaps (SWPT)", labelEn: "Fed CB Swaps (SWPT)", unit: "$M", decimals: 0 },
  { id: "TIC:EQUITY_NET_TOTAL", labelId: "TIC Foreign Equity Net", labelEn: "TIC Foreign Equity Net", unit: "$M", decimals: 0, referenceZero: true },
  { id: "TIC:CORP_NET_TOTAL", labelId: "TIC Foreign Corp Bond", labelEn: "TIC Foreign Corp Bond", unit: "$M", decimals: 0, referenceZero: true },
  { id: "ONS:UK_CPI_SERVICES_YOY", labelId: "UK ONS Services CPI", labelEn: "UK ONS Services CPI", unit: "%", decimals: 1 },
  { id: "GLOBAL:UK_BEI_10Y", labelId: "BoE UK 10Y BEI", labelEn: "BoE UK 10Y BEI", unit: "%", decimals: 2 },
  { id: "GLOBAL:BIS_REER_GB", labelId: "BIS UK REER", labelEn: "BIS UK REER", unit: "idx", decimals: 1 },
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
  const { openSeriesProvenance } = useTerminal()
  const sanitizedBundles = useMemo(() => sanitizeGlobalFxBundles(deepBundles), [deepBundles])
  const data = (deepBundles?.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null

  const kpis = useMemo(() => {
    const pairs = data?.fx_xccy_term_structure?.pairs ?? []
    const eur = pairs.find((p) => p.pair === "EURUSD")
    const jpy = pairs.find((p) => p.pair === "USDJPY")
    const gbp = pairs.find((p) => p.pair === "GBPUSD")
    const ecb = data?.ecb ?? null
    const mof = data?.mof_weekly_flows ?? null
    const tic = data?.tic ?? null
    const cofer = data?.imf_cofer ?? null

    return [
      {
        label: "EURUSD 3M XCCY",
        value: fmtSignedBp(eur?.front_3m_bp),
        sub: eur?.rate_quality === "ois_exact" ? "OIS Exact" : humanizeDeskToken(eur?.state, "IMM CIP"),
        sid: "XCCY:EURUSD_3M",
        tone: isNum(eur?.front_3m_bp) && eur.front_3m_bp <= -25 ? "loss" : isNum(eur?.front_3m_bp) && eur.front_3m_bp <= -15 ? "warn" : "profit"
      },
      {
        label: "USDJPY 3M XCCY",
        value: fmtSignedBp(jpy?.front_3m_bp),
        sub: jpy?.rate_quality === "secured_repo_curve" ? "JSDA GC Repo" : humanizeDeskToken(jpy?.state, "IMM CIP"),
        sid: "XCCY:USDJPY_3M",
        tone: isNum(jpy?.front_3m_bp) && jpy.front_3m_bp <= -45 ? "loss" : isNum(jpy?.front_3m_bp) && jpy.front_3m_bp <= -30 ? "warn" : "profit"
      },
      {
        label: "GBPUSD 3M XCCY",
        value: fmtSignedBp(gbp?.front_3m_bp),
        sub: gbp?.rate_quality === "ois_exact" ? "BoE SONIA OIS" : humanizeDeskToken(gbp?.state, "IMM CIP"),
        sid: "XCCY:GBPUSD_3M",
        tone: isNum(gbp?.front_3m_bp) && gbp.front_3m_bp <= -25 ? "loss" : "profit"
      },
      {
        label: "ECB Excess Liq · BTP",
        value: isNum(ecb?.excess_liq_eur_b) ? `€${(ecb.excess_liq_eur_b / 1000).toFixed(2)}T` : "—",
        sub: isNum(ecb?.btp_bund_bp) ? `BTP−Bund +${ecb.btp_bund_bp.toFixed(0)}bp` : "ECB Data Portal",
        sid: "ECB:EXCESS_LIQ",
        tone: isNum(ecb?.btp_bund_bp) && ecb.btp_bund_bp >= 175 ? "loss" : "neutral"
      },
      {
        label: "MoF JP Outward Bonds",
        value: formatMofYenBillions(mof?.outward_bonds_100m_jpy),
        sub: mof?.ts?.slice(0, 10) ?? "Japan MoF Weekly",
        sid: "MOF_BOJ:JP_OUTWARD_BONDS",
        tone: isNum(mof?.outward_bonds_100m_jpy) ? (mof.outward_bonds_100m_jpy < 0 ? "profit" : "warn") : "neutral"
      },
      {
        label: "TIC Off. · COFER USD",
        value: isNum(cofer?.usd_pct) ? `${cofer.usd_pct.toFixed(1)}%` : "—",
        sub: isNum(tic?.net_official_m) ? `TIC Off ${tic.net_official_m > 0 ? "+" : "-"}$${Math.abs(tic.net_official_m / 1000).toFixed(1)}B` : "TIC / IMF",
        sid: "IMF:COFER_USD_SHARE",
        tone: isNum(tic?.net_official_m) && tic.net_official_m < 0 ? "warn" : "neutral"
      }
    ] as const
  }, [data])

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
        deskKey="global_fx"
        titleId="Grafik Historis Interaktif · Basis XCCY, Arus MoF/TIC, BIS GLI & COFER"
        titleEn="Interactive Historical Hub · XCCY Basis, MoF/TIC Flows, BIS GLI & COFER"
        seriesOptions={GLOBAL_FX_CHART_SERIES}
        wikiSlug="/desks/global-dollar-sovereign/"
      />

      <DeskI098GlobalFxPanel isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      <MacroFairValueCard isId={isId} defaultAnchor="EURUSD" />

      <MacroI096GlobalCurvesCharts isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />

      <MacroI095GlobalFxCard
        isId={isId}
        deepBundles={sanitizedBundles}
        asOfUtc={asOfUtc}
        focus="rates"
        hideDeskLink
      />

      <FlowI096CotExpandedCard
        isId={isId}
        deepBundles={deepBundles}
        asOfUtc={asOfUtc}
        cotGroupFilter="fx"
      />
    </div>
  )
}
