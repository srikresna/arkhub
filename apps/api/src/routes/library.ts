import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, asc, desc, eq } from "drizzle-orm"
import {
  DbService,
  liveSessions,
  resources,
  roles,
  userGamificationProfiles
} from "@phark/db"
import {
  ForbiddenError,
  NotFoundError,
  type AssetClass,
  type ResourceType
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"
import { syncUserMilestonesEffect } from "../services/gamification"

const VALID_RESOURCE_TYPES = new Set<ResourceType>(["article", "video", "pdf"])
const VALID_ASSET_CLASSES = new Set<AssetClass>(["forex", "commodities", "indices", "crypto"])

const libraryIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const libraryRoutes = new Elysia({ name: "phark.routes.library", prefix: "/api" })
  .get(
    "/resources",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const typeFilter = query.type?.trim() || undefined
          const assetClassFilter = query.assetClass?.trim() || undefined
          if (typeFilter && !VALID_RESOURCE_TYPES.has(typeFilter as ResourceType)) {
            return { resources: [] }
          }
          if (assetClassFilter && !VALID_ASSET_CLASSES.has(assetClassFilter as AssetClass)) {
            return { resources: [] }
          }

          const conditions = [eq(resources.isPublished, true)]
          if (typeFilter) {
            conditions.push(eq(resources.type, typeFilter as ResourceType))
          }
          if (assetClassFilter) {
            conditions.push(eq(resources.assetClass, assetClassFilter as AssetClass))
          }

          const [allResources, allRoles, userProfileRows] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({
                      id: resources.id,
                      title: resources.title,
                      summary: resources.summary,
                      type: resources.type,
                      category: resources.category,
                      assetClass: resources.assetClass,
                      allowedRoleIds: resources.allowedRoleIds,
                      externalUrl: resources.externalUrl,
                      fileUrl: resources.fileUrl,
                      createdAt: resources.createdAt
                    })
                    .from(resources)
                    .where(and(...conditions))
                    .orderBy(desc(resources.createdAt)),
                "listResources"
              ),
              dbService.query(
                (db) =>
                  db
                    .select({
                      id: roles.id,
                      name: roles.name,
                      badgeTone: roles.badgeTone
                    })
                    .from(roles),
                "listRolesForResources"
              ),
              dbService.query(
                (db) =>
                  db
                    .select({ readResourceIds: userGamificationProfiles.readResourceIds })
                    .from(userGamificationProfiles)
                    .where(eq(userGamificationProfiles.userId, ctx.user.id))
                    .limit(1),
                "listUserReadResources"
              )
            ],
            { concurrency: "unbounded" }
          )

          const roleMap = new Map(allRoles.map((r) => [r.id, r]))
          const readResourceSet = new Set(userProfileRows[0]?.readResourceIds ?? [])
          const needle = query.q?.trim().toLowerCase() || ""

          const filtered = needle
            ? allResources.filter(
                (item) =>
                  item.title.toLowerCase().includes(needle) ||
                  item.category.toLowerCase().includes(needle) ||
                  (item.summary ?? "").toLowerCase().includes(needle)
              )
            : allResources

          return {
            resources: filtered.map((item) => {
              const hasAccess =
                ctx.isAdmin ||
                item.allowedRoleIds.length === 0 ||
                item.allowedRoleIds.some((rid) => ctx.roleIds.includes(rid))

              return {
                id: item.id,
                title: item.title,
                summary: item.summary,
                type: item.type,
                category: item.category,
                assetClass: item.assetClass,
                allowedRoles: item.allowedRoleIds
                  .map((rid) => roleMap.get(rid))
                  .filter(Boolean)
                  .map((r) => ({ id: r!.id, name: r!.name, badgeTone: r!.badgeTone })),
                hasAccess,
                isRead: readResourceSet.has(item.id),
                createdAt: item.createdAt,
                externalUrl: hasAccess ? item.externalUrl : null,
                fileUrl: hasAccess && item.fileUrl ? `/api/resources/${item.id}/pdf` : null
              }
            })
          }
        }),
        set
      ),
    {
      query: t.Object({
        type: t.Optional(t.String()),
        assetClass: t.Optional(t.String()),
        q: t.Optional(t.String())
      })
    }
  )
  .get(
    "/resources/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [item] = yield* dbService.query(
          (db) => db.select().from(resources).where(eq(resources.id, params.id)).limit(1),
          "getResourceDetail"
        )
        if (!item || (!item.isPublished && !ctx.isAdmin)) {
          return yield* Effect.fail(new NotFoundError({ resource: "Resource", id: params.id }))
        }

        const hasAccess =
          ctx.isAdmin ||
          item.allowedRoleIds.length === 0 ||
          item.allowedRoleIds.some((rid) => ctx.roleIds.includes(rid))

        if (!hasAccess) {
          return yield* Effect.fail(
            new ForbiddenError({ message: "Your current role does not unlock this resource." })
          )
        }

        yield* syncUserMilestonesEffect(ctx.user.id, { markResourceId: item.id }).pipe(
          Effect.catchAll(() => Effect.void)
        )

        return {
          resource: {
            ...item,
            pdfEndpoint: item.fileUrl ? `/api/resources/${item.id}/pdf` : null
          }
        }
      }),
      set
    ),
    { params: libraryIdParamSchema }
  )
  .get("/schedule", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [sessions, allRoles] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select({
                    id: liveSessions.id,
                    title: liveSessions.title,
                    description: liveSessions.description,
                    mentorName: liveSessions.mentorName,
                    assetClass: liveSessions.assetClass,
                    startsAt: liveSessions.startsAt,
                    endsAt: liveSessions.endsAt,
                    platform: liveSessions.platform,
                    joinUrl: liveSessions.joinUrl,
                    recordingUrl: liveSessions.recordingUrl,
                    allowedRoleIds: liveSessions.allowedRoleIds
                  })
                  .from(liveSessions)
                  .orderBy(asc(liveSessions.startsAt)),
              "listSchedule"
            ),
            dbService.query(
              (db) =>
                db
                  .select({
                    id: roles.id,
                    name: roles.name,
                    badgeTone: roles.badgeTone
                  })
                  .from(roles),
              "listRolesForSchedule"
            )
          ],
          { concurrency: "unbounded" }
        )

        const roleMap = new Map(allRoles.map((r) => [r.id, r]))
        const now = Date.now()

        const enriched = []
        const upcoming = []
        const recordings = []

        for (const s of sessions) {
          const hasAccess =
            ctx.isAdmin ||
            s.allowedRoleIds.length === 0 ||
            s.allowedRoleIds.some((rid) => ctx.roleIds.includes(rid))
          const startMs = s.startsAt.getTime()
          const liveWindowEndMs = Math.max(startMs + 2 * 60 * 60 * 1000, s.endsAt.getTime())
          const status =
            now >= startMs && now <= liveWindowEndMs ? "live" : now < startMs ? "upcoming" : "past"

          const entry = {
            id: s.id,
            title: s.title,
            description: s.description,
            mentorName: s.mentorName,
            assetClass: s.assetClass,
            startsAt: s.startsAt,
            platform: s.platform,
            status,
            hasAccess,
            joinUrl: hasAccess ? s.joinUrl : null,
            recordingUrl: hasAccess ? s.recordingUrl : null,
            allowedRoles: s.allowedRoleIds
              .map((rid) => roleMap.get(rid))
              .filter(Boolean)
              .map((r) => ({ id: r!.id, name: r!.name, badgeTone: r!.badgeTone }))
          }
          enriched.push(entry)
          if (status === "past") {
            recordings.push(entry)
          } else {
            upcoming.push(entry)
          }
        }

        recordings.reverse()

        return {
          sessions: enriched,
          upcoming,
          recordings
        }
      }),
      set
    )
  )
  .get(
    "/schedule/:id/ics",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [session] = yield* dbService.query(
          (db) =>
            db
              .select({
                id: liveSessions.id,
                title: liveSessions.title,
                description: liveSessions.description,
                mentorName: liveSessions.mentorName,
                startsAt: liveSessions.startsAt,
                platform: liveSessions.platform,
                joinUrl: liveSessions.joinUrl,
                allowedRoleIds: liveSessions.allowedRoleIds
              })
              .from(liveSessions)
              .where(eq(liveSessions.id, params.id))
              .limit(1),
          "getScheduleIcs"
        )
        if (!session) {
          return yield* Effect.fail(new NotFoundError({ resource: "Live session", id: params.id }))
        }

        const hasAccess =
          ctx.isAdmin ||
          session.allowedRoleIds.length === 0 ||
          session.allowedRoleIds.some((rid) => ctx.roleIds.includes(rid))

        const formatIcsUtc = (d: Date) =>
          d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")
        const escapeIcs = (s: string) =>
          s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n")

        const startUtc = formatIcsUtc(session.startsAt)
        const endUtc = formatIcsUtc(new Date(session.startsAt.getTime() + 60 * 60 * 1000))
        const stampUtc = formatIcsUtc(new Date())
        const descParts = [
          `Host: ${session.mentorName}`,
          `Platform: ${session.platform.replace("_", " ").toUpperCase()}`,
          session.description ? session.description : null,
          hasAccess && session.joinUrl ? `Join: ${session.joinUrl}` : null
        ].filter(Boolean)

        const safeJoinUrl = session.joinUrl ? session.joinUrl.replace(/[\r\n]+/g, "") : ""
        const lines = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//PHARK//Live Schedule//EN",
          "CALSCALE:GREGORIAN",
          "METHOD:PUBLISH",
          "BEGIN:VEVENT",
          `UID:${session.id}@ark.srikresna.tech`,
          `DTSTAMP:${stampUtc}`,
          `DTSTART:${startUtc}`,
          `DTEND:${endUtc}`,
          `SUMMARY:${escapeIcs(`ΦARK Live: ${session.title}`)}`,
          `DESCRIPTION:${escapeIcs(descParts.join("\n"))}`,
          hasAccess && safeJoinUrl ? `LOCATION:${escapeIcs(safeJoinUrl)}` : null,
          hasAccess && safeJoinUrl ? `URL:${safeJoinUrl}` : null,
          "BEGIN:VALARM",
          "TRIGGER:-PT15M",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeIcs(`15 menit lagi: ${session.title}`)}`,
          "END:VALARM",
          "END:VEVENT",
          "END:VCALENDAR"
        ].filter(Boolean)

        const safeSlug =
          session.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 40) || "live-session"

        return new Response(`${lines.join("\r\n")}\r\n`, {
          headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": `attachment; filename="phark-${safeSlug}.ics"`,
            "Cache-Control": "private, max-age=60"
          }
        })
      }),
      set
    ),
    { params: libraryIdParamSchema }
  )
