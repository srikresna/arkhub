import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowRight,
  ArrowSquareOut,
  BookOpenText,
  TerminalWindow
} from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { getWatchUrl } from "../../lib/watchUrl"
import { getResearchUrl } from "../../lib/researchUrl"
import { SegmentedTabs } from "../ui/Primitives"
import { SacredSectionDivider } from "./SacredGeometry"

type TerminalPillarTab = "macro" | "desks" | "quant"

export function EcosystemSuiteSection() {
  const { t, locale, me } = useApp()
  const reduced = useReducedMotion()
  const [activeTab, setActiveTab] = useState<TerminalPillarTab>("macro")

  const watchPreviewUrl = getWatchUrl("/?preview=1")
  const watchLiveUrl = getWatchUrl()
  const researchHomeUrl = getResearchUrl(locale)

  const activeItems =
    activeTab === "macro"
      ? t.landing.ecoTerminalMacroItems
      : activeTab === "desks"
        ? t.landing.ecoTerminalDesksItems
        : t.landing.ecoTerminalQuantItems

  return (
    <section
      id="ecosystem"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:px-8 md:py-24"
    >
      <SacredSectionDivider
        roman="CAPUT I"
        label={t.landing.ecoChapterLabel}
        formula="RESEARCH · TERMINAL · HUB · Φ"
      />

      <div className="max-w-3xl" data-scroll-reveal>
        <h2 className="phark-heading-sans text-3xl leading-[1.1] font-semibold text-balance text-[var(--ink-primary)] sm:text-4xl">
          {locale === "id" ? (
            <>
              Satu Ekosistem Utuh:{" "}
              <em className="phark-editorial-italic font-normal">ΦARK Terminal</em>{" "}
              &amp;{" "}
              <em className="phark-editorial-italic font-normal">ΦARK Research</em>.
            </>
          ) : (
            <>
              One Unified Intelligence Suite:{" "}
              <em className="phark-editorial-italic font-normal">ΦARK Terminal</em>{" "}
              &amp;{" "}
              <em className="phark-editorial-italic font-normal">ΦARK Research</em>.
            </>
          )}
        </h2>
        <p className="mt-4 max-w-[64ch] text-base leading-relaxed text-[var(--ink-secondary)]">
          {t.landing.ecoSectionDesc}
        </p>
      </div>

      <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-12" data-scroll-reveal>
        <article className="phark-crosshair-card flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="inline-flex items-center gap-2">
                <TerminalWindow
                  size={17}
                  className="shrink-0 text-[var(--accent-phi)]"
                  aria-hidden="true"
                />
                <span className="font-mono-num text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-secondary)] uppercase">
                  {t.landing.ecoTerminalBadge}
                </span>
              </div>
              <span className="font-mono-num rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/50 px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-[var(--accent-phi)] uppercase">
                EOD · PIT
              </span>
            </div>

            <h3 className="font-editorial mt-5 text-2xl leading-[1.15] font-semibold text-balance text-[var(--ink-primary)] sm:text-3xl">
              {t.landing.ecoTerminalTitle}
            </h3>
            <p className="mt-2.5 max-w-[60ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t.landing.ecoTerminalDesc}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {t.landing.ecoTerminalMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
                >
                  <p className="font-mono-num text-lg font-semibold text-[var(--ink-primary)]">
                    {metric.value}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-tight text-[var(--ink-muted)]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <SegmentedTabs
                layoutId="ecosystem-terminal-tab"
                ariaLabel={t.landing.ecoTerminalTabsAria}
                compact
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  { value: "macro", label: t.landing.ecoTerminalTabMacro },
                  { value: "desks", label: t.landing.ecoTerminalTabDesks },
                  { value: "quant", label: t.landing.ecoTerminalTabQuant }
                ]}
              />
            </div>

            <div className="mt-4 min-h-[214px] divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTab}
                  initial={reduced ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -5 }}
                  transition={{ duration: 0.18, ease: PHARK_EASE }}
                  className="divide-y divide-[var(--border-subtle)]"
                >
                  {activeItems.map((item) => (
                    <div
                      key={item.code}
                      className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-start sm:gap-4"
                    >
                      <span className="font-mono-num w-28 shrink-0 pt-0.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--accent-phi)] uppercase">
                        {item.code}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href={watchPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 text-sm font-semibold text-[var(--bg-canvas)] transition-opacity hover:opacity-90 sm:w-auto"
              >
                <span>{t.landing.ecoTerminalPreviewCta}</span>
                <ArrowSquareOut size={15} aria-hidden="true" />
              </a>
              {me ? (
                <a
                  href={watchLiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:bg-[var(--bg-subtle)] sm:w-auto"
                >
                  <span>{t.landing.ecoTerminalLiveCta}</span>
                  <ArrowSquareOut size={14} aria-hidden="true" />
                </a>
              ) : null}
            </div>
            <p className="font-mono-num mt-3 text-[11px] text-[var(--ink-muted)]">
              {t.landing.ecoTerminalPreviewNote}
            </p>
          </div>
        </article>

        <article className="phark-crosshair-card flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="inline-flex items-center gap-2">
                <BookOpenText
                  size={17}
                  className="shrink-0 text-[var(--accent-phi)]"
                  aria-hidden="true"
                />
                <span className="font-mono-num text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-secondary)] uppercase">
                  {t.landing.ecoResearchBadge}
                </span>
              </div>
              <span className="font-mono-num rounded-[3px] border border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-[var(--semantic-profit)] uppercase">
                GLASS-BOX
              </span>
            </div>

            <h3 className="font-editorial mt-5 text-2xl leading-[1.15] font-semibold text-balance text-[var(--ink-primary)] sm:text-3xl">
              {t.landing.ecoResearchTitle}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t.landing.ecoResearchDesc}
            </p>

            <div className="mt-5 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {t.landing.ecoResearchPillars.map((pillar) => (
                <a
                  key={pillar.path}
                  href={getResearchUrl(locale, pillar.path)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start justify-between gap-3 py-3.5 transition-colors hover:text-[var(--accent-phi)]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono-num text-[10px] font-semibold tracking-[0.08em] text-[var(--accent-phi)] uppercase">
                      {pillar.tag}
                    </span>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors group-hover:text-[var(--accent-phi)]">
                      {pillar.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {pillar.detail}
                    </p>
                  </div>
                  <ArrowSquareOut
                    size={15}
                    aria-hidden="true"
                    className="mt-1 shrink-0 text-[var(--ink-muted)] transition-colors group-hover:text-[var(--accent-phi)]"
                  />
                </a>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <a
              href={researchHomeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:bg-[var(--bg-subtle)] sm:w-auto"
            >
              <span>{t.landing.ecoResearchCta}</span>
              <ArrowSquareOut size={15} aria-hidden="true" />
            </a>
          </div>
        </article>
      </div>

      <div
        data-scroll-reveal
        className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-4 sm:p-5"
      >
        <p className="font-mono-num text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
          {t.landing.ecoLoopLabel}
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {t.landing.ecoLoopSteps.map((item, idx) => (
            <div
              key={item.step}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs font-semibold text-[var(--accent-phi)]">
                    {item.step}
                  </span>
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    {item.name}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.role}
                </p>
              </div>
              {idx < t.landing.ecoLoopSteps.length - 1 ? (
                <ArrowRight
                  size={15}
                  aria-hidden="true"
                  className="mt-1 hidden shrink-0 text-[var(--ink-muted)] md:block"
                />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
