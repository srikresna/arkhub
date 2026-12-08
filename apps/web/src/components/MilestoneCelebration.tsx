import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowRight, Medal, Sparkle, SpeakerHigh, SpeakerSlash, Trophy, X } from "@phosphor-icons/react"
import { api, type NotificationItem } from "../lib/api"
import { useApp } from "../lib/context"
import { cn } from "../lib/cn"
import {
  isSoundEnabled,
  playSound,
  setSoundEnabled,
  subscribeSoundEnabled
} from "../lib/soundEffects"

const STORAGE_KEY_PREFIX = "phark_celebrated_milestones_v1_"
const MAX_STORED_IDS = 120
const AUTO_DISMISS_MS = 7500

const CONFETTI_COLORS = [
  "#D4B26A",
  "#785616",
  "#F4E7C5",
  "#C9A45C",
  "#146C43",
  "#34D399"
]

interface ConfettiParticle {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  color: string
  rotation: number
  vRot: number
  tilt: number
  vTilt: number
  shape: "rect" | "ribbon" | "diamond"
  alpha: number
}

function readCelebratedIds(userId: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === "string"))
  } catch {
    return new Set()
  }
}

function writeCelebratedIds(userId: string, ids: Set<string>) {
  try {
    const arr = Array.from(ids).slice(-MAX_STORED_IDS)
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${userId}`, JSON.stringify(arr))
  } catch {
    return
  }
}

function GoldenConfettiOverlay({
  burstKey,
  onDone
}: {
  burstKey: number
  onDone: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let width = window.innerWidth
    let height = window.innerHeight

    const syncSize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    syncSize()
    window.addEventListener("resize", syncSize)

    const count = width < 640 ? 48 : 76
    const particles: ConfettiParticle[] = []
    const origins = [
      { x: width * 0.22, y: height * 0.62, dir: 1 },
      { x: width * 0.78, y: height * 0.62, dir: -1 },
      { x: width * 0.5, y: height * 0.28, dir: 0 }
    ]

    for (let i = 0; i < count; i++) {
      const origin = origins[i % origins.length]!
      const spreadAngle =
        origin.dir === 0
          ? -Math.PI / 2 + (Math.random() - 0.5) * 1.9
          : -Math.PI / 2 + origin.dir * (0.28 + Math.random() * 0.55)
      const speed = 6 + Math.random() * 10
      const shapeRand = Math.random()
      const shape: ConfettiParticle["shape"] =
        shapeRand < 0.52 ? "rect" : shapeRand < 0.82 ? "ribbon" : "diamond"

      particles.push({
        x: origin.x + (Math.random() - 0.5) * 28,
        y: origin.y + (Math.random() - 0.5) * 20,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - (origin.dir === 0 ? 1.5 : 3.2),
        w: shape === "ribbon" ? 4 + Math.random() * 3 : 6 + Math.random() * 4,
        h: shape === "ribbon" ? 11 + Math.random() * 6 : 6 + Math.random() * 4,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        tilt: Math.random() * Math.PI * 2,
        vTilt: 0.08 + Math.random() * 0.14,
        shape,
        alpha: 1
      })
    }

    const startedAt = performance.now()
    const totalDuration = 2700
    let rafId = 0

    const frame = (now: number) => {
      const elapsed = now - startedAt
      ctx.clearRect(0, 0, width, height)

      let alive = 0
      const fadeStart = 1750

      for (const p of particles) {
        p.vx *= 0.985
        p.vy = p.vy * 0.985 + 0.26
        p.x += p.vx
        p.y += p.vy
        p.rotation += p.vRot
        p.tilt += p.vTilt

        if (elapsed > fadeStart) {
          p.alpha = Math.max(0, 1 - (elapsed - fadeStart) / (totalDuration - fadeStart))
        }

        if (p.alpha <= 0.01 || p.y > height + 40) continue
        alive += 1

        ctx.save()
        ctx.globalAlpha = p.alpha
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.scale(1, Math.max(0.22, Math.abs(Math.cos(p.tilt))))
        ctx.fillStyle = p.color

        if (p.shape === "diamond") {
          ctx.beginPath()
          ctx.moveTo(0, -p.h / 2)
          ctx.lineTo(p.w / 2, 0)
          ctx.lineTo(0, p.h / 2)
          ctx.lineTo(-p.w / 2, 0)
          ctx.closePath()
          ctx.fill()
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        }
        ctx.restore()
      }

      if (elapsed < totalDuration && alive > 0) {
        rafId = window.requestAnimationFrame(frame)
      } else {
        ctx.clearRect(0, 0, width, height)
        onDoneRef.current()
      }
    }

    rafId = window.requestAnimationFrame(frame)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener("resize", syncSize)
    }
  }, [burstKey])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[95]"
    />
  )
}

export function MilestoneCelebration() {
  const { me, locale } = useApp()
  const isId = locale === "id"
  const reduced = useReducedMotion()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const userId = me?.user.id ?? null

  const [queue, setQueue] = useState<NotificationItem[]>([])
  const [burstKey, setBurstKey] = useState(0)
  const [showConfetti, setShowConfetti] = useState(false)
  const [paused, setPaused] = useState(false)
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())

  const seenRef = useRef<Set<string>>(new Set())
  const seenUserRef = useRef<string | null>(null)
  const playedIdRef = useRef<string | null>(null)

  useEffect(() => subscribeSoundEnabled(setSoundOn), [])

  const notifQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.notifications.list(),
    enabled: Boolean(userId),
    staleTime: 30_000,
    refetchInterval: 60_000
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
    }
  })

  useEffect(() => {
    if (!userId) {
      seenRef.current = new Set()
      seenUserRef.current = null
      setQueue([])
      setShowConfetti(false)
      return
    }
    if (seenUserRef.current !== userId) {
      seenRef.current = readCelebratedIds(userId)
      seenUserRef.current = userId
      setQueue([])
    }
  }, [userId])

  const milestoneCandidates = useMemo(() => {
    const items = notifQuery.data?.items ?? []
    return items.filter(
      (item) =>
        !item.ephemeral &&
        item.readAt === null &&
        (item.category === "badge_unlock" || item.category === "rank_up")
    )
  }, [notifQuery.data?.items])

  useEffect(() => {
    if (!userId || milestoneCandidates.length === 0) return

    const fresh: NotificationItem[] = []
    for (const item of milestoneCandidates) {
      if (!seenRef.current.has(item.id)) {
        seenRef.current.add(item.id)
        fresh.push(item)
      }
    }

    if (fresh.length === 0) return
    writeCelebratedIds(userId, seenRef.current)

    fresh.sort((a, b) => {
      if (a.category === b.category) return 0
      return a.category === "rank_up" ? -1 : 1
    })

    setQueue((prev) => {
      const existingIds = new Set(prev.map((x) => x.id))
      const merged = [...prev, ...fresh.filter((x) => !existingIds.has(x.id))]
      return merged
    })

    if (!reduced) {
      setBurstKey((k) => k + 1)
      setShowConfetti(true)
    }
  }, [userId, milestoneCandidates, reduced])

  const active = queue[0] ?? null

  useEffect(() => {
    if (!active) return
    if (playedIdRef.current === active.id) return
    playedIdRef.current = active.id
    playSound(active.category === "rank_up" ? "rank_up" : "badge_unlock")
  }, [active])

  const dismissActive = useCallback(() => {
    setQueue((prev) => {
      const current = prev[0]
      if (current && current.readAt === null) {
        markReadMutation.mutate(current.id)
      }
      const next = prev.slice(1)
      if (next.length > 0 && !reduced) {
        setBurstKey((k) => k + 1)
        setShowConfetti(true)
      }
      return next
    })
  }, [markReadMutation, reduced])

  const handleOpenProfile = useCallback(() => {
    const current = queue[0]
    if (!current) return
    const targetPath = current.actionPath || "/app/profile"
    for (const item of queue) {
      if (item.readAt === null) {
        markReadMutation.mutate(item.id)
      }
    }
    setQueue([])
    navigate(targetPath)
  }, [queue, markReadMutation, navigate])

  useEffect(() => {
    if (!active || paused) return
    const timer = window.setTimeout(() => {
      dismissActive()
    }, AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [active, paused, dismissActive])

  if (!userId) return null

  const isRankUp = active?.category === "rank_up"

  return (
    <>
      {showConfetti && !reduced ? (
        <GoldenConfettiOverlay
          burstKey={burstKey}
          onDone={() => setShowConfetti(false)}
        />
      ) : null}

      <div
        role="region"
        aria-label={isId ? "Perayaan pencapaian" : "Achievement celebration"}
        aria-live="polite"
        className="pointer-events-none fixed top-16 right-4 z-[96] w-[calc(100vw-2rem)] max-w-sm sm:top-20 sm:right-6"
      >
        <AnimatePresence mode="wait">
          {active ? (
            <motion.div
              key={active.id}
              role="status"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              initial={reduced ? false : { opacity: 0, y: -16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto relative overflow-hidden rounded-2xl border border-[var(--accent-phi)]/60 bg-[var(--bg-surface)] shadow-2xl"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--accent-phi)] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-10 h-32 w-32 rounded-full bg-[var(--accent-phi)]/12 blur-2xl"
              />

              <div className="relative p-4">
                <div className="flex items-start gap-3.5">
                  <motion.div
                    initial={reduced ? false : { scale: 0.55, rotate: -14 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.08 }}
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
                      isRankUp
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi)] text-white shadow-sm"
                        : "border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                    )}
                  >
                    {isRankUp ? (
                      <Trophy size={22} weight="fill" aria-hidden="true" />
                    ) : (
                      <Medal size={22} weight="fill" aria-hidden="true" />
                    )}
                  </motion.div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono-num text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                        <Sparkle size={11} weight="fill" aria-hidden="true" />
                        <span>
                          {isRankUp
                            ? isId
                              ? "NAIK RANK Φ"
                              : "RANK UP Φ"
                            : isId
                              ? "MEDALI TERBUKA"
                              : "BADGE UNLOCKED"}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {queue.length > 1 ? (
                          <span className="font-mono-num rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-muted)]">
                            1/{queue.length}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            const next = !soundOn
                            setSoundEnabled(next)
                            if (next) playSound("tick", true)
                          }}
                          aria-label={
                            soundOn
                              ? isId
                                ? "Matikan efek suara"
                                : "Mute sound effects"
                              : isId
                                ? "Aktifkan efek suara"
                                : "Enable sound effects"
                          }
                          title={
                            soundOn
                              ? isId
                                ? "Matikan suara"
                                : "Mute sound"
                              : isId
                                ? "Aktifkan suara"
                                : "Unmute sound"
                          }
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          {soundOn ? (
                            <SpeakerHigh size={13} aria-hidden="true" />
                          ) : (
                            <SpeakerSlash size={13} aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={dismissActive}
                          aria-label={isId ? "Tutup perayaan" : "Dismiss celebration"}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-1 text-sm leading-snug font-semibold text-[var(--ink-primary)]">
                      {active.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {active.body}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleOpenProfile}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)] hover:bg-[var(--accent-phi)] hover:text-white"
                      >
                        <span>{isId ? "Lihat Profil & Medali" : "View Profile & Badges"}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                      {queue.length > 1 ? (
                        <button
                          type="button"
                          onClick={dismissActive}
                          className="cursor-pointer text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        >
                          {isId ? "Berikutnya →" : "Next →"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  )
}
