import { useState } from "react"
import { Link } from "react-router-dom"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowRight, ArrowSquareOut, List, TerminalWindow, X } from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { getWatchUrl } from "../../lib/watchUrl"
import { AnimatedThemeToggler } from "../magic/MagicPrimitives"
import { BrandMark } from "../BrandMark"
import { SegmentedTabs } from "../ui/Primitives"

export function LandingHeader() {
  const { t, theme, toggleTheme, locale, setLocale, me } = useApp()
  const reduced = useReducedMotion()
  const [mobileOpen, setMobileOpen] = useState(false)
  const watchUrl = getWatchUrl()

  const navLinks = [
    {
      href: "#ecosystem",
      label: t.landing.navEcosystem,
      shortLabel: locale === "id" ? "Ekosistem" : "Ecosystem"
    },
    {
      href: "#curriculum",
      label: t.landing.navCurriculum,
      shortLabel: locale === "id" ? "Kurikulum" : "Curriculum"
    },
    {
      href: "#workflow",
      label: t.landing.navWorkflow,
      shortLabel: locale === "id" ? "Jurnal" : "Journal"
    },
    {
      href: "#library-live",
      label: t.landing.navLibrary,
      shortLabel: locale === "id" ? "Live & Arsip" : "Live & Archive"
    },
    {
      href: "#automation",
      label: t.landing.navAutomation,
      shortLabel: locale === "id" ? "Komunitas" : "Community"
    },
    { href: "#faq", label: t.landing.navFaq, shortLabel: t.landing.navFaq }
  ]

  return (
    <header className="sticky top-3 z-30 mx-auto max-w-[1320px] px-4 md:px-8">
      <div className="flex h-14 items-center justify-between gap-4 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/88 px-4 backdrop-blur-md shadow-[0_8px_28px_rgba(11,11,12,0.06)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.48)] sm:px-5">
        <Link
          to="/"
          aria-label={t.landing.homeAria}
          className="flex shrink-0 items-center pl-1"
        >
          <BrandMark variant="wordmark" className="h-5 w-auto sm:h-6" />
        </Link>

        <nav
          aria-label={t.landing.navPrimaryAria}
          className="hidden min-w-0 items-center gap-5 xl:flex 2xl:gap-7"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="editorial-link inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              {item.shortLabel}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <SegmentedTabs
            layoutId="landing-lang"
            ariaLabel={t.landing.langSwitcherAria}
            compact
            value={locale}
            onChange={setLocale}
            options={[
              { value: "id", label: "ID" },
              { value: "en", label: "EN" }
            ]}
          />
          <AnimatedThemeToggler
            theme={theme}
            onToggle={toggleTheme}
            className="rounded-full"
            ariaLabel={
              theme === "light"
                ? t.landing.themeToggleToDarkAria
                : t.landing.themeToggleToLightAria
            }
          />
          {me ? (
            <>
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`${t.nav.watch} · ${t.nav.watchHint}`}
                className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#785616]/80 bg-[#f6efe0] px-3 text-xs font-semibold text-[#5c3f0c] transition-colors hover:border-[#5c3f0c] hover:bg-[#efe3c8] dark:border-[var(--accent-phi)]/45 dark:bg-[var(--accent-phi-soft)]/45 dark:text-[var(--accent-phi)] dark:hover:border-[var(--accent-phi)] dark:hover:bg-[var(--accent-phi-soft)] sm:inline-flex"
              >
                <TerminalWindow size={14} aria-hidden="true" />
                <span>Watch</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
              <Link
                to="/app"
                className="group hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--ink-primary)] px-3.5 text-xs font-semibold text-[var(--bg-canvas)] transition-opacity hover:opacity-90 sm:inline-flex xl:px-4"
              >
                <span>{t.nav.desk}</span>
                <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <Link
              to="/auth/login"
              className="group hidden h-9 items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 text-xs font-semibold text-[var(--bg-canvas)] transition-opacity hover:opacity-90 sm:inline-flex"
            >
              <span>{t.landing.signIn}</span>
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t.landing.menuCloseAria : t.landing.menuOpenAria}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] xl:hidden"
          >
            {mobileOpen ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <List size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen ? (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: PHARK_EASE }}
            className="mt-2 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] xl:hidden"
          >
            <nav aria-label={t.landing.navMobileAria} className="flex flex-col px-4 py-3">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center border-b border-[var(--border-subtle)] text-sm font-medium text-[var(--ink-primary)] last:border-b-0"
                >
                  {item.label}
                </a>
              ))}
              <div className="space-y-2 pt-3">
                {me ? (
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#785616]/80 bg-[#f6efe0] px-4 text-sm font-semibold text-[#5c3f0c] dark:border-[var(--accent-phi)]/45 dark:bg-[var(--accent-phi-soft)]/45 dark:text-[var(--accent-phi)]"
                  >
                    <TerminalWindow size={15} aria-hidden="true" />
                    <span>{t.nav.watch}</span>
                    <ArrowSquareOut size={13} aria-hidden="true" />
                  </a>
                ) : null}
                <Link
                  to={me ? "/app" : "/auth/login"}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-4 text-sm font-semibold text-[var(--bg-canvas)]"
                >
                  <span>{me ? t.landing.openCommandDesk : t.landing.signIn}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  )
}
