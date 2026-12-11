import { Link } from "react-router-dom"
import { ArrowRight, ArrowSquareOut } from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { getWatchUrl } from "../../lib/watchUrl"
import { getResearchUrl } from "../../lib/researchUrl"
import { BrandMark } from "../BrandMark"
import { SacredSectionDivider, PhiSacredMedallion } from "./SacredGeometry"

export function ClosingCtaSection() {
  const { t, me, locale } = useApp()

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-24">
        <SacredSectionDivider
          roman="CAPUT VII"
          label={t.landing.ctaChapterLabel}
          formula="Φ · 1.618 · 0.618"
        />

        <div
          data-scroll-reveal
          className="phark-fluted-frame rounded-[22px] border border-[var(--border-subtle)] p-2.5 sm:p-3.5"
        >
          <div className="relative overflow-hidden rounded-[15px] border border-[var(--border-strong)]/60 bg-[var(--bg-surface)] px-6 py-12 sm:px-10 sm:py-16">
            <svg
              viewBox="0 0 800 320"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <path
                data-scroll-crop
                d="M 16 40 L 16 16 L 40 16 M 760 16 L 784 16 L 784 40 M 16 280 L 16 304 L 40 304 M 760 304 L 784 304 L 784 280"
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
                pathLength={100}
                strokeDasharray="100"
              />
            </svg>

            <PhiSacredMedallion className="pointer-events-none absolute top-1/2 -right-10 h-[280px] w-[280px] -translate-y-1/2 opacity-80 sm:right-2 sm:h-[340px] sm:w-[340px]" />

            <div className="relative z-10 max-w-2xl">
              <h2 className="phark-heading-sans text-3xl leading-[1.1] font-semibold text-balance text-[var(--ink-primary)] sm:text-4xl">
                {locale === "id" ? (
                  <>
                    Masuk ke{" "}
                    <em className="phark-editorial-italic font-normal">Satu Meja Kerja</em>. Baca Chart Lebih Jernih.
                  </>
                ) : (
                  <>
                    Step Into{" "}
                    <em className="phark-editorial-italic font-normal">One Unified Desk</em>. Read the Chart With Clarity.
                  </>
                )}
              </h2>
              <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-[var(--ink-secondary)]">
                {t.landing.ctaDesc}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  to={me ? "/app" : "/auth/register"}
                  className="group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-6 text-sm font-semibold text-[var(--bg-canvas)] transition-opacity hover:opacity-90 sm:w-auto"
                >
                  <span>{me ? t.landing.openCommandDesk : t.landing.ctaPrimary}</span>
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link
                  to={me ? "/app" : "/auth/login"}
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] sm:w-auto"
                >
                  {me ? t.nav.desk : t.landing.ctaSecondary}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] pt-12 pb-8">
        <div className="mx-auto max-w-6xl px-4 md:px-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
            <div className="max-w-md space-y-3">
              <BrandMark variant="wordmark" className="h-5 w-auto" />
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {t.brand.tagline}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                {t.landing.footerRiskNote}
              </p>
            </div>

            <nav
              aria-label={t.landing.navFooterAria}
              className="grid grid-cols-2 gap-x-10 gap-y-2 text-xs text-[var(--ink-muted)] sm:grid-cols-3"
            >
              <a href="#ecosystem" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.navEcosystem}
              </a>
              <a href="#curriculum" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.navCurriculum}
              </a>
              <a href="#workflow" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.navWorkflow}
              </a>
              <a href="#library-live" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.navLibrary}
              </a>
              <a href="#automation" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.navAutomation}
              </a>
              <a href="#faq" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.navFaq}
              </a>
              <a
                href={getWatchUrl("/?preview=1")}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-link inline-flex min-h-[38px] items-center gap-1 hover:text-[var(--ink-primary)]"
              >
                <span>{t.landing.footerNavTerminal}</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
              <a
                href={getResearchUrl(locale)}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-link inline-flex min-h-[38px] items-center gap-1 hover:text-[var(--ink-primary)]"
              >
                <span>{t.landing.footerNavResearch}</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
              <Link to="/auth/login" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.footerNavLogin}
              </Link>
              <Link to="/auth/register" className="editorial-link inline-flex min-h-[38px] items-center hover:text-[var(--ink-primary)]">
                {t.landing.footerNavRegister}
              </Link>
            </nav>
          </div>

          <div className="mt-10 select-none overflow-hidden" aria-hidden="true">
            <svg viewBox="0 0 1120 210" className="h-auto w-full">
              <defs>
                <linearGradient id="phark-footer-stroke-fade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ink-primary)" stopOpacity="0.24" />
                  <stop offset="70%" stopColor="var(--ink-primary)" stopOpacity="0.11" />
                  <stop offset="100%" stopColor="var(--ink-primary)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <text
                x="560"
                y="184"
                textAnchor="middle"
                fill="none"
                stroke="url(#phark-footer-stroke-fade)"
                strokeWidth="1.25"
                fontSize="220"
                letterSpacing="18"
                fontFamily="EB Garamond, Georgia, serif"
              >
                ΦARK
              </text>
            </svg>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-5 text-[11px] text-[var(--ink-muted)]">
            <span className="font-mono-num">© {new Date().getFullYear()} ΦARK</span>
            <span className="font-mono-num">Φ · 1.61803398875</span>
          </div>
        </div>
      </footer>
    </>
  )
}
