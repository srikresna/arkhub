import { describe, expect, test } from "bun:test"
import {
  computeActualStatus,
  enrichEventsWithActuals,
  extractEventHistorySeries,
  formatActualValue,
  type ActualReleaseCandidate,
  type NormalizedEconomicEvent
} from "./news"

function makeEvent(overrides: Partial<NormalizedEconomicEvent>): NormalizedEconomicEvent {
  return {
    id: overrides.id ?? "ev_1",
    title: overrides.title ?? "CPI m/m",
    country: overrides.country ?? "USD",
    dateIso: overrides.dateIso ?? "2026-12-10T13:30:00.000Z",
    timestampMs: overrides.timestampMs ?? Date.parse("2026-12-10T13:30:00.000Z"),
    impact: overrides.impact ?? "High",
    actual: overrides.actual ?? null,
    actualStatus: overrides.actualStatus ?? null,
    forecast: overrides.forecast ?? "0.3%",
    previous: overrides.previous ?? "0.2%"
  }
}

describe("economic calendar actual enrichment", () => {
  test("disambiguates Core CPI m/m, CPI m/m, CPI y/y, and Unemployment Claims at identical timestamp", () => {
    const ts = Date.parse("2026-12-10T13:30:00.000Z")
    const events: NormalizedEconomicEvent[] = [
      makeEvent({
        id: "core_cpi_m",
        title: "Core CPI m/m",
        timestampMs: ts,
        forecast: "0.3%",
        previous: "0.3%"
      }),
      makeEvent({
        id: "cpi_m",
        title: "CPI m/m",
        timestampMs: ts,
        forecast: "0.2%",
        previous: "0.2%"
      }),
      makeEvent({
        id: "cpi_y",
        title: "CPI y/y",
        timestampMs: ts,
        forecast: "2.7%",
        previous: "2.6%"
      }),
      makeEvent({
        id: "claims",
        title: "Unemployment Claims",
        timestampMs: ts,
        forecast: "220K",
        previous: "224K"
      })
    ]

    const candidates: ActualReleaseCandidate[] = [
      {
        title: "Core Inflation Rate MoM",
        indicator: "Core CPI MM",
        currency: "USD",
        country: "US",
        timestampMs: ts,
        actual: 0.4,
        forecast: 0.3,
        previous: 0.3,
        unit: "%"
      },
      {
        title: "Inflation Rate MoM",
        indicator: "CPI MM",
        currency: "USD",
        country: "US",
        timestampMs: ts,
        actual: 0.2,
        forecast: 0.2,
        previous: 0.2,
        unit: "%"
      },
      {
        title: "Inflation Rate YoY",
        indicator: "CPI YY",
        currency: "USD",
        country: "US",
        timestampMs: ts,
        actual: 2.9,
        forecast: 2.7,
        previous: 2.6,
        unit: "%"
      },
      {
        title: "Initial Jobless Claims",
        indicator: "Jobless Claims",
        currency: "USD",
        country: "US",
        timestampMs: ts,
        actual: 210,
        forecast: 220,
        previous: 224,
        scale: "K"
      }
    ]

    const enriched = enrichEventsWithActuals(events, candidates)
    const byId = new Map(enriched.map((e) => [e.id, e]))

    expect(byId.get("core_cpi_m")?.actual).toBe("0.4%")
    expect(byId.get("core_cpi_m")?.actualStatus).toBe("better")

    expect(byId.get("cpi_m")?.actual).toBe("0.2%")
    expect(byId.get("cpi_m")?.actualStatus).toBe("inline")

    expect(byId.get("cpi_y")?.actual).toBe("2.9%")
    expect(byId.get("cpi_y")?.actualStatus).toBe("better")

    expect(byId.get("claims")?.actual).toBe("210K")
    expect(byId.get("claims")?.actualStatus).toBe("better")
  })

  test("never cross-matches headline vs core or m/m vs y/y when only one candidate exists", () => {
    const ts = Date.parse("2026-12-10T13:30:00.000Z")
    const events = [
      makeEvent({ id: "cpi_m", title: "CPI m/m", timestampMs: ts, forecast: "0.2%", previous: "0.2%" }),
      makeEvent({ id: "core_cpi_m", title: "Core CPI m/m", timestampMs: ts, forecast: "0.3%", previous: "0.3%" })
    ]
    const candidates: ActualReleaseCandidate[] = [
      {
        title: "Inflation Rate YoY",
        currency: "USD",
        timestampMs: ts,
        actual: 2.8,
        forecast: 2.7,
        previous: 2.6,
        unit: "%"
      }
    ]

    const enriched = enrichEventsWithActuals(events, candidates)
    expect(enriched[0].actual).toBeNull()
    expect(enriched[1].actual).toBeNull()
  })

  test("maps European country codes (DE/FR/IT/ES) to EUR and formats currency/scale units", () => {
    const ts = Date.parse("2026-12-09T07:00:00.000Z")
    const events = [
      makeEvent({
        id: "de_cpi",
        title: "German Final CPI m/m",
        country: "EUR",
        timestampMs: ts,
        forecast: "-0.2%",
        previous: "-0.2%"
      }),
      makeEvent({
        id: "cn_trade",
        title: "Trade Balance",
        country: "CNY",
        timestampMs: ts,
        forecast: "$122B",
        previous: "$105.28B"
      })
    ]
    const candidates: ActualReleaseCandidate[] = [
      {
        title: "Inflation Rate MoM Final",
        country: "DE",
        timestampMs: ts,
        actual: -0.2,
        forecast: -0.2,
        previous: -0.2,
        unit: "%"
      },
      {
        title: "Balance of Trade",
        country: "CN",
        currency: "CNY",
        timestampMs: ts,
        actual: 117.54,
        forecast: 122,
        previous: 105.28,
        unit: "$",
        scale: "B"
      }
    ]

    const enriched = enrichEventsWithActuals(events, candidates)
    expect(enriched[0].actual).toBe("-0.2%")
    expect(enriched[0].actualStatus).toBe("inline")
    expect(enriched[1].actual).toBe("$117.54B")
    expect(enriched[1].actualStatus).toBe("worse")
  })

  test("infers unit suffix from reference forecast/previous when candidate lacks unit metadata", () => {
    expect(formatActualValue(4.85, null, null, "4.85%")).toBe("4.85%")
    expect(formatActualValue(215, null, null, "220K")).toBe("215K")
    expect(formatActualValue(117.54, "$", "B", null)).toBe("$117.54B")
    expect(formatActualValue(-19, null, null, "-15")).toBe("-19")
  })

  test("evaluates inverse polarity for unemployment and claims indicators", () => {
    expect(computeActualStatus("Unemployment Rate", "4.0%", "4.2%")).toBe("better")
    expect(computeActualStatus("Unemployment Rate", "4.4%", "4.2%")).toBe("worse")
    expect(computeActualStatus("Non-Farm Employment Change", "240K", "190K")).toBe("better")
    expect(computeActualStatus("Non-Farm Employment Change", "140K", "190K")).toBe("worse")
    expect(computeActualStatus("RBA Cash Rate", "4.85%", "4.85%")).toBe("inline")
  })

  test("extracts deduplicated historical series, surprise stats, and metadata for CPI MoM", () => {
    const rawRows = [
      {
        title: "Inflation Rate MoM",
        indicator: "CPI MM",
        comment: "Measures month-over-month change in consumer prices.",
        category: "infl",
        period: "Sep. 2026",
        source: "U.S. Bureau of Labor Statistics",
        source_url: "https://www.bls.gov/",
        country: "US",
        currency: "USD",
        date: "2026-10-14T12:30:00.000Z",
        actual: 0.4,
        forecast: 0.3,
        previous: 0.2,
        unit: "%"
      },
      {
        title: "Inflation Rate MoM",
        indicator: "CPI MM NSA",
        country: "US",
        currency: "USD",
        date: "2026-10-14T12:30:00.000Z",
        actual: 0.55,
        forecast: null,
        previous: 0.31,
        unit: "%"
      },
      {
        title: "Inflation Rate MoM",
        indicator: "CPI MM",
        comment: "Measures month-over-month change in consumer prices.",
        category: "infl",
        period: "Oct. 2026",
        source: "U.S. Bureau of Labor Statistics",
        source_url: "https://www.bls.gov/",
        country: "US",
        currency: "USD",
        date: "2026-11-10T13:30:00.000Z",
        actual: 0.2,
        forecast: 0.3,
        previous: 0.4,
        unit: "%"
      },
      {
        title: "Core Inflation Rate MoM",
        indicator: "Core CPI MM",
        country: "US",
        currency: "USD",
        date: "2026-11-10T13:30:00.000Z",
        actual: 0.3,
        forecast: 0.3,
        previous: 0.3,
        unit: "%"
      }
    ]

    const result = extractEventHistorySeries(
      {
        title: "CPI m/m",
        country: "USD",
        forecast: "0.3%",
        previous: "0.2%"
      },
      rawRows
    )

    expect(result.matchedTitle).toBe("Inflation Rate MoM")
    expect(result.category).toBe("Inflation & Prices")
    expect(result.source).toBe("U.S. Bureau of Labor Statistics")
    expect(result.invertedPolarity).toBe(false)
    expect(result.points.length).toBe(2)
    expect(result.points[0].actual).toBe(0.4)
    expect(result.points[0].status).toBe("better")
    expect(result.points[1].actual).toBe(0.2)
    expect(result.points[1].status).toBe("worse")
    expect(result.stats.beatCount).toBe(1)
    expect(result.stats.missCount).toBe(1)
    expect(result.stats.minActualFormatted).toBe("0.2%")
    expect(result.stats.maxActualFormatted).toBe("0.4%")
  })
})
