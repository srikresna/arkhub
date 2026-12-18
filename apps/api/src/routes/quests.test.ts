import { createHmac } from "node:crypto"
import { describe, expect, test } from "bun:test"
import { Elysia } from "elysia"
import type {
  QuestBlindPayload,
  QuestSealedPayload
} from "@phark/shared"
import { applyBaselineSecurityHeaders } from "../index"
import {
  CHART_QUEST_WEEK_TEMPLATE,
  selectMissingSystemChallengeTemplates
} from "./challenges"
import {
  buildPublicQuestPayload,
  createPgQuestRepository,
  isReservedQuestSlug,
  type QuestAttemptRecord,
  type QuestDebriefCommentRecord,
  type QuestFunnelEventRecord,
  type QuestPlaybookStudyCaseRecord,
  type QuestRepository,
  type QuestScenarioMeta,
  type QuestScenarioRecord
} from "../services/questService"
import { createQuestRoutes, clearEmbedShellCache } from "./quests"
import { signGuestClaimToken, GUEST_CLAIM_TTL_MS } from "../services/questSecurity"

const TEST_SECRET = "quest-route-test-secret-key-at-least-32-chars"
const TEST_BOT_TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"

function makeSignedTelegramInitData(telegramUserId: number, username: string): string {
  const authDate = Math.floor(Date.now() / 1000)
  const fields: Record<string, string> = {
    auth_date: String(authDate),
    user: JSON.stringify({ id: telegramUserId, username })
  }
  const entries = Object.entries(fields).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n")
  const secretKey = createHmac("sha256", "WebAppData").update(TEST_BOT_TOKEN).digest()
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex")
  const params = new URLSearchParams(fields)
  params.set("hash", hash)
  return params.toString()
}

function makeBlindPayload(): QuestBlindPayload {
  return {
    htfTf: "4h",
    mtfTf: "1h",
    ltfTf: "15m",
    htfBars: [{ t: 1700000000, o: 99.2, h: 100.4, l: 98.9, c: 100.0, v: 500 }],
    mtfBars: [{ t: 1700003600, o: 99.6, h: 100.2, l: 99.4, c: 100.0, v: 300 }],
    ltfBars: [{ t: 1700006400, o: 99.8, h: 100.1, l: 99.7, c: 100.0, v: 120 }],
    cutoffSyntheticTs: 1700007300,
    sessionLabel: "London Open",
    atrLtfRebased: 1.0,
    spreadBps: 0,
    hints: ["Check HTF liquidity sweep"]
  }
}

function makeSealedPayload(): QuestSealedPayload {
  return {
    symbol: "XAUUSD",
    assetClass: "commodities",
    realCutoffTs: 1715000000,
    scaleFactor: 0.0425,
    optimalRegime: "directional_long",
    regimeTag: "london_sweep_continuation",
    macroEvent: {
      title: "US CPI YoY",
      impact: "high",
      actual: "3.1%",
      forecast: "3.2%",
      previous: "3.4%"
    },
    mentorNote: "Clean swept Asian low into London expansion.",
    futureLtfBars: [
      { t: 1700008200, o: 100.0, h: 101.2, l: 99.8, c: 101.0, v: 200 },
      { t: 1700009100, o: 101.0, h: 102.5, l: 100.8, c: 102.2, v: 240 }
    ],
    future1mBars: [
      { t: 1700007360, o: 100.0, h: 100.8, l: 99.7, c: 100.6, v: 40 },
      { t: 1700007420, o: 100.6, h: 102.4, l: 100.5, c: 102.2, v: 60 }
    ]
  }
}

function makeScenario(overrides: Partial<QuestScenarioRecord> = {}): QuestScenarioRecord {
  const now = new Date("2026-12-18T00:00:00.000Z")
  return {
    id: "scn-1",
    slug: "daily-001",
    questNumber: 1,
    kind: "daily",
    status: "published",
    visibility: "public",
    embedEnabled: true,
    embedAllowedOrigins: ["https://partner.example.com"],
    title: "Daily Quest #001",
    difficulty: "standard",
    activeDateKey: "2026-12-18",
    publishedAt: now,
    closesAt: null,
    blindPayload: makeBlindPayload(),
    sealedPayload: makeSealedPayload(),
    createdByUserId: "curator-1",
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

function createInMemoryQuestRepo(initialScenarios: QuestScenarioRecord[]) {
  const scenarios = new Map<string, QuestScenarioRecord>(
    initialScenarios.map((s) => [s.id, s])
  )
  const attempts = new Map<string, QuestAttemptRecord>()
  const curatorViews = new Set<string>()
  const debriefComments: QuestDebriefCommentRecord[] = []
  const funnelEvents: QuestFunnelEventRecord[] = []
  const studyCases = new Map<string, QuestPlaybookStudyCaseRecord>()
  const playbooks = new Map<string, { id: string; userId: string }>([
    ["pb-1", { id: "pb-1", userId: "user-1" }]
  ])
  const usersById = new Map<string, { id: string; handle: string; telegramUserId?: string }>([
    ["user-1", { id: "user-1", handle: "trader_one", telegramUserId: "777001" }],
    ["user-2", { id: "user-2", handle: "trader_two" }],
    ["curator-1", { id: "curator-1", handle: "mentor_curator" }]
  ])
  let milestoneSyncCalls = 0
  let cacheInvalidations = 0
  let fullScenarioBySlugCalls = 0
  let metaScenarioBySlugCalls = 0
  const guestIpLocks = new Map<string, Promise<void>>()

  function toMeta(s: QuestScenarioRecord): QuestScenarioMeta {
    return {
      id: s.id,
      slug: s.slug,
      questNumber: s.questNumber,
      kind: s.kind,
      status: s.status,
      visibility: s.visibility,
      embedEnabled: s.embedEnabled,
      embedAllowedOrigins: s.embedAllowedOrigins,
      title: s.title,
      difficulty: s.difficulty,
      activeDateKey: s.activeDateKey,
      publishedAt: s.publishedAt,
      closesAt: s.closesAt,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt
    }
  }

  const repo: QuestRepository = {
    listPublicScenarios: async () =>
      Array.from(scenarios.values()).filter(
        (s) => s.visibility === "public" && (s.status === "published" || s.status === "archived")
      ),
    findScenarioBySlug: async (slug) => {
      fullScenarioBySlugCalls += 1
      for (const s of scenarios.values()) {
        if (s.slug === slug && (s.status === "published" || s.status === "archived")) {
          return s
        }
      }
      return null
    },
    findScenarioMetaBySlug: async (slug) => {
      metaScenarioBySlugCalls += 1
      for (const s of scenarios.values()) {
        if (s.slug === slug && (s.status === "published" || s.status === "archived")) {
          return toMeta(s)
        }
      }
      return null
    },
    findScenarioMetaById: async (id) => {
      const s = scenarios.get(id)
      return s ? toMeta(s) : null
    },
    findScenarioById: async (id) => scenarios.get(id) ?? null,
    countAttemptsByScenario: async (scenarioIds) => {
      const counts = new Map<string, number>()
      for (const a of attempts.values()) {
        if (scenarioIds.includes(a.scenarioId)) {
          counts.set(a.scenarioId, (counts.get(a.scenarioId) ?? 0) + 1)
        }
      }
      return counts
    },
    findUserAttemptsForScenarios: async (userId, scenarioIds) => {
      const map = new Map<string, QuestAttemptRecord>()
      for (const a of attempts.values()) {
        if (a.userId === userId && scenarioIds.includes(a.scenarioId)) {
          map.set(a.scenarioId, a)
        }
      }
      return map
    },
    findUserAttemptForScenario: async (userId, scenarioId) => {
      for (const a of attempts.values()) {
        if (a.userId === userId && a.scenarioId === scenarioId) {
          return a
        }
      }
      return null
    },
    findAttemptById: async (attemptId) => attempts.get(attemptId) ?? null,
    countIpAttemptsForScenario: async (scenarioId, ipHash, since) => {
      let count = 0
      for (const a of attempts.values()) {
        if (a.scenarioId !== scenarioId || a.ipHash !== ipHash) continue
        if (since && a.createdAt.getTime() < since.getTime()) continue
        count += 1
      }
      return count
    },
    hasCuratorViewedScenario: async (scenarioId, userId) =>
      curatorViews.has(`${scenarioId}:${userId}`),
    insertAttempt: async (record) => {
      if (record.userId) {
        for (const existing of attempts.values()) {
          if (existing.scenarioId === record.scenarioId && existing.userId === record.userId) {
            const err = new Error("duplicate key") as Error & { code?: string }
            err.code = "23505"
            throw err
          }
        }
      }
      attempts.set(record.id, record)
      return record
    },
    insertGuestAttemptLocked: async (params) => {
      const lockKey = `${params.scenarioId}:${params.ipHash}`
      const prev = guestIpLocks.get(lockKey) ?? Promise.resolve()
      let release!: () => void
      const current = new Promise<void>((resolve) => {
        release = resolve
      })
      const chained = prev.then(() => current)
      guestIpLocks.set(lockKey, chained)
      await prev
      try {
        await Promise.resolve()
        let total = 0
        let hourly = 0
        for (const a of attempts.values()) {
          if (a.scenarioId !== params.scenarioId || a.ipHash !== params.ipHash) continue
          total += 1
          if (a.createdAt.getTime() >= params.oneHourAgo.getTime()) {
            hourly += 1
          }
        }
        if (hourly >= params.hourlyCap) {
          return { ok: false as const, reason: "hourly_cap" as const }
        }
        const isFirstGuestForIp = total === 0
        const record = params.buildRecord(isFirstGuestForIp)
        attempts.set(record.id, record)
        return { ok: true as const, record, isFirstGuestForIp }
      } finally {
        release()
        if (guestIpLocks.get(lockKey) === chained) {
          guestIpLocks.delete(lockKey)
        }
      }
    },
    claimGuestAttempt: async (params) => {
      const existing = attempts.get(params.attemptId)
      if (!existing) return null
      if (existing.userId !== null) return null
      if (existing.guestClaimTokenHash !== params.tokenHash) return null
      for (const a of attempts.values()) {
        if (a.scenarioId === existing.scenarioId && a.userId === params.userId) {
          const err = new Error("duplicate key") as Error & { code?: string }
          err.code = "23505"
          throw err
        }
      }
      const updated: QuestAttemptRecord = {
        ...existing,
        userId: params.userId,
        claimedAt: params.claimedAt,
        guestClaimTokenHash: null,
        isVerifiedOfficial: params.isVerifiedOfficial,
        questPhiPoints: params.questPhiPoints
      }
      attempts.set(updated.id, updated)
      return updated
    },
    listScenarioAttemptsWithHandles: async (scenarioId) =>
      Array.from(attempts.values())
        .filter((a) => a.scenarioId === scenarioId)
        .map((a) => ({
          attempt: a,
          handle: a.userId ? (usersById.get(a.userId)?.handle ?? "Trader") : "Guest"
        })),
    listDebriefComments: async (scenarioId) =>
      debriefComments.filter((c) => c.scenarioId === scenarioId),
    insertDebriefComment: async (comment) => {
      const handle = usersById.get(comment.userId)?.handle ?? "Trader"
      const att = attempts.get(comment.attemptId)!
      const full: QuestDebriefCommentRecord = {
        id: comment.id,
        scenarioId: comment.scenarioId,
        userId: comment.userId,
        handle,
        attemptId: comment.attemptId,
        action: att.action,
        outcome: att.outcome,
        simulatedR: att.simulatedR,
        compositeScore: att.compositeScore,
        body: comment.body,
        createdAt: comment.createdAt
      }
      debriefComments.push(full)
      return full
    },
    listUserRecentAttemptsWithScenarios: async (userId, limit) =>
      Array.from(attempts.values())
        .filter((a) => a.userId === userId)
        .sort(
          (a, b) =>
            (b.claimedAt ?? b.createdAt).getTime() - (a.claimedAt ?? a.createdAt).getTime()
        )
        .slice(0, limit)
        .map((a) => {
          const s = scenarios.get(a.scenarioId)!
          return {
            attempt: a,
            scenario: {
              slug: s.slug,
              title: s.title,
              kind: s.kind,
              activeDateKey: s.activeDateKey,
              symbol: s.sealedPayload.symbol,
              assetClass: s.sealedPayload.assetClass,
              regimeTag: s.sealedPayload.regimeTag,
              optimalRegime: s.sealedPayload.optimalRegime
            }
          }
        }),
    findOwnedPlaybook: async (playbookId, userId) => {
      const pb = playbooks.get(playbookId)
      if (!pb || pb.userId !== userId) return null
      return pb
    },
    upsertPlaybookStudyCase: async (input) => {
      const key = `${input.playbookId}:${input.attemptId}`
      const record: QuestPlaybookStudyCaseRecord = {
        id: studyCases.get(key)?.id ?? input.id,
        playbookId: input.playbookId,
        attemptId: input.attemptId,
        userId: input.userId,
        lessonNote: input.lessonNote,
        createdAt: studyCases.get(key)?.createdAt ?? input.createdAt
      }
      studyCases.set(key, record)
      return record
    },
    insertFunnelEvent: async (event) => {
      funnelEvents.push(event)
    },
    findUserByTelegramId: async (telegramUserId) => {
      for (const u of usersById.values()) {
        if (u.telegramUserId === telegramUserId) {
          return { id: u.id, handle: u.handle }
        }
      }
      return null
    },
    onOfficialAttemptRecorded: async () => {
      cacheInvalidations += 1
      milestoneSyncCalls += 1
    },
    loadUserQuestStats: async () => ({
      totalCompleted: 1,
      questStreak: 1,
      longestQuestStreak: 1,
      streakFreezesAvailable: 0,
      rolling20Brier: 0.09,
      avgProcessScore: 50,
      todayDailyQuestDone: true
    })
  }

  return {
    repo,
    scenarios,
    attempts,
    curatorViews,
    debriefComments,
    funnelEvents,
    studyCases,
    getSyncStats: () => ({ milestoneSyncCalls, cacheInvalidations }),
    getLookupStats: () => ({ fullScenarioBySlugCalls, metaScenarioBySlugCalls }),
    resetLookupStats: () => {
      fullScenarioBySlugCalls = 0
      metaScenarioBySlugCalls = 0
    }
  }
}

function buildTestApp(
  repo: QuestRepository,
  overrides: {
    turnstileSecret?: string | null
    verifyTurnstile?: (
      token: string | null | undefined,
      ip: string,
      secret: string | null
    ) => Promise<boolean>
  } = {}
) {
  const routes = createQuestRoutes({
    repo,
    secret: TEST_SECRET,
    turnstileSecret: overrides.turnstileSecret ?? null,
    verifyTurnstile: overrides.verifyTurnstile,
    telegramBotToken: TEST_BOT_TOKEN,
    loadEmbedShellHtml: async () => "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    resolveSessionUser: async (headers) => {
      const uid = headers.get("x-test-user-id")
      if (!uid) return null
      return {
        userId: uid,
        handle: headers.get("x-test-handle") ?? uid
      }
    }
  })
  return new Elysia().use(routes)
}

const VALID_LONG_TICKET = {
  action: "long",
  orderType: "market",
  slPriceRebased: 99.0,
  tpPriceRebased: 102.0,
  confidencePct: 70,
  playbookTag: "london_sweep",
  invalidationNote: "Break below Asian low",
  timeframesViewed: ["htf", "mtf", "ltf"]
}

describe("Chart Quest API routes and anti-cheat invariants", () => {
  test("1. buildPublicQuestPayload and GET /api/quests/:slug never leak sealedPayload or hidden fields", async () => {
    const scenario = makeScenario()
    const publicPayload = buildPublicQuestPayload(scenario)
    const serializedHelper = JSON.stringify(publicPayload)
    expect(serializedHelper).not.toContain("sealedPayload")
    expect(serializedHelper).not.toContain("future1mBars")
    expect(serializedHelper).not.toContain("futureLtfBars")
    expect(serializedHelper).not.toContain("realCutoffTs")
    expect(serializedHelper).not.toContain("XAUUSD")
    expect(serializedHelper).not.toContain("london_sweep_continuation")

    const store = createInMemoryQuestRepo([scenario])
    const testApp = buildTestApp(store.repo)

    const res = await testApp.handle(new Request("http://localhost/api/quests/daily-001"))
    expect(res.status).toBe(200)
    const raw = await res.text()
    expect(raw).not.toContain("sealedPayload")
    expect(raw).not.toContain("future1mBars")
    expect(raw).not.toContain("futureLtfBars")
    expect(raw).not.toContain("realCutoffTs")
    expect(raw).not.toContain("XAUUSD")
    const json = JSON.parse(raw) as { quest: { blindPayload: QuestBlindPayload }; reveal: unknown }
    expect(json.quest.blindPayload.ltfBars.length).toBe(1)
    expect(json.reveal).toBeNull()

    expect(isReservedQuestSlug("public")).toBe(true)
    expect(isReservedQuestSlug("me")).toBe(true)
    expect(isReservedQuestSlug("claim")).toBe(true)
    expect(isReservedQuestSlug("attempts")).toBe(true)
    expect(isReservedQuestSlug("daily-001")).toBe(false)
  })

  test("2. Curator present in chart_quest_curator_views gets isVerifiedOfficial = false and questPhiPoints = 0", async () => {
    const scenario = makeScenario()
    const store = createInMemoryQuestRepo([scenario])
    store.curatorViews.add(`${scenario.id}:curator-1`)
    const testApp = buildTestApp(store.repo)

    const res = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "curator-1",
          "x-test-handle": "mentor_curator"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as {
      attempt: { isVerifiedOfficial: boolean; questPhiPoints: number; outcome: string }
      isCuratorSpoiled: boolean
    }
    expect(data.isCuratorSpoiled).toBe(true)
    expect(data.attempt.isVerifiedOfficial).toBe(false)
    expect(data.attempt.questPhiPoints).toBe(0)
    expect(data.attempt.outcome).toBe("tp")
    expect(store.getSyncStats().milestoneSyncCalls).toBe(0)
  })

  test("3. Guest submit mints guestClaimToken ONLY on first attempt per (scenarioId, ipHash); claim succeeds once and rejects replay, expiry, and duplicate user", async () => {
    const scenario = makeScenario()
    const store = createInMemoryQuestRepo([scenario])
    const testApp = buildTestApp(store.repo)

    const firstGuestRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.42"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(firstGuestRes.status).toBe(200)
    const firstGuest = (await firstGuestRes.json()) as {
      attempt: { id: string; isVerifiedOfficial: boolean }
      guestClaimToken: string | null
    }
    expect(typeof firstGuest.guestClaimToken).toBe("string")
    expect(firstGuest.guestClaimToken!.length).toBeGreaterThan(20)
    expect(firstGuest.attempt.isVerifiedOfficial).toBe(false)

    const secondGuestRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.42"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(secondGuestRes.status).toBe(200)
    const secondGuest = (await secondGuestRes.json()) as {
      guestClaimToken: string | null
    }
    expect(secondGuest.guestClaimToken).toBeNull()

    const claimOkRes = await testApp.handle(
      new Request("http://localhost/api/quests/claim", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify({ guestClaimToken: firstGuest.guestClaimToken })
      })
    )
    expect(claimOkRes.status).toBe(200)
    const claimOk = (await claimOkRes.json()) as {
      claimed: boolean
      isVerifiedOfficial: boolean
      attempt: { userId: string | null; isVerifiedOfficial: boolean }
    }
    expect(claimOk.claimed).toBe(true)
    expect(claimOk.isVerifiedOfficial).toBe(true)
    expect(claimOk.attempt.userId).toBe("user-1")
    expect(store.getSyncStats().milestoneSyncCalls).toBe(1)

    const replayRes = await testApp.handle(
      new Request("http://localhost/api/quests/claim", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-2"
        },
        body: JSON.stringify({ guestClaimToken: firstGuest.guestClaimToken })
      })
    )
    expect(replayRes.status).toBe(409)

    const expiredToken = signGuestClaimToken(
      {
        attemptId: "att-expired",
        scenarioId: scenario.id,
        issuedAtMs: Date.now() - GUEST_CLAIM_TTL_MS - 5_000
      },
      TEST_SECRET
    )
    const expiredRes = await testApp.handle(
      new Request("http://localhost/api/quests/claim", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-2"
        },
        body: JSON.stringify({ guestClaimToken: expiredToken })
      })
    )
    expect(expiredRes.status).toBe(400)

    const otherIpGuestRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "198.51.100.77"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    const otherIpGuest = (await otherIpGuestRes.json()) as { guestClaimToken: string | null }
    expect(otherIpGuest.guestClaimToken).toBeTruthy()

    const duplicateUserClaimRes = await testApp.handle(
      new Request("http://localhost/api/quests/claim", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify({ guestClaimToken: otherIpGuest.guestClaimToken })
      })
    )
    expect(duplicateUserClaimRes.status).toBe(409)
  })

  test("4. GET /api/quests/:slug/debrief returns 403 without a prior attempt and unlocks after submit", async () => {
    const scenario = makeScenario()
    const store = createInMemoryQuestRepo([scenario])
    const testApp = buildTestApp(store.repo)

    const blockedGuest = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/debrief")
    )
    expect(blockedGuest.status).toBe(403)

    const blockedMember = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/debrief", {
        headers: { "x-test-user-id": "user-1" }
      })
    )
    expect(blockedMember.status).toBe(403)

    const submitRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(submitRes.status).toBe(200)

    const postCommentRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/debrief", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify({ body: "Waited for London sweep confirmation." })
      })
    )
    expect(postCommentRes.status).toBe(200)

    const unlockedRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/debrief", {
        headers: { "x-test-user-id": "user-1" }
      })
    )
    expect(unlockedRes.status).toBe(200)
    const unlockedJson = (await unlockedRes.json()) as { comments: { body: string }[] }
    expect(unlockedJson.comments.length).toBe(1)
    expect(unlockedJson.comments[0]?.body).toBe("Waited for London sweep confirmation.")
  })

  test("5. GET /api/embed/shell/q/:slug returns 403 + frame-ancestors 'none' when disabled, and 200 + dynamic CSP without X-Frame-Options when enabled", async () => {
    clearEmbedShellCache()
    const enabledScenario = makeScenario({
      id: "scn-embed-on",
      slug: "embed-allowed",
      embedEnabled: true,
      visibility: "public",
      embedAllowedOrigins: ["https://partner.example.com"]
    })
    const disabledScenario = makeScenario({
      id: "scn-embed-off",
      slug: "embed-blocked",
      embedEnabled: false,
      visibility: "public",
      embedAllowedOrigins: null
    })
    const memberOnlyScenario = makeScenario({
      id: "scn-member",
      slug: "member-only-quest",
      embedEnabled: true,
      visibility: "member_only",
      embedAllowedOrigins: null
    })

    const store = createInMemoryQuestRepo([
      enabledScenario,
      disabledScenario,
      memberOnlyScenario
    ])
    const testApp = buildTestApp(store.repo)

    const disabledRes = await testApp.handle(
      new Request("http://localhost/api/embed/shell/q/embed-blocked")
    )
    expect(disabledRes.status).toBe(403)
    expect(disabledRes.headers.get("content-security-policy")).toBe("frame-ancestors 'none'")
    expect(disabledRes.headers.get("x-frame-options")).toBeNull()

    const memberOnlyRes = await testApp.handle(
      new Request("http://localhost/api/embed/shell/q/member-only-quest")
    )
    expect(memberOnlyRes.status).toBe(403)
    expect(memberOnlyRes.headers.get("content-security-policy")).toBe("frame-ancestors 'none'")
    expect(memberOnlyRes.headers.get("x-frame-options")).toBeNull()

    const enabledRes = await testApp.handle(
      new Request("http://localhost/api/embed/shell/q/embed-allowed")
    )
    expect(enabledRes.status).toBe(200)
    expect(enabledRes.headers.get("content-type")).toContain("text/html")
    expect(enabledRes.headers.get("content-security-policy")).toBe(
      "frame-ancestors 'self' https://partner.example.com"
    )
    expect(enabledRes.headers.get("x-frame-options")).toBeNull()
    const html = await enabledRes.text()
    expect(html).toContain("<div id=\"root\"></div>")

    const embedHeaders: Record<string, string | number | undefined> = {}
    applyBaselineSecurityHeaders(embedHeaders, "/api/embed/shell/q/embed-allowed", "req-embed-1")
    expect(embedHeaders["x-frame-options"]).toBeUndefined()
    expect(embedHeaders["x-content-type-options"]).toBe("nosniff")

    const normalHeaders: Record<string, string | number | undefined> = {}
    applyBaselineSecurityHeaders(normalHeaders, "/api/quests/daily-001", "req-normal-1")
    expect(normalHeaders["x-frame-options"]).toBe("DENY")
  })

  test("6. Supports public listing, stats gating, calibration, save-playbook, funnel, TMA auth, and reserved slug rejection", async () => {
    const daily = makeScenario({ id: "scn-daily", slug: "daily-001", kind: "daily" })
    const campaign = makeScenario({
      id: "scn-camp",
      slug: "nfp-gold-trap",
      questNumber: null,
      kind: "campaign",
      activeDateKey: null,
      title: "NFP Gold Trap"
    })
    const memberOnly = makeScenario({
      id: "scn-priv",
      slug: "member-drill",
      questNumber: null,
      kind: "campaign",
      visibility: "member_only",
      embedEnabled: false
    })
    const store = createInMemoryQuestRepo([daily, campaign, memberOnly])
    const testApp = buildTestApp(store.repo)

    const publicRes = await testApp.handle(new Request("http://localhost/api/quests/public"))
    expect(publicRes.status).toBe(200)
    const publicJson = (await publicRes.json()) as {
      daily: { slug: string } | null
      campaigns: { slug: string }[]
    }
    expect(publicJson.daily?.slug).toBe("daily-001")
    expect(publicJson.campaigns.map((c) => c.slug)).toEqual(["nfp-gold-trap"])

    const memberGateRes = await testApp.handle(new Request("http://localhost/api/quests/member-drill"))
    expect(memberGateRes.status).toBe(401)

    const tmaInitData = makeSignedTelegramInitData(777001, "trader_one")
    const tmaMemberRes = await testApp.handle(
      new Request("http://localhost/api/quests/member-drill", {
        headers: { authorization: `tma ${tmaInitData}` }
      })
    )
    expect(tmaMemberRes.status).toBe(200)

    const reservedSubmit = await testApp.handle(
      new Request("http://localhost/api/quests/public/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(reservedSubmit.status).toBe(400)

    const statsBefore = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/stats")
    )
    expect(statsBefore.status).toBe(200)
    const statsBeforeJson = (await statsBefore.json()) as {
      unlocked: boolean
      cohortStats: unknown
      leaderboard: unknown[]
    }
    expect(statsBeforeJson.unlocked).toBe(false)
    expect(statsBeforeJson.cohortStats).toBeNull()
    expect(statsBeforeJson.leaderboard).toEqual([])

    const memberSubmit = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(memberSubmit.status).toBe(200)
    const memberSubmitJson = (await memberSubmit.json()) as {
      attempt: { id: string; isVerifiedOfficial: boolean }
      reveal: { unmask: { symbol: string }; futureLtfBars: unknown[] }
    }
    expect(memberSubmitJson.attempt.isVerifiedOfficial).toBe(true)
    expect(memberSubmitJson.reveal.unmask.symbol).toBe("XAUUSD")
    expect(memberSubmitJson.reveal.futureLtfBars.length).toBe(2)

    const dupMemberSubmit = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(dupMemberSubmit.status).toBe(409)

    const statsAfter = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/stats", {
        headers: { "x-test-user-id": "user-1" }
      })
    )
    expect(statsAfter.status).toBe(200)
    const statsAfterJson = (await statsAfter.json()) as {
      unlocked: boolean
      participantCount: number
      leaderboard: { userId: string; rank: number }[]
      callerRank: number | null
    }
    expect(statsAfterJson.unlocked).toBe(true)
    expect(statsAfterJson.participantCount).toBe(1)
    expect(statsAfterJson.leaderboard[0]?.userId).toBe("user-1")
    expect(statsAfterJson.callerRank).toBe(1)

    const savePbRes = await testApp.handle(
      new Request(
        `http://localhost/api/quests/attempts/${memberSubmitJson.attempt.id}/save-playbook`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-test-user-id": "user-1"
          },
          body: JSON.stringify({
            playbookId: "pb-1",
            lessonNote: "Sweep of Asian low held cleanly before London impulse."
          })
        }
      )
    )
    expect(savePbRes.status).toBe(200)
    expect(store.studyCases.size).toBe(1)

    const calibRes = await testApp.handle(
      new Request("http://localhost/api/quests/me/calibration", {
        headers: { "x-test-user-id": "user-1" }
      })
    )
    expect(calibRes.status).toBe(200)
    const calibJson = (await calibRes.json()) as {
      calibrationBins: { label: string; count: number }[]
      perRegime: { regimeTag: string; count: number }[]
      recentAttempts: { symbol: string }[]
    }
    expect(calibJson.calibrationBins.length).toBe(3)
    expect(calibJson.perRegime[0]?.regimeTag).toBe("london_sweep_continuation")
    expect(calibJson.recentAttempts[0]?.symbol).toBe("XAUUSD")

    const funnelRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/funnel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventType: "view",
          sourceSurface: "embed",
          embedHost: "https://partner.example.com/page"
        })
      })
    )
    expect(funnelRes.status).toBe(200)
    expect(store.funnelEvents.some((e) => e.eventType === "view" && e.embedHost === "partner.example.com")).toBe(true)
  })

  test("7. Concurrent guest submits from same IP serialize atomically: only 1 claim token minted and 4th hits 429 cap", async () => {
    const scenario = makeScenario()
    const store = createInMemoryQuestRepo([scenario])
    const testApp = buildTestApp(store.repo)

    const makeReq = () =>
      testApp.handle(
        new Request("http://localhost/api/quests/daily-001/submit", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "cf-connecting-ip": "203.0.113.99"
          },
          body: JSON.stringify(VALID_LONG_TICKET)
        })
      )

    const responses = await Promise.all([makeReq(), makeReq(), makeReq(), makeReq()])
    const statuses = responses.map((r) => r.status).sort((a, b) => a - b)
    expect(statuses).toEqual([200, 200, 200, 429])

    const okPayloads = await Promise.all(
      responses
        .filter((r) => r.status === 200)
        .map((r) => r.json() as Promise<{ guestClaimToken: string | null }>)
    )
    const mintedTokens = okPayloads.filter((p) => typeof p.guestClaimToken === "string")
    expect(mintedTokens.length).toBe(1)
  })

  test("8. Archived and closed quests yield isVerifiedOfficial = false and questPhiPoints = 0 on both submit and claim", async () => {
    const archivedScenario = makeScenario({
      id: "scn-archived",
      slug: "daily-archived",
      status: "archived",
      closesAt: null
    })
    const expiredCampaign = makeScenario({
      id: "scn-expired",
      slug: "campaign-closed",
      kind: "campaign",
      questNumber: null,
      activeDateKey: null,
      status: "published",
      closesAt: new Date(Date.now() - 60_000)
    })
    const soonArchived = makeScenario({
      id: "scn-soon-arch",
      slug: "daily-soon-archived",
      status: "published",
      closesAt: null
    })
    const store = createInMemoryQuestRepo([archivedScenario, expiredCampaign, soonArchived])
    const testApp = buildTestApp(store.repo)

    const archSubmitRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-archived/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(archSubmitRes.status).toBe(200)
    const archSubmit = (await archSubmitRes.json()) as {
      attempt: { isVerifiedOfficial: boolean; questPhiPoints: number }
    }
    expect(archSubmit.attempt.isVerifiedOfficial).toBe(false)
    expect(archSubmit.attempt.questPhiPoints).toBe(0)

    const closedSubmitRes = await testApp.handle(
      new Request("http://localhost/api/quests/campaign-closed/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(closedSubmitRes.status).toBe(200)
    const closedSubmit = (await closedSubmitRes.json()) as {
      attempt: { isVerifiedOfficial: boolean; questPhiPoints: number }
    }
    expect(closedSubmit.attempt.isVerifiedOfficial).toBe(false)
    expect(closedSubmit.attempt.questPhiPoints).toBe(0)

    const guestOpenRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-soon-archived/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "198.51.100.20"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    const guestOpen = (await guestOpenRes.json()) as {
      guestClaimToken: string | null
      attempt: { questPhiPoints: number }
    }
    expect(guestOpen.guestClaimToken).toBeTruthy()
    expect(guestOpen.attempt.questPhiPoints).toBeGreaterThan(0)

    store.scenarios.set(soonArchived.id, { ...soonArchived, status: "archived" })

    const claimAfterArchiveRes = await testApp.handle(
      new Request("http://localhost/api/quests/claim", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-2"
        },
        body: JSON.stringify({ guestClaimToken: guestOpen.guestClaimToken })
      })
    )
    expect(claimAfterArchiveRes.status).toBe(200)
    const claimAfterArchive = (await claimAfterArchiveRes.json()) as {
      claimed: boolean
      isVerifiedOfficial: boolean
      attempt: { isVerifiedOfficial: boolean; questPhiPoints: number }
    }
    expect(claimAfterArchive.claimed).toBe(true)
    expect(claimAfterArchive.isVerifiedOfficial).toBe(false)
    expect(claimAfterArchive.attempt.isVerifiedOfficial).toBe(false)
    expect(claimAfterArchive.attempt.questPhiPoints).toBe(0)
    expect(store.getSyncStats().milestoneSyncCalls).toBe(0)
  })

  test("9. Enforces member_only 401 on debrief and blocks cross-user ?attemptId= unlock on stats and debrief", async () => {
    const publicScenario = makeScenario({ id: "scn-pub", slug: "daily-001", visibility: "public" })
    const memberScenario = makeScenario({
      id: "scn-mem",
      slug: "member-drill",
      visibility: "member_only",
      embedEnabled: false
    })
    const store = createInMemoryQuestRepo([publicScenario, memberScenario])
    const testApp = buildTestApp(store.repo)

    const guestMemberDebrief = await testApp.handle(
      new Request("http://localhost/api/quests/member-drill/debrief")
    )
    expect(guestMemberDebrief.status).toBe(401)

    const user1SubmitRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    const user1Submit = (await user1SubmitRes.json()) as { attempt: { id: string } }

    const guestCrossDebrief = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/debrief?attemptId=${user1Submit.attempt.id}`
      )
    )
    expect(guestCrossDebrief.status).toBe(403)

    const user2CrossDebrief = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/debrief?attemptId=${user1Submit.attempt.id}`,
        { headers: { "x-test-user-id": "user-2" } }
      )
    )
    expect(user2CrossDebrief.status).toBe(403)

    const user2CrossStats = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/stats?attemptId=${user1Submit.attempt.id}`,
        { headers: { "x-test-user-id": "user-2" } }
      )
    )
    expect(user2CrossStats.status).toBe(200)
    const user2StatsJson = (await user2CrossStats.json()) as {
      unlocked: boolean
      callerRank: number | null
    }
    expect(user2StatsJson.unlocked).toBe(false)
    expect(user2StatsJson.callerRank).toBeNull()

    const guestOwnSubmitRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "198.51.100.88"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    const guestOwnSubmit = (await guestOwnSubmitRes.json()) as {
      attempt: { id: string }
      attemptViewToken: string | null
    }
    expect(typeof guestOwnSubmit.attemptViewToken).toBe("string")
    expect(guestOwnSubmit.attemptViewToken!.length).toBeGreaterThan(20)

    const guestRawIdDebrief = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/debrief?attemptId=${guestOwnSubmit.attempt.id}`
      )
    )
    expect(guestRawIdDebrief.status).toBe(403)

    const guestRawIdStats = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/stats?attemptId=${guestOwnSubmit.attempt.id}`
      )
    )
    expect(guestRawIdStats.status).toBe(200)
    const guestRawIdStatsJson = (await guestRawIdStats.json()) as { unlocked: boolean }
    expect(guestRawIdStatsJson.unlocked).toBe(false)

    const guestTokenDebrief = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/debrief?attemptToken=${encodeURIComponent(guestOwnSubmit.attemptViewToken!)}`
      )
    )
    expect(guestTokenDebrief.status).toBe(200)

    const guestTokenStats = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/stats?attemptToken=${encodeURIComponent(guestOwnSubmit.attemptViewToken!)}`
      )
    )
    const guestTokenStatsJson = (await guestTokenStats.json()) as { unlocked: boolean }
    expect(guestTokenStatsJson.unlocked).toBe(true)

    const tamperedTokenDebrief = await testApp.handle(
      new Request(
        `http://localhost/api/quests/daily-001/debrief?attemptToken=${encodeURIComponent(guestOwnSubmit.attemptViewToken! + "x")}`
      )
    )
    expect(tamperedTokenDebrief.status).toBe(403)
  })

  test("10. Metadata-only endpoints avoid full scenario JSONB lookups and embed revocation takes effect immediately without cache clear", async () => {
    const scenario = makeScenario({
      id: "scn-meta",
      slug: "meta-embed-quest",
      embedEnabled: true,
      visibility: "public",
      embedAllowedOrigins: ["https://partner.example.com"]
    })
    const store = createInMemoryQuestRepo([scenario])
    const testApp = buildTestApp(store.repo)

    store.resetLookupStats()
    await testApp.handle(new Request("http://localhost/api/quests/meta-embed-quest/stats"))
    await testApp.handle(new Request("http://localhost/api/quests/meta-embed-quest/debrief"))
    await testApp.handle(
      new Request("http://localhost/api/quests/meta-embed-quest/funnel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eventType: "view" })
      })
    )
    const firstEmbed = await testApp.handle(
      new Request("http://localhost/api/embed/shell/q/meta-embed-quest")
    )
    expect(firstEmbed.status).toBe(200)
    expect(store.getLookupStats().fullScenarioBySlugCalls).toBe(0)
    expect(store.getLookupStats().metaScenarioBySlugCalls).toBe(4)

    store.scenarios.set(scenario.id, { ...scenario, embedEnabled: false })
    const revokedEmbed = await testApp.handle(
      new Request("http://localhost/api/embed/shell/q/meta-embed-quest")
    )
    expect(revokedEmbed.status).toBe(403)
    expect(revokedEmbed.headers.get("content-security-policy")).toBe("frame-ancestors 'none'")
    expect(revokedEmbed.headers.get("x-frame-options")).toBeNull()
  })

  test("11. selectMissingSystemChallengeTemplates backfills CHART_QUEST_WEEK_TEMPLATE for already-seeded weeks", () => {
    const freshWeek = selectMissingSystemChallengeTemplates("2026-12-14", [])
    expect(freshWeek.some((t) => t.ruleType === "chart_quest_week")).toBe(true)

    const alreadySeededWithoutQuest = selectMissingSystemChallengeTemplates("2026-12-14", [
      "iron-desk-5d",
      "zero-impulsive-week",
      "oracle-of-the-week"
    ])
    expect(alreadySeededWithoutQuest).toEqual([CHART_QUEST_WEEK_TEMPLATE])

    const alreadyHasQuest = selectMissingSystemChallengeTemplates("2026-12-14", [
      "iron-desk-5d",
      CHART_QUEST_WEEK_TEMPLATE.slug
    ])
    expect(alreadyHasQuest).toEqual([])
  })

  test("12. Exempts HMAC-verified unlinked TMA callers from Turnstile while enforcing Turnstile for web guests", async () => {
    const scenario = makeScenario()
    const store = createInMemoryQuestRepo([scenario])
    const testApp = buildTestApp(store.repo, {
      turnstileSecret: "test-turnstile-secret",
      verifyTurnstile: async (token, _ip, secret) => {
        if (!secret) return true
        return token === "valid-cf-token"
      }
    })

    const unlinkedTmaInitData = makeSignedTelegramInitData(999888, "unlinked_tma_user")
    const tmaRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `tma ${unlinkedTmaInitData}`,
          "cf-connecting-ip": "203.0.113.55"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(tmaRes.status).toBe(200)
    const tmaJson = (await tmaRes.json()) as {
      attempt: { sourceSurface: string; userId: string | null }
      attemptViewToken: string | null
    }
    expect(tmaJson.attempt.userId).toBeNull()
    expect(tmaJson.attempt.sourceSurface).toBe("tma")
    expect(typeof tmaJson.attemptViewToken).toBe("string")

    const guestNoTokenRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.56"
        },
        body: JSON.stringify(VALID_LONG_TICKET)
      })
    )
    expect(guestNoTokenRes.status).toBe(403)
    const guestNoTokenJson = (await guestNoTokenRes.json()) as { code: string }
    expect(guestNoTokenJson.code).toBe("TurnstileFailed")

    const guestValidTokenRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.57"
        },
        body: JSON.stringify({
          ...VALID_LONG_TICKET,
          turnstileToken: "valid-cf-token"
        })
      })
    )
    expect(guestValidTokenRes.status).toBe(200)
  })

  test("13. POST /api/quests/:slug/funnel validates sourceSurface against ALLOWED_SOURCE_SURFACES and enforces 401 on member_only quests", async () => {
    const publicScenario = makeScenario({ id: "scn-pub", slug: "daily-001", visibility: "public" })
    const memberScenario = makeScenario({
      id: "scn-mem",
      slug: "member-drill",
      visibility: "member_only",
      embedEnabled: false
    })
    const store = createInMemoryQuestRepo([publicScenario, memberScenario])
    const testApp = buildTestApp(store.repo)

    const invalidSurfaceRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/funnel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventType: "view",
          sourceSurface: "bogus_surface"
        })
      })
    )
    expect(invalidSurfaceRes.status).toBe(400)

    const omittedSurfaceRes = await testApp.handle(
      new Request("http://localhost/api/quests/daily-001/funnel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eventType: "register_converted" })
      })
    )
    expect(omittedSurfaceRes.status).toBe(200)
    expect(
      store.funnelEvents.some(
        (e) => e.eventType === "register_converted" && e.sourceSurface === "web_public"
      )
    ).toBe(true)

    const guestMemberFunnel = await testApp.handle(
      new Request("http://localhost/api/quests/member-drill/funnel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eventType: "view", sourceSurface: "web_member" })
      })
    )
    expect(guestMemberFunnel.status).toBe(401)
    const guestMemberFunnelJson = (await guestMemberFunnel.json()) as { code: string }
    expect(guestMemberFunnelJson.code).toBe("UnauthorizedError")

    const authMemberFunnel = await testApp.handle(
      new Request("http://localhost/api/quests/member-drill/funnel", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "user-1"
        },
        body: JSON.stringify({ eventType: "view", sourceSurface: "web_member" })
      })
    )
    expect(authMemberFunnel.status).toBe(200)
  })

  test("14. createPgQuestRepository fetches public campaigns separately from 60-capped dailies and merges them", async () => {
    const dailyRow = {
      id: "scn-d-1",
      slug: "daily-001",
      questNumber: 1,
      kind: "daily",
      status: "published",
      visibility: "public",
      embedEnabled: true,
      title: "Daily 1",
      difficulty: "standard",
      activeDateKey: "2026-12-18",
      publishedAt: new Date("2026-12-18T00:00:00.000Z"),
      closesAt: null,
      sessionLabel: "London Open",
      htfTf: "4h",
      mtfTf: "1h",
      ltfTf: "15m",
      createdAt: new Date("2026-12-18T00:00:00.000Z"),
      updatedAt: new Date("2026-12-18T00:00:00.000Z")
    }
    const campaignRow = {
      ...dailyRow,
      id: "scn-c-1",
      slug: "campaign-001",
      questNumber: null,
      kind: "campaign",
      activeDateKey: null,
      title: "Campaign 1"
    }

    let selectCount = 0
    const captured: { dailyLimit: number | null } = { dailyLimit: null }
    const mockDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            orderBy: () => {
              selectCount += 1
              if (selectCount === 1) {
                return {
                  limit: async (n: number) => {
                    captured.dailyLimit = n
                    return [dailyRow]
                  }
                }
              }
              return Promise.resolve([campaignRow])
            }
          })
        })
      })
    } as unknown as Parameters<typeof createPgQuestRepository>[0]["db"]

    const pgRepo = createPgQuestRepository({
      db: mockDb,
      onOfficialAttemptRecorded: async () => undefined,
      loadUserQuestStats: async () => ({
        totalCompleted: 0,
        questStreak: 0,
        longestQuestStreak: 0,
        streakFreezesAvailable: 0,
        rolling20Brier: null,
        avgProcessScore: null,
        todayDailyQuestDone: false
      })
    })

    const merged = await pgRepo.listPublicScenarios()
    expect(selectCount).toBe(2)
    expect(captured.dailyLimit).toBe(60)
    expect(merged.map((r) => r.id)).toEqual(["scn-d-1", "scn-c-1"])
  })
})
