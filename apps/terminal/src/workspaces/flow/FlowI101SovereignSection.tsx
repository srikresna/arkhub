import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import {
  fmtFixed,
  fmtSigned,
  isNum,
  type GbondExtendedPayload,
  type SovereignCdsPayload
} from "../macro/useMacroExpansionData"

const GBOND_ORDER = ["DE2Y", "IT2Y", "FR2Y", "UK2Y", "JP2Y", "CH2Y", "CN2Y", "CN30Y"] as const
const SLOPE_ORDER: readonly { readonly key: string; readonly label: string }[] = [
  { key: "DE_2s10s_bp", label: "DE 2s10s" },
  { key: "IT_2s10s_bp", label: "IT 2s10s" },
  { key: "FR_2s10s_bp", label: "FR 2s10s" },
  { key: "UK_2s10s_bp", label: "UK 2s10s" },
  { key: "JP_2s10s_bp", label: "JP 2s10s" },
  { key: "CH_2s10s_bp", label: "CH 2s10s" },
  { key: "CN_2s10s_bp", label: "CN 2s10s" },
  { key: "CN_2s30s_bp", label: "CN 2s30s" }
]
const FX_CROSS_ORDER = ["USDCNY", "USDCNH", "EURGBP", "AUDJPY", "USDCAD", "USDCHF"] as const

function stressBpColor(v: number | null | undefined, highThreshold = 100): string {
  if (!isNum(v)) return "var(--ink-muted)"
  if (v >= highThreshold) return "var(--semantic-loss)"
  if (v >= highThreshold * 0.5) return "var(--semantic-warn)"
  return "var(--ink-primary)"
}

function deltaTone(v: number | null | undefined): string {
  if (!isNum(v) || v === 0) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

interface FlowI101SovereignSectionProps {
  readonly isId: boolean
  readonly sovereignCds: SovereignCdsPayload | null | undefined
  readonly gbondExt: GbondExtendedPayload | null | undefined
  readonly asOfUtc?: string | null
  readonly isLoading: boolean
}

export function FlowI101SovereignSection({
  isId,
  sovereignCds,
  gbondExt,
  asOfUtc,
  isLoading
}: FlowI101SovereignSectionProps) {
  const { openSeriesProvenance } = useTerminal()

  const sovereigns = sovereignCds?.sovereigns ?? []
  const cdsSpreads = sovereignCds?.spreads ?? null
  const yields = gbondExt?.yields ?? {}
  const slopes = gbondExt?.slopes ?? {}
  const fxCrosses = gbondExt?.fxCrosses ?? {}

  const hasAny = Boolean(
    sovereigns.length > 0 ||
      Object.keys(yields).length > 0 ||
      Object.keys(fxCrosses).length > 0
  )

  return (
    <FunnelPanel
      title={
        isId
          ? "CDS Sovereign 10 Negara, Kurva .GBOND 2Y/30Y Diperluas & 6 FX Crosses"
          : "10-Nation Sovereign CDS & Risk Premia, Extended .GBOND 2Y/30Y Curves & 6 FX Crosses"
      }
      stage="MAIN"
      glossaryKey="cftc_cds_aggregates"
      asOfUtc={sovereignCds?.asOf ?? gbondExt?.asOf ?? asOfUtc}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {isNum(cdsSpreads?.itMinusDeCdsBps) && (
            <Badge variant={cdsSpreads.itMinusDeCdsBps >= 80 ? "loss" : "outline"}>
              IT−DE {fmtSigned(cdsSpreads.itMinusDeCdsBps, 0, "bp")}
            </Badge>
          )}
          {isNum(cdsSpreads?.frMinusDeCdsBps) && (
            <Badge variant={cdsSpreads.frMinusDeCdsBps >= 40 ? "warn" : "outline"}>
              FR−DE {fmtSigned(cdsSpreads.frMinusDeCdsBps, 0, "bp")}
            </Badge>
          )}
          {isNum(cdsSpreads?.cnMinusUsCdsBps) && (
            <Badge variant="outline">
              CN−US {fmtSigned(cdsSpreads.cnMinusUsCdsBps, 0, "bp")}
            </Badge>
          )}
        </div>
      }
      beginnerSummary={
        isId
          ? "Menampilkan premi risiko kredit negara (5Y Sovereign CDS & Country Risk Premium) untuk 10 ekonomi utama, selisih risiko Eropa (IT−DE, FR−DE) dan CN−US, 8 yield obligasi 2Y/30Y global beserta kemiringan 2s10s, serta 6 pasangan FX cross kunci."
          : "Monitors 10-nation sovereign CDS spreads and country risk premia (with IT−DE, FR−DE, CN−US spreads), 8 extended 2Y/30Y sovereign yields and 2s10s curve slopes, and 6 institutional FX crosses."
      }
    >
      {isLoading ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Memuat CDS sovereign, kurva GBOND & FX crosses..." : "Loading sovereign CDS, extended GBOND & FX crosses..."}
        </div>
      ) : !hasAny ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot CDS sovereign 10 negara, kurva GBOND & FX crosses."
            : "Awaiting 10-nation sovereign CDS, extended GBOND & FX crosses snapshot."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  {isId ? "10-Negara Sovereign CDS & Premi Risiko" : "10-Nation Sovereign CDS & Risk Premia"}
                </span>
                {sovereignCds?.asOf && (
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{sovereignCds.asOf}</span>
                )}
              </div>

              {sovereigns.length > 0 ? (
                <div className="overflow-x-auto rounded-[4px] border border-border">
                  <table className="w-full min-w-[480px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                        <th className="px-2.5 py-1.5">{isId ? "Negara" : "Sovereign"}</th>
                        <th className="px-2 py-1.5">Rating</th>
                        <th className="px-2 py-1.5 text-right">CDS (bp)</th>
                        <th className="px-2 py-1.5 text-right">Net Δbp</th>
                        <th className="px-2 py-1.5 text-right">Risk Prem</th>
                        <th className="px-2.5 py-1.5 text-right">ERP (%)</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num divide-y divide-border/60">
                      {sovereigns.map((row) => (
                        <tr key={row.country} className="hover:bg-secondary/40">
                          <td className="px-2.5 py-1.5">
                            <button
                              type="button"
                              onClick={() => openSeriesProvenance(`EODHD:SOV_CDS_${row.country}`)}
                              className="cursor-pointer font-semibold text-foreground hover:text-[var(--accent-phi)]"
                            >
                              {row.country} <span className="text-[10px] font-normal text-[var(--ink-muted)]">{row.iso3}</span>
                            </button>
                          </td>
                          <td className="px-2 py-1.5">
                            <Badge variant="outline">{row.rating ?? "—"}</Badge>
                          </td>
                          <td
                            className="px-2 py-1.5 text-right font-semibold"
                            style={{ color: stressBpColor(row.cdsSpreadBps, 90) }}
                          >
                            {fmtFixed(row.cdsSpreadBps, 1)}
                          </td>
                          <td
                            className="px-2 py-1.5 text-right"
                            style={{
                              color: isNum(row.cdsSpreadNetChBps)
                                ? row.cdsSpreadNetChBps > 0
                                  ? "var(--semantic-loss)"
                                  : row.cdsSpreadNetChBps < 0
                                    ? "var(--semantic-profit)"
                                    : "var(--ink-muted)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(row.cdsSpreadNetChBps, 1)}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <button
                              type="button"
                              onClick={() => openSeriesProvenance(`EODHD:SOV_RISK_PREM_${row.country}`)}
                              className="cursor-pointer text-[var(--ink-secondary)] hover:text-[var(--accent-phi)]"
                            >
                              {fmtFixed(row.riskPremiumPct, 2, "%")}
                            </button>
                          </td>
                          <td className="px-2.5 py-1.5 text-right text-[var(--ink-muted)]">
                            {fmtFixed(row.equityRiskPremiumPct, 2, "%")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="hairline-subtle flex h-28 items-center justify-center text-[11px] text-[var(--ink-muted)]">
                  {isId ? "Menunggu data CDS sovereign." : "Awaiting sovereign CDS rows."}
                </div>
              )}
            </div>

            <div className="space-y-3 lg:col-span-5">
              <div className="space-y-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  {isId ? "8 Yield .GBOND 2Y / 30Y & Kemiringan 2s10s" : "8 Extended .GBOND 2Y / 30Y Yields & 2s10s Slopes"}
                </span>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {GBOND_ORDER.map((code) => {
                    const y = yields[code]
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => openSeriesProvenance(`EODHD:GBOND_${code}`)}
                        className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                      >
                        <div className="flex items-center justify-between gap-1 font-mono-num text-[10px]">
                          <span className="font-semibold text-foreground">{code}</span>
                          <span
                            className="text-[9px]"
                            style={{
                              color: isNum(y?.delta5dBp)
                                ? y.delta5dBp > 0
                                  ? "var(--semantic-loss)"
                                  : y.delta5dBp < 0
                                    ? "var(--semantic-profit)"
                                    : "var(--ink-muted)"
                                : "var(--ink-muted)"
                            }}
                          >
                            {fmtSigned(y?.delta5dBp, 0, "bp")}
                          </span>
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                          {fmtFixed(y?.value, 2, "%")}
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SLOPE_ORDER.map((sl) => {
                    const val = slopes[sl.key]
                    if (!isNum(val)) return null
                    return (
                      <span
                        key={sl.key}
                        className="font-mono-num inline-flex items-center gap-1 rounded-[3px] border border-border bg-secondary/60 px-2 py-0.5 text-[10px]"
                      >
                        <span className="text-[var(--ink-muted)]">{sl.label}</span>
                        <strong
                          style={{
                            color:
                              val < 0
                                ? "var(--semantic-loss)"
                                : val > 0
                                  ? "var(--semantic-profit)"
                                  : "var(--ink-muted)"
                          }}
                        >
                          {fmtSigned(val, 0, "bp")}
                        </strong>
                      </span>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-border/60 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                    {isId ? "6 Pasangan FX Crosses" : "6 Institutional FX Crosses"}
                  </span>
                  {isNum(gbondExt?.cnhCnyBasisPips) && (
                    <button
                      type="button"
                      onClick={() => openSeriesProvenance("DIY:CNH_CNY_BASIS_PIPS")}
                      className="cursor-pointer"
                    >
                      <Badge variant="phi">
                        CNH−CNY {fmtSigned(gbondExt.cnhCnyBasisPips, 0, "p")}
                      </Badge>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {FX_CROSS_ORDER.map((sym) => {
                    const fx = fxCrosses[sym]
                    const digits = sym.includes("JPY") ? 2 : 4
                    return (
                      <div
                        key={sym}
                        className="rounded-[4px] border border-border bg-secondary p-2"
                      >
                        <div className="flex items-center justify-between gap-1 font-mono-num text-[10px]">
                          <span className="font-semibold text-[var(--accent-phi)]">{sym}</span>
                          <span style={{ color: deltaTone(fx?.change1dPct) }}>
                            {fmtSigned(fx?.change1dPct, 2, "%")}
                          </span>
                        </div>
                        <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                          {fmtFixed(fx?.close, digits)}
                        </div>
                        <div className="font-mono-num flex items-center justify-between text-[9px] text-[var(--ink-muted)]">
                          <span>5D {fmtSigned(fx?.change5dPct, 2, "%")}</span>
                          <span className="uppercase">{fx?.source ?? "—"}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
