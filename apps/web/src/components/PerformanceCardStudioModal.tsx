import { memo, useEffect, useRef, useState } from "react"
import { ArrowsClockwise, Check, Copy, DownloadSimple, ShareNetwork, WarningCircle } from "@phosphor-icons/react"
import { Button, Modal, SegmentedTabs } from "./ui/Primitives"
import { useToast } from "./ui/Toast"
import { cn } from "../lib/cn"

export const PerformanceCardStudioModal = memo(function PerformanceCardStudioModal({
  open,
  onClose,
  userId,
  handle,
  locale
}: {
  open: boolean
  onClose: () => void
  userId: string
  handle: string
  locale: "id" | "en"
}) {
  const isId = locale === "id"
  const { notify } = useToast()
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly")
  const [copied, setCopied] = useState(false)
  const [imgStatus, setImgStatus] = useState<"loading" | "loaded" | "error">("loading")
  const [retryTick, setRetryTick] = useState(0)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (open) {
      setImgStatus("loading")
    }
  }, [open, period, userId, retryTick])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const imageUrl = `/api/og/performance/${encodeURIComponent(userId)}.png?period=${period}${retryTick > 0 ? `&r=${retryTick}` : ""}`
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/p/${encodeURIComponent(userId)}?period=${period}`
      : `https://ark.srikresna.tech/p/${encodeURIComponent(userId)}?period=${period}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      notify(isId ? "Tautan Performance Card disalin." : "Performance Card link copied.", "success")
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      notify(isId ? "Gagal menyalin tautan." : "Failed to copy link.", "error")
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isId ? "Kartu Evaluasi Performa · ΦARK" : "Performance Dossier Card · ΦARK"}
      maxWidth="sm:max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Kartu performa terverifikasi ΦARK (1200×630) dalam format PNG atau tautan publik."
              : "Verified ΦARK performance dossier (1200×630) as PNG or public share link."}
          </p>
          <SegmentedTabs<"weekly" | "monthly">
            compact
            value={period}
            onChange={setPeriod}
            ariaLabel="Performance card period"
            options={[
              { value: "weekly", label: isId ? "Mingguan (7H)" : "Weekly (7D)" },
              { value: "monthly", label: isId ? "Bulanan (30H)" : "Monthly (30D)" }
            ]}
          />
        </div>

        <div className="relative overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[#0B0B0D]">
          {open ? (
            <>
              {imgStatus === "loading" ? (
                <div
                  aria-busy="true"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--bg-subtle)]/90 animate-pulse"
                >
                  <div className="h-3 w-32 rounded-sm bg-[var(--border-strong)]/60" />
                  <div className="h-2.5 w-48 rounded-sm bg-[var(--border-subtle)]" />
                </div>
              ) : null}
              {imgStatus === "error" ? (
                <div className="flex aspect-[1200/630] w-full flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] px-4 text-center">
                  <WarningCircle size={26} className="text-[var(--semantic-loss)]" aria-hidden="true" />
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {isId
                      ? "Gagal memuat pratinjau Performance Card."
                      : "Failed to load Performance Card preview."}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setRetryTick((n) => n + 1)}
                  >
                    <ArrowsClockwise size={13} aria-hidden="true" />
                    <span>{isId ? "Coba Lagi" : "Retry"}</span>
                  </Button>
                </div>
              ) : (
                <img
                  key={`${userId}-${period}-${retryTick}`}
                  src={imageUrl}
                  alt={`ΦARK ${period} performance card for ${handle}`}
                  loading="lazy"
                  decoding="async"
                  onLoad={() => setImgStatus("loaded")}
                  onError={() => setImgStatus("error")}
                  className={cn(
                    "aspect-[1200/630] w-full object-cover transition-opacity duration-200",
                    imgStatus === "loaded" ? "opacity-100" : "opacity-0"
                  )}
                />
              )}
            </>
          ) : (
            <div className="aspect-[1200/630] w-full" />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-mono-num text-xs text-[var(--ink-secondary)]">
            {shareUrl}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? (isId ? "Tersalin" : "Copied") : isId ? "Salin Link" : "Copy Link"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {isId ? "Tutup" : "Close"}
          </Button>
          <Button asChild variant="primary" size="sm" className="gap-1.5">
            <a
              href={imageUrl}
              download={`phark-${period}-performance-${handle.toLowerCase().replace(/[^a-z0-9]/g, "") || "trader"}.png`}
            >
              <DownloadSimple size={14} />
              <span>{isId ? "Unduh PNG (1200×630)" : "Download PNG (1200×630)"}</span>
            </a>
          </Button>
        </div>
      </div>
    </Modal>
  )
})

export function PerformanceCardTriggerButton({
  onClick,
  locale
}: {
  onClick: () => void
  locale: "id" | "en"
}) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onClick} className="gap-1.5">
      <ShareNetwork size={14} />
      <span>{locale === "id" ? "Kartu Performa" : "Performance Card"}</span>
    </Button>
  )
}
