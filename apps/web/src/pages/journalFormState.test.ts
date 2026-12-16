import { describe, expect, test } from "bun:test"
import type { TradeChartRecord, TradeRecord } from "../lib/api/types"
import {
  buildJournalTradePayload,
  createInitialJournalFormDraft,
  datetimeLocalToIso,
  hydrateJournalFormFromTrade,
  isoToDatetimeLocal,
  mergeSetupTags,
  removeSetupTag
} from "./journalFormState"

function makeExistingTrade(overrides: Partial<TradeRecord> = {}): TradeRecord {
  return {
    id: "trade-1",
    userId: "user-1",
    assetClass: "indices",
    symbol: "NQ1!",
    direction: "long",
    entryPrice: 21450.5,
    stopLoss: 21410,
    takeProfit: 21550,
    exitPrice: 21530,
    riskAmount: 250,
    netPnl: 480,
    fees: 6.4,
    rMultiple: 1.92,
    positionSize: 1,
    sizeUnit: "contracts",
    contractMultiplier: 20,
    notionalValue: 429010,
    riskPercent: 1,
    accountEquityAtEntry: 25000,
    initialStopLoss: 21410,
    currency: "USD",
    openedAt: "2026-12-10T14:30:00.000Z",
    closedAt: "2026-12-10T15:45:00.000Z",
    setupTags: ["ny_am", "silver_bullet"],
    emotion: null,
    notes: "Legacy note",
    metadata: {
      market: "indices",
      bias: "Bullish DOL",
      narrative: "London sweep into NY AM displacement",
      confluence: "FVG + SMT",
      executionPsychology: "Calm",
      postExecutionNotes: "Followed plan",
      planAdherence: "no_plan"
    },
    reviewStatus: "private",
    submittedAt: null,
    ...overrides
  }
}

describe("journalFormState", () => {
  test("editing an existing trade preserves setupTags, fees, openedAt, and closedAt without data loss", () => {
    const existing = makeExistingTrade()
    const existingCharts: TradeChartRecord[] = []
    const hydrated = hydrateJournalFormFromTrade(existing, existingCharts)

    expect(hydrated.setupTags).toEqual(["ny_am", "silver_bullet"])
    expect(hydrated.execution.fees).toBe("6.4")
    expect(hydrated.execution.openedAt).toBe(isoToDatetimeLocal("2026-12-10T14:30:00.000Z"))
    expect(hydrated.execution.closedAt).toBe(isoToDatetimeLocal("2026-12-10T15:45:00.000Z"))

    const built = buildJournalTradePayload(hydrated, {
      submitForReview: false,
      hadClosedAt: Boolean(existing.closedAt)
    })
    expect(built.ok).toBe(true)
    if (!built.ok) return

    expect(built.payload.setupTags).toEqual(["ny_am", "silver_bullet"])
    expect(built.payload.fees).toBe(6.4)
    expect(built.payload.openedAt).toBe("2026-12-10T14:30:00.000Z")
    expect(built.payload.closedAt).toBe("2026-12-10T15:45:00.000Z")
  })

  test("setup tag helpers merge comma-separated tags cleanly, deduplicate case-insensitively, and remove tags", () => {
    const merged = mergeSetupTags(["ny_am", "silver_bullet"], "ict_2022, NY_AM, breaker_block , ")
    expect(merged).toEqual(["ny_am", "silver_bullet", "ict_2022", "breaker_block"])

    const afterRemove = removeSetupTag(merged, "silver_bullet")
    expect(afterRemove).toEqual(["ny_am", "ict_2022", "breaker_block"])
  })

  test("buildJournalTradePayload flushes pendingTagInput and serializes back-logged timestamps and fees", () => {
    const draft = createInitialJournalFormDraft({ symbol: "xauusd" })
    const openedLocal = "2026-12-08T13:15"
    const closedLocal = "2026-12-08T16:40"
    const expectedOpened = datetimeLocalToIso(openedLocal)
    const expectedClosed = datetimeLocalToIso(closedLocal)
    expect(expectedOpened.ok).toBe(true)
    expect(expectedClosed.ok).toBe(true)

    const built = buildJournalTradePayload(
      {
        ...draft,
        assetClass: "commodities",
        symbol: " xauusd ",
        direction: "short",
        rMultiple: "2.25",
        netPnl: "540.5",
        setupTags: ["london_kz"],
        execution: {
          ...draft.execution,
          entryPrice: "2655.5",
          fees: "12.75",
          openedAt: openedLocal,
          closedAt: closedLocal
        }
      },
      {
        submitForReview: true,
        pendingTagInput: "judas_swing, fvg"
      }
    )

    expect(built.ok).toBe(true)
    if (!built.ok) return

    expect(built.payload.symbol).toBe("XAUUSD")
    expect(built.payload.setupTags).toEqual(["london_kz", "judas_swing", "fvg"])
    expect(built.payload.fees).toBe(12.75)
    expect(built.payload.openedAt).toBe(expectedOpened.ok ? expectedOpened.iso : null)
    expect(built.payload.closedAt).toBe(expectedClosed.ok ? expectedClosed.iso : null)
    expect(built.payload.submitForReview).toBe(true)
  })

  test("omits openedAt and closedAt when blank on new trade, and sends closedAt null when explicitly cleared on edit", () => {
    const newDraft = createInitialJournalFormDraft({ symbol: "ES1!" })
    const newBuilt = buildJournalTradePayload(
      {
        ...newDraft,
        rMultiple: "1.5"
      },
      { submitForReview: false }
    )
    expect(newBuilt.ok).toBe(true)
    if (newBuilt.ok) {
      expect(newBuilt.payload.openedAt).toBeUndefined()
      expect(newBuilt.payload.closedAt).toBeUndefined()
      expect(newBuilt.payload.fees).toBeNull()
    }

    const existing = makeExistingTrade()
    const hydrated = hydrateJournalFormFromTrade(existing, [])
    const clearedClosedBuilt = buildJournalTradePayload(
      {
        ...hydrated,
        execution: {
          ...hydrated.execution,
          closedAt: ""
        }
      },
      { submitForReview: false, hadClosedAt: true }
    )
    expect(clearedClosedBuilt.ok).toBe(true)
    if (clearedClosedBuilt.ok) {
      expect(clearedClosedBuilt.payload.closedAt).toBeNull()
    }
  })

  test("rejects missing symbol, invalid fees number, and malformed timestamps", () => {
    const draft = createInitialJournalFormDraft()
    expect(buildJournalTradePayload(draft, { submitForReview: false })).toEqual({
      ok: false,
      errorKey: "symbol_required"
    })

    const badFees = buildJournalTradePayload(
      {
        ...draft,
        symbol: "NQ1!",
        execution: { ...draft.execution, fees: "abc" }
      },
      { submitForReview: false }
    )
    expect(badFees).toEqual({ ok: false, errorKey: "invalid_number" })

    const badDate = buildJournalTradePayload(
      {
        ...draft,
        symbol: "NQ1!",
        execution: { ...draft.execution, openedAt: "not-a-date" }
      },
      { submitForReview: false }
    )
    expect(badDate).toEqual({ ok: false, errorKey: "invalid_date" })
  })
})
