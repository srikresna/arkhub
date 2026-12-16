import { ArrowRight, Table, X } from "@phosphor-icons/react"
import type { WatchUiMode } from "@phark/shared"
import type { PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import {
  TRANSMISSION_CHANNEL_FILTERS,
  type TransmissionActionBucket,
  type TransmissionChannelFilter,
  type TransmissionCoreAssetRow,
  type TransmissionDagModel,
  type TransmissionPipeId,
  type VisibleGraphState
} from "./transmissionTypes"
import { TransmissionSynthesisHeader } from "./TransmissionSynthesisHeader"
import { TransmissionDagSvg } from "./TransmissionDagSvg"
import { TransmissionInspectorBar } from "./TransmissionInspectorBar"

export interface TransmissionFullscreenBodyProps {
  readonly dag: TransmissionDagModel
  readonly visible: VisibleGraphState
  readonly isId: boolean
  readonly uiMode: WatchUiMode
  readonly filter: TransmissionChannelFilter
  readonly focusedNodeId: string | null
  readonly selectedId: string | null
  readonly onFilterChange: (next: TransmissionChannelFilter) => void
  readonly onHoverNode: (nodeId: string | null) => void
  readonly onSelectNode: (nodeId: string) => void
  readonly onSelectEdge: (edgeId: string) => void
  readonly onResetFocus: () => void
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
}

export interface TransmissionFullscreenModalProps extends TransmissionFullscreenBodyProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

const FILTER_LABELS: Readonly<
  Record<TransmissionChannelFilter, { readonly id: string; readonly en: string }>
> = {
  all_active: { id: "Semua Aktif", en: "All Active" },
  rates: { id: "Rates & Term", en: "Rates & Term" },
  liquidity: { id: "Likuiditas & Plumbing", en: "Liquidity & Plumbing" },
  credit: { id: "Kredit & Vol", en: "Credit & Vol" },
  fx: { id: "USD & FX", en: "USD & FX" },
  regime_breaks: { id: "Regime Breaks", en: "Regime Breaks" }
}

const PIPE_SHORT: Readonly<Record<TransmissionPipeId, string>> = {
  l2_rates: "TIPS",
  l2_liquidity: "LIQ",
  l2_credit: "CRED",
  l2_fx: "USD"
}

function bucketVariant(
  bucket: TransmissionActionBucket | null,
  vetoActive: boolean
): "profit" | "loss" | "warn" | "secondary" {
  if (vetoActive || bucket === "FLAT_VETOED") return "loss"
  if (bucket === "TOP_LONGS") return "profit"
  if (bucket === "TOP_SHORTS") return "loss"
  if (bucket === "WAIT_PULLBACK") return "warn"
  return "secondary"
}

function verdictVariant(
  verdict: TransmissionCoreAssetRow["verdict"]
): "profit" | "loss" | "warn" | "secondary" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  if (verdict === "MIXED") return "warn"
  return "secondary"
}

function fmtSigned(val: number | null, digits = 1, suffix = ""): string {
  if (val === null || !Number.isFinite(val)) return "—"
  const sign = val > 0 ? "+" : ""
  return `${sign}${val.toFixed(digits)}${suffix}`
}

export function TransmissionFullscreenBody({
  dag,
  visible,
  isId,
  uiMode,
  filter,
  focusedNodeId,
  selectedId,
  onFilterChange,
  onHoverNode,
  onSelectNode,
  onSelectEdge,
  onResetFocus,
  onNavigatePage,
  onOpenAssetDeepDive,
  onOpenSeriesProvenance
}: TransmissionFullscreenBodyProps) {
  const activeInspector = selectedId ? (dag.inspectorById[selectedId] ?? null) : null
  const breakCount = dag.synthesis.regimeBreaks.activeCount

  return (
    <div className="min-w-0 space-y-4">
      <TransmissionSynthesisHeader
        synthesis={dag.synthesis}
        isId={isId}
        onSelectDominantPipe={(pipeId) => {
          onResetFocus()
          onSelectNode(pipeId)
        }}
        onSelectRegimeBreaks={() => {
          onResetFocus()
          onFilterChange("regime_breaks")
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
                  onResetFocus()
                  onFilterChange(key)
                }}
                className={cn(
                  "font-mono-num min-h-[32px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10px] transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {isId ? FILTER_LABELS[key].id : FILTER_LABELS[key].en}
                {key === "regime_breaks" && breakCount > 0 ? ` (${breakCount})` : ""}
              </button>
            )
          })}
        </div>
        {focusedNodeId && (
          <Button variant="outline" size="xs" onClick={onResetFocus}>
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
        onHoverNode={onHoverNode}
        onSelectNode={onSelectNode}
        onSelectEdge={onSelectEdge}
      />

      <TransmissionInspectorBar
        inspector={activeInspector}
        isId={isId}
        uiMode={uiMode}
        focusedNodeId={focusedNodeId}
        onResetFocus={onResetFocus}
        onNavigatePage={onNavigatePage}
        onOpenAssetDeepDive={onOpenAssetDeepDive}
        onOpenSeriesProvenance={onOpenSeriesProvenance}
      />

      <div className="space-y-2 rounded-[6px] border border-border bg-secondary/15 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Table size={14} className="text-[var(--accent-phi)]" />
            <h4 className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? `Matriks Transmisi ${dag.fullCoreAssets.length} Aset Inti (Shapley R² · Action Sheet · GFEVD)`
                : `${dag.fullCoreAssets.length} Core Assets Transmission Matrix (Shapley R² · Action Sheet · GFEVD)`}
            </h4>
          </div>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Klik aset untuk membuka Deep Dive" : "Click any asset to open Deep Dive"}
          </span>
        </div>

        <div className="max-w-full overflow-x-auto rounded-[5px] border border-border bg-card">
          <table className="w-full min-w-[780px] border-collapse text-left text-[11px]">
            <thead>
              <tr className="font-mono-num border-b border-border bg-secondary/40 text-[9.5px] text-[var(--ink-muted)] uppercase">
                <th className="px-2.5 py-2">{isId ? "Aset" : "Asset"}</th>
                <th className="px-2.5 py-2">{isId ? "Verdict & Skor" : "Verdict & Score"}</th>
                <th className="px-2.5 py-2">Action Sheet</th>
                <th className="px-2.5 py-2">Macro R²</th>
                <th className="px-2.5 py-2">{isId ? "Pipa Dominan" : "Top Pipe"}</th>
                <th className="px-2.5 py-2">β60D vs β5Y</th>
                <th className="px-2.5 py-2">GFEVD TX/RX</th>
                <th className="px-2.5 py-2">20D %</th>
                <th className="px-2.5 py-2 text-right">{isId ? "Aksi" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {dag.fullCoreAssets.map((row) => {
                const topShare = row.topPipeId ? row.pipeShares[row.topPipeId] : 0
                const topBeta = row.topPipeId ? row.pipeBetas[row.topPipeId] : null
                const gfevdTag =
                  row.gfevdNet !== null && Number.isFinite(row.gfevdNet)
                    ? `${row.gfevdNet >= 0 ? "TX" : "RX"} ${fmtSigned(row.gfevdNet, 1, "%")}`
                    : "—"
                return (
                  <tr
                    key={row.symbol}
                    className="border-b border-border/60 transition-colors last:border-b-0 hover:bg-secondary/35"
                  >
                    <td className="px-2.5 py-2">
                      <div className="font-mono-num font-semibold text-foreground">{row.symbol}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">{row.name}</div>
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={verdictVariant(row.verdict)}>{row.verdict}</Badge>
                        <span className="font-mono-num font-semibold text-foreground">
                          {fmtSigned(row.score, 0)}
                        </span>
                      </div>
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {row.actionBucket ? (
                          <Badge variant={bucketVariant(row.actionBucket, row.vetoActive)}>
                            {row.actionBucket}
                          </Badge>
                        ) : (
                          <span className="font-mono-num text-[var(--ink-muted)]">—</span>
                        )}
                        {row.maxRiskScalar !== null && Number.isFinite(row.maxRiskScalar) && (
                          <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                            {row.maxRiskScalar.toFixed(2)}×
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="font-mono-num px-2.5 py-2 font-semibold text-foreground">
                      {row.macroR2Pct !== null && Number.isFinite(row.macroR2Pct)
                        ? `${row.macroR2Pct.toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="font-mono-num px-2.5 py-2">
                      {row.topPipeId && topShare > 0 ? (
                        <Badge variant="phi">
                          {PIPE_SHORT[row.topPipeId]} {topShare.toFixed(0)}%
                        </Badge>
                      ) : (
                        <span className="text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                    <td className="font-mono-num px-2.5 py-2">
                      <div className="flex items-center gap-1">
                        <span className="text-foreground">{fmtSigned(topBeta, 2)}</span>
                        {row.beta60Vs252Flip && <Badge variant="warn">FLIP</Badge>}
                      </div>
                    </td>
                    <td className="font-mono-num px-2.5 py-2 text-foreground">{gfevdTag}</td>
                    <td
                      className="font-mono-num px-2.5 py-2 font-medium"
                      style={{
                        color:
                          row.chg20dPct === null || !Number.isFinite(row.chg20dPct)
                            ? "var(--ink-muted)"
                            : row.chg20dPct >= 0
                              ? "var(--semantic-profit)"
                              : "var(--semantic-loss)"
                      }}
                    >
                      {fmtSigned(row.chg20dPct, 1, "%")}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => onOpenAssetDeepDive(row.symbol)}
                      >
                        <span>{isId ? "Buka" : "Open"}</span>
                        <ArrowRight size={11} />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function TransmissionFullscreenModal({
  open,
  onOpenChange,
  onOpenAssetDeepDive,
  onNavigatePage,
  onOpenSeriesProvenance,
  ...rest
}: TransmissionFullscreenModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[65] flex max-h-[88vh] w-[calc(100%-1rem)] sm:w-[calc(100%-2rem)] max-w-[1340px] flex-col overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-5 pt-4 pb-3 pr-12">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="phi">4-LAYER CAUSAL DAG</Badge>
            <Badge variant="outline">FRED:DTWEXBGS · SHAPLEY R² · GFEVD</Badge>
          </div>
          <DialogTitle className="mt-1">
            {rest.isId
              ? "Peta Transmisi Makro Live v2 — Tampilan Penuh & 14 Aset Inti"
              : "Live Macro Transmission Map v2 — Fullscreen & 14 Core Assets"}
          </DialogTitle>
          <DialogDescription>
            {rest.isId
              ? "Eksplorasi penuh 4 lapis transmisi makro empiris beserta matriks 14 aset inti, Action Sheet, dan Regime Break."
              : "Full 4-layer empirical macro transmission network paired with all 14 core assets, Action Sheet buckets, and Regime Breaks."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <TransmissionFullscreenBody
            {...rest}
            onOpenAssetDeepDive={(symbol) => {
              onOpenChange(false)
              onOpenAssetDeepDive(symbol)
            }}
            onNavigatePage={(page) => {
              onOpenChange(false)
              onNavigatePage(page)
            }}
            onOpenSeriesProvenance={
              onOpenSeriesProvenance
                ? (seriesId) => {
                    onOpenChange(false)
                    onOpenSeriesProvenance(seriesId)
                  }
                : undefined
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
