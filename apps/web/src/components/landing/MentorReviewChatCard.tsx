import { useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { cn } from "../../lib/cn"

const PHASE_DURATIONS = [1150, 950, 1450, 1100, 950, 3400] as const

export function MentorReviewChatCard() {
  const { t } = useApp()
  const reduced = useReducedMotion()
  const [phase, setPhase] = useState(5)

  useEffect(() => {
    if (reduced) {
      setPhase(5)
      return
    }
    setPhase(0)
  }, [reduced])

  useEffect(() => {
    if (reduced) return
    const delay = PHASE_DURATIONS[phase] ?? 1400
    const timer = window.setTimeout(() => {
      setPhase((prev) => (prev + 1) % PHASE_DURATIONS.length)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [phase, reduced])

  const visibleCount = reduced
    ? 4
    : phase === 0 || phase === 1
      ? 1
      : phase === 2
        ? 2
        : phase === 3 || phase === 4
          ? 3
          : 4

  const showTyping = !reduced && (phase === 1 || phase === 4)
  const messages = t.landing.mentorChatMessages

  return (
    <div
      data-scroll-reveal
      className="mt-8 grid items-center gap-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:grid-cols-12"
    >
      <div className="min-w-0 lg:col-span-4">
        <h3 className="font-editorial text-2xl leading-[1.15] font-semibold text-balance text-[var(--ink-primary)] sm:text-[1.75rem]">
          {t.landing.mentorChatTitle}
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {t.landing.mentorChatDesc}
        </p>
      </div>

      <div className="min-w-0 lg:col-span-8">
        <div className="flex h-[312px] flex-col justify-start gap-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:h-[280px] sm:p-5">
          <AnimatePresence initial={false}>
            {messages.slice(0, visibleCount).map((msg, idx) => {
              const isTrader = msg.sender === "trader"
              return (
                <motion.div
                  key={`msg-${idx}`}
                  initial={reduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.24, ease: PHARK_EASE }}
                  className={cn("flex w-full shrink-0", isTrader ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[88%] rounded-2xl px-4 py-2.5 text-[13px] leading-snug sm:max-w-[78%]",
                      isTrader
                        ? "rounded-br-[5px] bg-[var(--ink-primary)] font-medium text-[var(--bg-canvas)]"
                        : "rounded-bl-[5px] border border-[var(--border-strong)]/65 bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                    )}
                  >
                    {msg.text}
                  </div>
                </motion.div>
              )
            })}

            {showTyping ? (
              <motion.div
                key="typing-indicator"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: PHARK_EASE }}
                className="flex shrink-0 justify-start"
                aria-hidden="true"
              >
                <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
                      transition={{
                        duration: 0.9,
                        repeat: Infinity,
                        delay: dot * 0.16,
                        ease: "easeInOut"
                      }}
                      className="h-1.5 w-1.5 rounded-full bg-[var(--ink-muted)]"
                    />
                  ))}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
