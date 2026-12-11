import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, ArrowSquareOut, DiscordLogo } from "@phosphor-icons/react"
import { useApp } from "../lib/context"
import { api } from "../lib/api"
import { gsap, ScrollTrigger } from "../lib/motion"
import { LandingHeader } from "../components/landing/LandingHeader"
import { HeroSacredBackdrop } from "../components/landing/SacredGeometry"
import { HeroPreviewConsole } from "../components/landing/HeroPreviewConsole"
import { useToast } from "../components/ui/Toast"
import { getWatchUrl } from "../lib/watchUrl"

const EcosystemSuiteSection = lazy(() =>
  import("../components/landing/EcosystemSuiteSection").then((m) => ({
    default: m.EcosystemSuiteSection
  }))
)

const CurriculumAtlasSection = lazy(() =>
  import("../components/landing/CurriculumAtlasSection").then((m) => ({
    default: m.CurriculumAtlasSection
  }))
)
const TraderWorkflowSection = lazy(() =>
  import("../components/landing/TraderWorkflowSection").then((m) => ({
    default: m.TraderWorkflowSection
  }))
)
const BotAutomationSection = lazy(() =>
  import("../components/landing/BotAutomationSection").then((m) => ({
    default: m.BotAutomationSection
  }))
)
const FaqSection = lazy(() =>
  import("../components/landing/FaqSection").then((m) => ({
    default: m.FaqSection
  }))
)
const ClosingCtaSection = lazy(() =>
  import("../components/landing/ClosingCtaSection").then((m) => ({
    default: m.ClosingCtaSection
  }))
)

function DeferredMountSignal({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady()
  }, [onReady])

  return null
}

export function LandingPage() {
  const { t, me, locale } = useApp()
  const { notify } = useToast()
  const rootRef = useRef<HTMLDivElement>(null)
  const [belowFoldReady, setBelowFoldReady] = useState(false)
  const [discordPending, setDiscordPending] = useState(false)

  const handleDiscordSignIn = useCallback(async () => {
    if (discordPending) return
    setDiscordPending(true)
    try {
      await api.auth.signInDiscord()
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : locale === "id"
            ? "Gagal memulai login Discord. Silakan coba lagi."
            : "Failed to start Discord sign-in. Please try again."
      notify(msg, "error")
      setDiscordPending(false)
    }
  }, [discordPending, locale, notify])

  const handleBelowFoldReady = useCallback(() => {
    setBelowFoldReady(true)
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return

    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } })

      const phiPaths = el.querySelectorAll("[data-hero-phi-draw]")
      if (phiPaths.length > 0) {
        heroTl.fromTo(
          phiPaths,
          { strokeDashoffset: 100 },
          { strokeDashoffset: 0, duration: 1.25, stagger: 0.08, ease: "power3.out" },
          0
        )
      }

      const heroTitle = el.querySelector("[data-hero-title]")
      if (heroTitle) {
        heroTl.fromTo(
          heroTitle,
          { clipPath: "inset(0 0 100% 0)", y: 24, opacity: 0 },
          {
            clipPath: "inset(0 0 0% 0)",
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: "power4.out",
            clearProps: "clipPath,transform,opacity"
          },
          0.06
        )
      }

      const heroStagger = el.querySelectorAll("[data-hero-stagger]")
      if (heroStagger.length > 0) {
        heroTl.fromTo(
          heroStagger,
          { y: 16, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.52,
            stagger: 0.08,
            clearProps: "transform,opacity"
          },
          0.2
        )
      }

      const heroPreview = el.querySelector("[data-hero-preview]")
      if (heroPreview) {
        heroTl.fromTo(
          heroPreview,
          { y: 22, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.68, clearProps: "transform,opacity" },
          0.18
        )
      }

      const progressBar = el.querySelector("[data-scroll-progress-bar]")
      if (progressBar) {
        gsap.fromTo(
          progressBar,
          { scaleX: 0, transformOrigin: "left center" },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.25
            }
          }
        )
      }

      ScrollTrigger.refresh()
    })

    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(
        el.querySelectorAll("[data-hero-title], [data-hero-stagger], [data-hero-preview]"),
        { opacity: 1, y: 0, clipPath: "none", clearProps: "transform,opacity,clipPath" }
      )
      gsap.set(el.querySelectorAll("[data-hero-phi-draw]"), { strokeDashoffset: 0 })
    })

    return () => mm.revert()
  }, [])

  useEffect(() => {
    if (!belowFoldReady) return
    const el = rootRef.current
    if (!el) return

    const forceRevealContainer = (container: Element) => {
      const blocks = container.querySelectorAll("[data-scroll-reveal]")
      if (blocks.length > 0) {
        gsap.killTweensOf(blocks)
        gsap.set(blocks, { opacity: 1, y: 0, clearProps: "transform,opacity" })
      }
      const rules = container.querySelectorAll("[data-scroll-rule]")
      if (rules.length > 0) {
        gsap.killTweensOf(rules)
        gsap.set(rules, { scaleX: 1 })
      }
      const paths = container.querySelectorAll("[data-scroll-svg-draw], [data-scroll-crop]")
      if (paths.length > 0) {
        gsap.killTweensOf(paths)
        gsap.set(paths, { strokeDashoffset: 0 })
      }
    }

    const revealHashTarget = (scrollIntoView: boolean) => {
      const rawHash = window.location.hash
      if (!rawHash || rawHash.length < 2) return null
      const targetId = decodeURIComponent(rawHash.slice(1))
      const target = document.getElementById(targetId)
      if (!target || !el.contains(target)) return null
      forceRevealContainer(target)
      if (scrollIntoView) {
        target.scrollIntoView({ behavior: "auto", block: "start" })
      }
      return target
    }

    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const hashTarget = revealHashTarget(true)

      const rotateNodes = el.querySelectorAll("[data-geo-rotate-scroll]")
      rotateNodes.forEach((node) => {
        gsap.to(node, {
          rotation: 72,
          transformOrigin: "50% 50%",
          ease: "none",
          scrollTrigger: {
            trigger: node,
            start: "top bottom",
            end: "bottom top",
            scrub: 1.2
          }
        })
      })

      const spinSeals = el.querySelectorAll("[data-geo-scroll-spin]")
      spinSeals.forEach((seal) => {
        gsap.fromTo(
          seal,
          { rotation: -45, transformOrigin: "50% 50%" },
          {
            rotation: 45,
            ease: "none",
            scrollTrigger: {
              trigger: seal,
              start: "top 95%",
              end: "bottom 15%",
              scrub: 0.9
            }
          }
        )
      })

      const revealBlocks = el.querySelectorAll("[data-scroll-reveal]")
      revealBlocks.forEach((block) => {
        const rect = block.getBoundingClientRect()
        if (
          (hashTarget && hashTarget.contains(block)) ||
          rect.top < window.innerHeight * 0.95
        ) {
          gsap.set(block, { opacity: 1, y: 0, clearProps: "transform,opacity" })
          return
        }
        gsap.fromTo(
          block,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.52,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: { trigger: block, start: "top 92%", once: true }
          }
        )
      })

      const rules = el.querySelectorAll("[data-scroll-rule]")
      rules.forEach((rule) => {
        if (hashTarget && hashTarget.contains(rule)) return
        gsap.fromTo(
          rule,
          { scaleX: 0, transformOrigin: "left center" },
          {
            scaleX: 1,
            duration: 0.78,
            ease: "power3.out",
            scrollTrigger: { trigger: rule, start: "top 92%", once: true }
          }
        )
      })

      const scrollSvgPaths = el.querySelectorAll("[data-scroll-svg-draw]")
      scrollSvgPaths.forEach((path) => {
        if (hashTarget && hashTarget.contains(path)) return
        gsap.fromTo(
          path,
          { strokeDashoffset: 100 },
          {
            strokeDashoffset: 0,
            duration: 0.95,
            ease: "power3.out",
            scrollTrigger: { trigger: path, start: "top 92%", once: true }
          }
        )
      })

      const cropMarks = el.querySelectorAll("[data-scroll-crop]")
      if (cropMarks.length > 0) {
        gsap.fromTo(
          cropMarks,
          { strokeDashoffset: 100 },
          {
            strokeDashoffset: 0,
            duration: 0.85,
            stagger: 0.08,
            ease: "power3.out",
            scrollTrigger: { trigger: cropMarks[0], start: "top 92%", once: true }
          }
        )
      }

      ScrollTrigger.refresh()
    })

    mm.add("(prefers-reduced-motion: reduce)", () => {
      forceRevealContainer(el)
      revealHashTarget(true)
    })

    const onHashChange = () => {
      revealHashTarget(false)
      window.requestAnimationFrame(() => {
        revealHashTarget(false)
        ScrollTrigger.refresh()
      })
    }

    window.addEventListener("hashchange", onHashChange)

    return () => {
      window.removeEventListener("hashchange", onHashChange)
      mm.revert()
    }
  }, [belowFoldReady])

  return (
    <div
      ref={rootRef}
      className="relative min-h-dvh overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[2px] bg-transparent"
      >
        <div
          data-scroll-progress-bar
          className="h-full w-full origin-left bg-[var(--accent-phi)]"
        />
      </div>

      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[var(--ink-primary)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--bg-canvas)]"
      >
        {t.landing.skipToContent}
      </a>

      <LandingHeader />

      <main id="landing-main" className="relative z-10">
        <section className="relative overflow-hidden">
          <HeroSacredBackdrop />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-12 pb-16 md:px-8 md:pt-20 md:pb-28">
            <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="relative min-w-0 lg:col-span-6 lg:pt-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-6 -inset-y-5 -z-10 rounded-[36px]"
                  style={{
                    background:
                      "radial-gradient(ellipse 80% 74% at 40% 42%, color-mix(in srgb, var(--bg-canvas) 95%, transparent) 0%, color-mix(in srgb, var(--bg-canvas) 78%, transparent) 60%, transparent 100%)"
                  }}
                />
                <p
                  data-hero-stagger
                  className="font-mono-num mb-5 inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.12em] text-[var(--ink-secondary)] uppercase"
                >
                  <span className="font-editorial text-sm font-semibold text-[var(--accent-phi)]">Φ</span>
                  <span>1.618 · TIME &amp; PRICE DESK</span>
                </p>

                <h1
                  data-hero-title
                  className="phark-heading-sans text-4xl leading-[1.06] font-semibold text-balance text-[var(--ink-primary)] sm:text-5xl lg:text-[3.35rem]"
                >
                  {locale === "id" ? (
                    <>
                      Bongkar Struktur di Balik{" "}
                      <em className="phark-editorial-italic font-normal">Chart</em>. Bangun{" "}
                      <em className="phark-editorial-italic font-normal">Disiplin</em> dalam Satu Sistem.
                    </>
                  ) : (
                    <>
                      Read the Structure Behind the{" "}
                      <em className="phark-editorial-italic font-normal">Chart</em>. Build{" "}
                      <em className="phark-editorial-italic font-normal">Discipline</em> in One System.
                    </>
                  )}
                </h1>

                <p
                  data-hero-stagger
                  className="mt-6 max-w-xl text-base leading-relaxed text-[var(--ink-secondary)]"
                >
                  {t.landing.subheadline}
                </p>

                <div
                  data-hero-stagger
                  className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
                >
                  <Link
                    to={me ? "/app" : "/auth/register"}
                    className="group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-6 text-sm font-semibold text-[var(--bg-canvas)] transition-opacity hover:opacity-90 sm:w-auto"
                  >
                    <span>{me ? t.landing.openCommandDesk : t.landing.heroPrimaryCta}</span>
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                  <a
                    href={getWatchUrl("/?preview=1")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:bg-[var(--bg-subtle)] sm:w-auto"
                  >
                    <span>
                      {locale === "id" ? "Buka Pratinjau Interaktif" : "Launch Interactive Preview"}
                    </span>
                    <ArrowSquareOut size={15} aria-hidden="true" />
                  </a>
                  {!me ? (
                    <button
                      type="button"
                      disabled={discordPending}
                      onClick={() => void handleDiscordSignIn()}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                    >
                      <DiscordLogo size={17} aria-hidden="true" />
                      <span>{t.landing.heroSecondaryCta}</span>
                    </button>
                  ) : null}
                </div>

                <p
                  data-hero-stagger
                  className="mt-5 max-w-lg text-xs leading-relaxed text-[var(--ink-muted)]"
                >
                  {t.landing.heroFootnote}
                </p>
              </div>

              <div data-hero-preview className="min-w-0 lg:col-span-6">
                <HeroPreviewConsole />
              </div>
            </div>
          </div>
        </section>

        <Suspense fallback={<div className="min-h-[60vh]" aria-hidden="true" />}>
          <EcosystemSuiteSection />
          <CurriculumAtlasSection />
          <TraderWorkflowSection />
          <BotAutomationSection />
          <FaqSection />
          <ClosingCtaSection />
          <DeferredMountSignal onReady={handleBelowFoldReady} />
        </Suspense>
      </main>
    </div>
  )
}
