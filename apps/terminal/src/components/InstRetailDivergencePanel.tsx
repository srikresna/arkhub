import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Scales } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type QuantDivergenceAssetEntry } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

function mergeDivergenceEntries(
  bundle: {
    readonly symbols?: readonly string[]
    readonly extendedSymbols?: readonly string[]
    readonly assets?: Readonly<Record<string, QuantDivergenceAssetEntry>>
    readonly extendedAssets?: Readonly<Record<string, QuantDivergenceAssetEntry>>
  } | null | undefined
): readonly QuantDivergenceAssetEntry[] {
  if (!bundle) return []
  const assetsMap: Readonly<Record<string, QuantDivergenceAssetEntry>> = {
    ...(bundle.extendedAssets ?? {}),
    ...(bundle.assets ?? {})
  }
  const baseSyms = Array.isArray(bundle.symbols) ? bundle.symbols : []
  const extSyms = Array.isArray(bundle.extendedSymbols) ? bundle.extendedSymbols : []
  const merged = Array.from(new Set([...baseSyms, ...extSyms]))
  const order = merged.length > 0 ? merged : Object.keys(assetsMap)
  return order
    .map((sym) => assetsMap[sym])
    .filter((x): x is QuantDivergenceAssetEntry => Boolean(x))
}

function summarizeMergedEntries(entries: readonly QuantDivergenceAssetEntry[]) {
  const contrarianBullish: string[] = []
  const contrarianBearish: string[] = []
  for (const entry of entries) {
    if (entry.classification === "CONTRARIAN_BULLISH") contrarianBullish.push(entry.symbol)
    else if (entry.classification === "CONTRARIAN_BEARISH") contrarianBearish.push(entry.symbol)
  }
  return { contrarianBullish, contrarianBearish }
}

export function ContrarianDivergenceStrip({
  onOpenDivergencePage
}: {
  readonly onOpenDivergencePage: () => void
}) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const bundle = workbenchQuery.data?.instRetailDivergence
  if (!bundle) return null

  const { contrarianBullish: bull, contrarianBearish: bear } = summarizeMergedEntries(
    mergeDivergenceEntries(bundle)
  )
  if (bull.length === 0 && bear.length === 0) return null

  return (
    <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
          <Scales size={13} />
          {isId ? "Ringkasan Divergensi Contrarian" : "Contrarian Divergence Summary"}
        </span>
        {bull.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="profit" className="text-[9px]">
              Contrarian Bullish
            </Badge>
            <span className="font-mono-num text-[11px] font-semibold text-foreground">
              {bull.join(", ")}
            </span>
          </div>
        )}
        {bear.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="loss" className="text-[9px]">
              Contrarian Bearish
            </Badge>
            <span className="font-mono-num text-[11px] font-semibold text-foreground">
              {bear.join(", ")}
            </span>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onOpenDivergencePage}
        className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--accent-phi)] hover:underline"
      >
        <span>{isId ? "Buka Institusi vs Ritel" : "Open Inst vs Retail"}</span>
        <ArrowRight size={11} />
      </button>
    </Card>
  )
}
