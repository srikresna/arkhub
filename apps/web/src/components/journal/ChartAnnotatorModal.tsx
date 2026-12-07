import { useEffect, useRef, useState } from "react"
import {
  ArrowBendRightUp,
  ArrowCounterClockwise,
  Check,
  Selection,
  TextT,
  Trash
} from "@phosphor-icons/react"
import type { Locale } from "@phark/shared"
import { Button, Input, Modal } from "../ui/Primitives"
import { cn } from "../../lib/cn"

type AnnotTool = "entry" | "sl" | "tp" | "zone" | "text"

interface MarkItem {
  id: string
  tool: AnnotTool
  x1: number
  y1: number
  x2: number
  y2: number
  text?: string
}

const TOOL_COLORS: Record<AnnotTool, string> = {
  entry: "#22C55E",
  sl: "#EF4444",
  tp: "#D4B26A",
  zone: "#D4B26A",
  text: "#F4F3EF"
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  badgeText: string
) {
  const headLen = 14
  const angle = Math.atan2(y2 - y1, x2 - x1)
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 3
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  )
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  )
  ctx.closePath()
  ctx.fill()

  ctx.font = "600 13px 'Geist Mono', ui-monospace, monospace"
  const padX = 7
  const textW = ctx.measureText(badgeText).width
  const bx = Math.max(8, x1 - textW / 2 - padX)
  const by = Math.max(8, y1 - 26)
  ctx.fillStyle = "rgba(11,11,12,0.88)"
  ctx.fillRect(bx, by, textW + padX * 2, 22)
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.strokeRect(bx, by, textW + padX * 2, 22)
  ctx.fillStyle = color
  ctx.fillText(badgeText, bx + padX, by + 15)
  ctx.restore()
}

function renderMarks(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  marks: readonly MarkItem[],
  draft: MarkItem | null
) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height)

  const all = draft ? [...marks, draft] : marks
  for (const m of all) {
    const color = TOOL_COLORS[m.tool]
    if (m.tool === "entry" || m.tool === "sl" || m.tool === "tp") {
      const label = m.tool === "entry" ? "ENTRY" : m.tool === "sl" ? "SL" : "TP"
      drawArrow(ctx, m.x1, m.y1, m.x2, m.y2, color, label)
    } else if (m.tool === "zone") {
      const x = Math.min(m.x1, m.x2)
      const y = Math.min(m.y1, m.y2)
      const w = Math.abs(m.x2 - m.x1)
      const h = Math.abs(m.y2 - m.y1)
      ctx.save()
      ctx.fillStyle = "rgba(212, 178, 106, 0.22)"
      ctx.strokeStyle = "#D4B26A"
      ctx.lineWidth = 2
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x, y, w, h)
      if (m.text) {
        ctx.font = "600 12px 'Geist Mono', ui-monospace, monospace"
        const tw = ctx.measureText(m.text).width
        ctx.fillStyle = "rgba(11,11,12,0.86)"
        ctx.fillRect(x + 4, y + 4, tw + 12, 20)
        ctx.fillStyle = "#D4B26A"
        ctx.fillText(m.text, x + 10, y + 18)
      }
      ctx.restore()
    } else if (m.tool === "text" && m.text) {
      ctx.save()
      ctx.font = "600 14px 'Geist Mono', ui-monospace, monospace"
      const tw = ctx.measureText(m.text).width
      ctx.fillStyle = "rgba(11,11,12,0.88)"
      ctx.fillRect(m.x1, m.y1 - 20, tw + 14, 24)
      ctx.strokeStyle = "rgba(212,178,106,0.75)"
      ctx.lineWidth = 1.2
      ctx.strokeRect(m.x1, m.y1 - 20, tw + 14, 24)
      ctx.fillStyle = "#F4F3EF"
      ctx.fillText(m.text, m.x1 + 7, m.y1 - 3)
      ctx.restore()
    }
  }
}

export function ChartAnnotatorModal({
  open,
  imageUrl,
  locale,
  saving,
  onClose,
  onSaveBlob
}: {
  open: boolean
  imageUrl: string | null
  locale: Locale
  saving: boolean
  onClose: () => void
  onSaveBlob: (file: File) => Promise<void>
}) {
  const isId = locale === "id"
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [tool, setTool] = useState<AnnotTool>("entry")
  const [labelText, setLabelText] = useState("OB / FVG")
  const [marks, setMarks] = useState<MarkItem[]>([])
  const [draft, setDraft] = useState<MarkItem | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [canvasError, setCanvasError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !imageUrl) {
      setMarks([])
      setDraft(null)
      setLoaded(false)
      setCanvasError(null)
      return
    }
    let cancelled = false
    setLoaded(false)
    setCanvasError(null)

    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      if (cancelled) return
      imgRef.current = img
      const canvas = canvasRef.current
      if (!canvas) return
      const maxW = 1600
      const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1
      canvas.width = Math.round(img.naturalWidth * scale)
      canvas.height = Math.round(img.naturalHeight * scale)
      const ctx = canvas.getContext("2d")
      if (ctx) {
        renderMarks(ctx, img, [], null)
      }
      setLoaded(true)
    }
    img.onerror = () => {
      if (cancelled) return
      setCanvasError(
        isId
          ? "Gagal memuat gambar chart untuk anotasi. Tutup dan coba lagi."
          : "Failed to load chart image for markup. Close and retry."
      )
    }
    img.src = imageUrl

    return () => {
      cancelled = true
      img.onload = null
      img.onerror = null
    }
  }, [open, imageUrl, isId])

  useEffect(() => {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (!loaded || !canvas || !img) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    renderMarks(ctx, img, marks, draft)
  }, [loaded, marks, draft])

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loaded || saving) return
    const pt = getCanvasPoint(e)
    if (tool === "text") {
      const clean = labelText.trim() || "NOTE"
      setMarks((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          tool: "text",
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
          text: clean
        }
      ])
      return
    }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDraft({
      id: crypto.randomUUID(),
      tool,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      text: tool === "zone" ? labelText.trim() || undefined : undefined
    })
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draft) return
    const pt = getCanvasPoint(e)
    setDraft((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null))
  }

  const handlePointerUp = () => {
    if (!draft) return
    const dist = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1)
    if (dist > 8) {
      setMarks((prev) => [...prev, draft])
    }
    setDraft(null)
  }

  const handleExport = async () => {
    const canvas = canvasRef.current
    if (!canvas || !loaded || saving) return
    setCanvasError(null)
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", 0.9)
      )
      if (!blob) {
        throw new Error(
          isId ? "Gagal mengekspor gambar anotasi." : "Failed to export annotated image."
        )
      }
      const mime = blob.type || "image/png"
      const ext = mime === "image/webp" ? "webp" : "png"
      const file = new File([blob], `annotated-${Date.now()}.${ext}`, { type: mime })
      await onSaveBlob(file)
    } catch (err) {
      setCanvasError(
        err instanceof Error
          ? err.message
          : isId
            ? "Gagal menyimpan chart anotasi."
            : "Failed to save annotated chart."
      )
    }
  }

  const tools: { id: AnnotTool; label: string; colorClass: string; icon: typeof ArrowBendRightUp }[] =
    [
      {
        id: "entry",
        label: "Entry",
        colorClass: "text-[var(--semantic-profit)]",
        icon: ArrowBendRightUp
      },
      {
        id: "sl",
        label: "Stop Loss",
        colorClass: "text-[var(--semantic-loss)]",
        icon: ArrowBendRightUp
      },
      {
        id: "tp",
        label: "Take Profit",
        colorClass: "text-[var(--accent-phi)]",
        icon: ArrowBendRightUp
      },
      {
        id: "zone",
        label: isId ? "Kotak Zona" : "Zone Box",
        colorClass: "text-[var(--accent-phi)]",
        icon: Selection
      },
      {
        id: "text",
        label: isId ? "Label Teks" : "Text Label",
        colorClass: "text-[var(--ink-primary)]",
        icon: TextT
      }
    ]

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose()
      }}
      title={
        isId
          ? "Quick Chart Markup (Entry / SL / TP / Zona)"
          : "Quick Chart Markup (Entry / SL / TP / Zone)"
      }
      maxWidth="sm:max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {tools.map((item) => {
              const Icon = item.icon
              const active = tool === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                  )}
                >
                  <Icon size={13} className={active ? "text-current" : item.colorClass} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={marks.length === 0 || saving}
              onClick={() => setMarks((prev) => prev.slice(0, -1))}
              className="gap-1"
            >
              <ArrowCounterClockwise size={13} />
              <span>Undo</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={marks.length === 0 || saving}
              onClick={() => setMarks([])}
              className="gap-1 text-[var(--semantic-loss)]"
            >
              <Trash size={13} />
              <span>{isId ? "Bersihkan" : "Clear"}</span>
            </Button>
          </div>
        </div>

        {tool === "zone" || tool === "text" ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--ink-muted)]">
              {isId ? "Teks label:" : "Label text:"}
            </span>
            <div className="w-56">
              <Input
                value={labelText}
                maxLength={32}
                onChange={(e) => setLabelText(e.target.value)}
                placeholder="CISD / FVG / Sweep"
                className="h-8 font-mono-num text-xs"
              />
            </div>
          </div>
        ) : null}

        {canvasError ? (
          <div className="rounded-md border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] px-3.5 py-2.5 text-xs text-[var(--semantic-loss)]">
            {canvasError}
          </div>
        ) : null}

        <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[#0b0b0d] p-1">
          {!loaded && !canvasError ? (
            <span className="font-mono-num text-xs text-[#9898A2]">
              {isId ? "Memuat gambar chart..." : "Loading chart image..."}
            </span>
          ) : null}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={cn(
              "mx-auto block h-auto max-h-[60vh] w-auto max-w-full cursor-crosshair touch-none",
              !loaded && "hidden"
            )}
          />
        </div>

        <p className="text-[11px] text-[var(--ink-muted)]">
          {tool === "text"
            ? isId
              ? "Klik titik di chart untuk menempatkan label teks."
              : "Click anywhere on the chart to place the text label."
            : isId
              ? "Klik lalu seret di atas chart untuk menggambar panah atau kotak zona."
              : "Click and drag on the chart to draw an arrow or zone rectangle."}
        </p>

        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            {isId ? "Batal" : "Cancel"}
          </Button>
          <Button
            type="button"
            disabled={!loaded || saving || marks.length === 0}
            onClick={handleExport}
            className="gap-1.5"
          >
            <Check size={14} />
            <span>
              {saving
                ? isId
                  ? "Menyimpan..."
                  : "Saving..."
                : isId
                  ? "Simpan Chart Anotasi"
                  : "Save Annotated Chart"}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  )
}
