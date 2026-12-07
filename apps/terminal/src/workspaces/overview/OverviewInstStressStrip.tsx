import { useMemo } from "react"
import { ArrowRight, ShieldWarning } from "@phosphor-icons/react"
import type {
  FxG8InstitutionalBundle,
  I095CryptoInstBundle,
  I095GlobalFxFlowsBundle,
  I095MetalsEnergyBundle,
  I095VolPlumbingBundle,
  I096CotMatrix30Bundle,
  I096PlumbingEnergyChartsBundle
} from "@/lib/api"
import {
  formatEiaWowChange,
  isFiniteNum as isNum,
  resolveLatestOfrRepoSpread
} from "@/lib/i096Format"
import type { PageId } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface OverviewInstStressStripProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly onNavigatePage: (page: PageId) => void
}

interface StressTile {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly sub: string
  readonly badge: string
  readonly variant: "profit" | "loss" | "warn" | "secondary" | "phi"
  readonly targetPage: PageId
}

export interface OverviewInstStressModel {
  readonly tiles: readonly StressTile[]
  readonly g8FxPill: {
    readonly active: boolean
    readonly label: string
    readonly variant: "loss" | "warn" | "profit"
  } | null
}

export function buildOverviewInstStressModel(
  deepBundles: Record<string, unknown> | null | undefined,
  isId: boolean
): OverviewInstStressModel {
    if (!deepBundles) return { tiles: [], g8FxPill: null }
    const volPlumb = (deepBundles.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
    const globalFx = (deepBundles.i095_global_fx_flows ?? null) as I095GlobalFxFlowsBundle | null
    const crypto = (deepBundles.i095_crypto_inst ?? null) as I095CryptoInstBundle | null
    const metals = (deepBundles.i095_metals_energy ?? null) as I095MetalsEnergyBundle | null
    const cot30 = (deepBundles.i096_cot_matrix_30 ?? null) as I096CotMatrix30Bundle | null
    const plumbCharts = (deepBundles.i096_plumbing_energy_charts ?? null) as I096PlumbingEnergyChartsBundle | null

    const out: StressTile[] = []

    const fsi = volPlumb?.ofr_fsi?.total ?? null
    const repoHist = plumbCharts?.ofr_repo_history ?? []
    const dvpSofrRes = resolveLatestOfrRepoSpread(repoHist, "dvp_rate", "sofr_rate")
    const dvpSofrBp = dvpSofrRes.spreadBp
    const dvpDateNote = dvpSofrRes.isStaggered && dvpSofrRes.ts ? ` (${dvpSofrRes.ts.slice(5)})` : ""

    if (isNum(fsi) || isNum(dvpSofrBp)) {
      out.push({
        id: "ofr_fsi",
        label: "OFR FSI · DVP−SOFR",
        value: isNum(fsi) ? `${fsi > 0 ? "+" : ""}${fsi.toFixed(2)}` : "—",
        sub: isNum(dvpSofrBp)
          ? `DVP−SOFR ${dvpSofrBp > 0 ? "+" : ""}${dvpSofrBp.toFixed(1)}bp${dvpDateNote}`
          : "OFR STFM",
        badge:
          (isNum(fsi) && fsi >= 1.5) || (isNum(dvpSofrBp) && dvpSofrBp >= 15)
            ? "STRESS"
            : isNum(fsi) && fsi > 0
              ? "ELEVATED"
              : "CALM",
        variant:
          (isNum(fsi) && fsi >= 1.5) || (isNum(dvpSofrBp) && dvpSofrBp >= 15)
            ? "loss"
            : isNum(fsi) && fsi > 0
              ? "warn"
              : "profit",
        targetPage: "desk_plumbing"
      })
    }

    const cboe = volPlumb?.cboe_vol ?? []
    const vvix = cboe.find((c) => c.symbol.toUpperCase() === "VVIX")
    const cor1m = cboe.find((c) => c.symbol.toUpperCase() === "COR1M")
    if (vvix || cor1m) {
      const stressed =
        (isNum(vvix?.value) && vvix.value >= 110) || (isNum(cor1m?.value) && cor1m.value >= 45)
      out.push({
        id: "vol_surface",
        label: "VVIX / COR1M",
        value: `${isNum(vvix?.value) ? vvix.value.toFixed(1) : "—"} / ${isNum(cor1m?.value) ? cor1m.value.toFixed(1) : "—"}`,
        sub: isId ? "Permukaan Vol & Korelasi" : "Vol-of-Vol & Implied Corr",
        badge: stressed ? "HEDGED" : "CONTAINED",
        variant: stressed ? "loss" : "profit",
        targetPage: "desk_plumbing"
      })
    }

    const ratesCot = cot30?.groups?.rates ?? []
    const ustBasisRows = ratesCot.filter((r) => ["ZN", "ZB", "UB"].includes(r.instrument.toUpperCase()))
    const worstBasis = ustBasisRows.reduce<(typeof ustBasisRows)[number] | null>((acc, r) => {
      if (!isNum(r.z_3y)) return acc
      if (!acc || !isNum(acc.z_3y) || r.z_3y < acc.z_3y) return r
      return acc
    }, null)
    const squeeze = cot30?.basis_trade_squeeze === true
    const crowdedCalm = !squeeze && isNum(worstBasis?.z_3y) && worstBasis.z_3y <= -1.5
    if (cot30) {
      out.push({
        id: "basis_trade",
        label: "UST Basis-Trade",
        value: worstBasis && isNum(worstBasis.z_3y) ? `${worstBasis.instrument} ${worstBasis.z_3y.toFixed(2)}σ` : "—",
        sub: `${cot30.crowded_count ?? 0}/${cot30.total_contracts ?? 30} COT crowded`,
        badge: squeeze ? "SQUEEZE" : crowdedCalm ? "CROWDED (REPO CALM)" : "NORMAL",
        variant: squeeze ? "loss" : crowdedCalm ? "warn" : "secondary",
        targetPage: "desk_plumbing"
      })
    }

    const xccyPairs = (globalFx?.fx_xccy_term_structure?.pairs ?? []).filter((p) => isNum(p.front_3m_bp))
    const worstXccy = xccyPairs.reduce<(typeof xccyPairs)[number] | null>((acc, p) => {
      if (!acc || (p.front_3m_bp ?? 0) < (acc.front_3m_bp ?? 0)) return p
      return acc
    }, null)
    if (worstXccy && isNum(worstXccy.front_3m_bp)) {
      const stateUp = String(worstXccy.state ?? "").trim().toUpperCase()
      const severeShortage = stateUp === "USD_SHORTAGE" || (!stateUp && worstXccy.front_3m_bp <= -40)
      const mildOrTight =
        stateUp === "MILD_USD_SHORTAGE" ||
        stateUp === "TIGHT" ||
        stateUp === "ELEVATED" ||
        (!stateUp && worstXccy.front_3m_bp <= -15)
      const xccyBadge = severeShortage
        ? "SHORTAGE"
        : stateUp === "MILD_USD_SHORTAGE"
          ? "MILD SHORTAGE"
          : stateUp || "NORMAL"
      const xccyVariant: StressTile["variant"] = severeShortage
        ? "loss"
        : mildOrTight
          ? "warn"
          : "profit"
      out.push({
        id: "worst_xccy",
        label: isId ? "XCCY 3M Terketat" : "Tightest 3M XCCY",
        value: `${worstXccy.pair} ${worstXccy.front_3m_bp > 0 ? "+" : ""}${worstXccy.front_3m_bp.toFixed(1)}bp`,
        sub: worstXccy.rate_quality === "ois_exact" ? "OIS Exact" : worstXccy.rate_quality === "secured_repo_curve" ? "JSDA GC Repo" : worstXccy.rate_source ?? "IMM CIP",
        badge: xccyBadge,
        variant: xccyVariant,
        targetPage: "desk_global_fx"
      })
    }

    const btcOpt = crypto?.deribit?.find((d) => d.currency.toUpperCase() === "BTC") ?? crypto?.deribit?.[0]
    const worstPeg = (crypto?.stablecoins ?? []).reduce<{ sym: string; bp: number } | null>((acc, s) => {
      if (!isNum(s.peg_dev_bp)) return acc
      if (!acc || Math.abs(s.peg_dev_bp) > Math.abs(acc.bp)) return { sym: s.symbol, bp: s.peg_dev_bp }
      return acc
    }, null)
    if (btcOpt || worstPeg) {
      const cryptoStress =
        (isNum(btcOpt?.dvol_close) && btcOpt.dvol_close >= 80) ||
        (worstPeg !== null && Math.abs(worstPeg.bp) >= 50)
      out.push({
        id: "crypto_inst",
        label: "BTC DVOL · Peg",
        value: isNum(btcOpt?.dvol_close) ? `DVOL ${btcOpt.dvol_close.toFixed(1)}` : "—",
        sub: worstPeg ? `${worstPeg.sym} ${worstPeg.bp > 0 ? "+" : ""}${worstPeg.bp.toFixed(1)}bp` : "Deribit / Stables",
        badge: cryptoStress ? "STRESS" : "BALANCED",
        variant: cryptoStress ? "loss" : "phi",
        targetPage: "desk_crypto_inst"
      })
    }

    const tightestComex = (metals?.comex_stocks ?? []).reduce<{ metal: string; pct: number } | null>(
      (acc, c) => {
        if (!isNum(c.registered_pct)) return acc
        if (!acc || c.registered_pct < acc.pct) return { metal: c.metal, pct: c.registered_pct }
        return acc
      },
      null
    )
    const crudeEia = metals?.eia_weekly?.rows?.find((r) => r.series_id === "WCESTUS1")
    if (tightestComex || crudeEia) {
      const tight = tightestComex !== null && tightestComex.pct <= 20
      out.push({
        id: "phys_comm",
        label: "COMEX · EIA",
        value: tightestComex ? `${tightestComex.metal} ${tightestComex.pct.toFixed(1)}%` : "—",
        sub: crudeEia ? `Crude ${formatEiaWowChange(crudeEia.wow_change, crudeEia.unit)}` : "Physical Supply",
        badge: tight ? "TIGHT" : "SUPPLY OK",
        variant: tight ? "warn" : "secondary",
        targetPage: "desk_commodities"
      })
    }

    const fxG8 = (deepBundles.fx_g8_institutional ?? null) as FxG8InstitutionalBundle | null
    const crossVol = (deepBundles.cross_asset_vol ?? null) as {
      readonly items?: readonly { readonly series_id?: string; readonly value?: number | null }[]
    } | null
    const crossItems = crossVol?.items ?? []
    const vixVal = crossItems.find((it) => (it.series_id ?? "").toUpperCase() === "FRED:VIXCLS")?.value
    const moveVal = crossItems.find((it) => (it.series_id ?? "").toUpperCase() === "YAHOO:MOVE")?.value
    const xccy7Shortage = Object.values(fxG8?.xccy_7pairs ?? {}).some(
      (p) =>
        String(p?.status ?? "").toLowerCase() === "ok" &&
        String(p?.state ?? "").toUpperCase() === "USD_SHORTAGE"
    )
    const xccy4Shortage = xccyPairs.some(
      (p) => String(p.state ?? "").toUpperCase() === "USD_SHORTAGE"
    )
    const snbSurge = Boolean(fxG8?.intervention_tot_radar?.snb_sight_deposits?.surge_active)
    const mofActive = Boolean(
      fxG8?.intervention_tot_radar?.mof_intervention?.active ??
        fxG8?.intervention_tot_radar?.mof_intervention?.recent_active
    )
    const verbalCount = (fxG8?.cb_tone_wire?.recent_items ?? []).filter(
      (it) => it.verbal_intervention_flag
    ).length
    const carryStress =
      (isNum(fsi) && fsi >= 2.0) ||
      (isNum(vixVal) && vixVal >= 28) ||
      (isNum(moveVal) && moveVal >= 120) ||
      xccy7Shortage ||
      xccy4Shortage
    const fxAlertParts: string[] = []
    if (snbSurge) fxAlertParts.push("SNB Surge")
    if (mofActive) fxAlertParts.push("MoF JPY")
    if (carryStress) fxAlertParts.push("Carry Veto")
    if (verbalCount > 0) fxAlertParts.push(`VI×${verbalCount}`)
    const diffPct = fxG8?.policy_diffusion?.net_diffusion_pct
    const diffLabel = isNum(diffPct)
      ? `${diffPct > 0 ? "+" : ""}${diffPct.toFixed(0)}%`
      : "—"
    const g8FxPill = fxG8
      ? {
          active: fxAlertParts.length > 0,
          label:
            fxAlertParts.length > 0
              ? `G8 FX: ${fxAlertParts.join(" · ")}`
              : isId
                ? `G8 FX Normal · Difusi ${diffLabel}`
                : `G8 FX Normal · Diffusion ${diffLabel}`,
          variant: (snbSurge || mofActive || carryStress
            ? "loss"
            : verbalCount > 0
              ? "warn"
              : "profit") as "loss" | "warn" | "profit"
        }
      : null

    return { tiles: out, g8FxPill }
}

export function OverviewInstStressStrip({
  isId,
  deepBundles,
  onNavigatePage
}: OverviewInstStressStripProps) {
  const tiles = useMemo(
    () => buildOverviewInstStressModel(deepBundles, isId),
    [deepBundles, isId]
  )

  if (tiles.tiles.length === 0 && !tiles.g8FxPill) return null

  return (
    <Card className="space-y-2.5 border-border/80 bg-card/80 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldWarning size={14} className="text-[var(--accent-phi)]" />
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-foreground uppercase">
              {isId ? "Radar Stres Institusi Live · 4 Meja Khusus" : "Live Institutional Stress Strip · 4 Dedicated Desks"}
            </span>
          </div>
          {tiles.g8FxPill && (
            <button
              type="button"
              onClick={() => onNavigatePage("desk_global_fx")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full transition-opacity hover:opacity-85"
            >
              <Badge variant={tiles.g8FxPill.variant} className="font-mono-num gap-1 text-[9px]">
                <span>{tiles.g8FxPill.label}</span>
                <ArrowRight size={9} />
              </Badge>
            </button>
          )}
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId ? "Klik ubin untuk membuka Meja Institusi lengkap" : "Click any tile to jump into its Institutional Desk"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {tiles.tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onNavigatePage(t.targetPage)}
            className="flex cursor-pointer flex-col justify-between gap-1 rounded-[5px] border border-border bg-secondary/40 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                {t.label}
              </span>
              <Badge variant={t.variant} className="shrink-0 text-[8px]">
                {t.badge}
              </Badge>
            </div>
            <div className="font-mono-num truncate text-xs font-semibold text-foreground">
              {t.value}
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num truncate text-[9px] text-[var(--ink-secondary)]">
                {t.sub}
              </span>
              <ArrowRight size={10} className="shrink-0 text-[var(--accent-phi)]" />
            </div>
          </button>
        ))}
      </div>
    </Card>
  )
}
