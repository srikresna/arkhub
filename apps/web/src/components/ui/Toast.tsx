import { createContext, useCallback, useContext, useState, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react"
import { cn } from "../../lib/cn"
import { playSound } from "../../lib/soundEffects"

type ToastTone = "success" | "error" | "info"

interface ToastItem {
  id: string
  message: string
  tone: ToastTone
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const reduced = useReducedMotion()

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = crypto.randomUUID()
      if (tone === "success") playSound("success")
      else if (tone === "error") playSound("error")
      setItems((prev) => [...prev.slice(-3), { id, message, tone }])
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id))
      }, 4200)
    },
    []
  )

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 md:right-6 md:bottom-6"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon =
              item.tone === "success"
                ? CheckCircle
                : item.tone === "error"
                  ? WarningCircle
                  : Info
            return (
              <motion.div
                key={item.id}
                role="status"
                initial={reduced ? false : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                className={cn(
                  "pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
                  item.tone === "success" &&
                    "border-[var(--semantic-profit)] bg-[var(--bg-surface)] text-[var(--ink-primary)]",
                  item.tone === "error" &&
                    "border-[var(--semantic-loss)] bg-[var(--bg-surface)] text-[var(--semantic-loss)]",
                  item.tone === "info" &&
                    "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                )}
                style={{ boxShadow: "var(--shadow-float)" }}
              >
                <Icon
                  size={18}
                  weight="fill"
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 shrink-0",
                    item.tone === "success" && "text-[var(--semantic-profit)]",
                    item.tone === "error" && "text-[var(--semantic-loss)]",
                    item.tone === "info" && "text-[var(--ink-primary)]"
                  )}
                />
                <span className="min-w-0 flex-1 text-xs leading-relaxed font-medium">
                  {item.message}
                </span>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider")
  }
  return ctx
}
