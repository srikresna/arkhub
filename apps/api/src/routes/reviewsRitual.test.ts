import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { resolvePeriodBounds } from "./reviewsRitual"

describe("resolvePeriodBounds", () => {
  it("resolves canonical ISO Monday keys and normalizes mid-week YYYY-MM-DD keys", () => {
    const monday = resolvePeriodBounds("weekly", "2026-12-07")
    assert.ok(monday)
    assert.equal(monday.canonicalKey, "2026-12-07")
    assert.equal(monday.start.toISOString(), "2026-12-07T00:00:00.000Z")
    assert.equal(monday.end.toISOString(), "2026-12-14T00:00:00.000Z")

    const wednesday = resolvePeriodBounds("weekly", "2026-12-09")
    assert.ok(wednesday)
    assert.equal(wednesday.canonicalKey, "2026-12-07")
    assert.equal(wednesday.start.toISOString(), "2026-12-07T00:00:00.000Z")
  })

  it("accepts YYYY-Www ISO week format and normalizes to YYYY-MM-DD Monday", () => {
    const isoWeek = resolvePeriodBounds("weekly", "2026-W50")
    assert.ok(isoWeek)
    assert.equal(isoWeek.canonicalKey, "2026-12-07")
    assert.equal(isoWeek.start.toISOString(), "2026-12-07T00:00:00.000Z")
    assert.equal(isoWeek.end.toISOString(), "2026-12-14T00:00:00.000Z")
  })

  it("resolves monthly bounds accurately", () => {
    const dec = resolvePeriodBounds("monthly", "2026-12")
    assert.ok(dec)
    assert.equal(dec.canonicalKey, "2026-12")
    assert.equal(dec.start.toISOString(), "2026-12-01T00:00:00.000Z")
    assert.equal(dec.end.toISOString(), "2027-01-01T00:00:00.000Z")
  })

  it("rejects malformed or non-existent calendar dates", () => {
    assert.equal(resolvePeriodBounds("weekly", "2026-02-31"), null)
    assert.equal(resolvePeriodBounds("weekly", "2026-W54"), null)
    assert.equal(resolvePeriodBounds("weekly", "2026-12"), null)
    assert.equal(resolvePeriodBounds("monthly", "2026-13"), null)
    assert.equal(resolvePeriodBounds("monthly", "2026-12-07"), null)
    assert.equal(resolvePeriodBounds("monthly", "invalid"), null)
  })
})
