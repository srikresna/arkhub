import { Context, Effect, Layer } from "effect"
import sharp from "sharp"
import { mkdir, unlink, writeFile } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { MediaProcessingError } from "@phark/shared"
import { AppConfigService } from "./config"

export interface ProcessedChart {
  readonly imageUrl: string
  readonly thumbUrl: string
  readonly width: number
  readonly height: number
  readonly sizeBytes: number
}

export interface ProcessedAvatar {
  readonly avatarUrl: string
  readonly width: number
  readonly height: number
  readonly sizeBytes: number
}

export interface SavedPdf {
  readonly fileUrl: string
  readonly filename: string
  readonly sizeBytes: number
}

const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_AVATAR_BYTES = 8 * 1024 * 1024
const MAX_PDF_BYTES = 25 * 1024 * 1024
const MAX_INPUT_PIXELS = 40_000_000

function isSupportedImageMagic(buf: Uint8Array): boolean {
  if (buf.length < 12) return false
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  const isGif = buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46
  const isWebp =
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  return isPng || isJpeg || isGif || isWebp
}

function isPdfMagic(buf: Uint8Array): boolean {
  return buf.length >= 5 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d
}

export class MediaService extends Context.Tag("@phark/MediaService")<
  MediaService,
  {
    readonly storageDir: string
    readonly processChartImage: (file: File) => Effect.Effect<ProcessedChart, MediaProcessingError>
    readonly processAvatarImage: (file: File) => Effect.Effect<ProcessedAvatar, MediaProcessingError>
    readonly deleteLocalAvatar: (avatarUrl: string | null | undefined) => Effect.Effect<void>
    readonly savePdfDocument: (file: File) => Effect.Effect<SavedPdf, MediaProcessingError>
    readonly resolveChartPath: (filename: string) => string
    readonly resolvePdfPath: (filename: string) => string
  }
>() {}

export const MediaServiceLive = Layer.effect(
  MediaService,
  Effect.gen(function* () {
    const config = yield* AppConfigService
    const storageDir = resolve(config.mediaStorageDir)
    const chartsDir = join(storageDir, "charts")
    const avatarsDir = join(storageDir, "avatars")
    const pdfsDir = join(storageDir, "pdfs")

    return {
      storageDir,
      resolveChartPath: (filename: string) => {
        const safe = basename(filename).replace(/[^a-zA-Z0-9._-]/g, "")
        return join(chartsDir, safe)
      },
      resolvePdfPath: (filename: string) => {
        const safe = basename(filename).replace(/[^a-zA-Z0-9._-]/g, "")
        return join(pdfsDir, safe)
      },
      deleteLocalAvatar: (avatarUrl: string | null | undefined) =>
        Effect.sync(() => {
          if (!avatarUrl || !avatarUrl.startsWith("/media/avatars/")) return null
          const rawName = avatarUrl.slice("/media/avatars/".length)
          if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}\.webp$/.test(rawName)) return null
          return join(avatarsDir, rawName)
        }).pipe(
          Effect.flatMap((targetPath) =>
            targetPath
              ? Effect.tryPromise(() => unlink(targetPath)).pipe(Effect.catchAll(() => Effect.void))
              : Effect.void
          )
        ),
      processChartImage: (file: File) =>
        Effect.gen(function* () {
          if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Image size must be between 1 byte and 15 MB."
              })
            )
          }

          const rawBuffer = yield* Effect.tryPromise({
            try: async () => new Uint8Array(await file.arrayBuffer()),
            catch: (cause) =>
              new MediaProcessingError({ message: "Failed to read uploaded image.", cause })
          })

          if (!isSupportedImageMagic(rawBuffer)) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Unsupported image format. Upload PNG, JPG, GIF, or WebP screenshots."
              })
            )
          }

          const id = crypto.randomUUID()
          const fullFilename = `${id}.webp`
          const thumbFilename = `${id}_thumb.webp`

          const result = yield* Effect.tryPromise({
            try: async () => {
              await mkdir(chartsDir, { recursive: true })

              const fullRendered = await sharp(rawBuffer)
                .rotate()
                .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
                .webp({ quality: 84, effort: 5, smartSubsample: true })
                .toBuffer({ resolveWithObject: true })

              const thumbRendered = await sharp(rawBuffer)
                .rotate()
                .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
                .webp({ quality: 75, effort: 4 })
                .toBuffer()

              await Promise.all([
                writeFile(join(chartsDir, fullFilename), fullRendered.data),
                writeFile(join(chartsDir, thumbFilename), thumbRendered)
              ])

              return {
                imageUrl: `/media/charts/${fullFilename}`,
                thumbUrl: `/media/charts/${thumbFilename}`,
                width: fullRendered.info.width,
                height: fullRendered.info.height,
                sizeBytes: fullRendered.info.size
              }
            },
            catch: (cause) =>
              new MediaProcessingError({
                message: "Failed to optimize chart screenshot.",
                cause
              })
          })

          return result
        }).pipe(Effect.withSpan("media.processChartImage")),
      processAvatarImage: (file: File) =>
        Effect.gen(function* () {
          if (file.size === 0 || file.size > MAX_AVATAR_BYTES) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Avatar size must be between 1 byte and 8 MB."
              })
            )
          }

          const rawBuffer = yield* Effect.tryPromise({
            try: async () => new Uint8Array(await file.arrayBuffer()),
            catch: (cause) =>
              new MediaProcessingError({ message: "Failed to read uploaded avatar.", cause })
          })

          if (!isSupportedImageMagic(rawBuffer)) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Unsupported avatar format. Upload PNG, JPG, GIF, or WebP."
              })
            )
          }

          const filename = `${crypto.randomUUID()}.webp`
          const result = yield* Effect.tryPromise({
            try: async () => {
              await mkdir(avatarsDir, { recursive: true })
              const rendered = await sharp(rawBuffer, {
                limitInputPixels: MAX_INPUT_PIXELS,
                sequentialRead: true
              })
                .rotate()
                .resize({ width: 512, height: 512, fit: "cover", position: "attention" })
                .webp({ quality: 84, effort: 4 })
                .toBuffer({ resolveWithObject: true })

              await writeFile(join(avatarsDir, filename), rendered.data)
              return {
                avatarUrl: `/media/avatars/${filename}`,
                width: rendered.info.width,
                height: rendered.info.height,
                sizeBytes: rendered.info.size
              }
            },
            catch: (cause) =>
              new MediaProcessingError({
                message: "Failed to process avatar image.",
                cause
              })
          })

          return result
        }).pipe(Effect.withSpan("media.processAvatarImage")),
      savePdfDocument: (file: File) =>
        Effect.gen(function* () {
          if (file.size === 0 || file.size > MAX_PDF_BYTES) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "PDF size must be between 1 byte and 25 MB."
              })
            )
          }

          const rawBuffer = yield* Effect.tryPromise({
            try: async () => new Uint8Array(await file.arrayBuffer()),
            catch: (cause) =>
              new MediaProcessingError({ message: "Failed to read PDF upload.", cause })
          })

          if (!isPdfMagic(rawBuffer)) {
            return yield* Effect.fail(
              new MediaProcessingError({
                message: "Invalid PDF file signature."
              })
            )
          }

          const filename = `${crypto.randomUUID()}.pdf`

          yield* Effect.tryPromise({
            try: async () => {
              await mkdir(pdfsDir, { recursive: true })
              await writeFile(join(pdfsDir, filename), rawBuffer)
            },
            catch: (cause) =>
              new MediaProcessingError({
                message: "Failed to save PDF file to server storage.",
                cause
              })
          })

          return {
            fileUrl: filename,
            filename,
            sizeBytes: rawBuffer.byteLength
          }
        }).pipe(Effect.withSpan("media.savePdfDocument"))
    }
  })
)
