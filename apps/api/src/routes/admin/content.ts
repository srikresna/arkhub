import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { DbService, botJobs, liveSessions, resources, type PharkDatabase } from "@phark/db"
import { CreateLiveSessionSchema, CreateResourceSchema, NotFoundError } from "@phark/shared"
import { JobQueueService } from "../../services/jobs"
import { requireAdmin } from "../../middleware/session"
import { decodeBody, runEffect } from "../../runtime"

function cancelLiveSessionReminders(db: PharkDatabase, sessionId: string) {
  return db
    .delete(botJobs)
    .where(
      and(
        eq(botJobs.type, "remind_live"),
        inArray(botJobs.status, ["pending", "failed"]),
        sql`${botJobs.payload}->>'sessionId' = ${sessionId}`
      )
    )
}

function enqueueLiveSessionReminders(
  jobs: JobQueueService["Type"],
  sessionId: string,
  startsAt: Date
) {
  return Effect.gen(function* () {
    const nowMs = Date.now()
    const oneHourBefore = new Date(startsAt.getTime() - 60 * 60 * 1000)
    const fifteenMinBefore = new Date(startsAt.getTime() - 15 * 60 * 1000)
    if (oneHourBefore.getTime() > nowMs) {
      yield* jobs.enqueue("remind_live", { sessionId, stage: "1h_before" }, oneHourBefore)
    }
    if (fifteenMinBefore.getTime() > nowMs) {
      yield* jobs.enqueue("remind_live", { sessionId, stage: "15m_before" }, fifteenMinBefore)
    }
    if (startsAt.getTime() > nowMs) {
      yield* jobs.enqueue("remind_live", { sessionId, stage: "live_now" }, startsAt)
    }
  })
}

const contentIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const adminContentRoutes = new Elysia({ name: "phark.routes.admin.content" })
  .get("/resources", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const rows = yield* dbService.query(
          (db) => db.select().from(resources).orderBy(desc(resources.createdAt)),
          "adminListResources"
        )
        return { resources: rows }
      }),
      set
    )
  )
  .post("/resources", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateResourceSchema, body)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService

        const id = crypto.randomUUID()
        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(resources)
              .values({
                id,
                title: parsed.title,
                summary: parsed.summary ?? null,
                type: parsed.type,
                category: parsed.category,
                assetClass: parsed.assetClass ?? null,
                contentMarkdown: parsed.contentMarkdown ?? null,
                externalUrl: parsed.externalUrl ?? null,
                fileUrl: parsed.fileUrl ?? null,
                allowedRoleIds: [...parsed.allowedRoleIds],
                isPublished: parsed.isPublished ?? true,
                createdBy: adminCtx.user.id
              })
              .returning(),
          "createResource"
        )

        if (parsed.announceOnPublish && created.isPublished) {
          yield* jobs.enqueue("broadcast_resource", {
            resourceId: created.id,
            title: created.title,
            category: created.category,
            type: created.type,
            allowedRoleIds: created.allowedRoleIds
          })
        }

        return { resource: created }
      }),
      set
    )
  )
  .patch(
    "/resources/:id",
    ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateResourceSchema, body)
        const dbService = yield* DbService
        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(resources)
              .set({
                title: parsed.title,
                summary: parsed.summary ?? null,
                type: parsed.type,
                category: parsed.category,
                assetClass: parsed.assetClass ?? null,
                contentMarkdown: parsed.contentMarkdown ?? null,
                externalUrl: parsed.externalUrl ?? null,
                fileUrl: parsed.fileUrl ?? null,
                allowedRoleIds: [...parsed.allowedRoleIds],
                isPublished: parsed.isPublished ?? true,
                updatedAt: new Date()
              })
              .where(eq(resources.id, params.id))
              .returning(),
          "updateResource"
        )
        if (!updated) {
          return yield* Effect.fail(new NotFoundError({ resource: "Resource", id: params.id }))
        }
        return { resource: updated }
      }),
      set
    ),
    { params: contentIdParamSchema }
  )
  .delete(
    "/resources/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        yield* dbService.query(
          (db) => db.delete(resources).where(eq(resources.id, params.id)),
          "deleteResource"
        )
        return { deleted: true }
      }),
      set
    ),
    { params: contentIdParamSchema }
  )
  .get("/schedule", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const rows = yield* dbService.query(
          (db) => db.select().from(liveSessions).orderBy(desc(liveSessions.startsAt)),
          "adminListLive"
        )
        return { sessions: rows }
      }),
      set
    )
  )
  .post("/schedule", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateLiveSessionSchema, body)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService

        const id = crypto.randomUUID()
        const startsAt = new Date(parsed.startsAt)
        const endsAt = parsed.endsAt
          ? new Date(parsed.endsAt)
          : new Date(startsAt.getTime() + 2 * 60 * 60 * 1000)

        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(liveSessions)
              .values({
                id,
                title: parsed.title,
                description: parsed.description ?? null,
                mentorName: parsed.mentorName,
                assetClass: parsed.assetClass ?? null,
                startsAt,
                endsAt,
                platform: parsed.platform,
                joinUrl: parsed.joinUrl,
                recordingUrl: parsed.recordingUrl ?? null,
                allowedRoleIds: [...parsed.allowedRoleIds],
                createdBy: adminCtx.user.id
              })
              .returning(),
          "createLiveSession"
        )

        yield* enqueueLiveSessionReminders(jobs, id, startsAt)

        return { session: created }
      }),
      set
    )
  )
  .patch(
    "/schedule/:id",
    ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateLiveSessionSchema, body)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService
        const startsAt = new Date(parsed.startsAt)
        const endsAt = parsed.endsAt
          ? new Date(parsed.endsAt)
          : new Date(startsAt.getTime() + 2 * 60 * 60 * 1000)

        const [existing] = yield* dbService.query(
          (db) => db.select().from(liveSessions).where(eq(liveSessions.id, params.id)),
          "getLiveSessionForUpdate"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "Live session", id: params.id }))
        }

        const startsAtChanged = existing.startsAt.getTime() !== startsAt.getTime()

        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(liveSessions)
              .set({
                title: parsed.title,
                description: parsed.description ?? null,
                mentorName: parsed.mentorName,
                assetClass: parsed.assetClass ?? null,
                startsAt,
                endsAt,
                platform: parsed.platform,
                joinUrl: parsed.joinUrl,
                recordingUrl: parsed.recordingUrl ?? null,
                allowedRoleIds: [...parsed.allowedRoleIds],
                ...(startsAtChanged
                  ? { reminder1hSentAt: null, reminderStartSentAt: null }
                  : {}),
                updatedAt: new Date()
              })
              .where(eq(liveSessions.id, params.id))
              .returning(),
          "updateLiveSession"
        )
        if (!updated) {
          return yield* Effect.fail(new NotFoundError({ resource: "Live session", id: params.id }))
        }

        if (startsAtChanged) {
          yield* dbService.query(
            (db) => cancelLiveSessionReminders(db, params.id),
            "cancelStaleLiveReminders"
          )
          yield* enqueueLiveSessionReminders(jobs, params.id, startsAt)
        }

        return { session: updated }
      }),
      set
    ),
    { params: contentIdParamSchema }
  )
  .delete(
    "/schedule/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        yield* dbService.query(
          (db) => cancelLiveSessionReminders(db, params.id),
          "cancelDeletedLiveReminders"
        )
        yield* dbService.query(
          (db) => db.delete(liveSessions).where(eq(liveSessions.id, params.id)),
          "deleteLiveSession"
        )
        return { deleted: true }
      }),
      set
    ),
    { params: contentIdParamSchema }
  )
