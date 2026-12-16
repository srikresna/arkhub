import { useId, type KeyboardEvent } from "react"
import type { WatchUiMode } from "@phark/shared"
import type {
  TransmissionCompactAssetNode,
  TransmissionDagModel,
  TransmissionEdge,
  TransmissionGateNode,
  TransmissionImpulseNode,
  TransmissionPipeNode,
  TransmissionPolarity,
  VisibleGraphState
} from "./transmissionTypes"

export interface TransmissionDagSvgProps {
  readonly dag: TransmissionDagModel
  readonly visible: VisibleGraphState
  readonly isId: boolean
  readonly uiMode: WatchUiMode
  readonly selectedId: string | null
  readonly focusedNodeId: string | null
  readonly onHoverNode: (nodeId: string | null) => void
  readonly onSelectNode: (nodeId: string) => void
  readonly onSelectEdge: (edgeId: string) => void
}

interface BoxCoord {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly cy: number
}

const L1_X = 16
const L1_W = 206
const L1_H = 84
const L2_X = 296
const L2_W = 224
const L2_H = 84
const L3_X = 594
const L3_W = 176
const L3_H = 80
const L4_X = 852
const L4_W = 252
const L4_H = 68

const safeNum = (val: number, fallback: number): number => (Number.isFinite(val) ? val : fallback)
const clipText = (text: string, maxLen: number): string =>
  text.length <= maxLen ? text : `${text.slice(0, Math.max(1, maxLen - 1))}…`

function buildSparklinePoints(
  values: readonly number[],
  x: number,
  y: number,
  width: number,
  height: number
): string | null {
  const clean = values.filter((v) => Number.isFinite(v))
  if (clean.length < 2) return null
  const minVal = Math.min(...clean)
  const maxVal = Math.max(...clean)
  const span = maxVal - minVal
  const pts: string[] = []
  for (let i = 0; i < clean.length; i += 1) {
    const px = x + (i / (clean.length - 1)) * width
    const ratio = span > 1e-9 ? (clean[i]! - minVal) / span : 0.5
    const py = y + height - ratio * height
    if (Number.isFinite(px) && Number.isFinite(py)) pts.push(`${px.toFixed(1)},${py.toFixed(1)}`)
  }
  return pts.length >= 2 ? pts.join(" ") : null
}

function polarityVisual(polarity: TransmissionPolarity) {
  if (polarity === "easing") {
    return { stroke: "var(--semantic-profit)", fill: "var(--semantic-profit-soft)", text: "var(--semantic-profit)", markerKey: "profit" as const, dashed: false }
  }
  if (polarity === "tightening") {
    return { stroke: "var(--semantic-loss)", fill: "var(--semantic-loss-soft)", text: "var(--semantic-loss)", markerKey: "loss" as const, dashed: false }
  }
  if (polarity === "regime_break") {
    return { stroke: "var(--semantic-warn)", fill: "var(--semantic-warn-soft)", text: "var(--semantic-warn)", markerKey: "warn" as const, dashed: true }
  }
  return { stroke: "var(--accent-phi)", fill: "var(--accent-phi-soft)", text: "var(--accent-phi)", markerKey: "phi" as const, dashed: false }
}

function gateVisual(status: TransmissionGateNode["status"]) {
  if (status === "BREAK") return { stroke: "var(--semantic-warn)", fill: "var(--semantic-warn-soft)", text: "var(--semantic-warn)" }
  if (status === "WATCH") return { stroke: "var(--accent-phi)", fill: "var(--accent-phi-soft)", text: "var(--accent-phi)" }
  return { stroke: "var(--semantic-profit)", fill: "var(--semantic-profit-soft)", text: "var(--semantic-profit)" }
}

function assetVisual(asset: TransmissionCompactAssetNode) {
  if (asset.vetoActive || asset.actionBucket === "FLAT_VETOED" || asset.verdict === "HEADWIND") {
    return { stroke: "var(--semantic-loss)", fill: "var(--semantic-loss-soft)", text: "var(--semantic-loss)" }
  }
  if (asset.verdict === "TAILWIND") {
    return { stroke: "var(--semantic-profit)", fill: "var(--semantic-profit-soft)", text: "var(--semantic-profit)" }
  }
  return { stroke: "var(--semantic-warn)", fill: "var(--semantic-warn-soft)", text: "var(--semantic-warn)" }
}

function shortPipeCode(pipeId: string | null): string {
  if (pipeId === "l2_rates") return "TIPS"
  if (pipeId === "l2_liquidity") return "LIQ"
  if (pipeId === "l2_credit") return "CRED"
  if (pipeId === "l2_fx") return "USD"
  return "MACRO"
}

function shortBucketTag(asset: TransmissionCompactAssetNode): string {
  if (asset.vetoActive || asset.actionBucket === "FLAT_VETOED") return "VETO"
  if (asset.actionBucket === "TOP_LONGS") return "LONG"
  if (asset.actionBucket === "TOP_SHORTS") return "SHORT"
  if (asset.actionBucket === "WAIT_PULLBACK") return "WAIT"
  return asset.verdict === "UNKNOWN" ? "—" : asset.verdict
}

function makeInteractiveProps(ariaLabel: string, onActivate: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    "aria-label": ariaLabel,
    className: "cursor-pointer outline-none focus-visible:opacity-90",
    onClick: onActivate,
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onActivate()
      }
    }
  }
}

function buildCubicPath(x1: number, y1: number, x2: number, y2: number): string {
  const sx1 = safeNum(x1, 0)
  const sy1 = safeNum(y1, 0)
  const sx2 = safeNum(x2, 0)
  const sy2 = safeNum(y2, 0)
  const midX = (sx1 + sx2) / 2
  return `M ${sx1.toFixed(1)} ${sy1.toFixed(1)} C ${midX.toFixed(1)} ${sy1.toFixed(1)}, ${midX.toFixed(1)} ${sy2.toFixed(1)}, ${sx2.toFixed(1)} ${sy2.toFixed(1)}`
}

export function TransmissionDagSvg({
  dag,
  visible,
  isId,
  uiMode,
  selectedId,
  focusedNodeId,
  onHoverNode,
  onSelectNode,
  onSelectEdge
}: TransmissionDagSvgProps) {
  const rawUid = useId()
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "") || "txdag"
  const isPro = uiMode !== "beginner"

  const coords = new Map<string, BoxCoord>()
  dag.impulses.forEach((n, i) => coords.set(n.id, { x: L1_X, y: 36 + i * 98, w: L1_W, h: L1_H, cy: 36 + i * 98 + L1_H / 2 }))
  dag.pipes.forEach((n, i) => coords.set(n.id, { x: L2_X, y: 36 + i * 98, w: L2_W, h: L2_H, cy: 36 + i * 98 + L2_H / 2 }))
  dag.gates.forEach((n, i) => coords.set(n.id, { x: L3_X, y: 40 + i * 94, w: L3_W, h: L3_H, cy: 40 + i * 94 + L3_H / 2 }))
  dag.compactAssets.forEach((n, i) => coords.set(n.id, { x: L4_X, y: 36 + i * 78, w: L4_W, h: L4_H, cy: 36 + i * 78 + L4_H / 2 }))

  const l1Edges = dag.edges.filter((e) => e.stage === "L1_L2")
  const l2LoopEdges = dag.edges.filter((e) => e.stage === "L2_L2")
  const directL2L4Edges = dag.edges.filter((e) => e.stage === "L2_L4" && e.gateIds.length === 0)
  const gatedL2L4Edges = dag.edges.filter((e) => e.stage === "L2_L4" && e.gateIds.length > 0)

  const renderEdgePath = (edge: TransmissionEdge, d: string, markerEnd: boolean) => {
    const vis = polarityVisual(edge.polarity)
    const isSel = selectedId === edge.id
    const opacity = isSel ? 1 : safeNum(visible.edgeOpacity[edge.id] ?? 1, 1)
    const strokeW = safeNum(edge.strokeWidth, 1.4) + (isSel ? 0.8 : 0)
    const label = isId ? edge.inspector.titleId : edge.inspector.titleEn
    return (
      <g key={`${edge.id}-${markerEnd ? "end" : "in"}`} opacity={opacity} {...makeInteractiveProps(label, () => onSelectEdge(edge.id))}>
        <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
        <path
          d={d}
          fill="none"
          stroke={vis.stroke}
          strokeWidth={Number(strokeW.toFixed(2))}
          strokeDasharray={vis.dashed ? "6 4" : undefined}
          strokeLinecap="round"
          markerEnd={markerEnd ? `url(#${uid}-arrow-${vis.markerKey})` : undefined}
        />
      </g>
    )
  }

  return (
    <div className="min-w-0 max-w-full space-y-1.5">
      <div className="font-mono-num flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)] sm:hidden">
        <span>{isId ? "Peta 4-Lapis DAG" : "4-Layer Causal DAG"}</span>
        <span>{isId ? "Geser diagram ke kanan →" : "Swipe diagram horizontally →"}</span>
      </div>

      <div className="max-w-full overflow-x-auto rounded-[6px] border border-border bg-secondary/20 p-2">
        <svg
          viewBox="0 0 1120 436"
          className="h-auto w-full min-w-[860px] select-none"
          role="img"
          aria-label={isId ? "Diagram Transmisi Makro 4-Lapis" : "4-Layer Macro Transmission Diagram"}
        >
          <defs>
            {(
              [
                ["profit", "var(--semantic-profit)"],
                ["loss", "var(--semantic-loss)"],
                ["warn", "var(--semantic-warn)"],
                ["phi", "var(--accent-phi)"]
              ] as const
            ).map(([key, color]) => (
              <marker
                key={key}
                id={`${uid}-arrow-${key}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={color} />
              </marker>
            ))}
          </defs>

          <text x={L1_X} y={20} fontSize="10" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
            {isId ? "L1 · IMPULS MAKRO" : "L1 · MACRO IMPULSES"}
          </text>
          <text x={L2_X} y={20} fontSize="10" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
            {isId ? "L2 · PIPA TRANSMISI" : "L2 · TRANSMISSION PIPES"}
          </text>
          <text x={L3_X - 10} y={20} fontSize="10" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
            {isId ? "L3 · REL REZIM & GATE" : "L3 · REGIME GATE RAIL"}
          </text>
          <text x={L4_X} y={20} fontSize="10" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
            {isId ? "L4 · TARGET ASET" : "L4 · CROSS-ASSET TARGETS"}
          </text>

          {l1Edges.map((edge) => {
            const src = coords.get(edge.source)
            const dst = coords.get(edge.target)
            if (!src || !dst) return null
            return renderEdgePath(edge, buildCubicPath(src.x + src.w, src.cy, dst.x - 4, dst.cy), true)
          })}

          {l2LoopEdges.map((edge, idx) => {
            const src = coords.get(edge.source)
            const dst = coords.get(edge.target)
            if (!src || !dst) return null
            const arcX = L2_X + L2_W + 26 + idx * 14
            const y1 = src.cy + 14
            const y2 = dst.cy - 14 + idx * 12
            const d = `M ${(src.x + src.w).toFixed(1)} ${y1.toFixed(1)} C ${arcX.toFixed(1)} ${y1.toFixed(1)}, ${arcX.toFixed(1)} ${y2.toFixed(1)}, ${(dst.x + dst.w + 4).toFixed(1)} ${y2.toFixed(1)}`
            return renderEdgePath(edge, d, true)
          })}

          {directL2L4Edges.map((edge) => {
            const src = coords.get(edge.source)
            const dst = coords.get(edge.target)
            if (!src || !dst) return null
            return renderEdgePath(edge, buildCubicPath(src.x + src.w, src.cy, dst.x - 4, dst.cy), true)
          })}

          <rect
            x={584}
            y={30}
            width={196}
            height={392}
            rx={8}
            fill="var(--bg-surface)"
            fillOpacity="0.9"
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />

          {gatedL2L4Edges.map((edge) => {
            const src = coords.get(edge.source)
            const dst = coords.get(edge.target)
            const gate = edge.gateIds[0] ? coords.get(edge.gateIds[0]) : undefined
            if (!src || !dst || !gate) return null
            return (
              <g key={edge.id}>
                {renderEdgePath(edge, buildCubicPath(src.x + src.w, src.cy, gate.x - 3, gate.cy), false)}
                {renderEdgePath(edge, buildCubicPath(gate.x + gate.w, gate.cy, dst.x - 4, dst.cy), true)}
              </g>
            )
          })}

          {dag.impulses.map((node: TransmissionImpulseNode) => {
            const box = coords.get(node.id)
            if (!box) return null
            const vis = polarityVisual(node.polarity)
            const spark = buildSparklinePoints(node.sparkline20d, box.x + 128, box.y + 30, 68, 22)
            const active = focusedNodeId === node.id || selectedId === node.id
            const opacity = safeNum(visible.nodeOpacity[node.id] ?? 1, 1)
            const aria = `${isId ? node.labelId : node.labelEn}: ${node.primaryFormatted}`
            return (
              <g
                key={node.id}
                opacity={opacity}
                onMouseEnter={() => onHoverNode(node.id)}
                onMouseLeave={() => onHoverNode(null)}
                {...makeInteractiveProps(aria, () => onSelectNode(node.id))}
              >
                <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={6} fill="var(--bg-surface)" stroke={active ? "var(--accent-phi)" : vis.stroke} strokeWidth={active ? 2.2 : 1.3} />
                <rect x={box.x} y={box.y} width={4} height={box.h} rx={2} fill={vis.stroke} />
                <text x={box.x + 12} y={box.y + 18} fontSize="9.5" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
                  {clipText(`${node.shortLabel} · ${isId ? node.labelId : node.labelEn}`, 24)}
                </text>
                <text x={box.x + 12} y={box.y + 44} fontSize="15" fontWeight="700" fill="var(--ink-primary)" fontFamily="var(--font-mono)">
                  {clipText(node.primaryFormatted, 12)}
                </text>
                {spark && <polyline points={spark} fill="none" stroke={vis.stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
                <text x={box.x + 12} y={box.y + 62} fontSize="9.5" fontWeight="600" fill={vis.text} fontFamily="var(--font-mono)">
                  {clipText(node.deltaFormatted, 16)}
                </text>
                <text x={box.x + 12} y={box.y + 75} fontSize="8.8" fill="var(--ink-secondary)">
                  {clipText(isId ? node.subMetricId : node.subMetricEn, 28)}
                </text>
              </g>
            )
          })}

          {dag.pipes.map((node: TransmissionPipeNode) => {
            const box = coords.get(node.id)
            if (!box) return null
            const vis = polarityVisual(node.polarity)
            const spark = buildSparklinePoints(node.sparkline20d, box.x + 144, box.y + 30, 68, 22)
            const active = focusedNodeId === node.id || selectedId === node.id
            const opacity = safeNum(visible.nodeOpacity[node.id] ?? 1, 1)
            const showGfevd = node.gfevdNet !== null && Number.isFinite(node.gfevdNet) && (isPro || node.gfevdRole === "TX" || node.gfevdRole === "RX")
            const gfevdLabel = showGfevd ? `${node.gfevdRole} ${node.gfevdNet! > 0 ? "+" : ""}${node.gfevdNet!.toFixed(1)}%` : null
            const headerLabel = node.id === "l2_fx" ? "BROAD USD (DTWEXBGS)" : node.shortLabel
            const subLine =
              isPro && node.avgShapleySharePct !== null && Number.isFinite(node.avgShapleySharePct)
                ? `Shapley ${node.avgShapleySharePct.toFixed(0)}% · ${isId ? node.subMetricId : node.subMetricEn}`
                : isId
                  ? node.subMetricId
                  : node.subMetricEn
            const aria = `${isId ? node.labelId : node.labelEn} (${node.seriesId}): ${node.primaryFormatted}`
            return (
              <g
                key={node.id}
                opacity={opacity}
                onMouseEnter={() => onHoverNode(node.id)}
                onMouseLeave={() => onHoverNode(null)}
                {...makeInteractiveProps(aria, () => onSelectNode(node.id))}
              >
                <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={6} fill="var(--bg-surface)" stroke={active ? "var(--accent-phi)" : vis.stroke} strokeWidth={active ? 2.2 : 1.4} />
                <rect x={box.x} y={box.y} width={4} height={box.h} rx={2} fill={vis.stroke} />
                <text x={box.x + 12} y={box.y + 18} fontSize="9.2" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
                  {clipText(headerLabel, 21)}
                </text>
                {gfevdLabel && (
                  <g>
                    <rect
                      x={box.x + box.w - 72}
                      y={box.y + 7}
                      width={64}
                      height={15}
                      rx={3}
                      fill={node.gfevdRole === "TX" ? "var(--semantic-loss-soft)" : "var(--semantic-profit-soft)"}
                      stroke={node.gfevdRole === "TX" ? "var(--semantic-loss)" : "var(--semantic-profit)"}
                      strokeWidth="0.8"
                    />
                    <text
                      x={box.x + box.w - 40}
                      y={box.y + 17.5}
                      textAnchor="middle"
                      fontSize="8.2"
                      fontWeight="600"
                      fill={node.gfevdRole === "TX" ? "var(--semantic-loss)" : "var(--semantic-profit)"}
                      fontFamily="var(--font-mono)"
                    >
                      {gfevdLabel}
                    </text>
                  </g>
                )}
                <text x={box.x + 12} y={box.y + 44} fontSize="15" fontWeight="700" fill="var(--ink-primary)" fontFamily="var(--font-mono)">
                  {clipText(node.primaryFormatted, 12)}
                </text>
                {spark && <polyline points={spark} fill="none" stroke={vis.stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
                <text x={box.x + 12} y={box.y + 62} fontSize="9.5" fontWeight="600" fill={vis.text} fontFamily="var(--font-mono)">
                  {clipText(node.deltaFormatted, 16)}
                </text>
                <text x={box.x + 12} y={box.y + 75} fontSize="8.8" fill="var(--ink-secondary)">
                  {clipText(subLine, 31)}
                </text>
              </g>
            )
          })}

          {dag.gates.map((gate: TransmissionGateNode) => {
            const box = coords.get(gate.id)
            if (!box) return null
            const vis = gateVisual(gate.status)
            const active = focusedNodeId === gate.id || selectedId === gate.id
            const opacity = safeNum(visible.nodeOpacity[gate.id] ?? 1, 1)
            const aria = `${isId ? gate.labelId : gate.labelEn} (${gate.status}): ${gate.metricFormatted}`
            return (
              <g
                key={gate.id}
                opacity={opacity}
                onMouseEnter={() => onHoverNode(gate.id)}
                onMouseLeave={() => onHoverNode(null)}
                {...makeInteractiveProps(aria, () => onSelectNode(gate.id))}
              >
                <rect
                  x={box.x}
                  y={box.y}
                  width={box.w}
                  height={box.h}
                  rx={6}
                  fill={gate.status === "NORMAL" ? "var(--bg-surface)" : vis.fill}
                  stroke={active ? "var(--accent-phi)" : vis.stroke}
                  strokeWidth={active ? 2.2 : gate.status === "BREAK" ? 1.8 : 1.1}
                  strokeDasharray={gate.status === "BREAK" ? "5 3" : undefined}
                />
                <text x={box.x + 10} y={box.y + 18} fontSize="8.6" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
                  {clipText(gate.shortLabel, 15)}
                </text>
                <rect x={box.x + box.w - 50} y={box.y + 7} width={42} height={14} rx={3} fill={vis.fill} stroke={vis.stroke} strokeWidth="0.8" />
                <text x={box.x + box.w - 29} y={box.y + 17} textAnchor="middle" fontSize="7.8" fontWeight="700" fill={vis.text} fontFamily="var(--font-mono)">
                  {gate.status}
                </text>
                <text x={box.x + 10} y={box.y + 42} fontSize="12.5" fontWeight="700" fill="var(--ink-primary)" fontFamily="var(--font-mono)">
                  {clipText(gate.metricFormatted, 16)}
                </text>
                <text x={box.x + 10} y={box.y + 60} fontSize="8.5" fill="var(--ink-secondary)">
                  {clipText(isId ? gate.summaryId : gate.summaryEn, 24)}
                </text>
              </g>
            )
          })}

          {dag.compactAssets.map((asset: TransmissionCompactAssetNode) => {
            const box = coords.get(asset.id)
            if (!box) return null
            const vis = assetVisual(asset)
            const active = focusedNodeId === asset.id || selectedId === asset.id
            const opacity = safeNum(visible.nodeOpacity[asset.id] ?? 1, 1)
            const scoreStr = asset.score !== null && Number.isFinite(asset.score) ? `${asset.score > 0 ? "+" : ""}${Math.round(asset.score)}` : "—"
            const r2Str = asset.macroR2Pct !== null && Number.isFinite(asset.macroR2Pct) ? `R² ${Math.round(asset.macroR2Pct)}%` : "R² —"
            const pipeStr = asset.topPipeId && asset.topPipeSharePct !== null && Number.isFinite(asset.topPipeSharePct) ? `${shortPipeCode(asset.topPipeId)} ${Math.round(asset.topPipeSharePct)}%` : ""
            const aria = `${isId ? asset.labelId : asset.labelEn}: ${asset.verdict} ${scoreStr}`
            return (
              <g
                key={asset.id}
                opacity={opacity}
                onMouseEnter={() => onHoverNode(asset.id)}
                onMouseLeave={() => onHoverNode(null)}
                {...makeInteractiveProps(aria, () => onSelectNode(asset.id))}
              >
                <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={6} fill="var(--bg-surface)" stroke={active ? "var(--accent-phi)" : vis.stroke} strokeWidth={active ? 2.2 : 1.4} />
                <rect x={box.x} y={box.y} width={4} height={box.h} rx={2} fill={vis.stroke} />
                <text x={box.x + 12} y={box.y + 20} fontSize="11.5" fontWeight="700" fill="var(--ink-primary)" fontFamily="var(--font-mono)">
                  {asset.leadSymbol}
                  {asset.subTag ? ` · ${asset.subTag}` : ""}
                </text>
                <rect x={box.x + box.w - 60} y={box.y + 8} width={50} height={16} rx={3} fill={vis.fill} stroke={vis.stroke} strokeWidth="0.8" />
                <text x={box.x + box.w - 35} y={box.y + 19} textAnchor="middle" fontSize="8.2" fontWeight="700" fill={vis.text} fontFamily="var(--font-mono)">
                  {clipText(shortBucketTag(asset), 8)}
                </text>
                <text x={box.x + 12} y={box.y + 40} fontSize="9.8" fontWeight="600" fill={vis.text} fontFamily="var(--font-mono)">
                  {`${asset.verdict} ${scoreStr}`}
                </text>
                <text x={box.x + box.w - 10} y={box.y + 40} textAnchor="end" fontSize="8.2" fontWeight="600" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
                  {isId ? `${asset.members.length} aset` : `${asset.members.length} assets`}
                </text>
                <text x={box.x + 12} y={box.y + 56} fontSize="8.8" fill="var(--ink-secondary)" fontFamily="var(--font-mono)">
                  {clipText(`${r2Str}${pipeStr ? ` · ${pipeStr}` : ""}`, 32)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
