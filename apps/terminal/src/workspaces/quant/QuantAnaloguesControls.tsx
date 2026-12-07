import { ArrowCounterClockwise, ClockCounterClockwise, MagnifyingGlass } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS, type RegimeAnalogueMetric } from "@phark/shared"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Button } from "@/components/ui/button"
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PILLAR_META } from "./quantUiHelpers"

export interface QuantAnaloguesHeaderControlsProps {
  readonly isId: boolean
  readonly metric: RegimeAnalogueMetric
  readonly analogueAsset: string
  readonly assetOptions?: readonly string[]
  readonly topK: number
  readonly minGapDays: number
  readonly onChangeMetric: (metric: RegimeAnalogueMetric) => void
  readonly onChangeAsset: (asset: string) => void
  readonly onChangeTopK: (topK: number) => void
  readonly onChangeMinGapDays: (days: number) => void
}

export function QuantAnaloguesHeaderControls({
  isId,
  metric,
  analogueAsset,
  assetOptions,
  topK,
  minGapDays,
  onChangeMetric,
  onChangeAsset,
  onChangeTopK,
  onChangeMinGapDays
}: QuantAnaloguesHeaderControlsProps) {
  const selectableAssets = assetOptions && assetOptions.length > 0 ? assetOptions : QUANT_CORE_ASSETS
  return (
    <CardHeader>
      <div className="space-y-0.5">
        <CardTitle className="flex items-center gap-2">
          <ClockCounterClockwise size={16} className="text-[var(--accent-phi)]" />
          <span>
            {isId
              ? "Pencari Analog Rezim Historis (1973–2026)"
              : "1973–2026 Point-in-Time Regime Analogue Finder"}
          </span>
        </CardTitle>
        <CardDescription>
          {isId ? (
            <>
              Uji kemiripan vektor 6-pilar saat ini (atau skenario hipotetis) dengan RBP,{" "}
              <GlossaryTerm termKey="mahalanobis_turbulence" label="Mahalanobis" />, atau Cosine terhadap arsip sejarah non-overlapping untuk memetakan sebaran return ke depan.
            </>
          ) : (
            <>
              Match today&apos;s 6-pillar vector (or custom scenario sliders) via RBP,{" "}
              <GlossaryTerm termKey="mahalanobis_turbulence" label="Mahalanobis" />, or Cosine distance against non-overlapping historical episodes to inspect forward return distributions.
            </>
          )}
        </CardDescription>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
          {(
            [
              { id: "rbp", label: "RBP" },
              { id: "mahalanobis", label: "Mahalanobis" },
              { id: "cosine", label: "Cosine" }
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeMetric(m.id)}
              className={cn(
                "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                metric === m.id
                  ? "bg-card text-[var(--accent-phi)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        <select
          value={analogueAsset}
          onChange={(e) => onChangeAsset(e.target.value)}
          aria-label={isId ? "Aset fokus analog" : "Analogue focus asset"}
          className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
        >
          {selectableAssets.map((sym) => (
            <option key={sym} value={sym}>
              {sym}
            </option>
          ))}
        </select>

        <select
          value={topK}
          onChange={(e) => onChangeTopK(Number(e.target.value))}
          aria-label="Top K"
          className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
        >
          {[5, 10, 15, 20].map((k) => (
            <option key={k} value={k}>
              Top {k}
            </option>
          ))}
        </select>

        <select
          value={minGapDays}
          onChange={(e) => onChangeMinGapDays(Number(e.target.value))}
          aria-label={isId ? "Jarak minimum hari" : "Minimum gap days"}
          className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
        >
          {[30, 60, 90, 180].map((d) => (
            <option key={d} value={d}>
              {isId ? `Jeda ≥ ${d}H` : `Gap ≥ ${d}D`}
            </option>
          ))}
        </select>
      </div>
    </CardHeader>
  )
}

export interface QuantAnaloguesControlsProps {
  readonly isId: boolean
  readonly vectorDraft: readonly number[]
  readonly isDraftDirty: boolean
  readonly onUseToday: () => void
  readonly onApplyVector: () => void
  readonly onChangeVectorAt: (index: number, value: number) => void
}

export function QuantAnaloguesControls({
  isId,
  vectorDraft,
  isDraftDirty,
  onUseToday,
  onApplyVector,
  onChangeVectorAt
}: QuantAnaloguesControlsProps) {
  return (
    <div className="space-y-3 rounded-[6px] border border-border bg-secondary/30 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-foreground">
          {isId ? "Vektor Target 6-Pilar (Z-Score)" : "Target 6-Pillar Vector (Z-Score)"}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="xs" variant="outline" onClick={onUseToday}>
            <ArrowCounterClockwise size={12} />
            <span>{isId ? "Pakai Hari Ini" : "Use Today"}</span>
          </Button>
          <Button
            size="xs"
            variant={isDraftDirty ? "phi" : "secondary"}
            onClick={onApplyVector}
          >
            <MagnifyingGlass size={12} />
            <span>{isId ? "Cari Analog" : "Run Analogue Search"}</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PILLAR_META.map((pillar, idx) => {
          const val = vectorDraft[idx] ?? 0
          return (
            <div key={pillar.id} className="space-y-1 rounded-[4px] border border-border/70 bg-card p-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-foreground">
                  {isId ? pillar.labelId : pillar.labelEn}
                </span>
                <span
                  className="font-mono-num shrink-0 font-semibold"
                  style={{
                    color:
                      val > 0.25
                        ? "var(--semantic-profit)"
                        : val < -0.25
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                  }}
                >
                  {formatSigned(val, 2)}σ
                </span>
              </div>
              <input
                type="range"
                min={-3}
                max={3}
                step={0.1}
                value={val}
                onChange={(e) => onChangeVectorAt(idx, Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[var(--accent-phi)]"
              />
              <div className="font-mono-num flex justify-between text-[9px] text-[var(--ink-muted)]">
                <span>-3.0σ</span>
                <span>0.0</span>
                <span>+3.0σ</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
