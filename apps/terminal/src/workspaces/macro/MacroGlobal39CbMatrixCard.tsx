import { useMemo, useState } from "react"
import { MagnifyingGlass } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8InstitutionalBundle, GlobalCbPolicyRow } from "@/lib/api"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { cn } from "@/lib/utils"
import { CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

type RegionFilter = "all" | "g8" | "asia_asean" | "europe_non_euro" | "latam" | "mea"

const REGION_TABS: readonly {
  readonly id: RegionFilter
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "all", labelId: "Semua", labelEn: "All" },
  { id: "g8", labelId: "G8", labelEn: "G8" },
  { id: "asia_asean", labelId: "Asia & ASEAN", labelEn: "Asia & ASEAN" },
  { id: "europe_non_euro", labelId: "Eropa Non-Euro", labelEn: "Non-Euro Europe" },
  { id: "latam", labelId: "Amerika Latin", labelEn: "LatAm" },
  { id: "mea", labelId: "Timur Tengah & Afrika", labelEn: "MEA" }
]

const SVG_FLAG_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD", "CNY"])

function fmtBp(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  if (Math.abs(v) < 0.05) return "0 bp"
  return `${v > 0 ? "+" : ""}${v.toFixed(0)} bp`
}

function bpColor(v: number | null | undefined): string {
  if (!isNum(v) || Math.abs(v) < 5) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-loss)" : "var(--semantic-profit)"
}

function stanceMeta(
  stance: string,
  isId: boolean
): { readonly label: string; readonly variant: "loss" | "profit" | "secondary" } {
  const s = stance.toUpperCase()
  if (s === "HIKING") return { label: isId ? "NAIK (HIKE)" : "HIKING", variant: "loss" }
  if (s === "CUTTING") return { label: isId ? "TURUN (CUT)" : "CUTTING", variant: "profit" }
  return { label: isId ? "TAHAN (HOLD)" : "HOLDING", variant: "secondary" }
}

function cycleBadgeMeta(
  regime: string | undefined,
  isId: boolean
): { readonly label: string; readonly variant: "loss" | "profit" | "phi" } {
  const r = (regime ?? "").toUpperCase()
  if (r === "GLOBAL_EASING_CYCLE") {
    return { label: isId ? "SIKLUS PELONGGARAN GLOBAL" : "GLOBAL EASING CYCLE", variant: "profit" }
  }
  if (r === "GLOBAL_TIGHTENING_CYCLE") {
    return { label: isId ? "SIKLUS PENGETATAN GLOBAL" : "GLOBAL TIGHTENING CYCLE", variant: "loss" }
  }
  return { label: isId ? "DIVERGENSI GLOBAL" : "GLOBAL DIVERGENCE", variant: "phi" }
}

interface MacroGlobal39CbMatrixCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export function MacroGlobal39CbMatrixCard({
  isId,
  deepBundles,
  asOfUtc
}: MacroGlobal39CbMatrixCardProps) {
  const { openSeriesProvenance } = useTerminal()
  const [region, setRegion] = useState<RegionFilter>("all")
  const [query, setQuery] = useState("")

  const fxG8 = (deepBundles?.fx_g8_institutional ?? null) as FxG8InstitutionalBundle | null
  const matrix = fxG8?.global_39_cb_matrix ?? null
  const banks = matrix?.banks ?? []
  const diff = matrix?.diffusion ?? null

  const regionCounts = useMemo(() => {
    const counts: Record<RegionFilter, number> = {
      all: banks.length,
      g8: 0,
      asia_asean: 0,
      europe_non_euro: 0,
      latam: 0,
      mea: 0
    }
    for (const b of banks) {
      if (b.region in counts) counts[b.region as RegionFilter] += 1
    }
    return counts
  }, [banks])

  const filtered = useMemo<readonly GlobalCbPolicyRow[]>(() => {
    const q = query.trim().toLowerCase()
    return banks.filter((b) => {
      if (region !== "all" && b.region !== region) return false
      if (!q) return true
      return (
        b.country_en.toLowerCase().includes(q) ||
        b.country_id.toLowerCase().includes(q) ||
        b.bank_code.toLowerCase().includes(q) ||
        b.bank_name.toLowerCase().includes(q) ||
        b.currency.toLowerCase().includes(q) ||
        b.iso2.toLowerCase().includes(q)
      )
    })
  }, [banks, region, query])

  const cycleMeta = cycleBadgeMeta(diff?.cycle_regime, isId)

  return (
    <FunnelPanel
      title={
        isId
          ? `Matriks Suku Bunga ${matrix?.total_banks ?? 39} Bank Sentral (BIS WS_CBPOL · G8 + ASEAN + EM)`
          : `Global ${matrix?.total_banks ?? 39} Central Banks Policy Matrix (BIS WS_CBPOL · G8 + ASEAN + EM)`
      }
      stage="LOCAL"
      glossaryKey="global_39_cb_matrix"
      asOfUtc={matrix?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? "Memantau suku bunga acuan resmi 39 bank sentral dunia (termasuk Bank Indonesia, The Fed, ECB, BoJ, PBoC, RBI, Brasil, dan Turki) beserta Indeks Difusi Global (% bank sentral yang menaikkan vs memangkas bunga 12 bulan terakhir). Klik baris mana pun untuk membuka grafik historisnya."
          : "Tracks official policy rates across 39 global central banks (G8, Asia/ASEAN including Bank Indonesia, Non-Euro Europe, LatAm, and MEA) alongside the Global Policy Diffusion Index (% hiking vs cutting over 12M). Click any row to inspect multi-decade BIS history."
      }
      headerRight={
        diff ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={cycleMeta.variant}>{cycleMeta.label}</Badge>
            <Badge variant="outline">
              {diff.cutting_12m}C · {diff.holding_12m}H · {diff.hiking_12m}↑
            </Badge>
          </div>
        ) : undefined
      }
    >
      {banks.length === 0 ? (
        <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu sinkronisasi data BIS 39 bank sentral global."
            : "Awaiting BIS 39 global central banks snapshot."}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          {diff && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Difusi Bersih 12B" : "12M Net Diffusion"}
                </div>
                <div
                  className="font-mono-num mt-0.5 text-base font-semibold"
                  style={{ color: bpColor(diff.net_diffusion_12m_pct) }}
                >
                  {diff.net_diffusion_12m_pct > 0 ? "+" : ""}
                  {diff.net_diffusion_12m_pct.toFixed(1)}%
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {diff.hiking_12m} {isId ? "naik" : "hike"} · {diff.cutting_12m}{" "}
                  {isId ? "turun" : "cut"} · {diff.holding_12m} {isId ? "tahan" : "hold"}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Difusi Bersih 3B" : "3M Net Diffusion"}
                </div>
                <div
                  className="font-mono-num mt-0.5 text-base font-semibold"
                  style={{ color: bpColor(diff.net_diffusion_3m_pct) }}
                >
                  {diff.net_diffusion_3m_pct > 0 ? "+" : ""}
                  {diff.net_diffusion_3m_pct.toFixed(1)}%
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {diff.hiking_3m}↑ · {diff.holding_3m}= · {diff.cutting_3m}↓
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Rata-Rata Δ 12B Global" : "Global Avg 12M Δ"}
                </div>
                <div
                  className="font-mono-num mt-0.5 text-base font-semibold"
                  style={{ color: bpColor(diff.avg_chg_12m_bp) }}
                >
                  {fmtBp(diff.avg_chg_12m_bp)}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {isId ? "Lintas semua bank aktif" : "Across active central banks"}
                </div>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary/50 p-2.5">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? "Cakupan Negara" : "Country Coverage"}
                </div>
                <div className="font-mono-num mt-0.5 text-base font-semibold text-[var(--accent-phi)]">
                  {matrix?.total_banks ?? banks.length} CB
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  BIS WS_CBPOL · 100% {isId ? "Resmi" : "Official"}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {REGION_TABS.map((t) => {
                const active = region === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRegion(t.id)}
                    className={cn(
                      "font-mono-num min-h-[30px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10px] font-semibold transition-colors",
                      active
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
                    )}
                  >
                    {isId ? t.labelId : t.labelEn} ({regionCounts[t.id]})
                  </button>
                )
              })}
            </div>

            <div className="relative w-full sm:w-56">
              <MagnifyingGlass
                size={13}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isId ? "Cari Indonesia, BI, INR..." : "Filter Indonesia, BI, INR..."}
                className="h-8 w-full rounded-[4px] border border-border bg-background pr-2.5 pl-8 text-xs text-foreground placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-phi)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
              />
            </div>
          </div>

          <div className="max-h-[420px] max-w-full overflow-auto rounded-[4px] border border-border">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-secondary">
                <tr className="border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-2">{isId ? "Negara & Bank Sentral" : "Country & Central Bank"}</th>
                  <th className="px-2 py-2">{isId ? "Mata Uang" : "CCY"}</th>
                  <th className="px-2 py-2 text-right">{isId ? "Suku Bunga" : "Policy Rate"}</th>
                  <th className="px-2 py-2 text-right">Δ 3M</th>
                  <th className="px-2 py-2 text-right">Δ 12M</th>
                  <th className="px-2 py-2 text-center">{isId ? "Siklus 12B" : "12M Cycle"}</th>
                  <th className="px-2.5 py-2 text-right">{isId ? "Tgl" : "As Of"}</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {filtered.map((row) => {
                  const sm = stanceMeta(row.stance, isId)
                  const hasSvgFlag = SVG_FLAG_CURRENCIES.has(row.currency)
                  return (
                    <tr
                      key={`${row.iso2}-${row.bank_code}`}
                      tabIndex={0}
                      onClick={() => openSeriesProvenance(row.series_id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          openSeriesProvenance(row.series_id)
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-secondary/50 focus-visible:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                    >
                      <td className="px-2.5 py-2 font-sans">
                        <div className="flex items-center gap-2">
                          {hasSvgFlag ? (
                            <CurrencyFlagBadge currency={row.currency} size="xs" />
                          ) : (
                            <span className="font-mono-num inline-flex h-4 min-w-[24px] items-center justify-center rounded-[3px] border border-border bg-secondary px-1 text-[9px] font-semibold text-[var(--accent-phi)]">
                              {row.iso2}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-foreground">
                                {isId ? row.country_id : row.country_en}
                              </span>
                              <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                                {row.bank_code}
                              </span>
                            </div>
                            <div className="truncate text-[10px] text-[var(--ink-muted)]">
                              {row.bank_name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2 font-semibold text-[var(--ink-secondary)]">
                        {row.currency}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-foreground">
                        {isNum(row.rate_pct) ? `${row.rate_pct.toFixed(2)}%` : "—"}
                      </td>
                      <td className="px-2 py-2 text-right" style={{ color: bpColor(row.chg_3m_bp) }}>
                        {fmtBp(row.chg_3m_bp)}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold" style={{ color: bpColor(row.chg_12m_bp) }}>
                        {fmtBp(row.chg_12m_bp)}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <Badge variant={sm.variant} className="text-[9px]">
                          {sm.label}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2 text-right text-[10px] text-[var(--ink-muted)]">
                        {(row.as_of ?? "—").slice(0, 10)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
