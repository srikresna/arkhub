import { randomUUID } from "node:crypto"
import { createDbClient, type CreateDbClientOptions } from "@phark/db"
import type { WatchStreamEvent } from "@phark/shared"

const WATCH_BUS_CHANNEL = "watch_ingest_events"
const MAX_NOTIFY_PAYLOAD_BYTES = 7_500
const INITIAL_RECONNECT_DELAY_MS = 2_000
const MAX_RECONNECT_DELAY_MS = 30_000
export const WATCH_BUS_KEEPALIVE_SECONDS = 30
export const WATCH_BUS_HEARTBEAT_INTERVAL_MS = 45_000

type WatchListener = (event: WatchStreamEvent) => void
type PgClient = ReturnType<typeof createDbClient>["client"]
type ListenHandle = Awaited<ReturnType<PgClient["listen"]>>

export interface WatchBusHeartbeatClient {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown>
}

interface WatchBusEnvelope {
  readonly replicaId: string
  readonly event: WatchStreamEvent
}

const LOCAL_REPLICA_ID = randomUUID()
const listeners = new Set<WatchListener>()

let pgClient: PgClient | null = null
let listenHandle: ListenHandle | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let heartbeatTimer: ReturnType<typeof setInterval> | null = null
let heartbeatInFlight = false
let reconnectDelayMs = INITIAL_RECONNECT_DELAY_MS
let closing = false
let resetting = false
let activeDatabaseUrl: string | null = null

export function createWatchBusClientOptions(
  onclose: (connId: number) => void
): CreateDbClientOptions {
  return {
    max: 2,
    idleTimeoutSeconds: null,
    maxLifetimeSeconds: null,
    keepAliveSeconds: WATCH_BUS_KEEPALIVE_SECONDS,
    onclose
  }
}

export async function runWatchBusHeartbeat(
  client: WatchBusHeartbeatClient
): Promise<boolean> {
  await client`SELECT 1`
  return true
}

function stopHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
  heartbeatInFlight = false
}

function startHeartbeat(): void {
  stopHeartbeat()
  heartbeatTimer = setInterval(() => {
    if (closing || resetting || !pgClient || heartbeatInFlight) return
    const client = pgClient
    heartbeatInFlight = true
    void runWatchBusHeartbeat(client as unknown as WatchBusHeartbeatClient)
      .catch((err) => {
        if (pgClient !== client || closing) return
        handleListenBridgeDisconnect("pg_heartbeat_failed", err)
      })
      .finally(() => {
        heartbeatInFlight = false
      })
  }, WATCH_BUS_HEARTBEAT_INTERVAL_MS)
  if (typeof heartbeatTimer === "object" && heartbeatTimer && "unref" in heartbeatTimer) {
    ;(heartbeatTimer as { unref?: () => void }).unref?.()
  }
}

export function getWatchBusReplicaId(): string {
  return LOCAL_REPLICA_ID
}

function dispatchLocalListeners(event: WatchStreamEvent): number {
  for (const listener of listeners) {
    try {
      listener(event)
    } catch (err) {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "watch_bus_listener_error",
          error: err instanceof Error ? err.message : String(err)
        })
      )
      listeners.delete(listener)
    }
  }
  return listeners.size
}

function serializeEnvelope(event: WatchStreamEvent): string {
  const full = JSON.stringify({ replicaId: LOCAL_REPLICA_ID, event } satisfies WatchBusEnvelope)
  if (Buffer.byteLength(full, "utf8") <= MAX_NOTIFY_PAYLOAD_BYTES) {
    return full
  }
  if (event.type === "ingest") {
    const compactEvent: WatchStreamEvent = {
      ...event,
      updatedSnapshotKeys: event.updatedSnapshotKeys.slice(0, 20),
      updatedSymbols: event.updatedSymbols.slice(0, 20)
    }
    return JSON.stringify({ replicaId: LOCAL_REPLICA_ID, event: compactEvent } satisfies WatchBusEnvelope)
  }
  if (event.type === "quotes") {
    const compactEvent: WatchStreamEvent = {
      ...event,
      quotes: event.quotes.slice(0, 25)
    }
    return JSON.stringify({ replicaId: LOCAL_REPLICA_ID, event: compactEvent } satisfies WatchBusEnvelope)
  }
  if (event.type === "tape") {
    const compactEvent: WatchStreamEvent = {
      type: "tape",
      publishedAtUtc: event.publishedAtUtc,
      ticks: event.ticks.slice(0, 25)
    }
    return JSON.stringify({ replicaId: LOCAL_REPLICA_ID, event: compactEvent } satisfies WatchBusEnvelope)
  }
  return JSON.stringify({
    replicaId: LOCAL_REPLICA_ID,
    event: { type: "heartbeat", tsUtc: new Date().toISOString() }
  } satisfies WatchBusEnvelope)
}

export function parseRemoteWatchEnvelope(raw: string): WatchBusEnvelope | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    const rec = parsed as Record<string, unknown>
    if (typeof rec.replicaId !== "string" || !rec.replicaId.trim()) return null
    if (!rec.event || typeof rec.event !== "object" || Array.isArray(rec.event)) return null
    const ev = rec.event as Record<string, unknown>
    if (typeof ev.type !== "string") return null
    return {
      replicaId: rec.replicaId,
      event: rec.event as WatchStreamEvent
    }
  } catch {
    return null
  }
}

export function handleRemoteWatchNotification(raw: string): boolean {
  const envelope = parseRemoteWatchEnvelope(raw)
  if (!envelope) return false
  if (envelope.replicaId === LOCAL_REPLICA_ID) return false
  dispatchLocalListeners(envelope.event)
  return true
}

function scheduleReconnect(): void {
  if (closing || !activeDatabaseUrl || reconnectTimer) return
  const delay = reconnectDelayMs
  reconnectDelayMs = Math.min(MAX_RECONNECT_DELAY_MS, reconnectDelayMs * 2)
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    if (closing || !activeDatabaseUrl) return
    void connectListenBridge(activeDatabaseUrl)
  }, delay)
}

function handleListenBridgeDisconnect(reason: string, err?: unknown): void {
  if (closing || resetting || !activeDatabaseUrl) return
  resetting = true
  stopHeartbeat()
  console.warn(
    JSON.stringify({
      level: "warn",
      event: "watch_bus_pg_disconnected",
      reason,
      ...(err ? { error: err instanceof Error ? err.message : String(err) } : {})
    })
  )
  const staleHandle = listenHandle
  const staleClient = pgClient
  listenHandle = null
  pgClient = null
  void (async () => {
    if (staleHandle) {
      await staleHandle.unlisten().catch(() => undefined)
    }
    if (staleClient) {
      await staleClient.end({ timeout: 2 }).catch(() => undefined)
    }
    resetting = false
    scheduleReconnect()
  })()
}

async function connectListenBridge(databaseUrl: string): Promise<void> {
  if (closing) return
  try {
    if (!pgClient) {
      pgClient = createDbClient(
        databaseUrl,
        createWatchBusClientOptions(() => {
          handleListenBridgeDisconnect("pg_connection_closed")
        })
      ).client
    }
    listenHandle = await pgClient.listen(
      WATCH_BUS_CHANNEL,
      (payload) => {
        handleRemoteWatchNotification(payload)
      },
      () => {
        reconnectDelayMs = INITIAL_RECONNECT_DELAY_MS
      }
    )
    reconnectDelayMs = INITIAL_RECONNECT_DELAY_MS
    startHeartbeat()
  } catch (err) {
    stopHeartbeat()
    console.warn(
      JSON.stringify({
        level: "warn",
        event: "watch_bus_pg_listen_failed",
        error: err instanceof Error ? err.message : String(err)
      })
    )
    if (pgClient) {
      resetting = true
      await pgClient.end({ timeout: 2 }).catch(() => undefined)
      pgClient = null
      listenHandle = null
      resetting = false
    }
    scheduleReconnect()
  }
}

export async function initWatchBus(
  databaseUrl: string | undefined = process.env.DATABASE_URL
): Promise<void> {
  const trimmed = databaseUrl?.trim()
  if (!trimmed) return
  closing = false
  activeDatabaseUrl = trimmed
  if (listenHandle) return
  await connectListenBridge(trimmed)
}

export async function closeWatchBus(): Promise<void> {
  closing = true
  activeDatabaseUrl = null
  stopHeartbeat()
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  const handle = listenHandle
  listenHandle = null
  if (handle) {
    await handle.unlisten().catch(() => undefined)
  }
  const client = pgClient
  pgClient = null
  if (client) {
    await client.end({ timeout: 3 }).catch(() => undefined)
  }
}

export function subscribeWatchEvents(listener: WatchListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function publishWatchEvent(event: WatchStreamEvent): number {
  const count = dispatchLocalListeners(event)
  if (pgClient && !closing) {
    const serialized = serializeEnvelope(event)
    void pgClient.notify(WATCH_BUS_CHANNEL, serialized).catch((err) => {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "watch_bus_pg_notify_failed",
          error: err instanceof Error ? err.message : String(err)
        })
      )
      handleListenBridgeDisconnect("pg_notify_failed", err)
    })
  }
  return count
}

export function getWatchSubscriberCount(): number {
  return listeners.size
}
