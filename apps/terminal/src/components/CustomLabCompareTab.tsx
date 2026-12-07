import { useQuery } from "@tanstack/react-query"
import { getPresetParams, PILLAR_IDS, type PillarId } from "@phark/shared"
import { watchApi } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export const CUSTOM_LAB_PILLAR_NAMES: Readonly<
  Record<PillarId, { readonly id: string; readonly en: string }>
> = {
  A: { id: "Pilar A · Policy & Kurva", en: "Pillar A · Policy & Curve" },
  B: { id: "Pilar B · Real Yield & Term", en: "Pillar B · Real Yield & Term" },
  C: { id: "Pilar C · Inflasi vs 2%", en: "Pillar C · Inflation vs 2%" },
  D: { id: "Pilar D · Pertumbuhan & Kerja", en: "Pillar D · Growth & Labor" },
  E: { id: "Pilar E · Likuiditas & Reserves", en: "Pillar E · Liquidity & Reserves" },
  F: { id: "Pilar F · Kredit & Volatilitas", en: "Pillar F · Credit & Volatility" }
}

interface CustomLabCompareTabProps {
  readonly enabled: boolean
  readonly isId: boolean
  readonly onSelectAsset: (symbol: string) => void
}

function getVerdictColor(verdict: string | undefined): string {
  if (!verdict) return "var(--ink-muted)"
  if (verdict === "TAILWIND") return "var(--semantic-profit)"
  if (verdict === "HEADWIND") return "var(--semantic-loss)"
  return "var(--semantic-warn)"
}

export function CustomLabCompareTab({
  enabled,
  isId,
  onSelectAsset
}: CustomLabCompareTabProps) {
  const dailyComputeQuery = useQuery({
    queryKey: ["watch", "compute", "compare", "daily_1_5d"],
    queryFn: () => watchApi.compute({ params: getPresetParams("daily_1_5d") }),
    enabled,
    staleTime: 60_000
  })

  const macroComputeQuery = useQuery({
    queryKey: ["watch", "compute", "compare", "macro_cycle_60d"],
    queryFn: () => watchApi.compute({ params: getPresetParams("macro_cycle_60d") }),
    enabled,
    staleTime: 60_000
  })

  const swingImpactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact,
    enabled
  })

  const swingMacroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro,
    enabled
  })

  const swingRegimeValue = (
    swingMacroQuery.data?.regime as { readonly regime?: { readonly value?: number } } | null
  )?.regime?.value

  const swingAssets = swingImpactQuery.data?.impact?.assets ?? []
  const assetCount = swingAssets.length || 39

  return (
    <div className="space-y-4 p-5 text-xs">
      <div className="rounded-[6px] border border-border bg-secondary/45 p-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
        {isId
          ? `Perbandingan langsung Daily 1–5D, Swing 20D (PIT Baseline), dan Macro Cycle 60D untuk 6 Pilar Makro & ${assetCount} Aset Utama.`
          : `Side-by-side comparison across Daily 1–5D, Swing 20D (PIT Baseline), and Macro Cycle 60D for 6 Macro Pillars & ${assetCount} Assets.`}
      </div>

      {dailyComputeQuery.isPending || macroComputeQuery.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
        </div>
      ) : dailyComputeQuery.isError || macroComputeQuery.isError ? (
        <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-3 text-xs">
          <span className="text-[var(--semantic-loss)]">
            {isId ? "Gagal menghitung perbandingan preset." : "Failed to compute preset comparison."}
          </span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              void dailyComputeQuery.refetch()
              void macroComputeQuery.refetch()
            }}
          >
            {isId ? "Coba lagi" : "Retry"}
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "6 Pilar Makro & Rezim" : "6 Macro Pillars & Regime"}
            </div>
            <div className="overflow-x-auto rounded-[6px] border border-border">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="px-2.5 py-1.5">{isId ? "Pilar" : "Pillar"}</th>
                    <th className="px-2 py-1.5 text-right">1–5D</th>
                    <th className="px-2 py-1.5 text-right">20D PIT</th>
                    <th className="px-2 py-1.5 text-right">60D</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-border/60">
                  {PILLAR_IDS.map((pid) => {
                    const dVal = dailyComputeQuery.data?.macro?.pillars[pid]?.z ?? null
                    const sVal =
                      (
                        swingMacroQuery.data?.regime as {
                          readonly pillars?: Record<string, { readonly value?: number | null }>
                        } | null
                      )?.pillars?.[pid]?.value ??
                      dailyComputeQuery.data?.macro?.ghostBaseline.pillarScores[pid] ??
                      null
                    const mVal = macroComputeQuery.data?.macro?.pillars[pid]?.z ?? null
                    return (
                      <tr key={pid}>
                        <td className="px-2.5 py-1.5 font-semibold text-foreground">
                          {isId ? CUSTOM_LAB_PILLAR_NAMES[pid].id : CUSTOM_LAB_PILLAR_NAMES[pid].en}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {dVal !== null ? formatSigned(dVal, 2) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold text-[var(--accent-phi)]">
                          {sVal !== null ? formatSigned(sVal, 2) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {mVal !== null ? formatSigned(mVal, 2) : "—"}
                        </td>
                      </tr>
                    )
                  })}
                  <tr className="bg-secondary/35 font-semibold">
                    <td className="px-2.5 py-1.5 text-foreground">Composite Regime</td>
                    <td className="px-2 py-1.5 text-right">
                      {dailyComputeQuery.data?.macro
                        ? formatSigned(dailyComputeQuery.data.macro.regimeScore, 2)
                        : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right text-[var(--accent-phi)]">
                      {typeof swingRegimeValue === "number"
                        ? formatSigned(swingRegimeValue, 2)
                        : dailyComputeQuery.data?.macro
                          ? formatSigned(dailyComputeQuery.data.macro.ghostBaseline.regimeScore, 2)
                          : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      {macroComputeQuery.data?.macro
                        ? formatSigned(macroComputeQuery.data.macro.regimeScore, 2)
                        : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId
                ? `${assetCount} Aset Utama (Klik untuk Deep Dive)`
                : `${assetCount} Assets (Click for Deep Dive)`}
            </div>
            <div className="overflow-x-auto rounded-[6px] border border-border">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="px-2.5 py-1.5">{isId ? "Aset" : "Asset"}</th>
                    <th className="px-2 py-1.5 text-right">1–5D</th>
                    <th className="px-2 py-1.5 text-right">20D PIT</th>
                    <th className="px-2 py-1.5 text-right">60D</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-border/60">
                  {(swingImpactQuery.data?.impact?.assets ?? []).map((asset) => {
                    const dItem = dailyComputeQuery.data?.assets.find((a) => a.symbol === asset.symbol)
                    const mItem = macroComputeQuery.data?.assets.find((a) => a.symbol === asset.symbol)
                    return (
                      <tr
                        key={asset.symbol}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectAsset(asset.symbol)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            onSelectAsset(asset.symbol)
                          }
                        }}
                        className="cursor-pointer hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-phi)]"
                      >
                        <td className="px-2.5 py-1.5 font-semibold text-foreground">
                          {asset.symbol}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <span style={{ color: getVerdictColor(dItem?.verdict) }}>
                            {dItem ? formatSigned(dItem.score, 0) : "—"}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold">
                          <span style={{ color: getVerdictColor(asset.verdict) }}>
                            {formatSigned(asset.score, 0)}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <span style={{ color: getVerdictColor(mItem?.verdict) }}>
                            {mItem ? formatSigned(mItem.score, 0) : "—"}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
