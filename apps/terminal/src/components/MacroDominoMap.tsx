import { useMemo, useState } from "react"
import { ArrowsOutSimple, Path, X } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  AssetImpactItem,
  WatchDecisionSheetResponse,
  WatchGexCtaResponse,
  WatchImpactResponse,
  WatchMacroResponse,
  WatchQuantCorrelationResponse,
  WatchQuantWorkbenchResponse,
  WatchSeriesBundleEntry
} from "@/lib/api"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  buildMacroTransmissionDag,
  computeVisibleGraphState
} from "./transmission/transmissionDagBuilder"
import {
  TRANSMISSION_CHANNEL_FILTERS,
  type TransmissionChannelFilter
} from "./transmission/transmissionTypes"
import { TransmissionSynthesisHeader } from "./transmission/TransmissionSynthesisHeader"
import { TransmissionDagSvg } from "./transmission/TransmissionDagSvg"
import { TransmissionInspectorBar } from "./transmission/TransmissionInspectorBar"
import { TransmissionFullscreenModal } from "./transmission/TransmissionFullscreenModal"

export interface MacroDominoMapProps {
  readonly seriesBundles?: Readonly<Record<string, WatchSeriesBundleEntry>>
  readonly assets: readonly AssetImpactItem[]
  readonly macroData?: WatchMacroResponse | null
  readonly impactData?: WatchImpactResponse | null
  readonly workbenchData?: WatchQuantWorkbenchResponse | null
  readonly correlationsData?: WatchQuantCorrelationResponse | Record<string, unknown> | null
  readonly gexCtaData?: WatchGexCtaResponse | null
  readonly decisionSheetData?: WatchDecisionSheetResponse | null
}

const BROAD_USD_CANONICAL_SERIES = "FRED:DTWEXBGS"
const BROAD_USD_CANONICAL_LABEL = "Broad USD (DTWEXBGS)"

const CHANNEL_FILTER_LABELS: Readonly<
  Record<TransmissionChannelFilter, { readonly id: string; readonly en: string }>
> = {
  all_active: { id: "Semua Aktif", en: "All Active" },
  rates: { id: "Rates & Term", en: "Rates & Term" },
  liquidity: { id: "Likuiditas & Plumbing", en: "Liquidity & Plumbing" },
  credit: { id: "Kredit & Vol", en: "Credit & Vol" },
  fx: { id: "USD & FX", en: "USD & FX" },
  regime_breaks: { id: "Regime Breaks", en: "Regime Breaks" }
}

export function MacroDominoMap({
  seriesBundles,
  assets,
  macroData = null,
  impactData = null,
  workbenchData = null,
  correlationsData = null,
  gexCtaData = null,
  decisionSheetData = null
}: MacroDominoMapProps) {
  const { locale, uiMode, setPage, openAssetDeepDive, openSeriesProvenance } = useTerminal()
  const isId = locale === "id"

  const [filter, setFilter] = useState<TransmissionChannelFilter>("all_active")
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>("l2_fx")
  const [fullscreenOpen, setFullscreenOpen] = useState(false)

  const resolvedAssets = assets.length > 0 ? assets : (impactData?.impact?.assets ?? [])

  const dag = useMemo(
    () =>
      buildMacroTransmissionDag({
        macro: macroData,
        seriesBundles: seriesBundles ?? macroData?.seriesBundles ?? null,
        assets: resolvedAssets,
        workbench: workbenchData,
        correlations: correlationsData,
        gexCta: gexCtaData,
        decisionSheet: decisionSheetData
      }),
    [
      macroData,
      seriesBundles,
      resolvedAssets,
      workbenchData,
      correlationsData,
      gexCtaData,
      decisionSheetData
    ]
  )

  const activeFocusId = focusedNodeId ?? hoveredNodeId
  const visible = useMemo(
    () => computeVisibleGraphState(dag, filter, activeFocusId),
    [dag, filter, activeFocusId]
  )

  const activeInspector = useMemo(() => {
    if (selectedId && dag.inspectorById[selectedId]) {
      return dag.inspectorById[selectedId]!
    }
    return dag.inspectorById[dag.synthesis.dominantPipe.pipeId] ?? null
  }, [dag, selectedId])

  const handleSelectNode = (nodeId: string) => {
    setSelectedId(nodeId)
    setFocusedNodeId((prev) => (prev === nodeId ? null : nodeId))
  }

  const handleSelectEdge = (edgeId: string) => {
    setSelectedId(edgeId)
  }

  const handleResetFocus = () => {
    setFocusedNodeId(null)
    setHoveredNodeId(null)
  }

  const breakCount = dag.synthesis.regimeBreaks.activeCount

  return (
    <Card className="min-w-0 max-w-full space-y-3 overflow-x-clip p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Path size={16} className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-xs font-semibold text-foreground sm:text-sm">
                {isId
                  ? "Peta Transmisi Makro Live v2 (Causal DAG 4-Lapis)"
                  : "Live Macro Transmission Map v2 (4-Layer Causal DAG)"}
              </h3>
              <Badge variant="outline" className="hidden sm:inline-flex">
                {BROAD_USD_CANONICAL_SERIES}
              </Badge>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? `Jaringan empiris 4-lapis (Impuls → Pipa termasuk ${BROAD_USD_CANONICAL_LABEL} → Rel Rezim → Aset) berbasis Shapley R² & Diebold–Yilmaz GFEVD.`
                : `Empirical 4-layer network (Impulses → Pipes incl. ${BROAD_USD_CANONICAL_LABEL} → Regime Gate → Assets) weighted by Shapley R² & Diebold–Yilmaz GFEVD.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="profit">{isId ? "Hijau: Longgar" : "Green: Easing"}</Badge>
          <Badge variant="loss">{isId ? "Merah: Ketat" : "Red: Tightening"}</Badge>
          <Badge variant="warn">{isId ? "Amber Putus: Regime Break" : "Dashed Amber: Break"}</Badge>
          <Button
            variant="outline"
            size="xs"
            onClick={() => setFullscreenOpen(true)}
            aria-label={
              isId
                ? `Buka Peta Transmisi Penuh (${dag.fullCoreAssets.length} Aset)`
                : `Open Fullscreen Transmission Map (${dag.fullCoreAssets.length} Assets)`
            }
          >
            <ArrowsOutSimple size={12} />
            <span>
              {isId
                ? `Buka Penuh (${dag.fullCoreAssets.length} Aset)`
                : `Fullscreen (${dag.fullCoreAssets.length} Assets)`}
            </span>
          </Button>
        </div>
      </div>

      <TransmissionSynthesisHeader
        synthesis={dag.synthesis}
        isId={isId}
        onSelectDominantPipe={(pipeId) => {
          setSelectedId(pipeId)
          setFocusedNodeId(pipeId)
        }}
        onSelectRegimeBreaks={() => {
          handleResetFocus()
          setFilter("regime_breaks")
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {TRANSMISSION_CHANNEL_FILTERS.map((key) => {
            const active = filter === key && !focusedNodeId
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  handleResetFocus()
                  setFilter(key)
                }}
                className={cn(
                  "font-mono-num min-h-[34px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10px] transition-colors sm:min-h-7",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {isId ? CHANNEL_FILTER_LABELS[key].id : CHANNEL_FILTER_LABELS[key].en}
                {key === "regime_breaks" && breakCount > 0 ? ` (${breakCount})` : ""}
              </button>
            )
          })}
        </div>

        {focusedNodeId && (
          <Button variant="outline" size="xs" onClick={handleResetFocus}>
            <X size={12} />
            {isId ? "Reset Fokus" : "Reset Focus"}
          </Button>
        )}
      </div>

      <TransmissionDagSvg
        dag={dag}
        visible={visible}
        isId={isId}
        uiMode={uiMode}
        selectedId={selectedId}
        focusedNodeId={focusedNodeId}
        onHoverNode={setHoveredNodeId}
        onSelectNode={handleSelectNode}
        onSelectEdge={handleSelectEdge}
      />

      <TransmissionInspectorBar
        inspector={activeInspector}
        isId={isId}
        uiMode={uiMode}
        focusedNodeId={focusedNodeId}
        onResetFocus={handleResetFocus}
        onNavigatePage={setPage}
        onOpenAssetDeepDive={openAssetDeepDive}
        onOpenSeriesProvenance={openSeriesProvenance}
      />

      <TransmissionFullscreenModal
        open={fullscreenOpen}
        onOpenChange={setFullscreenOpen}
        dag={dag}
        visible={visible}
        isId={isId}
        uiMode={uiMode}
        filter={filter}
        focusedNodeId={focusedNodeId}
        selectedId={selectedId}
        onFilterChange={setFilter}
        onHoverNode={setHoveredNodeId}
        onSelectNode={handleSelectNode}
        onSelectEdge={handleSelectEdge}
        onResetFocus={handleResetFocus}
        onNavigatePage={setPage}
        onOpenAssetDeepDive={openAssetDeepDive}
        onOpenSeriesProvenance={openSeriesProvenance}
      />
    </Card>
  )
}
