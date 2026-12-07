import { useMemo } from "react"
import { ArrowRight, GitBranch, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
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
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface OverviewInstStressStripProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
}

interface StressTile {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly sub: string
  readonly badge: string
  readonly variant: "profit" | "loss" | "warn" | "secondary" | "phi"
  readonly targetPage: PageId
  readonly asOf: string | null
  readonly seriesId?: string
}

function xccySeverityRank(state: string | null | undefined, bp: number): number {
  const up = String(state ?? "").trim().toUpperCase()
  if (up === "USD_SHORTAGE" || up === "SEVERE_STRESS" || up === "STRESS") return 3
  if (up === "MILD_USD_SHORTAGE" || up === "TIGHT" || up === "ELEVATED") return 2
  if (up === "NORMAL" || up === "CALM") return 0
  if (bp <= -40) return 3
  if (bp <= -15) return 2
  return 0
}

function formatAsOfDate(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed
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
      const fsiStress = (isNum(fsi) && fsi >= 1.5) || (isNum(dvpSofrBp) && dvpSofrBp >= 15)
      const fsiElevated = isNum(fsi) && fsi > 0
      out.push({
        id: "ofr_fsi",
        label: "OFR FSI · DVP−SOFR",
        value: isNum(fsi) ? `${fsi > 0 ? "+" : ""}${fsi.toFixed(2)}` : "—",
        sub: isNum(dvpSofrBp)
          ? `DVP−SOFR ${dvpSofrBp > 0 ? "+" : ""}${dvpSofrBp.toFixed(1)}bp${dvpDateNote}`
          : "OFR STFM",
        badge: fsiStress
          ? isId
            ? "STRES"
            : "STRESS"
          : fsiElevated
            ? isId
              ? "MENINGKAT"
              : "ELEVATED"
            : isId
              ? "TENANG"
              : "CALM",
        variant: fsiStress ? "loss" : fsiElevated ? "warn" : "profit",
        targetPage: "desk_plumbing",
        asOf: formatAsOfDate(volPlumb?.ofr_fsi?.as_of ?? dvpSofrRes.ts ?? volPlumb?.as_of),
        seriesId: "OFR:FSI_TOTAL"
      })
    }

    const cboe = volPlumb?.cboe_vol ?? []
    const vvix = cboe.find((c) => c.symbol.toUpperCase() === "VVIX")
    const cor1m = cboe.find((c) => c.symbol.toUpperCase() === "COR1M")
    if (vvix || cor1m) {
      const hasVolNum = isNum(vvix?.value) || isNum(cor1m?.value)
      const stressed =
        (isNum(vvix?.value) && vvix.value >= 110) || (isNum(cor1m?.value) && cor1m.value >= 45)
      out.push({
        id: "vol_surface",
        label: "VVIX / COR1M",
        value: `${isNum(vvix?.value) ? vvix.value.toFixed(1) : "—"} / ${isNum(cor1m?.value) ? cor1m.value.toFixed(1) : "—"}`,
        sub: isId ? "Permukaan Vol & Korelasi" : "Vol-of-Vol & Implied Corr",
        badge: !hasVolNum
          ? isId
            ? "MENUNGGU"
            : "PENDING"
          : stressed
            ? isId
              ? "LINDUNG NILAI"
              : "HEDGED"
            : isId
              ? "TERKENDALI"
              : "CONTAINED",
        variant: !hasVolNum ? "secondary" : stressed ? "loss" : "profit",
        targetPage: "desk_plumbing",
        asOf: formatAsOfDate(vvix?.ts ?? cor1m?.ts ?? volPlumb?.as_of),
        seriesId: "CBOE:VVIX"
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
        badge: squeeze
          ? "SQUEEZE"
          : crowdedCalm
            ? isId
              ? "PADAT (REPO TENANG)"
              : "CROWDED (REPO CALM)"
            : "NORMAL",
        variant: squeeze ? "loss" : crowdedCalm ? "warn" : "secondary",
        targetPage: "desk_plumbing",
        asOf: formatAsOfDate(cot30.as_of),
        seriesId: worstBasis ? `COT:${worstBasis.instrument}_Z3Y` : "COT:ZN_Z3Y"
      })
    }

    const xccyPairs = (globalFx?.fx_xccy_term_structure?.pairs ?? []).filter((p) => isNum(p.front_3m_bp))
    const worstXccy = xccyPairs.reduce<(typeof xccyPairs)[number] | null>((acc, p) => {
      if (!acc) return p
      const pRank = xccySeverityRank(p.state, p.front_3m_bp ?? 0)
      const accRank = xccySeverityRank(acc.state, acc.front_3m_bp ?? 0)
      if (pRank !== accRank) return pRank > accRank ? p : acc
      return (p.front_3m_bp ?? 0) < (acc.front_3m_bp ?? 0) ? p : acc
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
        ? isId
          ? "DEFISIT USD"
          : "SHORTAGE"
        : stateUp === "MILD_USD_SHORTAGE"
          ? isId
            ? "DEFISIT RINGAN"
            : "MILD SHORTAGE"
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
        targetPage: "desk_global_fx",
        asOf: formatAsOfDate(globalFx?.fx_xccy_term_structure?.as_of ?? globalFx?.as_of),
        seriesId: `XCCY:${worstXccy.pair}_3M`
      })
    }

    const btcOpt = crypto?.deribit?.find((d) => d.currency.toUpperCase() === "BTC") ?? crypto?.deribit?.[0]
    const worstPeg = (crypto?.stablecoins ?? []).reduce<{ sym: string; bp: number; ts: string | null } | null>(
      (acc, s) => {
        if (!isNum(s.peg_dev_bp)) return acc
        if (!acc || Math.abs(s.peg_dev_bp) > Math.abs(acc.bp)) {
          return { sym: s.symbol, bp: s.peg_dev_bp, ts: s.ts ?? null }
        }
        return acc
      },
      null
    )
    if (btcOpt || worstPeg) {
      const cryptoStress =
        (isNum(btcOpt?.dvol_close) && btcOpt.dvol_close >= 80) ||
        (worstPeg !== null && Math.abs(worstPeg.bp) >= 50)
      out.push({
        id: "crypto_inst",
        label: "BTC DVOL · Peg",
        value: isNum(btcOpt?.dvol_close) ? `DVOL ${btcOpt.dvol_close.toFixed(1)}` : "—",
        sub: worstPeg ? `${worstPeg.sym} ${worstPeg.bp > 0 ? "+" : ""}${worstPeg.bp.toFixed(1)}bp` : "Deribit / Stables",
        badge: cryptoStress
          ? isId
            ? "STRES"
            : "STRESS"
          : isId
            ? "SEIMBANG"
            : "BALANCED",
        variant: cryptoStress ? "loss" : "phi",
        targetPage: "desk_crypto_inst",
        asOf: formatAsOfDate(btcOpt?.ts ?? worstPeg?.ts ?? crypto?.as_of),
        seriesId: "DERIBIT:BTC_DVOL"
      })
    }

    const tightestComex = (metals?.comex_stocks ?? []).reduce<{ metal: string; pct: number; ts: string | null } | null>(
      (acc, c) => {
        if (!isNum(c.registered_pct)) return acc
        if (!acc || c.registered_pct < acc.pct) {
          return { metal: c.metal, pct: c.registered_pct, ts: c.ts ?? null }
        }
        return acc
      },
      null
    )
    const crudeEia = metals?.eia_weekly?.rows?.find((r) => r.series_id === "WCESTUS1")
    if (tightestComex || crudeEia) {
      const tight = tightestComex !== null && tightestComex.pct <= 20
      const comexCode =
        tightestComex?.metal.toUpperCase() === "SILVER"
          ? "SI"
          : tightestComex?.metal.toUpperCase() === "COPPER"
            ? "HG"
            : "GC"
      out.push({
        id: "phys_comm",
        label: "COMEX · EIA",
        value: tightestComex ? `${tightestComex.metal} ${tightestComex.pct.toFixed(1)}%` : "—",
        sub: crudeEia ? `Crude ${formatEiaWowChange(crudeEia.wow_change, crudeEia.unit)}` : "Physical Supply",
        badge: tight
          ? isId
            ? "KETAT"
            : "TIGHT"
          : isId
            ? "PASOKAN AMAN"
            : "SUPPLY OK",
        variant: tight ? "warn" : "secondary",
        targetPage: "desk_commodities",
        asOf: formatAsOfDate(tightestComex?.ts ?? crudeEia?.ts ?? metals?.as_of),
        seriesId: tightestComex ? `COMEX:${comexCode}_REG_PCT` : "EIA:CRUDE_COMMERCIAL"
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

function renderTileLabel(tile: StressTile) {
  if (tile.id === "ofr_fsi") {
    return (
      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
        <GlossaryTerm termKey="ofr_stfm_fsi" label="OFR FSI" className="text-[9px]" />
        <span>·</span>
        <GlossaryTerm termKey="ofr_dvp_repo" label="DVP−SOFR" className="text-[9px]" />
      </span>
    )
  }
  if (tile.id === "vol_surface") {
    return (
      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
        <GlossaryTerm termKey="vvix_cor_vol" label="VVIX/COR1M" className="text-[9px]" />
      </span>
    )
  }
  if (tile.id === "basis_trade") {
    return (
      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
        <GlossaryTerm termKey="treasury_basis_trade_squeeze" label="UST Basis" className="text-[9px]" />
      </span>
    )
  }
  if (tile.id === "worst_xccy") {
    return (
      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
        <GlossaryTerm termKey="fx_xccy_cip_basis" label="XCCY 3M" className="text-[9px]" />
      </span>
    )
  }
  if (tile.id === "crypto_inst") {
    return (
      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
        <GlossaryTerm termKey="deribit_dvol_skew" label="BTC DVOL" className="text-[9px]" />
      </span>
    )
  }
  if (tile.id === "phys_comm") {
    return (
      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
        <GlossaryTerm termKey="comex_registered_eligible" label="COMEX" className="text-[9px]" />
        <span>· EIA</span>
      </span>
    )
  }
  return (
    <span className="truncate font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
      {tile.label}
    </span>
  )
}

export function OverviewInstStressStrip({
  isId,
  deepBundles,
  onNavigatePage,
  onOpenSeriesProvenance
}: OverviewInstStressStripProps) {
  const { openSeriesProvenance } = useTerminal()
  const handleProvenance = onOpenSeriesProvenance ?? openSeriesProvenance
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
              {isId ? "Monitor Stres Institusi Live · 4 Meja Khusus" : "Live Institutional Stress Strip · 4 Dedicated Desks"}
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
          <GlossaryTerm termKey="move_skew_vol" label="MOVE" className="font-mono-num text-[10px]" />
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId
            ? "Klik panel mana saja untuk membuka Meja Institusi lengkap"
            : "Click any panel to open its full Institutional Desk"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {tiles.tiles.map((t) => (
          <div
            key={t.id}
            className="flex flex-col justify-between gap-1 rounded-[5px] border border-border bg-secondary/40 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
          >
            <div className="flex items-center justify-between gap-1">
              {renderTileLabel(t)}
              <Badge variant={t.variant} className="shrink-0 text-[8px]">
                {t.badge}
              </Badge>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage(t.targetPage)}
              className="w-full cursor-pointer text-left"
            >
              <div className="font-mono-num truncate text-xs font-semibold text-foreground">
                {t.value}
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-1">
                <span className="font-mono-num truncate text-[9px] text-[var(--ink-secondary)]">
                  {t.sub}
                </span>
                <ArrowRight size={10} className="shrink-0 text-[var(--accent-phi)]" />
              </div>
            </button>
            <div className="font-mono-num flex items-center justify-between gap-1 border-t border-border/50 pt-1 text-[9px] text-[var(--ink-muted)]">
              <span className="truncate">{t.asOf ?? "—"}</span>
              {t.seriesId && (
                <button
                  type="button"
                  onClick={() => handleProvenance(t.seriesId!)}
                  aria-label={isId ? `Audit seri ${t.seriesId}` : `Inspect provenance ${t.seriesId}`}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-[var(--ink-muted)] hover:text-[var(--accent-phi)]"
                >
                  <GitBranch size={10} aria-hidden="true" />
                  <span>{isId ? "Audit" : "Audit"}</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
