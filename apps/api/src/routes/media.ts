import { resolve, sep } from "node:path"
import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, resources, users } from "@phark/db"
import {
  ForbiddenError,
  MediaProcessingError,
  NotFoundError,
  ValidationError
} from "@phark/shared"
import { MediaService } from "../services/media"
import { invalidateAuthContextCache, requireAdmin, resolveAuthContext } from "../middleware/session"
import { appRuntime, runEffect } from "../runtime"

const MAX_CHART_FILES_PER_REQUEST = 10
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_PDF_BYTES = 25 * 1024 * 1024
const MAX_CONCURRENT_CHART_JOBS = 3
const SAFE_CHART_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}\.webp$/
const SAFE_PDF_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\.pdf$/i
const ALLOWED_IMAGE_MIMES = new Set([
  "",
  "application/octet-stream",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp"
])
const ALLOWED_PDF_MIMES = new Set(["", "application/octet-stream", "application/pdf"])

let activeChartJobs = 0
const chartJobWaiters: (() => void)[] = []

const acquireChartJobSlot = Effect.async<void>((resume) => {
  if (activeChartJobs < MAX_CONCURRENT_CHART_JOBS) {
    activeChartJobs += 1
    resume(Effect.void)
    return
  }
  const wake = () => {
    activeChartJobs += 1
    resume(Effect.void)
  }
  chartJobWaiters.push(wake)
  return Effect.sync(() => {
    const idx = chartJobWaiters.indexOf(wake)
    if (idx !== -1) chartJobWaiters.splice(idx, 1)
  })
})

const releaseChartJobSlot = Effect.sync(() => {
  activeChartJobs = Math.max(0, activeChartJobs - 1)
  const next = chartJobWaiters.shift()
  if (next) next()
})

let cachedChartsDir: string | null = null
let cachedAvatarsDir: string | null = null

async function getChartsBaseDir(): Promise<string> {
  if (cachedChartsDir) return cachedChartsDir
  const storageDir = await appRuntime.runPromise(Effect.map(MediaService, (m) => m.storageDir))
  cachedChartsDir = resolve(storageDir, "charts")
  return cachedChartsDir
}

async function getAvatarsBaseDir(): Promise<string> {
  if (cachedAvatarsDir) return cachedAvatarsDir
  const storageDir = await appRuntime.runPromise(Effect.map(MediaService, (m) => m.storageDir))
  cachedAvatarsDir = resolve(storageDir, "avatars")
  return cachedAvatarsDir
}

function resolveContainedPath(baseDir: string, filename: string): string | null {
  const resolvedBase = resolve(baseDir)
  const candidate = resolve(resolvedBase, filename)
  const prefix = resolvedBase.endsWith(sep) ? resolvedBase : `${resolvedBase}${sep}`
  if (!candidate.startsWith(prefix)) return null
  return candidate
}

function normalizeMime(raw: string | undefined): string {
  return (raw ?? "").split(";")[0]!.trim().toLowerCase()
}

function etagMatches(ifNoneMatchHeader: string | null, etag: string): boolean {
  if (!ifNoneMatchHeader) return false
  if (ifNoneMatchHeader.trim() === "*") return true
  const normalizedTarget = etag.replace(/^W\//, "")
  for (const part of ifNoneMatchHeader.split(",")) {
    const token = part.trim().replace(/^W\//, "")
    if (token === normalizedTarget) return true
  }
  return false
}

const chartFilenameParamSchema = t.Object({
  filename: t.String({ minLength: 1, maxLength: 133 })
})

const resourceIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const mediaRoutes = new Elysia({ name: "phark.routes.media" })
  .post(
    "/api/media/charts",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const media = yield* MediaService
          const fileList = Array.isArray(body.files) ? body.files : [body.files]
          if (fileList.length === 0 || fileList.length > MAX_CHART_FILES_PER_REQUEST) {
            return yield* Effect.fail(
              new ValidationError({
                message: `Upload between 1 and ${MAX_CHART_FILES_PER_REQUEST} chart images per request.`,
                field: "files"
              })
            )
          }

          for (const file of fileList) {
            if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
              return yield* Effect.fail(
                new MediaProcessingError({
                  message: "Image size must be between 1 byte and 15 MB."
                })
              )
            }
            if (!ALLOWED_IMAGE_MIMES.has(normalizeMime(file.type))) {
              return yield* Effect.fail(
                new MediaProcessingError({
                  message: "Unsupported image MIME type. Upload PNG, JPG, GIF, or WebP screenshots."
                })
              )
            }
          }

          const processed = yield* Effect.all(
            fileList.map((file) =>
              Effect.acquireUseRelease(
                acquireChartJobSlot,
                () => media.processChartImage(file),
                () => releaseChartJobSlot
              )
            ),
            { concurrency: 2 }
          )
          return { charts: processed }
        }),
        set
      ),
    {
      body: t.Object({
        files: t.Union([t.File(), t.Files()])
      })
    }
  )
  .post(
    "/api/media/pdfs",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* requireAdmin(request.headers)
          if (body.file.size === 0 || body.file.size > MAX_PDF_BYTES) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "PDF size must be between 1 byte and 25 MB."
              })
            )
          }
          if (!ALLOWED_PDF_MIMES.has(normalizeMime(body.file.type))) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Unsupported file MIME type. Upload a valid PDF document."
              })
            )
          }
          const media = yield* MediaService
          const saved = yield* media.savePdfDocument(body.file)
          return saved
        }),
        set
      ),
    {
      body: t.Object({
        file: t.File()
      })
    }
  )
  .post(
    "/api/media/avatar",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          if (!ALLOWED_IMAGE_MIMES.has(normalizeMime(body.file.type))) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Unsupported image MIME type. Upload PNG, JPG, GIF, or WebP."
              })
            )
          }
          const media = yield* MediaService
          const dbService = yield* DbService
          const previousAvatarUrl = ctx.user.image
          const processed = yield* Effect.acquireUseRelease(
            acquireChartJobSlot,
            () => media.processAvatarImage(body.file),
            () => releaseChartJobSlot
          )

          yield* dbService.query(
            (db) =>
              db
                .update(users)
                .set({
                  image: processed.avatarUrl,
                  updatedAt: new Date()
                })
                .where(eq(users.id, ctx.user.id)),
            "updateUserAvatar"
          )
          invalidateAuthContextCache(ctx.user.id)
          if (previousAvatarUrl && previousAvatarUrl !== processed.avatarUrl) {
            yield* media.deleteLocalAvatar(previousAvatarUrl)
          }

          return processed
        }),
        set
      ),
    {
      body: t.Object({
        file: t.File()
      })
    }
  )
  .get(
    "/media/avatars/:filename",
    async ({ request, params, set }) => {
      const filename = params.filename
      if (!SAFE_CHART_FILENAME_RE.test(filename)) {
        set.status = 400
        return { error: "Invalid avatar filename" }
      }
      const avatarsDir = await getAvatarsBaseDir()
      const filePath = resolveContainedPath(avatarsDir, filename)
      if (!filePath) {
        set.status = 400
        return { error: "Invalid avatar path" }
      }
      const file = Bun.file(filePath)
      if (!(await file.exists())) {
        set.status = 404
        return { error: "Avatar image not found" }
      }
      const stat = await file.stat()
      const etag = `"avatar-${filename}-${stat.size}-${Math.trunc(stat.mtimeMs)}"`
      const headers = {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: etag,
        "X-Content-Type-Options": "nosniff"
      }
      if (etagMatches(request.headers.get("if-none-match"), etag)) {
        return new Response(null, { status: 304, headers })
      }
      return new Response(file, { headers })
    },
    { params: chartFilenameParamSchema }
  )
  .get(
    "/media/charts/:filename",
    async ({ request, params, set }) => {
      const filename = params.filename
      if (!SAFE_CHART_FILENAME_RE.test(filename)) {
        set.status = 400
        return { error: "Invalid chart filename" }
      }
      const chartsDir = await getChartsBaseDir()
      const filePath = resolveContainedPath(chartsDir, filename)
      if (!filePath) {
        set.status = 400
        return { error: "Invalid chart path" }
      }
      const file = Bun.file(filePath)
      if (!(await file.exists())) {
        set.status = 404
        return { error: "Chart image not found" }
      }
      const stat = await file.stat()
      const etag = `"chart-${filename}-${stat.size}-${Math.trunc(stat.mtimeMs)}"`
      const headers = {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: etag,
        "X-Content-Type-Options": "nosniff"
      }
      if (etagMatches(request.headers.get("if-none-match"), etag)) {
        return new Response(null, { status: 304, headers })
      }
      return new Response(file, { headers })
    },
    { params: chartFilenameParamSchema }
  )
  .get(
    "/api/resources/:id/pdf",
    async ({ request, params, set }) => {
      const result = await runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService
          const media = yield* MediaService

          const [item] = yield* dbService.query(
            (db) =>
              db
                .select({
                  id: resources.id,
                  title: resources.title,
                  fileUrl: resources.fileUrl,
                  isPublished: resources.isPublished,
                  allowedRoleIds: resources.allowedRoleIds
                })
                .from(resources)
                .where(eq(resources.id, params.id))
                .limit(1),
            "getResourceForPdf"
          )
          if (!item || !item.fileUrl || (!item.isPublished && !ctx.isAdmin)) {
            return yield* Effect.fail(new NotFoundError({ resource: "PDF resource", id: params.id }))
          }

          const allowed =
            ctx.isAdmin ||
            item.allowedRoleIds.length === 0 ||
            item.allowedRoleIds.some((roleId) => ctx.roleIds.includes(roleId))

          if (!allowed) {
            return yield* Effect.fail(
              new ForbiddenError({ message: "Your current role does not have access to this PDF." })
            )
          }

          const rawFilename = item.fileUrl
          if (rawFilename.includes("..") || !SAFE_PDF_FILENAME_RE.test(rawFilename)) {
            return yield* Effect.fail(new NotFoundError({ resource: "PDF resource", id: params.id }))
          }

          const filePath = resolveContainedPath(resolve(media.storageDir, "pdfs"), rawFilename)
          if (!filePath) {
            return yield* Effect.fail(new NotFoundError({ resource: "PDF resource", id: params.id }))
          }

          return {
            filePath,
            filename: rawFilename,
            title: item.title
          }
        }),
        set
      )

      if ("error" in result) {
        return result
      }

      const file = Bun.file(result.filePath)
      if (!(await file.exists())) {
        set.status = 404
        return { error: "Stored PDF file missing" }
      }

      const stat = await file.stat()
      const safeName = result.title.replace(/[^a-zA-Z0-9._ -]/g, "").trim() || "phark-playbook"
      const etag = `"pdf-${result.filename}-${stat.size}-${Math.trunc(stat.mtimeMs)}"`
      const headers = {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeName}.pdf"`,
        "Cache-Control": "private, max-age=3600",
        ETag: etag,
        "X-Content-Type-Options": "nosniff"
      }
      if (etagMatches(request.headers.get("if-none-match"), etag)) {
        return new Response(null, { status: 304, headers })
      }
      return new Response(file, { headers })
    },
    { params: resourceIdParamSchema }
  )
