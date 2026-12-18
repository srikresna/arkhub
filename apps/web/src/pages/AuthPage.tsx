import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { DiscordLogo, EnvelopeSimple, Fingerprint, Key, ShieldCheck } from "@phosphor-icons/react"
import { api, ApiError, type AuthCapabilities } from "../lib/api"
import { questsApi } from "../lib/api/quests"
import { extractQuestSlugFromReturnTo } from "../components/quest/questFlowState"
import { useApp } from "../lib/context"
import { gsap, PHARK_EASE } from "../lib/motion"
import {
  AnimatedThemeToggler,
  DotPattern,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { BrandMark } from "../components/BrandMark"
import { AuthEditorialAside } from "../components/auth/AuthEditorialAside"
import { Button, Field, Input, SegmentedTabs } from "../components/ui/Primitives"

const DEFAULT_CAPABILITIES: AuthCapabilities = {
  discord: true,
  emailOtp: false,
  passkey: true,
  password: true
}

const PENDING_QUEST_SLUG_STORAGE_KEY = "phark_pending_quest_slug"
const PENDING_REGISTER_CONVERSION_KEY = "phark_pending_quest_register_slug"

function readStoredPendingQuestSlug(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_QUEST_SLUG_STORAGE_KEY)
    return raw && raw.trim().length > 0 ? raw.trim() : null
  } catch {
    return null
  }
}

function writePendingRegisterConversionSlug(slug: string) {
  try {
    window.sessionStorage.setItem(PENDING_REGISTER_CONVERSION_KEY, slug)
  } catch {
    return
  }
}

function clearPendingRegisterConversionSlug() {
  try {
    window.sessionStorage.removeItem(PENDING_REGISTER_CONVERSION_KEY)
  } catch {
    return
  }
}

function resolveSafeReturnTo(raw: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    const isSameOrigin = typeof window !== "undefined" && parsed.origin === window.location.origin
    const isTrustedProd =
      parsed.protocol === "https:" &&
      (parsed.hostname === "srikresna.tech" || parsed.hostname.endsWith(".srikresna.tech"))
    const isTrustedLocal =
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    if (isSameOrigin || isTrustedProd || isTrustedLocal) {
      return parsed.toString()
    }
  } catch {
    return null
  }
  return null
}

function formatPasskeyError(err: unknown, isId: boolean): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) {
    if (err.name === "NotAllowedError" || err.name === "AbortError") {
      return isId
        ? "Verifikasi Passkey dibatalkan. Silakan coba lagi atau gunakan metode lain."
        : "Passkey verification was cancelled. Try again or use another sign-in method."
    }
    if (err.message) return err.message
  }
  return isId ? "Gagal masuk dengan Passkey." : "Failed to sign in with Passkey."
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { t, theme, toggleTheme, locale, setLocale, refreshMe } = useApp()
  const isId = locale === "id"
  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const safeReturnTo = useMemo(
    () => resolveSafeReturnTo(searchParams.get("returnTo")),
    [searchParams]
  )

  const [capabilities, setCapabilities] = useState<AuthCapabilities>(DEFAULT_CAPABILITIES)
  const [capsLoaded, setCapsLoaded] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [otpEmail, setOtpEmail] = useState("")
  const [otpCode, setOtpCode] = useState("")
  const [otpStep, setOtpStep] = useState<"email" | "verify">("email")
  const [showLegacyPassword, setShowLegacyPassword] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [passkeyPending, setPasskeyPending] = useState(false)
  const [discordPending, setDiscordPending] = useState(false)
  const [otpPending, setOtpPending] = useState(false)

  useEffect(() => {
    let active = true
    api.auth
      .capabilities()
      .then((caps) => {
        if (!active) return
        setCapabilities(caps)
        setShowLegacyPassword(caps.password && !caps.emailOtp)
        setCapsLoaded(true)
      })
      .catch(() => {
        if (!active) return
        setShowLegacyPassword(true)
        setCapsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return

    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const formNode = el.querySelector("[data-auth-form]")
      if (formNode) {
        gsap.fromTo(
          formNode,
          { y: 6 },
          { y: 0, duration: 0.16, ease: "power2.out", clearProps: "transform" }
        )
      }
    })

    return () => mm.revert()
  }, [])

  const resolveConversionQuestSlug = () =>
    extractQuestSlugFromReturnTo(safeReturnTo) ?? readStoredPendingQuestSlug()

  const recordQuestRegisterConversion = () => {
    const questSlug = resolveConversionQuestSlug()
    if (!questSlug) return
    clearPendingRegisterConversionSlug()
    void questsApi
      .recordFunnel(questSlug, {
        eventType: "register_converted",
        sourceSurface: "web_public"
      })
      .catch(() => undefined)
  }

  const finishSignIn = async (recordRegisterConversion = false) => {
    await refreshMe()
    if (recordRegisterConversion) {
      recordQuestRegisterConversion()
    }
    if (safeReturnTo) {
      if (safeReturnTo.startsWith("/")) {
        navigate(safeReturnTo, { replace: true })
      } else {
        window.location.assign(safeReturnTo)
      }
      return
    }
    navigate("/app", { replace: true })
  }

  const handleDiscordSignIn = async () => {
    if (discordPending) return
    setError(null)
    setNotice(null)
    setDiscordPending(true)
    try {
      if (mode === "register") {
        const questSlug = resolveConversionQuestSlug()
        if (questSlug) {
          writePendingRegisterConversionSlug(questSlug)
        }
      }
      const callbackURL = safeReturnTo
        ? safeReturnTo.startsWith("/")
          ? `${window.location.origin}${safeReturnTo}`
          : safeReturnTo
        : `${window.location.origin}/app`
      await api.auth.signInDiscord(callbackURL)
    } catch (err) {
      const rawMsg = err instanceof ApiError ? err.message : ""
      if (rawMsg.toLowerCase().includes("provider not found")) {
        setError(
          isId
            ? "Login Discord belum tersedia di server ini."
            : "Discord OAuth is not available on this server yet."
        )
      } else {
        setError(
          rawMsg ||
            (isId
              ? "Login Discord belum tersedia di server ini."
              : "Discord OAuth is not available on this server yet.")
        )
      }
      setDiscordPending(false)
    }
  }

  const handlePasskeySignIn = async () => {
    if (passkeyPending) return
    setError(null)
    setNotice(null)
    setPasskeyPending(true)
    try {
      await api.auth.signInPasskey()
      await finishSignIn()
    } catch (err) {
      setError(formatPasskeyError(err, isId))
    } finally {
      setPasskeyPending(false)
    }
  }

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault()
    const cleanEmail = otpEmail.trim()
    if (!cleanEmail || otpPending) return
    setError(null)
    setNotice(null)
    setOtpPending(true)
    try {
      await api.auth.sendEmailOtp(cleanEmail)
      setOtpStep("verify")
      setOtpCode("")
      setNotice(
        isId
          ? `Kode 6 digit telah dikirim ke ${cleanEmail}.`
          : `A 6-digit verification code has been sent to ${cleanEmail}.`
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric)
    } finally {
      setOtpPending(false)
    }
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    const cleanEmail = otpEmail.trim()
    const cleanOtp = otpCode.replace(/\D/g, "").slice(0, 6)
    if (!cleanEmail || cleanOtp.length !== 6 || otpPending) return
    setError(null)
    setNotice(null)
    setOtpPending(true)
    try {
      await api.auth.signInEmailOtp(cleanEmail, cleanOtp)
      await finishSignIn(mode === "register")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric)
    } finally {
      setOtpPending(false)
    }
  }

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      if (mode === "register") {
        await api.auth.signUpEmail(name.trim(), email.trim(), password)
      } else {
        await api.auth.signInEmail(email.trim(), password)
      }
      await finishSignIn(mode === "register")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric)
    } finally {
      setSubmitting(false)
    }
  }

  const returnToQuery = safeReturnTo ? `?returnTo=${encodeURIComponent(safeReturnTo)}` : ""
  const hasPrimaryPasswordless = capabilities.discord || capabilities.passkey
  const hasEmailSection = capabilities.emailOtp || capabilities.password

  return (
    <div
      ref={rootRef}
      className="grid min-h-dvh grid-cols-1 overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)] lg:grid-cols-12"
    >
      <AuthEditorialAside
        isId={isId}
        homeAria={t.landing.homeAria}
        tagline={t.brand.tagline}
        colophon={t.auth.colophon}
      />

      <section className="relative flex min-w-0 flex-col justify-between overflow-hidden p-5 sm:p-10 lg:col-span-7">
        <DotPattern
          width={22}
          height={22}
          cr={1}
          className="opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_76%)]"
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <Link to="/" className="shrink-0 lg:hidden" aria-label={t.landing.homeAria}>
            <BrandMark variant="wordmark" className="h-6 w-auto" />
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <SegmentedTabs
              layoutId="auth-lang"
              ariaLabel={t.landing.langSwitcherAria}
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

        <div data-auth-form className="relative z-10 mx-auto my-auto w-full min-w-0 max-w-md py-8">
          <ShineBorder tone="monochrome" className="w-full min-w-0" innerClassName="p-5 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.15, ease: PHARK_EASE }}
              >
                <p className="font-mono-num mb-2 text-[11px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                  {isId ? "ΦARK · AKSES DESK" : "ΦARK · DESK ACCESS"}
                </p>
                <h1 className="font-editorial text-4xl leading-[1.06] font-semibold text-balance text-[var(--ink-primary)]">
                  {mode === "register" ? t.auth.registerTitle : t.auth.loginTitle}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {mode === "register" ? t.auth.registerSubtitle : t.auth.loginSubtitle}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 space-y-3">
              <AnimatePresence>
                {error ? (
                  <motion.div
                    role="alert"
                    initial={reduced ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="rounded-lg border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--semantic-loss)]"
                  >
                    {error}
                  </motion.div>
                ) : null}
                {notice ? (
                  <motion.div
                    role="status"
                    initial={reduced ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="rounded-lg border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    {notice}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {capabilities.discord ? (
                <ShimmerButton
                  type="button"
                  size="lg"
                  disabled={discordPending}
                  className="w-full"
                  onClick={() => void handleDiscordSignIn()}
                >
                  <DiscordLogo size={18} aria-hidden="true" />
                  <span>{discordPending ? t.common.loading : t.landing.continueDiscord}</span>
                </ShimmerButton>
              ) : null}

              {capabilities.passkey ? (
                <Button
                  type="button"
                  variant={capabilities.discord ? "secondary" : "primary"}
                  size="lg"
                  disabled={passkeyPending}
                  className="w-full"
                  onClick={() => void handlePasskeySignIn()}
                >
                  <Fingerprint size={18} aria-hidden="true" />
                  <span>
                    {passkeyPending
                      ? t.common.loading
                      : isId
                        ? "Masuk dengan Passkey"
                        : "Sign in with Passkey"}
                  </span>
                </Button>
              ) : null}

              {capabilities.passkey ? (
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                  <ShieldCheck size={13} aria-hidden="true" />
                  <span>FaceID · TouchID · Windows Hello · Security Key</span>
                </p>
              ) : null}

              {hasPrimaryPasswordless && hasEmailSection ? (
                <div className="my-5 flex items-center gap-3 text-xs text-[var(--ink-muted)]">
                  <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                  <span>
                    {capabilities.emailOtp
                      ? isId
                        ? "atau kode email"
                        : "or email code"
                      : t.auth.orEmail}
                  </span>
                  <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                </div>
              ) : null}

              {capabilities.emailOtp ? (
                otpStep === "email" ? (
                  <form onSubmit={handleSendOtp} className="space-y-3.5">
                    <Field
                      label={isId ? "Kode Verifikasi Email" : "Email Verification Code"}
                      htmlFor="auth-otp-email"
                    >
                      <Input
                        id="auth-otp-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder={isId ? "nama@domain.com" : "name@domain.com"}
                        value={otpEmail}
                        onChange={(e) => setOtpEmail(e.target.value)}
                      />
                    </Field>
                    <Button
                      type="submit"
                      variant={hasPrimaryPasswordless ? "secondary" : "primary"}
                      size="lg"
                      disabled={otpPending || !otpEmail.trim()}
                      className="w-full"
                    >
                      <EnvelopeSimple size={17} aria-hidden="true" />
                      <span>
                        {otpPending
                          ? t.common.loading
                          : isId
                            ? "Kirim Kode 6 Digit"
                            : "Send 6-Digit Code"}
                      </span>
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="truncate font-mono-num">{otpEmail.trim()}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpStep("email")
                          setOtpCode("")
                          setNotice(null)
                        }}
                        className="shrink-0 font-medium text-[var(--accent-phi)] hover:underline"
                      >
                        {isId ? "Ganti email" : "Change email"}
                      </button>
                    </div>
                    <Field label={isId ? "Kode 6 Digit" : "6-Digit Code"} htmlFor="auth-otp-code">
                      <Input
                        id="auth-otp-code"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        required
                        autoComplete="one-time-code"
                        placeholder="000000"
                        className="font-mono-num text-center tracking-[0.35em]"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      />
                    </Field>
                    <ShimmerButton
                      type="submit"
                      size="lg"
                      disabled={otpPending || otpCode.replace(/\D/g, "").length !== 6}
                      className="w-full"
                    >
                      {otpPending
                        ? t.common.loading
                        : isId
                          ? "Verifikasi & Masuk"
                          : "Verify & Sign In"}
                    </ShimmerButton>
                    <div className="text-center">
                      <button
                        type="button"
                        disabled={otpPending}
                        onClick={(e) => void handleSendOtp(e as unknown as FormEvent)}
                        className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:underline disabled:opacity-50"
                      >
                        {isId ? "Kirim ulang kode" : "Resend code"}
                      </button>
                    </div>
                  </form>
                )
              ) : null}

              {capsLoaded && capabilities.password ? (
                <div className={capabilities.emailOtp ? "border-t border-[var(--border-subtle)] pt-4" : ""}>
                  {capabilities.emailOtp ? (
                    <button
                      type="button"
                      onClick={() => setShowLegacyPassword((prev) => !prev)}
                      className="mb-3 flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <Key size={13} aria-hidden="true" />
                      <span>
                        {showLegacyPassword
                          ? isId
                            ? "Sembunyikan login kata sandi"
                            : "Hide password sign-in"
                          : isId
                            ? "Masuk dengan email & kata sandi"
                            : "Sign in with email & password"}
                      </span>
                    </button>
                  ) : null}

                  {showLegacyPassword ? (
                    <form onSubmit={handlePasswordSubmit} className="space-y-4">
                      <AnimatePresence initial={false}>
                        {mode === "register" ? (
                          <motion.div
                            key="name-field"
                            initial={reduced ? false : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={reduced ? undefined : { opacity: 0, height: 0 }}
                            transition={{ duration: 0.16, ease: PHARK_EASE }}
                            className="overflow-hidden"
                          >
                            <Field label={t.auth.fullName} htmlFor="auth-name">
                              <Input
                                id="auth-name"
                                type="text"
                                required
                                autoComplete="name"
                                placeholder={isId ? "Nama lengkapmu" : "Your full name"}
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
                          placeholder={isId ? "nama@domain.com" : "name@domain.com"}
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
                          placeholder={isId ? "Min. 8 karakter" : "Min. 8 characters"}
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
                  ) : null}
                </div>
              ) : null}

              {capabilities.password ? (
                <p className="pt-2 text-center text-sm text-[var(--ink-secondary)]">
                  {mode === "register" ? t.auth.haveAccount : t.auth.noAccount}{" "}
                  <Link
                    to={`${mode === "register" ? "/auth/login" : "/auth/register"}${returnToQuery}`}
                    className="editorial-link font-semibold text-[var(--ink-primary)]"
                  >
                    {mode === "register" ? t.auth.switchToLogin : t.auth.switchToRegister}
                  </Link>
                </p>
              ) : null}
            </div>
          </ShineBorder>
        </div>

        <div className="h-4" />
      </section>
    </div>
  )
}
