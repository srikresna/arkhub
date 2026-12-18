import { Elysia, t } from "elysia"
import { Cause, Effect, Exit } from "effect"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import {
  DbService,
  chartQuestAttempts,
  chartQuestBuildRequests,
  chartQuestCuratorViews,
  chartQuestFunnelEvents,
  chartQuestScenarios,
  type PharkDatabase
} from "@phark/db"
import type {
  AssetClass,
  QuestDifficulty,
  QuestKind,
  QuestOptimalRegime,
  QuestSealedPayload,
  QuestStatus,
  QuestVisibility
} from "@phark/shared"
import { requireMentor, type AuthContext } from "../../middleware/session"
import { appRuntime } from "../../runtime"
import { sanitizeEmbedAllowedOrigins } from "../../services/questSecurity"
import { isReservedQuestSlug, type QuestScenarioRecord } from "../../services/questService"

const VALID_STATUSES = new Set<QuestStatus>([
  "draft",
  "approved",
  "scheduled",
  "published",
  "archived"
])
const VALID_KINDS = new Set<QuestKind>(["daily", "campaign"])
const VALID_VISIBILITIES = new Set<QuestVisibility>(["public", "member_only"])
const VALID_DIFFICULTIES = new Set<QuestDifficulty>(["standard", "advanced", "trap"])
const VALID_OPTIMAL_REGIMES = new Set<QuestOptimalRegime>([
  "directional_long",
  "directional_short",
  "no_trade_trap"
])
const VALID_BUILD_REQUEST_STATUSES = new Set(["pending", "processing", "completed", "failed"])
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,95}$/
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function isValidCalendarDateKey(raw: string): boolean {
  if (!DATE_KEY_PATTERN.test(raw)) return false
  const parts = raw.split("-")
  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])
  const dt = new Date(Date.UTC(year, month - 1, day))
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  )
}

export interface QuestFunnelCounts {
  view: number
  start: number
  submit: number
  claim: number
  register_converted: number
}

export interface QuestFunnelByHostRow extends QuestFunnelCounts {
  embedHost: string
  total: number
}

export interface AdminQuestListItem {
  id: string
  slug: string
  questNumber: number | null
  kind: QuestKind
  status: QuestStatus
  visibility: QuestVisibility
  embedEnabled: boolean
  embedAllowedOrigins: string[] | null
  title: string
  difficulty: QuestDifficulty
  activeDateKey: string | null
  publishedAt: Date | null
  closesAt: Date | null
  createdByUserId: string | null
  createdAt: Date
  updatedAt: Date
  sessionLabel: string
  htfTf: string
  mtfTf: string
  ltfTf: string
  symbol: string | null
  assetClass: AssetClass | null
  optimalRegime: QuestOptimalRegime | null
  regimeTag: string | null
  mentorNote: string | null
  attemptCount: number
  funnelSummary: QuestFunnelCounts
}

export interface AdminQuestBuildRequestRecord {
  id: string
  requestedByUserId: string
  symbol: string
  cutoffUtc: Date
  horizonMinutes: number
  title: string
  slug: string
  kind: QuestKind
  mentorNote: string | null
  status: "pending" | "processing" | "completed" | "failed"
  scenarioId: string | null
  errorMessage: string | null
  createdAt: Date
  updatedAt: Date
}

export interface AdminQuestUpdatePatch {
  title?: string
  slug?: string
  status?: QuestStatus
  visibility?: QuestVisibility
  difficulty?: QuestDifficulty
  activeDateKey?: string | null
  publishedAt?: Date | null
  closesAt?: Date | null
  embedEnabled?: boolean
  embedAllowedOrigins?: string[] | null
  sealedPayload?: QuestSealedPayload
  updatedAt: Date
}

export interface AdminQuestUpdateOptions {
  assignQuestNumberIfMissing?: boolean
}

export interface AdminQuestRepository {
  listQuests: (filters: {
    status?: QuestStatus
    kind?: QuestKind
    visibility?: QuestVisibility
    viewerUserId?: string
  }) => Promise<AdminQuestListItem[]>
  findQuestById: (id: string) => Promise<QuestScenarioRecord | null>
  upsertCuratorView: (scenarioId: string, userId: string, viewedAt: Date) => Promise<void>
  updateQuest: (
    id: string,
    patch: AdminQuestUpdatePatch,
    options?: AdminQuestUpdateOptions
  ) => Promise<QuestScenarioRecord | null>
  deleteQuest: (id: string) => Promise<boolean>
  createBuildRequest: (record: AdminQuestBuildRequestRecord) => Promise<AdminQuestBuildRequestRecord>
  listBuildRequests: (filters: {
    status?: "pending" | "processing" | "completed" | "failed"
    limit: number
  }) => Promise<AdminQuestBuildRequestRecord[]>
  getQuestFunnel: (scenarioId: string) => Promise<{
    byEventType: QuestFunnelCounts
    byEmbedHost: QuestFunnelByHostRow[]
    totalEvents: number
  }>
}

export type MentorAuthResult =
  | { ok: true; userId: string; isAdmin: boolean; isMentor: boolean }
  | { ok: false; status: 401 | 403 | 500; code: string; error: string }

export interface CreateAdminQuestRoutesOptions {
  repo?: AdminQuestRepository
  authorizeMentor?: (headers: Headers) => Promise<MentorAuthResult>
}

function emptyFunnelCounts(): QuestFunnelCounts {
  return {
    view: 0,
    start: 0,
    submit: 0,
    claim: 0,
    register_converted: 0
  }
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false
  const record = err as { code?: unknown; cause?: { code?: unknown } }
  return record.code === "23505" || record.cause?.code === "23505"
}

export function mapMentorAuthExit(
  exit: Exit.Exit<AuthContext, unknown>,
  isProduction: boolean = process.env.NODE_ENV === "production"
): MentorAuthResult {
  if (Exit.isSuccess(exit)) {
    return {
      ok: true,
      userId: exit.value.user.id,
      isAdmin: exit.value.isAdmin,
      isMentor: exit.value.isMentor
    }
  }
  const failure = Cause.failureOption(exit.cause)
  if (failure._tag === "Some" && failure.value !== null && typeof failure.value === "object") {
    const err = failure.value as { _tag?: unknown; message?: unknown }
    const tag = typeof err._tag === "string" ? err._tag : "InternalError"
    const msg = typeof err.message === "string" ? err.message : "Internal server error"
    if (tag === "UnauthorizedError") {
      return {
        ok: false,
        status: 401,
        code: "UnauthorizedError",
        error: msg
      }
    }
    if (tag === "ForbiddenError") {
      return {
        ok: false,
        status: 403,
        code: "ForbiddenError",
        error: msg
      }
    }
    return {
      ok: false,
      status: 500,
      code: tag,
      error: isProduction ? "Internal server error" : msg
    }
  }
  return {
    ok: false,
    status: 500,
    code: "InternalDefect",
    error: "Unexpected internal error"
  }
}

export function createPgAdminQuestRepository(db: PharkDatabase): AdminQuestRepository {
  return {
    listQuests: async (filters) => {
      const conditions = []
      if (filters.status) {
        conditions.push(eq(chartQuestScenarios.status, filters.status))
      }
      if (filters.kind) {
        conditions.push(eq(chartQuestScenarios.kind, filters.kind))
      }
      if (filters.visibility) {
        conditions.push(eq(chartQuestScenarios.visibility, filters.visibility))
      }

      const baseQuery = db
        .select({
          id: chartQuestScenarios.id,
          slug: chartQuestScenarios.slug,
          questNumber: chartQuestScenarios.questNumber,
          kind: chartQuestScenarios.kind,
          status: chartQuestScenarios.status,
          visibility: chartQuestScenarios.visibility,
          embedEnabled: chartQuestScenarios.embedEnabled,
          embedAllowedOrigins: chartQuestScenarios.embedAllowedOrigins,
          title: chartQuestScenarios.title,
          difficulty: chartQuestScenarios.difficulty,
          activeDateKey: chartQuestScenarios.activeDateKey,
          publishedAt: chartQuestScenarios.publishedAt,
          closesAt: chartQuestScenarios.closesAt,
          createdByUserId: chartQuestScenarios.createdByUserId,
          createdAt: chartQuestScenarios.createdAt,
          updatedAt: chartQuestScenarios.updatedAt,
          sessionLabel: sql<string>`COALESCE(${chartQuestScenarios.blindPayload}->>'sessionLabel', '')`,
          htfTf: sql<string>`COALESCE(${chartQuestScenarios.blindPayload}->>'htfTf', '')`,
          mtfTf: sql<string>`COALESCE(${chartQuestScenarios.blindPayload}->>'mtfTf', '')`,
          ltfTf: sql<string>`COALESCE(${chartQuestScenarios.blindPayload}->>'ltfTf', '')`,
          symbol: sql<string | null>`${chartQuestScenarios.sealedPayload}->>'symbol'`,
          assetClass: sql<AssetClass | null>`${chartQuestScenarios.sealedPayload}->>'assetClass'`,
          optimalRegime: sql<QuestOptimalRegime | null>`${chartQuestScenarios.sealedPayload}->>'optimalRegime'`,
          regimeTag: sql<string | null>`${chartQuestScenarios.sealedPayload}->>'regimeTag'`,
          mentorNote: sql<string | null>`${chartQuestScenarios.sealedPayload}->>'mentorNote'`
        })
        .from(chartQuestScenarios)

      const rows = await (conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery)
        .orderBy(desc(chartQuestScenarios.updatedAt), desc(chartQuestScenarios.createdAt))
        .limit(200)

      if (rows.length === 0) {
        return []
      }

      const ids = rows.map((r) => r.id)
      const publishedIds = rows.filter((r) => r.status === "published").map((r) => r.id)
      const shouldCheckViewerSpoilers = Boolean(filters.viewerUserId && publishedIds.length > 0)

      const [attemptRows, funnelRows, viewedRows, viewerAttemptRows] = await Promise.all([
        db
          .select({
            scenarioId: chartQuestAttempts.scenarioId,
            total: sql<number>`count(*)::int`
          })
          .from(chartQuestAttempts)
          .where(inArray(chartQuestAttempts.scenarioId, ids))
          .groupBy(chartQuestAttempts.scenarioId),
        db
          .select({
            scenarioId: chartQuestFunnelEvents.scenarioId,
            eventType: chartQuestFunnelEvents.eventType,
            total: sql<number>`count(*)::int`
          })
          .from(chartQuestFunnelEvents)
          .where(inArray(chartQuestFunnelEvents.scenarioId, ids))
          .groupBy(chartQuestFunnelEvents.scenarioId, chartQuestFunnelEvents.eventType),
        shouldCheckViewerSpoilers
          ? db
              .select({ scenarioId: chartQuestCuratorViews.scenarioId })
              .from(chartQuestCuratorViews)
              .where(
                and(
                  eq(chartQuestCuratorViews.userId, filters.viewerUserId!),
                  inArray(chartQuestCuratorViews.scenarioId, publishedIds)
                )
              )
          : Promise.resolve([] as { scenarioId: string }[]),
        shouldCheckViewerSpoilers
          ? db
              .select({ scenarioId: chartQuestAttempts.scenarioId })
              .from(chartQuestAttempts)
              .where(
                and(
                  eq(chartQuestAttempts.userId, filters.viewerUserId!),
                  inArray(chartQuestAttempts.scenarioId, publishedIds)
                )
              )
          : Promise.resolve([] as { scenarioId: string }[])
      ])

      const attemptMap = new Map<string, number>()
      for (const row of attemptRows) {
        attemptMap.set(row.scenarioId, row.total)
      }

      const funnelMap = new Map<string, QuestFunnelCounts>()
      for (const row of funnelRows) {
        const counts = funnelMap.get(row.scenarioId) ?? emptyFunnelCounts()
        if (row.eventType in counts) {
          counts[row.eventType] = row.total
        }
        funnelMap.set(row.scenarioId, counts)
      }

      const viewerUnmaskedPublished = new Set<string>()
      for (const row of viewedRows) {
        viewerUnmaskedPublished.add(row.scenarioId)
      }
      for (const row of viewerAttemptRows) {
        viewerUnmaskedPublished.add(row.scenarioId)
      }

      return rows.map((row) => {
        const redactLiveSpoiler =
          row.status === "published" && !viewerUnmaskedPublished.has(row.id)
        return {
          ...row,
          symbol: redactLiveSpoiler ? null : row.symbol,
          assetClass: redactLiveSpoiler ? null : row.assetClass,
          optimalRegime: redactLiveSpoiler ? null : row.optimalRegime,
          regimeTag: redactLiveSpoiler ? null : row.regimeTag,
          mentorNote: redactLiveSpoiler ? null : row.mentorNote,
          attemptCount: attemptMap.get(row.id) ?? 0,
          funnelSummary: funnelMap.get(row.id) ?? emptyFunnelCounts()
        }
      })
    },
    findQuestById: async (id) => {
      const [row] = await db
        .select()
        .from(chartQuestScenarios)
        .where(eq(chartQuestScenarios.id, id))
        .limit(1)
      return row ?? null
    },
    upsertCuratorView: async (scenarioId, userId, viewedAt) => {
      await db
        .insert(chartQuestCuratorViews)
        .values({
          scenarioId,
          userId,
          viewedAt
        })
        .onConflictDoUpdate({
          target: [chartQuestCuratorViews.scenarioId, chartQuestCuratorViews.userId],
          set: { viewedAt }
        })
    },
    updateQuest: async (id, patch, options) => {
      if (options?.assignQuestNumberIfMissing) {
        return db.transaction(async (tx) => {
          const [current] = await tx
            .select({
              id: chartQuestScenarios.id,
              kind: chartQuestScenarios.kind,
              questNumber: chartQuestScenarios.questNumber
            })
            .from(chartQuestScenarios)
            .where(eq(chartQuestScenarios.id, id))
            .limit(1)
          if (!current) return null
          let nextPatch: AdminQuestUpdatePatch & { questNumber?: number } = patch
          if (current.kind === "daily" && current.questNumber === null) {
            await tx.execute(
              sql`SELECT pg_advisory_xact_lock(hashtext('chart_quest_number_seq'))`
            )
            const [maxRow] = await tx
              .select({
                maxNum: sql<number>`COALESCE(MAX(${chartQuestScenarios.questNumber}), 0)::int`
              })
              .from(chartQuestScenarios)
            nextPatch = {
              ...patch,
              questNumber: (maxRow?.maxNum ?? 0) + 1
            }
          }
          const [updated] = await tx
            .update(chartQuestScenarios)
            .set(nextPatch)
            .where(eq(chartQuestScenarios.id, id))
            .returning()
          return updated ?? null
        })
      }
      const [updated] = await db
        .update(chartQuestScenarios)
        .set(patch)
        .where(eq(chartQuestScenarios.id, id))
        .returning()
      return updated ?? null
    },
    deleteQuest: async (id) => {
      const deleted = await db
        .delete(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.id, id),
            inArray(chartQuestScenarios.status, ["draft", "archived"])
          )
        )
        .returning({ id: chartQuestScenarios.id })
      return deleted.length > 0
    },
    createBuildRequest: async (record) => {
      const [created] = await db.insert(chartQuestBuildRequests).values(record).returning()
      return created!
    },
    listBuildRequests: async (filters) => {
      const base = db.select().from(chartQuestBuildRequests)
      const filtered = filters.status
        ? base.where(eq(chartQuestBuildRequests.status, filters.status))
        : base
      return filtered.orderBy(desc(chartQuestBuildRequests.createdAt)).limit(filters.limit)
    },
    getQuestFunnel: async (scenarioId) => {
      const rows = await db
        .select({
          eventType: chartQuestFunnelEvents.eventType,
          embedHost: chartQuestFunnelEvents.embedHost,
          total: sql<number>`count(*)::int`
        })
        .from(chartQuestFunnelEvents)
        .where(eq(chartQuestFunnelEvents.scenarioId, scenarioId))
        .groupBy(chartQuestFunnelEvents.eventType, chartQuestFunnelEvents.embedHost)

      const byEventType = emptyFunnelCounts()
      const hostMap = new Map<string, QuestFunnelByHostRow>()
      let totalEvents = 0

      for (const row of rows) {
        totalEvents += row.total
        if (row.eventType in byEventType) {
          byEventType[row.eventType] += row.total
        }
        const host = row.embedHost?.trim() || "direct"
        const bucket = hostMap.get(host) ?? {
          embedHost: host,
          ...emptyFunnelCounts(),
          total: 0
        }
        if (row.eventType in bucket) {
          bucket[row.eventType] += row.total
        }
        bucket.total += row.total
        hostMap.set(host, bucket)
      }

      return {
        byEventType,
        byEmbedHost: Array.from(hostMap.values()).sort((a, b) => b.total - a.total),
        totalEvents
      }
    }
  }
}

async function defaultAuthorizeMentor(headers: Headers): Promise<MentorAuthResult> {
  const exit = await appRuntime.runPromiseExit(requireMentor(headers))
  return mapMentorAuthExit(exit)
}

function parseOptionalDate(raw: unknown): { ok: true; value: Date | null } | { ok: false } {
  if (raw === null) return { ok: true, value: null }
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? { ok: false } : { ok: true, value: raw }
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim()
    if (!trimmed) return { ok: true, value: null }
    const parsed = new Date(trimmed)
    return Number.isNaN(parsed.getTime()) ? { ok: false } : { ok: true, value: parsed }
  }
  return { ok: false }
}

const questIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export function createAdminQuestRoutes(options: CreateAdminQuestRoutesOptions = {}) {
  let cachedRepo: AdminQuestRepository | null = null

  async function getRepo(): Promise<AdminQuestRepository> {
    if (options.repo) return options.repo
    if (!cachedRepo) {
      const db = await appRuntime.runPromise(
        Effect.map(DbService, (dbService) => dbService.db)
      )
      cachedRepo = createPgAdminQuestRepository(db)
    }
    return cachedRepo
  }

  const checkMentor = options.authorizeMentor ?? defaultAuthorizeMentor

  return new Elysia({ name: "phark.routes.admin.quests" })
    .get(
      "/quests",
      async ({ request, query, set }) => {
        const auth = await checkMentor(request.headers)
        if (!auth.ok) {
          set.status = auth.status
          return { error: auth.error, code: auth.code }
        }

        const filters: {
          status?: QuestStatus
          kind?: QuestKind
          visibility?: QuestVisibility
          viewerUserId: string
        } = { viewerUserId: auth.userId }

        if (query.status !== undefined && query.status !== "") {
          if (!VALID_STATUSES.has(query.status as QuestStatus)) {
            set.status = 400
            return { error: "Invalid quest status filter", code: "ValidationError" }
          }
          filters.status = query.status as QuestStatus
        }

        if (query.kind !== undefined && query.kind !== "") {
          if (!VALID_KINDS.has(query.kind as QuestKind)) {
            set.status = 400
            return { error: "Invalid quest kind filter", code: "ValidationError" }
          }
          filters.kind = query.kind as QuestKind
        }

        if (query.visibility !== undefined && query.visibility !== "") {
          if (!VALID_VISIBILITIES.has(query.visibility as QuestVisibility)) {
            set.status = 400
            return { error: "Invalid quest visibility filter", code: "ValidationError" }
          }
          filters.visibility = query.visibility as QuestVisibility
        }

        const repo = await getRepo()
        const quests = await repo.listQuests(filters)
        return { quests }
      },
      {
        query: t.Object({
          status: t.Optional(t.String()),
          kind: t.Optional(t.String()),
          visibility: t.Optional(t.String())
        })
      }
    )
    .get(
      "/quests/build-requests",
      async ({ request, query, set }) => {
        const auth = await checkMentor(request.headers)
        if (!auth.ok) {
          set.status = auth.status
          return { error: auth.error, code: auth.code }
        }

        let statusFilter: "pending" | "processing" | "completed" | "failed" | undefined
        if (query.status !== undefined && query.status !== "") {
          if (!VALID_BUILD_REQUEST_STATUSES.has(query.status)) {
            set.status = 400
            return { error: "Invalid build request status filter", code: "ValidationError" }
          }
          statusFilter = query.status as "pending" | "processing" | "completed" | "failed"
        }

        const rawLimit = query.limit ? Number(query.limit) : 50
        const limit =
          Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(100, Math.floor(rawLimit)) : 50

        const repo = await getRepo()
        const buildRequests = await repo.listBuildRequests({
          status: statusFilter,
          limit
        })
        return { buildRequests }
      },
      {
        query: t.Object({
          status: t.Optional(t.String()),
          limit: t.Optional(t.String())
        })
      }
    )
    .post("/quests/build-requests", async ({ request, body, set }) => {
      const auth = await checkMentor(request.headers)
      if (!auth.ok) {
        set.status = auth.status
        return { error: auth.error, code: auth.code }
      }

      const payload = (body ?? {}) as Record<string, unknown>
      const symbol =
        typeof payload.symbol === "string" ? payload.symbol.trim().toUpperCase() : ""
      if (!symbol || symbol.length > 32) {
        set.status = 400
        return { error: "symbol is required (1-32 characters)", code: "ValidationError" }
      }

      const parsedCutoff = parseOptionalDate(payload.cutoffUtc)
      if (!parsedCutoff.ok || !parsedCutoff.value) {
        set.status = 400
        return { error: "Valid cutoffUtc timestamp is required", code: "ValidationError" }
      }

      const rawHorizon =
        payload.horizonMinutes === undefined ? 240 : Number(payload.horizonMinutes)
      if (!Number.isInteger(rawHorizon) || rawHorizon < 15 || rawHorizon > 4320) {
        set.status = 400
        return {
          error: "horizonMinutes must be an integer between 15 and 4320",
          code: "ValidationError"
        }
      }

      const title = typeof payload.title === "string" ? payload.title.trim() : ""
      if (!title || title.length > 200) {
        set.status = 400
        return { error: "title is required (1-200 characters)", code: "ValidationError" }
      }

      const slug = typeof payload.slug === "string" ? payload.slug.trim().toLowerCase() : ""
      if (!slug || !SLUG_PATTERN.test(slug)) {
        set.status = 400
        return {
          error: "slug must be lowercase alphanumeric with hyphens",
          code: "ValidationError"
        }
      }
      if (isReservedQuestSlug(slug)) {
        set.status = 400
        return { error: `Quest slug "${slug}" is reserved`, code: "ValidationError" }
      }

      const rawKind = payload.kind === undefined ? "campaign" : payload.kind
      if (typeof rawKind !== "string" || !VALID_KINDS.has(rawKind as QuestKind)) {
        set.status = 400
        return { error: "kind must be daily or campaign", code: "ValidationError" }
      }

      let mentorNote: string | null = null
      if (payload.mentorNote !== undefined && payload.mentorNote !== null) {
        if (typeof payload.mentorNote !== "string") {
          set.status = 400
          return { error: "mentorNote must be a string", code: "ValidationError" }
        }
        const trimmedNote = payload.mentorNote.trim()
        mentorNote = trimmedNote.length > 0 ? trimmedNote.slice(0, 2000) : null
      }

      const now = new Date()
      const repo = await getRepo()
      const created = await repo.createBuildRequest({
        id: crypto.randomUUID(),
        requestedByUserId: auth.userId,
        symbol,
        cutoffUtc: parsedCutoff.value,
        horizonMinutes: rawHorizon,
        title,
        slug,
        kind: rawKind as QuestKind,
        mentorNote,
        status: "pending",
        scenarioId: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now
      })

      return { buildRequest: created }
    })
    .get(
      "/quests/:id/funnel",
      async ({ request, params, set }) => {
        const auth = await checkMentor(request.headers)
        if (!auth.ok) {
          set.status = auth.status
          return { error: auth.error, code: auth.code }
        }

        const repo = await getRepo()
        const scenario = await repo.findQuestById(params.id)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const funnel = await repo.getQuestFunnel(scenario.id)
        return {
          scenarioId: scenario.id,
          ...funnel
        }
      },
      { params: questIdParamSchema }
    )
    .get(
      "/quests/:id",
      async ({ request, params, set }) => {
        const auth = await checkMentor(request.headers)
        if (!auth.ok) {
          set.status = auth.status
          return { error: auth.error, code: auth.code }
        }

        const repo = await getRepo()
        const scenario = await repo.findQuestById(params.id)
        if (!scenario) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        await repo.upsertCuratorView(scenario.id, auth.userId, new Date())

        return {
          quest: scenario,
          curatorViewRecorded: true
        }
      },
      { params: questIdParamSchema }
    )
    .patch(
      "/quests/:id",
      async ({ request, params, body, set }) => {
        const auth = await checkMentor(request.headers)
        if (!auth.ok) {
          set.status = auth.status
          return { error: auth.error, code: auth.code }
        }

        const repo = await getRepo()
        const existing = await repo.findQuestById(params.id)
        if (!existing) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        const payload = (body ?? {}) as Record<string, unknown>
        const now = new Date()
        const patch: AdminQuestUpdatePatch = { updatedAt: now }

        if (payload.title !== undefined) {
          if (typeof payload.title !== "string" || payload.title.trim().length === 0) {
            set.status = 400
            return { error: "title must be a non-empty string", code: "ValidationError" }
          }
          const trimmed = payload.title.trim()
          if (trimmed.length > 200) {
            set.status = 400
            return { error: "title must be at most 200 characters", code: "ValidationError" }
          }
          patch.title = trimmed
        }

        if (payload.slug !== undefined) {
          if (typeof payload.slug !== "string") {
            set.status = 400
            return { error: "slug must be a string", code: "ValidationError" }
          }
          const normalizedSlug = payload.slug.trim().toLowerCase()
          if (!SLUG_PATTERN.test(normalizedSlug)) {
            set.status = 400
            return {
              error: "slug must be lowercase alphanumeric with hyphens",
              code: "ValidationError"
            }
          }
          if (isReservedQuestSlug(normalizedSlug)) {
            set.status = 400
            return {
              error: `Quest slug "${normalizedSlug}" is reserved`,
              code: "ValidationError"
            }
          }
          patch.slug = normalizedSlug
        }

        if (payload.status !== undefined) {
          if (
            typeof payload.status !== "string" ||
            !VALID_STATUSES.has(payload.status as QuestStatus)
          ) {
            set.status = 400
            return { error: "Invalid quest status", code: "ValidationError" }
          }
          patch.status = payload.status as QuestStatus
          if (patch.status === "published" && existing.publishedAt === null) {
            patch.publishedAt = now
          }
        }

        if (payload.visibility !== undefined) {
          if (
            typeof payload.visibility !== "string" ||
            !VALID_VISIBILITIES.has(payload.visibility as QuestVisibility)
          ) {
            set.status = 400
            return { error: "Invalid quest visibility", code: "ValidationError" }
          }
          patch.visibility = payload.visibility as QuestVisibility
        }

        if (payload.difficulty !== undefined) {
          if (
            typeof payload.difficulty !== "string" ||
            !VALID_DIFFICULTIES.has(payload.difficulty as QuestDifficulty)
          ) {
            set.status = 400
            return { error: "Invalid quest difficulty", code: "ValidationError" }
          }
          patch.difficulty = payload.difficulty as QuestDifficulty
        }

        if (payload.activeDateKey !== undefined) {
          if (payload.activeDateKey === null || payload.activeDateKey === "") {
            patch.activeDateKey = null
          } else if (
            typeof payload.activeDateKey === "string" &&
            isValidCalendarDateKey(payload.activeDateKey.trim())
          ) {
            patch.activeDateKey = payload.activeDateKey.trim()
          } else {
            set.status = 400
            return {
              error: "activeDateKey must be a valid calendar date in YYYY-MM-DD format or null",
              code: "ValidationError"
            }
          }
        }

        const resultingStatus = patch.status ?? existing.status
        const resultingActiveDateKey =
          patch.activeDateKey !== undefined ? patch.activeDateKey : existing.activeDateKey
        if (existing.kind === "daily" && resultingStatus === "scheduled" && !resultingActiveDateKey) {
          set.status = 400
          return {
            error: "Scheduled daily quests require a valid activeDateKey",
            code: "ValidationError"
          }
        }

        if (payload.closesAt !== undefined) {
          const parsedCloses = parseOptionalDate(payload.closesAt)
          if (!parsedCloses.ok) {
            set.status = 400
            return { error: "Invalid closesAt timestamp", code: "ValidationError" }
          }
          patch.closesAt = parsedCloses.value
        }

        if (payload.embedEnabled !== undefined) {
          if (typeof payload.embedEnabled !== "boolean") {
            set.status = 400
            return { error: "embedEnabled must be a boolean", code: "ValidationError" }
          }
          patch.embedEnabled = payload.embedEnabled
        }

        if (payload.embedAllowedOrigins !== undefined) {
          if (payload.embedAllowedOrigins === null) {
            patch.embedAllowedOrigins = null
          } else if (Array.isArray(payload.embedAllowedOrigins)) {
            patch.embedAllowedOrigins = sanitizeEmbedAllowedOrigins(
              payload.embedAllowedOrigins.filter((item): item is string => typeof item === "string")
            )
          } else {
            set.status = 400
            return {
              error: "embedAllowedOrigins must be an array of HTTPS origins or null",
              code: "ValidationError"
            }
          }
        }

        const nestedSealed =
          payload.sealedPayload && typeof payload.sealedPayload === "object"
            ? (payload.sealedPayload as Record<string, unknown>)
            : null
        const rawMentorNote =
          nestedSealed && "mentorNote" in nestedSealed
            ? nestedSealed.mentorNote
            : payload.mentorNote
        const rawOptimalRegime =
          nestedSealed && "optimalRegime" in nestedSealed
            ? nestedSealed.optimalRegime
            : payload.optimalRegime

        if (rawMentorNote !== undefined || rawOptimalRegime !== undefined) {
          const nextSealed: QuestSealedPayload = { ...existing.sealedPayload }
          if (rawMentorNote !== undefined) {
            if (rawMentorNote === null) {
              nextSealed.mentorNote = null
            } else if (typeof rawMentorNote === "string") {
              const trimmedNote = rawMentorNote.trim()
              nextSealed.mentorNote = trimmedNote.length > 0 ? trimmedNote.slice(0, 2000) : null
            } else {
              set.status = 400
              return { error: "mentorNote must be a string or null", code: "ValidationError" }
            }
          }
          if (rawOptimalRegime !== undefined) {
            if (
              typeof rawOptimalRegime !== "string" ||
              !VALID_OPTIMAL_REGIMES.has(rawOptimalRegime as QuestOptimalRegime)
            ) {
              set.status = 400
              return { error: "Invalid optimalRegime value", code: "ValidationError" }
            }
            nextSealed.optimalRegime = rawOptimalRegime as QuestOptimalRegime
          }
          patch.sealedPayload = nextSealed
        }

        try {
          const shouldAssignQuestNumber =
            existing.kind === "daily" &&
            patch.status === "published" &&
            existing.questNumber === null
          const updated = await repo.updateQuest(
            existing.id,
            patch,
            shouldAssignQuestNumber ? { assignQuestNumberIfMissing: true } : undefined
          )
          if (!updated) {
            set.status = 404
            return { error: "Quest not found", code: "NotFoundError" }
          }
          await repo.upsertCuratorView(updated.id, auth.userId, now)
          return { quest: updated }
        } catch (err) {
          if (isPgUniqueViolation(err)) {
            set.status = 409
            return {
              error: "Slug or daily activeDateKey conflicts with an existing quest",
              code: "ConflictError"
            }
          }
          throw err
        }
      },
      { params: questIdParamSchema }
    )
    .delete(
      "/quests/:id",
      async ({ request, params, set }) => {
        const auth = await checkMentor(request.headers)
        if (!auth.ok) {
          set.status = auth.status
          return { error: auth.error, code: auth.code }
        }

        const repo = await getRepo()
        const existing = await repo.findQuestById(params.id)
        if (!existing) {
          set.status = 404
          return { error: "Quest not found", code: "NotFoundError" }
        }

        if (existing.status !== "draft" && existing.status !== "archived") {
          set.status = 400
          return {
            error: "Only draft or archived quests can be deleted",
            code: "ValidationError"
          }
        }

        const deleted = await repo.deleteQuest(existing.id)
        if (!deleted) {
          set.status = 409
          return {
            error: "Quest status changed and can no longer be deleted",
            code: "ConflictError"
          }
        }
        return { deleted: true, id: existing.id }
      },
      { params: questIdParamSchema }
    )
}

export const adminQuestRoutes = createAdminQuestRoutes()
