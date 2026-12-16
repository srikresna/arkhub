import {
  resolveDefaultTradeMarket,
  type AssetClass,
  type ChartPhase,
  type CreateTradeInput,
  type PlanAdherence,
  type TradeChartInput,
  type TradeDirection
} from "@phark/shared"
import {
  EMPTY_JOURNAL_EXECUTION_DRAFT,
  parseExecutionNumber,
  type JournalExecutionDraft
} from "../components/journal/JournalExecutionFields"
import type { TradeChartRecord, TradeRecord } from "../lib/api/types"

export const SYMBOL_PRESETS: Record<AssetClass, readonly string[]> = {
  forex: ["6E1!", "6B1!", "EURUSD", "GBPUSD"],
  commodities: ["GC1!", "XAUUSD", "CL1!", "SI1!"],
  indices: ["NQ1!", "ES1!", "YM1!", "NAS100"],
  crypto: ["BTCUSDT.P", "ETHUSDT.P", "SOLUSDT.P"]
}

const MAX_SETUP_TAGS = 20
const MAX_SETUP_TAG_LEN = 48

export interface JournalFormDraft {
  readonly assetClass: AssetClass
  readonly symbol: string
  readonly direction: TradeDirection
  readonly rMultiple: string
  readonly netPnl: string
  readonly execution: JournalExecutionDraft
  readonly setupTags: readonly string[]
  readonly dailyPlanId: string
  readonly planAdherence: PlanAdherence
  readonly planAdherenceNote: string
  readonly playbookId: string
  readonly playbookChecklistChecked: readonly string[]
  readonly tradingRulesChecked: readonly string[]
  readonly bias: string
  readonly narrative: string
  readonly confluence: string
  readonly executionPsychology: string
  readonly postExecutionNotes: string
  readonly charts: readonly TradeChartInput[]
}

export type JournalPayloadErrorKey = "symbol_required" | "invalid_number" | "invalid_date"

export type JournalPayloadBuildResult =
  | { readonly ok: true; readonly payload: CreateTradeInput }
  | { readonly ok: false; readonly errorKey: JournalPayloadErrorKey }

export function formatJournalPayloadError(
  errorKey: JournalPayloadErrorKey,
  locale: "id" | "en"
): string {
  if (errorKey === "symbol_required") {
    return locale === "id" ? "Simbol aset wajib diisi." : "Asset symbol is required."
  }
  if (errorKey === "invalid_date") {
    return locale === "id"
      ? "Format tanggal/waktu Opened At atau Closed At tidak valid."
      : "Opened At or Closed At timestamp must be valid."
  }
  return locale === "id"
    ? "Nilai angka eksekusi, biaya, RR, atau Net P&L harus valid."
    : "Execution prices, fees, sizing, RR, and Net P&L must be valid numbers."
}

export function normalizeAssetClass(raw: string): AssetClass {
  if (raw === "forex" || raw === "commodities" || raw === "indices" || raw === "crypto") {
    return raw
  }
  return "forex"
}

export function normalizeChartTier(raw: string): ChartPhase {
  if (raw === "htf" || raw === "mtf" || raw === "ltf") return raw
  if (raw === "pre_entry") return "htf"
  if (raw === "post_trade") return "ltf"
  return "mtf"
}

export function numToStr(v: number | null | undefined): string {
  return typeof v === "number" && Number.isFinite(v) ? String(v) : ""
}

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

export function isoToDatetimeLocal(iso: string | null | undefined): string {
  if (!iso || !iso.trim()) return ""
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ""
  const y = dt.getFullYear()
  const m = pad2(dt.getMonth() + 1)
  const d = pad2(dt.getDate())
  const hh = pad2(dt.getHours())
  const mm = pad2(dt.getMinutes())
  return `${y}-${m}-${d}T${hh}:${mm}`
}

export function datetimeLocalToIso(
  raw: string
): { readonly ok: true; readonly iso: string | null } | { readonly ok: false } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, iso: null }
  const dt = new Date(trimmed)
  if (Number.isNaN(dt.getTime())) return { ok: false }
  return { ok: true, iso: dt.toISOString() }
}

export function normalizeSetupTags(tags: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of tags) {
    const clean = raw.trim().slice(0, MAX_SETUP_TAG_LEN)
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(clean)
    if (out.length >= MAX_SETUP_TAGS) break
  }
  return out
}

export function mergeSetupTags(existing: readonly string[], rawInput: string): string[] {
  const tokens = rawInput.split(",")
  return normalizeSetupTags([...existing, ...tokens])
}

export function removeSetupTag(tags: readonly string[], tagToRemove: string): string[] {
  return tags.filter((tag) => tag !== tagToRemove)
}

export function moveChartWithinTierList(
  prev: readonly TradeChartInput[],
  tier: ChartPhase,
  globalIdx: number,
  delta: -1 | 1
): TradeChartInput[] {
  const tierIndices = prev
    .map((c, idx) => ({ c, idx }))
    .filter((x) => x.c.phase === tier)
    .map((x) => x.idx)
  const pos = tierIndices.indexOf(globalIdx)
  const targetPos = pos + delta
  if (pos < 0 || targetPos < 0 || targetPos >= tierIndices.length) return [...prev]
  const swapIdx = tierIndices[targetPos]!
  const copy = [...prev]
  const temp = copy[globalIdx]!
  copy[globalIdx] = copy[swapIdx]!
  copy[swapIdx] = temp
  return copy
}

export function createInitialJournalFormDraft(params?: {
  readonly symbol?: string | null
  readonly planId?: string | null
  readonly playbookId?: string | null
}): JournalFormDraft {
  const dailyPlanId = params?.planId ?? ""
  return {
    assetClass: "indices",
    symbol: params?.symbol ?? "",
    direction: "long",
    rMultiple: "",
    netPnl: "",
    execution: EMPTY_JOURNAL_EXECUTION_DRAFT,
    setupTags: [],
    dailyPlanId,
    planAdherence: dailyPlanId ? "aligned" : "no_plan",
    planAdherenceNote: "",
    playbookId: params?.playbookId ?? "",
    playbookChecklistChecked: [],
    tradingRulesChecked: [],
    bias: "",
    narrative: "",
    confluence: "",
    executionPsychology: "",
    postExecutionNotes: "",
    charts: []
  }
}

export function hydrateJournalFormFromTrade(
  trade: TradeRecord,
  existingCharts: readonly TradeChartRecord[]
): JournalFormDraft {
  const meta = trade.metadata ?? {}
  const linkedPlanId = meta.dailyPlanId ?? ""
  return {
    assetClass: normalizeAssetClass(trade.assetClass),
    symbol: trade.symbol,
    direction: trade.direction,
    rMultiple: trade.rMultiple !== null ? String(trade.rMultiple) : "",
    netPnl: trade.netPnl !== null ? String(trade.netPnl) : "",
    execution: {
      entryPrice: trade.entryPrice > 0 ? String(trade.entryPrice) : "",
      stopLoss: numToStr(trade.stopLoss),
      takeProfit: numToStr(trade.takeProfit),
      exitPrice: numToStr(trade.exitPrice),
      riskAmount: numToStr(trade.riskAmount),
      positionSize: numToStr(trade.positionSize),
      sizeUnit: trade.sizeUnit || "lots",
      contractMultiplier: numToStr(trade.contractMultiplier),
      accountEquityAtEntry: numToStr(trade.accountEquityAtEntry),
      fees: numToStr(trade.fees),
      openedAt: isoToDatetimeLocal(trade.openedAt),
      closedAt: isoToDatetimeLocal(trade.closedAt)
    },
    setupTags: normalizeSetupTags(trade.setupTags ?? []),
    dailyPlanId: linkedPlanId,
    planAdherence: linkedPlanId
      ? meta.planAdherence && meta.planAdherence !== "no_plan"
        ? meta.planAdherence
        : "aligned"
      : "no_plan",
    planAdherenceNote: linkedPlanId ? meta.planAdherenceNote ?? "" : "",
    playbookId: meta.playbookId ?? "",
    playbookChecklistChecked: meta.playbookChecklistChecked ? [...meta.playbookChecklistChecked] : [],
    tradingRulesChecked: meta.tradingRulesChecked ? [...meta.tradingRulesChecked] : [],
    bias: meta.bias ?? "",
    narrative: meta.narrative ?? "",
    confluence: meta.confluence ?? "",
    executionPsychology: meta.executionPsychology ?? "",
    postExecutionNotes: meta.postExecutionNotes ?? trade.notes ?? "",
    charts: existingCharts.map((c, idx) => ({
      id: c.id,
      timeframe: c.timeframe,
      customTimeframe: c.customTimeframe ?? undefined,
      phase: normalizeChartTier(c.phase),
      imageUrl: c.imageUrl,
      thumbUrl: c.thumbUrl,
      width: c.width,
      height: c.height,
      sizeBytes: c.sizeBytes,
      caption: c.caption ?? "",
      sortOrder: idx
    }))
  }
}

export function buildJournalTradePayload(
  draft: JournalFormDraft,
  options: {
    readonly submitForReview: boolean
    readonly pendingTagInput?: string
    readonly hadClosedAt?: boolean
  }
): JournalPayloadBuildResult {
  const cleanSymbol = draft.symbol.trim().toUpperCase()
  if (!cleanSymbol) {
    return { ok: false, errorKey: "symbol_required" }
  }

  const parsedR = parseExecutionNumber(draft.rMultiple)
  const parsedPnl = parseExecutionNumber(draft.netPnl)
  const parsedEntry = parseExecutionNumber(draft.execution.entryPrice)
  const parsedSl = parseExecutionNumber(draft.execution.stopLoss)
  const parsedTp = parseExecutionNumber(draft.execution.takeProfit)
  const parsedExit = parseExecutionNumber(draft.execution.exitPrice)
  const parsedRisk = parseExecutionNumber(draft.execution.riskAmount)
  const parsedSize = parseExecutionNumber(draft.execution.positionSize)
  const parsedMult = parseExecutionNumber(draft.execution.contractMultiplier)
  const parsedEquity = parseExecutionNumber(draft.execution.accountEquityAtEntry)
  const parsedFees = parseExecutionNumber(draft.execution.fees)

  const numericFields = [
    parsedR,
    parsedPnl,
    parsedEntry,
    parsedSl,
    parsedTp,
    parsedExit,
    parsedRisk,
    parsedSize,
    parsedMult,
    parsedEquity,
    parsedFees
  ]
  if (numericFields.some((v) => v !== null && Number.isNaN(v))) {
    return { ok: false, errorKey: "invalid_number" }
  }

  const openedResult = datetimeLocalToIso(draft.execution.openedAt)
  const closedResult = datetimeLocalToIso(draft.execution.closedAt)
  if (!openedResult.ok || !closedResult.ok) {
    return { ok: false, errorKey: "invalid_date" }
  }

  const orderedCharts: TradeChartInput[] = [
    ...draft.charts.filter((c) => c.phase === "htf"),
    ...draft.charts.filter((c) => c.phase === "mtf"),
    ...draft.charts.filter((c) => c.phase === "ltf")
  ].map((c, idx) => ({ ...c, sortOrder: idx }))

  const hasLinkedPlan = draft.dailyPlanId.trim().length > 0
  const resolvedAdherence: PlanAdherence = hasLinkedPlan
    ? draft.planAdherence !== "no_plan"
      ? draft.planAdherence
      : "aligned"
    : "no_plan"

  const resolvedTags = mergeSetupTags(draft.setupTags, options.pendingTagInput ?? "")
  const openedAtField = openedResult.iso ? { openedAt: openedResult.iso } : {}
  const closedAtField = closedResult.iso
    ? { closedAt: closedResult.iso }
    : options.hadClosedAt
      ? { closedAt: null }
      : {}

  const payload: CreateTradeInput = {
    assetClass: draft.assetClass,
    symbol: cleanSymbol,
    direction: draft.direction,
    entryPrice: parsedEntry,
    stopLoss: parsedSl,
    takeProfit: parsedTp,
    exitPrice: parsedExit,
    riskAmount: parsedRisk,
    fees: parsedFees,
    positionSize: parsedSize,
    sizeUnit: parsedSize !== null ? draft.execution.sizeUnit || "lots" : null,
    contractMultiplier: parsedMult,
    accountEquityAtEntry: parsedEquity,
    rMultiple: parsedR,
    netPnl: parsedPnl,
    ...openedAtField,
    ...closedAtField,
    setupTags: resolvedTags,
    metadata: {
      market: resolveDefaultTradeMarket(draft.assetClass),
      dailyPlanId: hasLinkedPlan ? draft.dailyPlanId : undefined,
      planAdherence: resolvedAdherence,
      planAdherenceNote: hasLinkedPlan ? draft.planAdherenceNote.trim() || undefined : undefined,
      playbookId: draft.playbookId || undefined,
      playbookChecklistChecked: draft.playbookId ? [...draft.playbookChecklistChecked] : undefined,
      tradingRulesChecked:
        draft.tradingRulesChecked.length > 0 ? [...draft.tradingRulesChecked] : undefined,
      bias: draft.bias.trim() || undefined,
      narrative: draft.narrative.trim() || undefined,
      confluence: draft.confluence.trim() || undefined,
      executionPsychology: draft.executionPsychology.trim() || undefined,
      postExecutionNotes: draft.postExecutionNotes.trim() || undefined
    },
    submitForReview: options.submitForReview,
    charts: orderedCharts
  }

  return { ok: true, payload }
}
