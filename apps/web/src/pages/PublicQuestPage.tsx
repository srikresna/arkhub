import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  LockSimple,
  Sparkle,
  Sword
} from "@phosphor-icons/react"
import { api, ApiError } from "../lib/api"
import { questsApi, type QuestSubmitResponse } from "../lib/api/quests"
import { useApp } from "../lib/context"
import { BrandMark } from "../components/BrandMark"
import { AnimatedThemeToggler } from "../components/magic/MagicPrimitives"
import { Button, SegmentedTabs } from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { QuestPlayWorkspace } from "../components/quest/QuestPlayWorkspace"

const PENDING_CLAIM_STORAGE_KEY = "phark_pending_quest_claim"
const PENDING_QUEST_SLUG_STORAGE_KEY = "phark_pending_quest_slug"
const PENDING_REGISTER_CONVERSION_KEY = "phark_pending_quest_register_slug"

function readStoredPendingClaim(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_CLAIM_STORAGE_KEY)
    return raw && raw.trim().length > 0 ? raw.trim() : null
  } catch {
    return null
  }
}

function writeStoredPendingClaim(token: string, questSlug?: string) {
  try {
    window.sessionStorage.setItem(PENDING_CLAIM_STORAGE_KEY, token)
    if (questSlug && questSlug.trim().length > 0) {
      window.sessionStorage.setItem(PENDING_QUEST_SLUG_STORAGE_KEY, questSlug.trim())
    }
  } catch {
    return
  }
}

function clearStoredPendingClaim() {
  try {
    window.sessionStorage.removeItem(PENDING_CLAIM_STORAGE_KEY)
    window.sessionStorage.removeItem(PENDING_QUEST_SLUG_STORAGE_KEY)
  } catch {
    return
  }
}

function consumePendingRegisterConversionSlug(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_REGISTER_CONVERSION_KEY)
    if (!raw || raw.trim().length === 0) return null
    window.sessionStorage.removeItem(PENDING_REGISTER_CONVERSION_KEY)
    return raw.trim()
  } catch {
    return null
  }
}

export function PublicQuestPage() {
  const { slug = "" } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { me, meLoading, locale, setLocale, theme, toggleTheme } = useApp()
  const { notify } = useToast()
  const isId = locale === "id"

  const urlClaimToken = searchParams.get("claim")?.trim() || null
  const challengeAttemptId = searchParams.get("r")?.trim() || null
  const utmSource = searchParams.get("utm_source")?.trim() || null

  const [claiming, setClaiming] = useState(false)
  const [submittedGuestToken, setSubmittedGuestToken] = useState<string | null>(null)
  const claimedTokenRef = useRef<string | null>(null)

  useEffect(() => {
    if (urlClaimToken) {
      writeStoredPendingClaim(urlClaimToken, slug)
    }
  }, [urlClaimToken, slug])

  useEffect(() => {
    if (meLoading || !me) return
    const convertedSlug = consumePendingRegisterConversionSlug()
    if (!convertedSlug) return
    void questsApi
      .recordFunnel(convertedSlug, {
        eventType: "register_converted",
        sourceSurface: "web_public",
        utmSource
      })
      .catch(() => undefined)
  }, [me, meLoading, utmSource])

  useEffect(() => {
    if (meLoading || !me) return
    const pendingToken = urlClaimToken ?? readStoredPendingClaim()
    if (!pendingToken || claimedTokenRef.current === pendingToken) return

    claimedTokenRef.current = pendingToken
    setClaiming(true)

    questsApi
      .claimGuestAttempt(pendingToken)
      .then((res) => {
        clearStoredPendingClaim()
        if (searchParams.has("claim")) {
          const nextParams = new URLSearchParams(searchParams)
          nextParams.delete("claim")
          setSearchParams(nextParams, { replace: true })
        }
        queryClient.invalidateQueries({ queryKey: ["gamification"] })
        queryClient.invalidateQueries({ queryKey: ["notifications"] })
        queryClient.invalidateQueries({ queryKey: ["quest-detail"] })
        queryClient.invalidateQueries({ queryKey: ["quest-stats"] })
        queryClient.invalidateQueries({ queryKey: ["quest-debrief"] })
        queryClient.invalidateQueries({ queryKey: ["quests-public"] })
        queryClient.invalidateQueries({ queryKey: ["quest-calibration"] })

        const pts = res.attempt.questPhiPoints
        notify(
          isId
            ? `Percobaan diklaim ke akunmu${pts > 0 ? ` (+${pts} ΦP)` : ""}.`
            : `Attempt claimed to your account${pts > 0 ? ` (+${pts} ΦP)` : ""}.`,
          "success"
        )
      })
      .catch((err) => {
        clearStoredPendingClaim()
        if (searchParams.has("claim")) {
          const nextParams = new URLSearchParams(searchParams)
          nextParams.delete("claim")
          setSearchParams(nextParams, { replace: true })
        }
        const message =
          err instanceof ApiError
            ? err.message
            : isId
              ? "Token klaim tidak valid atau sudah digunakan."
              : "Claim token is invalid or already used."
        notify(message, "info")
      })
      .finally(() => {
        setClaiming(false)
      })
  }, [me, meLoading, urlClaimToken, searchParams, setSearchParams, queryClient, notify, isId])

  const playbooksQuery = useQuery({
    queryKey: ["playbooks"],
    queryFn: () => api.playbooks.list(),
    enabled: Boolean(me),
    staleTime: 60_000
  })

  const gamificationQuery = useQuery({
    queryKey: ["gamification", "me"],
    queryFn: () => api.gamification.me(),
    enabled: Boolean(me),
    staleTime: 30_000
  })

  const playbookOptions = useMemo(
    () => (playbooksQuery.data?.playbooks ?? []).map((pb) => ({ id: pb.id, title: pb.name })),
    [playbooksQuery.data]
  )

  const questStreak = gamificationQuery.data?.gamification.questStats?.questStreak ?? null

  const returnTo = useMemo(() => `/q/${encodeURIComponent(slug)}`, [slug])

  const handleClaimGuest = useCallback(
    (token: string | null) => {
      if (token) {
        writeStoredPendingClaim(token, slug)
      }
      navigate(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`)
    },
    [navigate, returnTo, slug]
  )

  const handleSubmitted = useCallback(
    (res: QuestSubmitResponse) => {
      if (!me) {
        if (res.guestClaimToken) {
          writeStoredPendingClaim(res.guestClaimToken, slug)
          setSubmittedGuestToken(res.guestClaimToken)
        }
        return
      }
      queryClient.invalidateQueries({ queryKey: ["gamification"] })
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
      queryClient.invalidateQueries({ queryKey: ["quests-public"] })
      queryClient.invalidateQueries({ queryKey: ["quest-calibration"] })
    },
    [me, queryClient, slug]
  )

  const pendingGuestToken = !me
    ? (urlClaimToken ?? submittedGuestToken ?? readStoredPendingClaim())
    : null

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link to="/" aria-label="ΦARK Home" className="flex shrink-0 items-center gap-2">
              <BrandMark variant="wordmark" className="h-4.5 w-auto shrink-0 sm:h-6" />
            </Link>
            <span className="hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" />
            <Link
              to="/q"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span className="hidden sm:inline">{isId ? "Semua Quest" : "All Quests"}</span>
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SegmentedTabs
              layoutId="public-quest-lang"
              ariaLabel="Language switcher"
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
              className="h-8 w-8 sm:h-9 sm:w-9"
            />
            {me ? (
              <Button asChild size="sm" className="shrink-0 px-3">
                <Link to={`/app/quest/${encodeURIComponent(slug)}`}>
                  <span>{isId ? "Buka di Desk" : "Open in Desk"}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm" className="shrink-0 px-3">
                <Link to={`/auth/login?returnTo=${encodeURIComponent(returnTo)}`}>
                  <span>{isId ? "Masuk" : "Sign In"}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6 sm:py-8">
        {challengeAttemptId ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--ink-primary)]">
              <Sword size={16} weight="fill" className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
              <span>
                {isId
                  ? "Tantangan Bebas Spoiler — seseorang menantangmu membaca blind chart ini. Kunci tiket sniper-mu sebelum hasil dibuka!"
                  : "Spoiler-Free Challenge — someone challenged you to read this blind chart. Lock in your sniper ticket before the reveal!"}
              </span>
            </div>
          </div>
        ) : null}

        {claiming ? (
          <div className="rounded-xl border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] px-4 py-2.5 text-xs font-medium text-[var(--accent-phi)]">
            {isId ? "Mengklaim skor percobaanmu ke akun ΦARK..." : "Claiming your attempt to your ΦARK account..."}
          </div>
        ) : pendingGuestToken ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-phi)]/45 bg-[var(--bg-surface)] px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--ink-primary)]">
              <Sparkle size={16} weight="fill" className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
              <span>
                {isId
                  ? "Kamu punya skor quest yang siap diklaim. Masuk atau daftar untuk menyimpan ΦP & streak ke akunmu."
                  : "You have a quest attempt ready to claim. Sign in or register to add ΦP & streak to your account."}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild size="sm" variant="secondary">
                <Link to={`/auth/login?returnTo=${encodeURIComponent(returnTo)}`}>
                  {isId ? "Masuk" : "Sign In"}
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to={`/auth/register?returnTo=${encodeURIComponent(returnTo)}`}>
                  {isId ? "Daftar & Klaim" : "Register & Claim"}
                </Link>
              </Button>
            </div>
          </div>
        ) : null}

        <QuestPlayWorkspace
          slug={slug}
          apiClient={questsApi}
          mode="default"
          sourceSurface={me ? "web_member" : "web_public"}
          theme={theme}
          locale={locale}
          isAuthenticated={Boolean(me)}
          utmSource={utmSource}
          questStreak={questStreak}
          playbooks={playbookOptions}
          onClaimGuest={handleClaimGuest}
          onSubmitted={handleSubmitted}
          onNotify={notify}
          memberOnlyFallback={
            <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-8 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                <LockSimple size={22} aria-hidden="true" />
              </div>
              <h2 className="phark-heading-sans mt-5 text-xl font-semibold text-[var(--ink-primary)]">
                {isId ? "Quest Khusus Member ΦARK" : "ΦARK Member-Only Quest"}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? "Masuk dengan akun ΦARK untuk mengakses skenario chart ini."
                  : "Sign in with your ΦARK account to access this chart quest scenario."}
              </p>
              <div className="mt-6 flex items-center gap-2">
                <Button asChild size="sm">
                  <Link to={`/auth/login?returnTo=${encodeURIComponent(returnTo)}`}>
                    {isId ? "Masuk ke ΦARK" : "Sign In to ΦARK"}
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/q">{isId ? "Lihat Quest Publik" : "Browse Public Quests"}</Link>
                </Button>
              </div>
            </div>
          }
        />
      </main>
    </div>
  )
}
