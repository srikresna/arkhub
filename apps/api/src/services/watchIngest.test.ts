import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import {
  computeIngestSignature,
  decodeIngestPayload,
  verifyIngestSignature
} from "./watchIngest"
import { getWatchSubscriberCount, publishWatchEvent, subscribeWatchEvents } from "./watchBus"
import type { WatchStreamEvent } from "@phark/shared"

const SECRET = "test-ark-ingest-secret-minimum-32-chars-ok"

describe("watchIngest HMAC verification", () => {
  test("accepts valid signature within skew window", async () => {
    const body = new TextEncoder().encode('{"scope":"market","publishedAtUtc":"2026-11-30T00:00:00Z"}')
    const ts = "1796000000"
    const sig = computeIngestSignature(body, ts, SECRET)

    await Effect.runPromise(
      verifyIngestSignature(body, ts, `sha256=${sig}`, SECRET, 1796000010 * 1000, 300)
    )
  })

  test("rejects tampered payload", async () => {
    const body = new TextEncoder().encode('{"scope":"market","publishedAtUtc":"2026-11-30T00:00:00Z"}')
    const tampered = new TextEncoder().encode('{"scope":"macro","publishedAtUtc":"2026-11-30T00:00:00Z"}')
    const ts = "1796000000"
    const sig = computeIngestSignature(body, ts, SECRET)

    const exit = await Effect.runPromiseExit(
      verifyIngestSignature(tampered, ts, sig, SECRET, 1796000005 * 1000, 300)
    )
    expect(exit._tag).toBe("Failure")
  })

  test("rejects expired timestamp beyond replay skew", async () => {
    const body = new TextEncoder().encode('{"scope":"market","publishedAtUtc":"2026-11-30T00:00:00Z"}')
    const ts = "1796000000"
    const sig = computeIngestSignature(body, ts, SECRET)

    const exit = await Effect.runPromiseExit(
      verifyIngestSignature(body, ts, sig, SECRET, 1796000500 * 1000, 300)
    )
    expect(exit._tag).toBe("Failure")
  })
})

describe("watchIngest payload decoding", () => {
  test("decodes gzip compressed JSON payload", async () => {
    const payload = {
      scope: "market",
      publishedAtUtc: "2026-11-30T15:00:00Z",
      candles: []
    }
    const gz = Bun.gzipSync(new TextEncoder().encode(JSON.stringify(payload)))
    const decoded = await Effect.runPromise(decodeIngestPayload(gz, "gzip"))
    expect(decoded.scope).toBe("market")
    expect(decoded.candles).toEqual([])
  })

  test("rejects payload missing scope", async () => {
    const raw = new TextEncoder().encode('{"publishedAtUtc":"2026-11-30T15:00:00Z"}')
    const exit = await Effect.runPromiseExit(decodeIngestPayload(raw, null))
    expect(exit._tag).toBe("Failure")
  })

  test("rejects gzip payload exceeding decompressed byte ceiling", async () => {
    const huge = new TextEncoder().encode(
      JSON.stringify({
        scope: "market",
        publishedAtUtc: "2026-11-30T15:00:00Z",
        pad: "A".repeat(20_000)
      })
    )
    const gz = Bun.gzipSync(huge)
    const exit = await Effect.runPromiseExit(decodeIngestPayload(gz, "gzip", 4096))
    expect(exit._tag).toBe("Failure")
  })
})

describe("watchBus fan-out", () => {
  test("delivers events to subscribers and cleans up unsubscribe", () => {
    const received: WatchStreamEvent[] = []
    const unsub = subscribeWatchEvents((ev) => received.push(ev))
    expect(getWatchSubscriberCount()).toBeGreaterThanOrEqual(1)

    publishWatchEvent({
      type: "ingest",
      scope: "market",
      publishedAtUtc: "2026-11-30T15:00:00Z",
      updatedSnapshotKeys: ["regime"],
      updatedSymbols: ["XAUUSD"],
      signalCount: 2,
      newsCount: 0
    })
    expect(received.length).toBe(1)
    expect(received[0]?.type).toBe("ingest")

    unsub()
  })
})
