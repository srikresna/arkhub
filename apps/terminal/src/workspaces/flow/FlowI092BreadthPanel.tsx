import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { humanizeFlowToken } from "./flowLabels"
import { FlowI106SectorClockCard } from "./FlowI106SectorClockCard"

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function pickNum(obj: Record<string, unknown> | null | undefined, keys: readonly string[]): number | null {
  if (!obj) return null
  for (const k of keys) {
    const v = obj[k]
    if (isFiniteNum(v)) return v
  }
  return null
}

function pickStr(obj: Record<string, unknown> | null | undefined, keys: readonly string[]): string | null {
  if (!obj) return null
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === "string" && v.trim().length > 0) return v
  }
  return null
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  if (!isFiniteNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

const GICS_SECTOR_NAMES: Readonly<Record<string, { readonly id: string; readonly en: string }>> = {
  XLB: { id: "Material", en: "Materials" },
  XLC: { id: "Komunikasi", en: "Comm. Svcs" },
  XLE: { id: "Energi", en: "Energy" },
  XLF: { id: "Keuangan", en: "Financials" },
  XLI: { id: "Industri", en: "Industrials" },
  XLK: { id: "Teknologi", en: "Technology" },
  XLP: { id: "Konsumer Pokok", en: "Staples" },
  XLRE: { id: "Properti", en: "Real Estate" },
  XLU: { id: "Utilitas", en: "Utilities" },
  XLV: { id: "Kesehatan", en: "Health Care" },
  XLY: { id: "Konsumer Diskresioner", en: "Discretionary" }
}

function fmtPct(v: number | null | undefined, digits = 1): string {
  if (!isFiniteNum(v)) return "—"
  return `${v.toFixed(digits)}%`
}

function stateVariant(state: string | null | undefined): "profit" | "loss" | "warn" | "outline" {
  const s = (state ?? "").toUpperCase()
  if (s.includes("BROAD") || s.includes("HEALTHY") || s.includes("BULL") || s.includes("RISK_ON")) return "profit"
  if (s.includes("NARROW") || s.includes("WEAK") || s.includes("BEAR") || s.includes("STRESS")) return "loss"
  if (s.includes("MIXED") || s.includes("WATCH") || s.includes("DIVERG")) return "warn"
  return "outline"
}

interface ExtendedBreadthCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

interface IndexSeriesIds {
  readonly dma50?: string
  readonly dma200?: string
  readonly adv?: string
}

export function ExtendedBreadthCard({ isId, deepBundles, asOfUtc }: ExtendedBreadthCardProps) {
  const { openSeriesProvenance } = useTerminal()
  const eq = (deepBundles?.equity_breadth ?? null) as Record<string, unknown> | null
  const rawLatest = (eq?.latest ?? null) as Record<string, unknown> | null
  const rawSpExt = (eq?.sp500_extended ?? null) as Record<string, unknown> | null
  const sp500 = rawLatest || rawSpExt ? { ...(rawLatest ?? {}), ...(rawSpExt ?? {}) } : null
  const ndx100 = (eq?.ndx100 ?? null) as Record<string, unknown> | null
  const bulk = (eq?.us_exchange_bulk ?? null) as Record<string, unknown> | null
  const rawSpread = eq?.sp500_vs_ndx100_spread

  const spreadVal = isFiniteNum(rawSpread)
    ? rawSpread
    : pickNum(rawSpread as Record<string, unknown> | null, [
        "pct_above_200dma_diff",
        "pct_above_50dma_diff",
        "pct_advancing_diff",
        "spread_200dma_pp",
        "spread_50dma_pp",
        "pct_advancing_spread_pp",
        "spread_pct",
        "value"
      ])
  const spreadState =
    typeof rawSpread === "object" && rawSpread !== null
      ? pickStr(rawSpread as Record<string, unknown>, ["state", "label", "regime"])
      : null

  const bulkScreener =
    bulk && typeof bulk.screener === "object" && bulk.screener !== null
      ? (bulk.screener as Record<string, unknown>)
      : null
  const bulkUpVol = pickNum(bulk, ["up_volume_share_pct"])
  const bulkAdRatio = pickNum(bulk, ["ad_ratio"])
  const bulkNhNl200 = pickNum(bulk, ["nh_nl_200d"])
  const bulkHi200 = pickNum(bulkScreener, ["200d_new_hi"]) ?? pickNum(bulk, ["new_52w_highs", "highs_52w"])
  const bulkLo200 = pickNum(bulkScreener, ["200d_new_lo"]) ?? pickNum(bulk, ["new_52w_lows", "lows_52w"])

  const rawSectorReturns =
    eq?.sector_returns && typeof eq.sector_returns === "object"
      ? (eq.sector_returns as Record<string, unknown>)
      : null
  const sectorReturnEntries = rawSectorReturns
    ? Object.entries(rawSectorReturns)
        .filter((entry): entry is [string, number] => isFiniteNum(entry[1]))
        .sort((a, b) => b[1] - a[1])
    : []

  const hasExtended = Boolean(sp500 || ndx100 || bulk || spreadVal !== null || sectorReturnEntries.length > 0)

  const renderMetricTile = (label: string, value: string, seriesId?: string) => {
    if (!seriesId) {
      return (
        <div>
          <div className="text-[10px] text-[var(--ink-muted)]">{label}</div>
          <div className="font-mono-num text-sm font-semibold text-foreground">{value}</div>
        </div>
      )
    }
    return (
      <button
        type="button"
        onClick={() => openSeriesProvenance(seriesId)}
        title={seriesId}
        className="cursor-pointer rounded-[4px] border border-transparent px-1 py-0.5 text-left transition-colors hover:border-[var(--accent-phi)] hover:bg-background/40"
      >
        <div className="text-[10px] text-[var(--ink-muted)]">{label}</div>
        <div className="font-mono-num text-sm font-semibold text-foreground">{value}</div>
      </button>
    )
  }

  const renderIndexBox = (
    label: string,
    obj: Record<string, unknown> | null,
    seriesIds: IndexSeriesIds
  ) => {
    if (!obj) {
      return (
        <div className="rounded-[4px] border border-border bg-secondary/50 p-3 text-xs text-[var(--ink-muted)]">
          <div className="font-mono-num text-[10px] font-semibold uppercase">{label}</div>
          <div className="mt-2">{isId ? "Menunggu data..." : "Awaiting data..."}</div>
        </div>
      )
    }
    const gt50 = pickNum(obj, ["pct_above_50dma", "above_50dma_pct", "pct_gt_50dma", "gt_50dma_pct"])
    const gt200 = pickNum(obj, ["pct_above_200dma", "above_200dma_pct", "pct_gt_200dma", "gt_200dma_pct"])
    const adv = pickNum(obj, ["pct_advancing", "advancing_pct"])
    const highs = pickNum(obj, ["new_52w_highs", "highs_52w", "high_52w_count", "count_52w_high"])
    const lows = pickNum(obj, ["new_52w_lows", "lows_52w", "low_52w_count", "count_52w_low"])
    const nearHighPct = pickNum(obj, ["near_52w_high_pct"])
    const nearLowPct = pickNum(obj, ["near_52w_low_pct"])
    const useNearPct = !isFiniteNum(highs) && !isFiniteNum(lows) && (isFiniteNum(nearHighPct) || isFiniteNum(nearLowPct))
    const top10 = pickNum(obj, ["top10_cap_share_pct", "top10_share_pct", "top10_weight_pct", "top_10_cap_share_pct"])
    const state = pickStr(obj, ["state", "regime"])
    return (
      <div className="rounded-[4px] border border-border bg-secondary p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-phi)] uppercase">
            {label}
          </span>
          {state && <Badge variant={stateVariant(state)}>{humanizeFlowToken(state)}</Badge>}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {renderMetricTile("% > 50 DMA", fmtPct(gt50, 1), seriesIds.dma50)}
          {renderMetricTile("% > 200 DMA", fmtPct(gt200, 1), seriesIds.dma200)}
          <div>
            <div className="text-[10px] text-[var(--ink-muted)]">
              {useNearPct ? "Near 52W H/L" : "52W H / L"}
            </div>
            <div className="font-mono-num text-sm font-semibold">
              <span className="text-[var(--semantic-profit)]">
                {useNearPct ? fmtPct(nearHighPct, 1) : isFiniteNum(highs) ? highs : "—"}
              </span>
              <span className="mx-1 text-[var(--ink-muted)]">/</span>
              <span className="text-[var(--semantic-loss)]">
                {useNearPct ? fmtPct(nearLowPct, 1) : isFiniteNum(lows) ? lows : "—"}
              </span>
            </div>
          </div>
          {top10 !== null
            ? renderMetricTile("Top-10 Cap", fmtPct(top10, 1))
            : renderMetricTile("% Advancing", fmtPct(adv, 1), seriesIds.adv)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <FunnelPanel
      title={
        isId
          ? "Breadth Ekuitas Diperluas · S&P 500 vs Nasdaq-100 & Bursa AS"
          : "Extended Equity Breadth · S&P 500 vs Nasdaq-100 & US Exchanges"
      }
      stage="LOCAL"
      glossaryKey="ndx100_breadth"
      asOfUtc={pickStr(eq, ["as_of", "ts_utc"]) ?? pickStr(sp500, ["ts_utc"]) ?? asOfUtc}
      headerRight={
        spreadVal !== null || spreadState ? (
          <Badge variant={stateVariant(spreadState)}>
            SPX−NDX {spreadVal !== null ? fmtSigned(spreadVal, 1, " pp") : ""}
            {spreadState ? ` · ${humanizeFlowToken(spreadState)}` : ""}
          </Badge>
        ) : undefined
      }
      beginnerSummary={
        isId
          ? "Membandingkan partisipasi tren S&P 500 melawan Nasdaq-100 (% >50/200 DMA, 52W Highs/Lows, bobot Top-10) bersama agregat saham bursa AS."
          : "Compares S&P 500 vs Nasdaq-100 internal breadth (% above 50/200 DMA, 52W Highs/Lows, Top-10 cap share) alongside consolidated US exchange breadth."
      }
    >
      {!hasExtended ? (
        <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? "Menunggu data breadth diperluas (S&P 500 vs NDX100 & Bursa AS)."
            : "Awaiting extended S&P 500 vs NDX100 and US exchange breadth snapshot."}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {renderIndexBox("S&P 500 Extended", sp500, {
              dma50: "BREADTH:SP500_ABOVE_50DMA",
              dma200: "BREADTH:SP500_ABOVE_200DMA",
              adv: "BREADTH:PCT_ADVANCING"
            })}
            {renderIndexBox("Nasdaq-100 (NDX100)", ndx100, {
              dma50: "BREADTH:NDX100_ABOVE_50DMA",
              adv: "BREADTH:NDX100_PCT_ADV"
            })}
          </div>

          {bulk && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/50 px-3 py-2 text-xs">
              <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                {isId ? "Agregat Bursa AS (Bulk)" : "US Exchange Bulk Breadth"}
              </span>
              <div className="flex flex-wrap items-center gap-3 font-mono-num text-[11px]">
                <span>
                  Adv:{" "}
                  <strong className="text-[var(--semantic-profit)]">
                    {pickNum(bulk, ["advances", "advancing"])?.toLocaleString("en-US") ?? "—"}
                  </strong>
                </span>
                <span>
                  Dec:{" "}
                  <strong className="text-[var(--semantic-loss)]">
                    {pickNum(bulk, ["declines", "declining"])?.toLocaleString("en-US") ?? "—"}
                  </strong>
                </span>
                <span>
                  %Adv:{" "}
                  <strong className="text-foreground">
                    {fmtPct(pickNum(bulk, ["pct_advancing", "advancing_pct"]), 1)}
                  </strong>
                </span>
                <span>
                  UpVol:{" "}
                  <strong className="text-foreground">
                    {fmtPct(bulkUpVol, 1)}
                  </strong>
                </span>
                <span>
                  A/D:{" "}
                  <strong className="text-foreground">
                    {isFiniteNum(bulkAdRatio) ? `${bulkAdRatio.toFixed(2)}x` : "—"}
                  </strong>
                </span>
                <span>
                  200D H/L:{" "}
                  <strong className="text-foreground">
                    {bulkHi200 !== null ? bulkHi200.toLocaleString("en-US") : "—"} /{" "}
                    {bulkLo200 !== null ? bulkLo200.toLocaleString("en-US") : "—"}
                  </strong>
                  {isFiniteNum(bulkNhNl200) && (
                    <span className="ml-1 text-[var(--ink-muted)]">
                      ({fmtSigned(bulkNhNl200, 0)})
                    </span>
                  )}
                </span>
              </div>
            </div>
          )}

          {sectorReturnEntries.length > 0 && (
            <div className="space-y-2 rounded-[4px] border border-border bg-secondary/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  {isId
                    ? `Kinerja Harian 11 Sektor GICS ETF (${sectorReturnEntries.length})`
                    : `11 GICS Sector ETF Daily Returns (${sectorReturnEntries.length})`}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {sectorReturnEntries.filter(([, v]) => v > 0).length} ↑ /{" "}
                  {sectorReturnEntries.filter(([, v]) => v < 0).length} ↓
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
                {sectorReturnEntries.map(([ticker, pct]) => {
                  const meta = GICS_SECTOR_NAMES[ticker.toUpperCase()]
                  const tone =
                    pct > 0
                      ? "var(--semantic-profit)"
                      : pct < 0
                        ? "var(--semantic-loss)"
                        : "var(--ink-muted)"
                  return (
                    <div
                      key={ticker}
                      className="rounded-[4px] border border-border bg-secondary px-2 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-1 font-mono-num text-[10px]">
                        <span className="font-semibold text-foreground">{ticker}</span>
                        <span className="font-semibold" style={{ color: tone }}>
                          {fmtSigned(pct, 2, "%")}
                        </span>
                      </div>
                      {meta && (
                        <div className="truncate text-[9px] text-[var(--ink-muted)]">
                          {isId ? meta.id : meta.en}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
      </FunnelPanel>
      <FlowI106SectorClockCard isId={isId} deepBundles={deepBundles} asOfUtc={asOfUtc} />
    </div>
  )
}
