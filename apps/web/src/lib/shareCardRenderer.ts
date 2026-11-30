import type { AssetClass, TradeDirection } from "@phark/shared"

export type ShareFormatKey = "ig_post" | "tiktok" | "whatsapp"
export type ShareThemeKey = "light" | "dark"
export type ImageFitMode = "contain" | "cover"

export interface ShareFormatPreset {
  key: ShareFormatKey
  label: string
  sublabel: string
  ratioLabel: string
  width: number
  height: number
}

export const SHARE_FORMATS: ShareFormatPreset[] = [
  {
    key: "ig_post",
    label: "IG Post",
    sublabel: "Instagram Feed & Carousel",
    ratioLabel: "4:5",
    width: 1080,
    height: 1350
  },
  {
    key: "tiktok",
    label: "TikTok / Story",
    sublabel: "TikTok, Reels & WA Status",
    ratioLabel: "9:16",
    width: 1080,
    height: 1920
  },
  {
    key: "whatsapp",
    label: "WA / Square",
    sublabel: "WhatsApp, Discord & Feed",
    ratioLabel: "1:1",
    width: 1080,
    height: 1080
  }
]

export interface SlideFraming {
  offsetX: number
  offsetY: number
  scale: number
  fit: ImageFitMode
}

export const DEFAULT_SLIDE_FRAMING: SlideFraming = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  fit: "contain"
}

export interface ShareSlideItem {
  id: string
  imageUrl: string
  tier: "HTF" | "MTF" | "LTF" | "CHART"
  timeframe: string
  caption: string | null
  naturalWidth: number
  naturalHeight: number
}

export interface ShareCardPayload {
  format: ShareFormatKey
  theme: ShareThemeKey
  username: string
  assetClass: AssetClass
  symbol: string
  direction: TradeDirection
  rMultiple: number | null
  netPnl: number | null
  showPnl: boolean
  showNotes: boolean
  showSlideBadge: boolean
  narrative: string
  confluence: string
  slideIndex: number
  totalSlides: number
  slide: ShareSlideItem | null
  framing: SlideFraming
}

export interface ShareRect {
  x: number
  y: number
  w: number
  h: number
}

export interface ShareLayoutMetrics {
  width: number
  height: number
  padX: number
  headerTop: number
  metricBox: ShareRect
  chartBox: ShareRect
  notesTop: number
  labelColW: number
  narrativeBox: ShareRect
  confluenceBox: ShareRect
}

function getShareFormat(key: ShareFormatKey): ShareFormatPreset {
  return SHARE_FORMATS.find((f) => f.key === key) ?? SHARE_FORMATS[0]
}

export function formatShortAssetClass(assetClass: AssetClass): string {
  switch (assetClass) {
    case "forex":
      return "FOREX"
    case "commodities":
      return "COMMODITIES"
    case "indices":
      return "INDICES"
    case "crypto":
      return "CRYPTO"
  }
}

export function formatRMetric(r: number | null): string {
  if (r === null || Number.isNaN(r)) return "0.00R"
  return `${r > 0 ? "+" : ""}${r.toFixed(2)}R`
}

export function formatPnlMetric(pnl: number | null): string {
  if (pnl === null || Number.isNaN(pnl)) return ""
  const sign = pnl > 0 ? "+" : pnl < 0 ? "-" : ""
  return `${sign}$${Math.abs(pnl).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

export function computeShareLayout(
  formatKey: ShareFormatKey,
  showNotes: boolean
): ShareLayoutMetrics {
  const preset = getShareFormat(formatKey)
  const width = preset.width
  const height = preset.height
  const padX = formatKey === "whatsapp" ? 68 : 82
  const headerTop = formatKey === "tiktok" ? 56 : 34
  const metricW = 392
  const metricH = 116
  const metricBox: ShareRect = {
    x: width - padX - metricW,
    y: headerTop,
    w: metricW,
    h: metricH
  }

  const chartTop = headerTop + metricH + 22
  const padBottom = formatKey === "tiktok" ? 62 : 40
  const labelColW = 186
  const narrativeH = formatKey === "tiktok" ? 110 : formatKey === "whatsapp" ? 66 : 78
  const confluenceH = formatKey === "tiktok" ? 124 : formatKey === "whatsapp" ? 74 : 88
  const rowGap = formatKey === "tiktok" ? 20 : 14
  const notesGap = formatKey === "tiktok" ? 30 : 22
  const notesTotalH = showNotes ? notesGap + narrativeH + rowGap + confluenceH : 0

  const chartH = Math.max(240, height - chartTop - padBottom - notesTotalH)
  const chartBox: ShareRect = {
    x: padX,
    y: chartTop,
    w: width - padX * 2,
    h: chartH
  }

  const notesTop = chartBox.y + chartBox.h + notesGap
  const boxX = padX + labelColW
  const boxW = chartBox.w - labelColW

  return {
    width,
    height,
    padX,
    headerTop,
    metricBox,
    chartBox,
    notesTop,
    labelColW,
    narrativeBox: {
      x: boxX,
      y: notesTop,
      w: boxW,
      h: narrativeH
    },
    confluenceBox: {
      x: boxX,
      y: notesTop + narrativeH + rowGap,
      w: boxW,
      h: confluenceH
    }
  }
}

export function computeImageDrawRect(
  frameW: number,
  frameH: number,
  imgW: number,
  imgH: number,
  framing: SlideFraming
): { x: number; y: number; w: number; h: number } {
  const safeW = Math.max(1, imgW)
  const safeH = Math.max(1, imgH)
  const baseScale =
    framing.fit === "cover"
      ? Math.max(frameW / safeW, frameH / safeH)
      : Math.min(frameW / safeW, frameH / safeH)
  const drawW = safeW * baseScale * framing.scale
  const drawH = safeH * baseScale * framing.scale
  const x = (frameW - drawW) / 2 + framing.offsetX * frameW
  const y = (frameH - drawH) / 2 + framing.offsetY * frameH
  return { x, y, w: drawW, h: drawH }
}

export function getSharePalette(theme: ShareThemeKey) {
  if (theme === "dark") {
    return {
      bg: "#0B0B0C",
      cardBg: "#121215",
      chartBg: "#0F0F12",
      ink: "#F4F3EF",
      secondary: "#B8B8C0",
      muted: "#8E8E98",
      border: "#2E2E35",
      borderStrong: "#484852",
      watermark: "rgba(244, 243, 239, 0.075)",
      profit: "#34D399",
      profitSoft: "rgba(52, 211, 153, 0.14)",
      loss: "#F87171",
      lossSoft: "rgba(248, 113, 113, 0.14)",
      pillBg: "rgba(11, 11, 12, 0.82)",
      pillInk: "#F4F3EF"
    }
  }
  return {
    bg: "#FFFFFF",
    cardBg: "#FCFCFB",
    chartBg: "#FAF9F7",
    ink: "#0B0B0C",
    secondary: "#3A3A40",
    muted: "#707078",
    border: "#D2D0CA",
    borderStrong: "#B8B6AF",
    watermark: "rgba(11, 11, 12, 0.085)",
    profit: "#146C43",
    profitSoft: "#E6F4EC",
    loss: "#B42318",
    lossSoft: "#FDECEA",
    pillBg: "rgba(255, 255, 255, 0.9)",
    pillInk: "#0B0B0C"
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (!cleaned) return []
  const words = cleaned.split(" ")
  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) {
        lines.push(current)
      }
      current = word
      if (lines.length === maxLines) break
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current)
  }

  if (lines.length === maxLines) {
    const joined = lines.join(" ")
    if (joined.length < cleaned.length) {
      let last = lines[maxLines - 1]
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1).trimEnd()
      }
      lines[maxLines - 1] = `${last}…`
    }
  }

  return lines
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

const SHARE_FONT = '"Times New Roman", Times, Georgia, serif'

async function renderShareSlideCanvas(
  payload: ShareCardPayload
): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready
  }

  const layout = computeShareLayout(payload.format, payload.showNotes)
  const palette = getSharePalette(payload.theme)
  const canvas = document.createElement("canvas")
  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas context unavailable")

  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, layout.width, layout.height)

  ctx.save()
  ctx.fillStyle = palette.watermark
  ctx.font = `400 206px ${SHARE_FONT}`
  ctx.textBaseline = "alphabetic"
  ctx.fillText("Φ", -16, layout.headerTop + 104)
  ctx.restore()

  ctx.save()
  ctx.fillStyle = palette.ink
  ctx.font = `400 88px ${SHARE_FONT}`
  ctx.textBaseline = "alphabetic"
  ctx.fillText("ΦARK", 16, layout.headerTop + 72)
  const brandW = ctx.measureText("ΦARK").width

  ctx.font = `400 26px ${SHARE_FONT}`
  ctx.fillText("Trading", 16 + brandW + 14, layout.headerTop + 38)
  ctx.fillText("Journal", 16 + brandW + 14, layout.headerTop + 68)

  const phiY = layout.chartBox.y - 18
  ctx.font = `400 35px ${SHARE_FONT}`
  ctx.fillText("φ", layout.padX, phiY)
  const displayUsername = payload.username.trim()
  if (displayUsername) {
    ctx.fillStyle = palette.secondary
    ctx.font = `400 25px ${SHARE_FONT}`
    ctx.fillText(displayUsername, layout.padX + 28, phiY - 1)
  }
  ctx.restore()

  const mb = layout.metricBox
  ctx.save()
  drawRoundedRect(ctx, mb.x, mb.y, mb.w, mb.h, 18)
  ctx.fillStyle = palette.cardBg
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = palette.border
  ctx.stroke()

  const isLong = payload.direction === "long"
  const dirColor = isLong ? palette.profit : palette.loss
  const dirSoft = isLong ? palette.profitSoft : palette.lossSoft

  ctx.textBaseline = "middle"
  ctx.fillStyle = palette.muted
  ctx.font = `600 15px ${SHARE_FONT}`
  const assetLabel = formatShortAssetClass(payload.assetClass)
  ctx.fillText(assetLabel, mb.x + 22, mb.y + 34)
  const assetWidth = ctx.measureText(assetLabel).width

  ctx.fillStyle = palette.borderStrong
  ctx.beginPath()
  ctx.arc(mb.x + 22 + assetWidth + 12, mb.y + 34, 2.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = palette.ink
  ctx.font = `700 23px ${SHARE_FONT}`
  ctx.fillText(payload.symbol, mb.x + 22 + assetWidth + 24, mb.y + 35)

  const iconSize = 34
  const iconX = mb.x + mb.w - 20 - iconSize
  const iconY = mb.y + 17
  drawRoundedRect(ctx, iconX, iconY, iconSize, iconSize, 10)
  ctx.fillStyle = dirSoft
  ctx.fill()
  ctx.strokeStyle = dirColor
  ctx.lineWidth = 2.4
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  if (isLong) {
    ctx.moveTo(iconX + 10, iconY + 24)
    ctx.lineTo(iconX + 24, iconY + 10)
    ctx.moveTo(iconX + 14, iconY + 10)
    ctx.lineTo(iconX + 24, iconY + 10)
    ctx.lineTo(iconX + 24, iconY + 20)
  } else {
    ctx.moveTo(iconX + 10, iconY + 10)
    ctx.lineTo(iconX + 24, iconY + 24)
    ctx.moveTo(iconX + 24, iconY + 14)
    ctx.lineTo(iconX + 24, iconY + 24)
    ctx.lineTo(iconX + 14, iconY + 24)
  }
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(mb.x + 20, mb.y + 59)
  ctx.lineTo(mb.x + mb.w - 20, mb.y + 59)
  ctx.strokeStyle = palette.border
  ctx.lineWidth = 1
  ctx.stroke()

  const rText = formatRMetric(payload.rMultiple)
  const rColor =
    payload.rMultiple === null
      ? palette.ink
      : payload.rMultiple >= 0
        ? palette.profit
        : palette.loss
  ctx.fillStyle = rColor
  ctx.font = `700 34px ${SHARE_FONT}`
  ctx.fillText(rText, mb.x + 22, mb.y + 88)

  if (payload.showPnl && payload.netPnl !== null) {
    const pnlText = formatPnlMetric(payload.netPnl)
    ctx.fillStyle = payload.netPnl >= 0 ? palette.profit : palette.loss
    ctx.font = `600 24px ${SHARE_FONT}`
    ctx.textAlign = "right"
    ctx.fillText(pnlText, mb.x + mb.w - 22, mb.y + 89)
    ctx.textAlign = "left"
  }
  ctx.restore()

  const cb = layout.chartBox
  ctx.save()
  ctx.fillStyle = palette.chartBg
  ctx.fillRect(cb.x, cb.y, cb.w, cb.h)

  if (payload.slide?.imageUrl) {
    try {
      const img = await loadImage(payload.slide.imageUrl)
      ctx.save()
      ctx.beginPath()
      ctx.rect(cb.x, cb.y, cb.w, cb.h)
      ctx.clip()
      const rect = computeImageDrawRect(
        cb.w,
        cb.h,
        img.naturalWidth || payload.slide.naturalWidth || cb.w,
        img.naturalHeight || payload.slide.naturalHeight || cb.h,
        payload.framing
      )
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(img, cb.x + rect.x, cb.y + rect.y, rect.w, rect.h)
      ctx.restore()
    } catch {
      ctx.fillStyle = palette.muted
      ctx.font = `400 24px ${SHARE_FONT}`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText("Chart preview unavailable", cb.x + cb.w / 2, cb.y + cb.h / 2)
      ctx.textAlign = "left"
    }
  } else {
    ctx.fillStyle = palette.muted
    ctx.font = `400 28px ${SHARE_FONT}`
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("Chart Screenshot Area", cb.x + cb.w / 2, cb.y + cb.h / 2)
    ctx.textAlign = "left"
  }

  if (payload.showSlideBadge && payload.slide) {
    const tagText =
      payload.slide.timeframe && payload.slide.timeframe !== "CHART"
        ? `${payload.slide.tier} · ${payload.slide.timeframe}`
        : payload.slide.tier
    ctx.save()
    ctx.font = `700 17px ${SHARE_FONT}`
    const tagW = ctx.measureText(tagText).width + 26
    drawRoundedRect(ctx, cb.x + 18, cb.y + cb.h - 52, tagW, 34, 10)
    ctx.fillStyle = palette.pillBg
    ctx.fill()
    ctx.strokeStyle = palette.border
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = palette.pillInk
    ctx.textBaseline = "middle"
    ctx.fillText(tagText, cb.x + 31, cb.y + cb.h - 35)

    if (payload.totalSlides > 1) {
      const pageText = `${payload.slideIndex + 1} / ${payload.totalSlides}`
      const pageW = ctx.measureText(pageText).width + 26
      drawRoundedRect(ctx, cb.x + cb.w - 18 - pageW, cb.y + cb.h - 52, pageW, 34, 10)
      ctx.fillStyle = palette.pillBg
      ctx.fill()
      ctx.strokeStyle = palette.border
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = palette.pillInk
      ctx.fillText(pageText, cb.x + cb.w - 18 - pageW + 13, cb.y + cb.h - 35)
    }
    ctx.restore()
  }

  ctx.lineWidth = 2
  ctx.strokeStyle = palette.border
  ctx.strokeRect(cb.x, cb.y, cb.w, cb.h)
  ctx.restore()

  if (payload.showNotes) {
    const rows = [
      { label: "Narrative", text: payload.narrative, box: layout.narrativeBox },
      { label: "Confluence", text: payload.confluence, box: layout.confluenceBox }
    ]

    for (const row of rows) {
      ctx.save()
      ctx.fillStyle = palette.ink
      ctx.font = `400 35px ${SHARE_FONT}`
      ctx.textBaseline = "middle"
      ctx.fillText(row.label, layout.padX, row.box.y + row.box.h / 2)

      drawRoundedRect(ctx, row.box.x, row.box.y, row.box.w, row.box.h, 14)
      ctx.fillStyle = palette.cardBg
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = palette.border
      ctx.stroke()

      const fontSize = payload.format === "whatsapp" ? 20 : 22
      const lineHeight = payload.format === "whatsapp" ? 25 : 28
      const maxLines = row.box.h >= 100 ? 3 : 2
      ctx.font = `400 ${fontSize}px ${SHARE_FONT}`
      const content = row.text.trim()
      if (content) {
        const lines = wrapCanvasText(ctx, content, row.box.w - 36, maxLines)
        ctx.fillStyle = palette.secondary
        ctx.textBaseline = "middle"
        const totalTextH = lines.length * lineHeight
        const startY = row.box.y + (row.box.h - totalTextH) / 2 + lineHeight / 2
        lines.forEach((line, idx) => {
          ctx.fillText(line, row.box.x + 18, startY + idx * lineHeight)
        })
      } else {
        ctx.fillStyle = palette.muted
        ctx.textBaseline = "middle"
        ctx.fillText("-", row.box.x + 18, row.box.y + row.box.h / 2)
      }
      ctx.restore()
    }
  }

  return canvas
}

export async function renderShareSlideBlob(payload: ShareCardPayload): Promise<Blob> {
  const canvas = await renderShareSlideCanvas(payload)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Failed to export PNG"))
        else resolve(blob)
      },
      "image/png",
      1
    )
  })
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
