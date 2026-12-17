import { useMemo, useState } from "react"
import { ArrowsOutSimple, Crosshair, Database, Path, X } from "@phosphor-icons/react"
import type { TracePillarId, WaveCIntelBundle } from "@phark/shared"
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
import { TransmissionCatalystStrip } from "./transmission/TransmissionCatalystStrip"
import { TransmissionAssetPicker } from "./transmission/TransmissionAssetPicker"
import { TransmissionDagSvg } from "./transmission/TransmissionDagSvg"
import { TransmissionInspectorBar } from "./transmission/TransmissionInspectorBar"
import {
  TransmissionReverseTracePanel,
  type TraceStepNumber
} from "./transmission/TransmissionReverseTracePanel"
import { TransmissionFullscreenModal } from "./transmission/TransmissionFullscreenModal"

export type TransmissionDepthMode = "causal_map" | "step_trace" | "raw_audit"

export interface MacroDominoMapProps {
  readonly seriesBundles?: Readonly<Record<string, WatchSeriesBundleEntry>>
  readonly assets: readonly AssetImpactItem[]
  readonly macroData?: WatchMacroResponse | null
  readonly impactData?: WatchImpactResponse | null
  readonly workbenchData?: WatchQuantWorkbenchResponse | null
  readonly correlationsData?: WatchQuantCorrelationResponse | Record<string, unknown> | null
  readonly gexCtaData?: WatchGexCtaResponse | null
  readonly decisionSheetData?: WatchDecisionSheetResponse | null
  readonly waveCData?: WaveCIntelBundle | null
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

const DEPTH_MODE_ITEMS: readonly {
  readonly id: TransmissionDepthMode
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "causal_map", labelId: "1 · Peta Kausal", labelEn: "1 · Causal Map" },
  { id: "step_trace", labelId: "2 · Lacak Bertahap", labelEn: "2 · Step Trace" },
  { id: "raw_audit", labelId: "3 · Audit Mentah", labelEn: "3 · Raw Audit" }
]

export function MacroDominoMap({
  seriesBundles,
  assets,
  macroData = null,
  impactData = null,
  workbenchData = null,
  correlationsData = null,
  gexCtaData = null,
  decisionSheetData = null,
  waveCData = null
}: MacroDominoMapProps) {
  const { locale, uiMode, setPage, openAssetDeepDive, openSeriesProvenance, openCatalogSeries } =
    useTerminal()
  const isId = locale === "id"

  const [depthMode, setDepthMode] = useState<TransmissionDepthMode>("causal_map")
  const [tracedSymbol, setTracedSymbol] = useState<string>("XAUUSD")
  const [traceInitStep, setTraceInitStep] = useState<TraceStepNumber>(5)
  const [traceInitPillar, setTraceInitPillar] = useState<TracePillarId | null>(null)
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
        decisionSheet: decisionSheetData,
        waveC: waveCData
      }),
    [
      macroData,
      seriesBundles,
      resolvedAssets,
      workbenchData,
      correlationsData,
      gexCtaData,
      decisionSheetData,
      waveCData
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
    const compactMatch = dag.compactAssets.find((a) => a.id === nodeId)
    if (compactMatch) {
      setTracedSymbol(compactMatch.leadSymbol)
    }
  }

  const handleSelectEdge = (edgeId: string) => {
    setSelectedId(edgeId)
  }

  const handleResetFocus = () => {
    setFocusedNodeId(null)
    setHoveredNodeId(null)
  }

  const handleTraceSymbol = (symbol: string, step: TraceStepNumber = 5, pillar: TracePillarId | null = null) => {
    setTracedSymbol(symbol.trim().toUpperCase())
    setTraceInitStep(step)
    setTraceInitPillar(pillar)
    setDepthMode((prev) => (prev === "raw_audit" ? "raw_audit" : "step_trace"))
  }

  const handleSelectPillar = (pillarId: TracePillarId) => {
    setTraceInitPillar(pillarId)
    setTraceInitStep(2)
    setDepthMode("step_trace")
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
                  ? "Peta Transmisi Makro Live v3 (Bertahap & Jejak Data Mentah)"
                  : "Live Macro Transmission Map v3 (Progressive & Raw-Traceable)"}
              </h3>
              <Badge variant="outline" className="hidden sm:inline-flex">
                {BROAD_USD_CANONICAL_SERIES}
              </Badge>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? `Ekosistem penuh 5-tahap (L0 Katalis → 6 Pilar A–F → 4 Pipa incl. ${BROAD_USD_CANONICAL_LABEL} → 5 Gate & COT Flow → 39 Aset) yang dapat dilacak balik dari hasil akhir ke data mentah PG17.`
                : `Full 5-stage ecosystem (L0 Catalysts → 6 Pillars A–F → 4 Pipes incl. ${BROAD_USD_CANONICAL_LABEL} → 5 Gates & COT Flow → 39 Assets) reverse-traceable from final outcome down to raw PG17 records.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <TransmissionAssetPicker
            assets={dag.fullCoreAssets}
            selectedSymbol={tracedSymbol}
            isId={isId}
            onSelectSymbol={(sym) => handleTraceSymbol(sym, 5, null)}
          />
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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-secondary/20 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {DEPTH_MODE_ITEMS.map((item) => {
            const active = depthMode === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDepthMode(item.id)}
                className={cn(
                  "font-mono-num min-h-8 cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10.5px] transition-colors sm:min-h-7",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-card/80 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {isId ? item.labelId : item.labelEn}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="profit">{isId ? "Hijau: Longgar" : "Green: Easing"}</Badge>
          <Badge variant="loss">{isId ? "Merah: Ketat" : "Red: Tightening"}</Badge>
          <Badge variant="warn">{isId ? "Amber Putus: Break" : "Dashed Amber: Break"}</Badge>
        </div>
      </div>

      <TransmissionSynthesisHeader
        synthesis={dag.synthesis}
        isId={isId}
        onSelectDominantPipe={(pipeId) => {
          setDepthMode("causal_map")
          setSelectedId(pipeId)
          setFocusedNodeId(pipeId)
        }}
        onSelectRegimeBreaks={() => {
          setDepthMode("causal_map")
          handleResetFocus()
          setFilter("regime_breaks")
        }}
      />

      <TransmissionCatalystStrip
        ecosystem={dag.ecosystem}
        isId={isId}
        onTraceSymbol={(sym) => handleTraceSymbol(sym, 5, null)}
        onNavigatePage={setPage}
        onOpenSeriesProvenance={openSeriesProvenance}
        onSelectPillar={handleSelectPillar}
      />

      {depthMode === "causal_map" ? (
        <>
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

            <div className="flex flex-wrap items-center gap-1.5">
              {focusedNodeId && (
                <Button variant="outline" size="xs" onClick={handleResetFocus}>
                  <X size={12} />
                  {isId ? "Reset Fokus" : "Reset Focus"}
                </Button>
              )}
              <Button variant="phi" size="xs" onClick={() => handleTraceSymbol(tracedSymbol, 5, null)}>
                <Crosshair size={12} />
                <span>
                  {isId ? `Lacak ${tracedSymbol} → Data Mentah` : `Trace ${tracedSymbol} → Raw Data`}
                </span>
              </Button>
            </div>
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
            onTraceSymbol={(sym) => handleTraceSymbol(sym, 5, null)}
          />
        </>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Database size={13} className="text-[var(--accent-phi)]" />
              {depthMode === "step_trace"
                ? isId
                  ? "Mode Bertahap: telusuri berurut dari Tahap 5 (Hasil Akhir) → Tahap 1 (Observasi Mentah PG17)."
                  : "Progressive Mode: walk step-by-step from Stage 5 (Outcome) → Stage 1 (Raw PG17 Observations)."
                : isId
                  ? "Mode Audit Mentah: semua 5 tahap terbuka sekaligus untuk inspeksi menyeluruh."
                  : "Raw Audit Mode: all 5 stages expanded simultaneously for full provenance inspection."}
            </span>
            <Button variant="outline" size="xs" onClick={() => setDepthMode("causal_map")}>
              {isId ? "Kembali ke Peta DAG" : "Back to DAG Map"}
            </Button>
          </div>

          <TransmissionReverseTracePanel
            key={`${tracedSymbol}-${traceInitStep}-${traceInitPillar ?? "none"}-${depthMode}`}
            symbol={tracedSymbol}
            auditAllMode={depthMode === "raw_audit"}
            initialStep={traceInitStep}
            initialPillar={traceInitPillar}
            isId={isId}
            onNavigatePage={setPage}
            onOpenAssetDeepDive={openAssetDeepDive}
            onOpenSeriesProvenance={openSeriesProvenance}
            onOpenCatalogSeries={openCatalogSeries}
          />
        </div>
      )}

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
        onTraceSymbol={(sym) => handleTraceSymbol(sym, 5, null)}
      />
    </Card>
  )
}
