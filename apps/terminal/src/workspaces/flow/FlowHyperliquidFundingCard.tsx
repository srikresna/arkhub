import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { formatCryptoVenueLabel } from "./flowLabels"

interface FlowHyperliquidFundingCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

type Rec = Record<string, unknown>

const asRec = (v: unknown): Rec | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null

const asArr = (v: unknown): readonly Rec[] =>
  Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Rec[]) : []

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null

function fmtSigned(v: number | null, digits = 2, suffix = ""): string {
  if (v === null) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function fmtCompactUsd(v: number | null): string {
  if (v === null) return "—"
  const abs = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  return `${sign}$${abs.toFixed(0)}`
}

export function FlowHyperliquidFundingCard({
  isId,
  deepBundles,
  asOfUtc
}: FlowHyperliquidFundingCardProps) {
  const root = asRec(deepBundles?.i098_cross_asset)
  const hlBlock = asRec(root?.hyperliquidFunding)
  const rows = asArr(hlBlock?.rows)

  if (rows.length === 0) return null

  const asOf = str(hlBlock?.asOf) ?? str(root?.asOf) ?? asOfUtc ?? null

  return (
    <FunnelPanel
      title={
        isId
          ? "Hyperliquid & Funding Perpetual Lintas-Bursa (8J bp · Tahunan % · OI)"
          : "Hyperliquid & Cross-Venue Perp Funding (8h bp · Ann % · OI)"
      }
      stage="LOCAL"
      glossaryKey="crypto_deriv"
      asOfUtc={asOf}
      headerRight={
        <Badge variant="phi">
          {rows.length} {isId ? "Pasangan" : rows.length === 1 ? "Feed" : "Feeds"}
        </Badge>
      }
      beginnerSummary={
        isId
          ? "Membandingkan funding rate per-8 jam (bp/8h), laju tahunan (Ann %), dan Open Interest perpetual lintas bursa (Hyperliquid, Binance, Bybit). Ambang crowding: >= +30%/thn (≈ +2.74 bp/8h)."
          : "Compares per-8h funding (bp/8h), annualized rates (Ann %), and USD Open Interest across Hyperliquid, Binance Perp, and Bybit Perp. Crowding threshold: >= +30%/yr (≈ +2.74 bp/8h)."
      }
    >
      <div className="max-h-72 overflow-auto rounded-[4px] border border-border">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-secondary">
            <tr className="border-b border-border text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="px-2.5 py-1.5">{isId ? "Aset" : "Coin"}</th>
              <th className="px-2.5 py-1.5">{isId ? "Bursa" : "Venue"}</th>
              <th className="px-2.5 py-1.5 text-right">Funding /8h</th>
              <th className="px-2.5 py-1.5 text-right">Ann %</th>
              <th className="px-2.5 py-1.5 text-right">OI USD</th>
            </tr>
          </thead>
          <tbody className="font-mono-num divide-y divide-border/60">
            {rows.map((r, idx) => {
              const coin = str(r.coin) ?? "—"
              const venue = formatCryptoVenueLabel(str(r.venue))
              const f8h = num(r.funding8hBps)
              const fAnn = num(r.fundingAnnPct)
              const oi = num(r.oiUsd)
              const annColor =
                fAnn === null || fAnn === 0
                  ? "var(--ink-secondary)"
                  : fAnn >= 30
                    ? "var(--semantic-loss)"
                    : fAnn < 0
                      ? "var(--semantic-profit)"
                      : "var(--ink-primary)"
              return (
                <tr key={`${coin}-${venue}-${idx}`} className="hover:bg-secondary/30">
                  <td className="px-2.5 py-1.5 font-semibold text-[var(--accent-phi)]">{coin}</td>
                  <td className="px-2.5 py-1.5 font-sans text-[11px] text-foreground">{venue}</td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--ink-secondary)]">
                    {fmtSigned(f8h, 2, " bp")}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-semibold" style={{ color: annColor }}>
                    {fmtSigned(fAnn, 1, "%")}
                  </td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--ink-secondary)]">
                    {fmtCompactUsd(oi)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </FunnelPanel>
  )
}
