import { useEffect, useMemo, useState } from "react"
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  DAILY_DESK_IDS,
  buildDeskTradeSnapshot,
  buildJournalRiskInputs,
  computePodShopDailyCircuitBreaker,
  normalizeJournalSymbolToDeskId,
  type WatchDeskGroup,
  type WatchIntradayBarsResponse
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { CrmBridgeActions, useCrmSync, type CrmBridgeSizingPrefill } from "@/components/CrmBridgeActions"
import type { AssetImpactItem, WatchQuantCorrelationResponse } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { crmApi, isTerminalPreviewMode, marketApi, watchApi, watchI101Api } from "@/lib/api"
import { useLiveTapeState } from "@/lib/liveTapeStore"
import { DailyDeskHeader } from "./DailyDeskHeader"
import { DailyDeskEventRail } from "./DailyDeskEventRail"
import { DailyDeskContextPanel } from "./DailyDeskContextPanel"
import { DeskInstrumentCard } from "./DeskInstrumentCard"
import { DeskBoard } from "./DeskBoard"
import { DailyDeskLedgerPanel } from "./DailyDeskLedgerPanel"
import {
  DESK_EQUITY_STORAGE_KEY,
  DESK_GROUP_TABS,
  DESK_RISK_STORAGE_KEY,
  buildDeskCardModel,
  buildDeskKillzoneSummary,
  buildDeskRiskView,
  buildNextCfdOffsets,
  deskIdToTerminalSymbol,
  formatAgeFromIso,
  latestJournalEquity,
  readStoredDeskSizingSettings,
  readStoredOverviewMode,
  selectFocusDeskIds,
  shouldFetchNextMarketWeek,
  sortDeskBoardModels,
  summarizeDeskFeeds,
  writeStoredDeskSizingSetting,
  writeStoredOverviewMode,
  type DeskBoardSortKey,
  type DeskCardModel,
  type DeskGroupTabId,
  type DeskSizingSettings,
  type OverviewHorizonMode
} from "./deskModel"
import {
  buildDeskEventRail,
  findDeskSwingView,
  findNextDeskEvent,
  mergeDeskMarketEvents,
  orderDeskContextInstruments,
  toDeskSheetItem
} from "./deskEvents"
import { normalizeDecisionSheetResponse } from "../dailyActionSheetHelpers"

export function buildLiveCorrelationMatrices(
  corr: WatchQuantCorrelationResponse | null | undefined
): {
  readonly corr60d: Record<string, Record<string, number>>
  readonly corr252d: Record<string, Record<string, number>>
} | null {
  const symbols = corr?.assets ?? []
  const w60 = corr?.correlations?.w60 ?? []
  const w252 = corr?.correlations?.w252 ?? []
  if (symbols.length < 2 || (w60.length === 0 && w252.length === 0)) return null
  const toMap = (matrix: readonly (readonly (number | null)[])[]) => {
    const out: Record<string, Record<string, number>> = {}
    for (let i = 0; i < symbols.length; i += 1) {
      const row = matrix[i]
      if (!row) continue
      const symA = symbols[i]!.trim().toUpperCase()
      const deskA = normalizeJournalSymbolToDeskId(symA)
      for (let j = 0; j < symbols.length; j += 1) {
        const val = row[j]
        if (typeof val !== "number" || !Number.isFinite(val)) continue
        const symB = symbols[j]!.trim().toUpperCase()
        const deskB = normalizeJournalSymbolToDeskId(symB)
        for (const a of symA === deskA ? [symA] : [symA, deskA]) {
          out[a] ??= {}
          for (const b of symB === deskB ? [symB] : [symB, deskB]) {
            out[a]![b] = val
          }
        }
      }
    }
    return out
  }
  const corr60d = toMap(w60)
  const corr252d = toMap(w252)
  if (Object.keys(corr60d).length === 0 && Object.keys(corr252d).length === 0) return null
  return { corr60d, corr252d }
}

export function DailyDesk() {
  const { locale, timezone, openAssetDeepDive, setPage, watchlist, toggleWatchlistSymbol } = useTerminal()
  const queryClient = useQueryClient()
  const isId = locale === "id"
  const tape = useLiveTapeState()
  const [now, setNow] = useState(() => new Date())
  const [groupTab, setGroupTab] = useState<DeskGroupTabId>("ALL")
  const [sortKey, setSortKey] = useState<DeskBoardSortKey>("status")
  const [expandedDeskId, setExpandedDeskId] = useState<string | null>(null)
  const [storedSizing, setStoredSizing] = useState<DeskSizingSettings>(() => readStoredDeskSizingSettings())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const tapeSeedQuery = useQuery({
    queryKey: ["watch", "intraday", "tape"],
    queryFn: watchApi.intradayTape,
    staleTime: 30_000,
    retry: false
  })

  const healthQuery = useQuery({
    queryKey: ["watch", "intraday", "health"],
    queryFn: watchApi.intradayHealth,
    staleTime: 30_000,
    refetchInterval: 15_000,
    retry: false
  })

  const contextQuery = useQuery({
    queryKey: ["watch", "intraday", "desk-context"],
    queryFn: () => watchApi.intradayDeskContext(),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: false
  })

  const sheetQuery = useQuery({
    queryKey: ["watch", "i101", "decision-sheet"],
    queryFn: () => watchI101Api.decisionSheet(),
    staleTime: 60_000,
    retry: false
  })

  const bootstrapQuery = useQuery({
    queryKey: ["watch", "bootstrap"],
    queryFn: watchApi.bootstrap,
    staleTime: 5 * 60_000,
    retry: false
  })

  const fetchNextWeek = shouldFetchNextMarketWeek(now)
  const marketThisQuery = useQuery({
    queryKey: ["market", "news", "this", "high_medium"],
    queryFn: () => marketApi.news({ week: "this", impact: "high_medium" }),
    staleTime: 2 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: false
  })
  const marketNextQuery = useQuery({
    queryKey: ["market", "news", "next", "high_medium"],
    queryFn: () => marketApi.news({ week: "next", impact: "high_medium" }),
    enabled: fetchNextWeek,
    staleTime: 5 * 60_000,
    retry: false
  })

  const { openTrades } = useCrmSync()
  const journalQuery = useQuery({
    queryKey: ["crm", "journal", "list", "daily-desk"],
    queryFn: () => crmApi.listJournal(),
    staleTime: 2 * 60_000,
    retry: false
  })

  const corrQuery = useQuery({
    queryKey: ["watch", "quant", "correlation"],
    queryFn: watchApi.quantCorrelation,
    enabled: !isTerminalPreviewMode(),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
    retry: false
  })

  const daily = tape.dailyState ?? tapeSeedQuery.data?.dailyState ?? null
  const context = contextQuery.data?.context ?? null
  const contextAsOfUtc = contextQuery.data?.asOfUtc ?? null
  const liveByDeskId = daily?.desk?.instruments ?? {}

  const instruments = useMemo(() => orderDeskContextInstruments(context), [context])
  const visibleDeskIds = useMemo(() => {
    const source = instruments.length > 0 ? instruments.map((inst) => inst.deskId) : [...DAILY_DESK_IDS]
    return new Set(source)
  }, [instruments])
  const deskGroupById = useMemo(() => {
    const out: Record<string, WatchDeskGroup> = {}
    for (const inst of instruments) out[inst.deskId] = inst.group
    return out
  }, [instruments])

  const marketEvents = useMemo(() => {
    const primary = marketThisQuery.data?.events ?? []
    const secondary = fetchNextWeek ? (marketNextQuery.data?.events ?? []) : []
    return mergeDeskMarketEvents(primary, secondary)
  }, [marketThisQuery.data, marketNextQuery.data, fetchNextWeek])

  const railItems = useMemo(
    () =>
      buildDeskEventRail({
        events: marketEvents,
        forcedFlows: daily?.forcedFlows ?? [],
        visibleDeskIds,
        now,
        deskGroupById
      }),
    [marketEvents, daily?.forcedFlows, visibleDeskIds, now, deskGroupById]
  )

  const livePriceByDeskId = useMemo(() => {
    const out: Record<string, number> = {}
    for (const [deskId, inst] of Object.entries(liveByDeskId)) {
      if (typeof inst?.price === "number" && Number.isFinite(inst.price)) out[deskId] = inst.price
    }
    return out
  }, [liveByDeskId])

  const liveCorrMatrices = useMemo(
    () => buildLiveCorrelationMatrices(corrQuery.data),
    [corrQuery.data]
  )

  const allTrades = useMemo(() => journalQuery.data?.trades ?? openTrades, [journalQuery.data, openTrades])
  const riskView = useMemo(() => {
    if (!journalQuery.data) return null
    if (!liveCorrMatrices) return buildDeskRiskView(allTrades, livePriceByDeskId, now)
    const built = buildJournalRiskInputs(allTrades, livePriceByDeskId, now)
    const breaker = computePodShopDailyCircuitBreaker({
      ...built.input,
      corr60d: liveCorrMatrices.corr60d,
      corr252d: liveCorrMatrices.corr252d
    })
    return {
      breaker,
      meta: built.meta,
      realizedRToday: built.input.realizedRToday,
      openCount: built.meta.openCount
    }
  }, [journalQuery.data, liveCorrMatrices, allTrades, livePriceByDeskId, now])

  const sheetItems = useMemo(() => {
    if (!sheetQuery.data) return []
    return normalizeDecisionSheetResponse(sheetQuery.data).items.map(toDeskSheetItem)
  }, [sheetQuery.data])

  const cfdOffsets = bootstrapQuery.data?.preferences?.cfdOffsets ?? {}
  const watchlistSet = useMemo(
    () => new Set(watchlist.map((symbol) => normalizeJournalSymbolToDeskId(symbol))),
    [watchlist]
  )

  const journalEquity = useMemo(() => latestJournalEquity(allTrades), [allTrades])
  const sizingSettings = useMemo<DeskSizingSettings>(
    () => ({
      equityUsd: storedSizing.equityUsd ?? journalEquity,
      riskPct: storedSizing.riskPct
    }),
    [storedSizing, journalEquity]
  )

  const allCards = useMemo(
    () =>
      instruments.map((instrument) => {
        const live = liveByDeskId[instrument.deskId] ?? null
        const swing = findDeskSwingView(sheetItems, instrument.swingSymbol)
        const nextEvent = findNextDeskEvent(railItems, instrument.deskId, now.getTime())
        return buildDeskCardModel({
          instrument,
          live,
          swing,
          nextEvent,
          risk: riskView,
          cfdOffset: cfdOffsets[instrument.deskId] ?? null,
          isId,
          watchlisted: watchlistSet.has(instrument.deskId),
          sizingSettings,
          spotPrices: livePriceByDeskId
        })
      }),
    [
      instruments,
      liveByDeskId,
      sheetItems,
      railItems,
      now,
      riskView,
      cfdOffsets,
      isId,
      watchlistSet,
      sizingSettings,
      livePriceByDeskId
    ]
  )

  const focusCards = useMemo(() => {
    const ids = selectFocusDeskIds(
      allCards.map((card) => card.instrument.deskId),
      watchlist,
      openTrades.map((trade) => trade.symbol)
    )
    const byId = new Map(allCards.map((card) => [card.instrument.deskId, card]))
    return ids.flatMap((id) => byId.get(id) ?? [])
  }, [allCards, watchlist, openTrades])

  const activeSparklineIds = useMemo(() => {
    const out: string[] = []
    for (const card of focusCards.slice(0, 6)) {
      if (!out.includes(card.instrument.deskId)) out.push(card.instrument.deskId)
    }
    if (expandedDeskId && !out.includes(expandedDeskId)) {
      out.push(expandedDeskId)
    }
    return out
  }, [focusCards, expandedDeskId])

  const barQueries = useQueries({
    queries: activeSparklineIds.map((deskId) => ({
      queryKey: ["watch", "intraday", "bars", deskId, 120] as const,
      queryFn: ({ signal }: { readonly signal?: AbortSignal }) =>
        watchApi.intradayBars(deskId, 120, signal),
      staleTime: 60_000,
      refetchInterval: 60_000,
      refetchOnWindowFocus: false,
      retry: false
    }))
  })

  const barsStateByDeskId = useMemo(() => {
    const map = new Map<
      string,
      { readonly data: WatchIntradayBarsResponse | null; readonly loading: boolean }
    >()
    for (let i = 0; i < activeSparklineIds.length; i += 1) {
      const id = activeSparklineIds[i]!
      const q = barQueries[i]
      map.set(id, {
        data: q?.data ?? null,
        loading: Boolean(q?.isPending && !q?.data)
      })
    }
    return map
  }, [activeSparklineIds, barQueries])

  const boardCards = useMemo(
    () =>
      sortDeskBoardModels(
        allCards.filter((card) => groupTab === "ALL" || card.instrument.group === groupTab),
        sortKey
      ),
    [allCards, groupTab, sortKey]
  )

  const impactAssets = bootstrapQuery.data?.impact?.assets ?? []
  const assetsBySymbol = useMemo(
    () => new Map(impactAssets.map((asset) => [asset.symbol.toUpperCase(), asset])),
    [impactAssets]
  )
  const regimeScore = bootstrapQuery.data?.impact?.macro_backdrop.regime_score ?? null
  const quadrant = bootstrapQuery.data?.impact?.macro_backdrop.quadrant ?? null

  const resolveImpactAsset = (model: DeskCardModel): AssetImpactItem => {
    const { instrument, live } = model
    const known = assetsBySymbol.get((instrument.swingSymbol ?? deskIdToTerminalSymbol(instrument.deskId)).toUpperCase())
    if (known) return known
    const close = live?.prevClose ?? instrument.lastClose
    return {
      symbol: instrument.deskId,
      name: isId ? instrument.nameId : instrument.nameEn,
      group: instrument.group,
      score: 0,
      verdict: "MIXED",
      tailwind_count: 0,
      headwind_count: 0,
      verdict_id: "Tanpa model makro 20D",
      verdict_en: "No 20D macro model",
      price_eod:
        close !== null
          ? {
              source_symbol: instrument.eodSymbol,
              as_of: instrument.eodLastDate ?? "—",
              close,
              chg_1d_pct: null,
              chg_5d_pct: null,
              chg_20d_pct: null,
              range_52w_pos_pct: null,
              atr_14: instrument.atr14,
              atr_14_pct: instrument.atr14Pct,
              sparkline_30d: []
            }
          : null,
      fast_daily_bias: null,
      drivers: []
    }
  }

  const renderJournalAction = (model: DeskCardModel) => {
    const asset = resolveImpactAsset(model)
    const sizing = model.sizing.ok ? model.sizing.sizing : null
    const entry = model.live?.price ?? null
    const prefill: CrmBridgeSizingPrefill = {
      entryPrice: entry,
      stopLoss: sizing?.stopPrice ?? null,
      riskAmount: sizing?.riskUsd ?? null,
      positionSize: sizing ? (sizing.lots ?? sizing.units) : null,
      sizeUnit: sizing ? (sizing.lots !== null ? "lots" : sizing.sizeUnit === "coin" ? "coins" : "units") : null,
      contractMultiplier: sizing ? (sizing.lotSize ?? 1) : null,
      accountEquityAtEntry: sizingSettings.equityUsd,
      ...(model.swing && model.swing.direction !== "FLAT"
        ? { direction: model.swing.direction === "SHORT" ? ("short" as const) : ("long" as const) }
        : {})
    }
    return (
      <CrmBridgeActions
        asset={asset}
        liveScore={asset.score}
        liveVerdict={asset.verdict}
        regimeScore={regimeScore}
        quadrant={quadrant}
        sizingPrefill={prefill}
        deskSnapshot={() =>
          buildDeskTradeSnapshot({
            deskId: model.instrument.deskId,
            capturedAt: new Date(),
            live: model.live,
            verdict: model.verdict,
            swing: model.swing,
            riskGate: riskView?.breaker.gate ?? null,
            minutesToNextEvent: model.nextEvent?.minutesUntil ?? null
          })
        }
        compactJournalOnly
        triggerLabelId="Catat trade"
        triggerLabelEn="Log trade"
        triggerVariant="outline"
      />
    )
  }

  const toggleWatch = (deskId: string) => toggleWatchlistSymbol(deskIdToTerminalSymbol(deskId))

  const renderCard = (model: DeskCardModel) => {
    const barState = barsStateByDeskId.get(model.instrument.deskId)
    return (
      <DeskInstrumentCard
        key={model.instrument.deskId}
        model={model}
        isId={isId}
        onOpenDeepDive={openAssetDeepDive}
        onSaveCfdOffset={saveCfdOffset}
        onToggleWatch={toggleWatch}
        journalAction={renderJournalAction(model)}
        intradayBars={barState?.data ?? null}
        intradayBarsLoading={barState?.loading ?? false}
      />
    )
  }

  const updateSizing = (field: "equityUsd" | "riskPct", raw: string) => {
    const trimmed = raw.trim().replace(",", ".")
    const parsed = trimmed === "" ? null : Number(trimmed)
    const max = field === "riskPct" ? 20 : Number.POSITIVE_INFINITY
    if (parsed !== null && !(Number.isFinite(parsed) && parsed > 0 && parsed <= max)) return
    writeStoredDeskSizingSetting(field === "equityUsd" ? DESK_EQUITY_STORAGE_KEY : DESK_RISK_STORAGE_KEY, parsed)
    setStoredSizing((prev) => ({ ...prev, [field]: parsed }))
  }

  const saveCfdOffset = async (deskId: string, raw: string): Promise<boolean> => {
    const current = bootstrapQuery.data?.preferences?.cfdOffsets ?? {}
    const next = buildNextCfdOffsets(current, deskId, raw)
    if (!next) return false
    const updated = await watchApi.updatePreferences({ cfdOffsets: next })
    queryClient.setQueryData(["watch", "bootstrap"], (prev: unknown) => {
      if (!prev || typeof prev !== "object") return prev
      return { ...(prev as Record<string, unknown>), preferences: updated }
    })
    return true
  }

  const killzone = useMemo(() => buildDeskKillzoneSummary(now, isId), [now, isId])
  const feeds = useMemo(
    () => summarizeDeskFeeds(healthQuery.data?.feeds ?? []),
    [healthQuery.data]
  )

  const contextMissingReason = contextQuery.isError
    ? isId
      ? "konteks EOD gagal dimuat"
      : "EOD context failed to load"
    : isId
      ? "daemon intraday belum mengirim konteks EOD"
      : "intraday daemon has not sent EOD context"

  return (
    <div className="space-y-3 overflow-x-clip">
      <DailyDeskHeader
        isId={isId}
        now={now}
        timezone={timezone}
        killzone={killzone}
        risk={riskView}
        correlationSource={liveCorrMatrices ? "live" : "default"}
        riskUnavailableReason={
          journalQuery.isError
            ? isId
              ? "Jurnal gagal dimuat"
              : "Journal failed to load"
            : null
        }
        feeds={feeds}
        sseDisconnected={tape.sseDisconnected}
        feedStale={tape.feedStale}
        sizingSettings={sizingSettings}
        equityFromJournal={storedSizing.equityUsd === null && journalEquity !== null}
        onSizingChange={updateSizing}
      />

      <DailyDeskEventRail
        isId={isId}
        items={railItems}
        nowMs={now.getTime()}
        hasMarketEvents={marketEvents.length > 0}
        marketEventsError={marketThisQuery.isError}
        onOpenCalendar={() => setPage("events_calendar")}
      />

      {instruments.length > 0 ? (
        <section aria-label={isId ? "Fokus" : "Focus"} className="space-y-2.5">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
            {isId ? "Fokus" : "Focus"}{" "}
            <span className="font-normal normal-case text-[var(--ink-muted)]">
              {isId ? "· watchlist + posisi terbuka" : "· watchlist + open positions"}
            </span>
          </h2>
          {focusCards.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
              {focusCards.map((model) => renderCard(model))}
            </div>
          ) : (
            <p className="rounded-[6px] border border-border bg-card p-3 text-[11px] text-[var(--ink-muted)]">
              {isId
                ? "Belum ada instrumen fokus. Tandai bintang di papan untuk menambahkannya ke watchlist."
                : "No focus instruments yet. Star a row on the board to add it to your watchlist."}
            </p>
          )}
        </section>
      ) : null}

      <section aria-label={isId ? "Papan instrumen" : "Instrument board"} className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {DESK_GROUP_TABS.map((tab) => (
              <Button
                key={tab.id}
                type="button"
                size="xs"
                variant={groupTab === tab.id ? "default" : "ghost"}
                className="text-[11px]"
                onClick={() => setGroupTab(tab.id)}
              >
                {isId ? tab.idLabel : tab.enLabel}
              </Button>
            ))}
          </div>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "konteks" : "context"} {formatAgeFromIso(contextAsOfUtc, now, isId)}
            {contextQuery.isPending ? (isId ? " · memuat" : " · loading") : ""}
          </span>
        </div>

        {contextQuery.isError ? (
          <p className="text-[11px] text-[var(--ink-muted)]">— · {contextMissingReason}</p>
        ) : null}

        {instruments.length === 0 ? (
          <div className="rounded-[6px] border border-border bg-card p-3 text-[11px] text-[var(--ink-muted)]">
            — · {contextQuery.isPending
              ? isId
                ? "memuat konteks EOD"
                : "loading EOD context"
              : contextMissingReason}
          </div>
        ) : (
          <DeskBoard
            models={boardCards}
            isId={isId}
            sortKey={sortKey}
            onSortChange={setSortKey}
            expandedDeskId={expandedDeskId}
            onToggleExpand={(deskId) => setExpandedDeskId((prev) => (prev === deskId ? null : deskId))}
            onToggleWatch={toggleWatch}
            renderCard={renderCard}
          />
        )}
      </section>

      <DailyDeskLedgerPanel isId={isId} />

      <DailyDeskContextPanel
        isId={isId}
        daily={daily}
        now={now}
        contextAsOfUtc={contextAsOfUtc}
      />
    </div>
  )
}

export function useOverviewHorizonMode(): [OverviewHorizonMode, (mode: OverviewHorizonMode) => void] {
  const [mode, setModeState] = useState<OverviewHorizonMode>(() => readStoredOverviewMode())
  const setMode = (next: OverviewHorizonMode) => {
    setModeState(next)
    writeStoredOverviewMode(next)
  }
  return [mode, setMode]
}
