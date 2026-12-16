import { useMemo, useState } from "react"
import { ArrowsLeftRight, ShieldWarning, Star } from "@phosphor-icons/react"
import type { DecisionActionBucket } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactItem, WatchDecisionSheetResponse, WatchGexCtaResponse } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { isAssetDisplayOnlyPendingRq09 } from "@/workspaces/impact/impactHelpers"
import {
  normalizeDecisionSheetResponse,
  type NormalizedActionSheetRow
} from "@/workspaces/overview/dailyActionSheetHelpers"

export type AlignmentStatus =
  | "HIGH CONVICTION ALIGNED"
  | "PULLBACK WINDOW"
  | "REVERSAL WARNING"
  | "CHOP"

export type DealerGexRegime = "POS_GEX" | "NEG_GEX"

export interface HorizonEmpiricalExtras {
  readonly actionBucket?: DecisionActionBucket | null
  readonly maxRiskScalar?: number | null
  readonly vetoActive?: boolean
  readonly gexRegime?: DealerGexRegime | null
  readonly ruleFired?: string | null
}

export interface AlignmentRow {
  readonly asset: AssetImpactItem
  readonly score20d: number
  readonly verdict20d: AssetImpactItem["verdict"]
  readonly scoreFast: number | null
  readonly verdictFast: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D" | null
  readonly structureDir: "BULL" | "BEAR" | "NEUTRAL"
  readonly structurePos52w: number | null
  readonly actionBucket: DecisionActionBucket | null
  readonly maxRiskScalar: number | null
  readonly gexRegime: DealerGexRegime | null
  readonly status: AlignmentStatus
  readonly explainerId: string
  readonly explainerEn: string
  readonly hasVeto: boolean
  readonly isDisplayOnly: boolean
  readonly isDisplayOnlyV2: boolean
}

type Rec = Record<string, unknown>

const asRec = (v: unknown): Rec | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null

const asNum = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

function normalizeGexRegimeToken(raw: unknown, netGex: number | null = null): DealerGexRegime | null {
  const token = String(raw ?? "").trim().toUpperCase()
  if (token === "NEG_GAMMA" || token === "ALL_NEG_GEX" || token === "NEG_GEX" || token === "SHORT_GAMMA") {
    return "NEG_GEX"
  }
  if (token === "POS_GAMMA" || token === "ALL_POS_GEX" || token === "POS_GEX" || token === "LONG_GAMMA") {
    return "POS_GEX"
  }
  if (netGex !== null && Number.isFinite(netGex)) {
    return netGex < 0 ? "NEG_GEX" : netGex > 0 ? "POS_GEX" : null
  }
  return null
}

export function extractGexRegimeMap(
  gexCtaData?: WatchGexCtaResponse | null
): ReadonlyMap<string, DealerGexRegime> {
  const map = new Map<string, DealerGexRegime>()
  const root = asRec(gexCtaData)
  const gex = asRec(root?.gex) ?? asRec(asRec(root?.gexCta)?.gex)
  const rawProducts = gex?.products
  const list: Rec[] = Array.isArray(rawProducts)
    ? rawProducts.map(asRec).filter((x): x is Rec => x !== null)
    : asRec(rawProducts)
      ? Object.entries(asRec(rawProducts)!).map(([symbol, entry]) => ({ symbol, ...(asRec(entry) ?? {}) }))
      : []

  for (const prod of list) {
    const sym = String(prod.symbol ?? "").trim().toUpperCase()
    if (!sym) continue
    const net = asNum(prod.netGexUsd1Pct ?? prod.net_gex_usd_1pct)
    const regime = normalizeGexRegimeToken(prod.regime ?? prod.gexRegime ?? prod.gex_regime, net)
    if (regime) map.set(sym, regime)
  }
  return map
}

function isDisplayOnlyV2Asset(asset: AssetImpactItem): boolean {
  const raw = asset as { readonly calibration_status?: string | null; readonly empirical_status?: string | null }
  const isV2 = (s: string | null | undefined) => String(s ?? "").trim().toUpperCase() === "DISPLAY_ONLY_RQ09_V2"
  return (
    isV2(raw.calibration_status) ||
    isV2(raw.empirical_status) ||
    isV2(asset.fx_risk_context?.empirical_status) ||
    asset.drivers.some((d) => isV2(d.calibration_status))
  )
}

function hasActiveVeto(asset: AssetImpactItem): boolean {
  const cryptoCtx = asset.crypto_risk_context
  if (cryptoCtx?.veto_active || (cryptoCtx?.posture ?? "").toUpperCase().includes("VETO")) return true
  return Boolean(asset.fx_risk_context?.carry_veto_active)
}

function evaluateEmpiricalStructure(
  asset: AssetImpactItem
): { readonly dir: "BULL" | "BEAR" | "NEUTRAL"; readonly pos52w: number | null } {
  const rawPos52w = asset.price_eod?.range_52w_pos_pct
  const pos52w = typeof rawPos52w === "number" && Number.isFinite(rawPos52w) ? rawPos52w : null
  const chg20d = asset.price_eod?.chg_20d_pct
  let bias = 0
  if (pos52w !== null) bias += pos52w >= 65 ? 1 : pos52w <= 35 ? -1 : 0
  if (typeof chg20d === "number" && Number.isFinite(chg20d)) {
    bias += chg20d >= 2 ? 1 : chg20d <= -2 ? -1 : 0
  }
  return { dir: bias >= 1 ? "BULL" : bias <= -1 ? "BEAR" : "NEUTRAL", pos52w }
}

export function classifyHorizonRow(
  asset: AssetImpactItem,
  score20d: number,
  verdict20d: AssetImpactItem["verdict"],
  _quadrant?: string | null,
  extras?: HorizonEmpiricalExtras
): AlignmentRow {
  const fast = asset.fast_daily_bias
  const scoreFast = typeof fast?.score === "number" && Number.isFinite(fast.score) ? fast.score : null
  const verdictFast = fast?.verdict ?? null
  const structure = evaluateEmpiricalStructure(asset)
  const actionBucket = extras?.actionBucket ?? null
  const maxRiskScalar =
    typeof extras?.maxRiskScalar === "number" && Number.isFinite(extras.maxRiskScalar)
      ? extras.maxRiskScalar
      : null
  const gexRegime = extras?.gexRegime ?? null
  const hasVeto =
    Boolean(extras?.vetoActive) ||
    actionBucket === "FLAT_VETOED" ||
    (maxRiskScalar !== null && maxRiskScalar <= 0) ||
    hasActiveVeto(asset)
  const isDisplayOnly = isAssetDisplayOnlyPendingRq09(asset)
  const isDisplayOnlyV2 = isDisplayOnly && isDisplayOnlyV2Asset(asset)

  const dir20 = verdict20d === "TAILWIND" ? 1 : verdict20d === "HEADWIND" ? -1 : 0
  const dirFast = verdictFast === "BULLISH_1_5D" ? 1 : verdictFast === "BEARISH_1_5D" ? -1 : 0
  const dirStruct = structure.dir === "BULL" ? 1 : structure.dir === "BEAR" ? -1 : 0
  const scaleTxt = maxRiskScalar !== null ? `${maxRiskScalar.toFixed(2)}×` : "aktif"
  const scaleTxtEn = maxRiskScalar !== null ? `${maxRiskScalar.toFixed(2)}×` : "active"
  const gexNoteId = gexRegime === "NEG_GEX" ? " Waspadai amplifikasi NEG GEX." : ""
  const gexNoteEn = gexRegime === "NEG_GEX" ? " Mind NEG GEX volatility amplification." : ""

  let status: AlignmentStatus = "CHOP"
  let explainerId = "Sinyal 20D, 1–5D, dan struktur empiris belum sepakat. Tunggu konfluensi terkonfirmasi."
  let explainerEn = "20D swing, 1–5D fast bias, and empirical structure lack consensus. Wait for confirmed confluence."

  if (hasVeto) {
    status = "REVERSAL WARNING"
    explainerId = "Veto atau batas risiko aktif (0.00×). Tahan posisi datar hingga gerbang risiko kembali bersih."
    explainerEn = "Risk veto or zero-risk cap active (0.00×). Stay flat until risk gates clear."
  } else if (actionBucket === "TOP_LONGS" || actionBucket === "TOP_SHORTS") {
    if (dir20 !== 0 && dirFast === -dir20) {
      status = "PULLBACK WINDOW"
      explainerId =
        actionBucket === "TOP_LONGS"
          ? `Action Sheet ${actionBucket} (${scaleTxt}), namun 1–5D terkoreksi. Pantau support pullback.`
          : `Action Sheet ${actionBucket} (${scaleTxt}), namun 1–5D memantul. Pantau resisten fade.`
      explainerEn =
        actionBucket === "TOP_LONGS"
          ? `Action Sheet ${actionBucket} (${scaleTxtEn}) while 1–5D pulls back. Watch pullback support.`
          : `Action Sheet ${actionBucket} (${scaleTxtEn}) while 1–5D bounces. Watch fade resistance.`
    } else {
      status = "HIGH CONVICTION ALIGNED"
      explainerId = `Terkonfirmasi empiris ${actionBucket} (${scaleTxt}) dengan makro 20D & 1–5D searah.${gexNoteId}`
      explainerEn = `Empirically confirmed ${actionBucket} (${scaleTxtEn}) across 20D & 1–5D horizons.${gexNoteEn}`
    }
  } else if (actionBucket === "WAIT_PULLBACK") {
    status = "PULLBACK WINDOW"
    explainerId = "Action Sheet menandai WAIT PULLBACK: hindari mengejar harga, tunggu retracement."
    explainerEn = "Action Sheet flags WAIT PULLBACK: avoid chasing extended price, wait for retracement."
  } else if (dir20 !== 0 && dirFast === dir20 && (dirStruct === dir20 || dirStruct === 0)) {
    status = "HIGH CONVICTION ALIGNED"
    explainerId = dir20 > 0
      ? "Makro 20D mendukung, momentum 1–5D bullish, dan struktur 52W/20D searah."
      : "Makro 20D menekan dan momentum 1–5D bearish searah lintas horizon."
    explainerEn = dir20 > 0
      ? "20D macro tailwind, 1–5D bullish momentum, and 52W/20D structure align."
      : "20D macro headwind and 1–5D bearish momentum align across horizons."
  } else if (dir20 !== 0 && dirStruct === dir20 && dirFast === -dir20) {
    status = "PULLBACK WINDOW"
    explainerId = dir20 > 0
      ? "Tren 20D dan struktur 52W/20D masih naik sementara 1–5D terkoreksi. Pantau support."
      : "Tren 20D dan struktur 52W/20D masih turun sementara 1–5D memantul. Pantau resisten."
    explainerEn = dir20 > 0
      ? "20D macro and 52W/20D structure stay constructive while 1–5D pulls back. Watch support."
      : "20D macro and 52W/20D structure stay bearish while 1–5D bounces. Watch resistance."
  } else if (dirStruct !== 0 && dir20 === -dirStruct && (dirFast === -dirStruct || dirFast === 0)) {
    status = "REVERSAL WARNING"
    explainerId = "Sinyal makro 20D berbalik melawan struktur 52W/20D. Perketat manajemen risiko."
    explainerEn = "20D macro score flipped against 52W/20D price structure. Tighten trailing stops."
  } else if (dir20 !== 0 && dirFast === -dir20) {
    status = "PULLBACK WINDOW"
    explainerId = "Momentum 1–5D berlawanan dengan skor 20D. Tunggu 1–5D kembali searah."
    explainerEn = "1–5D fast bias counters the 20D macro score. Wait for short-term realignment."
  }

  return {
    asset,
    score20d,
    verdict20d,
    scoreFast,
    verdictFast,
    structureDir: structure.dir,
    structurePos52w: structure.pos52w,
    actionBucket,
    maxRiskScalar,
    gexRegime,
    status,
    explainerId,
    explainerEn,
    hasVeto,
    isDisplayOnly,
    isDisplayOnlyV2
  }
}

function statusBadgeVariant(row: AlignmentRow): "profit" | "loss" | "warn" | "phi" | "secondary" {
  if (row.hasVeto || row.status === "REVERSAL WARNING") return "loss"
  if (row.status === "HIGH CONVICTION ALIGNED") {
    if (row.verdict20d === "TAILWIND" || row.actionBucket === "TOP_LONGS") return "profit"
    if (row.verdict20d === "HEADWIND" || row.actionBucket === "TOP_SHORTS") return "loss"
    return "secondary"
  }
  return row.status === "PULLBACK WINDOW" ? "phi" : "secondary"
}

function formatStatusLabel(row: AlignmentRow, isId: boolean): string {
  if (row.hasVeto) return isId ? "Veto Risiko Aktif" : "Risk Veto Active"
  if (row.status === "HIGH CONVICTION ALIGNED") {
    const isShort = row.verdict20d === "HEADWIND" || row.actionBucket === "TOP_SHORTS"
    return isShort ? (isId ? "Selaras Bearish" : "Bearish Aligned") : isId ? "Selaras Bullish" : "Bullish Aligned"
  }
  if (row.status === "PULLBACK WINDOW") return isId ? "Area Pullback" : "Pullback Window"
  if (row.status === "REVERSAL WARNING") return isId ? "Waspada Reversal" : "Reversal Warning"
  return isId ? "Belum Sepakat" : "Chop"
}

const formatActionBucketLabel = (bucket: DecisionActionBucket): string =>
  bucket === "TOP_LONGS"
    ? "TOP LONGS"
    : bucket === "TOP_SHORTS"
      ? "TOP SHORTS"
      : bucket === "WAIT_PULLBACK"
        ? "WAIT PULLBACK"
        : "FLAT / VETO"

const actionBucketVariant = (bucket: DecisionActionBucket): "profit" | "loss" | "phi" | "secondary" =>
  bucket === "TOP_LONGS" ? "profit" : bucket === "TOP_SHORTS" ? "loss" : bucket === "WAIT_PULLBACK" ? "phi" : "secondary"

const formatVerdict20dLabel = (v: AssetImpactItem["verdict"], isId: boolean): string =>
  v === "TAILWIND" ? (isId ? "Mendukung" : "Tailwind") : v === "HEADWIND" ? (isId ? "Menekan" : "Headwind") : isId ? "Campuran" : "Mixed"

export function formatHorizonFastCell(
  row: Pick<AlignmentRow, "scoreFast" | "verdictFast">,
  isId: boolean
): string {
  if (row.scoreFast === null) return "—"
  const label =
    row.verdictFast === "BULLISH_1_5D" ? "Bullish" : row.verdictFast === "BEARISH_1_5D" ? "Bearish" : isId ? "Netral" : "Neutral"
  return `${label} ${formatSigned(row.scoreFast, 0)}`
}

export function formatStructureNote(
  row: Pick<AlignmentRow, "structureDir" | "structurePos52w">,
  isId: boolean
): string {
  const dirLabel = row.structureDir === "BULL" ? "Bullish" : row.structureDir === "BEAR" ? "Bearish" : isId ? "Rentang" : "Range"
  return `${dirLabel} · 52W ${row.structurePos52w !== null ? `${row.structurePos52w.toFixed(0)}%` : "—"}`
}

export function HorizonAlignmentMatrixView({
  isId,
  assets,
  liveOverrides,
  quadrant,
  decisionSheetData,
  gexCtaData,
  watchlist,
  onOpenAssetDeepDive,
  onToggleWatchlistSymbol
}: {
  readonly isId: boolean
  readonly assets: readonly AssetImpactItem[]
  readonly liveOverrides?: ReadonlyMap<string, { readonly score: number; readonly verdict: AssetImpactItem["verdict"] }>
  readonly quadrant?: string | null
  readonly decisionSheetData?: WatchDecisionSheetResponse | null
  readonly gexCtaData?: WatchGexCtaResponse | null
  readonly watchlist: readonly string[]
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onToggleWatchlistSymbol: (symbol: string) => void
}) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | AlignmentStatus>("ALL")
  const watchSet = useMemo(() => new Set(watchlist), [watchlist])

  const sheetBySymbol = useMemo(() => {
    const map = new Map<string, NormalizedActionSheetRow>()
    if (!decisionSheetData) return map
    for (const item of normalizeDecisionSheetResponse(decisionSheetData, { quadrant }).items) {
      map.set(item.symbol.toUpperCase(), item)
    }
    return map
  }, [decisionSheetData, quadrant])

  const gexBySymbol = useMemo(() => extractGexRegimeMap(gexCtaData), [gexCtaData])

  const rows = useMemo(() => {
    const rank: Record<AlignmentStatus, number> = {
      "HIGH CONVICTION ALIGNED": 0,
      "PULLBACK WINDOW": 1,
      "REVERSAL WARNING": 2,
      CHOP: 3
    }
    return assets
      .map((asset) => {
        const sym = asset.symbol.toUpperCase()
        const ov = liveOverrides?.get(asset.symbol)
        const sheetRow = sheetBySymbol.get(sym) ?? null
        const gexRegime = gexBySymbol.get(sym) ?? normalizeGexRegimeToken(sheetRow?.gexRegime)
        return classifyHorizonRow(asset, ov?.score ?? asset.score, ov?.verdict ?? asset.verdict, quadrant, {
          actionBucket: sheetRow?.bucket ?? null,
          maxRiskScalar: sheetRow?.maxRiskScalar ?? null,
          vetoActive: sheetRow?.vetoActive ?? false,
          gexRegime,
          ruleFired: sheetRow?.ruleFired ?? null
        })
      })
      .sort((a, b) => rank[a.status] - rank[b.status] || Math.abs(b.score20d) - Math.abs(a.score20d))
  }, [assets, liveOverrides, quadrant, sheetBySymbol, gexBySymbol])

  const filtered = useMemo(
    () => (statusFilter === "ALL" ? rows : rows.filter((r) => r.status === statusFilter)),
    [rows, statusFilter]
  )

  const counts = useMemo(() => {
    const map: Record<AlignmentStatus, number> = {
      "HIGH CONVICTION ALIGNED": 0,
      "PULLBACK WINDOW": 0,
      "REVERSAL WARNING": 0,
      CHOP: 0
    }
    let displayOnly = 0
    let negGex = 0
    let posGex = 0
    for (const r of rows) {
      map[r.status] += 1
      if (r.isDisplayOnly) displayOnly += 1
      if (r.gexRegime === "NEG_GEX") negGex += 1
      if (r.gexRegime === "POS_GEX") posGex += 1
    }
    return { ...map, displayOnly, pit: rows.length - displayOnly, negGex, posGex }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <ArrowsLeftRight size={16} className="shrink-0 text-[var(--accent-phi)]" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              {isId
                ? "Matriks Keselarasan Horizon Empiris (20D vs 1–5D vs Action Sheet & GEX)"
                : "Empirical Horizon Alignment Matrix (20D vs 1–5D vs Action Sheet & GEX)"}
            </h3>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? `Keselarasan empiris lintas ${rows.length} instrumen dengan skala risiko Action Sheet dan rezim Dealer GEX.`
                : `Empirical alignment across all ${rows.length} instruments wired to Action Sheet risk scalars and Dealer GEX regimes.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {counts.posGex > 0 || counts.negGex > 0 ? (
            <span className="font-mono-num mr-1 inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2 py-1 text-[10px] text-[var(--ink-secondary)]">
              <span>GEX</span>
              <strong className="text-[var(--semantic-profit)]">+{counts.posGex}</strong>
              <span>/</span>
              <strong className="text-[var(--semantic-loss)]">-{counts.negGex}</strong>
            </span>
          ) : null}
          {(
            [
              ["ALL", isId ? `Semua (${rows.length})` : `All (${rows.length})`],
              ["HIGH CONVICTION ALIGNED", `${isId ? "Selaras" : "Aligned"} (${counts["HIGH CONVICTION ALIGNED"]})`],
              ["PULLBACK WINDOW", `Pullback (${counts["PULLBACK WINDOW"]})`],
              ["REVERSAL WARNING", `${isId ? "Reversal / Veto" : "Reversal / Veto"} (${counts["REVERSAL WARNING"]})`],
              ["CHOP", `${isId ? "Campuran" : "Chop"} (${counts.CHOP})`]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={cn(
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors sm:min-h-7",
                statusFilter === key
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="font-mono-num flex items-center justify-end border-b border-border/60 bg-secondary/20 px-3 py-1 text-[10px] text-[var(--ink-muted)] sm:hidden">
        {isId ? "Geser ke kanan untuk melihat semua kolom →" : "Swipe right to inspect all columns →"}
      </div>

      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-secondary/40 text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="px-3 py-2">{isId ? "Aset & GEX" : "Asset & GEX"}</th>
              <th className="px-3 py-2">
                {counts.displayOnly > 0
                  ? `20D Swing (${counts.pit} PIT / ${counts.displayOnly} Display)`
                  : isId
                    ? "Swing 20D PIT"
                    : "20D PIT Swing"}
              </th>
              <th className="px-3 py-2">{isId ? "1–5D Cepat" : "1–5D Fast"}</th>
              <th className="px-3 py-2">{isId ? "Action & Skala" : "Action & Scale"}</th>
              <th className="px-3 py-2">{isId ? "Struktur 52W/20D" : "52W/20D Structure"}</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">{isId ? "Penjelasan Empiris" : "Empirical Explainer"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.map((row) => {
              const watched = watchSet.has(row.asset.symbol)
              return (
                <tr
                  key={row.asset.symbol}
                  tabIndex={0}
                  onClick={() => onOpenAssetDeepDive(row.asset.symbol)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onOpenAssetDeepDive(row.asset.symbol)
                    }
                  }}
                  className="cursor-pointer transition-colors hover:bg-secondary/45 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                >
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleWatchlistSymbol(row.asset.symbol)
                        }}
                        aria-label={`Toggle ${row.asset.symbol} watchlist`}
                        className={cn(
                          "cursor-pointer",
                          watched ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)] hover:text-foreground"
                        )}
                      >
                        <Star size={12} weight={watched ? "fill" : "regular"} />
                      </button>
                      <span className="font-mono-num font-semibold text-foreground">{row.asset.symbol}</span>
                      {row.hasVeto ? <ShieldWarning size={12} className="text-[var(--semantic-loss)]" /> : null}
                      {row.gexRegime ? (
                        <Badge
                          variant={row.gexRegime === "NEG_GEX" ? "loss" : "profit"}
                          className="font-mono-num text-[9px]"
                        >
                          {row.gexRegime === "NEG_GEX" ? "NEG GEX" : "POS GEX"}
                        </Badge>
                      ) : null}
                      {row.isDisplayOnly ? (
                        <Badge variant="warn" className="text-[9px]">
                          {row.isDisplayOnlyV2 ? "DISPLAY ONLY (RQ-09v2)" : "DISPLAY ONLY (RQ-09)"}
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap">
                    <Badge
                      variant={
                        row.verdict20d === "TAILWIND" ? "profit" : row.verdict20d === "HEADWIND" ? "loss" : "warn"
                      }
                      className="text-[10px]"
                    >
                      {formatVerdict20dLabel(row.verdict20d, isId)} {formatSigned(row.score20d, 0)}
                    </Badge>
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap">
                    {row.scoreFast === null ? (
                      <span className="text-[var(--ink-muted)]">—</span>
                    ) : (
                      <Badge
                        variant={
                          row.verdictFast === "BULLISH_1_5D"
                            ? "profit"
                            : row.verdictFast === "BEARISH_1_5D"
                              ? "loss"
                              : "secondary"
                        }
                        className="text-[10px]"
                      >
                        {formatHorizonFastCell(row, isId)}
                      </Badge>
                    )}
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap">
                    {row.actionBucket ? (
                      <Badge variant={actionBucketVariant(row.actionBucket)} className="text-[10px]">
                        {formatActionBucketLabel(row.actionBucket)}
                        {row.maxRiskScalar !== null ? ` · ${row.maxRiskScalar.toFixed(2)}×` : ""}
                      </Badge>
                    ) : row.maxRiskScalar !== null ? (
                      <span className="text-[11px] text-[var(--ink-secondary)]">{row.maxRiskScalar.toFixed(2)}×</span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">—</span>
                    )}
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap text-[11px]">
                    <span
                      className={cn(
                        "font-semibold",
                        row.structureDir === "BULL"
                          ? "text-[var(--semantic-profit)]"
                          : row.structureDir === "BEAR"
                            ? "text-[var(--semantic-loss)]"
                            : "text-[var(--ink-secondary)]"
                      )}
                    >
                      {formatStructureNote(row, isId)}
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Badge variant={statusBadgeVariant(row)} className="text-[10px]">
                      {formatStatusLabel(row, isId)}
                    </Badge>
                  </td>
                  <td className="min-w-[240px] px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
                    {isId ? row.explainerId : row.explainerEn}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

export function HorizonAlignmentMatrix({
  assets,
  liveOverrides,
  quadrant,
  decisionSheetData,
  gexCtaData
}: {
  readonly assets: readonly AssetImpactItem[]
  readonly liveOverrides?: ReadonlyMap<string, { readonly score: number; readonly verdict: AssetImpactItem["verdict"] }>
  readonly quadrant?: string | null
  readonly decisionSheetData?: WatchDecisionSheetResponse | null
  readonly gexCtaData?: WatchGexCtaResponse | null
}) {
  const { locale, openAssetDeepDive, watchlist, toggleWatchlistSymbol } = useTerminal()
  return (
    <HorizonAlignmentMatrixView
      isId={locale === "id"}
      assets={assets}
      liveOverrides={liveOverrides}
      quadrant={quadrant}
      decisionSheetData={decisionSheetData}
      gexCtaData={gexCtaData}
      watchlist={watchlist}
      onOpenAssetDeepDive={openAssetDeepDive}
      onToggleWatchlistSymbol={toggleWatchlistSymbol}
    />
  )
}
