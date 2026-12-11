import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { CaretDown } from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { SacredSectionDivider } from "./SacredGeometry"
import { cn } from "../../lib/cn"

export function FaqSection() {
  const { t } = useApp()
  const reduced = useReducedMotion()
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section
      id="faq"
      className="scroll-mt-24 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <SacredSectionDivider
          roman="CAPUT VI"
          label={t.landing.faqChapterLabel}
          formula="Φ · 0.618 · Q&A"
        />

        <div className="mx-auto max-w-3xl">
          <div className="text-center" data-scroll-reveal>
            <h2 className="phark-heading-sans text-3xl leading-[1.1] font-semibold text-[var(--ink-primary)] sm:text-4xl lg:text-[2.75rem]">
              <span>{t.landing.faqTitleLead} </span>
              <span className="relative inline-block">
                <em className="phark-editorial-italic font-normal">
                  {t.landing.faqTitleItalic}
                </em>
                <svg
                  viewBox="0 0 180 14"
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full"
                >
                  <path
                    data-scroll-svg-draw
                    d="M 4 7 Q 90 1 176 6"
                    fill="none"
                    stroke="var(--accent-phi)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray="100"
                  />
                  <path
                    data-scroll-svg-draw
                    d="M 16 12 Q 96 7 166 11"
                    fill="none"
                    stroke="var(--ink-primary)"
                    strokeWidth="1"
                    opacity="0.45"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray="100"
                  />
                </svg>
              </span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {t.landing.faqDesc}
            </p>
          </div>

          <div
            data-scroll-reveal
            className="mt-10 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            {t.landing.faqItems.map((item, idx) => {
              const isOpen = openIndex === idx
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left transition-colors hover:bg-[var(--bg-subtle)]/40 sm:px-6"
                  >
                    <span className="text-sm font-medium leading-snug text-[var(--ink-primary)] sm:text-[15px]">
                      {item.q}
                    </span>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="font-mono-num hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] tracking-[0.06em] text-[var(--ink-muted)] uppercase sm:inline-flex">
                        {item.tag}
                      </span>
                      <CaretDown
                        size={16}
                        aria-hidden="true"
                        className={cn(
                          "text-[var(--ink-muted)] transition-transform duration-200",
                          isOpen ? "rotate-180 text-[var(--ink-primary)]" : ""
                        )}
                      />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        initial={reduced ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduced ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: PHARK_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-5 text-sm leading-relaxed text-[var(--ink-secondary)] sm:px-6 sm:pb-6">
                          {item.a}
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
