import { useMemo, useState } from "react"
import { ArrowsLeftRight, ShieldWarning, Star } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactItem } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

export type AlignmentStatus =
  | "HIGH CONVICTION ALIGNED"
  | "PULLBACK WINDOW"
  | "REVERSAL WARNING"
  | "CHOP"

interface AlignmentRow {
  readonly asset: AssetImpactItem
  readonly score20d: number
  readonly verdict20d: AssetImpactItem["verdict"]
  readonly scoreFast: number
  readonly verdictFast: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D"
  readonly cycle60d: "BULL" | "BEAR" | "NEUTRAL"
  readonly cycle60dNote: string
  readonly status: AlignmentStatus
  readonly explainerId: string
  readonly explainerEn: string
  readonly hasVeto: boolean
}

function evaluate60dCycle(
  asset: AssetImpactItem,
  quadrant: string | null | undefined
): { readonly dir: "BULL" | "BEAR" | "NEUTRAL"; readonly label: string } {
  const pos52w = asset.price_eod?.range_52w_pos_pct ?? 50
  const chg20d = asset.price_eod?.chg_20d_pct ?? 0
  const qLow = (quadrant ?? "").toLowerCase()

  let bias = 0
  if (pos52w >= 65) bias += 1
  else if (pos52w <= 35) bias -= 1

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

  if (bias >= 1) return { dir: "BULL", label: `BULL · 52W ${pos52w.toFixed(0)}%` }
  if (bias <= -1) return { dir: "BEAR", label: `BEAR · 52W ${pos52w.toFixed(0)}%` }
  return { dir: "NEUTRAL", label: `RANGE · 52W ${pos52w.toFixed(0)}%` }
}

function classifyRow(
  asset: AssetImpactItem,
  score20d: number,
  verdict20d: AssetImpactItem["verdict"],
  quadrant: string | null | undefined
): AlignmentRow {
  const fast = asset.fast_daily_bias
  const scoreFast = fast?.score ?? 0
  const verdictFast = fast?.verdict ?? "NEUTRAL_1_5D"
  const cycle = evaluate60dCycle(asset, quadrant)
  const hasVeto = Boolean(asset.crypto_risk_context?.veto_active)

  const dir20 = verdict20d === "TAILWIND" ? 1 : verdict20d === "HEADWIND" ? -1 : 0
  const dirFast = verdictFast === "BULLISH_1_5D" ? 1 : verdictFast === "BEARISH_1_5D" ? -1 : 0
  const dir60 = cycle.dir === "BULL" ? 1 : cycle.dir === "BEAR" ? -1 : 0

  let status: AlignmentStatus = "CHOP"
  let explainerId =
    "Sinyal 20D, 1–5D, dan siklus 60D belum sepakat — hindari overtrade, tunggu breakout terkonfirmasi."
  let explainerEn =
    "20D, 1–5D, and 60D signals lack consensus — stay selective and wait for a confirmed directional break."

  if (hasVeto && (dir20 > 0 || dirFast > 0)) {
    status = "REVERSAL WARNING"
    explainerId =
      "Proteksi Risiko Kripto aktif meski ada pantulan jangka pendek — risiko bull-trap tinggi, batasi ukuran 0×."
    explainerEn =
      "Crypto Risk Guardrail is active despite short-term bounce — elevated bull-trap risk, cap long size at 0×."
  } else if (dir20 !== 0 && dirFast === dir20 && (dir60 === dir20 || dir60 === 0)) {
    status = "HIGH CONVICTION ALIGNED"
    explainerId =
      dir20 > 0
        ? "Makro 20D Tailwind, momentum 1–5D Bullish, dan struktur 60D mendukung — prioritas utama untuk swing long."
        : "Makro 20D Headwind dan momentum 1–5D Bearish searah — tekanan turun terkonfirmasi lintas horizon."
    explainerEn =
      dir20 > 0
        ? "20D macro tailwind, 1–5D bullish momentum, and 60D structure agree — highest-conviction swing long focus."
        : "20D macro headwind and 1–5D bearish momentum align — downside pressure confirmed across horizons."
  } else if (dir20 !== 0 && dir60 === dir20 && dirFast === -dir20) {
    status = "PULLBACK WINDOW"
    explainerId =
      dir20 > 0
        ? "Tren makro 20D & siklus 60D masih naik, sementara 1–5D terkoreksi — pantau area support untuk entry pullback."
        : "Tren makro 20D & 60D masih turun, sementara 1–5D memantul sementara — pantau resisten untuk fade."
    explainerEn =
      dir20 > 0
        ? "20D macro and 60D cycle remain constructive while 1–5D pulls back — watch key support for swing entry."
        : "20D macro and 60D cycle remain bearish while 1–5D bounces — watch resistance for rally-fade setups."
  } else if (dir60 !== 0 && dir20 === -dir60 && (dirFast === -dir60 || dirFast === 0)) {
    status = "REVERSAL WARNING"
    explainerId =
      "Angin makro 20D berbalik melawan siklus 60D — rawan perubahan tren besar, perketat trailing stop."
    explainerEn =
      "20D macro regime has flipped against the 60D trend — elevated structural reversal risk, tighten trailing stops."
  } else if (dir20 !== 0 && dirFast === -dir20) {
    status = "PULLBACK WINDOW"
    explainerId =
      "Momentum 1–5D berlawanan dengan skor makro 20D — tunggu 1–5D kembali searah sebelum menambah risiko."
    explainerEn =
      "1–5D fast bias counters the 20D macro score — wait for short-term tape to realign before scaling risk."
  }

  return {
    asset,
    score20d,
    verdict20d,
    scoreFast,
    verdictFast,
    cycle60d: cycle.dir,
    cycle60dNote: cycle.label,
    status,
    explainerId,
    explainerEn,
    hasVeto
  }
}

function statusBadgeVariant(status: AlignmentStatus): "profit" | "loss" | "warn" | "phi" | "secondary" {
  if (status === "HIGH CONVICTION ALIGNED") return "profit"
  if (status === "PULLBACK WINDOW") return "phi"
  if (status === "REVERSAL WARNING") return "loss"
  return "secondary"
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
      return classifyRow(asset, ov?.score ?? asset.score, ov?.verdict ?? asset.verdict, quadrant)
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
    for (const r of rows) map[r.status] += 1
    return map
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
                ? "Matriks Keselarasan Horizon (20D PIT vs 1–5D Fast vs 60D Cycle)"
                : "Horizon Alignment Matrix (20D PIT vs 1–5D Fast vs 60D Cycle)"}
            </h3>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? `Pisahkan peluang paling searah dari fase pullback atau potensi reversal lintas ${rows.length} instrumen.`
                : `Separate high-conviction aligned trends from pullback windows and reversal warnings across all ${rows.length} instruments.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ["ALL", isId ? `Semua (${rows.length})` : `All (${rows.length})`],
              ["HIGH CONVICTION ALIGNED", `Aligned (${counts["HIGH CONVICTION ALIGNED"]})`],
              ["PULLBACK WINDOW", `Pullback (${counts["PULLBACK WINDOW"]})`],
              ["REVERSAL WARNING", `Reversal (${counts["REVERSAL WARNING"]})`],
              ["CHOP", `Chop (${counts.CHOP})`]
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
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-secondary/40 text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="px-3 py-2">{isId ? "Aset" : "Asset"}</th>
              <th className="px-3 py-2">20D PIT</th>
              <th className="px-3 py-2">1–5D Fast</th>
              <th className="px-3 py-2">60D Cycle</th>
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
                  onClick={() => openAssetDeepDive(row.asset.symbol)}
                  className="cursor-pointer transition-colors hover:bg-secondary/45"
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
                      {row.verdict20d} {formatSigned(row.score20d, 0)}
                    </Badge>
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap">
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
                      {row.verdictFast.replace("_1_5D", "")} {formatSigned(row.scoreFast, 0)}
                    </Badge>
                  </td>
                  <td className="font-mono-num px-3 py-2 whitespace-nowrap text-[11px]">
                    <span
                      className={cn(
                        "font-semibold",
                        row.cycle60d === "BULL"
                          ? "text-[var(--semantic-profit)]"
                          : row.cycle60d === "BEAR"
                            ? "text-[var(--semantic-loss)]"
                            : "text-[var(--ink-secondary)]"
                      )}
                    >
                      {row.cycle60dNote}
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Badge variant={statusBadgeVariant(row.status)} className="text-[10px]">
                      {row.status}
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
