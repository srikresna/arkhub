import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, resources } from "@phark/db"
import { ForbiddenError, NotFoundError } from "@phark/shared"
import { MediaService } from "../services/media"
import { requireAdmin, resolveAuthContext } from "../middleware/session"
import { appRuntime, runEffect } from "../runtime"

export const mediaRoutes = new Elysia()
  .post(
    "/api/media/charts",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const media = yield* MediaService
          const fileList = Array.isArray(body.files) ? body.files : [body.files]
          const processed = yield* Effect.all(
            fileList.map((file) => media.processChartImage(file)),
            { concurrency: 4 }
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
  .get("/media/charts/:filename", async ({ params, set }) => {
    const filePath = await appRuntime.runPromise(
      Effect.map(MediaService, (m) => m.resolveChartPath(params.filename))
    )
    const file = Bun.file(filePath)
    if (!(await file.exists())) {
      set.status = 404
      return { error: "Chart image not found" }
    }
    return new Response(file, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable"
      }
    })
  })
  .get("/api/resources/:id/pdf", async ({ request, params, set }) => {
    const result = await runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService
        const media = yield* MediaService

        const [item] = yield* dbService.query(
          (db) => db.select().from(resources).where(eq(resources.id, params.id)),
          "getResourceForPdf"
        )
        if (!item || !item.fileUrl) {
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

        return {
          filePath: media.resolvePdfPath(item.fileUrl),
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

    const safeName = result.title.replace(/[^a-zA-Z0-9._ -]/g, "").trim() || "phark-playbook"
    return new Response(file, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeName}.pdf"`,
        "Cache-Control": "private, max-age=3600"
      }
    })
  })
