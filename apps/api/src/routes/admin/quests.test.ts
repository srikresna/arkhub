import { describe, expect, test } from "bun:test"
import { Elysia } from "elysia"
import { Effect, Exit } from "effect"
import {
  DatabaseError,
  ForbiddenError,
  UnauthorizedError,
  type QuestBlindPayload,
  type QuestSealedPayload
} from "@phark/shared"
import type { QuestScenarioRecord } from "../../services/questService"
import {
  QUEST_PROMOTION_ADVISORY_LOCK_ID,
  computeDailyQuestBroadcastRunAt,
  createPgQuestPromotionStore,
  promoteDailyQuestForDateEffect,
  type BroadcastDailyQuestPayload,
  type QuestPromotionStore
} from "../../services/questScheduler"
import {
  createAdminQuestRoutes,
  createPgAdminQuestRepository,
  isValidCalendarDateKey,
  mapMentorAuthExit,
  type AdminQuestBuildRequestRecord,
  type AdminQuestRepository
} from "./quests"
import {
  createQuestsInternalRoutes,
  verifyInternalIngestToken,
  type QuestsInternalRepository
} from "../questsInternal"

const TEST_INGEST_SECRET = "super-secret-ark-ingest-token-32-chars"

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

function makeSealedPayload(overrides: Partial<QuestSealedPayload> = {}): QuestSealedPayload {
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
    mentorNote: "Initial curator note.",
    futureLtfBars: [
      { t: 1700008200, o: 100.0, h: 101.2, l: 99.8, c: 101.0, v: 200 },
      { t: 1700009100, o: 101.0, h: 102.5, l: 100.8, c: 102.2, v: 240 }
    ],
    future1mBars: [
      { t: 1700007360, o: 100.0, h: 100.8, l: 99.7, c: 100.6, v: 40 },
      { t: 1700007420, o: 100.6, h: 102.4, l: 100.5, c: 102.2, v: 60 }
    ],
    ...overrides
  }
}

function makeScenario(overrides: Partial<QuestScenarioRecord> = {}): QuestScenarioRecord {
  const now = new Date("2026-12-18T00:00:00.000Z")
  return {
    id: "scn-1",
    slug: "daily-001",
    questNumber: null,
    kind: "daily",
    status: "draft",
    visibility: "public",
    embedEnabled: true,
    embedAllowedOrigins: null,
    title: "Daily Quest Draft",
    difficulty: "standard",
    activeDateKey: null,
    publishedAt: null,
    closesAt: null,
    blindPayload: makeBlindPayload(),
    sealedPayload: makeSealedPayload(),
    createdByUserId: "mentor-1",
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

function createInMemoryPromotionStore(initial: QuestScenarioRecord[]) {
  const scenarios = new Map<string, QuestScenarioRecord>(initial.map((s) => [s.id, { ...s }]))
  const jobs: { id: string; type: string; payload: BroadcastDailyQuestPayload }[] = []
  let locked = false
  const lockAttempts: number[] = []
  let unlockCount = 0
  let failOnPromote = false
  let failOnEnqueue = false

  const store: QuestPromotionStore = {
    tryAcquireLock: async (lockId) => {
      lockAttempts.push(lockId)
      if (locked) return null
      locked = true
      return {
        release: async () => {
          locked = false
          unlockCount += 1
        }
      }
    },
    findPublishedDailyForDate: async (utcDateKey) => {
      for (const s of scenarios.values()) {
        if (
          s.kind === "daily" &&
          (s.status === "published" || s.status === "archived") &&
          s.activeDateKey === utcDateKey
        ) {
          return { id: s.id, slug: s.slug, questNumber: s.questNumber, title: s.title }
        }
      }
      return null
    },
    findNextPromotionCandidate: async (utcDateKey) => {
      const dailyList = Array.from(scenarios.values()).filter((s) => s.kind === "daily")
      const byOldest = (a: QuestScenarioRecord, b: QuestScenarioRecord) => {
        const diff = a.createdAt.getTime() - b.createdAt.getTime()
        return diff !== 0 ? diff : a.id.localeCompare(b.id)
      }

      const scheduled = dailyList
        .filter((s) => s.status === "scheduled" && s.activeDateKey === utcDateKey)
        .sort(byOldest)[0]
      if (scheduled) return { id: scheduled.id }

      const approved = dailyList.filter((s) => s.status === "approved").sort(byOldest)[0]
      if (approved) return { id: approved.id }

      const draft = dailyList.filter((s) => s.status === "draft").sort(byOldest)[0]
      if (draft) return { id: draft.id }

      return null
    },
    promoteScenarioAndEnqueueBroadcast: async (scenarioId, utcDateKey, now) => {
      if (failOnPromote) {
        throw new Error("Simulated promote failure")
      }
      const existing = scenarios.get(scenarioId)
      if (!existing) throw new Error("Missing scenario")

      const txScenarios = new Map<string, QuestScenarioRecord>(
        Array.from(scenarios.entries()).map(([k, v]) => [k, { ...v }])
      )

      for (const [id, s] of txScenarios.entries()) {
        if (
          id !== scenarioId &&
          s.kind === "daily" &&
          s.activeDateKey === utcDateKey &&
          (s.status === "draft" || s.status === "approved" || s.status === "scheduled")
        ) {
          txScenarios.set(id, { ...s, activeDateKey: null, updatedAt: now })
        }
      }

      for (const [id, s] of txScenarios.entries()) {
        if (id !== scenarioId && s.kind === "daily" && s.activeDateKey === utcDateKey) {
          const err = new Error("unique violation") as Error & { code?: string }
          err.code = "23505"
          throw err
        }
      }

      let maxNum = 0
      for (const s of txScenarios.values()) {
        if (typeof s.questNumber === "number" && s.questNumber > maxNum) {
          maxNum = s.questNumber
        }
      }
      const nextNum = existing.questNumber ?? maxNum + 1
      const updated: QuestScenarioRecord = {
        ...existing,
        questNumber: nextNum,
        status: "published",
        activeDateKey: utcDateKey,
        publishedAt: now,
        updatedAt: now
      }
      txScenarios.set(updated.id, updated)

      if (failOnEnqueue) {
        throw new Error("Simulated bot_jobs insert failure")
      }

      const jobId = `job-${jobs.length + 1}`
      for (const [k, v] of txScenarios.entries()) {
        scenarios.set(k, v)
      }
      jobs.push({
        id: jobId,
        type: "broadcast_daily_quest",
        payload: {
          scenarioId: updated.id,
          slug: updated.slug,
          questNumber: nextNum,
          title: updated.title
        }
      })
      return {
        id: updated.id,
        slug: updated.slug,
        questNumber: nextNum,
        title: updated.title,
        jobId
      }
    }
  }

  return {
    store,
    scenarios,
    jobs,
    isLocked: () => locked,
    setLocked: (val: boolean) => {
      locked = val
    },
    setFailOnPromote: (val: boolean) => {
      failOnPromote = val
    },
    setFailOnEnqueue: (val: boolean) => {
      failOnEnqueue = val
    },
    getLockAttempts: () => lockAttempts,
    getUnlockCount: () => unlockCount
  }
}

function createInMemoryCuratorStore(initialScenarios: QuestScenarioRecord[]) {
  const scenarios = new Map<string, QuestScenarioRecord>(
    initialScenarios.map((s) => [s.id, { ...s, sealedPayload: { ...s.sealedPayload } }])
  )
  const curatorViews = new Map<string, { scenarioId: string; userId: string; viewedAt: Date }>()
  const userAttemptedScenarios = new Set<string>()
  const buildRequests = new Map<string, AdminQuestBuildRequestRecord>()
  const attemptCounts = new Map<string, number>()
  let simulateDeleteToctou = false
  const funnelEvents: {
    scenarioId: string
    eventType: "view" | "start" | "submit" | "claim" | "register_converted"
    embedHost: string | null
  }[] = []

  const adminRepo: AdminQuestRepository = {
    listQuests: async (filters) => {
      const list = Array.from(scenarios.values())
        .filter((s) => {
          if (filters.status && s.status !== filters.status) return false
          if (filters.kind && s.kind !== filters.kind) return false
          if (filters.visibility && s.visibility !== filters.visibility) return false
          return true
        })
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())

      return list.map((s) => {
        const events = funnelEvents.filter((e) => e.scenarioId === s.id)
        const summary = { view: 0, start: 0, submit: 0, claim: 0, register_converted: 0 }
        for (const e of events) summary[e.eventType] += 1
        const viewerHasViewedOrAttempted = Boolean(
          filters.viewerUserId &&
            (curatorViews.has(`${s.id}:${filters.viewerUserId}`) ||
              userAttemptedScenarios.has(`${s.id}:${filters.viewerUserId}`))
        )
        const redactLiveSpoiler = s.status === "published" && !viewerHasViewedOrAttempted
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
          createdByUserId: s.createdByUserId,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          sessionLabel: s.blindPayload.sessionLabel,
          htfTf: s.blindPayload.htfTf,
          mtfTf: s.blindPayload.mtfTf,
          ltfTf: s.blindPayload.ltfTf,
          symbol: redactLiveSpoiler ? null : s.sealedPayload.symbol,
          assetClass: redactLiveSpoiler ? null : s.sealedPayload.assetClass,
          optimalRegime: redactLiveSpoiler ? null : s.sealedPayload.optimalRegime,
          regimeTag: redactLiveSpoiler ? null : s.sealedPayload.regimeTag,
          mentorNote: redactLiveSpoiler ? null : (s.sealedPayload.mentorNote ?? null),
          attemptCount: attemptCounts.get(s.id) ?? 0,
          funnelSummary: summary
        }
      })
    },
    findQuestById: async (id) => scenarios.get(id) ?? null,
    upsertCuratorView: async (scenarioId, userId, viewedAt) => {
      curatorViews.set(`${scenarioId}:${userId}`, { scenarioId, userId, viewedAt })
    },
    updateQuest: async (id, patch, options) => {
      const existing = scenarios.get(id)
      if (!existing) return null
      if (patch.slug && patch.slug !== existing.slug) {
        for (const other of scenarios.values()) {
          if (other.id !== id && other.slug === patch.slug) {
            const err = new Error("duplicate slug") as Error & { code?: string }
            err.code = "23505"
            throw err
          }
        }
      }
      let nextQuestNumber = existing.questNumber
      if (
        options?.assignQuestNumberIfMissing &&
        existing.kind === "daily" &&
        existing.questNumber === null
      ) {
        let maxNum = 0
        for (const other of scenarios.values()) {
          if (typeof other.questNumber === "number" && other.questNumber > maxNum) {
            maxNum = other.questNumber
          }
        }
        nextQuestNumber = maxNum + 1
      }
      const next: QuestScenarioRecord = {
        ...existing,
        ...patch,
        questNumber: nextQuestNumber,
        sealedPayload: patch.sealedPayload ?? existing.sealedPayload
      }
      scenarios.set(id, next)
      return next
    },
    deleteQuest: async (id) => {
      if (simulateDeleteToctou) return false
      const target = scenarios.get(id)
      if (!target || (target.status !== "draft" && target.status !== "archived")) {
        return false
      }
      return scenarios.delete(id)
    },
    createBuildRequest: async (record) => {
      buildRequests.set(record.id, record)
      return record
    },
    listBuildRequests: async (filters) => {
      return Array.from(buildRequests.values())
        .filter((r) => (!filters.status ? true : r.status === filters.status))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, filters.limit)
    },
    getQuestFunnel: async (scenarioId) => {
      const events = funnelEvents.filter((e) => e.scenarioId === scenarioId)
      const byEventType = { view: 0, start: 0, submit: 0, claim: 0, register_converted: 0 }
      const hostMap = new Map<
        string,
        {
          embedHost: string
          view: number
          start: number
          submit: number
          claim: number
          register_converted: number
          total: number
        }
      >()
      for (const e of events) {
        byEventType[e.eventType] += 1
        const host = e.embedHost ?? "direct"
        const bucket = hostMap.get(host) ?? {
          embedHost: host,
          view: 0,
          start: 0,
          submit: 0,
          claim: 0,
          register_converted: 0,
          total: 0
        }
        bucket[e.eventType] += 1
        bucket.total += 1
        hostMap.set(host, bucket)
      }
      return {
        byEventType,
        byEmbedHost: Array.from(hostMap.values()).sort((a, b) => b.total - a.total),
        totalEvents: events.length
      }
    }
  }

  const internalRepo: QuestsInternalRepository = {
    createDraftScenario: async (input) => {
      for (const other of scenarios.values()) {
        if (other.slug === input.scenario.slug) {
          const err = new Error("duplicate slug") as Error & { code?: string }
          err.code = "23505"
          throw err
        }
      }
      scenarios.set(input.scenario.id, input.scenario)
      if (input.buildRequestId) {
        const req = buildRequests.get(input.buildRequestId)
        if (req) {
          buildRequests.set(req.id, {
            ...req,
            status: "completed",
            scenarioId: input.scenario.id,
            errorMessage: null,
            updatedAt: input.scenario.createdAt
          })
        }
      }
      return input.scenario
    },
    listPendingBuildRequests: async (limit) => {
      return Array.from(buildRequests.values())
        .filter((r) => r.status === "pending")
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(0, limit)
    },
    updateBuildRequest: async (id, patch) => {
      const existing = buildRequests.get(id)
      if (!existing) return null
      const updated: AdminQuestBuildRequestRecord = {
        ...existing,
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.scenarioId !== undefined ? { scenarioId: patch.scenarioId } : {}),
        ...(patch.errorMessage !== undefined ? { errorMessage: patch.errorMessage } : {}),
        updatedAt: patch.updatedAt
      }
      buildRequests.set(id, updated)
      return updated
    }
  }

  return {
    adminRepo,
    internalRepo,
    scenarios,
    curatorViews,
    userAttemptedScenarios,
    buildRequests,
    attemptCounts,
    funnelEvents,
    setSimulateDeleteToctou: (val: boolean) => {
      simulateDeleteToctou = val
    }
  }
}

function buildAdminTestApp(repo: AdminQuestRepository) {
  const routes = createAdminQuestRoutes({
    repo,
    authorizeMentor: async (headers) => {
      const role = headers.get("x-test-role")
      const userId = headers.get("x-test-user-id")
      if (!userId) {
        return { ok: false, status: 401, code: "UnauthorizedError", error: "Authentication required" }
      }
      if (role !== "mentor" && role !== "admin") {
        return { ok: false, status: 403, code: "ForbiddenError", error: "Mentor permission required" }
      }
      return {
        ok: true,
        userId,
        isAdmin: role === "admin",
        isMentor: true
      }
    }
  })
  return new Elysia({ prefix: "/api/admin" }).use(routes)
}

function buildInternalTestApp(repo: QuestsInternalRepository, secret: string | null = TEST_INGEST_SECRET) {
  const routes = createQuestsInternalRoutes({
    repo,
    getIngestSecret: async () => secret
  })
  return new Elysia().use(routes)
}

describe("Task 6: Quest Scheduler, Curator Desk API, & Internal Ingest Routes", () => {
  test("1. promoteDailyQuestForDateEffect enforces priority scheduled(today) > approved > draft, idempotency, and advisory lock release", async () => {
    const today = "2026-12-18"
    const sDraftOld = makeScenario({
      id: "scn-draft-old",
      slug: "draft-old",
      status: "draft",
      createdAt: new Date("2026-12-10T00:00:00.000Z")
    })
    const sApprovedOld = makeScenario({
      id: "scn-approved-old",
      slug: "approved-old",
      status: "approved",
      createdAt: new Date("2026-12-12T00:00:00.000Z")
    })
    const sApprovedNew = makeScenario({
      id: "scn-approved-new",
      slug: "approved-new",
      status: "approved",
      createdAt: new Date("2026-12-14T00:00:00.000Z")
    })
    const sScheduledFuture = makeScenario({
      id: "scn-sched-future",
      slug: "sched-future",
      status: "scheduled",
      activeDateKey: "2026-12-19",
      createdAt: new Date("2026-12-11T00:00:00.000Z")
    })
    const sScheduledToday = makeScenario({
      id: "scn-sched-today",
      slug: "sched-today",
      status: "scheduled",
      activeDateKey: today,
      title: "Scheduled Today Quest",
      createdAt: new Date("2026-12-15T00:00:00.000Z")
    })
    const sCampaignApproved = makeScenario({
      id: "scn-campaign",
      slug: "campaign-01",
      kind: "campaign",
      status: "approved",
      createdAt: new Date("2026-12-01T00:00:00.000Z")
    })
    const sPrevPublished = makeScenario({
      id: "scn-prev-pub",
      slug: "daily-004",
      questNumber: 4,
      status: "published",
      activeDateKey: "2026-12-17",
      publishedAt: new Date("2026-12-17T00:00:00.000Z")
    })

    const mem1 = createInMemoryPromotionStore([
      sDraftOld,
      sApprovedOld,
      sApprovedNew,
      sScheduledFuture,
      sScheduledToday,
      sCampaignApproved,
      sPrevPublished
    ])

    const res1 = await Effect.runPromise(
      promoteDailyQuestForDateEffect(today, {
        store: mem1.store,
        now: () => new Date("2026-12-18T00:00:05.000Z")
      })
    )
    expect(res1.promoted).toBe(true)
    if (res1.promoted) {
      expect(res1.scenarioId).toBe("scn-sched-today")
      expect(res1.questNumber).toBe(5)
      expect(res1.slug).toBe("sched-today")
    }
    expect(mem1.getLockAttempts()).toEqual([QUEST_PROMOTION_ADVISORY_LOCK_ID])
    expect(mem1.getUnlockCount()).toBe(1)
    expect(mem1.isLocked()).toBe(false)
    expect(mem1.jobs.length).toBe(1)
    expect(mem1.jobs[0]?.type).toBe("broadcast_daily_quest")
    expect(mem1.jobs[0]?.payload).toEqual({
      scenarioId: "scn-sched-today",
      slug: "sched-today",
      questNumber: 5,
      title: "Scheduled Today Quest"
    })

    const resIdempotent = await Effect.runPromise(
      promoteDailyQuestForDateEffect(today, { store: mem1.store })
    )
    expect(resIdempotent).toEqual({
      promoted: false,
      reason: "already_published",
      utcDateKey: today
    })
    expect(mem1.jobs.length).toBe(1)
    expect(mem1.isLocked()).toBe(false)

    const mem2 = createInMemoryPromotionStore([
      sDraftOld,
      sApprovedOld,
      sApprovedNew,
      sScheduledFuture,
      sCampaignApproved
    ])
    const res2 = await Effect.runPromise(
      promoteDailyQuestForDateEffect(today, { store: mem2.store })
    )
    expect(res2.promoted).toBe(true)
    if (res2.promoted) {
      expect(res2.scenarioId).toBe("scn-approved-old")
      expect(res2.questNumber).toBe(1)
    }

    const mem3 = createInMemoryPromotionStore([sDraftOld, sScheduledFuture, sCampaignApproved])
    const res3 = await Effect.runPromise(
      promoteDailyQuestForDateEffect(today, { store: mem3.store })
    )
    expect(res3.promoted).toBe(true)
    if (res3.promoted) {
      expect(res3.scenarioId).toBe("scn-draft-old")
      expect(res3.questNumber).toBe(1)
    }

    mem3.setLocked(true)
    const resBusy = await Effect.runPromise(
      promoteDailyQuestForDateEffect("2026-12-20", { store: mem3.store })
    )
    expect(resBusy).toEqual({
      promoted: false,
      reason: "lock_busy",
      utcDateKey: "2026-12-20"
    })

    const memErr = createInMemoryPromotionStore([sDraftOld])
    memErr.setFailOnPromote(true)
    await expect(
      Effect.runPromise(promoteDailyQuestForDateEffect(today, { store: memErr.store }))
    ).rejects.toThrow()
    expect(memErr.isLocked()).toBe(false)
    expect(memErr.getUnlockCount()).toBe(1)
  })

  test("2. GET /api/admin/quests/:id logs curator in chart_quest_curator_views and enforces requireMentor", async () => {
    const scenario = makeScenario({ id: "scn-preview", slug: "preview-quest" })
    const store = createInMemoryCuratorStore([scenario])
    store.attemptCounts.set("scn-preview", 14)
    store.funnelEvents.push(
      { scenarioId: "scn-preview", eventType: "view", embedHost: "partner.example.com" },
      { scenarioId: "scn-preview", eventType: "start", embedHost: "partner.example.com" },
      { scenarioId: "scn-preview", eventType: "submit", embedHost: null }
    )
    const testApp = buildAdminTestApp(store.adminRepo)

    const unauthRes = await testApp.handle(new Request("http://localhost/api/admin/quests/scn-preview"))
    expect(unauthRes.status).toBe(401)
    expect(store.curatorViews.size).toBe(0)

    const memberRes = await testApp.handle(
      new Request("http://localhost/api/admin/quests/scn-preview", {
        headers: { "x-test-user-id": "user-1", "x-test-role": "member" }
      })
    )
    expect(memberRes.status).toBe(403)
    expect(store.curatorViews.size).toBe(0)

    const listRes = await testApp.handle(
      new Request("http://localhost/api/admin/quests?status=draft", {
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(listRes.status).toBe(200)
    const listText = await listRes.text()
    expect(listText).not.toContain("future1mBars")
    const listJson = JSON.parse(listText) as {
      quests: { id: string; attemptCount: number; funnelSummary: { view: number; submit: number } }[]
    }
    expect(listJson.quests.length).toBe(1)
    expect(listJson.quests[0]?.attemptCount).toBe(14)
    expect(listJson.quests[0]?.funnelSummary.view).toBe(1)
    expect(listJson.quests[0]?.funnelSummary.submit).toBe(1)

    const previewRes = await testApp.handle(
      new Request("http://localhost/api/admin/quests/scn-preview", {
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(previewRes.status).toBe(200)
    const previewJson = (await previewRes.json()) as {
      quest: { id: string; sealedPayload: QuestSealedPayload }
    }
    expect(previewJson.quest.sealedPayload.symbol).toBe("XAUUSD")
    expect(previewJson.quest.sealedPayload.future1mBars.length).toBe(2)
    expect(store.curatorViews.has("scn-preview:mentor-1")).toBe(true)

    const funnelRes = await testApp.handle(
      new Request("http://localhost/api/admin/quests/scn-preview/funnel", {
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(funnelRes.status).toBe(200)
    const funnelJson = (await funnelRes.json()) as {
      totalEvents: number
      byEventType: { view: number; start: number; submit: number }
      byEmbedHost: { embedHost: string; total: number }[]
    }
    expect(funnelJson.totalEvents).toBe(3)
    expect(funnelJson.byEventType.view).toBe(1)
    expect(funnelJson.byEventType.start).toBe(1)
    expect(funnelJson.byEventType.submit).toBe(1)
    expect(funnelJson.byEmbedHost[0]?.embedHost).toBe("partner.example.com")
    expect(funnelJson.byEmbedHost[0]?.total).toBe(2)
  })

  test("3. POST /api/internal/quests/drafts returns 401 on missing/wrong x-ingest-token and accepts valid token", async () => {
    const store = createInMemoryCuratorStore([])
    store.buildRequests.set("req-1", {
      id: "req-1",
      requestedByUserId: "mentor-1",
      symbol: "XAUUSD",
      cutoffUtc: new Date("2026-12-15T13:30:00.000Z"),
      horizonMinutes: 240,
      title: "NFP Gold Trap",
      slug: "nfp-gold-trap",
      kind: "campaign",
      mentorNote: "Watch fake breakout.",
      status: "pending",
      scenarioId: null,
      errorMessage: null,
      createdAt: new Date("2026-12-17T00:00:00.000Z"),
      updatedAt: new Date("2026-12-17T00:00:00.000Z")
    })
    const testApp = buildInternalTestApp(store.internalRepo)

    const draftBody = {
      slug: "nfp-gold-trap",
      title: "NFP Gold Trap",
      kind: "campaign",
      difficulty: "trap",
      visibility: "public",
      embedEnabled: true,
      blindPayload: makeBlindPayload(),
      sealedPayload: makeSealedPayload(),
      buildRequestId: "req-1"
    }

    const missingTokenRes = await testApp.handle(
      new Request("http://localhost/api/internal/quests/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draftBody)
      })
    )
    expect(missingTokenRes.status).toBe(401)

    const wrongTokenRes = await testApp.handle(
      new Request("http://localhost/api/internal/quests/drafts", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ingest-token": "wrong-secret"
        },
        body: JSON.stringify(draftBody)
      })
    )
    expect(wrongTokenRes.status).toBe(401)

    const unconfiguredApp = buildInternalTestApp(store.internalRepo, null)
    const unconfiguredRes = await unconfiguredApp.handle(
      new Request("http://localhost/api/internal/quests/drafts", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ingest-token": TEST_INGEST_SECRET
        },
        body: JSON.stringify(draftBody)
      })
    )
    expect(unconfiguredRes.status).toBe(401)

    const pendingRes = await testApp.handle(
      new Request("http://localhost/api/internal/quests/build-requests", {
        headers: { "x-ingest-token": TEST_INGEST_SECRET }
      })
    )
    expect(pendingRes.status).toBe(200)
    const pendingJson = (await pendingRes.json()) as { buildRequests: { id: string }[] }
    expect(pendingJson.buildRequests.map((r) => r.id)).toEqual(["req-1"])

    const okRes = await testApp.handle(
      new Request("http://localhost/api/internal/quests/drafts", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ingest-token": TEST_INGEST_SECRET
        },
        body: JSON.stringify(draftBody)
      })
    )
    expect(okRes.status).toBe(200)
    const okJson = (await okRes.json()) as { scenario: { id: string; slug: string; status: string } }
    expect(okJson.scenario.slug).toBe("nfp-gold-trap")
    expect(okJson.scenario.status).toBe("draft")
    expect(store.buildRequests.get("req-1")?.status).toBe("completed")
    expect(store.buildRequests.get("req-1")?.scenarioId).toBe(okJson.scenario.id)

    const patchReqRes = await testApp.handle(
      new Request("http://localhost/api/internal/quests/build-requests/req-1", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-ingest-token": TEST_INGEST_SECRET
        },
        body: JSON.stringify({ status: "failed", errorMessage: "Retry check" })
      })
    )
    expect(patchReqRes.status).toBe(200)
    expect(store.buildRequests.get("req-1")?.status).toBe("failed")
    expect(store.buildRequests.get("req-1")?.errorMessage).toBe("Retry check")

    expect(verifyInternalIngestToken(TEST_INGEST_SECRET, TEST_INGEST_SECRET)).toBe(true)
    expect(verifyInternalIngestToken("short", TEST_INGEST_SECRET)).toBe(false)
  })

  test("4. Reserved slugs (public, me, claim, attempts) are rejected with 400 and PATCH sanitizes embedAllowedOrigins & updates sealedPayload fields", async () => {
    const scenario = makeScenario({ id: "scn-edit", slug: "editable-quest", status: "draft" })
    const published = makeScenario({ id: "scn-pub", slug: "live-quest", status: "published" })
    const store = createInMemoryCuratorStore([scenario, published])
    const adminApp = buildAdminTestApp(store.adminRepo)
    const internalApp = buildInternalTestApp(store.internalRepo)

    for (const reserved of ["public", "me", "claim", "attempts"]) {
      const patchRes = await adminApp.handle(
        new Request("http://localhost/api/admin/quests/scn-edit", {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            "x-test-user-id": "mentor-1",
            "x-test-role": "mentor"
          },
          body: JSON.stringify({ slug: reserved })
        })
      )
      expect(patchRes.status).toBe(400)

      const buildReqRes = await adminApp.handle(
        new Request("http://localhost/api/admin/quests/build-requests", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-test-user-id": "mentor-1",
            "x-test-role": "mentor"
          },
          body: JSON.stringify({
            symbol: "BTCUSDT",
            cutoffUtc: "2026-12-16T12:00:00.000Z",
            horizonMinutes: 240,
            title: "Reserved Test",
            slug: reserved,
            kind: "campaign"
          })
        })
      )
      expect(buildReqRes.status).toBe(400)

      const internalRes = await internalApp.handle(
        new Request("http://localhost/api/internal/quests/drafts", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-ingest-token": TEST_INGEST_SECRET
          },
          body: JSON.stringify({
            slug: reserved,
            title: "Reserved Draft",
            kind: "daily",
            difficulty: "standard",
            blindPayload: makeBlindPayload(),
            sealedPayload: makeSealedPayload()
          })
        })
      )
      expect(internalRes.status).toBe(400)
    }

    const validPatchRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-edit", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({
          title: "Updated London Trap",
          slug: "updated-london-trap",
          status: "scheduled",
          activeDateKey: "2026-12-22",
          embedAllowedOrigins: [
            "https://partner.example.com/",
            "http://insecure.example.com",
            "https://bad.example.com; script-src *"
          ],
          sealedPayload: {
            mentorNote: "Edited mentor debrief note.",
            optimalRegime: "no_trade_trap"
          }
        })
      })
    )
    expect(validPatchRes.status).toBe(200)
    const patched = (await validPatchRes.json()) as { quest: QuestScenarioRecord }
    expect(patched.quest.slug).toBe("updated-london-trap")
    expect(patched.quest.embedAllowedOrigins).toEqual(["https://partner.example.com"])
    expect(patched.quest.sealedPayload.mentorNote).toBe("Edited mentor debrief note.")
    expect(patched.quest.sealedPayload.optimalRegime).toBe("no_trade_trap")
    expect(patched.quest.sealedPayload.symbol).toBe("XAUUSD")

    const deletePublishedRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-pub", {
        method: "DELETE",
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(deletePublishedRes.status).toBe(400)

    const validBuildReqRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/build-requests", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({
          symbol: "BTCUSDT",
          cutoffUtc: "2026-12-16T12:00:00.000Z",
          horizonMinutes: 180,
          title: "FOMC Sweep",
          slug: "fomc-sweep-dec",
          kind: "campaign",
          mentorNote: "High vol whip."
        })
      })
    )
    expect(validBuildReqRes.status).toBe(200)

    const listReqRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/build-requests", {
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(listReqRes.status).toBe(200)
    const listReqJson = (await listReqRes.json()) as { buildRequests: { slug: string }[] }
    expect(listReqJson.buildRequests[0]?.slug).toBe("fomc-sweep-dec")

    store.scenarios.set("scn-edit", { ...store.scenarios.get("scn-edit")!, status: "archived" })
    const deleteArchivedRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-edit", {
        method: "DELETE",
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(deleteArchivedRes.status).toBe(200)
    expect(store.scenarios.has("scn-edit")).toBe(false)
  })

  test("5. PATCH logs chart_quest_curator_views and GET /api/admin/quests redacts unviewed published spoilers until viewed or attempted", async () => {
    const livePublished = makeScenario({
      id: "scn-live",
      slug: "live-daily",
      status: "published",
      activeDateKey: "2026-12-18"
    })
    const draftScenario = makeScenario({
      id: "scn-draft",
      slug: "draft-daily",
      status: "draft"
    })
    const store = createInMemoryCuratorStore([livePublished, draftScenario])
    const adminApp = buildAdminTestApp(store.adminRepo)

    const listBeforeRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests", {
        headers: { "x-test-user-id": "mentor-clean", "x-test-role": "mentor" }
      })
    )
    expect(listBeforeRes.status).toBe(200)
    const listBefore = (await listBeforeRes.json()) as {
      quests: {
        id: string
        symbol: string | null
        assetClass: string | null
        optimalRegime: string | null
        regimeTag: string | null
        mentorNote: string | null
      }[]
    }
    const liveRowBefore = listBefore.quests.find((q) => q.id === "scn-live")!
    expect(liveRowBefore.symbol).toBeNull()
    expect(liveRowBefore.assetClass).toBeNull()
    expect(liveRowBefore.optimalRegime).toBeNull()
    expect(liveRowBefore.regimeTag).toBeNull()
    expect(liveRowBefore.mentorNote).toBeNull()

    const draftRowBefore = listBefore.quests.find((q) => q.id === "scn-draft")!
    expect(draftRowBefore.symbol).toBe("XAUUSD")
    expect(draftRowBefore.optimalRegime).toBe("directional_long")
    expect(draftRowBefore.mentorNote).toBe("Initial curator note.")

    const patchLiveRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-live", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-clean",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({ title: "Live Daily Edited" })
      })
    )
    expect(patchLiveRes.status).toBe(200)
    expect(store.curatorViews.has("scn-live:mentor-clean")).toBe(true)

    const listAfterPatchRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests", {
        headers: { "x-test-user-id": "mentor-clean", "x-test-role": "mentor" }
      })
    )
    expect(listAfterPatchRes.status).toBe(200)
    const listAfterPatch = (await listAfterPatchRes.json()) as {
      quests: { id: string; symbol: string | null; optimalRegime: string | null; mentorNote: string | null }[]
    }
    const liveRowAfterPatch = listAfterPatch.quests.find((q) => q.id === "scn-live")!
    expect(liveRowAfterPatch.symbol).toBe("XAUUSD")
    expect(liveRowAfterPatch.optimalRegime).toBe("directional_long")
    expect(liveRowAfterPatch.mentorNote).toBe("Initial curator note.")

    store.userAttemptedScenarios.add("scn-live:mentor-attempted")
    const listAttemptedRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests", {
        headers: { "x-test-user-id": "mentor-attempted", "x-test-role": "mentor" }
      })
    )
    expect(listAttemptedRes.status).toBe(200)
    const listAttempted = (await listAttemptedRes.json()) as {
      quests: { id: string; symbol: string | null }[]
    }
    expect(listAttempted.quests.find((q) => q.id === "scn-live")?.symbol).toBe("XAUUSD")
    expect(store.curatorViews.has("scn-live:mentor-attempted")).toBe(false)
  })

  test("6. promoteDailyQuestForDateEffect clears conflicting draft activeDateKey, respects archived daily idempotency, and rolls back atomically on enqueue failure", async () => {
    const today = "2026-12-18"
    const draftHoldingToday = makeScenario({
      id: "scn-draft-today",
      slug: "draft-today",
      status: "draft",
      activeDateKey: today,
      createdAt: new Date("2026-12-10T00:00:00.000Z")
    })
    const approvedWinner = makeScenario({
      id: "scn-approved-win",
      slug: "approved-win",
      status: "approved",
      activeDateKey: null,
      title: "Approved Winner",
      createdAt: new Date("2026-12-12T00:00:00.000Z")
    })

    const memConflict = createInMemoryPromotionStore([draftHoldingToday, approvedWinner])
    const conflictRes = await Effect.runPromise(
      promoteDailyQuestForDateEffect(today, { store: memConflict.store })
    )
    expect(conflictRes.promoted).toBe(true)
    if (conflictRes.promoted) {
      expect(conflictRes.scenarioId).toBe("scn-approved-win")
      expect(conflictRes.questNumber).toBe(1)
    }
    expect(memConflict.scenarios.get("scn-draft-today")?.activeDateKey).toBeNull()
    expect(memConflict.scenarios.get("scn-approved-win")?.status).toBe("published")
    expect(memConflict.scenarios.get("scn-approved-win")?.activeDateKey).toBe(today)
    expect(memConflict.jobs.length).toBe(1)
    expect(memConflict.jobs[0]?.payload.scenarioId).toBe("scn-approved-win")

    const archivedToday = makeScenario({
      id: "scn-archived-today",
      slug: "archived-today",
      status: "archived",
      questNumber: 7,
      activeDateKey: today,
      publishedAt: new Date("2026-12-18T00:00:00.000Z")
    })
    const memArchived = createInMemoryPromotionStore([archivedToday, approvedWinner])
    const archivedRes = await Effect.runPromise(
      promoteDailyQuestForDateEffect(today, { store: memArchived.store })
    )
    expect(archivedRes).toEqual({
      promoted: false,
      reason: "already_published",
      utcDateKey: today
    })
    expect(memArchived.jobs.length).toBe(0)

    const memAtomicFail = createInMemoryPromotionStore([approvedWinner])
    memAtomicFail.setFailOnEnqueue(true)
    await expect(
      Effect.runPromise(promoteDailyQuestForDateEffect(today, { store: memAtomicFail.store }))
    ).rejects.toThrow()
    expect(memAtomicFail.scenarios.get("scn-approved-win")?.status).toBe("approved")
    expect(memAtomicFail.scenarios.get("scn-approved-win")?.activeDateKey).toBeNull()
    expect(memAtomicFail.jobs.length).toBe(0)
    expect(memAtomicFail.isLocked()).toBe(false)
    expect(memAtomicFail.getUnlockCount()).toBe(1)
  })

  test("7. Enforces calendar date validation, scheduled daily activeDateKey invariant, DELETE TOCTOU 409, and DatabaseError 500 propagation", async () => {
    expect(isValidCalendarDateKey("2026-02-31")).toBe(false)
    expect(isValidCalendarDateKey("2026-02-29")).toBe(false)
    expect(isValidCalendarDateKey("2024-02-29")).toBe(true)
    expect(isValidCalendarDateKey("2026-12-22")).toBe(true)

    const dailyDraft = makeScenario({
      id: "scn-daily-draft",
      slug: "daily-draft",
      kind: "daily",
      status: "draft",
      activeDateKey: null
    })
    const dailyScheduled = makeScenario({
      id: "scn-daily-sched",
      slug: "daily-sched",
      kind: "daily",
      status: "scheduled",
      activeDateKey: "2026-12-25"
    })
    const store = createInMemoryCuratorStore([dailyDraft, dailyScheduled])
    const adminApp = buildAdminTestApp(store.adminRepo)
    const internalApp = buildInternalTestApp(store.internalRepo)

    const badCalendarPatch = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-daily-draft", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({ activeDateKey: "2026-02-31" })
      })
    )
    expect(badCalendarPatch.status).toBe(400)

    const badCalendarInternal = await internalApp.handle(
      new Request("http://localhost/api/internal/quests/drafts", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ingest-token": TEST_INGEST_SECRET
        },
        body: JSON.stringify({
          slug: "bad-date-draft",
          title: "Bad Date",
          kind: "daily",
          difficulty: "standard",
          activeDateKey: "2026-02-31",
          blindPayload: makeBlindPayload(),
          sealedPayload: makeSealedPayload()
        })
      })
    )
    expect(badCalendarInternal.status).toBe(400)

    const schedWithoutDate = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-daily-draft", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({ status: "scheduled" })
      })
    )
    expect(schedWithoutDate.status).toBe(400)

    const clearDateOnScheduled = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-daily-sched", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({ activeDateKey: null })
      })
    )
    expect(clearDateOnScheduled.status).toBe(400)

    store.setSimulateDeleteToctou(true)
    const toctouDeleteRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-daily-draft", {
        method: "DELETE",
        headers: { "x-test-user-id": "mentor-1", "x-test-role": "mentor" }
      })
    )
    expect(toctouDeleteRes.status).toBe(409)

    const dbErrRes = mapMentorAuthExit(
      Exit.fail(new DatabaseError({ message: "Pool exhausted" })),
      false
    )
    expect(dbErrRes).toEqual({
      ok: false,
      status: 500,
      code: "DatabaseError",
      error: "Pool exhausted"
    })

    const dbErrProdRes = mapMentorAuthExit(
      Exit.fail(new DatabaseError({ message: "Pool exhausted" })),
      true
    )
    expect(dbErrProdRes).toEqual({
      ok: false,
      status: 500,
      code: "DatabaseError",
      error: "Internal server error"
    })

    const unauthRes = mapMentorAuthExit(
      Exit.fail(new UnauthorizedError({ message: "Authentication required" }))
    )
    expect(unauthRes.ok).toBe(false)
    if (!unauthRes.ok) expect(unauthRes.status).toBe(401)

    const forbidRes = mapMentorAuthExit(
      Exit.fail(new ForbiddenError({ message: "Mentor permission required" }))
    )
    expect(forbidRes.ok).toBe(false)
    if (!forbidRes.ok) expect(forbidRes.status).toBe(403)
  })

  test("8. Broadcast daily quest scheduling respects challengeAnnounceHourWib and handles late promotions and hourWib < 7", async () => {
    const midnightUtc = new Date("2026-12-18T00:00:05.000Z")
    expect(computeDailyQuestBroadcastRunAt("2026-12-18", undefined, midnightUtc).toISOString()).toBe(
      "2026-12-18T01:00:00.000Z"
    )
    expect(computeDailyQuestBroadcastRunAt("2026-12-18", 14, midnightUtc).toISOString()).toBe(
      "2026-12-18T07:00:00.000Z"
    )
    const lateNow = new Date("2026-12-18T09:30:00.000Z")
    expect(computeDailyQuestBroadcastRunAt("2026-12-18", 14, lateNow).toISOString()).toBe(
      lateNow.toISOString()
    )
    const earlyPrevDay = new Date("2026-12-17T21:00:00.000Z")
    expect(computeDailyQuestBroadcastRunAt("2026-12-18", 5, earlyPrevDay).toISOString()).toBe(
      "2026-12-17T22:00:00.000Z"
    )
    expect(computeDailyQuestBroadcastRunAt("2026-12-18", 5, midnightUtc).toISOString()).toBe(
      midnightUtc.toISOString()
    )

    const insertedJobs: Record<string, unknown>[] = []
    let selectCall = 0
    const mockTx = {
      update: () => ({
        set: () => ({
          where: () => {
            const ret = {
              returning: async () => [
                {
                  id: "scn-pg-1",
                  slug: "daily-pg-001",
                  questNumber: 6,
                  title: "PG Daily Quest"
                }
              ],
              then: (resolve: (value: unknown) => unknown) => resolve(undefined)
            }
            return ret
          }
        })
      }),
      select: () => ({
        from: () => {
          selectCall += 1
          if (selectCall === 1) {
            return Promise.resolve([{ maxNum: 5 }])
          }
          if (selectCall === 2) {
            return {
              where: () => ({
                limit: async () => [{ id: "scn-pg-1", questNumber: null }]
              })
            }
          }
          return {
            where: () => ({
              limit: async () => [{ challengeAnnounceHourWib: 15 }]
            })
          }
        }
      }),
      insert: () => ({
        values: async (val: Record<string, unknown>) => {
          insertedJobs.push(val)
          return []
        }
      })
    }

    const mockDb = {
      transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) => fn(mockTx)
    } as unknown as Parameters<typeof createPgQuestPromotionStore>[0]

    const pgStore = createPgQuestPromotionStore(mockDb)
    const promoted = await pgStore.promoteScenarioAndEnqueueBroadcast(
      "scn-pg-1",
      "2026-12-18",
      midnightUtc
    )
    expect(promoted.questNumber).toBe(6)
    expect(insertedJobs.length).toBe(1)
    expect((insertedJobs[0]?.runAt as Date).toISOString()).toBe("2026-12-18T08:00:00.000Z")
  })

  test("9. PATCH /api/admin/quests/:id atomically assigns next questNumber when publishing unnumbered daily quest", async () => {
    const existingPub = makeScenario({
      id: "scn-pub-3",
      slug: "daily-003",
      kind: "daily",
      status: "published",
      questNumber: 3,
      activeDateKey: "2026-12-17"
    })
    const unnumberedDaily = makeScenario({
      id: "scn-draft-daily",
      slug: "daily-new",
      kind: "daily",
      status: "draft",
      questNumber: null,
      activeDateKey: "2026-12-18"
    })
    const campaignDraft = makeScenario({
      id: "scn-draft-campaign",
      slug: "camp-new",
      kind: "campaign",
      status: "draft",
      questNumber: null
    })
    const store = createInMemoryCuratorStore([existingPub, unnumberedDaily, campaignDraft])
    const adminApp = buildAdminTestApp(store.adminRepo)

    const pubDailyRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-draft-daily", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({ status: "published" })
      })
    )
    expect(pubDailyRes.status).toBe(200)
    const pubDailyJson = (await pubDailyRes.json()) as { quest: QuestScenarioRecord }
    expect(pubDailyJson.quest.questNumber).toBe(4)

    const pubCampaignRes = await adminApp.handle(
      new Request("http://localhost/api/admin/quests/scn-draft-campaign", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-test-user-id": "mentor-1",
          "x-test-role": "mentor"
        },
        body: JSON.stringify({ status: "published" })
      })
    )
    expect(pubCampaignRes.status).toBe(200)
    const pubCampaignJson = (await pubCampaignRes.json()) as { quest: QuestScenarioRecord }
    expect(pubCampaignJson.quest.questNumber).toBeNull()

    let txUsed = false
    const captured: { patch: Record<string, unknown> | null } = { patch: null }
    let pgSelectIdx = 0
    const mockAdminTx = {
      execute: async () => undefined,
      select: () => ({
        from: () => {
          pgSelectIdx += 1
          if (pgSelectIdx === 1) {
            return {
              where: () => ({
                limit: async () => [{ id: "scn-draft-daily", kind: "daily", questNumber: null }]
              })
            }
          }
          return Promise.resolve([{ maxNum: 9 }])
        }
      }),
      update: () => ({
        set: (val: Record<string, unknown>) => {
          captured.patch = val
          return {
            where: () => ({
              returning: async () => [
                {
                  ...unnumberedDaily,
                  status: "published",
                  questNumber: val.questNumber as number
                }
              ]
            })
          }
        }
      })
    }
    const mockAdminDb = {
      transaction: async <T>(fn: (tx: typeof mockAdminTx) => Promise<T>) => {
        txUsed = true
        return fn(mockAdminTx)
      }
    } as unknown as Parameters<typeof createPgAdminQuestRepository>[0]

    const pgAdminRepo = createPgAdminQuestRepository(mockAdminDb)
    const pgUpdated = await pgAdminRepo.updateQuest(
      "scn-draft-daily",
      { status: "published", updatedAt: new Date() },
      { assignQuestNumberIfMissing: true }
    )
    expect(txUsed).toBe(true)
    expect(captured.patch?.questNumber).toBe(10)
    expect(pgUpdated?.questNumber).toBe(10)
  })
})
