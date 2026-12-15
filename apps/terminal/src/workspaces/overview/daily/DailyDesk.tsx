import { useEffect, useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DAILY_DESK_IDS, normalizeJournalSymbolToDeskId } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useCrmSync } from "@/components/CrmBridgeActions"
import { Button } from "@/components/ui/button"
import { crmApi, marketApi, watchApi, watchI101Api } from "@/lib/api"
import { useLiveTapeState } from "@/lib/liveTapeStore"
import { DailyDeskHeader } from "./DailyDeskHeader"
import { DailyDeskEventRail } from "./DailyDeskEventRail"
import { DailyDeskContextPanel } from "./DailyDeskContextPanel"
import { DeskInstrumentCard } from "./DeskInstrumentCard"
import {
  DESK_GROUP_TABS,
  buildDeskCardModel,
  buildDeskKillzoneSummary,
  buildDeskRiskView,
  buildNextCfdOffsets,
  formatAgeFromIso,
  readStoredOverviewMode,
  shouldFetchNextMarketWeek,
  summarizeDeskFeeds,
  writeStoredOverviewMode,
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

export function DailyDesk() {
  const { locale, openAssetDeepDive, setPage, watchlist } = useTerminal()
  const queryClient = useQueryClient()
  const isId = locale === "id"
  const tape = useLiveTapeState()
  const [now, setNow] = useState(() => new Date())
  const [groupTab, setGroupTab] = useState<"ALL" | "METALS" | "INDICES" | "CRYPTO" | "FX">("ALL")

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
    const out: Record<string, "METALS" | "INDICES" | "CRYPTO" | "FX"> = {}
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

  const allTrades = useMemo(() => journalQuery.data?.trades ?? openTrades, [journalQuery.data, openTrades])
  const riskView = useMemo(() => {
    if (!journalQuery.data) return null
    return buildDeskRiskView(allTrades, livePriceByDeskId, now)
  }, [journalQuery.data, allTrades, livePriceByDeskId, now])

  const sheetItems = useMemo(() => {
    if (!sheetQuery.data) return []
    return normalizeDecisionSheetResponse(sheetQuery.data).items.map(toDeskSheetItem)
  }, [sheetQuery.data])

  const cfdOffsets = bootstrapQuery.data?.preferences?.cfdOffsets ?? {}
  const watchlistSet = useMemo(
    () => new Set(watchlist.map((symbol) => normalizeJournalSymbolToDeskId(symbol))),
    [watchlist]
  )

  const filteredInstruments = useMemo(
    () => instruments.filter((inst) => groupTab === "ALL" || inst.group === groupTab),
    [instruments, groupTab]
  )

  const cards = useMemo(
    () =>
      filteredInstruments.map((instrument) => {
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
          watchlisted: watchlistSet.has(instrument.deskId)
        })
      }),
    [filteredInstruments, liveByDeskId, sheetItems, railItems, now, riskView, cfdOffsets, isId, watchlistSet]
  )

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
        killzone={killzone}
        risk={riskView}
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
      />

      <DailyDeskEventRail
        isId={isId}
        items={railItems}
        nowMs={now.getTime()}
        hasMarketEvents={marketEvents.length > 0}
        marketEventsError={marketThisQuery.isError}
        onOpenCalendar={() => setPage("events_calendar")}
      />

      <section aria-label={isId ? "Kartu instrumen" : "Instrument cards"} className="space-y-2.5">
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
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((model) => (
              <DeskInstrumentCard
                key={model.instrument.deskId}
                model={model}
                isId={isId}
                onOpenDeepDive={openAssetDeepDive}
                onSaveCfdOffset={saveCfdOffset}
              />
            ))}
          </div>
        )}
      </section>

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
