import { memo, useEffect, useRef, useState } from "react"
import { Check, Copy, DownloadSimple, ShareNetwork } from "@phosphor-icons/react"
import { Button, Modal, SegmentedTabs } from "./ui/Primitives"
import { useToast } from "./ui/Toast"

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
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const imageUrl = `/api/og/performance/${encodeURIComponent(userId)}.png?period=${period}`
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
              ? "Unduh PNG 1200×630 atau bagikan link ke WhatsApp/Telegram/X untuk menampilkan preview kartu otomatis."
              : "Download the 1200×630 PNG or copy the share link for rich Open Graph previews on WhatsApp, Telegram, or X."}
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

        <div className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[#0B0B0D]">
          {open ? (
            <img
              key={`${userId}-${period}`}
              src={imageUrl}
              alt={`ΦARK ${period} performance card for ${handle}`}
              loading="lazy"
              decoding="async"
              className="aspect-[1200/630] w-full object-cover"
            />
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
          <a
            href={imageUrl}
            download={`phark-${period}-performance-${handle.toLowerCase().replace(/[^a-z0-9]/g, "") || "trader"}.png`}
          >
            <Button type="button" variant="primary" size="sm" className="gap-1.5">
              <DownloadSimple size={14} />
              <span>{isId ? "Unduh PNG (1200×630)" : "Download PNG (1200×630)"}</span>
            </Button>
          </a>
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
