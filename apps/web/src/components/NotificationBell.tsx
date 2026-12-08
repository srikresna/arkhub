import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  Bell,
  Broadcast,
  Check,
  Clock,
  Flame,
  Medal,
  Newspaper,
  Notebook,
  SlidersHorizontal,
  Trophy
} from "@phosphor-icons/react"
import type { NotificationCategory } from "@phark/shared"
import { api, type NotificationItem } from "../lib/api"
import { useApp } from "../lib/context"
import { useToast } from "./ui/Toast"
import { cn } from "../lib/cn"

const EASE_UI: [number, number, number, number] = [0.2, 0, 0, 1]

function CategoryIcon({ category }: { category: NotificationCategory }) {
  switch (category) {
    case "mentor_review":
      return <Check size={14} className="text-[var(--semantic-profit)]" aria-hidden="true" />
    case "killzone":
      return <Clock size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
    case "news":
      return <Newspaper size={14} className="text-[var(--semantic-loss)]" aria-hidden="true" />
    case "live_session":
      return <Broadcast size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
    case "daily_plan":
      return <Notebook size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
    case "streak":
      return <Flame size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
    case "badge_unlock":
      return <Medal size={14} weight="fill" className="text-[var(--accent-phi)]" aria-hidden="true" />
    case "rank_up":
      return <Trophy size={14} weight="fill" className="text-[var(--accent-phi)]" aria-hidden="true" />
    default:
      return <Bell size={14} className="text-[var(--ink-secondary)]" aria-hidden="true" />
  }
}

export function NotificationBell() {
  const { locale, me } = useApp()
  const { notify } = useToast()
  const isId = locale === "id"
  const reduced = useReducedMotion()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const notifQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.notifications.list(),
    enabled: Boolean(me?.user),
    staleTime: 30_000,
    refetchInterval: 60_000
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: () =>
      notify(isId ? "Gagal menandai notifikasi dibaca." : "Failed to mark notification read.", "error")
  })

  const markAllMutation = useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: () =>
      notify(isId ? "Gagal memperbarui status notifikasi." : "Failed to update notifications.", "error")
  })

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handleOutside)
    window.addEventListener("keydown", handleEsc)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      window.removeEventListener("keydown", handleEsc)
    }
  }, [open])

  const items = notifQuery.data?.items ?? []
  const unreadCount = notifQuery.data?.unreadCount ?? 0

  const handleSelectItem = (item: NotificationItem) => {
    if (!item.ephemeral && item.readAt === null) {
      markReadMutation.mutate(item.id)
    }
    setOpen(false)
    if (item.actionPath) {
      navigate(item.actionPath)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={isId ? "Notifikasi & Pengingat" : "Notifications & Reminders"}
        className={cn(
          "relative inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
          open
            ? "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
        )}
      >
        <Bell size={15} weight={unreadCount > 0 ? "fill" : "regular"} aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="font-mono-num absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B42318] px-1 text-[9.5px] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="region"
            aria-label={isId ? "Daftar notifikasi" : "Notification list"}
            initial={reduced ? false : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE_UI }}
            className="fixed inset-x-4 top-16 z-50 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[360px]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {isId ? "Notifikasi & Smart Reminders" : "Notifications & Reminders"}
                </span>
                {unreadCount > 0 ? (
                  <span className="font-mono-num rounded-sm bg-[var(--accent-phi-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)]">
                    {unreadCount}
                  </span>
                ) : null}
              </div>
              {items.some((i) => !i.ephemeral && i.readAt === null) ? (
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  disabled={markAllMutation.isPending}
                  className="text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
                >
                  {isId ? "Tandai dibaca" : "Mark all read"}
                </button>
              ) : null}
            </div>

            <div className="max-h-[360px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[var(--ink-muted)]">
                  {isId
                    ? "Semua terkendali. Belum ada pengingat atau notifikasi baru."
                    : "All clear. No active reminders or new notifications."}
                </div>
              ) : (
                items.map((item) => {
                  const unread = item.ephemeral || item.readAt === null
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)]/60",
                        unread && "bg-[var(--bg-canvas)]/70"
                      )}
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                        <CategoryIcon category={item.category} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                            {item.title}
                          </p>
                          {unread ? (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-phi)]" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                          {item.body}
                        </p>
                        <span className="font-mono-num mt-1 block text-[10px] text-[var(--ink-muted)]">
                          {item.ephemeral
                            ? isId
                              ? "Live Alert"
                              : "Live Alert"
                            : new Date(item.createdAt).toLocaleString(isId ? "id-ID" : "en-US", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit"
                              })}
                        </span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-4 py-2.5">
              <Link
                to="/app/sessions"
                onClick={() => setOpen(false)}
                className="text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {isId ? "Killzone & News" : "Killzones & News"}
              </Link>
              <Link
                to="/app/settings"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span>{isId ? "Atur Pengingat" : "Reminder Settings"}</span>
              </Link>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
