import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { IntelNewsToolbar } from "./IntelNewsToolbar"
import { matchesNewsVelocityTopic, type NewsVelocityTopicItem } from "./intelHelpers"

describe("Task 4: V-25 News Topic Velocity layout, clickable pills, topic matching & calendar sigma", () => {
  test("IntelNewsToolbar renders horizontal flex-wrap strip and enables clicking all non-zero topic pills", () => {
    const velocityTopics: NewsVelocityTopicItem[] = [
      { topic: "ALL", recentCount: 25, velocityRatio: 1.2, state: "NORMAL" },
      { topic: "BOJ", recentCount: 3, velocityRatio: 9.33, state: "ELEVATED" },
      { topic: "CRYPTO", recentCount: 15, velocityRatio: 1.8, state: "NORMAL" },
      { topic: "GOLD", recentCount: 2, velocityRatio: 1.1, state: "NORMAL" },
      { topic: "EQUITY", recentCount: 3, velocityRatio: 1.0, state: "NORMAL" },
      { topic: "FED", recentCount: 1, velocityRatio: 0.9, state: "NORMAL" }
    ]
    const html = renderToStaticMarkup(
      <IntelNewsToolbar
        isId={false}
        assetFilter="ALL"
        topicFilter="ALL"
        watchlistNewsOnly={false}
        watchlistCount={4}
        articleCount={25}
        velocityTopics={velocityTopics}
        onToggleWatchlistOnly={() => {}}
        onSelectAsset={() => {}}
        onSelectTopic={() => {}}
      />
    )
    expect(html).toContain("flex flex-wrap items-center gap-1.5")
    expect(html).not.toContain('disabled=""')
    expect(html).not.toContain(" disabled")
  })

  test("matchesNewsVelocityTopic filters articles cleanly for macro topics and assets", () => {
    const goldArt = {
      title: "Gold bullion rallies as real yields retreat",
      summary: "Precious metals extend gains.",
      assetsJson: ["XAUUSD"]
    }
    const cryptoArt = {
      title: "Bitcoin ETF inflows accelerate while ETH holds support",
      summary: "Spot crypto demand rebounds.",
      assetsJson: ["BTCUSD"]
    }
    const bojArt = {
      title: "Bank of Japan Governor Ueda watches yen volatility",
      summary: "JGB yields firm.",
      assetsJson: ["USDJPY"]
    }
    expect(matchesNewsVelocityTopic(goldArt, "GOLD")).toBe(true)
    expect(matchesNewsVelocityTopic(goldArt, "CRYPTO")).toBe(false)
    expect(matchesNewsVelocityTopic(cryptoArt, "CRYPTO")).toBe(true)
    expect(matchesNewsVelocityTopic(bojArt, "BOJ")).toBe(true)
    expect(matchesNewsVelocityTopic(bojArt, "ALL")).toBe(true)
  })

  test("events_calendar wraps surprise sigma in normal-case so CSS uppercase does not turn sigma into Sigma", () => {
    const src = readFileSync(resolve(import.meta.dir, "../IntelWorkspace.tsx"), "utf8")
    expect(src).toMatch(/normal-case[^>]*>\{formatSigned\(surprise,\s*2\)\}σ/)
  })
})
