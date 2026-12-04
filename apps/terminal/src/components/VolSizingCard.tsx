import { useMemo } from "react"
import { Scales, ShieldWarning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactItem } from "@/lib/api"
import { formatNumber, formatPrice } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface VolSizingCardProps {
  readonly asset: AssetImpactItem
  readonly pricePoints: readonly (readonly [string, number])[]
}

export function VolSizingCard({ asset, pricePoints }: VolSizingCardProps) {
  const { locale } = useTerminal()
  const isId = locale === "id"

  const metrics = useMemo(() => {
    const clean = pricePoints
      .filter((p) => Number.isFinite(p[1]) && p[1] > 0)
      .map((p) => [p[0].slice(0, 10), p[1]] as const)
      .sort((a, b) => a[0].localeCompare(b[0]))

    if (clean.length < 16) return null

    const latestClose = clean[clean.length - 1][1]
    const annDays = asset.group === "CRYPTO" ? 365 : 252

    const logReturns: number[] = []
    for (let i = Math.max(1, clean.length - 20); i < clean.length; i += 1) {
      const prev = clean[i - 1][1]
      const cur = clean[i][1]
      if (prev > 0 && cur > 0) logReturns.push(Math.log(cur / prev))
    }

    const mean =
      logReturns.length > 0 ? logReturns.reduce((s, r) => s + r, 0) / logReturns.length : 0
    const variance =
      logReturns.length > 1
        ? logReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / (logReturns.length - 1)
        : 0
    const realizedVol20dPct = Math.sqrt(variance * annDays) * 100

    const absDiffs: number[] = []
    for (let i = Math.max(1, clean.length - 14); i < clean.length; i += 1) {
      absDiffs.push(Math.abs(clean[i][1] - clean[i - 1][1]))
    }
    const atr14 = absDiffs.length > 0 ? absDiffs.reduce((s, d) => s + d, 0) / absDiffs.length : 0
    const atr14Pct = latestClose > 0 ? (atr14 / latestClose) * 100 : 0
    const stop1RPct = atr14Pct * 1.5
    const stop1RPrice = atr14 * 1.5

    const targetVolPct = 15
    const rawMultiplier = realizedVol20dPct > 0.5 ? targetVolPct / realizedVol20dPct : 1
    const sizeMultiplier = Math.max(0.25, Math.min(2.0, rawMultiplier))

    return {
      latestClose,
      realizedVol20dPct,
      atr14,
      atr14Pct,
      stop1RPct,
      stop1RPrice,
      targetVolPct,
      sizeMultiplier
    }
  }, [pricePoints, asset.group])

  if (!metrics) return null

  const cryptoVeto = Boolean(asset.crypto_risk_context?.veto_active)
  const effectiveMult = cryptoVeto ? 0 : metrics.sizeMultiplier

  return (
    <Card className="space-y-2.5 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Scales size={15} className="text-[var(--accent-phi)]" />
          <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
            {isId
              ? `Konteks Ukuran Swing Vol-Adjusted (${asset.symbol})`
              : `Vol-Adjusted Swing Sizing Context (${asset.symbol})`}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant={cryptoVeto ? "loss" : effectiveMult < 0.7 ? "warn" : "phi"}>
            {cryptoVeto
              ? isId
                ? "0.00× (Proteksi Risiko Kripto)"
                : "0.00× (Crypto Risk Guardrail)"
              : `${effectiveMult.toFixed(2)}× vs ${metrics.targetVolPct}% Target Vol`}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">20D Realized Vol</div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            {formatNumber(metrics.realizedVol20dPct, 1)}%
          </div>
          <div className="text-[10px] text-[var(--ink-muted)]">
            {isId ? "Tahunan (EOD)" : "Annualized (EOD)"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">ATR(14) Approx</div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            {formatPrice(metrics.atr14, metrics.latestClose)}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {formatNumber(metrics.atr14Pct, 2)}% {isId ? "dari close" : "of close"}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Jarak Stop 1R (1.5× ATR)" : "1R Stop Distance (1.5× ATR)"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--semantic-warn)]">
            ±{formatNumber(metrics.stop1RPct, 2)}%
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            ±{formatPrice(metrics.stop1RPrice, metrics.latestClose)}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/45 p-2.5">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Pengali Ukuran Posisi" : "Vol-Adjusted Size Mult"}
          </div>
          <div
            className="font-mono-num mt-0.5 text-sm font-semibold"
            style={{
              color: cryptoVeto
                ? "var(--semantic-loss)"
                : effectiveMult >= 1
                  ? "var(--semantic-profit)"
                  : "var(--accent-phi)"
            }}
          >
            {effectiveMult.toFixed(2)}×
          </div>
          <div className="text-[10px] text-[var(--ink-muted)]">
            {isId ? "vs 15% target vol" : "vs 15% target vol"}
          </div>
        </div>
      </div>

      {cryptoVeto && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/40 px-2.5 py-1.5 text-[11px] text-[var(--semantic-loss)]">
          <ShieldWarning size={14} className="shrink-0" />
          <span>
            {isId
              ? "Proteksi Risiko Kripto mengesampingkan pengali volatilitas — alokasi long efektif ditahan di 0.00×."
              : "Crypto Risk Guardrail overrides vol-scaling — effective long allocation is held at 0.00×."}
          </span>
        </div>
      )}
    </Card>
  )
}
