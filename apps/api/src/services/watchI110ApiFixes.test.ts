import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  createWatchBusClientOptions,
  runWatchBusHeartbeat,
  WATCH_BUS_HEARTBEAT_INTERVAL_MS,
  WATCH_BUS_KEEPALIVE_SECONDS
} from "./watchBus"

describe("I-110 API Reliability, Health Timeout, Docs Mobile CSS & HSTS Security Headers", () => {
  test("watchBus configures TCP keepalive, disables idle/max-lifetime drops, and runs lightweight SELECT 1 heartbeat", async () => {
    const opts = createWatchBusClientOptions(() => {})
    expect(opts.max).toBe(2)
    expect(opts.idleTimeoutSeconds).toBeNull()
    expect(opts.maxLifetimeSeconds).toBeNull()
    expect(opts.keepAliveSeconds).toBe(WATCH_BUS_KEEPALIVE_SECONDS)
    expect(WATCH_BUS_KEEPALIVE_SECONDS).toBeGreaterThanOrEqual(15)
    expect(WATCH_BUS_KEEPALIVE_SECONDS).toBeLessThanOrEqual(60)
    expect(WATCH_BUS_HEARTBEAT_INTERVAL_MS).toBeGreaterThanOrEqual(30_000)
    expect(WATCH_BUS_HEARTBEAT_INTERVAL_MS).toBeLessThanOrEqual(60_000)

    const executed: string[] = []
    const ok = await runWatchBusHeartbeat(async (strings) => {
      executed.push(strings.join("").trim())
      return [{ "?column?": 1 }]
    })
    expect(ok).toBe(true)
    expect(executed).toEqual(["SELECT 1"])

    await expect(
      runWatchBusHeartbeat(async () => {
        throw new Error("socket closed")
      })
    ).rejects.toThrow("socket closed")
  })

  test("raises /api/health DB probe timeout from 2000ms to 5000ms for burst resilience", () => {
    const repoRoot = resolve(import.meta.dir, "../../../..")
    const indexSrc = readFileSync(resolve(repoRoot, "apps/api/src/index.ts"), "utf8")
    expect(indexSrc).toContain("export const HEALTH_DB_TIMEOUT_MS = 5_000")
    expect(indexSrc).not.toContain("HEALTH_DB_TIMEOUT_MS = 2_000")
  })

  test("adds Strict-Transport-Security HSTS header across terminal, web, and docs nginx.conf while preserving index.html no-store", () => {
    const repoRoot = resolve(import.meta.dir, "../../../..")
    const hstsDirective =
      'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;'

    const terminalNginx = readFileSync(resolve(repoRoot, "apps/terminal/nginx.conf"), "utf8")
    expect(terminalNginx).toContain(hstsDirective)
    expect(terminalNginx).toContain('add_header Cache-Control "no-cache, no-store, must-revalidate" always;')

    const webNginx = readFileSync(resolve(repoRoot, "apps/web/nginx.conf"), "utf8")
    expect(webNginx).toContain(hstsDirective)
    expect(webNginx).toContain('add_header Cache-Control "no-cache, no-store, must-revalidate" always;')

    const docsNginx = readFileSync(resolve(repoRoot, "apps/docs/nginx.conf"), "utf8")
    expect(docsNginx).toContain(hstsDirective)
  })

  test("docs custom.css prevents 390px horizontal viewport overflow and updates ECM gate text without leaking internal filenames", () => {
    const repoRoot = resolve(import.meta.dir, "../../../..")
    const css = readFileSync(resolve(repoRoot, "apps/docs/src/styles/custom.css"), "utf8")
    expect(css).toContain("overflow-x: clip;")
    expect(css).toContain("min-width: 0;")
    expect(css).toContain("overflow-wrap: anywhere;")
    expect(css.split(/\r?\n/).length).toBeLessThanOrEqual(650)

    const enDoc = readFileSync(
      resolve(repoRoot, "apps/docs/src/content/docs/quant/decision-derivatives-cro.md"),
      "utf8"
    )
    const idDoc = readFileSync(
      resolve(repoRoot, "apps/docs/src/content/docs/id/quant/decision-derivatives-cro.md"),
      "utf8"
    )
    expect(enDoc).toContain("t_γ > −2.87")
    expect(enDoc).not.toContain("t_γ > −2.5")
    expect(idDoc).toContain("t_γ > −2.87")
    expect(idDoc).not.toContain("t_γ > −2.5")

    const i106En = readFileSync(
      resolve(repoRoot, "apps/docs/src/content/docs/models/macro-frameworks-i106.md"),
      "utf8"
    )
    const i106Id = readFileSync(
      resolve(repoRoot, "apps/docs/src/content/docs/id/models/macro-frameworks-i106.md"),
      "utf8"
    )
    expect(i106En).not.toMatch(/\b[\w-]+\.(py|ts|tsx)\b/)
    expect(i106Id).not.toMatch(/\b[\w-]+\.(py|ts|tsx)\b/)
  })

  test("hygiene: all I-110 API/DB edited and new files have zero comments, zero em-dashes, and <= 650 LOC", () => {
    const repoRoot = resolve(import.meta.dir, "../../../..")
    const files = [
      "packages/db/src/client.ts",
      "apps/api/src/services/watchBus.ts",
      "apps/api/src/index.ts",
      "apps/api/src/services/watchI110ApiFixes.test.ts"
    ]
    const commentRe = /(^|[^:"'\\])\/\/|(?:^|\s)\/\*/
    const emDash = "\u2014"
    for (const rel of files) {
      const src = readFileSync(resolve(repoRoot, rel), "utf8")
      const lines = src.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(src.includes(emDash)).toBe(false)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
  })
})
