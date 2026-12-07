import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import {
  fmtFixed,
  fmtSigned,
  humanizeCode,
  isNum,
  type ForwardErpPayload,
  type SectorEpsRevisionsPayload,
  type SellsideConsensusPayload
} from "../macro/useMacroExpansionData"

function toneColor(v: number | null | undefined): string {
  if (!isNum(v) || v === 0) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function stateBadge(state: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").toUpperCase()
  if (s.includes("ATTRACT") || s.includes("UPGRADE") || s.includes("HIGH_UPSIDE") || s.includes("CONSTRUCTIVE")) {
    return "profit"
  }
  if (s.includes("COMPRESS") || s.includes("DOWNGRADE") || s.includes("EXTENDED") || s.includes("CAUTIOUS")) {
    return "loss"
  }
  if (s.includes("CROWDED") || s.includes("MIXED") || s.includes("MODERATE")) return "warn"
  return "outline"
}

function stateToneColor(state: string | null | undefined, fallbackVal: number | null | undefined): string {
  if (state) {
    const v = stateBadge(state)
    if (v === "profit") return "var(--semantic-profit)"
    if (v === "loss") return "var(--semantic-loss)"
    if (v === "warn") return "var(--semantic-warn)"
    return "var(--ink-secondary)"
  }
  return toneColor(fallbackVal)
}

interface FlowI101EquitySectionProps {
  readonly isId: boolean
  readonly forwardErp: ForwardErpPayload | null | undefined
  readonly sellside: SellsideConsensusPayload | null | undefined
  readonly sectorRev: SectorEpsRevisionsPayload | null | undefined
  readonly asOfUtc?: string | null
  readonly isLoading: boolean
}

export function FlowI101EquitySection({
  isId,
  forwardErp,
  sellside,
  sectorRev,
  asOfUtc,
  isLoading
}: FlowI101EquitySectionProps) {
  const { openSeriesProvenance } = useTerminal()

  const sectors = sectorRev?.sectors ?? []
  const topUpside = sellside?.topUpside ?? []
  const bottomUpside = sellside?.bottomUpside ?? []
  const hasAny = Boolean(
    isNum(forwardErp?.forwardNtmPe) ||
      isNum(forwardErp?.erpVs10yPct) ||
      isNum(sellside?.upgradeDiffusionPct) ||
      isNum(sellside?.impliedUpsidePct) ||
      sectors.length > 0
  )

  const buyPct = isNum(sellside?.buySharePct) ? Math.max(0, Math.min(100, sellside.buySharePct)) : 0
  const holdPct = isNum(sellside?.holdSharePct) ? Math.max(0, Math.min(100, sellside.holdSharePct)) : 0
  const sellPct = isNum(sellside?.sellSharePct) ? Math.max(0, Math.min(100, sellside.sellSharePct)) : 0

  return (
    <FunnelPanel
      title={
        isId
          ? "Valuasi Forward Top-50 (NTM P/E & ERP), Konsensus Analis & Revisi EPS 11 Sektor"
          : "Top-50 Forward NTM P/E & ERP, Sell-Side Consensus & 11-Sector EPS Revisions"
      }
      stage="MAIN"
      glossaryKey="corporate_macro_cycle"
      asOfUtc={forwardErp?.asOf ?? sectorRev?.asOf ?? sellside?.asOf ?? asOfUtc}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          {forwardErp?.state && (
            <Badge variant={stateBadge(forwardErp.state)}>
              ERP {humanizeCode(forwardErp.state)}
            </Badge>
          )}
          {sectorRev?.state && (
            <Badge variant={stateBadge(sectorRev.state)}>
              EPS {humanizeCode(sectorRev.state)}
            </Badge>
          )}
        </div>
      }
      beginnerSummary={
        isId
          ? "Panel ini membandingkan imbal hasil laba saham besar AS terhadap yield obligasi 10Y (ERP) beserta arah revisi target laba analis. ERP rendah atau revisi turun berarti ruang kenaikan makin sempit; ERP tinggi disertai revisi naik menunjukkan dukungan fundamental yang lebih kuat."
          : "This panel compares Top-50 US equity forward earnings yield against 10Y Treasury yields (ERP) alongside analyst EPS and target revisions. Compressed ERP or downgrades signal tighter upside; wider ERP with upgrades signals stronger fundamental support."
      }
    >
      {isLoading ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Memuat valuasi forward & revisi EPS 11 sektor..." : "Loading Top-50 forward ERP & 11-sector EPS revisions..."}
        </div>
      ) : !hasAny ? (
        <div className="hairline-subtle flex h-32 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu snapshot Top-50 Forward ERP, Sell-Side Consensus & 11-Sector EPS."
            : "Awaiting Top-50 Forward ERP, Sell-Side Consensus & 11-Sector EPS snapshot."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Forward NTM P/E</div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-foreground">
                {fmtFixed(forwardErp?.forwardNtmPe, 1, "x")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                NTM EY {fmtFixed(forwardErp?.forwardNtmEyPct, 2, "%")} · n={forwardErp?.sampleSize ?? "—"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:DGS10")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2.5 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Fwd ERP vs 10Y</div>
              <div
                className="font-mono-num mt-0.5 text-lg font-semibold"
                style={{ color: stateToneColor(forwardErp?.state, forwardErp?.erpVs10yPct) }}
              >
                {fmtSigned(forwardErp?.erpVs10yPct, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                DGS10 {fmtFixed(forwardErp?.dgs10Pct, 2, "%")} · TTM {fmtSigned(forwardErp?.ttmErpVs10yPct, 2, "%")}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("FRED:DFII10")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2.5 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Fwd ERP vs TIPS</div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--accent-phi)]">
                {fmtSigned(forwardErp?.erpVsDfii10Pct, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                DFII10 {fmtFixed(forwardErp?.dfii10Pct, 2, "%")} · Disp {fmtFixed(forwardErp?.epsDispersion, 3)}
              </div>
            </button>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Sell-Side Diff</span>
                {sellside?.upgradeState && (
                  <Badge variant={stateBadge(sellside.upgradeState)}>
                    {humanizeCode(sellside.upgradeState)}
                  </Badge>
                )}
              </div>
              <div
                className="font-mono-num mt-0.5 text-lg font-semibold"
                style={{ color: stateToneColor(sellside?.upgradeState, sellside?.upgradeDiffusionPct) }}
              >
                {fmtSigned(sellside?.upgradeDiffusionPct, 1, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                B {fmtFixed(sellside?.buySharePct, 0, "%")} · H {fmtFixed(sellside?.holdSharePct, 0, "%")} · S {fmtFixed(sellside?.sellSharePct, 0, "%")}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Implied Upside</span>
                {sellside?.upsideState && (
                  <Badge variant={stateBadge(sellside.upsideState)}>
                    {humanizeCode(sellside.upsideState)}
                  </Badge>
                )}
              </div>
              <div
                className="font-mono-num mt-0.5 text-lg font-semibold"
                style={{ color: stateToneColor(sellside?.upsideState, sellside?.impliedUpsidePct) }}
              >
                {fmtSigned(sellside?.impliedUpsidePct, 1, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                Med {fmtSigned(sellside?.medianUpsidePct, 1, "%")} · +{fmtFixed(sellside?.pctPositiveUpside, 0, "%")}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">11-Sec EPS Brd</div>
              <div className="font-mono-num mt-0.5 text-lg font-semibold text-foreground">
                {isNum(sectorRev?.marketBreadth30d) ? `${(sectorRev.marketBreadth30d * 100).toFixed(1)}%` : "—"}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                ↑{sectorRev?.sectorsUpgrading ?? 0} / ↓{sectorRev?.sectorsDowngrading ?? 0} · 30D {fmtSigned(sectorRev?.marketMomentum30dPct, 2, "%")}
              </div>
            </div>
          </div>

          {sellside && (buyPct + holdPct + sellPct > 0 || topUpside.length > 0 || bottomUpside.length > 0) && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    {isId ? "Distribusi Rating Analis" : "Sell-Side Rating Breakdown"}
                  </span>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    n={sellside.sampleSize ?? "—"}
                  </span>
                </div>
                <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-background">
                  <div style={{ width: `${buyPct}%`, background: "var(--semantic-profit)" }} />
                  <div style={{ width: `${holdPct}%`, background: "var(--accent-phi)" }} />
                  <div style={{ width: `${sellPct}%`, background: "var(--semantic-loss)" }} />
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 font-mono-num text-[10px]">
                  <div>
                    <div className="text-[var(--ink-muted)]">Buy</div>
                    <div className="font-semibold text-[var(--semantic-profit)]">{fmtFixed(sellside.buySharePct, 1, "%")}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-[var(--ink-muted)]">Hold</div>
                    <div className="font-semibold text-[var(--accent-phi)]">{fmtFixed(sellside.holdSharePct, 1, "%")}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[var(--ink-muted)]">Sell</div>
                    <div className="font-semibold text-[var(--semantic-loss)]">{fmtFixed(sellside.sellSharePct, 1, "%")}</div>
                  </div>
                </div>
                {forwardErp?.earningsYieldBasis && (
                  <div className="mt-2.5 border-t border-border/60 pt-2 font-mono-num text-[9px] text-[var(--ink-muted)]">
                    Basis: {forwardErp.earningsYieldBasis}
                  </div>
                )}
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-4">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-profit)] uppercase">
                  {isId ? "Top-5 Implied Upside (Target Analis)" : "Top-5 Implied Target Upside"}
                </div>
                <div className="mt-2 space-y-1 font-mono-num text-[11px]">
                  {topUpside.slice(0, 5).map((u) => (
                    <div key={`top-${u.symbol}`} className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{u.symbol}</span>
                      <span className="text-[10px] text-[var(--ink-muted)]">
                        ${fmtFixed(u.spot, 1)} → ${fmtFixed(u.target, 1)}
                      </span>
                      <span className="font-semibold text-[var(--semantic-profit)]">
                        {fmtSigned(u.upside_pct, 1, "%")}
                      </span>
                    </div>
                  ))}
                  {topUpside.length === 0 && <span className="text-[var(--ink-muted)]">—</span>}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-4">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-loss)] uppercase">
                  {isId ? "Bottom-5 Implied Upside (Paling Ketat)" : "Bottom-5 Implied Target Upside"}
                </div>
                <div className="mt-2 space-y-1 font-mono-num text-[11px]">
                  {bottomUpside.slice(0, 5).map((u) => (
                    <div key={`bot-${u.symbol}`} className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{u.symbol}</span>
                      <span className="text-[10px] text-[var(--ink-muted)]">
                        ${fmtFixed(u.spot, 1)} → ${fmtFixed(u.target, 1)}
                      </span>
                      <span style={{ color: toneColor(u.upside_pct) }} className="font-semibold">
                        {fmtSigned(u.upside_pct, 1, "%")}
                      </span>
                    </div>
                  ))}
                  {bottomUpside.length === 0 && <span className="text-[var(--ink-muted)]">—</span>}
                </div>
              </div>
            </div>
          )}

          {sectors.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Revisi EPS NTM 11 Sektor GICS (Keluasan 30D & Momentum 30D/90D)" : "11-Sector NTM EPS Revision Breadth & 30D/90D Momentum"}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  90D Mom {fmtSigned(sectorRev?.marketMomentum90dPct, 2, "%")} · n={sectorRev?.sampleSize ?? 0}
                </span>
              </div>
              <div className="overflow-x-auto rounded-[4px] border border-border">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                      <th className="px-2.5 py-1.5">ETF</th>
                      <th className="px-2 py-1.5">{isId ? "Sektor" : "Sector"}</th>
                      <th className="px-2 py-1.5 text-right">↑30 / ↓30</th>
                      <th className="px-2 py-1.5 text-right">Breadth 30D</th>
                      <th className="px-2 py-1.5 text-right">Net Brd</th>
                      <th className="px-2 py-1.5 text-right">Mom 30D</th>
                      <th className="px-2 py-1.5 text-right">Mom 90D</th>
                      <th className="px-2.5 py-1.5">{isId ? "Status" : "State"}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num divide-y divide-border/60">
                    {sectors.map((s) => (
                      <tr key={s.etf || s.sector}>
                        <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">{s.etf || "—"}</td>
                        <td className="px-2 py-1.5 font-sans font-medium text-foreground">
                          {s.sector} <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">({s.sampleSize})</span>
                        </td>
                        <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                          {isNum(s.up30) ? s.up30.toFixed(0) : "—"} / {isNum(s.down30) ? s.down30.toFixed(0) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                          {isNum(s.breadth30d) ? `${(s.breadth30d * 100).toFixed(1)}%` : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right" style={{ color: toneColor(s.netBreadthPct) }}>
                          {fmtSigned(s.netBreadthPct, 1, "%")}
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold" style={{ color: toneColor(s.momentum30dPct) }}>
                          {fmtSigned(s.momentum30dPct, 2, "%")}
                        </td>
                        <td className="px-2 py-1.5 text-right" style={{ color: toneColor(s.momentum90dPct) }}>
                          {fmtSigned(s.momentum90dPct, 2, "%")}
                        </td>
                        <td className="px-2.5 py-1.5">
                          {s.state ? <Badge variant={stateBadge(s.state)}>{humanizeCode(s.state)}</Badge> : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
