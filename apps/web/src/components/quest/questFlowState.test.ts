import { describe, expect, test } from "bun:test"
import {
  buildEmbedIframeSnippet,
  buildSpoilerFreeShareText,
  createInitialTfDwellState,
  finalizeTfDwell,
  recordTfDwell,
  shouldInstantReveal
} from "./questFlowState"

describe("questFlowState", () => {
  test("recordTfDwell requires >= 2000ms dwell before recording a TF as viewed", () => {
    const start = createInitialTfDwellState("htf", 10_000)
    expect(start.viewed).toEqual([])

    const tooFast = recordTfDwell(start, "mtf", 11_999)
    expect(tooFast.activeTf).toBe("mtf")
    expect(tooFast.enteredAtMs).toBe(11_999)
    expect(tooFast.viewed).toEqual([])

    const exactBoundary = recordTfDwell(tooFast, "ltf", 13_999)
    expect(exactBoundary.activeTf).toBe("ltf")
    expect(exactBoundary.viewed).toEqual(["mtf"])

    const backToHtf = recordTfDwell(exactBoundary, "htf", 16_500)
    expect(backToHtf.viewed).toEqual(["mtf", "ltf"])

    const finalizedTooFast = finalizeTfDwell(backToHtf, 17_500)
    expect(finalizedTooFast).toEqual(["mtf", "ltf"])

    const finalizedComplete = finalizeTfDwell(backToHtf, 18_500)
    expect(finalizedComplete).toEqual(["mtf", "ltf", "htf"])
  })

  test("recordTfDwell deduplicates repeated views across switches", () => {
    let state = createInitialTfDwellState("htf", 0)
    state = recordTfDwell(state, "mtf", 2_500)
    state = recordTfDwell(state, "htf", 5_000)
    state = recordTfDwell(state, "ltf", 8_000)
    expect(state.viewed).toEqual(["htf", "mtf"])
    expect(finalizeTfDwell(state, 10_500)).toEqual(["htf", "mtf", "ltf"])
  })

  test("buildSpoilerFreeShareText contains quest label, R, MTF count, URL and never contains ticker or direction strings", () => {
    const text = buildSpoilerFreeShareText({
      questLabel: "Quest #042",
      slug: "quest-042",
      simulatedR: 2.35,
      processScore: 45,
      timeframesCount: 3,
      questStreak: 5,
      origin: "https://ark.srikresna.tech/"
    })

    expect(text).toContain("Quest #042")
    expect(text).toContain("+2.35R")
    expect(text).toContain("45/50")
    expect(text).toContain("3/3")
    expect(text).toContain("5")
    expect(text).toContain("https://ark.srikresna.tech/q/quest-042")

    const lower = text.toLowerCase()
    expect(lower).not.toContain("long")
    expect(lower).not.toContain("short")
    expect(lower).not.toContain("buy")
    expect(lower).not.toContain("sell")
    expect(lower).not.toContain("no_trade")
    expect(lower).not.toContain("no-trade")
    expect(lower).not.toContain("xauusd")
    expect(lower).not.toContain("btcusd")
    expect(lower).not.toContain("eurusd")
  })

  test("buildSpoilerFreeShareText formats negative and zero R cleanly", () => {
    const lossText = buildSpoilerFreeShareText({
      questLabel: "Daily Quest",
      slug: "daily-2026-06-01",
      simulatedR: -1,
      processScore: 30,
      timeframesCount: 2,
      origin: "https://ark.srikresna.tech"
    })
    expect(lossText).toContain("-1.0R")
    expect(lossText).toContain("2/3")

    const flatText = buildSpoilerFreeShareText({
      questLabel: "Daily Quest",
      slug: "daily-2026-06-02",
      simulatedR: 0,
      processScore: 50,
      timeframesCount: 3,
      origin: "https://ark.srikresna.tech"
    })
    expect(flatText).toContain("0.0R")
  })

  test("buildEmbedIframeSnippet includes exact sandbox attributes and /embed/q/:slug", () => {
    const snippetDark = buildEmbedIframeSnippet("https://ark.srikresna.tech/", "quest-042", "dark")
    expect(snippetDark).toContain(
      'sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"'
    )
    expect(snippetDark).toContain('src="https://ark.srikresna.tech/embed/q/quest-042?theme=dark"')
    expect(snippetDark).toContain("<iframe")

    const snippetDefault = buildEmbedIframeSnippet("https://ark.srikresna.tech", "quest-042")
    expect(snippetDefault).toContain('src="https://ark.srikresna.tech/embed/q/quest-042"')
  })

  test("shouldInstantReveal honors prefers-reduced-motion", () => {
    expect(shouldInstantReveal(true)).toBe(true)
    expect(shouldInstantReveal(false)).toBe(false)
  })
})
