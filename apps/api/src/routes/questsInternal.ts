import { createHash, timingSafeEqual } from "node:crypto"
import { Elysia, t } from "elysia"
import { Effect, Option, Redacted } from "effect"
import { asc, eq } from "drizzle-orm"
import {
  DbService,
  chartQuestBuildRequests,
  chartQuestScenarios,
  type PharkDatabase
} from "@phark/db"
import type {
  QuestBlindPayload,
  QuestDifficulty,
  QuestKind,
  QuestOptimalRegime,
  QuestSealedPayload,
  QuestVisibility
} from "@phark/shared"
import { appRuntime } from "../runtime"
import { AppConfigService } from "../services/config"
import { sanitizeEmbedAllowedOrigins } from "../services/questSecurity"
import { isReservedQuestSlug, type QuestScenarioRecord } from "../services/questService"
import {
  isValidCalendarDateKey,
  type AdminQuestBuildRequestRecord
} from "./admin/quests"

const VALID_KINDS = new Set<QuestKind>(["daily", "campaign"])
const VALID_DIFFICULTIES = new Set<QuestDifficulty>(["standard", "advanced", "trap"])
const VALID_VISIBILITIES = new Set<QuestVisibility>(["public", "member_only"])
const VALID_OPTIMAL_REGIMES = new Set<QuestOptimalRegime>([
  "directional_long",
  "directional_short",
  "no_trade_trap"
])
const VALID_INTERNAL_BUILD_STATUSES = new Set<"processing" | "completed" | "failed">([
  "processing",
  "completed",
  "failed"
])
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,95}$/

export function verifyInternalIngestToken(
  providedToken: string | null | undefined,
  configuredSecret: string | null | undefined
): boolean {
  const secret = configuredSecret?.trim() ?? ""
  const provided = providedToken?.trim() ?? ""
  if (!secret || !provided) {
    return false
  }
  const expectedDigest = createHash("sha256").update(secret, "utf8").digest()
  const providedDigest = createHash("sha256").update(provided, "utf8").digest()
  return timingSafeEqual(providedDigest, expectedDigest)
}

export interface QuestsInternalRepository {
  createDraftScenario: (input: {
    scenario: QuestScenarioRecord
    buildRequestId: string | null
  }) => Promise<QuestScenarioRecord>
  listPendingBuildRequests: (limit: number) => Promise<AdminQuestBuildRequestRecord[]>
  updateBuildRequest: (
    id: string,
    patch: {
      status?: "processing" | "completed" | "failed"
      scenarioId?: string | null
      errorMessage?: string | null
      updatedAt: Date
    }
  ) => Promise<AdminQuestBuildRequestRecord | null>
}

export interface CreateQuestsInternalRoutesOptions {
  repo?: QuestsInternalRepository
  getIngestSecret?: () => Promise<string | null>
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false
  const record = err as { code?: unknown; cause?: { code?: unknown } }
  return record.code === "23505" || record.cause?.code === "23505"
}

function isValidBlindPayload(raw: unknown): raw is QuestBlindPayload {
  if (!raw || typeof raw !== "object") return false
  const b = raw as Record<string, unknown>
  return (
    typeof b.htfTf === "string" &&
    typeof b.mtfTf === "string" &&
    typeof b.ltfTf === "string" &&
    Array.isArray(b.htfBars) &&
    Array.isArray(b.mtfBars) &&
    Array.isArray(b.ltfBars) &&
    b.ltfBars.length > 0 &&
    typeof b.cutoffSyntheticTs === "number" &&
    Number.isFinite(b.cutoffSyntheticTs) &&
    typeof b.sessionLabel === "string" &&
    typeof b.atrLtfRebased === "number" &&
    Number.isFinite(b.atrLtfRebased) &&
    b.atrLtfRebased > 0 &&
    typeof b.spreadBps === "number" &&
    Number.isFinite(b.spreadBps) &&
    b.spreadBps >= 0
  )
}

function isValidSealedPayload(raw: unknown): raw is QuestSealedPayload {
  if (!raw || typeof raw !== "object") return false
  const s = raw as Record<string, unknown>
  return (
    typeof s.symbol === "string" &&
    s.symbol.trim().length > 0 &&
    typeof s.assetClass === "string" &&
    typeof s.realCutoffTs === "number" &&
    Number.isFinite(s.realCutoffTs) &&
    typeof s.scaleFactor === "number" &&
    Number.isFinite(s.scaleFactor) &&
    s.scaleFactor > 0 &&
    typeof s.optimalRegime === "string" &&
    VALID_OPTIMAL_REGIMES.has(s.optimalRegime as QuestOptimalRegime) &&
    typeof s.regimeTag === "string" &&
    Array.isArray(s.futureLtfBars) &&
    Array.isArray(s.future1mBars)
  )
}

export function createPgQuestsInternalRepository(db: PharkDatabase): QuestsInternalRepository {
  return {
    createDraftScenario: async ({ scenario, buildRequestId }) => {
      return db.transaction(async (tx) => {
        const [created] = await tx.insert(chartQuestScenarios).values(scenario).returning()
        if (buildRequestId) {
          await tx
            .update(chartQuestBuildRequests)
            .set({
              status: "completed",
              scenarioId: created!.id,
              errorMessage: null,
              updatedAt: scenario.createdAt
            })
            .where(eq(chartQuestBuildRequests.id, buildRequestId))
        }
        return created!
      })
    },
    listPendingBuildRequests: async (limit) => {
      return db
        .select()
        .from(chartQuestBuildRequests)
        .where(eq(chartQuestBuildRequests.status, "pending"))
        .orderBy(asc(chartQuestBuildRequests.createdAt))
        .limit(limit)
    },
    updateBuildRequest: async (id, patch) => {
      const [updated] = await db
        .update(chartQuestBuildRequests)
        .set(patch)
        .where(eq(chartQuestBuildRequests.id, id))
        .returning()
      return updated ?? null
    }
  }
}

const buildRequestIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export function createQuestsInternalRoutes(options: CreateQuestsInternalRoutesOptions = {}) {
  let cachedRepo: QuestsInternalRepository | null = null

  async function getRepo(): Promise<QuestsInternalRepository> {
    if (options.repo) return options.repo
    if (!cachedRepo) {
      const db = await appRuntime.runPromise(Effect.map(DbService, (dbService) => dbService.db))
      cachedRepo = createPgQuestsInternalRepository(db)
    }
    return cachedRepo
  }

  async function resolveSecret(): Promise<string | null> {
    if (options.getIngestSecret) {
      return options.getIngestSecret()
    }
    const config = await appRuntime.runPromise(AppConfigService)
    return Option.isSome(config.arkIngestSecret) ? Redacted.value(config.arkIngestSecret.value) : null
  }

  async function authenticate(request: Request): Promise<boolean> {
    const secret = await resolveSecret()
    return verifyInternalIngestToken(request.headers.get("x-ingest-token"), secret)
  }

  return new Elysia({ name: "phark.routes.quests.internal", prefix: "/api/internal/quests" })
    .post("/drafts", async ({ request, body, set }) => {
      if (!(await authenticate(request))) {
        set.status = 401
        return { error: "Invalid or missing ingest token", code: "UnauthorizedError" }
      }

      const payload = (body ?? {}) as Record<string, unknown>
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

      const title = typeof payload.title === "string" ? payload.title.trim() : ""
      if (!title || title.length > 200) {
        set.status = 400
        return { error: "title is required (1-200 characters)", code: "ValidationError" }
      }

      if (typeof payload.kind !== "string" || !VALID_KINDS.has(payload.kind as QuestKind)) {
        set.status = 400
        return { error: "kind must be daily or campaign", code: "ValidationError" }
      }

      if (
        typeof payload.difficulty !== "string" ||
        !VALID_DIFFICULTIES.has(payload.difficulty as QuestDifficulty)
      ) {
        set.status = 400
        return { error: "difficulty must be standard, advanced, or trap", code: "ValidationError" }
      }

      const rawVisibility = payload.visibility === undefined ? "public" : payload.visibility
      if (
        typeof rawVisibility !== "string" ||
        !VALID_VISIBILITIES.has(rawVisibility as QuestVisibility)
      ) {
        set.status = 400
        return { error: "visibility must be public or member_only", code: "ValidationError" }
      }

      if (payload.embedEnabled !== undefined && typeof payload.embedEnabled !== "boolean") {
        set.status = 400
        return { error: "embedEnabled must be a boolean", code: "ValidationError" }
      }
      const embedEnabled = payload.embedEnabled === undefined ? true : payload.embedEnabled

      let embedAllowedOrigins: string[] | null = null
      if (payload.embedAllowedOrigins !== undefined && payload.embedAllowedOrigins !== null) {
        if (!Array.isArray(payload.embedAllowedOrigins)) {
          set.status = 400
          return {
            error: "embedAllowedOrigins must be an array of HTTPS origins or null",
            code: "ValidationError"
          }
        }
        embedAllowedOrigins = sanitizeEmbedAllowedOrigins(
          payload.embedAllowedOrigins.filter((item): item is string => typeof item === "string")
        )
      }

      let activeDateKey: string | null = null
      if (payload.activeDateKey !== undefined && payload.activeDateKey !== null && payload.activeDateKey !== "") {
        if (
          typeof payload.activeDateKey !== "string" ||
          !isValidCalendarDateKey(payload.activeDateKey.trim())
        ) {
          set.status = 400
          return {
            error: "activeDateKey must be a valid calendar date in YYYY-MM-DD format or null",
            code: "ValidationError"
          }
        }
        activeDateKey = payload.activeDateKey.trim()
      }

      let closesAt: Date | null = null
      if (payload.closesAt !== undefined && payload.closesAt !== null && payload.closesAt !== "") {
        const parsed = new Date(String(payload.closesAt))
        if (Number.isNaN(parsed.getTime())) {
          set.status = 400
          return { error: "Invalid closesAt timestamp", code: "ValidationError" }
        }
        closesAt = parsed
      }

      if (!isValidBlindPayload(payload.blindPayload)) {
        set.status = 400
        return { error: "Invalid blindPayload structure", code: "ValidationError" }
      }

      if (!isValidSealedPayload(payload.sealedPayload)) {
        set.status = 400
        return { error: "Invalid sealedPayload structure", code: "ValidationError" }
      }

      const buildRequestId =
        typeof payload.buildRequestId === "string" && payload.buildRequestId.trim().length > 0
          ? payload.buildRequestId.trim()
          : null

      const now = new Date()
      const scenario: QuestScenarioRecord = {
        id: crypto.randomUUID(),
        slug,
        questNumber: null,
        kind: payload.kind as QuestKind,
        status: "draft",
        visibility: rawVisibility as QuestVisibility,
        embedEnabled,
        embedAllowedOrigins,
        title,
        difficulty: payload.difficulty as QuestDifficulty,
        activeDateKey,
        publishedAt: null,
        closesAt,
        blindPayload: payload.blindPayload,
        sealedPayload: payload.sealedPayload,
        createdByUserId: null,
        createdAt: now,
        updatedAt: now
      }

      const repo = await getRepo()
      try {
        const created = await repo.createDraftScenario({ scenario, buildRequestId })
        return { scenario: created }
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          set.status = 409
          return {
            error: "Slug or daily activeDateKey already exists",
            code: "ConflictError"
          }
        }
        throw err
      }
    })
    .get("/build-requests", async ({ request, set }) => {
      if (!(await authenticate(request))) {
        set.status = 401
        return { error: "Invalid or missing ingest token", code: "UnauthorizedError" }
      }

      const repo = await getRepo()
      const buildRequests = await repo.listPendingBuildRequests(10)
      return { buildRequests }
    })
    .patch(
      "/build-requests/:id",
      async ({ request, params, body, set }) => {
        if (!(await authenticate(request))) {
          set.status = 401
          return { error: "Invalid or missing ingest token", code: "UnauthorizedError" }
        }

        const payload = (body ?? {}) as Record<string, unknown>
        const patch: {
          status?: "processing" | "completed" | "failed"
          scenarioId?: string | null
          errorMessage?: string | null
          updatedAt: Date
        } = { updatedAt: new Date() }

        let hasUpdate = false
        if (payload.status !== undefined) {
          if (
            typeof payload.status !== "string" ||
            !VALID_INTERNAL_BUILD_STATUSES.has(
              payload.status as "processing" | "completed" | "failed"
            )
          ) {
            set.status = 400
            return {
              error: "status must be processing, completed, or failed",
              code: "ValidationError"
            }
          }
          patch.status = payload.status as "processing" | "completed" | "failed"
          hasUpdate = true
        }

        if (payload.scenarioId !== undefined) {
          if (payload.scenarioId === null || payload.scenarioId === "") {
            patch.scenarioId = null
          } else if (typeof payload.scenarioId === "string") {
            patch.scenarioId = payload.scenarioId.trim()
          } else {
            set.status = 400
            return { error: "scenarioId must be a string or null", code: "ValidationError" }
          }
          hasUpdate = true
        }

        if (payload.errorMessage !== undefined) {
          if (payload.errorMessage === null || payload.errorMessage === "") {
            patch.errorMessage = null
          } else if (typeof payload.errorMessage === "string") {
            patch.errorMessage = payload.errorMessage.trim().slice(0, 1000)
          } else {
            set.status = 400
            return { error: "errorMessage must be a string or null", code: "ValidationError" }
          }
          hasUpdate = true
        }

        if (!hasUpdate) {
          set.status = 400
          return { error: "At least one updatable field is required", code: "ValidationError" }
        }

        const repo = await getRepo()
        const updated = await repo.updateBuildRequest(params.id, patch)
        if (!updated) {
          set.status = 404
          return { error: "Build request not found", code: "NotFoundError" }
        }

        return { buildRequest: updated }
      },
      { params: buildRequestIdParamSchema }
    )
}

export const questsInternalRoutes = createQuestsInternalRoutes()
