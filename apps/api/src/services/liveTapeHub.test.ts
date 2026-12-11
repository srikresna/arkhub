import { describe, expect, test } from "bun:test"
import {
  LIVE_TAPE_MAX_SYMBOLS,
  LIVE_TAPE_RING_CAPACITY,
  LiveTapeHub,
  type LiveTapeFrame
} from "./liveTapeHub"

describe("I-112 LiveTapeHub Bounded Ring-Buffer & Coalesced Flush", () => {
  test("enforces max 100 symbols and max 390 1m bars per symbol", () => {
    const hub = new LiveTapeHub()
    try {
      const manyTicks = Array.from({ length: 120 }, (_, i) => ({
        symbol: `SYM${i}`,
        price: 100 + i,
        tsUtc: "2026-12-11T14:00:00.000Z",
        source: "EODHD_WS"
      }))
      const res = hub.ingest({ ticks: manyTicks })
      expect(res.acceptedTicks).toBe(LIVE_TAPE_MAX_SYMBOLS)
      expect(res.droppedTicks).toBe(20)
      expect(hub.health().hubSymbolsCount).toBe(LIVE_TAPE_MAX_SYMBOLS)

      const startMs = Date.parse("2026-12-11T00:00:00.000Z")
      for (let m = 0; m < 410; m += 1) {
        hub.ingest({
          ticks: [
            {
              symbol: "SYM0",
              price: 100 + m * 0.1,
              tsUtc: new Date(startMs + m * 60_000).toISOString(),
              source: "EODHD_WS"
            }
          ]
        })
      }
      const bars = hub.getBars("SYM0")
      expect(bars.length).toBe(LIVE_TAPE_RING_CAPACITY)
      expect(bars[0]!.bucketUtc).toBe(new Date(startMs + 20 * 60_000).toISOString())
    } finally {
      hub.reset()
    }
  })

  test("coalesces dirty ticks into one frame on flush and reports feed health", () => {
    const hub = new LiveTapeHub()
    const frames: LiveTapeFrame[] = []
    try {
      const unsub = hub.subscribe((frame) => frames.push(frame))
      hub.ingest({
        ticks: [{ symbol: "SPY", price: 600.1, tsUtc: "2026-12-11T14:30:05.000Z", source: "EODHD_WS" }],
        feeds: [
          {
            feedId: "eodhd_ws",
            status: "LIVE",
            lastMsgUtc: new Date().toISOString(),
            lastMsgAgeSec: 0,
            reconnects1h: 0,
            symbolsCount: 31
          }
        ]
      })
      hub.ingest({
        ticks: [{ symbol: "SPY", price: 600.4, tsUtc: "2026-12-11T14:30:06.000Z", source: "EODHD_WS" }]
      })
      expect(hub.flushNow()).toBe(true)
      expect(hub.flushNow()).toBe(false)
      expect(frames.length).toBe(1)
      expect(frames[0]!.ticks.length).toBe(1)
      expect(frames[0]!.ticks[0]!.price).toBe(600.4)
      expect(hub.health().feeds[0]!.status).toBe("LIVE")
      unsub()
    } finally {
      hub.reset()
    }
  })
})
