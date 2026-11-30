import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { DiscordLogo } from "@phosphor-icons/react"
import { api, ApiError } from "../lib/api"
import { useApp } from "../lib/context"
import { gsap, PHARK_EASE } from "../lib/motion"
import {
  AnimatedThemeToggler,
  DotPattern,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { BrandMark } from "../components/BrandMark"
import { Button, Field, Input, SegmentedTabs } from "../components/ui/Primitives"

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { t, theme, toggleTheme, locale, setLocale, refreshMe } = useApp()
  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return

    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } })
      tl.fromTo(
        el.querySelector("[data-auth-line-v]"),
        { scaleY: 0, transformOrigin: "top center" },
        { scaleY: 1, duration: 0.72 },
        0
      )
        .fromTo(
          el.querySelectorAll("[data-auth-line-h]"),
          { scaleX: 0, transformOrigin: "left center" },
          { scaleX: 1, duration: 0.65, stagger: 0.1 },
          0.08
        )
        .fromTo(
          el.querySelector("[data-auth-phi]"),
          { x: -36, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.95 },
          0.05
        )
        .fromTo(
          el.querySelectorAll("[data-auth-left-item]"),
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.48, stagger: 0.06, clearProps: "transform" },
          0.18
        )
        .fromTo(
          el.querySelector("[data-auth-form]"),
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.52, clearProps: "transform" },
          0.14
        )
    })

    return () => mm.revert()
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === "register") {
        await api.auth.signUpEmail(name.trim(), email.trim(), password)
      } else {
        await api.auth.signInEmail(email.trim(), password)
      }
      await refreshMe()
      navigate("/app")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric)
    } finally {
      setSubmitting(false)
    }
  }

  const editorialPoints =
    locale === "id"
      ? [
          { label: "Jurnal", detail: "Catat setup Futures dengan struktur Bias, Narrative, Confluence, dan chart HTF/MTF/LTF." },
          { label: "Komunitas", detail: "Terhubung langsung ke Discord & grup Telegram bersama pengingat sesi otomatis." },
          { label: "Riset", detail: "Bedah chart live di Telegram, Discord, & Google Meet plus arsip rekaman." }
        ]
      : [
          { label: "Journal", detail: "Log Futures setups with Bias, Narrative, Confluence, and HTF/MTF/LTF charts." },
          { label: "Community", detail: "Connected directly to Discord and Telegram groups with automated alerts." },
          { label: "Research", detail: "Live chart breakdowns on Telegram, Discord, & Google Meet plus archives." }
        ]

  return (
    <div
      ref={rootRef}
      className="grid min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] lg:grid-cols-12"
    >
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 22% 52%, color-mix(in srgb, var(--ink-primary) 5%, transparent), transparent 64%)"
            }}
          />
          <span
            data-auth-phi
            className="font-editorial absolute top-1/2 -left-24 -translate-y-1/2 text-[34rem] leading-none font-normal text-[var(--ink-primary)]/[0.06] dark:text-[var(--ink-primary)]/[0.08]"
          >
            Φ
          </span>
          <div
            data-auth-line-v
            className="absolute inset-y-0 left-10 w-px bg-[var(--border-subtle)]/60"
          />
          <div
            data-auth-line-h
            className="absolute inset-x-0 top-24 h-px bg-[var(--border-subtle)]/60"
          />
          <div
            data-auth-line-h
            className="absolute inset-x-0 bottom-24 h-px bg-[var(--border-subtle)]/60"
          />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" aria-label="ΦARK Home">
            <BrandMark variant="wordmark" className="h-6 w-auto" />
          </Link>
          <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
            FX · COMMODITIES · INDICES · CRYPTO
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-sm pl-4">
          <p
            data-auth-left-item
            className="font-editorial text-5xl leading-[1.02] font-medium tracking-tight text-[var(--ink-primary)]"
          >
            ΦARK
          </p>
          <p
            data-auth-left-item
            className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)]"
          >
            {t.brand.tagline}
          </p>

          <dl className="mt-8 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {editorialPoints.map((item) => (
              <div
                key={item.label}
                data-auth-left-item
                className="grid grid-cols-12 gap-3 py-3.5 text-xs"
              >
                <dt className="col-span-3 font-mono-num font-medium text-[var(--ink-primary)]">
                  {item.label}
                </dt>
                <dd className="col-span-9 leading-relaxed text-[var(--ink-secondary)]">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <p
          data-auth-left-item
          className="relative z-10 max-w-sm pl-4 text-xs leading-relaxed text-[var(--ink-muted)]"
        >
          {t.auth.colophon}
        </p>
      </section>

      <section className="relative flex flex-col justify-between overflow-hidden p-6 sm:p-10 lg:col-span-7">
        <DotPattern
          width={22}
          height={22}
          cr={1}
          className="opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_76%)]"
        />
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="lg:hidden" aria-label="ΦARK Home">
            <BrandMark variant="wordmark" className="h-6 w-auto" />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <SegmentedTabs
              layoutId="auth-lang"
              ariaLabel="Language switcher"
              compact
              value={locale}
              onChange={setLocale}
              options={[
                { value: "id", label: "ID" },
                { value: "en", label: "EN" }
              ]}
            />
            <AnimatedThemeToggler theme={theme} onToggle={toggleTheme} />
          </div>
        </div>

        <div data-auth-form className="relative z-10 mx-auto my-auto w-full max-w-md py-8">
          <ShineBorder tone="monochrome" innerClassName="p-6 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: PHARK_EASE }}
            >
              <h1 className="font-editorial text-4xl font-semibold text-[var(--ink-primary)]">
                {mode === "register" ? t.auth.registerTitle : t.auth.loginTitle}
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                {mode === "register" ? t.auth.registerSubtitle : t.auth.loginSubtitle}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-7">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() =>
                api.auth.signInDiscord().catch((err) => {
                  const rawMsg = err instanceof ApiError ? err.message : ""
                  if (rawMsg.toLowerCase().includes("provider not found")) {
                    setError(
                      locale === "id"
                        ? "Login Discord belum dikonfigurasi di server ini. Silakan masuk menggunakan Email & Kata Sandi."
                        : "Discord OAuth is not configured on this server yet. Please sign in with Email & Password."
                    )
                    return
                  }
                  setError(
                    rawMsg ||
                      (locale === "id"
                        ? "Login Discord belum dikonfigurasi di server ini."
                        : "Discord OAuth is not configured on this server yet.")
                  )
                })
              }
            >
              <DiscordLogo size={18} aria-hidden="true" />
              <span>{t.landing.continueDiscord}</span>
            </Button>

            <div className="my-6 flex items-center gap-3 text-xs text-[var(--ink-muted)]">
              <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              <span>{t.auth.orEmail}</span>
              <div className="h-px flex-1 bg-[var(--border-subtle)]" />
            </div>

            <AnimatePresence>
              {error ? (
                <motion.div
                  role="alert"
                  initial={reduced ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="mb-4 rounded-lg border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--semantic-loss)]"
                >
                  {error}
                </motion.div>
              ) : null}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="space-y-4">
              <AnimatePresence initial={false}>
                {mode === "register" ? (
                  <motion.div
                    key="name-field"
                    initial={reduced ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={reduced ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: PHARK_EASE }}
                    className="overflow-hidden"
                  >
                    <Field label={t.auth.fullName} htmlFor="auth-name">
                      <Input
                        id="auth-name"
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="Your Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </Field>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <Field label={t.auth.email} htmlFor="auth-email">
                <Input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>

              <Field label={t.auth.password} htmlFor="auth-password">
                <Input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>

              <ShimmerButton type="submit" size="lg" disabled={submitting} className="w-full">
                {submitting
                  ? t.common.loading
                  : mode === "register"
                    ? t.auth.submitRegister
                    : t.auth.submitLogin}
              </ShimmerButton>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--ink-secondary)]">
              {mode === "register" ? t.auth.haveAccount : t.auth.noAccount}{" "}
              <Link
                to={mode === "register" ? "/auth/login" : "/auth/register"}
                className="editorial-link font-semibold text-[var(--ink-primary)]"
              >
                {mode === "register" ? t.auth.switchToLogin : t.auth.switchToRegister}
              </Link>
            </p>
          </div>
          </ShineBorder>
        </div>

        <div className="h-4" />
      </section>
    </div>
  )
}
