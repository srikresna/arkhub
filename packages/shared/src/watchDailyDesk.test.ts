import { describe, expect, test } from "bun:test"
import {
  DAILY_DESK_IDS,
  aggregateDeskLedger,
  buildDeskCardVerdict,
  buildDeskSizing,
  buildDeskTradeSnapshot,
  buildJournalRiskInputs,
  deskTradingDayStartUtc,
  normalizeJournalSymbolToDeskId,
  resolveEventDeskIds,
  toDeskSwingView,
  type DeskCardVerdictInput,
  type DeskJournalTrade,
  type DeskLedgerRow,
  type DeskSwingView
} from "./watchDailyDesk"
import type { TradeDeskSnapshot } from "./schemas"
import type { DailyActionSheetItem } from "./watchDecisionRules"
import type {
  WatchDeskContextInstrument,
  WatchDeskLiveInstrument
} from "./watch"

function makeLive(overrides: Partial<WatchDeskLiveInstrument> = {}): WatchDeskLiveInstrument {
  return {
    deskId: "XAUUSD",
    price: 2345.6,
    priceSource: "EODHD_WS",
    priceTsUtc: "2026-12-15T12:00:00.000Z",
    priceAgeSec: 2,
    marketOpen: true,
    tradingDay: "2026-12-15",
    dayStartUtc: "2026-12-14T22:00:00.000Z",
    prevClose: 2330,
    anchorSource: "LIVE_ROLL",
    changePct: 0.67,
    changeSigma: 0.2,
    dayOpen: 2331,
    dayHigh: 2350,
    dayLow: 2328,
    rangePct: 0.94,
    rangeUsedPct: 45,
    rangeBucket: "p50-80",
    remaining1SigmaPct: 1.2,
    openLocation: "UPPER_HALF",
    levels: [],
    sessions: {},
    status: [],
    ...overrides
  }
}

function makeContext(overrides: Partial<WatchDeskContextInstrument> = {}): WatchDeskContextInstrument {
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
    eodLastDate: "2026-12-14",
    nDays: 500,
    lastClose: 2330,
    lastHigh: 2350,
    lastLow: 2300,
    atr14: 30,
    atr14Pct: 1.29,
    adr20Pct: 1.1,
    sigma1dPct: 1.2,
    expectedRangePct: 1.9,
    sigmaSource: "IMPLIED",
    rangeVsAtrQuantiles: { p20: 0.6, p50: 0.8, p80: 1.05, p95: 1.3 },
    rangeVsAtrN: 500,
    priorWeek: null,
    levelTakeStats: null,
    ...overrides
  }
}

function makeSwing(overrides: Partial<DeskSwingView> = {}): DeskSwingView {
  return {
    bucket: "TOP_LONGS",
    direction: "LONG",
    horizon: "5-20D",
    maxRiskScalar: 0.5,
    entryTrigger: 2345.6,
    invalidationLevel: 2310,
    vetoActive: false,
    ...overrides
  }
}

function makeVerdictInput(
  overrides: Partial<DeskCardVerdictInput> = {}
): DeskCardVerdictInput {
  return {
    live: makeLive(),
    context: makeContext(),
    swing: makeSwing(),
    nextEvent: null,
    riskGate: "FULL_SIZE",
    riskScalar: 1,
    ...overrides
  }
}

describe("deskTradingDayStartUtc parity with Python desk_spec", () => {
  test("winter EST fixtures match NY17, NY16, and UTC0", () => {
    const now = new Date("2026-12-15T04:30:00.000Z")
    expect(deskTradingDayStartUtc("NY17", now).toISOString()).toBe("2026-12-14T22:00:00.000Z")
    expect(deskTradingDayStartUtc("NY16", now).toISOString()).toBe("2026-12-14T21:00:00.000Z")
    expect(deskTradingDayStartUtc("UTC0", now).toISOString()).toBe("2026-12-15T00:00:00.000Z")
  })

  test("summer EDT NY17 rolls at 21:00Z and rolls back before the boundary hour", () => {
    const afternoon = new Date("2026-07-15T14:00:00.000Z")
    expect(deskTradingDayStartUtc("NY17", afternoon).toISOString()).toBe("2026-07-14T21:00:00.000Z")
    const beforeBoundary = new Date("2026-07-15T20:30:00.000Z")
    expect(deskTradingDayStartUtc("NY17", beforeBoundary).toISOString()).toBe(
      "2026-07-14T21:00:00.000Z"
    )
    const afterBoundary = new Date("2026-07-15T21:30:00.000Z")
    expect(deskTradingDayStartUtc("NY17", afterBoundary).toISOString()).toBe(
      "2026-07-15T21:00:00.000Z"
    )
  })
})

const USD_EXPOSED = DAILY_DESK_IDS.filter((id) => !/^(EUR|GBP|AUD|NZD|CAD|CHF)(EUR|GBP|JPY|AUD|NZD|CAD|CHF)$/.test(id))

describe("resolveEventDeskIds", () => {
  test("covers the 40-instrument universe", () => {
    expect(DAILY_DESK_IDS).toHaveLength(40)
    expect(new Set(DAILY_DESK_IDS).size).toBe(40)
  })

  test("maps an event currency to every instrument exposed to it", () => {
    expect(resolveEventDeskIds("USD", "CPI m/m")).toEqual(USD_EXPOSED)
    expect(resolveEventDeskIds("US", "Non-Farm Payrolls")).toEqual(USD_EXPOSED)
    expect(resolveEventDeskIds("USD", "CPI m/m")).not.toContain("GBPJPY")
    expect(resolveEventDeskIds("JPY", "Tokyo CPI")).toEqual([
      "USDJPY", "DXY", "EURJPY", "GBPJPY", "AUDJPY", "NZDJPY", "CADJPY", "CHFJPY"
    ])
    expect(resolveEventDeskIds("NZD", "RBNZ Rate Decision")).toEqual([
      "NZDUSD", "EURNZD", "GBPNZD", "AUDNZD", "NZDJPY", "NZDCAD", "NZDCHF"
    ])
    expect(resolveEventDeskIds("CAD", "BOC Rate Statement")).toContain("USDCAD")
    expect(resolveEventDeskIds("CAD", "BOC Rate Statement")).toContain("DXY")
    expect(resolveEventDeskIds("CNY", "China GDP")).toEqual([
      "XAGUSD", "HG1", "AUDUSD", "EURAUD", "GBPAUD", "AUDJPY", "AUDCAD", "AUDCHF", "AUDNZD"
    ])
    expect(resolveEventDeskIds("", "Unknown release")).toEqual([])
  })

  test("oil titles add WTI and Brent; title tokens are the fallback", () => {
    expect(resolveEventDeskIds("USD", "Crude Oil Inventories")).toEqual(USD_EXPOSED)
    expect(resolveEventDeskIds("", "OPEC Meeting")).toEqual(["CL1", "BZ1"])
    expect(resolveEventDeskIds("CAD", "Crude oil exports")).toContain("CL1")
    expect(resolveEventDeskIds("", "US ISM Manufacturing PMI")).toEqual(USD_EXPOSED)
    expect(resolveEventDeskIds("", "EUR Core CPI")).toContain("EURGBP")
    expect(resolveEventDeskIds("", "Some release")).toEqual([])
  })

  test("journal aliases resolve the new instruments", () => {
    expect(normalizeJournalSymbolToDeskId("USOIL")).toBe("CL1")
    expect(normalizeJournalSymbolToDeskId("UKOIL")).toBe("BZ1")
    expect(normalizeJournalSymbolToDeskId("COPPER")).toBe("HG1")
    expect(normalizeJournalSymbolToDeskId("gbpjpy")).toBe("GBPJPY")
    expect(normalizeJournalSymbolToDeskId("CL=F")).toBe("CL1")
  })
})

describe("buildDeskSizing", () => {
  const base = {
    deskId: "XAUUSD",
    group: "METALS" as const,
    price: 2000,
    direction: "LONG" as const,
    invalidationLevel: 1980,
    atr14: 30,
    sigma1dPct: 1,
    equityUsd: 10_000,
    riskPct: 1,
    sizeScalar: 0.5,
    spotPrices: {}
  }

  test("metals: swing stop, oz units and 100 oz lots", () => {
    const res = buildDeskSizing(base)
    if (!res.ok) throw new Error(res.reason)
    expect(res.sizing.stopSource).toBe("SWING_INVALIDATION")
    expect(res.sizing.stopPrice).toBe(1980)
    expect(res.sizing.riskUsd).toBe(50)
    expect(res.sizing.units).toBe(2.5)
    expect(res.sizing.sizeUnit).toBe("oz")
    expect(res.sizing.lots).toBe(0.025)
    expect(res.sizing.stopDistanceSigma).toBe(1)
    expect(res.sizing.leverage).toBe(0.5)
  })

  test("invalidation on the wrong side falls back to 1.5x ATR; no direction keeps size but no stop price", () => {
    const wrongSide = buildDeskSizing({ ...base, invalidationLevel: 2010 })
    if (!wrongSide.ok) throw new Error(wrongSide.reason)
    expect(wrongSide.sizing.stopSource).toBe("ATR_1_5X")
    expect(wrongSide.sizing.stopPrice).toBe(1955)
    const noDir = buildDeskSizing({ ...base, direction: null })
    if (!noDir.ok) throw new Error(noDir.reason)
    expect(noDir.sizing.stopPrice).toBeNull()
    expect(noDir.sizing.units).toBeCloseTo(50 / 45, 4)
  })

  test("FX: USDJPY and GBPJPY convert JPY risk to USD", () => {
    const usdjpy = buildDeskSizing({
      ...base, deskId: "USDJPY", group: "FX", price: 150, direction: "SHORT", invalidationLevel: 151.5, sizeScalar: 1
    })
    if (!usdjpy.ok) throw new Error(usdjpy.reason)
    expect(usdjpy.sizing.sizeUnit).toBe("base_ccy")
    expect(usdjpy.sizing.units).toBeCloseTo(100 / (1.5 / 150), 0)
    expect(usdjpy.sizing.lotSize).toBe(100_000)
    const gbpjpy = buildDeskSizing({
      ...base, deskId: "GBPJPY", group: "FX_CROSS", price: 190, direction: "LONG", invalidationLevel: 189,
      sizeScalar: 1, spotPrices: { USDJPY: 150 }
    })
    if (!gbpjpy.ok) throw new Error(gbpjpy.reason)
    expect(gbpjpy.sizing.units).toBeCloseTo(100 / (1 / 150), 0)
  })

  test("indices size in USD per point", () => {
    const res = buildDeskSizing({
      ...base, deskId: "US500", group: "INDICES", price: 7000, invalidationLevel: 6950, sizeScalar: 1
    })
    if (!res.ok) throw new Error(res.reason)
    expect(res.sizing.sizeUnit).toBe("usd_per_point")
    expect(res.sizing.units).toBe(2)
    expect(res.sizing.lots).toBeNull()
  })

  test("unavailable reasons", () => {
    expect(buildDeskSizing({ ...base, price: null })).toEqual({ ok: false, reason: "NO_PRICE" })
    expect(buildDeskSizing({ ...base, equityUsd: null })).toEqual({ ok: false, reason: "NO_EQUITY" })
    expect(buildDeskSizing({ ...base, riskPct: 0 })).toEqual({ ok: false, reason: "NO_EQUITY" })
    expect(buildDeskSizing({ ...base, sizeScalar: 0 })).toEqual({ ok: false, reason: "SIZE_ZERO" })
    expect(buildDeskSizing({ ...base, invalidationLevel: null, atr14: null })).toEqual({ ok: false, reason: "NO_STOP" })
  })
})

describe("desk ledger", () => {
  const snap = (overrides: Partial<TradeDeskSnapshot> = {}): TradeDeskSnapshot => ({
    ...buildDeskTradeSnapshot({
      deskId: "XAUUSD",
      capturedAt: new Date("2026-12-16T03:00:00Z"),
      live: makeLive({ changeSigma: 0.4, rangeBucket: "p20-50" }),
      verdict: null,
      swing: null,
      riskGate: "FULL",
      minutesToNextEvent: 30
    }),
    ...overrides
  })

  test("snapshot builder marks server facts without a tone", () => {
    const s = snap()
    expect(s.source).toBe("SERVER_TAPE")
    expect(s.tone).toBeNull()
    expect(s.rangeBucket).toBe("p20-50")
  })

  test("aggregates by tone, stretch, range and event with CIs", () => {
    const rows: DeskLedgerRow[] = [
      { r: 2, direction: "long", snapshot: snap({ tone: "GO", changeSigma: 1.8 }) },
      { r: -1, direction: "long", snapshot: snap({ tone: "GO", changeSigma: -1.6 }) },
      { r: 1, direction: "short", snapshot: snap({ tone: "CAUTION", changeSigma: -2, minutesToNextEvent: 500 }) },
      { r: -1, direction: "long", snapshot: null }
    ]
    const out = aggregateDeskLedger(rows, new Date("2026-12-16T00:00:00Z"))
    expect(out.totalClosed).toBe(4)
    expect(out.withSnapshot).toBe(3)
    const go = out.byTone.find((c) => c.key === "GO")!
    expect(go.n).toBe(2)
    expect(go.avgR).toBe(0.5)
    expect(go.winRate).toBe(0.5)
    expect(go.winRateLo).toBeGreaterThan(0)
    expect(go.avgRLo).not.toBeNull()
    const caution = out.byTone.find((c) => c.key === "CAUTION")!
    expect(caution.avgRLo).toBeNull()
    expect(out.byTone.find((c) => c.key === "UNKNOWN")!.n).toBe(1)
    expect(out.byStretch.find((c) => c.key === "STRETCHED_WITH")!.n).toBe(2)
    expect(out.byStretch.find((c) => c.key === "STRETCHED_AGAINST")!.n).toBe(1)
    expect(out.byEventProximity.find((c) => c.key === "WITHIN_60M")!.n).toBe(2)
    expect(out.byEventProximity.find((c) => c.key === "CLEAR")!.n).toBe(1)
    expect(out.byRangeBucket.find((c) => c.key === "p20-50")!.n).toBe(3)
    expect(out.minNForInference).toBe(20)
  })
})

describe("buildDeskCardVerdict tiers and reasons", () => {
  test("GO when live, swing, and gate are clean", () => {
    const result = buildDeskCardVerdict(makeVerdictInput())
    expect(result.tone).toBe("GO")
    expect(result.alignment).toBe("INSIDE_NOISE")
    expect(result.reasons).toEqual([])
    expect(result.sizeScalar).toBe(0.5)
    expect(result.plan).toEqual({
      id: "Bias LONG 5-20D · entry dekat 2.345,6 · batal di bawah 2.310 · ukuran 0,5×",
      en: "Bias LONG 5-20D · entry near 2,345.6 · cancel below 2,310 · size 0.5×"
    })
  })

  test("OFF when live is missing, market closed, stale, or has no anchor", () => {
    expect(buildDeskCardVerdict(makeVerdictInput({ live: null })).tone).toBe("OFF")
    expect(buildDeskCardVerdict(makeVerdictInput({ live: null })).sizeScalar).toBe(0)

    const closed = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ marketOpen: false, status: ["MARKET_CLOSED"] }) })
    )
    expect(closed.tone).toBe("OFF")
    expect(closed.reasons.some((r) => r.code === "MARKET_CLOSED")).toBe(true)
    expect(closed.sizeScalar).toBe(0)

    const stale = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ status: ["STALE"] }) })
    )
    expect(stale.tone).toBe("OFF")
    expect(stale.reasons.some((r) => r.code === "STALE")).toBe(true)

    const noAnchor = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ anchorSource: null }) })
    )
    expect(noAnchor.tone).toBe("OFF")
    expect(noAnchor.reasons.some((r) => r.code === "NO_ANCHOR")).toBe(true)
  })

  test("STOP on risk LOCKOUT, swing veto, and EVENT_LOCK window edges", () => {
    const lockout = buildDeskCardVerdict(
      makeVerdictInput({ riskGate: "LOCKOUT", riskScalar: 0 })
    )
    expect(lockout.tone).toBe("STOP")
    expect(lockout.reasons.map((r) => r.code)).toContain("RISK_LOCKOUT")
    expect(lockout.sizeScalar).toBe(0)

    const vetoedSwing = toDeskSwingView({
      symbol: "XAUUSD",
      bucket: "FLAT_VETOED",
      direction: "FLAT",
      score20d: 10,
      maxRiskScalar: 0,
      ruleFired: "HARD_VETO",
      horizon: "FLAT",
      entryTrigger: null,
      invalidationLevel: null,
      invalidationReason: null,
      fairValueZ: null,
      stretch20Atr: null,
      impliedEventMovePct: null,
      vetoActive: true
    } satisfies DailyActionSheetItem)
    expect(vetoedSwing).toEqual({
      bucket: "FLAT_VETOED",
      direction: "FLAT",
      horizon: "FLAT",
      maxRiskScalar: 0,
      entryTrigger: null,
      invalidationLevel: null,
      vetoActive: true
    })
    const veto = buildDeskCardVerdict(makeVerdictInput({ swing: vetoedSwing }))
    expect(veto.tone).toBe("STOP")
    expect(veto.reasons.map((r) => r.code)).toContain("SWING_VETO")
    expect(veto.sizeScalar).toBe(0)
    expect(veto.plan).toBeNull()

    const fiveBefore = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "CPI", impact: "High", minutesUntil: 5 }
      })
    )
    expect(fiveBefore.tone).toBe("STOP")
    expect(fiveBefore.reasons.map((r) => r.code)).toContain("EVENT_LOCK")

    const fifteenAfter = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "CPI", impact: "High", minutesUntil: -15 }
      })
    )
    expect(fifteenAfter.tone).toBe("STOP")
    expect(fifteenAfter.reasons.map((r) => r.code)).toContain("EVENT_LOCK")

    const sixteenAfter = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "CPI", impact: "High", minutesUntil: -16 }
      })
    )
    expect(sixteenAfter.tone).toBe("GO")

    const sixBefore = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "CPI", impact: "High", minutesUntil: 6 }
      })
    )
    expect(sixBefore.tone).toBe("CAUTION")
    expect(sixBefore.reasons.map((r) => r.code)).toContain("EVENT_HIGH_SOON")
  })

  test("CAUTION tiers: event soon, range extended, chase, counter-move, gate half, no swing", () => {
    const high60 = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "NFP", impact: "High", minutesUntil: 60 }
      })
    )
    expect(high60.tone).toBe("CAUTION")
    expect(high60.reasons.map((r) => r.code)).toEqual(["EVENT_HIGH_SOON"])

    const medium15 = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "Retail Sales", impact: "Medium", minutesUntil: 15 }
      })
    )
    expect(medium15.tone).toBe("CAUTION")
    expect(medium15.reasons.map((r) => r.code)).toEqual(["EVENT_MEDIUM_SOON"])

    const medium16 = buildDeskCardVerdict(
      makeVerdictInput({
        nextEvent: { title: "Retail Sales", impact: "Medium", minutesUntil: 16 }
      })
    )
    expect(medium16.tone).toBe("GO")

    const rangeExt = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ rangeBucket: "p80-95" }) })
    )
    expect(rangeExt.tone).toBe("CAUTION")
    expect(rangeExt.reasons.map((r) => r.code)).toEqual(["RANGE_EXTENDED"])

    const chase = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ changeSigma: 1.5 }) })
    )
    expect(chase.tone).toBe("CAUTION")
    expect(chase.alignment).toBe("WITH_SWING")
    expect(chase.reasons.map((r) => r.code)).toEqual(["CHASE"])

    const shortChase = buildDeskCardVerdict(
      makeVerdictInput({
        swing: makeSwing({ bucket: "TOP_SHORTS", direction: "SHORT" }),
        live: makeLive({ changeSigma: -1.6 })
      })
    )
    expect(shortChase.tone).toBe("CAUTION")
    expect(shortChase.alignment).toBe("WITH_SWING")
    expect(shortChase.reasons.map((r) => r.code)).toEqual(["CHASE"])

    const counter = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ changeSigma: -0.6 }) })
    )
    expect(counter.tone).toBe("CAUTION")
    expect(counter.alignment).toBe("AGAINST_SWING")
    expect(counter.reasons[0]?.code).toBe("COUNTER_MOVE")
    expect(counter.reasons[0]?.id).toContain("melawan bias swing")

    const deadband = buildDeskCardVerdict(
      makeVerdictInput({ live: makeLive({ changeSigma: 0.49 }) })
    )
    expect(deadband.tone).toBe("GO")
    expect(deadband.alignment).toBe("INSIDE_NOISE")

    const waitPullback = buildDeskCardVerdict(
      makeVerdictInput({
        swing: makeSwing({ bucket: "WAIT_PULLBACK" }),
        live: makeLive({ changeSigma: -0.7 })
      })
    )
    expect(waitPullback.tone).toBe("CAUTION")
    expect(waitPullback.alignment).toBe("AGAINST_SWING")
    expect(waitPullback.reasons[0]?.code).toBe("COUNTER_MOVE")
    expect(waitPullback.reasons[0]?.id).toContain("zona pullback")
    expect(waitPullback.reasons[0]?.en).toContain("pullback")

    const halfGate = buildDeskCardVerdict(
      makeVerdictInput({ riskGate: "HALF_SIZE", riskScalar: 0.5 })
    )
    expect(halfGate.tone).toBe("CAUTION")
    expect(halfGate.reasons.map((r) => r.code)).toEqual(["GATE_HALF"])
    expect(halfGate.sizeScalar).toBe(0.25)

    const noSwing = buildDeskCardVerdict(makeVerdictInput({ swing: null }))
    expect(noSwing.tone).toBe("CAUTION")
    expect(noSwing.alignment).toBe("NO_SWING")
    expect(noSwing.reasons.map((r) => r.code)).toEqual(["NO_SWING"])
    expect(noSwing.sizeScalar).toBeNull()
    expect(noSwing.plan).toBeNull()

    const flatSwing = buildDeskCardVerdict(
      makeVerdictInput({
        swing: makeSwing({ bucket: "FLAT", direction: "FLAT", vetoActive: false })
      })
    )
    expect(flatSwing.tone).toBe("CAUTION")
    expect(flatSwing.alignment).toBe("FLAT")
    expect(flatSwing.reasons.map((r) => r.code)).toEqual(["NO_SWING"])
  })

  test("STOP includes lower-tier cautions in reasons", () => {
    const stopWithCaution = buildDeskCardVerdict(
      makeVerdictInput({
        riskGate: "LOCKOUT",
        riskScalar: 0,
        live: makeLive({ rangeBucket: ">p95" })
      })
    )
    expect(stopWithCaution.tone).toBe("STOP")
    const codes = stopWithCaution.reasons.map((r) => r.code)
    expect(codes).toContain("RISK_LOCKOUT")
    expect(codes).toContain("RANGE_EXTENDED")
    expect(stopWithCaution.sizeScalar).toBe(0)
  })

  test("sizeScalar uses maxRiskScalar times riskScalar", () => {
    const res = buildDeskCardVerdict(
      makeVerdictInput({
        swing: makeSwing({ maxRiskScalar: 0.75 }),
        riskScalar: 0.5
      })
    )
    expect(res.sizeScalar).toBe(0.375)
  })

  test("toDeskSwingView normalizes direction strings and veto flags", () => {
    const item = {
      symbol: "US100",
      bucket: "TOP_SHORTS",
      direction: "short",
      score20d: -40,
      maxRiskScalar: 1,
      ruleFired: "FULL_CONFLUENCE",
      horizon: "1-5D",
      entryTrigger: 21000,
      invalidationLevel: 21500,
      invalidationReason: null,
      fairValueZ: null,
      stretch20Atr: null,
      impliedEventMovePct: null
    } as unknown as DailyActionSheetItem
    const view = toDeskSwingView(item)
    expect(view.direction).toBe("SHORT")
    expect(view.vetoActive).toBe(false)
    expect(view.maxRiskScalar).toBe(1)
  })
})

describe("journal risk inputs", () => {
  const now = new Date("2026-12-15T04:30:00.000Z")

  test("computes realized sum, trailing loss streak, peak path, and NY17 day cut", () => {
    const trades: DeskJournalTrade[] = [
      {
        symbol: "XAUUSD",
        direction: "long",
        entryPrice: 2300,
        stopLoss: 2290,
        initialStopLoss: 2290,
        exitPrice: 2320,
        rMultiple: 2,
        riskAmount: 100,
        netPnl: 200,
        openedAt: "2026-12-14T23:00:00.000Z",
        closedAt: "2026-12-15T01:00:00.000Z"
      },
      {
        symbol: "EURUSD",
        direction: "short",
        entryPrice: 1.1,
        stopLoss: 1.105,
        initialStopLoss: 1.105,
        exitPrice: 1.108,
        rMultiple: -1,
        riskAmount: 100,
        netPnl: -100,
        openedAt: "2026-12-15T01:00:00.000Z",
        closedAt: "2026-12-15T02:00:00.000Z"
      },
      {
        symbol: "US100",
        direction: "long",
        entryPrice: 20000,
        stopLoss: 19900,
        initialStopLoss: 19900,
        exitPrice: 19900,
        rMultiple: null,
        riskAmount: null,
        netPnl: null,
        openedAt: "2026-12-15T02:00:00.000Z",
        closedAt: "2026-12-15T03:00:00.000Z"
      },
      {
        symbol: "US30",
        direction: "long",
        entryPrice: 40000,
        stopLoss: 39800,
        initialStopLoss: 39800,
        exitPrice: 39600,
        rMultiple: null,
        riskAmount: null,
        netPnl: null,
        openedAt: "2026-12-14T20:00:00.000Z",
        closedAt: "2026-12-14T21:30:00.000Z"
      },
      {
        symbol: "GBPUSD",
        direction: "long",
        entryPrice: 1.25,
        stopLoss: 1.24,
        initialStopLoss: 1.24,
        exitPrice: 1.27,
        rMultiple: 5,
        riskAmount: 100,
        netPnl: 500,
        openedAt: "2026-12-14T10:00:00.000Z",
        closedAt: "2026-12-14T21:00:00.000Z"
      }
    ]
    const result = buildJournalRiskInputs(trades, {}, now)
    expect(result.meta.tradingDayStartUtc).toBe("2026-12-14T22:00:00.000Z")
    expect(result.meta.closedToday).toBe(3)
    expect(result.meta.correlationSource).toBe("DEFAULT")
    expect(result.input.realizedRToday).toBeCloseTo(0, 4)
    expect(result.input.consecutiveLosses).toBe(2)
    expect(result.input.peakRToday).toBe(2)
    expect(result.input.unrealizedMtmR).toBe(0)
    expect(result.input.openLegs).toEqual([])
  })

  test("marks unpriced open trades and computes MTM from live desk prices", () => {
    const trades: DeskJournalTrade[] = [
      {
        symbol: "NAS100",
        direction: "long",
        entryPrice: 20000,
        stopLoss: 19900,
        initialStopLoss: 19900,
        exitPrice: null,
        rMultiple: null,
        riskAmount: null,
        netPnl: null,
        openedAt: "2026-12-15T02:00:00.000Z",
        closedAt: null
      },
      {
        symbol: "GOLD",
        direction: "short",
        entryPrice: 2350,
        stopLoss: 2360,
        initialStopLoss: 2360,
        exitPrice: null,
        rMultiple: null,
        riskAmount: null,
        netPnl: null,
        openedAt: "2026-12-15T02:00:00.000Z",
        closedAt: null
      },
      {
        symbol: "EUR/USD",
        direction: "long",
        entryPrice: 1.1,
        stopLoss: 1.095,
        initialStopLoss: 1.095,
        exitPrice: null,
        rMultiple: null,
        riskAmount: null,
        netPnl: null,
        openedAt: "2026-12-15T02:00:00.000Z",
        closedAt: null
      }
    ]
    const result = buildJournalRiskInputs(
      trades,
      { US100: 20300, XAUUSD: 2340 },
      now
    )
    expect(result.meta.openCount).toBe(3)
    expect(result.meta.unpricedOpen).toEqual(["EUR/USD"])
    expect(result.input.unrealizedMtmR).toBeCloseTo(4, 4)
    expect(result.input.openLegs).toEqual([
      { symbol: "US100", direction: "LONG", liveStopRiskR: 1 },
      { symbol: "XAUUSD", direction: "SHORT", liveStopRiskR: 1 },
      { symbol: "EURUSD", direction: "LONG", liveStopRiskR: 1 }
    ])
  })

  test("liveStopRiskR handles trailed stops, profit-side stops, and missing initial stop", () => {
    const base = {
      direction: "long",
      entryPrice: 100,
      exitPrice: null,
      rMultiple: null,
      riskAmount: null,
      netPnl: null,
      openedAt: "2026-12-15T02:00:00.000Z",
      closedAt: null
    }
    const result = buildJournalRiskInputs(
      [
        {
          ...base,
          symbol: "XAUUSD",
          stopLoss: 98,
          initialStopLoss: 96
        },
        {
          ...base,
          symbol: "XAGUSD",
          stopLoss: 104,
          initialStopLoss: 96
        },
        {
          ...base,
          symbol: "US500",
          stopLoss: 97,
          initialStopLoss: null
        },
        {
          ...base,
          symbol: "US100",
          stopLoss: 102,
          initialStopLoss: null
        }
      ],
      {},
      now
    )
    expect(result.input.openLegs).toEqual([
      { symbol: "XAUUSD", direction: "LONG", liveStopRiskR: 0.5 },
      { symbol: "XAGUSD", direction: "LONG", liveStopRiskR: 0 },
      { symbol: "US500", direction: "LONG", liveStopRiskR: 1 },
      { symbol: "US100", direction: "LONG", liveStopRiskR: 0 }
    ])
  })

  test("normalizeJournalSymbolToDeskId maps aliases and strips suffixes", () => {
    expect(normalizeJournalSymbolToDeskId("NAS100")).toBe("US100")
    expect(normalizeJournalSymbolToDeskId("USTEC")).toBe("US100")
    expect(normalizeJournalSymbolToDeskId("NQ1!")).toBe("US100")
    expect(normalizeJournalSymbolToDeskId("SPX500")).toBe("US500")
    expect(normalizeJournalSymbolToDeskId("ES=F")).toBe("US500")
    expect(normalizeJournalSymbolToDeskId("DJI")).toBe("US30")
    expect(normalizeJournalSymbolToDeskId("YM1")).toBe("US30")
    expect(normalizeJournalSymbolToDeskId("XAUUSD.r")).toBe("XAUUSD")
    expect(normalizeJournalSymbolToDeskId("XAG")).toBe("XAGUSD")
    expect(normalizeJournalSymbolToDeskId("BTC/USDT")).toBe("BTCUSD")
    expect(normalizeJournalSymbolToDeskId("ETHUSDT")).toBe("ETHUSD")
    expect(normalizeJournalSymbolToDeskId("gbp/usd")).toBe("GBPUSD")
    expect(normalizeJournalSymbolToDeskId("NQm")).toBe("US100")
    expect(normalizeJournalSymbolToDeskId("XPTUSD")).toBe("XPTUSD")
  })
})

describe("WAIT_PULLBACK entry distance", () => {
  test("cautions until price reaches the swing entry area", () => {
    const far = buildDeskCardVerdict(
      makeVerdictInput({ swing: makeSwing({ bucket: "WAIT_PULLBACK", entryTrigger: 2300 }) })
    )
    expect(far.tone).toBe("CAUTION")
    const reason = far.reasons.find((r) => r.code === "WAIT_ENTRY")
    expect(reason?.id).toContain("2.300")
    expect(reason?.id).toContain("1,65σ")
    const near = buildDeskCardVerdict(
      makeVerdictInput({
        live: makeLive({ price: 2302 }),
        swing: makeSwing({ bucket: "WAIT_PULLBACK", entryTrigger: 2300 })
      })
    )
    expect(near.reasons.map((r) => r.code)).not.toContain("WAIT_ENTRY")
    const shortFar = buildDeskCardVerdict(
      makeVerdictInput({
        live: makeLive({ price: 2300, changeSigma: -0.2 }),
        swing: makeSwing({ bucket: "WAIT_PULLBACK", direction: "SHORT", entryTrigger: 2345.6 })
      })
    )
    expect(shortFar.reasons.map((r) => r.code)).toContain("WAIT_ENTRY")
  })
})
