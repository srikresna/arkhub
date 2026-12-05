import type { Bot } from "grammy"
import sharp from "sharp"
import { mkdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"

export const MAX_TELEGRAM_PHOTO_BYTES = 15 * 1024 * 1024
const GET_FILE_TIMEOUT_MS = 10_000
const DOWNLOAD_TIMEOUT_MS = 15_000
const MAX_INPUT_PIXELS = 40_000_000

export interface SavedTelegramChart {
  imageUrl: string
  thumbUrl: string
  width: number
  height: number
  sizeBytes: number
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Operation timed out")), timeoutMs)
      })
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function readResponseWithLimit(
  response: Response,
  maxBytes: number
): Promise<Uint8Array | null> {
  const contentLengthHeader = response.headers.get("content-length")
  if (contentLengthHeader) {
    const expected = Number(contentLengthHeader)
    if (Number.isFinite(expected) && (expected <= 0 || expected > maxBytes)) {
      await response.body?.cancel().catch(() => undefined)
      return null
    }
  }

  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer())
    return buf.byteLength > 0 && buf.byteLength <= maxBytes ? buf : null
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined)
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  if (totalBytes === 0) return null
  const merged = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

export async function downloadAndSaveTelegramPhoto(
  bot: Bot,
  botToken: string,
  fileId: string,
  mediaStorageDir: string
): Promise<SavedTelegramChart | null> {
  if (!fileId) return null
  try {
    const fileInfo = await withTimeout(bot.api.getFile(fileId), GET_FILE_TIMEOUT_MS)
    if (!fileInfo.file_path) return null
    if (
      fileInfo.file_path.includes("..") ||
      fileInfo.file_path.startsWith("/") ||
      fileInfo.file_path.includes("://")
    ) {
      return null
    }
    if (
      typeof fileInfo.file_size === "number" &&
      (fileInfo.file_size <= 0 || fileInfo.file_size > MAX_TELEGRAM_PHOTO_BYTES)
    ) {
      return null
    }

    const url = `https://api.telegram.org/file/bot${botToken}/${fileInfo.file_path}`
    const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
    if (!response.ok) return null

    const rawBuffer = await readResponseWithLimit(response, MAX_TELEGRAM_PHOTO_BYTES)
    if (!rawBuffer) return null

    const chartsDir = join(resolve(mediaStorageDir), "charts")
    await mkdir(chartsDir, { recursive: true })

    const id = crypto.randomUUID()
    const fullFilename = `${id}.webp`
    const thumbFilename = `${id}_thumb.webp`

    const base = sharp(rawBuffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate()

    const [fullRendered, thumbRendered] = await Promise.all([
      base
        .clone()
        .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84, effort: 5, smartSubsample: true })
        .toBuffer({ resolveWithObject: true }),
      base
        .clone()
        .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 75, effort: 4 })
        .toBuffer()
    ])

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
  } catch {
    return null
  }
}
