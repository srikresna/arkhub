import type { Bot } from "grammy"
import sharp from "sharp"
import { mkdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"

export interface SavedTelegramChart {
  imageUrl: string
  thumbUrl: string
  width: number
  height: number
  sizeBytes: number
}

export async function downloadAndSaveTelegramPhoto(
  bot: Bot,
  botToken: string,
  fileId: string,
  mediaStorageDir: string
): Promise<SavedTelegramChart | null> {
  try {
    const fileInfo = await bot.api.getFile(fileId)
    if (!fileInfo.file_path) return null

    const url = `https://api.telegram.org/file/bot${botToken}/${fileInfo.file_path}`
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    if (!response.ok) return null

    const rawBuffer = new Uint8Array(await response.arrayBuffer())
    if (rawBuffer.byteLength === 0 || rawBuffer.byteLength > 15 * 1024 * 1024) {
      return null
    }

    const chartsDir = join(resolve(mediaStorageDir), "charts")
    await mkdir(chartsDir, { recursive: true })

    const id = crypto.randomUUID()
    const fullFilename = `${id}.webp`
    const thumbFilename = `${id}_thumb.webp`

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
  } catch {
    return null
  }
}
