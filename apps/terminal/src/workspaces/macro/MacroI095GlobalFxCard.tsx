import { useMemo, useState, type KeyboardEvent } from "react"
import { ArrowRight } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8InstitutionalBundle, I095GlobalFxFlowsBundle } from "@/lib/api"
import {
  formatMofYenBillions,
  formatUsdBillions,
  isFiniteNum as isNum
} from "@/lib/i096Format"
import { buildMultiFxXccyReceipt } from "@/lib/auditReceipts"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

interface MacroI095GlobalFxCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly focus: "rates" | "global"
  readonly hideDeskLink?: boolean
}

type GlobalFxTab = "xccy_curves" | "flows_reserves" | "bis_macro"

function onRowKey(e: KeyboardEvent, fn: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault()
    fn()
  }
}

function fmt(v: number | null | undefined, digits = 2, suffix = ""): string {
  return isNum(v) ? `${v.toFixed(digits)}${suffix}` : "—"
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

function fmtSignedUsdBFromM(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  const valB = v / 1000
  const prefix = valB > 0 ? "+" : valB < 0 ? "-" : ""
  return `${prefix}$${Math.abs(valB).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}B`
}

function btpBundTone(bp: number | null | undefined): "profit" | "loss" | "warn" | "neutral" {
  if (!isNum(bp)) return "neutral"
  if (bp >= 175) return "loss"
  if (bp >= 150) return "warn"
  return "profit"
}

function mofOutwardTone(val: number | null | undefined): "profit" | "warn" | "neutral" {
  if (!isNum(val) || val === 0) return "neutral"
  return val < 0 ? "profit" : "warn"
}

function mofInwardTone(val: number | null | undefined): "profit" | "warn" | "neutral" {
  if (!isNum(val) || val === 0) return "neutral"
  return val > 0 ? "profit" : "warn"
}

function bisStressTone(
  a: number | null | undefined,
  b: number | null | undefined,
  c: number | null | undefined,
  redThreshold: number,
  warnThreshold: number
): "loss" | "warn" | "neutral" {
  const vals = [a, b, c].filter((x): x is number => isNum(x))
  if (vals.length === 0) return "neutral"
  const peak = Math.max(...vals)
  if (peak >= redThreshold) return "loss"
  if (peak >= warnThreshold) return "warn"
  return "neutral"
}

function basisVariant(basis: string | null | undefined): "warn" | "secondary" | "outline" {
  const s = (basis ?? "").toUpperCase()
  if (s === "HIST_COST" || s === "RBI_90PCT") return "warn"
  if (s === "MTM") return "secondary"
  return "outline"
}

function basisLabel(basis: string | null | undefined): string {
  const s = (basis ?? "MTM").toUpperCase()
  if (s === "RBI_90PCT") return "RBI 90%"
  if (s === "HIST_COST") return "HIST COST"
  return s
}

function rateQualityMeta(
  quality: string | null | undefined,
  rateSource?: string | null | undefined
): { readonly label: string; readonly variant: "profit" | "secondary" | "warn" } | null {
  const q = (quality ?? "").trim().toLowerCase()
  const src = (rateSource ?? "").trim().toLowerCase()
  if (q === "ois_exact") return { label: "OIS Exact", variant: "profit" }
  if (q === "money_market_curve") {
    if (src.includes("rbnz") || src.includes("bkbm")) return { label: "BKBM / Swap Curve", variant: "secondary" }
    if (src.includes("rba") || src.includes("aonia") || src.includes("bab")) return { label: "OIS / BAB Curve", variant: "secondary" }
    return { label: "OIS / BKBM Curve", variant: "secondary" }
  }
  if (q === "secured_repo_curve") {
    if (src.includes("snb") || src.includes("saron")) return { label: "SNB SARON Curve", variant: "secondary" }
    if (src.includes("jsda") || src.includes("jpy")) return { label: "JSDA GC Repo", variant: "secondary" }
    return { label: "Secured Repo Curve", variant: "secondary" }
  }
  if (q === "sovereign_proxy") return { label: "Sovereign Proxy", variant: "warn" }
  return null
}

export function humanizeMethodOrSource(raw: string | null | undefined): string {
  if (!raw) return "—"
  const key = raw.trim().toLowerCase()
  const known: Readonly<Record<string, string>> = {
    forward_to_forward_imm_cip: "Fwd-to-Fwd IMM CIP",
    cme_ois_strip: "CME OIS Strip",
    tmx_cra_ois_strip: "TMX CRA OIS Strip",
    jsda_trr_gc_repo: "JSDA GC Repo",
    snb_saron_curve: "SNB SARON Curve",
    rba_aonia_bab_curve: "RBA AONIA/BAB",
    rbnz_bkbm_swap_curve: "RBNZ BKBM/Swap",
    boe_sonia_ois: "BoE SONIA OIS",
    policy_2y_interp: "Policy 2Y Interp",
    usd_shortage: "USD Shortage",
    mild_usd_shortage: "Mild USD Shortage",
    mild_stress: "Mild Stress",
    usd_abundant: "USD Abundant"
  }
  if (known[key]) return known[key]
  return raw
    .trim()
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

function stateVariant(state: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").trim().toUpperCase()
  if (s === "USD_SHORTAGE" || s.includes("SCARCE") || s.includes("CRISIS")) return "loss"
  if (
    s === "MILD_USD_SHORTAGE" ||
    s === "MILD_STRESS" ||
    s.includes("TIGHT") ||
    s.includes("WATCH") ||
    s.includes("DEGRADED")
  ) {
    return "warn"
  }
  if (s.includes("STRESS")) return "loss"
  if (s === "NORMAL" || s === "USD_ABUNDANT" || s.includes("ABUNDANT") || s === "OK") return "profit"
  return "outline"
}

function ClickTile({ label, value, sub, seriesId, tone, onOpen }: {
  readonly label: string; readonly value: string; readonly sub?: string | null
  readonly seriesId?: string; readonly tone?: "profit" | "loss" | "warn" | "neutral"; readonly onOpen: (sid: string) => void
}) {
  const color = tone === "profit" ? "var(--semantic-profit)" : tone === "loss" ? "var(--semantic-loss)" : tone === "warn" ? "var(--semantic-warn)" : "var(--ink-primary)"
  return (
    <button
      type="button"
      onClick={() => { if (seriesId) onOpen(seriesId) }}
      disabled={!seriesId}
      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default disabled:hover:border-border"
    >
      <div className="truncate font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">{label}</div>
      <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color }}>{value}</div>
      <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">{sub ?? seriesId ?? "—"}</div>
    </button>
  )
}

export function MacroI095GlobalFxCard({
  isId,
  deepBundles,
  asOfUtc,
  focus,
  hideDeskLink = false
}: MacroI095GlobalFxCardProps) {
  const { openSeriesProvenance, setPage } = useTerminal()
  const [tab, setTab] = useState<GlobalFxTab>(
    focus === "global" ? "flows_reserves" : "xccy_curves"
  )

  const data = (deepBundles?.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
  const fxG8 = (deepBundles?.fx_g8_institutional ?? null) as FxG8InstitutionalBundle | null
  const sovYields = (deepBundles?.global_sovereign_yields as { readonly yields?: readonly { readonly country?: string; readonly tenors?: { readonly y10?: number | null } | null }[] } | null)?.yields
  const cn10y = sovYields?.find((y) => y.country?.toUpperCase() === "CN")?.tenors?.y10 ?? null
  const ecb = data?.ecb ?? null
  const boe = data?.boe_gilt ?? null
  const jgb = data?.mof_jgb ?? null
  const boj = data?.boj ?? null
  const mofFlows = data?.mof_weekly_flows ?? null
  const bis = data?.bis ?? null
  const tic = data?.tic ?? null
  const cofer = data?.imf_cofer ?? null
  const goldReserves = data?.imf_gold_reserves ?? []
  const xccy = data?.fx_xccy_term_structure ?? null
  const xccyPairs = useMemo(() => {
    const basePairs = xccy?.pairs ?? []
    const g8Xccy = fxG8?.xccy_7pairs
    if (!g8Xccy || Object.keys(g8Xccy).length === 0) return basePairs
    const order = ["EURUSD", "USDJPY", "GBPUSD", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD"]
    return order
      .map((pair) => {
        const entry = g8Xccy[pair]
        if (!entry) return null
        return {
          pair,
          status: entry.status ?? null,
          front_3m_bp: entry.front_3m_bp ?? null,
          tenor_1y_bp: entry.tenor_1y_bp ?? null,
          slope_1y_3m_bp: entry.slope_1y_3m_bp ?? null,
          state: entry.state ?? null,
          rate_source: entry.rate_source ?? null,
          rate_quality: entry.rate_quality ?? null
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [fxG8?.xccy_7pairs, xccy?.pairs])
  const cbByBank = fxG8?.cb_scorecard?.by_bank ?? null

  const xccyReceipt = useMemo(() => {
    const merged =
      xccyPairs.length > 0
        ? {
            as_of: xccy?.as_of ?? fxG8?.as_of ?? data?.as_of ?? asOfUtc ?? null,
            method: xccy?.method ?? "forward_to_forward_imm_cip",
            pairs: xccyPairs.map((p) => ({
              pair: p.pair,
              status: p.status ?? "ok",
              front_3m_bp: p.front_3m_bp,
              tenor_1y_bp: p.tenor_1y_bp,
              slope_1y_3m_bp: p.slope_1y_3m_bp,
              state: p.state,
              rate_source: p.rate_source,
              rate_quality: p.rate_quality
            }))
          }
        : xccy
    return buildMultiFxXccyReceipt(merged, data?.as_of ?? asOfUtc ?? "—")
  }, [xccy, xccyPairs, fxG8?.as_of, data?.as_of, asOfUtc])

  const hasCurves = Boolean(ecb || boe || jgb || boj || cbByBank || xccyPairs.length > 0)
  const hasFlows = Boolean(mofFlows || tic || cofer || goldReserves.length > 0)
  const hasContent = hasCurves || hasFlows || Boolean(bis)
  const rootDate = (data?.as_of ?? asOfUtc ?? "—").slice(0, 10)
  const ecbDate = (ecb?.ts ?? rootDate).slice(0, 10)
  const boeDate = (boe?.ts ?? rootDate).slice(0, 10)
  const jpDate = (jgb?.ts ?? boj?.ts ?? rootDate).slice(0, 10)
  const mofDate = (mofFlows?.ts ?? rootDate).slice(0, 10)
  const ticDate = (tic?.as_of ?? rootDate).slice(0, 10)
  const coferDate = (cofer?.as_of ?? rootDate).slice(0, 10)
  const cbDate = (fxG8?.as_of ?? rootDate).slice(0, 10)

  return (
    <FunnelPanel
      title={
        isId
          ? "Arus Modal Global, Kurva 8 CB G8 + PBoC, 7-Pair XCCY, TIC & Cadangan IMF"
          : "Global Capital Flows, 8 G8 CBs + PBoC Curves, 7-Pair XCCY, TIC & IMF Reserves"
      }
      stage="LOCAL"
      glossaryKey={
        tab === "flows_reserves"
          ? "mof_jp_weekly_flows"
          : tab === "bis_macro"
            ? "ofr_stfm_fsi"
            : focus === "rates"
              ? "ofr_stfm_fsi"
              : "mof_jp_weekly_flows"
      }
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Menggabungkan kurva resmi seluruh 8 bank sentral G8 + PBoC (Fed, ECB, BoE, BoJ, BoC, RBA, SNB, RBNZ), struktur term basis 7-Pair XCCY 3M vs 1Y untuk 7 FX Major, arus obligasi mingguan Jepang (MoF), pembelian US Treasury asing (TIC), serta cadangan devisa COFER & emas bank sentral IMF."
          : "Combines official yield curves across all 8 G8 central banks plus PBoC, 7-Pair XCCY 3M vs 1Y CIP cross-currency basis term structure, Japan MoF weekly cross-border bond flows, US Treasury TIC official vs private flows, and IMF COFER/IRFCL central bank gold reserves."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1">
            {(
              [
                { id: "xccy_curves", labelId: "7-Pair XCCY & Kurva", labelEn: "7-Pair XCCY & Curves" },
                { id: "flows_reserves", labelId: "MoF / TIC / IMF", labelEn: "MoF / TIC / IMF" },
                { id: "bis_macro", labelId: "BIS & G10", labelEn: "BIS & G10" }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="font-mono-num min-h-6 cursor-pointer rounded-[4px] px-2 py-0.5 text-[10px] uppercase"
                style={{
                  background: tab === t.id ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                  color: tab === t.id ? "var(--accent-phi)" : "var(--ink-secondary)"
                }}
              >
                {isId ? t.labelId : t.labelEn}
              </button>
            ))}
          </div>
          {xccyPairs.length > 0 && <AuditMathButton receipt={xccyReceipt} />}
          {!hideDeskLink && (
            <button
              type="button"
              onClick={() => setPage("desk_global_fx")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/35 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>{isId ? "Buka Desk Global" : "Open Global Dollar Desk"}</span>
              <ArrowRight size={10} />
            </button>
          )}
        </div>
      }
    >
      {!hasContent ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu sinkronisasi data makro global, MoF/BoJ, TIC & IMF." : "Awaiting Global FX, MoF/BoJ, TIC & IMF snapshot synchronization."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {tab === "xccy_curves" && (!hasCurves ? (
            <div className="hairline-subtle flex h-24 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Data kurva & 7-Pair XCCY belum tersedia." : "Curve & 7-Pair XCCY snapshot not yet populated."}
            </div>
          ) : (
            <div className="space-y-4">
              {xccyPairs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    <span>{isId ? "Struktur Term Basis 7-Pair XCCY (3M vs 1Y · bp)" : "7-Pair XCCY Cross-Currency Basis Term Structure (3M vs 1Y · bp)"}</span>
                    <div className="flex items-center gap-1.5">
                      {xccy?.method && <Badge variant="outline">{humanizeMethodOrSource(xccy.method)}</Badge>}
                      <span>{(xccy?.as_of ?? "—").slice(0, 10)}</span>
                    </div>
                  </div>
                  <div className="max-w-full overflow-x-auto rounded-[4px] border border-border">
                    <table className="w-full min-w-[540px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-1.5">{isId ? "Pasangan" : "Pair"}</th>
                          <th className="px-2 py-1.5 text-right">Front 3M</th>
                          <th className="px-2 py-1.5 text-right">Tenor 1Y</th>
                          <th className="px-2 py-1.5 text-right">Slope (1Y−3M)</th>
                          <th className="px-2 py-1.5">{isId ? "Status" : "Regime"}</th>
                          <th className="px-2 py-1.5">{isId ? "Sumber Suku" : "Rate Curve"}</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {xccyPairs.map((p) => {
                          const xccySid = `XCCY:${p.pair.trim().toUpperCase()}_3M`
                          const quality = rateQualityMeta(p.rate_quality, p.rate_source)
                          return (
                            <tr
                              key={p.pair}
                              tabIndex={0}
                              onClick={() => openSeriesProvenance(xccySid)}
                              onKeyDown={(e) => onRowKey(e, () => openSeriesProvenance(xccySid))}
                              className="cursor-pointer hover:bg-secondary/50 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                            >
                              <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">{p.pair}</td>
                              <td className="px-2 py-1.5 text-right font-semibold" style={{ color: !isNum(p.front_3m_bp) ? "var(--ink-muted)" : p.front_3m_bp <= -20 ? "var(--semantic-loss)" : "var(--ink-primary)" }}>
                                {fmtSigned(p.front_3m_bp, 1, " bp")}
                              </td>
                              <td className="px-2 py-1.5 text-right">{fmtSigned(p.tenor_1y_bp, 1, " bp")}</td>
                              <td className="px-2 py-1.5 text-right">{fmtSigned(p.slope_1y_3m_bp, 1, " bp")}</td>
                              <td className="px-2 py-1.5"><Badge variant={stateVariant(p.state ?? p.status)}>{humanizeMethodOrSource(p.state ?? p.status)}</Badge></td>
                              <td className="px-2 py-1.5 text-[10px] text-[var(--ink-muted)]">
                                <div className="flex flex-wrap items-center gap-1">
                                  {quality && (
                                    <Badge variant={quality.variant} className="text-[9px]">
                                      {quality.label}
                                    </Badge>
                                  )}
                                  <span>{humanizeMethodOrSource(p.rate_source ?? p.status)}</span>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                {ecb && (
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                    <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                      <span>ECB Data Portal</span>
                      <span className="text-[var(--ink-muted)]">{(ecb.ts ?? "—").slice(0, 10)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClickTile label="Excess Liq" value={isNum(ecb.excess_liq_eur_b) ? `€${(ecb.excess_liq_eur_b / 1000).toFixed(2)}T` : "—"} sub={ecbDate} seriesId="ECB:EXCESS_LIQ" onOpen={openSeriesProvenance} />
                      <ClickTile label={`BTP−Bund (IRS · ${(ecb.btp_bund_ts ?? ecbDate).slice(0, 10)})`} value={fmtSigned(ecb.btp_bund_bp, 0, " bp")} sub={`BTP ${fmt(ecb.btp_10y, 2, "%")} · Bund ${fmt(ecb.bund_10y, 2, "%")}`} seriesId="ECB:BTP_10Y" tone={btpBundTone(ecb.btp_bund_bp)} onOpen={openSeriesProvenance} />
                      <ClickTile label="AAA 2Y / 10Y" value={`${fmt(ecb.yc_2y_aaa, 2, "%")} / ${fmt(ecb.yc_10y_aaa, 2, "%")}`} sub={ecbDate} seriesId="ECB:YC_10Y_AAA" onOpen={openSeriesProvenance} />
                      <ClickTile label="M3 / HICP Core" value={`${fmt(ecb.m3_yoy, 1, "%")} / ${fmt(ecb.hicp_core_yoy, 1, "%")}`} sub={`HICP ${fmt(ecb.hicp_yoy, 1, "%")} · ${ecbDate}`} seriesId="ECB:HICP_CORE_YOY" onOpen={openSeriesProvenance} />
                    </div>
                  </div>
                )}

                {boe && (
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                    <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                      <span>BoE IADB Gilt Curve</span>
                      <span className="text-[var(--ink-muted)]">{boeDate}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClickTile label="SONIA" value={fmt(boe.sonia, 2, "%")} sub={boeDate} seriesId="GLOBAL:SONIA" onOpen={openSeriesProvenance} />
                      <ClickTile label="UK 10Y Real" value={fmt(boe.real_10y, 2, "%")} sub={boeDate} seriesId="GLOBAL:REAL_10Y_UK" onOpen={openSeriesProvenance} />
                      <ClickTile label="Gilt 5Y / 10Y" value={`${fmt(boe.y5, 2, "%")} / ${fmt(boe.y10, 2, "%")}`} sub={boeDate} seriesId="GLOBAL:YIELD_10Y_UK" onOpen={openSeriesProvenance} />
                      <ClickTile label="Gilt 20Y" value={fmt(boe.y20, 2, "%")} sub={boeDate} seriesId="GLOBAL:YIELD_20Y_UK" onOpen={openSeriesProvenance} />
                    </div>
                  </div>
                )}

                {(jgb || boj) && (
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                    <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                      <span>Japan MoF JGB & BoJ</span>
                      <span className="text-[var(--ink-muted)]">{jpDate}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClickTile label="BoJ Call / Disc" value={`${fmt(boj?.call_rate, 2, "%")} / ${fmt(boj?.discount_rate, 2, "%")}`} sub={(boj?.ts ?? jpDate).slice(0, 10)} seriesId="MOF_BOJ:BOJ_CALL_RATE" onOpen={openSeriesProvenance} />
                      <ClickTile label="BoJ Mon. Base" value={isNum(boj?.monetary_base_tril_jpy) ? `¥${boj?.monetary_base_tril_jpy.toFixed(1)}T` : "—"} sub={`YoY ${fmtSigned(boj?.monetary_base_yoy, 1, "%")} · ${(boj?.ts ?? jpDate).slice(0, 10)}`} seriesId="MOF_BOJ:BOJ_MONETARY_BASE_YOY" tone={isNum(boj?.monetary_base_yoy) && boj.monetary_base_yoy < 0 ? "warn" : "neutral"} onOpen={openSeriesProvenance} />
                      <ClickTile label="JGB 5Y / 10Y" value={`${fmt(jgb?.y5, 2, "%")} / ${fmt(jgb?.y10, 2, "%")}`} sub={(jgb?.ts ?? jpDate).slice(0, 10)} seriesId="GLOBAL:YIELD_10Y_JP" onOpen={openSeriesProvenance} />
                      <ClickTile label="JGB 20Y / 30Y" value={`${fmt(jgb?.y20, 2, "%")} / ${fmt(jgb?.y30, 2, "%")}`} sub={(jgb?.ts ?? jpDate).slice(0, 10)} seriesId="GLOBAL:YIELD_30Y_JP" onOpen={openSeriesProvenance} />
                    </div>
                  </div>
                )}

                {cbByBank &&
                  (
                    [
                      { code: "FED", title: "US Federal Reserve", polSid: "FRED:DFF", y2Sid: "FRED:DGS2", y10Sid: "FRED:DGS10" },
                      { code: "BOC", title: "Bank of Canada (GoC)", polSid: "BOC:TARGET_RATE", y2Sid: "BOC:GOC_2Y", y10Sid: "BOC:GOC_10Y" },
                      { code: "RBA", title: "Reserve Bank of Australia", polSid: "RBA:FIRMMCRTD", y2Sid: "RBA:ACGB_2Y", y10Sid: "RBA:ACGB_10Y" },
                      { code: "SNB", title: "Swiss National Bank", polSid: "SNB:SARON_ON", y2Sid: "SNB:CONFED_2Y", y10Sid: "SNB:CONFED_10Y" },
                      { code: "RBNZ", title: "Reserve Bank of NZ", polSid: "GLOBAL:POLICY_RBNZ", y2Sid: "RBNZ:NZGB_2Y", y10Sid: "RBNZ:NZGB_10Y" }
                    ] as const
                  ).map((cfg) => {
                    const row = cbByBank[cfg.code]
                    if (!row) return null
                    return (
                      <div key={cfg.code} className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                        <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                          <span>{cfg.title}</span>
                          <span className="text-[var(--ink-muted)]">{row.currency} · {cbDate}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <ClickTile label="Policy Rate" value={fmt(row.policy_rate, 2, "%")} sub={`Real ${fmtSigned(row.real_policy_rate, 1, "%")} · ${cbDate}`} seriesId={cfg.polSid} onOpen={openSeriesProvenance} />
                          <ClickTile label="Implied Path" value={fmtSigned(row.implied_rate_path_bp, 0, " bp")} sub={`${humanizeMethodOrSource(row.pricing_stance)} · ${cbDate}`} seriesId={cfg.y2Sid} onOpen={openSeriesProvenance} />
                          <ClickTile label="2Y / 10Y Yield" value={`${fmt(row.y2_yield, 2, "%")} / ${fmt(row.y10_yield, 2, "%")}`} sub={cbDate} seriesId={cfg.y10Sid} onOpen={openSeriesProvenance} />
                          <ClickTile label="2s10s / Core CPI" value={`${fmtSigned(row.slope_2s10s_bp, 0, " bp")} · ${fmt(row.core_inflation_yoy, 1, "%")}`} sub={cbDate} seriesId={cfg.y10Sid} onOpen={openSeriesProvenance} />
                        </div>
                      </div>
                    )
                  })}

                {bis && isNum(bis.policy_pboc) && (
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                    <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                      <span>People&apos;s Bank of China (PBoC)</span>
                      <span className="text-[var(--ink-muted)]">CNY · {rootDate}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClickTile label="PBoC Policy Rate" value={fmt(bis.policy_pboc, 2, "%")} sub={rootDate} seriesId="GLOBAL:POLICY_PBOC" onOpen={openSeriesProvenance} />
                      <ClickTile label="CN 10Y Bond" value={isNum(cn10y) ? fmt(cn10y, 3, "%") : isId ? "Klik Audit" : "Inspect"} sub={`EODHD:GBOND_CN10Y · ${rootDate}`} seriesId="EODHD:GBOND_CN10Y" onOpen={openSeriesProvenance} />
                      <ClickTile label="BIS REER China" value={fmt(bis.reer_cn, 1)} sub={rootDate} seriesId="GLOBAL:BIS_REER_CN" onOpen={openSeriesProvenance} />
                      <ClickTile label="CN Credit Gap" value={fmtSigned(bis.credit_gap_cn, 1, " pp")} sub={rootDate} seriesId="GLOBAL:BIS_CREDIT_GAP_CN" onOpen={openSeriesProvenance} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {tab === "flows_reserves" && (!hasFlows ? (
            <div className="hairline-subtle flex h-24 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Data arus MoF/TIC/IMF belum tersedia." : "MoF/TIC/IMF flow snapshot not yet populated."}
            </div>
          ) : (
            <div className="space-y-4">
              {mofFlows && (
                <div className="space-y-1.5">
                  <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    <span>{isId ? "Arus Sekuritas Mingguan Jepang (MoF · ¥B)" : "Japan MoF Weekly Cross-Border Securities Flows (¥B)"}</span>
                    <span>{(mofFlows.ts ?? "—").slice(0, 10)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <ClickTile label="JP Outward Bonds" value={formatMofYenBillions(mofFlows.outward_bonds_100m_jpy)} sub={mofDate} seriesId="MOF_BOJ:JP_OUTWARD_BONDS" tone={mofOutwardTone(mofFlows.outward_bonds_100m_jpy)} onOpen={openSeriesProvenance} />
                    <ClickTile label="JP Outward Equities" value={formatMofYenBillions(mofFlows.outward_equities_100m_jpy)} sub={mofDate} seriesId="MOF_BOJ:JP_OUTWARD_EQUITIES" tone={mofOutwardTone(mofFlows.outward_equities_100m_jpy)} onOpen={openSeriesProvenance} />
                    <ClickTile label="JP Outward Total" value={formatMofYenBillions(mofFlows.outward_total_100m_jpy)} sub={mofDate} seriesId="MOF_BOJ:JP_OUTWARD_TOTAL" tone={mofOutwardTone(mofFlows.outward_total_100m_jpy)} onOpen={openSeriesProvenance} />
                    <ClickTile label="Foreign -> JP Bonds" value={formatMofYenBillions(mofFlows.inward_bonds_100m_jpy)} sub={mofDate} seriesId="MOF_BOJ:JP_INWARD_BONDS" tone={mofInwardTone(mofFlows.inward_bonds_100m_jpy)} onOpen={openSeriesProvenance} />
                    <ClickTile label="Foreign -> JP Equities" value={formatMofYenBillions(mofFlows.inward_equities_100m_jpy)} sub={mofDate} seriesId="MOF_BOJ:JP_INWARD_EQUITIES" tone={mofInwardTone(mofFlows.inward_equities_100m_jpy)} onOpen={openSeriesProvenance} />
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {isId
                      ? "Arah Arus JPY: Outward − = Jual Bersih Asing → Inflow/Bullish JPY · Outward + = Beli Bersih Asing → Outflow JPY · Inward + = Asing Beli JP → Inflow JPY"
                      : "JPY Flow Sign: Outward − = Net Sell Foreign → JPY Inflow/Bullish · Outward + = Net Buy Foreign → JPY Outflow · Inward + = Foreign Buy JP → JPY Inflow"}
                  </div>
                </div>
              )}

              {tic && (
                <div className="space-y-1.5">
                  <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    <span>{isId ? "US Treasury TIC · Kepemilikan Asing ($B) & Arus Resmi vs Swasta" : "US Treasury TIC · Foreign Holdings ($B) & Official vs Private Net Flows"}</span>
                    <span>{(tic.as_of ?? "—").slice(0, 10)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    <ClickTile label="Total Foreign UST" value={formatUsdBillions(tic.holdings_total_b, 0)} sub={ticDate} seriesId="TIC:UST_HOLDINGS_TOTAL" onOpen={openSeriesProvenance} />
                    <ClickTile label="Japan Holdings" value={formatUsdBillions(tic.holdings_japan_b, 1)} sub={ticDate} seriesId="TIC:UST_HOLDINGS_JAPAN" onOpen={openSeriesProvenance} />
                    <ClickTile label="China Holdings" value={formatUsdBillions(tic.holdings_china_b, 1)} sub={ticDate} seriesId="TIC:UST_HOLDINGS_CHINA" onOpen={openSeriesProvenance} />
                    <ClickTile label="UK Holdings" value={formatUsdBillions(tic.holdings_uk_b, 1)} sub={ticDate} seriesId="TIC:UST_HOLDINGS_UK" onOpen={openSeriesProvenance} />
                    <ClickTile label="Net Official Flow" value={fmtSignedUsdBFromM(tic.net_official_m)} sub={ticDate} seriesId="TIC:UST_NET_OFFICIAL" tone={isNum(tic.net_official_m) && tic.net_official_m !== 0 ? (tic.net_official_m > 0 ? "profit" : "loss") : "neutral"} onOpen={openSeriesProvenance} />
                    <ClickTile label="Net Private Flow" value={fmtSignedUsdBFromM(tic.net_private_m)} sub={ticDate} seriesId="TIC:UST_NET_PRIVATE" tone={isNum(tic.net_private_m) && tic.net_private_m !== 0 ? (tic.net_private_m > 0 ? "profit" : "loss") : "neutral"} onOpen={openSeriesProvenance} />
                  </div>
                </div>
              )}

              {(cofer || goldReserves.length > 0) && (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  {cofer && (
                    <div className="space-y-1.5 lg:col-span-5">
                      <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        IMF COFER FX Reserve Shares ({(cofer.as_of ?? "—").slice(0, 10)})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        <ClickTile label="USD Share" value={fmt(cofer.usd_pct, 2, "%")} sub={coferDate} seriesId="IMF:COFER_USD_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="EUR Share" value={fmt(cofer.eur_pct, 2, "%")} sub={coferDate} seriesId="IMF:COFER_EUR_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="JPY Share" value={fmt(cofer.jpy_pct, 2, "%")} sub={coferDate} seriesId="IMF:COFER_JPY_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="GBP Share" value={fmt(cofer.gbp_pct, 2, "%")} sub={coferDate} seriesId="IMF:COFER_GBP_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="CNY Share" value={fmt(cofer.cny_pct, 2, "%")} sub={coferDate} seriesId="IMF:COFER_CNY_SHARE" onOpen={openSeriesProvenance} />
                      </div>
                      {cofer.imputation_note && (
                        <div className="rounded-[3px] border border-border/70 bg-secondary/40 px-2 py-1 text-[10px] text-[var(--ink-muted)]">
                          {cofer.imputation_note}
                        </div>
                      )}
                    </div>
                  )}

                  {goldReserves.length > 0 && (
                    <div className="space-y-1.5 lg:col-span-7">
                      <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? "IMF IRFCL Cadangan Emas Bank Sentral" : "IMF IRFCL Central Bank Gold Reserves"}
                      </div>
                      <div className="max-w-full overflow-x-auto rounded-[4px] border border-border">
                        <table className="w-full min-w-[480px] text-left text-xs">
                          <thead>
                            <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                              <th className="px-2 py-1">{isId ? "Negara" : "Country"}</th>
                              <th className="px-2 py-1 text-right">Tonnes</th>
                              <th className="px-2 py-1 text-right">Gold $B</th>
                              <th className="px-2 py-1 text-right">Gold %</th>
                              <th className="px-2 py-1">{isId ? "Valuasi" : "Basis"}</th>
                              <th className="px-2 py-1 text-right">{isId ? "Tgl" : "Date"}</th>
                            </tr>
                          </thead>
                          <tbody className="font-mono-num divide-y divide-border/60">
                            {goldReserves.map((g) => {
                              const basis = g.valuation_basis ?? "MTM"
                              const nonMtm = basis !== "MTM" && isNum(g.gold_share_mtm_pct)
                              const tip = isNum(g.implied_usd_per_oz)
                                ? `Implied $${Math.round(g.implied_usd_per_oz).toLocaleString("en-US")}/oz`
                                : undefined
                              return (
                                <tr
                                  key={g.country}
                                  tabIndex={0}
                                  title={tip}
                                  onClick={() => openSeriesProvenance(`IMF:IRFCL_GOLD_TONNES_${g.country.toUpperCase()}`)}
                                  onKeyDown={(e) => onRowKey(e, () => openSeriesProvenance(`IMF:IRFCL_GOLD_TONNES_${g.country.toUpperCase()}`))}
                                  className="cursor-pointer hover:bg-secondary/50 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                                >
                                  <td className="px-2 py-1 font-semibold text-[var(--accent-phi)]">{g.country}</td>
                                  <td className="px-2 py-1 text-right">{fmt(g.gold_tonnes, 1, "t")}</td>
                                  <td className="px-2 py-1 text-right">{formatUsdBillions(g.gold_usd_bn, 1)}</td>
                                  <td className="px-2 py-1 text-right">
                                    <span>{fmt(g.gold_share_pct, 1, "%")}</span>
                                    {nonMtm && (
                                      <span className="ml-1 text-[9px] text-[var(--semantic-warn)]">
                                        (MTM ~{g.gold_share_mtm_pct.toFixed(1)}%)
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-2 py-1">
                                    <Badge variant={basisVariant(basis)}>{basisLabel(basis)}</Badge>
                                  </td>
                                  <td className="px-2 py-1 text-right text-[10px] text-[var(--ink-muted)]">{(g.ts ?? "—").slice(0, 10)}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {isId
                          ? "Valuasi MTM dinormalisasi dengan median harga emas bulan pelaporan IMF yang sama (membedakan RBI 90% India & HIST COST Singapura dari MTM penuh)."
                          : "Same-month peer-median MTM anchor separates India's RBI 90% valuation rule and Singapore's historical cost from full MTM reporters."}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {tab === "bis_macro" && (!bis ? (
            <div className="hairline-subtle flex h-24 items-center justify-center text-xs text-[var(--ink-muted)]">
              {isId ? "Data BIS GLI/REER/DSR belum tersedia." : "BIS GLI/REER/DSR snapshot not yet populated."}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              <ClickTile label="BIS GLI USD" value={isNum(bis.gli_usd_tril) ? `$${bis.gli_usd_tril.toFixed(2)}T` : "—"} sub={rootDate} seriesId="GLOBAL:BIS_GLI_USD" onOpen={openSeriesProvenance} />
              <ClickTile label="REER US / EU" value={`${fmt(bis.reer_us, 1)} / ${fmt(bis.reer_eu, 1)}`} sub={rootDate} seriesId="GLOBAL:BIS_REER_US" onOpen={openSeriesProvenance} />
              <ClickTile label="REER JP / CN" value={`${fmt(bis.reer_jp, 1)} / ${fmt(bis.reer_cn, 1)}`} sub={rootDate} seriesId="GLOBAL:BIS_REER_JP" onOpen={openSeriesProvenance} />
              <ClickTile label="Credit Gap CN / EU" value={`${fmtSigned(bis.credit_gap_cn, 1)} / ${fmtSigned(bis.credit_gap_eu, 1)}`} sub={`JP ${fmtSigned(bis.credit_gap_jp, 1)} · ${rootDate}`} seriesId="GLOBAL:BIS_CREDIT_GAP_CN" tone={bisStressTone(bis.credit_gap_cn, bis.credit_gap_eu, bis.credit_gap_jp, 10, 5)} onOpen={openSeriesProvenance} />
              <ClickTile label="BIS DSR US / CN" value={`${fmt(bis.dsr_us, 1, "%")} / ${fmt(bis.dsr_cn, 1, "%")}`} sub={rootDate} seriesId="GLOBAL:BIS_DSR_US" tone={bisStressTone(bis.dsr_us, bis.dsr_cn, null, 15, 12)} onOpen={openSeriesProvenance} />
              <ClickTile label="RBA Policy" value={fmt(bis.policy_rba, 2, "%")} sub={rootDate} seriesId="GLOBAL:POLICY_RBA" onOpen={openSeriesProvenance} />
              <ClickTile label="BoC Policy" value={fmt(bis.policy_boc, 2, "%")} sub={rootDate} seriesId="GLOBAL:POLICY_BOC" onOpen={openSeriesProvenance} />
              <ClickTile label="SNB Policy" value={fmt(bis.policy_snb, 2, "%")} sub={rootDate} seriesId="GLOBAL:POLICY_SNB" onOpen={openSeriesProvenance} />
              <ClickTile label="PBoC Policy" value={fmt(bis.policy_pboc, 2, "%")} sub={rootDate} seriesId="GLOBAL:POLICY_PBOC" onOpen={openSeriesProvenance} />
            </div>
          ))}
        </div>
      )}
    </FunnelPanel>
  )
}
