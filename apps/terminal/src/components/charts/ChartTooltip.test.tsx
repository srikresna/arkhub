import { describe, expect, it } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { ChartTooltip, computeClampedTooltipPosition } from "./ChartTooltip"

describe("ChartTooltip clamping & SSR", () => {
  it("flips to the left of the hovered bar when near the right edge of a scrollable chart", () => {
    const pos = computeClampedTooltipPosition({
      pointX: 860,
      pointY: 400,
      boxW: 190,
      boxH: 76,
      boundLeft: 260,
      boundRight: 920,
      viewportH: 800
    })
    expect(pos.left).toBeLessThan(860)
    expect(pos.left + 190).toBeLessThanOrEqual(912)
    expect(pos.left).toBeGreaterThanOrEqual(268)
  })

  it("places to the right of the hovered bar when room is available", () => {
    const pos = computeClampedTooltipPosition({
      pointX: 380,
      pointY: 320,
      boxW: 160,
      boxH: 64,
      boundLeft: 260,
      boundRight: 920,
      viewportH: 800
    })
    expect(pos.left).toBe(394)
    expect(pos.top).toBe(288)
  })

  it("clamps safely inside narrow 390px mobile viewports and renders cleanly in SSR", () => {
    const pos = computeClampedTooltipPosition({
      pointX: 350,
      pointY: 20,
      boxW: 200,
      boxH: 80,
      boundLeft: 8,
      boundRight: 382,
      viewportH: 844
    })
    expect(pos.left).toBeGreaterThanOrEqual(16)
    expect(pos.left + 200).toBeLessThanOrEqual(374)
    expect(pos.top).toBeGreaterThanOrEqual(12)

    const html = renderToStaticMarkup(
      <ChartTooltip
        active
        label="EURAUD"
        payload={[{ name: "Median D+1 (%)", value: 0.08, color: "#10b981" }]}
      />
    )
    expect(html).toContain("EURAUD")
    expect(html).toContain("0.08")
  })
})
