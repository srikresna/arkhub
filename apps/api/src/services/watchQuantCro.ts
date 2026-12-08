import { Effect } from "effect"
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import { DbService, tradeJournals, watchSnapshots } from "@phark/db"
import {
  CANONICAL_FX_PAIR_SET,
  computeAutoFxNotionalUsd,
  computeCroPortfolioRisk,
  normalizeCrmSymbolWithSign,
  resolveCanonicalContractMultiplier,
  ValidationError,
  type CroCandidateTradeInput,
  type CroPositionInput,
  type DailyActionSheetCrmConflict,
  type SeriesMap
} from "@phark/shared"
import { loadRealtimeSeriesMap, normalizeEventIntelligencePayload } from "./watchQuantWorkbench"

const PCA_ANCHOR_SERIES_IDS: readonly string[] = [
  "PRICE:ES1", "PRICE:DXY", "FRED:DTWEXBGS", "FRED:DGS10", "PRICE:XAUUSD", "PRICE:CL1", "FRED:DCOILWTICO"
]

export const DEFAULT_USD_IDR_RATE = 16_000

const LONG_ONLY_VETO_RULES = new Set<string>([
  "HARD_VETO_BIS1380_DASH_FOR_CASH", "HARD_VETO_CASH_DRAIN_SOFR", "HARD_VETO_EBP_TAIL_RISK"
])

export interface OpenCrmTradeLike {
  readonly id: string
  readonly symbol: string
  readonly direction: "long" | "short"
  readonly currency?: "USD" | "IDR" | string | null
  readonly entryPrice: number
  readonly positionSize: number | null
  readonly contractMultiplier: number | null
  readonly notionalValue: number | null
  readonly riskAmount: number | null
  readonly riskPercent: number | null
  readonly accountEquityAtEntry: number | null
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

function roundNum(v: number, digits = 2): number {
  const f = 10 ** digits
  return Math.round(v * f) / f
}

export function resolveUsdIdrRate(spotPriceMap?: Readonly<Record<string, number>> | null): number {
  for (const c of [spotPriceMap?.USDIDR, spotPriceMap?.["PRICE:USDIDR"], spotPriceMap?.["FRED:DEXIDUS"]]) {
    if (typeof c === "number" && Number.isFinite(c) && c > 0) return c
  }
  return DEFAULT_USD_IDR_RATE
}

export function toUsdAmount(
  amount: number,
  currency: string | null | undefined,
  spotPriceMap?: Readonly<Record<string, number>> | null
): number {
  if (!Number.isFinite(amount)) return 0
  return (currency ?? "USD").trim().toUpperCase() === "IDR"
    ? roundNum(amount / resolveUsdIdrRate(spotPriceMap), 2)
    : amount
}

function collectFxAndCurrencySpotSeriesIds(
  trades: readonly Pick<OpenCrmTradeLike, "symbol" | "currency">[],
  extraCurrencies: readonly (string | null | undefined)[] = []
): string[] {
  const ids = new Set<string>()
  let needsIdr = extraCurrencies.some((c) => (c ?? "USD").trim().toUpperCase() === "IDR")
  for (const tr of trades) {
    if ((tr.currency ?? "USD").trim().toUpperCase() === "IDR") needsIdr = true
    const canon = normalizeCrmSymbolWithSign(tr.symbol).asset
    if (CANONICAL_FX_PAIR_SET.has(canon)) {
      const base = canon.slice(0, 3)
      const quote = canon.slice(3, 6)
      if (base !== "USD" && quote !== "USD") {
        ids.add(`PRICE:${quote}USD`)
        ids.add(`PRICE:USD${quote}`)
      }
    }
  }
  if (needsIdr) {
    ids.add("PRICE:USDIDR")
    ids.add("FRED:DEXIDUS")
  }
  return Array.from(ids)
}

function buildSpotPriceMapFromSeries(seriesMap: SeriesMap): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [sid, pts] of Object.entries(seriesMap)) {
    for (let i = pts.length - 1; i >= 0; i -= 1) {
      const val = pts[i]?.[1]
      if (typeof val === "number" && Number.isFinite(val) && val > 0) {
        out[sid] = val
        if (sid.startsWith("PRICE:")) out[sid.slice(6)] = val
        break
      }
    }
  }
  return out
}

export function resolveOpenTradeNotionalUsd(
  trade: OpenCrmTradeLike,
  spotPriceMap?: Readonly<Record<string, number>> | null
): { readonly notionalUsd: number; readonly usedFallback: boolean } {
  if (typeof trade.notionalValue === "number" && Number.isFinite(trade.notionalValue) && trade.notionalValue > 0) {
    return { notionalUsd: toUsdAmount(trade.notionalValue, trade.currency, spotPriceMap), usedFallback: false }
  }
  if (
    Number.isFinite(trade.entryPrice) && trade.entryPrice > 0 &&
    typeof trade.positionSize === "number" && Number.isFinite(trade.positionSize) && trade.positionSize > 0
  ) {
    const rawUpper = trade.symbol.trim().toUpperCase()
    const explicitMult =
      typeof trade.contractMultiplier === "number" && Number.isFinite(trade.contractMultiplier) && trade.contractMultiplier > 0
        ? trade.contractMultiplier
        : null
    const mult = resolveCanonicalContractMultiplier(rawUpper, explicitMult)
    const isJpyInv = rawUpper === "6J1!" || rawUpper === "6J1" || rawUpper === "JPYUSD"
    const isCadInv = rawUpper === "6C1!" || rawUpper === "6C1" || rawUpper === "CADUSD"
    const isChfInv = rawUpper === "6S1!" || rawUpper === "6S1" || rawUpper === "CHFUSD"
    if ((isJpyInv || isCadInv) && trade.entryPrice < 1) {
      return { notionalUsd: roundNum(trade.entryPrice * trade.positionSize * mult, 2), usedFallback: false }
    }
    if (isJpyInv && explicitMult === null) {
      return { notionalUsd: roundNum((trade.positionSize * mult) / trade.entryPrice, 2), usedFallback: false }
    }
    if (isChfInv && (mult === 125_000 || (rawUpper === "CHFUSD" && trade.entryPrice > 1))) {
      return { notionalUsd: roundNum(trade.entryPrice * trade.positionSize * mult, 2), usedFallback: false }
    }
    const fxNotional = computeAutoFxNotionalUsd(rawUpper, trade.entryPrice, trade.positionSize, mult, null, spotPriceMap)
    return { notionalUsd: fxNotional, usedFallback: false }
  }
  if (typeof trade.riskAmount === "number" && Number.isFinite(trade.riskAmount) && trade.riskAmount > 0) {
    return { notionalUsd: toUsdAmount(trade.riskAmount * 20, trade.currency, spotPriceMap), usedFallback: true }
  }
  return { notionalUsd: 0, usedFallback: true }
}

interface OpenBookAssetEntry {
  readonly symbol: string
  signedNotionalUsd: number
  absNotionalUsd: number
  riskUsd: number
  hasLong: boolean
  hasShort: boolean
  readonly tradeIds: string[]
}

export function buildOpenBookByAsset(
  openTrades: readonly OpenCrmTradeLike[],
  spotPriceMap?: Readonly<Record<string, number>> | null
): Map<string, OpenBookAssetEntry> {
  const map = new Map<string, OpenBookAssetEntry>()
  for (const tr of openTrades) {
    const mapping = normalizeCrmSymbolWithSign(tr.symbol)
    const effSign = (tr.direction === "short" ? -1 : 1) * mapping.sign
    const { notionalUsd } = resolveOpenTradeNotionalUsd(tr, spotPriceMap)
    const riskUsd =
      typeof tr.riskAmount === "number" && Number.isFinite(tr.riskAmount) && tr.riskAmount > 0
        ? toUsdAmount(tr.riskAmount, tr.currency, spotPriceMap)
        : 0
    const cur = map.get(mapping.asset) ?? {
      symbol: mapping.asset, signedNotionalUsd: 0, absNotionalUsd: 0, riskUsd: 0, hasLong: false, hasShort: false, tradeIds: []
    }
    cur.signedNotionalUsd += effSign * notionalUsd
    cur.absNotionalUsd += notionalUsd
    cur.riskUsd += riskUsd
    if (effSign > 0) cur.hasLong = true
    else cur.hasShort = true
    cur.tradeIds.push(tr.id)
    map.set(mapping.asset, cur)
  }
  return map
}

export function resolveCrmConflictForRow(
  openEntry: Readonly<OpenBookAssetEntry> | undefined,
  signalDirection: string,
  score20d: number | null,
  vetoActive: boolean,
  ruleFired?: string | null,
  rulesApplied?: readonly string[] | null
): DailyActionSheetCrmConflict {
  if (!openEntry || openEntry.tradeIds.length === 0) {
    return { openDirection: "FLAT", conflictStatus: "FLAT", openNotionalUsd: 0, openRiskUsd: 0, openTradeCount: 0, openTradeIds: [] }
  }
  const openDirection: DailyActionSheetCrmConflict["openDirection"] =
    openEntry.hasLong && openEntry.hasShort ? "MIXED" : openEntry.hasLong ? "LONG" : "SHORT"
  const dirNorm = signalDirection.trim().toUpperCase()
  const ruleTokens = [ruleFired ?? "", ...(rulesApplied ?? [])].map((r) => String(r).trim().toUpperCase()).filter(Boolean)
  const hasAllDirVeto = ruleTokens.some((r) => r.includes("RQ03") || r === "HARD_VETO_RQ03_CRYPTO")
  const isLongOnlyVeto = !hasAllDirVeto && ruleTokens.some((r) => LONG_ONLY_VETO_RULES.has(r))
  const vetoApplies = vetoActive && (!isLongOnlyVeto || openDirection === "LONG" || openDirection === "MIXED")
  let conflictStatus: DailyActionSheetCrmConflict["conflictStatus"] = "ALIGNED"
  if (vetoApplies) {
    conflictStatus = "CONFLICT_VETO"
  } else if (
    (openDirection === "LONG" && (dirNorm === "SHORT" || (score20d !== null && score20d <= -20))) ||
    (openDirection === "SHORT" && (dirNorm === "LONG" || (score20d !== null && score20d >= 20))) ||
    openDirection === "MIXED"
  ) {
    conflictStatus = "CONFLICT_HEADWIND"
  }
  return {
    openDirection,
    conflictStatus,
    openNotionalUsd: roundNum(openEntry.absNotionalUsd, 2),
    openRiskUsd: roundNum(openEntry.riskUsd, 2),
    openTradeCount: openEntry.tradeIds.length,
    openTradeIds: [...openEntry.tradeIds]
  }
}

export function getWatchDecisionSheet(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snaps, openTrades] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["quant:daily_action_sheet", "assets:impact", "regime"])),
          "loadDecisionSheetSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                id: tradeJournals.id,
                symbol: tradeJournals.symbol,
                direction: tradeJournals.direction,
                currency: tradeJournals.currency,
                entryPrice: tradeJournals.entryPrice,
                positionSize: tradeJournals.positionSize,
                contractMultiplier: tradeJournals.contractMultiplier,
                notionalValue: tradeJournals.notionalValue,
                riskAmount: tradeJournals.riskAmount,
                riskPercent: tradeJournals.riskPercent,
                accountEquityAtEntry: tradeJournals.accountEquityAtEntry
              })
              .from(tradeJournals)
              .where(and(eq(tradeJournals.userId, userId), isNull(tradeJournals.closedAt))),
          "loadOpenTradesForDecisionSheet"
        )
      ],
      { concurrency: "unbounded" }
    )

    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    const sheetSnap = byKey["quant:daily_action_sheet"]
    const sheetPayload = asRecord(sheetSnap?.payloadJson ?? null)
    const impactPayload = asRecord(byKey["assets:impact"]?.payloadJson ?? null)
    const neededSpotIds = collectFxAndCurrencySpotSeriesIds(openTrades)
    const spotSeriesMap = neededSpotIds.length > 0 ? yield* loadRealtimeSeriesMap(neededSpotIds, 10) : {}
    const spotPriceMap = buildSpotPriceMapFromSeries(spotSeriesMap)
    const openByAsset = buildOpenBookByAsset(openTrades, spotPriceMap)

    const rawItems = Array.isArray(sheetPayload?.items)
      ? sheetPayload.items
      : Array.isArray(sheetPayload?.ranked)
        ? sheetPayload.ranked
        : Array.isArray(sheetPayload?.assets)
          ? sheetPayload.assets
          : Array.isArray(impactPayload?.assets)
            ? impactPayload.assets
            : []

    let conflictCount = 0
    let vetoConflictCount = 0
    let alignedCount = 0

    const enrichedItems = rawItems
      .map((item) => {
        const rec = asRecord(item)
        if (!rec) return null
        const sym = normalizeCrmSymbolWithSign(String(rec.symbol ?? rec.asset ?? "")).asset
        if (!sym) return null
        const score20 = asNum(rec.score20d ?? rec.score_20d ?? rec.score)
        const dir = String(
          rec.direction ?? (score20 !== null && score20 >= 20 ? "LONG" : score20 !== null && score20 <= -20 ? "SHORT" : "FLAT")
        )
        const cryptoCtx = asRecord(rec.crypto_risk_context ?? rec.cryptoRiskContext)
        const vetoActive = Boolean(
          rec.vetoActive ?? rec.veto_active ?? cryptoCtx?.veto_active ?? cryptoCtx?.vetoActive ?? rec.bucket === "FLAT_VETOED"
        )
        const ruleFiredRaw = rec.ruleFired ?? rec.rule_fired
        const ruleFired = typeof ruleFiredRaw === "string" ? ruleFiredRaw : null
        const rulesAppliedRaw = rec.rulesApplied ?? rec.rules_applied
        const rulesApplied = Array.isArray(rulesAppliedRaw) ? rulesAppliedRaw.map(String) : null
        const crmConflict = resolveCrmConflictForRow(
          openByAsset.get(sym),
          dir,
          score20,
          vetoActive,
          ruleFired,
          rulesApplied
        )
        if (crmConflict.conflictStatus === "CONFLICT_VETO") {
          vetoConflictCount += 1
          conflictCount += 1
        } else if (crmConflict.conflictStatus === "CONFLICT_HEADWIND") {
          conflictCount += 1
        } else if (crmConflict.conflictStatus === "ALIGNED") {
          alignedCount += 1
        }
        return {
          ...rec,
          symbol: sym,
          crmConflict
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    const openBookByAssetObj: Record<string, DailyActionSheetCrmConflict> = {}
    for (const [sym, entry] of openByAsset.entries()) {
      const matched = enrichedItems.find((it) => it.symbol === sym)
      openBookByAssetObj[sym] =
        matched?.crmConflict ?? resolveCrmConflictForRow(entry, "FLAT", null, false)
    }

    return {
      available: Boolean(sheetPayload),
      asOfUtc: sheetSnap?.asOfUtc ?? byKey["assets:impact"]?.asOfUtc ?? null,
      decisionSheet: sheetPayload
        ? {
            ...sheetPayload,
            items: enrichedItems
          }
        : null,
      items: enrichedItems,
      openBookSummary: {
        totalOpenTrades: openTrades.length,
        openAssetCount: openByAsset.size,
        alignedCount,
        conflictCount,
        vetoConflictCount,
        byAsset: openBookByAssetObj
      }
    }
  }).pipe(Effect.withSpan("watch.cro.decisionSheet"))
}

export function getWatchGexCta() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snap] = yield* dbService.query(
      (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, "quant:gex_cta_execution")),
      "loadGexCtaSnapshot"
    )
    const payload = asRecord(snap?.payloadJson ?? null)
    return {
      available: Boolean(payload),
      asOfUtc: snap?.asOfUtc ?? null,
      gexCta: payload,
      gex: payload?.gex ?? payload?.dealerGex ?? payload?.dealer_gex ?? null,
      cta: payload?.cta ?? payload?.ctaExecution ?? payload?.cta_execution ?? null,
      executionLadder: payload?.executionLadder ?? payload?.execution_ladder ?? null,
      rvMatrix: payload?.rvMatrix ?? payload?.rv_matrix ?? null,
      deribitSummary: payload?.deribitSummary ?? payload?.deribit_summary ?? null
    }
  }).pipe(Effect.withSpan("watch.cro.gexCta"))
}

export function getWatchFairValue() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snap] = yield* dbService.query(
      (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, "quant:macro_fair_value")),
      "loadFairValueSnapshot"
    )
    const payload = asRecord(snap?.payloadJson ?? null)
    const models = payload?.models ?? payload?.anchors ?? null
    return {
      available: Boolean(payload),
      asOfUtc: snap?.asOfUtc ?? null,
      fairValue: payload,
      models,
      irp10y: payload?.irp10y ?? payload?.irp_10y ?? null,
      tipsLiq10yBp: payload?.tipsLiq10yBp ?? payload?.tips_liq_10y_bp ?? null
    }
  }).pipe(Effect.withSpan("watch.cro.fairValue"))
}

export function getWatchMacroExpansion() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snap] = yield* dbService.query(
      (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, "macro:deep_bundles")),
      "loadMacroExpansionSnapshot"
    )
    const payload = asRecord(snap?.payloadJson ?? null)
    const i101PaidMacro =
      asRecord(payload?.i101_paid_macro) ?? asRecord(payload?.i101PaidMacro) ?? null
    const i101FreeCbGlobal =
      asRecord(payload?.i101_free_cb_global) ?? asRecord(payload?.i101FreeCbGlobal) ?? null

    return {
      available: Boolean(i101PaidMacro || i101FreeCbGlobal),
      asOfUtc: snap?.asOfUtc ?? null,
      i101PaidMacro,
      i101FreeCbGlobal
    }
  }).pipe(Effect.withSpan("watch.cro.macroExpansion"))
}

export interface PostCroPortfolioRiskRequest {
  readonly accountEquityUsd?: number | null
  readonly windowDays?: number
  readonly positions?: readonly CroPositionInput[] | null
  readonly candidateTrade?: CroCandidateTradeInput | null
}

export function postWatchCroPortfolioRisk(
  userId: string,
  input: PostCroPortfolioRiskRequest
) {
  return Effect.gen(function* () {
    if (
      input.accountEquityUsd !== undefined &&
      input.accountEquityUsd !== null &&
      (!Number.isFinite(input.accountEquityUsd) || input.accountEquityUsd <= 0)
    ) {
      return yield* Effect.fail(
        new ValidationError({
          message: "accountEquityUsd must be a positive finite number",
          field: "accountEquityUsd"
        })
      )
    }

    if (input.positions && input.positions.length > 40) {
      return yield* Effect.fail(
        new ValidationError({
          message: "Maximum 40 positions allowed per CRO risk calculation",
          field: "positions"
        })
      )
    }

    const dbService = yield* DbService
    const [openTrades, latestEquityRow, eventSnapRows] = yield* Effect.all(
      [
        input.positions
          ? Effect.succeed([] as readonly OpenCrmTradeLike[])
          : dbService.query(
              (db) =>
                db
                  .select({
                    id: tradeJournals.id,
                    symbol: tradeJournals.symbol,
                    direction: tradeJournals.direction,
                    currency: tradeJournals.currency,
                    entryPrice: tradeJournals.entryPrice,
                    positionSize: tradeJournals.positionSize,
                    contractMultiplier: tradeJournals.contractMultiplier,
                    notionalValue: tradeJournals.notionalValue,
                    riskAmount: tradeJournals.riskAmount,
                    riskPercent: tradeJournals.riskPercent,
                    accountEquityAtEntry: tradeJournals.accountEquityAtEntry
                  })
                  .from(tradeJournals)
                  .where(and(eq(tradeJournals.userId, userId), isNull(tradeJournals.closedAt))),
              "loadOpenTradesForCroRisk"
            ),
        dbService.query(
          (db) =>
            db
              .select({
                accountEquityAtEntry: tradeJournals.accountEquityAtEntry,
                currency: tradeJournals.currency
              })
              .from(tradeJournals)
              .where(
                and(
                  eq(tradeJournals.userId, userId),
                  isNotNull(tradeJournals.accountEquityAtEntry)
                )
              )
              .orderBy(desc(tradeJournals.openedAt))
              .limit(1),
          "loadLatestUserEquityForCroRisk"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(eq(watchSnapshots.key, "quant:event_intelligence")),
          "loadEventIntelForCroRisk"
        )
      ],
      { concurrency: "unbounded" }
    )

    const priceIds = new Set<string>(PCA_ANCHOR_SERIES_IDS)
    const sourceSymbols = input.positions
      ? input.positions.map((p) => p.symbol)
      : openTrades.map((t) => t.symbol)
    for (const sym of sourceSymbols) {
      priceIds.add(`PRICE:${normalizeCrmSymbolWithSign(sym).asset}`)
    }
    if (input.candidateTrade?.symbol) {
      priceIds.add(`PRICE:${normalizeCrmSymbolWithSign(input.candidateTrade.symbol).asset}`)
    }
    for (const sid of collectFxAndCurrencySpotSeriesIds(openTrades, [latestEquityRow[0]?.currency])) {
      priceIds.add(sid)
    }

    const seriesMap = yield* loadRealtimeSeriesMap(Array.from(priceIds), 600)
    const spotPriceMap = buildSpotPriceMapFromSeries(seriesMap)

    let accountEquityUsd = 100_000
    let equitySource: "override" | "journal_latest" | "default_fallback" = "default_fallback"
    if (
      typeof input.accountEquityUsd === "number" &&
      Number.isFinite(input.accountEquityUsd) &&
      input.accountEquityUsd > 0
    ) {
      accountEquityUsd = input.accountEquityUsd
      equitySource = "override"
    } else {
      const latestEq = latestEquityRow[0]?.accountEquityAtEntry
      if (typeof latestEq === "number" && Number.isFinite(latestEq) && latestEq > 0) {
        accountEquityUsd = toUsdAmount(latestEq, latestEquityRow[0]?.currency, spotPriceMap)
        equitySource = "journal_latest"
      }
    }

    let fallbackNotionalCount = 0
    const effectivePositions: CroPositionInput[] = input.positions
      ? input.positions.map((p) => ({ ...p }))
      : openTrades
          .map((tr) => {
            const { notionalUsd, usedFallback } = resolveOpenTradeNotionalUsd(tr, spotPriceMap)
            if (usedFallback) fallbackNotionalCount += 1
            const riskUsd =
              typeof tr.riskAmount === "number" && Number.isFinite(tr.riskAmount) && tr.riskAmount > 0
                ? toUsdAmount(tr.riskAmount, tr.currency, spotPriceMap)
                : tr.riskAmount
            return {
              tradeId: tr.id,
              symbol: tr.symbol,
              direction: tr.direction,
              notionalUsd,
              riskUsd,
              riskPct: tr.riskPercent
            }
          })
          .filter((p) => p.notionalUsd > 0)

    const eventSnap = eventSnapRows[0]
    const eventIntelligence = normalizeEventIntelligencePayload(eventSnap?.payloadJson ?? null)
    const windowDays =
      typeof input.windowDays === "number" && Number.isFinite(input.windowDays)
        ? Math.max(30, Math.min(504, Math.floor(input.windowDays)))
        : 252

    const risk = computeCroPortfolioRisk({
      accountEquityUsd,
      positions: effectivePositions,
      seriesMap,
      eventIntelligence,
      candidateTrade: input.candidateTrade ?? null,
      windowDays
    })

    return {
      asOfUtc: new Date().toISOString(),
      eventIntelligenceAsOfUtc: eventSnap?.asOfUtc ?? null,
      equitySource,
      sourceMode: input.positions ? "custom_override" : "live_crm_book",
      openTradeCount: input.positions ? input.positions.length : openTrades.length,
      fallbackNotionalCount,
      ...risk
    }
  }).pipe(Effect.withSpan("watch.cro.portfolioRisk"))
}
