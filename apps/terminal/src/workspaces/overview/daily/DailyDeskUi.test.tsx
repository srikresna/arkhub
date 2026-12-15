import { describe, expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import type {
  WatchDeskContextInstrument,
  WatchDeskLiveInstrument,
  WatchIntradayDailyState,
  WatchIntradayFeedHealth
} from "@phark/shared"
import { DeskInstrumentCard } from "./DeskInstrumentCard"
import { DeskBoard } from "./DeskBoard"
import { LedgerTable } from "./DailyDeskLedgerPanel"
import { DailyDeskHeader } from "./DailyDeskHeader"
import { DailyDeskEventRail } from "./DailyDeskEventRail"
import { DailyDeskContextPanel } from "./DailyDeskContextPanel"
import {
  buildDeskCardModel,
  buildDeskKillzoneSummary,
  buildDeskRiskView,
  selectFocusDeskIds,
  sortDeskBoardModels,
  summarizeDeskFeeds,
  type DeskCardModel
} from "./deskModel"
import { buildDeskEventRail, findNextDeskEvent, type DeskRailEventSource } from "./deskEvents"

const NOW = new Date("2026-12-15T10:00:00Z")

function makeContextInstrument(): WatchDeskContextInstrument {
  return {
    deskId: "XAUUSD",
    group: "METALS",
    nameId: "Emas",
    nameEn: "Gold",
    swingSymbol: "XAUUSD",
    boundary: "NY17",
    priceDecimals: 2,
    eodSymbol: "XAUUSD",
    eodSource: "EODHD",
    eodLastDate: "2026-12-12",
    nDays: 500,
    lastClose: 2648,
    lastHigh: 2665,
    lastLow: 2635,
    atr14: 30,
    atr14Pct: 1.13,
    adr20Pct: 1.2,
    sigma1dPct: 1,
    expectedRangePct: 1.6,
    sigmaSource: "IMPLIED",
    rangeVsAtrQuantiles: { p20: 0.8, p50: 1, p80: 1.3, p95: 1.6 },
    rangeVsAtrN: 100,
    priorWeek: { weekStart: "2026-12-08", high: 2680, low: 2600, close: 2648 },
    levelTakeStats: {
      basis: "EOD_DAILY",
      n: 500,
      byOpenLocation: {
        UPPER_HALF: {
          n: 120,
          takePdh: { p: 0.6, lo: 0.51, hi: 0.68 },
          takePdl: { p: 0.45, lo: 0.36, hi: 0.54 },
          takeBoth: { p: 0.22, lo: 0.16, hi: 0.3 },
          closeAbovePdc: { p: 0.55, lo: 0.46, hi: 0.64 }
        }
      }
    }
  }
}

function makeLiveInstrument(overrides: Partial<WatchDeskLiveInstrument> = {}): WatchDeskLiveInstrument {
  return {
    deskId: "XAUUSD",
    price: 2652.4,
    priceSource: "EODHD_WS",
    priceTsUtc: "2026-12-15T09:59:57Z",
    priceAgeSec: 3,
    marketOpen: true,
    tradingDay: "2026-12-15",
    dayStartUtc: "2026-12-14T22:00:00Z",
    prevClose: 2648,
    anchorSource: "LIVE_ROLL",
    changePct: 0.17,
    changeSigma: 0.17,
    dayOpen: 2649,
    dayHigh: 2658,
    dayLow: 2640,
    rangePct: 0.68,
    rangeUsedPct: 42,
    rangeBucket: "p20-50",
    remaining1SigmaPct: 0.7,
    openLocation: "UPPER_HALF",
    levels: [
      { id: "PDH", price: 2665, distPct: 0.5, distSigma: 0.5, taken: false },
      { id: "DAY_OPEN", price: 2660, distPct: 0.3, distSigma: 0.3, taken: false },
      { id: "ASIA_H", price: 2655, distPct: 0.1, distSigma: 0.1, taken: true },
      { id: "ASIA_L", price: 2648, distPct: -0.15, distSigma: 0.15, taken: true },
      { id: "PDL", price: 2635, distPct: -0.6, distSigma: 0.6, taken: false }
    ],
    sessions: {},
    status: [],
    ...overrides
  }
}

function makeRisk() {
  return buildDeskRiskView([], {}, NOW)
}

function makeFullCardModel(): DeskCardModel {
  return buildDeskCardModel({
    instrument: makeContextInstrument(),
    live: makeLiveInstrument(),
    swing: {
      bucket: "TOP_LONGS",
      direction: "LONG",
      horizon: "5-20D",
      maxRiskScalar: 0.5,
      entryTrigger: 2650,
      invalidationLevel: 2630,
      vetoActive: false
    },
    nextEvent: { title: "US CPI", impact: "High", minutesUntil: 45 },
    risk: makeRisk(),
    cfdOffset: null,
    isId: true
  })
}

describe("Daily Desk SSR: instrument card", () => {
  test("full fixture renders price, sigma, levels, verdict tone, reasons and probability row", () => {
    const html = renderToStaticMarkup(
      <DeskInstrumentCard
        model={makeFullCardModel()}
        isId
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
      />
    )
    expect(html).toContain("Emas")
    expect(html).toContain("XAUUSD")
    expect(html).toContain("2652.40")
    expect(html).toContain("EODHD_WS")
    expect(html).toContain("3s")
    expect(html).toContain("+0.17%")
    expect(html).toContain("+0.17σ")
    expect(html).toContain("HATI-HATI")
    expect(html).toContain("Event US CPI dalam 45 mnt: kurangi risiko.")
    expect(html).toContain("Bias LONG 5-20D")
    expect(html).toContain("PDH")
    expect(html).toContain("2665.00")
    expect(html).toContain("Asia H")
    expect(html).toContain("Asia L")
    expect(html).toContain("PDL")
    expect(html).toContain("60% (51%-68%)")
    expect(html).toContain("n=120")
    expect(html).toContain("Gerak hari ini vs gerak wajar")
    expect(html).toContain("0.50×")
  })

  test("null live data invents no values and shows the missing-data reason", () => {
    const model = buildDeskCardModel({
      instrument: makeContextInstrument(),
      live: null,
      swing: null,
      nextEvent: null,
      risk: makeRisk(),
      cfdOffset: null,
      isId: true
    })
    const html = renderToStaticMarkup(
      <DeskInstrumentCard
        model={model}
        isId
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
      />
    )
    expect(html).toContain("daemon intraday belum mengirim data instrumen ini")
    expect(html).toContain("OFF")
    expect(html).toContain("Belum ada anchor harga hari ini.")
    expect(html).not.toContain("60% (")
    expect(html).not.toContain("2652.40")
    expect(html).not.toContain("EODHD_WS")
    expect(html).not.toContain("+0.00%")
    expect(html).toContain("data range belum ada")
  })

  test("shows CFD offset chip and adjusted display price when offset is set", () => {
    const model = buildDeskCardModel({
      instrument: makeContextInstrument(),
      live: makeLiveInstrument(),
      swing: null,
      nextEvent: null,
      risk: makeRisk(),
      cfdOffset: 3.5,
      isId: true
    })
    const html = renderToStaticMarkup(
      <DeskInstrumentCard
        model={model}
        isId
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
      />
    )
    expect(html).toContain("2655.90")
    expect(html).toContain("CFD +3.50")
  })
})

function makeMarketEvent(overrides: Partial<DeskRailEventSource> & { readonly id: string }): DeskRailEventSource {
  return {
    title: "Event",
    country: "US",
    timestampMs: NOW.getTime() + 60 * 60_000,
    impact: "High",
    actual: null,
    actualStatus: null,
    forecast: null,
    previous: null,
    ...overrides
  }
}

describe("Daily Desk event rail filtering and ordering", () => {
  test("keeps today's High/Medium events hitting visible desks, merges forced flows, sorts by time", () => {
    const visible = new Set(["XAUUSD", "USDJPY", "DXY"])
    const events: readonly DeskRailEventSource[] = [
      makeMarketEvent({
        id: "cpi",
        title: "US CPI",
        country: "US",
        timestampMs: Date.parse("2026-12-15T12:00:00Z"),
        forecast: "2.5",
        previous: "2.4",
        actual: "2.6",
        actualStatus: "better"
      }),
      makeMarketEvent({
        id: "eur-low",
        title: "EU Retail",
        country: "EU",
        impact: "Low",
        timestampMs: Date.parse("2026-12-15T11:00:00Z")
      }),
      makeMarketEvent({
        id: "jpy-med",
        title: "JP BoJ",
        country: "JP",
        impact: "Medium",
        timestampMs: Date.parse("2026-12-15T10:30:00Z")
      }),
      makeMarketEvent({
        id: "cny",
        title: "CN Trade",
        country: "CN",
        impact: "High",
        timestampMs: Date.parse("2026-12-15T10:45:00Z")
      }),
      makeMarketEvent({
        id: "yesterday",
        title: "US Yesterday",
        country: "US",
        timestampMs: Date.parse("2026-12-14T12:00:00Z")
      })
    ]
    const rail = buildDeskEventRail({
      events,
      forcedFlows: [
        {
          id: "fix",
          label: "WMR Fix",
          windowUtc: "2026-12-15T10:15:00Z",
          windowWib: "17:15",
          minutesAway: 15,
          assetScope: "XAUUSD"
        }
      ],
      visibleDeskIds: visible,
      now: NOW,
      deskGroupById: { XAUUSD: "METALS", USDJPY: "FX", DXY: "FX" }
    })
    expect(rail.map((item) => item.id)).toEqual(["fix", "jpy-med", "cpi"])
    expect(rail[0]?.kind).toBe("forced")
    expect(rail[1]?.kind).toBe("event")
    const cpi = rail.find((item) => item.id === "cpi")
    expect(cpi?.kind).toBe("event")
    if (cpi && cpi.kind === "event") {
      expect(cpi.actualStatus).toBe("better")
      expect(cpi.minutesUntil).toBe(120)
      expect(cpi.deskIds).toContain("XAUUSD")
      expect(cpi.isPast).toBe(false)
    }
    const jpy = rail.find((item) => item.id === "jpy-med")
    if (jpy && jpy.kind === "event") {
      expect(jpy.deskIds).toEqual(["USDJPY", "DXY"])
    }
  })

  test("finds next affected event for a desk and renders rail without market events", () => {
    const visible = new Set(["XAUUSD"])
    const rail = buildDeskEventRail({
      events: [
        makeMarketEvent({
          id: "cpi",
          title: "US CPI",
          country: "US",
          timestampMs: Date.parse("2026-12-15T12:00:00Z")
        })
      ],
      forcedFlows: [],
      visibleDeskIds: visible,
      now: NOW
    })
    const next = findNextDeskEvent(rail, "XAUUSD", NOW.getTime())
    expect(next).toEqual({ title: "US CPI", impact: "High", minutesUntil: 120 })
    expect(findNextDeskEvent(rail, "BTCUSD", NOW.getTime())).toBeNull()

    const emptyHtml = renderToStaticMarkup(
      <DailyDeskEventRail
        isId
        items={[]}
        nowMs={NOW.getTime()}
        hasMarketEvents={false}
        marketEventsError={false}
        onOpenCalendar={() => {}}
      />
    )
    expect(emptyHtml).toContain("Belum ada event dari /api/market/news.")

    const filledHtml = renderToStaticMarkup(
      <DailyDeskEventRail
        isId
        items={rail}
        nowMs={NOW.getTime()}
        hasMarketEvents
        marketEventsError={false}
        onOpenCalendar={() => {}}
      />
    )
    expect(filledHtml).toContain("US CPI")
    expect(filledHtml).toContain("T-2j")
    expect(filledHtml).toContain("XAUUSD")
    expect(filledHtml).toContain("F — · P — · A")
  })
})

describe("Daily Desk SSR: header risk gate from fixture trades", () => {
  test("locks trading on three consecutive losses today and shows inputs", () => {
    const trades = [
      {
        symbol: "XAUUSD",
        direction: "long",
        entryPrice: 2650,
        stopLoss: 2640,
        initialStopLoss: 2640,
        exitPrice: 2640,
        rMultiple: -1,
        openedAt: "2026-12-15T01:00:00Z",
        closedAt: "2026-12-15T02:00:00Z"
      },
      {
        symbol: "US100",
        direction: "long",
        entryPrice: 21000,
        stopLoss: 20900,
        initialStopLoss: 20900,
        exitPrice: 20900,
        rMultiple: -1,
        openedAt: "2026-12-15T02:30:00Z",
        closedAt: "2026-12-15T03:00:00Z"
      },
      {
        symbol: "BTCUSD",
        direction: "short",
        entryPrice: 90000,
        stopLoss: 91000,
        initialStopLoss: 91000,
        exitPrice: 91000,
        rMultiple: -1,
        openedAt: "2026-12-15T03:30:00Z",
        closedAt: "2026-12-15T04:00:00Z"
      },
      {
        symbol: "XAUUSD",
        direction: "long",
        entryPrice: 2650,
        stopLoss: 2640,
        initialStopLoss: 2640,
        rMultiple: null,
        openedAt: "2026-12-15T05:00:00Z",
        closedAt: null
      }
    ]
    const risk = buildDeskRiskView(trades, { XAUUSD: 2652.4 }, NOW)
    expect(risk.breaker.gate).toBe("LOCKOUT")
    expect(risk.realizedRToday).toBe(-3)
    expect(risk.openCount).toBe(1)

    const html = renderToStaticMarkup(
      <DailyDeskHeader
        isId
        now={NOW}
        killzone={buildDeskKillzoneSummary(NOW, true)}
        risk={risk}
        riskUnavailableReason={null}
        feeds={summarizeDeskFeeds([
          { feedId: "ws-fx", status: "LIVE", lastMsgUtc: null, lastMsgAgeSec: 1, reconnects1h: 0, symbolsCount: 10 },
          { feedId: "hl", status: "STALE", lastMsgUtc: null, lastMsgAgeSec: 90, reconnects1h: 1, symbolsCount: 2 },
          { feedId: "eq", status: "CLOSED", lastMsgUtc: null, lastMsgAgeSec: null, reconnects1h: 0, symbolsCount: 0 }
        ] satisfies WatchIntradayFeedHealth[])}
        sseDisconnected={false}
        feedStale={false}
        sizingSettings={{ equityUsd: 10000, riskPct: 1 }}
        equityFromJournal={false}
        onSizingChange={() => {}}
      />
    )
    expect(html).toContain("Kunci trading")
    expect(html).toContain("-3.00")
    expect(html).toContain("3 kerugian beruntun hari ini")
    expect(html).toContain("terbuka 1")
    expect(html).toContain("korelasi: default")
    expect(html).toContain("LIVE 1 · STALE 1 · CLOSED 1")
    expect(html).toContain("WIB")
  })
})

describe("Daily Desk SSR: context panel stale 0DTE", () => {
  test("labels previous-session 0DTE with age and charm unit", () => {
    const daily: WatchIntradayDailyState = {
      asOfUtc: "2026-12-15T09:59:00Z",
      sessionState: "ASIA_LONDON_24H",
      sessionConfidence: 0.5,
      activeShock: "NOISE_UNCLASSIFIED",
      shockScores: {},
      playabilityRegime: "MIXED_CAUTION",
      dispersionRegime: "NORMAL",
      hiddenTailBid: false,
      syntheticDxy: { price: 104.2, changePct: 0.12, status: "OK", staleLegs: [] },
      currencyStrength: null,
      indexQuad: null,
      letfEodFlow: null,
      cboe0dte: {
        status: "OK",
        badge: "STALE",
        expiry: "2026-12-14",
        unsignedCharmHotspotUsdM: 12.5,
        charmUnit: "DELTA_USD_PER_HOUR",
        isCurrentSession: false,
        asOfUtc: "2026-12-15T09:00:00Z",
        topGammaMagnets: [{ strike: 6800, exposureUsdM: 1200 }]
      },
      priceFirstShock: {
        active: false,
        direction: "FLAT",
        maxZ: 0.2,
        badge: "CALM",
        tsUtc: "2026-12-15T09:59:00Z",
        sampleN: 12
      },
      forcedFlows: [],
      desk: null,
      deskContextAsOfUtc: "2026-12-15T08:00:00Z",
      displayOnly: true
    }
    const html = renderToStaticMarkup(
      <DailyDeskContextPanel
        isId
        daily={daily}
        now={NOW}
        contextAsOfUtc="2026-12-15T08:00:00Z"
        defaultOpen
      />
    )
    expect(html).toContain("2026-12-14")
    expect(html).toContain("sesi sebelumnya")
    expect(html).toContain("umur 1j")
    expect(html).toContain("ΔUSD/jam")
    expect(html).toContain("n=12")
    expect(html).toContain("104.200")
    expect(html).toContain("kekuatan mata uang belum mengirim")
  })
})

describe("Daily Desk v2: focus, board, sizing, ledger", () => {
  test("focus = watchlist + open trades, mapped to desk ids in board order", () => {
    expect(
      selectFocusDeskIds(["XAUUSD", "CL1", "US100", "GBPJPY"], ["NQ1", "XAUUSD"], ["UKOIL", "gbpjpy"])
    ).toEqual(["XAUUSD", "US100", "GBPJPY"])
  })

  test("board sorts READY first, then by |Δσ| or range used", () => {
    const base = makeFullCardModel()
    const tone = (t: DeskCardModel["verdict"]["tone"], sigma: number, range: number, id: string): DeskCardModel => ({
      ...base,
      instrument: { ...base.instrument, deskId: id },
      verdict: { ...base.verdict, tone: t },
      live: { ...base.live!, changeSigma: sigma, rangeUsedPct: range }
    })
    const models = [tone("OFF", 0.1, 10, "A"), tone("STOP", -2, 90, "B"), tone("GO", 0.5, 40, "C"), tone("CAUTION", 1, 60, "D")]
    expect(sortDeskBoardModels(models, "status").map((m) => m.instrument.deskId)).toEqual(["C", "D", "B", "A"])
    expect(sortDeskBoardModels(models, "changeSigma").map((m) => m.instrument.deskId)).toEqual(["B", "D", "C", "A"])
    expect(sortDeskBoardModels(models, "rangeUsed").map((m) => m.instrument.deskId)).toEqual(["B", "D", "C", "A"])
  })

  test("card shows the size, and the reason when sizing is unavailable", () => {
    const sized = buildDeskCardModel({
      instrument: makeContextInstrument(),
      live: makeLiveInstrument(),
      swing: null,
      nextEvent: null,
      risk: makeRisk(),
      cfdOffset: null,
      isId: true,
      sizingSettings: { equityUsd: 10_000, riskPct: 1 },
      spotPrices: {}
    })
    expect(sized.sizing.ok).toBe(true)
    const sizedHtml = renderToStaticMarkup(
      <DeskInstrumentCard
        model={sized}
        isId
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
      />
    )
    expect(sizedHtml).toContain("1,5×ATR")
    expect(sizedHtml).toContain("oz")
    const unsized = { ...sized, sizing: { ok: false as const, reason: "NO_EQUITY" as const } }
    const html = renderToStaticMarkup(
      <DeskInstrumentCard
        model={unsized}
        isId
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
      />
    )
    expect(html).toContain("isi ekuitas dan risiko % di header")
  })

  test("board renders every row with status and a star toggle", () => {
    const model = makeFullCardModel()
    const html = renderToStaticMarkup(
      <DeskBoard
        models={[model]}
        isId
        sortKey="status"
        onSortChange={() => {}}
        expandedDeskId={null}
        onToggleExpand={() => {}}
        onToggleWatch={() => {}}
        renderCard={() => null}
      />
    )
    expect(html).toContain("Tambah XAUUSD ke watchlist")
    expect(html).toContain("Emas")
  })
})

describe("Daily Desk v2: ledger table", () => {
  test("hides rates below the inference threshold", () => {
    const cell = { key: "GO", n: 3, wins: 2, winRate: 0.67, winRateLo: 0.2, winRateHi: 0.94, avgR: 0.5, avgRLo: -1, avgRHi: 2, sumR: 1.5 }
    const html = renderToStaticMarkup(<LedgerTable title="Status" cells={[cell]} minN={20} isId />)
    expect(html).toContain("belum cukup data (n&lt;20)")
    expect(html).not.toContain("67%")
  })
})

describe("Daily Desk v2: range meters", () => {
  test("price below yesterday's low is labelled with its distance, usage shows percent of typical range", () => {
    const base = makeFullCardModel()
    const model: DeskCardModel = {
      ...base,
      live: {
        ...base.live!,
        price: 2600,
        rangeUsedPct: 120,
        rangeBucket: "p80-95",
        levels: [
          { id: "PDH", price: 2665, distPct: 2.5, distSigma: 2.5, taken: false },
          { id: "PDL", price: 2635, distPct: 1.3, distSigma: 1.3, taken: true }
        ]
      }
    }
    const html = renderToStaticMarkup(
      <DeskInstrumentCard
        model={model}
        isId
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
      />
    )
    expect(html).toContain("Gerak hari ini vs gerak wajar")
    expect(html).toContain("120%")
    expect(html).toContain("lebar (≥ 80% hari historis)")
    expect(html).toContain("di bawah low −1.33%")
    expect(html).toContain("low kemarin 2635")
  })
})
