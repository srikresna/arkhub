import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, ArrowUpRight, GitBranch, ShieldWarning } from "@phosphor-icons/react"
import {
  isTerminalPreviewMode,
  watchApi,
  watchI101Api,
  type AssetImpactItem,
  type WatchDecisionSheetResponse,
  type WatchGexCtaResponse,
  type WatchMacroResponse,
  type WatchQuantCorrelationResponse,
  type WatchQuantWorkbenchResponse
} from "@/lib/api"
import type { PageId } from "@/lib/navigation"
import { buildMacroTransmissionDag } from "@/components/transmission/transmissionDagBuilder"
import type {
  TransmissionDagModel,
  TransmissionGateNode,
  TransmissionImpulseNode,
  TransmissionPipeId,
  TransmissionPipeNode
} from "@/components/transmission/transmissionTypes"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

export interface AssetCausalPathView {
  readonly symbol: string
  readonly impulse: TransmissionImpulseNode | null
  readonly pipe: TransmissionPipeNode | null
  readonly shapleySharePct: number | null
  readonly macroR2Pct: number | null
  readonly secondaryPipe: {
    readonly pipe: TransmissionPipeNode
    readonly sharePct: number
  } | null
  readonly activeGates: readonly TransmissionGateNode[]
  readonly directGateIds: readonly string[]
}

const PIPE_ORDER: readonly TransmissionPipeId[] = [
  "l2_rates",
  "l2_liquidity",
  "l2_credit",
  "l2_fx"
]

export function buildAssetCausalPathView(
  symbol: string,
  dag: TransmissionDagModel
): AssetCausalPathView {
  const sym = symbol.trim().toUpperCase()
  const assetRow = dag.fullCoreAssets.find((r) => r.symbol.toUpperCase() === sym) ?? null
  const pipeById = new Map(dag.pipes.map((p) => [p.id, p]))
  const impulseById = new Map(dag.impulses.map((n) => [n.id, n]))

  const rankedPipes = assetRow
    ? PIPE_ORDER.map((id) => ({ id, share: assetRow.pipeShares[id] ?? 0 }))
        .filter((x) => x.share > 0)
        .sort((a, b) => b.share - a.share)
    : []

  const topPipeId = assetRow?.topPipeId ?? rankedPipes[0]?.id ?? dag.synthesis.dominantPipe.pipeId
  const pipe = pipeById.get(topPipeId) ?? null
  const rawTopShare = assetRow?.pipeShares[topPipeId] ?? 0
  const shapleySharePct =
    rawTopShare > 0 ? Number(rawTopShare.toFixed(1)) : pipe?.avgShapleySharePct ?? null

  const secondCandidate = rankedPipes.find((x) => x.id !== topPipeId)
  const secondaryPipe =
    secondCandidate && pipeById.get(secondCandidate.id)
      ? {
          pipe: pipeById.get(secondCandidate.id)!,
          sharePct: Number(secondCandidate.share.toFixed(1))
        }
      : null

  const l1EdgesForPipe = dag.edges
    .filter((e) => e.stage === "L1_L2" && e.target === topPipeId)
    .sort((a, b) => (b.weightScore ?? -1) - (a.weightScore ?? -1))
  const topImpulseId = l1EdgesForPipe[0]?.source ?? null
  const impulse = topImpulseId ? (impulseById.get(topImpulseId as TransmissionImpulseNode["id"]) ?? null) : null

  const compactCluster =
    dag.compactAssets.find((c) => c.leadSymbol === sym || c.members.includes(sym)) ?? null
  const directGateSet = new Set<string>()
  if (compactCluster) {
    for (const edge of dag.edges) {
      if (edge.stage === "L2_L4" && edge.target === compactCluster.id) {
        for (const gid of edge.gateIds) directGateSet.add(gid)
      }
    }
  }
  if (sym === "XAUUSD" || sym === "XAGUSD") {
    const gp = dag.gates.find((g) => g.id === "r2_gold_paradox")
    if (gp && gp.status !== "NORMAL") directGateSet.add(gp.id)
  }

  const activeGates = dag.gates
    .filter((g) => g.status === "BREAK" || g.status === "WATCH")
    .sort((a, b) => {
      const aDirect = directGateSet.has(a.id) ? 0 : 1
      const bDirect = directGateSet.has(b.id) ? 0 : 1
      if (aDirect !== bDirect) return aDirect - bDirect
      return (a.status === "BREAK" ? 0 : 1) - (b.status === "BREAK" ? 0 : 1)
    })

  return {
    symbol: sym,
    impulse,
    pipe,
    shapleySharePct,
    macroR2Pct: assetRow?.macroR2Pct ?? null,
    secondaryPipe,
    activeGates,
    directGateIds: Array.from(directGateSet)
  }
}

export function ImpactCausalPathStripView({
  symbol,
  isId,
  dag,
  onNavigateOverview
}: {
  readonly symbol: string
  readonly isId: boolean
  readonly dag: TransmissionDagModel
  readonly onNavigateOverview: () => void
}) {
  const path = useMemo(() => buildAssetCausalPathView(symbol, dag), [symbol, dag])
  const directSet = useMemo(() => new Set(path.directGateIds), [path.directGateIds])

  return (
    <Card className="space-y-2.5 overflow-x-clip border-[var(--accent-phi)]/35 bg-card px-3.5 py-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <GitBranch size={14} className="shrink-0 text-[var(--accent-phi)]" />
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-foreground uppercase">
            {isId ? `Jalur Kausal Aktif · ${path.symbol}` : `Active Causal Path · ${path.symbol}`}
          </span>
          {path.macroR2Pct !== null ? (
            <Badge variant="outline" className="font-mono-num text-[9px]">
              Macro R² {path.macroR2Pct.toFixed(0)}%
            </Badge>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onNavigateOverview}
          className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/50 bg-[var(--accent-phi-soft)]/50 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] transition-colors hover:bg-[var(--accent-phi-soft)]"
        >
          <span>{isId ? "Buka DAG Overview" : "Open Overview DAG"}</span>
          <ArrowUpRight size={11} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px]">
        <div className="inline-flex min-w-0 items-center gap-1.5 rounded-[4px] border border-border bg-secondary/45 px-2 py-1">
          <span className="text-[9px] font-semibold text-[var(--ink-muted)] uppercase">L1</span>
          <span className="truncate font-semibold text-foreground">
            {path.impulse ? (isId ? path.impulse.labelId : path.impulse.labelEn) : "—"}
          </span>
          {path.impulse ? (
            <span className="text-[10px] text-[var(--ink-secondary)]">
              {path.impulse.primaryFormatted}
            </span>
          ) : null}
        </div>

        <ArrowRight size={12} className="shrink-0 text-[var(--ink-muted)]" />

        <div className="inline-flex min-w-0 items-center gap-1.5 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/35 px-2 py-1">
          <span className="text-[9px] font-semibold text-[var(--accent-phi)] uppercase">L2</span>
          <span className="truncate font-semibold text-foreground">
            {path.pipe ? (isId ? path.pipe.labelId : path.pipe.labelEn) : "—"}
          </span>
          {path.shapleySharePct !== null ? (
            <Badge variant="phi" className="font-mono-num text-[9px]">
              Shapley {path.shapleySharePct.toFixed(0)}%
            </Badge>
          ) : null}
        </div>

        <ArrowRight size={12} className="shrink-0 text-[var(--ink-muted)]" />

        <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-secondary/45 px-2 py-1">
          <span className="text-[9px] font-semibold text-[var(--ink-muted)] uppercase">L4</span>
          <span className="font-semibold text-foreground">{path.symbol}</span>
        </div>

        {path.secondaryPipe ? (
          <span className="text-[10px] text-[var(--ink-muted)]">
            {isId ? "sekunder:" : "secondary:"}{" "}
            {isId ? path.secondaryPipe.pipe.labelId : path.secondaryPipe.pipe.labelEn}{" "}
            ({path.secondaryPipe.sharePct.toFixed(0)}%)
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
        <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
          {isId ? "Gerbang Rezim L3:" : "L3 Regime Gates:"}
        </span>
        {path.activeGates.length > 0 ? (
          path.activeGates.map((gate) => {
            const isDirect = directSet.has(gate.id)
            return (
              <Badge
                key={gate.id}
                variant={gate.status === "BREAK" ? "loss" : "warn"}
                className="gap-1 font-mono-num text-[10px]"
              >
                <ShieldWarning size={10} />
                <span>
                  {isId ? gate.labelId : gate.labelEn} · {gate.status}
                  {gate.metricFormatted !== "—" ? ` (${gate.metricFormatted})` : ""}
                  {isDirect ? (isId ? " · LANGSUNG" : " · DIRECT") : ""}
                </span>
              </Badge>
            )
          })
        ) : (
          <Badge variant="profit" className="font-mono-num text-[10px]">
            {isId
              ? "4/4 Gerbang L3 Normal (Gold Paradox / Stock-Bond / Reserve / GEX)"
              : "4/4 L3 Gates Normal (Gold Paradox / Stock-Bond / Reserve / GEX)"}
          </Badge>
        )}
      </div>
    </Card>
  )
}

export function ImpactCausalPathStrip({
  symbol,
  isId,
  assets,
  macroData,
  workbenchData,
  decisionSheetData,
  correlationsData,
  gexCtaData,
  onNavigatePage
}: {
  readonly symbol: string
  readonly isId: boolean
  readonly assets: readonly AssetImpactItem[]
  readonly macroData?: WatchMacroResponse | null
  readonly workbenchData?: WatchQuantWorkbenchResponse | null
  readonly decisionSheetData?: WatchDecisionSheetResponse | null
  readonly correlationsData?: WatchQuantCorrelationResponse | Record<string, unknown> | null
  readonly gexCtaData?: WatchGexCtaResponse | null
  readonly onNavigatePage: (page: PageId) => void
}) {
  const corrQuery = useQuery({
    queryKey: ["watch", "quant", "correlation"],
    queryFn: watchApi.quantCorrelation,
    enabled: !correlationsData && !isTerminalPreviewMode(),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
    retry: false
  })

  const gexCtaQuery = useQuery({
    queryKey: ["watch", "i101", "gex-cta"],
    queryFn: ({ signal }) => watchI101Api.gexCta(signal),
    enabled: !gexCtaData,
    staleTime: 120_000,
    refetchOnWindowFocus: false,
    retry: false
  })

  const dag = useMemo(
    () =>
      buildMacroTransmissionDag({
        macro: macroData ?? null,
        seriesBundles: macroData?.seriesBundles ?? null,
        assets,
        workbench: workbenchData ?? null,
        correlations: correlationsData ?? corrQuery.data ?? null,
        gexCta: gexCtaData ?? gexCtaQuery.data ?? null,
        decisionSheet: decisionSheetData ?? null
      }),
    [
      macroData,
      assets,
      workbenchData,
      correlationsData,
      corrQuery.data,
      gexCtaData,
      gexCtaQuery.data,
      decisionSheetData
    ]
  )

  return (
    <ImpactCausalPathStripView
      symbol={symbol}
      isId={isId}
      dag={dag}
      onNavigateOverview={() => onNavigatePage("overview")}
    />
  )
}
