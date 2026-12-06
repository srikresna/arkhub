import { useMemo } from "react"
import { ArrowRight, Bank } from "@phosphor-icons/react"
import type {
  I095CryptoInstBundle,
  I095GlobalFxFlowsBundle,
  I095MetalsEnergyBundle,
  I095VolPlumbingBundle,
  I096CotMatrix30Bundle,
  I096PlumbingEnergyChartsBundle
} from "@/lib/api"
import {
  formatEiaWowChange,
  formatMofYenBillions,
  isFiniteNum as isNum,
  resolveEiaSeasonalStats,
  resolveLatestOfrRepoSpread
} from "@/lib/i096Format"
import type { PageId } from "@/lib/navigation"
import { Card } from "@/components/ui/card"
import { humanizeImpactToken } from "./impactHelpers"

interface ImpactI095ContextStripProps {
  readonly symbol: string
  readonly group: string
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenSeriesProvenance: (seriesId: string) => void
}

interface ContextPill {
  readonly label: string
  readonly value: string
  readonly sub: string
  readonly seriesId?: string
  readonly tone?: "profit" | "loss" | "warn" | "neutral"
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

export function ImpactI095ContextStrip({
  symbol,
  group,
  isId,
  deepBundles,
  onNavigatePage,
  onOpenSeriesProvenance
}: ImpactI095ContextStripProps) {
  const sym = symbol.toUpperCase()
  const grp = group.toUpperCase()

  const view = useMemo<{
    readonly titleId: string
    readonly titleEn: string
    readonly deskPage: PageId
    readonly deskLabelId: string
    readonly deskLabelEn: string
    readonly pills: readonly ContextPill[]
  } | null>(() => {
    if (!deepBundles) return null

    if (grp === "CRYPTO" || sym === "BTCUSD" || sym === "ETHUSD") {
      const crypto = (deepBundles.i095_crypto_inst ?? null) as I095CryptoInstBundle | null
      if (!crypto) return null
      const code = sym.startsWith("ETH") ? "ETH" : "BTC"
      const opt = crypto.deribit?.find((d) => d.currency.toUpperCase() === code)
      const oc = crypto.onchain?.find((o) => o.asset.toUpperCase() === code)
      const stables = crypto.stablecoins ?? []
      const fiatB = stables
        .filter((s) => s.symbol.toUpperCase() === "USDT" || s.symbol.toUpperCase() === "USDC")
        .reduce((a, s) => a + (isNum(s.circulating_usd_b) ? s.circulating_usd_b : 0), 0)
      const usde = stables.find((s) => s.symbol.toUpperCase() === "USDE")
      const pills: ContextPill[] = [
        {
          label: `${code} DVOL / VRP30`,
          value: `${isNum(opt?.dvol_close) ? opt.dvol_close.toFixed(1) : "—"} · ${fmtSigned(opt?.vrp_30d, 1, "pp")}`,
          sub: `RR25 ${fmtSigned(opt?.rr25_30d, 2, "pp")}`,
          seriesId: `DERIBIT:${code}_DVOL`,
          tone: isNum(opt?.dvol_close) && opt.dvol_close >= 80 ? "loss" : "neutral"
        },
        {
          label: "Fiat Dry Powder",
          value: fiatB > 0 ? `$${fiatB.toFixed(1)}B` : "—",
          sub: isNum(usde?.circulating_usd_b) ? `USDe Synth $${usde.circulating_usd_b.toFixed(1)}B` : "USDT + USDC",
          seriesId: "STABLE:FIAT_USD_B",
          tone: "profit"
        },
        {
          label: `${code} MVRV Z-365D`,
          value: fmtSigned(oc?.mvrv_z_365d, 2, "σ"),
          sub: `MVRV ${isNum(oc?.mvrv) ? oc.mvrv.toFixed(2) : "—"}`,
          seriesId: `ONCHAIN:${code}_MVRV_Z365`,
          tone: isNum(oc?.mvrv_z_365d) ? (oc.mvrv_z_365d >= 1.5 ? "loss" : oc.mvrv_z_365d <= -1 ? "profit" : "neutral") : "neutral"
        },
        {
          label: `${code} Exch Netflow`,
          value: isNum(oc?.exchange_netflow_usd_m)
            ? `${oc.exchange_netflow_usd_m > 0 ? "+" : "-"}$${Math.round(Math.abs(oc.exchange_netflow_usd_m))}M`
            : "—",
          sub: isId ? "− Outflow = Akumulasi" : "− Outflow = Accumulation",
          seriesId: `ONCHAIN:${code}_EX_NETFLOW_M`,
          tone: isNum(oc?.exchange_netflow_usd_m) ? (oc.exchange_netflow_usd_m < 0 ? "profit" : "loss") : "neutral"
        }
      ]
      return {
        titleId: `Telemetri Institusi Kripto (${code} · Display-Only)`,
        titleEn: `Crypto Institutional Telemetry (${code} · Display-Only)`,
        deskPage: "desk_crypto_inst",
        deskLabelId: "Buka Desk Kripto",
        deskLabelEn: "Open Crypto Desk",
        pills
      }
    }

    if (grp === "METALS" || sym === "XAUUSD" || sym === "XAGUSD" || sym === "HG1") {
      const metals = (deepBundles.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
      const globalFx = (deepBundles.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
      if (!metals) return null
      const comexKey = sym === "XAUUSD" ? "GOLD" : sym === "XAGUSD" ? "SILVER" : "COPPER"
      const cmeCode = sym === "XAUUSD" ? "GC" : sym === "XAGUSD" ? "SI" : "HG"
      const rnskCode = sym === "XAUUSD" ? "OG" : sym === "XAGUSD" ? "SO" : "HXE"
      const cx = metals.comex_stocks?.find((c) => c.metal.toUpperCase() === comexKey)
      const bm = metals.basis_momentum?.find((b) => b.symbol.toUpperCase() === cmeCode)
      const rk = metals.options_rnsk?.find((r) => r.symbol.toUpperCase() === rnskCode)
      const topImf = globalFx?.imf_gold_reserves?.find((g) => g.country.toUpperCase() === "CN") ?? globalFx?.imf_gold_reserves?.[0]
      const pills: ContextPill[] = [
        {
          label: `COMEX ${comexKey} Reg%`,
          value: isNum(cx?.registered_pct) ? `${cx.registered_pct.toFixed(1)}%` : "—",
          sub: `COMEX:${cmeCode}_REG_PCT`,
          seriesId: `COMEX:${cmeCode}_REG_PCT`,
          tone: isNum(cx?.registered_pct) && cx.registered_pct <= 20 ? "warn" : "neutral"
        },
        {
          label: `${cmeCode} Basis-Mom 20D`,
          value: fmtSigned(bm?.basis_mom_20d, 2, "pp"),
          sub: `AnnBasis ${fmtSigned(bm?.ann_basis_pct, 2, "%")}`,
          seriesId: `CME:BM20_${cmeCode}`,
          tone: isNum(bm?.ann_basis_pct) && bm.ann_basis_pct > 0 ? "profit" : "neutral"
        },
        {
          label: `CME ${rnskCode} RNSK`,
          value: fmtSigned(rk?.rnsk, 3),
          sub: `25d Skew ${fmtSigned(rk?.skew_25d, 2, "pp")}`,
          seriesId: `CME:RNSK_${rnskCode}`,
          tone: isNum(rk?.rnsk) && rk.rnsk > 0 ? "profit" : "neutral"
        },
        {
          label: isId ? "Emas Bank Sentral IMF" : "IMF CB Gold MTM",
          value: topImf && isNum(topImf.gold_tonnes) ? `${topImf.country} ${topImf.gold_tonnes.toFixed(0)}t` : "—",
          sub: topImf && isNum(topImf.gold_share_pct) ? `Share ${topImf.gold_share_pct.toFixed(1)}% (${topImf.valuation_basis ?? "MTM"})` : "IMF IRFCL",
          seriesId: topImf ? `IMF:IRFCL_GOLD_TONNES_${topImf.country.toUpperCase()}` : undefined
        }
      ]
      return {
        titleId: `Telemetri Fisik & Kurva Logam (${cmeCode} · Display-Only)`,
        titleEn: `Physical & Curve Metals Telemetry (${cmeCode} · Display-Only)`,
        deskPage: "desk_commodities",
        deskLabelId: "Buka Desk Komoditas",
        deskLabelEn: "Open Commodities Desk",
        pills
      }
    }

    if (grp === "ENERGY" || sym === "CL1" || sym === "BZ1") {
      const metals = (deepBundles.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
      const plumbCharts = (deepBundles.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null
      const cot30 = (deepBundles.i096_cot_matrix_30 ?? null) as I096CotMatrix30Bundle | null
      const rows = metals?.eia_weekly?.rows ?? []
      const crude = rows.find((r) => r.series_id === "WCESTUS1")
      const cushing = rows.find((r) => r.series_id === "W_EPC0_SAX_YCUOK_MBBL")
      const dist = rows.find((r) => r.series_id === "WDISTUS1")
      const crudeSeason = resolveEiaSeasonalStats(crude, "WCESTUS1", plumbCharts)
      const cushingSeason = resolveEiaSeasonalStats(cushing, "W_EPC0_SAX_YCUOK_MBBL", plumbCharts)
      const distSeason = resolveEiaSeasonalStats(dist, "WDISTUS1", plumbCharts)
      const fmtEiaSub = (
        s: { readonly pctile5y: number | null; readonly zSeasonal5y: number | null },
        fallback: string
      ) => {
        const parts: string[] = []
        if (isNum(s.pctile5y)) parts.push(`5Y P${Math.round(s.pctile5y)}`)
        if (isNum(s.zSeasonal5y)) parts.push(`Z ${fmtSigned(s.zSeasonal5y, 1, "σ")}`)
        return parts.length > 0 ? parts.join(" · ") : fallback
      }
      const clCot = cot30?.groups?.energy?.find((r) => r.instrument.toUpperCase() === "CL1")
      if (!crude && !cushing && !clCot) return null
      return {
        titleId: "Telemetri Inventaris EIA & COT Energi (Display-Only)",
        titleEn: "EIA Physical Inventory & Energy COT Telemetry (Display-Only)",
        deskPage: "desk_commodities",
        deskLabelId: "Buka Desk Komoditas",
        deskLabelEn: "Open Commodities Desk",
        pills: [
          {
            label: "EIA US Crude WoW",
            value: formatEiaWowChange(crude?.wow_change, crude?.unit),
            sub: fmtEiaSub(crudeSeason, "WCESTUS1"),
            seriesId: "EIA:CRUDE_COMMERCIAL",
            tone: isNum(crude?.wow_change) ? (crude.wow_change > 0 ? "loss" : "profit") : "neutral"
          },
          {
            label: "EIA Cushing WoW",
            value: formatEiaWowChange(cushing?.wow_change, cushing?.unit),
            sub: fmtEiaSub(cushingSeason, "Cushing OK"),
            seriesId: "EIA:CRUDE_CUSHING",
            tone: isNum(cushing?.wow_change) ? (cushing.wow_change > 0 ? "loss" : "profit") : "neutral"
          },
          {
            label: "EIA Distillates WoW",
            value: formatEiaWowChange(dist?.wow_change, dist?.unit),
            sub: fmtEiaSub(distSeason, "WDISTUS1"),
            seriesId: "EIA:DISTILLATES",
            tone: isNum(dist?.wow_change) ? (dist.wow_change > 0 ? "loss" : "profit") : "neutral"
          },
          {
            label: "WTI COT 3Y Z",
            value: fmtSigned(clCot?.z_3y, 2, "σ"),
            sub: isNum(clCot?.pct_oi) ? `%OI ${fmtSigned(clCot.pct_oi, 1, "%")}` : "CFTC Disagg",
            seriesId: "COT:CL1_Z3Y"
          }
        ]
      }
    }

    if (grp === "FX" || grp === "FX_CROSS" || sym === "DXY") {
      const globalFx = (deepBundles.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
      if (!globalFx) return null
      const pairKey = sym === "DXY" ? "EURUSD" : sym
      const xccyRow =
        globalFx.fx_xccy_term_structure?.pairs?.find((p) => p.pair === pairKey) ??
        globalFx.fx_xccy_term_structure?.pairs?.find((p) => p.pair.includes(sym.slice(0, 3))) ??
        globalFx.fx_xccy_term_structure?.pairs?.[0]
      return {
        titleId: `Telemetri Dolar Global & Arus Sovereign (${sym} · Display-Only)`,
        titleEn: `Global Dollar & Sovereign Flows Telemetry (${sym} · Display-Only)`,
        deskPage: "desk_global_fx",
        deskLabelId: "Buka Desk Global",
        deskLabelEn: "Open Global Dollar Desk",
        pills: [
          {
            label: `${xccyRow?.pair ?? "EURUSD"} 3M XCCY`,
            value: fmtSigned(xccyRow?.front_3m_bp, 1, " bp"),
            sub: xccyRow?.rate_quality === "ois_exact" ? "OIS Exact" : xccyRow?.rate_quality === "secured_repo_curve" ? "JSDA GC Repo" : xccyRow?.state ? humanizeImpactToken(xccyRow.state) : "IMM CIP",
            seriesId: `XCCY:${xccyRow?.pair ?? "EURUSD"}_3M`,
            tone: isNum(xccyRow?.front_3m_bp) && xccyRow.front_3m_bp <= -25 ? "loss" : "neutral"
          },
          {
            label: "MoF JP Outward Bonds",
            value: formatMofYenBillions(globalFx.mof_weekly_flows?.outward_bonds_100m_jpy),
            sub: "MOF_BOJ:JP_OUTWARD_BONDS",
            seriesId: "MOF_BOJ:JP_OUTWARD_BONDS"
          },
          {
            label: "ECB BTP−Bund",
            value: fmtSigned(globalFx.ecb?.btp_bund_bp, 0, " bp"),
            sub: isNum(globalFx.ecb?.excess_liq_eur_b) ? `ExLiq €${(globalFx.ecb.excess_liq_eur_b / 1000).toFixed(2)}T` : "ECB",
            seriesId: "ECB:BTP_10Y",
            tone: isNum(globalFx.ecb?.btp_bund_bp) && globalFx.ecb.btp_bund_bp >= 175 ? "loss" : "neutral"
          },
          {
            label: "TIC Net Official",
            value: isNum(globalFx.tic?.net_official_m)
              ? `${globalFx.tic.net_official_m > 0 ? "+" : "-"}$${Math.abs(globalFx.tic.net_official_m / 1000).toFixed(1)}B`
              : "—",
            sub: "TIC:UST_NET_OFFICIAL",
            seriesId: "TIC:UST_NET_OFFICIAL"
          }
        ]
      }
    }

    const volPlumb = (deepBundles.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
    const plumbCharts = (deepBundles.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null
    const cot30 = (deepBundles.i096_cot_matrix_30 ?? null) as I096CotMatrix30Bundle | null
    if (!volPlumb && !plumbCharts) return null
    const vvix = volPlumb?.cboe_vol?.find((c) => c.symbol.toUpperCase() === "VVIX")
    const cor1m = volPlumb?.cboe_vol?.find((c) => c.symbol.toUpperCase() === "COR1M")
    const repoHist = plumbCharts?.ofr_repo_history ?? []
    const dvpSofrRes = resolveLatestOfrRepoSpread(repoHist, "dvp_rate", "sofr_rate")
    const dvpSofr = dvpSofrRes.spreadBp
    const dvpDateNote = dvpSofrRes.isStaggered && dvpSofrRes.ts ? ` (${dvpSofrRes.ts.slice(5)})` : ""
    const a10 = volPlumb?.auction_allotments?.find((a) => a.tenor.toUpperCase() === "10Y")
    return {
      titleId: `Telemetri Plumbing & Permukaan Vol Ekuitas (${sym} · Display-Only)`,
      titleEn: `Treasury Plumbing & Equity Vol Surface Telemetry (${sym} · Display-Only)`,
      deskPage: "desk_plumbing",
      deskLabelId: "Buka Desk Plumbing",
      deskLabelEn: "Open Plumbing Desk",
      pills: [
        {
          label: "CBOE VVIX / COR1M",
          value: `${isNum(vvix?.value) ? vvix.value.toFixed(1) : "—"} / ${isNum(cor1m?.value) ? cor1m.value.toFixed(1) : "—"}`,
          sub: "Vol-of-Vol & Implied Corr",
          seriesId: "CBOE:VVIX",
          tone: (isNum(vvix?.value) && vvix.value >= 110) || (isNum(cor1m?.value) && cor1m.value >= 45) ? "loss" : "profit"
        },
        {
          label: "OFR FSI · DVP−SOFR",
          value: fmtSigned(volPlumb?.ofr_fsi?.total, 2),
          sub: `DVP−SOFR ${fmtSigned(dvpSofr, 1, "bp")}${dvpDateNote}`,
          seriesId: "OFR:FSI_TOTAL",
          tone: isNum(volPlumb?.ofr_fsi?.total) && volPlumb.ofr_fsi.total >= 1.5 ? "loss" : "neutral"
        },
        {
          label: "UST 10Y Indirect / Dlr",
          value: `${isNum(a10?.indirect_pct) ? `${a10.indirect_pct.toFixed(1)}%` : "—"} / ${isNum(a10?.dealer_pct) ? `${a10.dealer_pct.toFixed(1)}%` : "—"}`,
          sub: "FISCAL:AUCTION_10Y_INDIRECT_PCT",
          seriesId: "FISCAL:AUCTION_10Y_INDIRECT_PCT"
        },
        {
          label: "UST Basis-Trade COT",
          value: cot30?.basis_trade_squeeze ? "SQUEEZE" : "NORMAL",
          sub: `${cot30?.crowded_count ?? 0}/${cot30?.total_contracts ?? 30} crowded`,
          seriesId: "COT:ZN_Z3Y",
          tone: cot30?.basis_trade_squeeze ? "loss" : "profit"
        }
      ]
    }
  }, [deepBundles, grp, isId, sym])

  if (!view) return null

  return (
    <Card className="space-y-2.5 border-border/80 bg-card/85 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Bank size={14} className="text-[var(--accent-phi)]" />
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-foreground uppercase">
            {isId ? view.titleId : view.titleEn}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigatePage(view.deskPage)}
          className="font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/30 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] hover:border-[var(--accent-phi)] sm:min-h-7 sm:px-2"
        >
          <span>{isId ? view.deskLabelId : view.deskLabelEn}</span>
          <ArrowRight size={10} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {view.pills.map((p) => {
          const color =
            p.tone === "loss"
              ? "var(--semantic-loss)"
              : p.tone === "warn"
                ? "var(--semantic-warn)"
                : p.tone === "profit"
                  ? "var(--semantic-profit)"
                  : "var(--ink-primary)"
          return (
            <button
              key={p.label}
              type="button"
              disabled={!p.seriesId}
              onClick={() => p.seriesId && onOpenSeriesProvenance(p.seriesId)}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary/45 p-2 text-left transition-colors hover:border-[var(--accent-phi)] disabled:cursor-default"
            >
              <div className="font-mono-num truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                {p.label}
              </div>
              <div className="font-mono-num mt-0.5 truncate text-sm font-semibold" style={{ color }}>
                {p.value}
              </div>
              <div className="font-mono-num truncate text-[9px] text-[var(--ink-secondary)]">
                {p.sub}
              </div>
            </button>
          )
        })}
      </div>
    </Card>
  )
}
