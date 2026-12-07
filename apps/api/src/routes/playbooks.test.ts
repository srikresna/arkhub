import { describe, expect, it } from "bun:test"
import { computePlaybookStats } from "./playbooks"

describe("computePlaybookStats", () => {
  it("computes winrate, expectancy, totalR, and onPlanPct accurately", () => {
    const stats = computePlaybookStats([
      { rMultiple: 3.0, planAdherence: "aligned" },
      { rMultiple: -1.0, planAdherence: "revised_plan" },
      { rMultiple: 2.0, planAdherence: "aligned" },
      { rMultiple: -1.0, planAdherence: "off_plan" }
    ])
    expect(stats.totalTrades).toBe(4)
    expect(stats.wins).toBe(2)
    expect(stats.losses).toBe(2)
    expect(stats.winrate).toBe(50)
    expect(stats.totalR).toBe(3)
    expect(stats.avgR).toBe(0.75)
    expect(stats.expectancy).toBe(0.75)
    expect(stats.onPlanPct).toBe(75)
  })

  it("handles empty playbook trade history cleanly", () => {
    const stats = computePlaybookStats([])
    expect(stats.totalTrades).toBe(0)
    expect(stats.winrate).toBeNull()
    expect(stats.avgR).toBeNull()
    expect(stats.expectancy).toBeNull()
    expect(stats.onPlanPct).toBeNull()
  })
})
