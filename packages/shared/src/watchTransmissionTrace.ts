export type TracePipeId = "l2_rates" | "l2_liquidity" | "l2_credit" | "l2_fx"
export type TracePillarId = "A" | "B" | "C" | "D" | "E" | "F"
export type TraceGateStatus = "BREAK" | "WATCH" | "NORMAL"
export type TraceDriverDomain = "MACRO" | "FLOW" | "INTEL"
export type TraceActionBucket = "TOP_LONGS" | "TOP_SHORTS" | "WAIT_PULLBACK" | "FLAT_VETOED"

export interface TraceScoreWaterfall {
  readonly macroContribution: number
  readonly flowContribution: number
  readonly intelContribution: number
  readonly activeDriverCount: number
  readonly totalDriverCount: number
}

export interface TraceWaveCContext {
  readonly harVol5dPct: number | null
  readonly harVol20dPct: number | null
  readonly cjmJumpProbPct: number | null
  readonly cjmRegime: string | null
  readonly straddleImpliedMovePct: number | null
  readonly straddleRvRatio: number | null
  readonly straddleEventName: string | null
  readonly charmVannaRegime: string | null
  readonly oilPhysicalRegime: string | null
  readonly bojRisk: string | null
  readonly boeStance: string | null
}

export interface TraceStage5Outcome {
  readonly score: number | null
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND" | "UNKNOWN"
  readonly actionBucket: TraceActionBucket | null
  readonly maxRiskScalar: number | null
  readonly vetoActive: boolean
  readonly vetoReasons: readonly string[]
  readonly macroR2Pct: number | null
  readonly chg1dPct: number | null
  readonly chg5dPct: number | null
  readonly chg20dPct: number | null
  readonly closePrice: number | null
  readonly priceAsOf: string | null
  readonly scoreWaterfall: TraceScoreWaterfall
  readonly waveC: TraceWaveCContext
}

export interface TraceGateCheck {
  readonly id: "r1_stock_bond" | "r2_gold_paradox" | "r3_reserve_knee" | "r4_gex_cta" | "r5_flow_crowding"
  readonly shortLabel: string
  readonly labelId: string
  readonly labelEn: string
  readonly status: TraceGateStatus
  readonly appliesToAsset: boolean
  readonly metric: string
  readonly effectId: string
  readonly effectEn: string
  readonly jumpPageId: string
}

export interface TracePositioningSnapshot {
  readonly available: boolean
  readonly asOf: string | null
  readonly instScore: number | null
  readonly retailScore: number | null
  readonly divergenceGap: number | null
  readonly summaryId: string | null
  readonly summaryEn: string | null
  readonly smartMoneyNet: number | null
  readonly smartMoneyZ52w: number | null
  readonly retailNet: number | null
  readonly retailZ52w: number | null
  readonly retailSource: string | null
}

export interface TraceCatalystItem {
  readonly archetype: string
  readonly label: string
  readonly headline: string
  readonly source: string | null
  readonly severity: string | null
  readonly matchesAsset: boolean
  readonly empiricalD1Pct: number | null
  readonly empiricalD5Pct: number | null
}

export interface TraceStage4GatesAndFlow {
  readonly gates: readonly TraceGateCheck[]
  readonly positioning: TracePositioningSnapshot
  readonly activeCatalysts: readonly TraceCatalystItem[]
}

export interface TraceDriverItem {
  readonly id: string
  readonly label: string
  readonly domain: TraceDriverDomain
  readonly impact: -1 | 0 | 1
  readonly weight: number
  readonly signedContribution: number
  readonly reading: string
  readonly reasonId: string
  readonly reasonEn: string
  readonly pipeId: TracePipeId | null
  readonly pillarIds: readonly TracePillarId[]
  readonly linkSeries: string | null
  readonly rawDomains: readonly string[]
  readonly linkWorkspace: string
}

export interface TraceStage3DriversAndPipes {
  readonly topPipeId: TracePipeId | null
  readonly pipeShares: Readonly<Record<TracePipeId, number>>
  readonly pipeBetas: Readonly<Record<TracePipeId, number | null>>
  readonly gfevdNet: number | null
  readonly driversByDomain: Readonly<Record<TraceDriverDomain, readonly TraceDriverItem[]>>
}

export interface TracePillarPart {
  readonly seriesId: string
  readonly role: string
  readonly z: number | null
  readonly sign: number | null
  readonly weight: number | null
  readonly window: number | null
  readonly nObs: number | null
  readonly ts: string | null
  readonly contribution: number | null
  readonly latestValue: number | null
  readonly delta20d: number | null
}

export interface TraceLineageGap {
  readonly code: string
  readonly level: string
  readonly nodeId: string
  readonly severity: string
  readonly messageId: string
  readonly messageEn: string
}

export interface TracePillarLineageItem {
  readonly pillarId: TracePillarId
  readonly labelId: string
  readonly labelEn: string
  readonly isPrimaryForAsset: boolean
  readonly value: number | null
  readonly weight: number | null
  readonly weightedZ: number | null
  readonly state: string
  readonly ts: string | null
  readonly zFormula: string | null
  readonly parts: readonly TracePillarPart[]
  readonly gaps: readonly TraceLineageGap[]
}

export interface TraceStage2PillarsAndFormulas {
  readonly dalioQuadrant: string
  readonly regimeScore: number | null
  readonly regimeState: string | null
  readonly pillars: readonly TracePillarLineageItem[]
}

export interface TraceRawSeriesObservation {
  readonly seriesId: string
  readonly label: string
  readonly source: string | null
  readonly unit: string | null
  readonly frequency: string | null
  readonly latestTs: string | null
  readonly latestValue: number | null
  readonly delta20d: number | null
  readonly recentPoints: readonly (readonly [string, number])[]
  readonly linkedDrivers: readonly string[]
  readonly linkedPillars: readonly TracePillarId[]
}

export interface TraceRawDomainMetric {
  readonly key: string
  readonly value: string
}

export interface TraceRawDomainRow {
  readonly domain: string
  readonly entityKey: string
  readonly recordTs: string
  readonly subKey: string
  readonly source: string
  readonly summaryMetrics: readonly TraceRawDomainMetric[]
}

export interface TraceStage1RawEvidence {
  readonly seriesCount: number
  readonly domainRowCount: number
  readonly seriesObservations: readonly TraceRawSeriesObservation[]
  readonly domainRawRows: readonly TraceRawDomainRow[]
}

export interface WatchTransmissionTraceResponse {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly isCore: boolean
  readonly isDisplayOnly: boolean
  readonly asOfUtc: string | null
  readonly previewMode: boolean
  readonly stage5Outcome: TraceStage5Outcome
  readonly stage4GatesAndFlow: TraceStage4GatesAndFlow
  readonly stage3DriversAndPipes: TraceStage3DriversAndPipes
  readonly stage2PillarsAndFormulas: TraceStage2PillarsAndFormulas
  readonly stage1RawEvidence: TraceStage1RawEvidence
}
