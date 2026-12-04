import { useMemo, useState } from "react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095GlobalFxFlowsBundle } from "@/lib/api"
import { buildMultiFxXccyReceipt } from "@/lib/auditReceipts"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

interface MacroI095GlobalFxCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly focus: "rates" | "global"
}

type GlobalFxTab = "xccy_curves" | "flows_reserves" | "bis_macro"

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function fmt(v: number | null | undefined, digits = 2, suffix = ""): string {
  return isNum(v) ? `${v.toFixed(digits)}${suffix}` : "—"
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

function fmtSignedUsdBFromM(v: number | null | undefined): string {
  return isNum(v) ? `${v >= 0 ? "+" : "-"}$${Math.abs(v / 1000).toFixed(1)}B` : "—"
}

function stateVariant(state: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").toUpperCase()
  if (s.includes("SCARCE") || s.includes("STRESS") || s.includes("CRISIS")) return "loss"
  if (s.includes("TIGHT") || s.includes("WATCH") || s.includes("DEGRADED")) return "warn"
  if (s.includes("NORMAL") || s.includes("ABUNDANT") || s.includes("OK")) return "profit"
  return "outline"
}

function ClickTile({
  label,
  value,
  sub,
  seriesId,
  tone,
  onOpen
}: {
  readonly label: string
  readonly value: string
  readonly sub?: string | null
  readonly seriesId?: string
  readonly tone?: "profit" | "loss" | "warn" | "neutral"
  readonly onOpen: (sid: string) => void
}) {
  const color =
    tone === "profit"
      ? "var(--semantic-profit)"
      : tone === "loss"
        ? "var(--semantic-loss)"
        : tone === "warn"
          ? "var(--semantic-warn)"
          : "var(--ink-primary)"
  return (
    <button
      type="button"
      onClick={() => {
        if (seriesId) onOpen(seriesId)
      }}
      disabled={!seriesId}
      className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default disabled:hover:border-border"
    >
      <div className="truncate font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
        {label}
      </div>
      <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color }}>
        {value}
      </div>
      <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)]">
        {sub ?? seriesId ?? "—"}
      </div>
    </button>
  )
}

export function MacroI095GlobalFxCard({
  isId,
  deepBundles,
  asOfUtc,
  focus
}: MacroI095GlobalFxCardProps) {
  const { openSeriesProvenance } = useTerminal()
  const [tab, setTab] = useState<GlobalFxTab>(
    focus === "global" ? "flows_reserves" : "xccy_curves"
  )

  const data = (deepBundles?.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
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
  const xccyPairs = xccy?.pairs ?? []

  const xccyReceipt = useMemo(
    () => buildMultiFxXccyReceipt(xccy, data?.as_of ?? asOfUtc ?? "—"),
    [xccy, data?.as_of, asOfUtc]
  )

  const hasCurves = Boolean(ecb || boe || jgb || boj || xccyPairs.length > 0)
  const hasFlows = Boolean(mofFlows || tic || cofer || goldReserves.length > 0)
  const hasContent = hasCurves || hasFlows || Boolean(bis)

  return (
    <FunnelPanel
      title={
        isId
          ? "Arus Modal Global, Kurva ECB/BoE/JGB, XCCY Multi-FX, TIC & Cadangan IMF"
          : "Global Capital Flows, ECB/BoE/JGB Curves, Multi-FX XCCY, TIC & IMF Reserves"
      }
      stage="LOCAL"
      glossaryKey={focus === "global" ? "mof_jp_weekly_flows" : "imf_cofer_irfcl"}
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Menggabungkan kurva resmi ECB/BoE/MoF JGB, struktur term basis XCCY 3M vs 1Y lintas G4, arus obligasi mingguan Jepang (MoF), pembelian US Treasury asing (TIC), serta cadangan devisa COFER & emas bank sentral IMF."
          : "Combines official ECB/BoE/MoF JGB yield curves, multi-FX 3M vs 1Y CIP cross-currency basis term structure, Japan MoF weekly cross-border bond flows, US Treasury TIC official vs private flows, and IMF COFER/IRFCL central bank gold reserves."
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1">
            {(
              [
                { id: "xccy_curves", labelId: "XCCY & Kurva", labelEn: "XCCY & Curves" },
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
              {isId ? "Data kurva & XCCY belum tersedia." : "Curve & XCCY snapshot not yet populated."}
            </div>
          ) : (
            <div className="space-y-4">
              {xccyPairs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    <span>{isId ? "Struktur Term Cross-Currency Basis Multi-FX (3M vs 1Y · bp)" : "Multi-FX Cross-Currency Basis Term Structure (3M vs 1Y · bp)"}</span>
                    <span>{(xccy?.as_of ?? "—").slice(0, 10)}</span>
                  </div>
                  <div className="overflow-x-auto rounded-[4px] border border-border">
                    <table className="w-full text-left text-xs">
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
                        {xccyPairs.map((p) => (
                          <tr key={p.pair}>
                            <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">{p.pair}</td>
                            <td className="px-2 py-1.5 text-right font-semibold" style={{ color: !isNum(p.front_3m_bp) ? "var(--ink-muted)" : p.front_3m_bp <= -20 ? "var(--semantic-loss)" : "var(--ink-primary)" }}>
                              {fmtSigned(p.front_3m_bp, 1, " bp")}
                            </td>
                            <td className="px-2 py-1.5 text-right">{fmtSigned(p.tenor_1y_bp, 1, " bp")}</td>
                            <td className="px-2 py-1.5 text-right">{fmtSigned(p.slope_1y_3m_bp, 1, " bp")}</td>
                            <td className="px-2 py-1.5"><Badge variant={stateVariant(p.state ?? p.status)}>{p.state ?? p.status}</Badge></td>
                            <td className="px-2 py-1.5 text-[10px] text-[var(--ink-muted)]">{p.rate_source ?? p.status}</td>
                          </tr>
                        ))}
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
                      <ClickTile label="Excess Liq" value={isNum(ecb.excess_liq_eur_b) ? `€${(ecb.excess_liq_eur_b / 1000).toFixed(2)}T` : "—"} seriesId="ECB:EXCESS_LIQ" onOpen={openSeriesProvenance} />
                      <ClickTile label="BTP−Bund" value={fmtSigned(ecb.btp_bund_bp, 0, " bp")} sub={`BTP ${fmt(ecb.btp_10y, 2, "%")} · Bund ${fmt(ecb.bund_10y, 2, "%")}`} seriesId="ECB:BTP_10Y" tone={isNum(ecb.btp_bund_bp) && ecb.btp_bund_bp >= 175 ? "loss" : "profit"} onOpen={openSeriesProvenance} />
                      <ClickTile label="AAA 2Y / 10Y" value={`${fmt(ecb.yc_2y_aaa, 2, "%")} / ${fmt(ecb.yc_10y_aaa, 2, "%")}`} seriesId="ECB:YC_10Y_AAA" onOpen={openSeriesProvenance} />
                      <ClickTile label="M3 / HICP Core" value={`${fmt(ecb.m3_yoy, 1, "%")} / ${fmt(ecb.hicp_core_yoy, 1, "%")}`} sub={`HICP ${fmt(ecb.hicp_yoy, 1, "%")}`} seriesId="ECB:HICP_CORE_YOY" onOpen={openSeriesProvenance} />
                    </div>
                  </div>
                )}

                {boe && (
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                    <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                      <span>BoE IADB Gilt Curve</span>
                      <span className="text-[var(--ink-muted)]">{(boe.ts ?? "—").slice(0, 10)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClickTile label="SONIA" value={fmt(boe.sonia, 2, "%")} seriesId="GLOBAL:SONIA" onOpen={openSeriesProvenance} />
                      <ClickTile label="UK 10Y Real" value={fmt(boe.real_10y, 2, "%")} seriesId="GLOBAL:REAL_10Y_UK" onOpen={openSeriesProvenance} />
                      <ClickTile label="Gilt 5Y / 10Y" value={`${fmt(boe.y5, 2, "%")} / ${fmt(boe.y10, 2, "%")}`} seriesId="GLOBAL:YIELD_10Y_UK" onOpen={openSeriesProvenance} />
                      <ClickTile label="Gilt 20Y" value={fmt(boe.y20, 2, "%")} seriesId="GLOBAL:YIELD_20Y_UK" onOpen={openSeriesProvenance} />
                    </div>
                  </div>
                )}

                {(jgb || boj) && (
                  <div className="space-y-1.5 rounded-[4px] border border-border bg-secondary/40 p-2.5">
                    <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-foreground uppercase">
                      <span>Japan MoF JGB & BoJ</span>
                      <span className="text-[var(--ink-muted)]">{(jgb?.ts ?? boj?.ts ?? "—").slice(0, 10)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ClickTile label="BoJ Call / Disc" value={`${fmt(boj?.call_rate, 2, "%")} / ${fmt(boj?.discount_rate, 2, "%")}`} seriesId="MOF_BOJ:BOJ_CALL_RATE" onOpen={openSeriesProvenance} />
                      <ClickTile label="BoJ Mon. Base" value={isNum(boj?.monetary_base_tril_jpy) ? `¥${boj?.monetary_base_tril_jpy.toFixed(0)}T` : "—"} sub={`YoY ${fmtSigned(boj?.monetary_base_yoy, 1, "%")}`} seriesId="MOF_BOJ:BOJ_MONETARY_BASE_YOY" tone={isNum(boj?.monetary_base_yoy) && boj.monetary_base_yoy < 0 ? "warn" : "neutral"} onOpen={openSeriesProvenance} />
                      <ClickTile label="JGB 5Y / 10Y" value={`${fmt(jgb?.y5, 2, "%")} / ${fmt(jgb?.y10, 2, "%")}`} seriesId="GLOBAL:YIELD_10Y_JP" onOpen={openSeriesProvenance} />
                      <ClickTile label="JGB 20Y / 30Y" value={`${fmt(jgb?.y20, 2, "%")} / ${fmt(jgb?.y30, 2, "%")}`} seriesId="GLOBAL:YIELD_30Y_JP" onOpen={openSeriesProvenance} />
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
                  <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    <span>{isId ? "Arus Sekuritas Mingguan Jepang (MoF · ¥100M, + = Beli Bersih)" : "Japan MoF Weekly Cross-Border Securities Flows (¥100M, + = Net Acquisition)"}</span>
                    <span>{(mofFlows.ts ?? "—").slice(0, 10)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <ClickTile label="JP Outward Bonds" value={fmtSigned(mofFlows.outward_bonds_100m_jpy, 0)} sub="MOF_BOJ:JP_OUTWARD_BONDS" seriesId="MOF_BOJ:JP_OUTWARD_BONDS" tone={isNum(mofFlows.outward_bonds_100m_jpy) ? (mofFlows.outward_bonds_100m_jpy >= 0 ? "profit" : "loss") : "neutral"} onOpen={openSeriesProvenance} />
                    <ClickTile label="JP Outward Equities" value={fmtSigned(mofFlows.outward_equities_100m_jpy, 0)} sub="MOF_BOJ:JP_OUTWARD_EQUITIES" seriesId="MOF_BOJ:JP_OUTWARD_EQUITIES" tone={isNum(mofFlows.outward_equities_100m_jpy) ? (mofFlows.outward_equities_100m_jpy >= 0 ? "profit" : "loss") : "neutral"} onOpen={openSeriesProvenance} />
                    <ClickTile label="JP Outward Total" value={fmtSigned(mofFlows.outward_total_100m_jpy, 0)} seriesId="MOF_BOJ:JP_OUTWARD_TOTAL" onOpen={openSeriesProvenance} />
                    <ClickTile label="Foreign -> JP Bonds" value={fmtSigned(mofFlows.inward_bonds_100m_jpy, 0)} seriesId="MOF_BOJ:JP_INWARD_BONDS" onOpen={openSeriesProvenance} />
                    <ClickTile label="Foreign -> JP Equities" value={fmtSigned(mofFlows.inward_equities_100m_jpy, 0)} seriesId="MOF_BOJ:JP_INWARD_EQUITIES" onOpen={openSeriesProvenance} />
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
                    <ClickTile label="Total Foreign UST" value={isNum(tic.holdings_total_b) ? `$${tic.holdings_total_b.toFixed(0)}B` : "—"} seriesId="TIC:UST_HOLDINGS_TOTAL" onOpen={openSeriesProvenance} />
                    <ClickTile label="Japan Holdings" value={isNum(tic.holdings_japan_b) ? `$${tic.holdings_japan_b.toFixed(1)}B` : "—"} seriesId="TIC:UST_HOLDINGS_JAPAN" onOpen={openSeriesProvenance} />
                    <ClickTile label="China Holdings" value={isNum(tic.holdings_china_b) ? `$${tic.holdings_china_b.toFixed(1)}B` : "—"} seriesId="TIC:UST_HOLDINGS_CHINA" onOpen={openSeriesProvenance} />
                    <ClickTile label="UK Holdings" value={isNum(tic.holdings_uk_b) ? `$${tic.holdings_uk_b.toFixed(1)}B` : "—"} seriesId="TIC:UST_HOLDINGS_UK" onOpen={openSeriesProvenance} />
                    <ClickTile label="Net Official Flow" value={fmtSignedUsdBFromM(tic.net_official_m)} seriesId="TIC:UST_NET_OFFICIAL" tone={isNum(tic.net_official_m) ? (tic.net_official_m >= 0 ? "profit" : "loss") : "neutral"} onOpen={openSeriesProvenance} />
                    <ClickTile label="Net Private Flow" value={fmtSignedUsdBFromM(tic.net_private_m)} seriesId="TIC:UST_NET_PRIVATE" tone={isNum(tic.net_private_m) ? (tic.net_private_m >= 0 ? "profit" : "loss") : "neutral"} onOpen={openSeriesProvenance} />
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
                        <ClickTile label="USD Share" value={fmt(cofer.usd_pct, 2, "%")} seriesId="IMF:COFER_USD_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="EUR Share" value={fmt(cofer.eur_pct, 2, "%")} seriesId="IMF:COFER_EUR_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="JPY Share" value={fmt(cofer.jpy_pct, 2, "%")} seriesId="IMF:COFER_JPY_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="GBP Share" value={fmt(cofer.gbp_pct, 2, "%")} seriesId="IMF:COFER_GBP_SHARE" onOpen={openSeriesProvenance} />
                        <ClickTile label="CNY Share" value={fmt(cofer.cny_pct, 2, "%")} seriesId="IMF:COFER_CNY_SHARE" onOpen={openSeriesProvenance} />
                      </div>
                    </div>
                  )}

                  {goldReserves.length > 0 && (
                    <div className="space-y-1.5 lg:col-span-7">
                      <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? "IMF IRFCL Cadangan Emas Bank Sentral" : "IMF IRFCL Central Bank Gold Reserves"}
                      </div>
                      <div className="overflow-x-auto rounded-[4px] border border-border">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                              <th className="px-2 py-1">{isId ? "Negara" : "Country"}</th>
                              <th className="px-2 py-1 text-right">Tonnes</th>
                              <th className="px-2 py-1 text-right">Gold $B</th>
                              <th className="px-2 py-1 text-right">Gold %</th>
                              <th className="px-2 py-1 text-right">{isId ? "Tgl" : "Date"}</th>
                            </tr>
                          </thead>
                          <tbody className="font-mono-num divide-y divide-border/60">
                            {goldReserves.map((g) => (
                              <tr key={g.country} onClick={() => openSeriesProvenance(`IMF:IRFCL_GOLD_TONNES_${g.country.toUpperCase()}`)} className="cursor-pointer hover:bg-secondary/50">
                                <td className="px-2 py-1 font-semibold text-[var(--accent-phi)]">{g.country}</td>
                                <td className="px-2 py-1 text-right">{fmt(g.gold_tonnes, 1, "t")}</td>
                                <td className="px-2 py-1 text-right">{isNum(g.gold_usd_bn) ? `$${g.gold_usd_bn.toFixed(1)}B` : "—"}</td>
                                <td className="px-2 py-1 text-right">{fmt(g.gold_share_pct, 1, "%")}</td>
                                <td className="px-2 py-1 text-right text-[10px] text-[var(--ink-muted)]">{(g.ts ?? "—").slice(0, 10)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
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
              <ClickTile label="BIS GLI USD" value={isNum(bis.gli_usd_tril) ? `$${bis.gli_usd_tril.toFixed(2)}T` : "—"} seriesId="GLOBAL:BIS_GLI_USD" onOpen={openSeriesProvenance} />
              <ClickTile label="REER US / EU" value={`${fmt(bis.reer_us, 1)} / ${fmt(bis.reer_eu, 1)}`} seriesId="GLOBAL:BIS_REER_US" onOpen={openSeriesProvenance} />
              <ClickTile label="REER JP / CN" value={`${fmt(bis.reer_jp, 1)} / ${fmt(bis.reer_cn, 1)}`} seriesId="GLOBAL:BIS_REER_JP" onOpen={openSeriesProvenance} />
              <ClickTile label="Credit Gap CN / EU" value={`${fmtSigned(bis.credit_gap_cn, 1)} / ${fmtSigned(bis.credit_gap_eu, 1)}`} sub={`JP ${fmtSigned(bis.credit_gap_jp, 1)}`} seriesId="GLOBAL:BIS_CREDIT_GAP_CN" onOpen={openSeriesProvenance} />
              <ClickTile label="BIS DSR US / CN" value={`${fmt(bis.dsr_us, 1, "%")} / ${fmt(bis.dsr_cn, 1, "%")}`} seriesId="GLOBAL:BIS_DSR_US" onOpen={openSeriesProvenance} />
              <ClickTile label="RBA Policy" value={fmt(bis.policy_rba, 2, "%")} seriesId="GLOBAL:POLICY_RBA" onOpen={openSeriesProvenance} />
              <ClickTile label="BoC Policy" value={fmt(bis.policy_boc, 2, "%")} seriesId="GLOBAL:POLICY_BOC" onOpen={openSeriesProvenance} />
              <ClickTile label="SNB Policy" value={fmt(bis.policy_snb, 2, "%")} seriesId="GLOBAL:POLICY_SNB" onOpen={openSeriesProvenance} />
              <ClickTile label="PBoC Policy" value={fmt(bis.policy_pboc, 2, "%")} seriesId="GLOBAL:POLICY_PBOC" onOpen={openSeriesProvenance} />
            </div>
          ))}
        </div>
      )}
    </FunnelPanel>
  )
}
