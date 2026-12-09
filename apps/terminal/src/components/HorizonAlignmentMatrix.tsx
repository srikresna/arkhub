import { useMemo, useState } from "react"
import { ArrowsLeftRight, ShieldWarning, Star } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactItem } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { isAssetDisplayOnlyPendingRq09 } from "@/workspaces/impact/impactHelpers"

export type AlignmentStatus =
  | "HIGH CONVICTION ALIGNED"
  | "PULLBACK WINDOW"
  | "REVERSAL WARNING"
  | "CHOP"

interface AlignmentRow {
  readonly asset: AssetImpactItem
  readonly score20d: number
  readonly verdict20d: AssetImpactItem["verdict"]
  readonly scoreFast: number | null
  readonly verdictFast: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D" | null
  readonly structureDir: "BULL" | "BEAR" | "NEUTRAL"
  readonly structurePos52w: number | null
  readonly status: AlignmentStatus
  readonly explainerId: string
  readonly explainerEn: string
  readonly hasVeto: boolean
  readonly isDisplayOnly: boolean
  readonly isDisplayOnlyV2: boolean
}

function isDisplayOnlyV2Asset(asset: AssetImpactItem): boolean {
  const rawAsset = asset as {
    readonly calibration_status?: string | null
    readonly empirical_status?: string | null
  }
  const check = (s: string | null | undefined): boolean =>
    String(s ?? "").trim().toUpperCase() === "DISPLAY_ONLY_RQ09_V2"
  return (
    check(rawAsset.calibration_status) ||
    check(rawAsset.empirical_status) ||
    check(asset.fx_risk_context?.empirical_status) ||
    asset.drivers.some((d) => check(d.calibration_status))
  )
}

function hasActiveVeto(asset: AssetImpactItem): boolean {
  const cryptoCtx = asset.crypto_risk_context
  if (cryptoCtx?.veto_active) return true
  const posture = (cryptoCtx?.posture ?? "").toUpperCase()
  if (posture.includes("VETO")) return true
  if (asset.fx_risk_context?.carry_veto_active) return true
  return false
}

function evaluateStructure(
  asset: AssetImpactItem,
  quadrant: string | null | undefined
): { readonly dir: "BULL" | "BEAR" | "NEUTRAL"; readonly pos52w: number | null } {
  const rawPos52w = asset.price_eod?.range_52w_pos_pct
  const pos52w = typeof rawPos52w === "number" && Number.isFinite(rawPos52w) ? rawPos52w : null
  const chg20d = asset.price_eod?.chg_20d_pct ?? 0
  const qLow = (quadrant ?? "").toLowerCase()

  let bias = 0
  if (pos52w !== null) {
    if (pos52w >= 65) bias += 1
    else if (pos52w <= 35) bias -= 1
  }

  if (chg20d >= 2.0) bias += 1
  else if (chg20d <= -2.0) bias -= 1

  if (qLow.includes("goldilocks") || qLow.includes("disinflation")) {
    if (asset.group === "INDICES" || asset.group === "CRYPTO") bias += 1
    if (asset.symbol === "DXY") bias -= 1
  } else if (qLow.includes("stagflation")) {
    if (asset.symbol === "XAUUSD" || asset.group === "ENERGY") bias += 1
    if (asset.group === "INDICES" || asset.group === "CRYPTO") bias -= 1
  } else if (qLow.includes("reflation")) {
    if (asset.group === "ENERGY" || asset.symbol === "HG1" || asset.symbol === "XAUUSD") bias += 1
  } else if (qLow.includes("deflation")) {
    if (asset.symbol === "DXY" || asset.symbol === "XAUUSD") bias += 1
    if (asset.group === "ENERGY" || asset.symbol === "HG1") bias -= 1
  }

  if (bias >= 1) return { dir: "BULL", pos52w }
  if (bias <= -1) return { dir: "BEAR", pos52w }
  return { dir: "NEUTRAL", pos52w }
}

export function classifyHorizonRow(
  asset: AssetImpactItem,
  score20d: number,
  verdict20d: AssetImpactItem["verdict"],
  quadrant: string | null | undefined
): AlignmentRow {
  const fast = asset.fast_daily_bias
  const scoreFast =
    typeof fast?.score === "number" && Number.isFinite(fast.score) ? fast.score : null
  const verdictFast = fast?.verdict ?? null
  const structure = evaluateStructure(asset, quadrant)
  const hasVeto = hasActiveVeto(asset)
  const isDisplayOnly = isAssetDisplayOnlyPendingRq09(asset)
  const isDisplayOnlyV2 = isDisplayOnly && isDisplayOnlyV2Asset(asset)

  const dir20 = verdict20d === "TAILWIND" ? 1 : verdict20d === "HEADWIND" ? -1 : 0
  const dirFast = verdictFast === "BULLISH_1_5D" ? 1 : verdictFast === "BEARISH_1_5D" ? -1 : 0
  const dirStruct = structure.dir === "BULL" ? 1 : structure.dir === "BEAR" ? -1 : 0

  let status: AlignmentStatus = "CHOP"
  let explainerId =
    "Sinyal 20D, 1–5D, dan struktur 52W/20D belum sepakat. Hindari overtrade dan tunggu breakout terkonfirmasi."
  let explainerEn =
    "20D, 1–5D, and 52W/20D structure signals lack consensus. Stay selective and wait for a confirmed directional break."

  if (hasVeto) {
    status = "REVERSAL WARNING"
    explainerId =
      dir20 > 0 || dirFast > 0
        ? "Veto risiko aktif meski ada pantulan jangka pendek. Risiko bull-trap tinggi, batasi ukuran posisi long pada 0×."
        : "Veto risiko aktif sejalan dengan tekanan turun. Pertahankan posisi datar atau defensif dan batasi ukuran long pada 0×."
    explainerEn =
      dir20 > 0 || dirFast > 0
        ? "Risk veto is active despite short-term bounce. Elevated bull-trap risk; cap long size at 0×."
        : "Risk veto is active alongside downside pressure. Stay flat or defensive and cap long size at 0×."
  } else if (dir20 !== 0 && dirFast === dir20 && (dirStruct === dir20 || dirStruct === 0)) {
    status = "HIGH CONVICTION ALIGNED"
    explainerId =
      dir20 > 0
        ? "Makro 20D mendukung, momentum 1–5D bullish, dan struktur 52W/20D searah. Fokus utama untuk swing long."
        : "Makro 20D menekan dan momentum 1–5D bearish searah. Tekanan turun terkonfirmasi lintas horizon."
    explainerEn =
      dir20 > 0
        ? "20D macro tailwind, 1–5D bullish momentum, and 52W/20D structure agree. Highest-conviction swing long focus."
        : "20D macro headwind and 1–5D bearish momentum align. Downside pressure is confirmed across horizons."
  } else if (dir20 !== 0 && dirStruct === dir20 && dirFast === -dir20) {
    status = "PULLBACK WINDOW"
    explainerId =
      dir20 > 0
        ? "Tren makro 20D dan struktur 52W/20D masih naik, sementara 1–5D terkoreksi. Pantau area support untuk entry pullback."
        : "Tren makro 20D dan struktur 52W/20D masih turun, sementara 1–5D memantul sementara. Pantau resisten untuk fade."
    explainerEn =
      dir20 > 0
        ? "20D macro and 52W/20D structure remain constructive while 1–5D pulls back. Watch key support for swing entry."
        : "20D macro and 52W/20D structure remain bearish while 1–5D bounces. Watch resistance for rally-fade setups."
  } else if (dirStruct !== 0 && dir20 === -dirStruct && (dirFast === -dirStruct || dirFast === 0)) {
    status = "REVERSAL WARNING"
    explainerId =
      "Sinyal makro 20D berbalik melawan struktur 52W/20D. Risiko perubahan tren meningkat, perketat trailing stop."
    explainerEn =
      "20D macro regime has flipped against the 52W/20D structure. Structural reversal risk is elevated; tighten trailing stops."
  } else if (dir20 !== 0 && dirFast === -dir20) {
    status = "PULLBACK WINDOW"
    explainerId =
      "Momentum 1–5D berlawanan dengan skor makro 20D. Tunggu 1–5D kembali searah sebelum menambah risiko."
    explainerEn =
      "1–5D fast bias counters the 20D macro score. Wait for short-term price action to realign before scaling risk."
  }

  return {
    asset,
    score20d,
    verdict20d,
    scoreFast,
    verdictFast,
    structureDir: structure.dir,
    structurePos52w: structure.pos52w,
    status,
    explainerId,
    explainerEn,
    hasVeto,
    isDisplayOnly,
    isDisplayOnlyV2
  }
}

function statusBadgeVariant(row: AlignmentRow): "profit" | "loss" | "warn" | "phi" | "secondary" {
  if (row.hasVeto) return "loss"
  if (row.status === "HIGH CONVICTION ALIGNED") {
    if (row.verdict20d === "TAILWIND") return "profit"
    if (row.verdict20d === "HEADWIND") return "loss"
    return "secondary"
  }
  if (row.status === "PULLBACK WINDOW") return "phi"
  if (row.status === "REVERSAL WARNING") return "loss"
  return "secondary"
}

function formatStatusLabel(row: AlignmentRow, isId: boolean): string {
  if (row.hasVeto) return isId ? "Veto Risiko Aktif" : "Risk Veto Active"
  if (row.status === "HIGH CONVICTION ALIGNED") {
    if (row.verdict20d === "HEADWIND") {
      return isId ? "Selaras Bearish" : "Bearish Aligned"
    }
    return isId ? "Selaras Bullish" : "Bullish Aligned"
  }
  if (row.status === "PULLBACK WINDOW") return isId ? "Area Pullback" : "Pullback Window"
  if (row.status === "REVERSAL WARNING") return isId ? "Waspada Reversal" : "Reversal Warning"
  return isId ? "Belum Sepakat" : "Chop"
}

function formatVerdict20dLabel(verdict: AssetImpactItem["verdict"], isId: boolean): string {
  if (verdict === "TAILWIND") return isId ? "Mendukung" : "Tailwind"
  if (verdict === "HEADWIND") return isId ? "Menekan" : "Headwind"
  return isId ? "Campuran" : "Mixed"
}

function formatFastLabel(verdict: AlignmentRow["verdictFast"], isId: boolean): string {
  if (verdict === "BULLISH_1_5D") return "Bullish"
  if (verdict === "BEARISH_1_5D") return "Bearish"
  return isId ? "Netral" : "Neutral"
}

export function formatHorizonFastCell(row: Pick<AlignmentRow, "scoreFast" | "verdictFast">, isId: boolean): string {
  if (row.scoreFast === null) return "—"
  return `${formatFastLabel(row.verdictFast, isId)} ${formatSigned(row.scoreFast, 0)}`
}

export function formatStructureNote(row: Pick<AlignmentRow, "structureDir" | "structurePos52w">, isId: boolean): string {
  const dirLabel =
    row.structureDir === "BULL"
      ? "Bullish"
      : row.structureDir === "BEAR"
        ? "Bearish"
        : isId
          ? "Rentang"
          : "Range"
  const posLabel = row.structurePos52w !== null ? `${row.structurePos52w.toFixed(0)}%` : "—"
  return `${dirLabel} · 52W ${posLabel}`
}

export function HorizonAlignmentMatrix({
  assets,
  liveOverrides,
  quadrant
}: {
  readonly assets: readonly AssetImpactItem[]
  readonly liveOverrides?: ReadonlyMap<string, { readonly score: number; readonly verdict: AssetImpactItem["verdict"] }>
  readonly quadrant?: string | null
}) {
  const { locale, openAssetDeepDive, watchlist, toggleWatchlistSymbol } = useTerminal()
  const isId = locale === "id"
  const [statusFilter, setStatusFilter] = useState<"ALL" | AlignmentStatus>("ALL")
  const watchSet = useMemo(() => new Set(watchlist), [watchlist])

  const rows = useMemo(() => {
    const all = assets.map((asset) => {
      const ov = liveOverrides?.get(asset.symbol)
      return classifyHorizonRow(asset, ov?.score ?? asset.score, ov?.verdict ?? asset.verdict, quadrant)
    })
    const rank: Record<AlignmentStatus, number> = {
      "HIGH CONVICTION ALIGNED": 0,
      "PULLBACK WINDOW": 1,
      "REVERSAL WARNING": 2,
      CHOP: 3
    }
    return all.sort((a, b) => rank[a.status] - rank[b.status] || Math.abs(b.score20d) - Math.abs(a.score20d))
  }, [assets, liveOverrides, quadrant])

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
    for (const r of rows) {
      map[r.status] += 1
      if (r.isDisplayOnly) displayOnly += 1
    }
    return { ...map, displayOnly, pit: rows.length - displayOnly }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <ArrowsLeftRight size={16} className="text-[var(--accent-phi)]" />
          <div>
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              {isId
                ? "Matriks Keselarasan Horizon (20D vs 1–5D vs Struktur 52W/20D)"
                : "Horizon Alignment Matrix (20D vs 1–5D vs 52W/20D Structure)"}
            </h3>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? `Pisahkan peluang paling searah dari fase pullback atau potensi reversal lintas ${rows.length} instrumen.`
                : `Separate aligned trends from pullback windows and reversal warnings across all ${rows.length} instruments.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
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
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-secondary/40 text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="px-3 py-2">{isId ? "Aset" : "Asset"}</th>
              <th className="px-3 py-2">
                {counts.displayOnly > 0
                  ? `20D Signal (${counts.pit} PIT / ${counts.displayOnly} Display)`
                  : isId
                    ? "Sinyal 20D PIT"
                    : "20D PIT Signal"}
              </th>
              <th className="px-3 py-2">{isId ? "1–5D Cepat" : "1–5D Fast"}</th>
              <th className="px-3 py-2">{isId ? "Struktur 52W/20D" : "52W/20D Structure"}</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">{isId ? "Penjelasan Konflik / Aksi" : "Conflict / Action Explainer"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filtered.map((row) => {
              const watched = watchSet.has(row.asset.symbol)
              return (
                <tr
                  key={row.asset.symbol}
                  tabIndex={0}
                  onClick={() => openAssetDeepDive(row.asset.symbol)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      openAssetDeepDive(row.asset.symbol)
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
                          toggleWatchlistSymbol(row.asset.symbol)
                        }}
                        aria-label={`Toggle ${row.asset.symbol} watchlist`}
                        className={cn(
                          "cursor-pointer",
                          watched ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)] hover:text-foreground"
                        )}
                      >
                        <Star size={12} weight={watched ? "fill" : "regular"} />
                      </button>
                      <span className="font-mono-num font-semibold text-foreground">
                        {row.asset.symbol}
                      </span>
                      {row.hasVeto && (
                        <ShieldWarning size={12} className="text-[var(--semantic-loss)]" />
                      )}
                      {row.isDisplayOnly && (
                        <Badge variant="warn" className="text-[9px]">
                          {row.isDisplayOnlyV2 ? "DISPLAY ONLY (RQ-09v2)" : "DISPLAY ONLY (RQ-09)"}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap">
                    <Badge
                      variant={
                        row.verdict20d === "TAILWIND"
                          ? "profit"
                          : row.verdict20d === "HEADWIND"
                            ? "loss"
                            : "warn"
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
                  <td className="min-w-[260px] px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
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
